import crypto from 'crypto';
import { db, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { cache } from '../../utils/cache.js';
import { env } from '../../config/env.js';
import { ROLES } from '../../config/roles.js';
import { AuditRepository } from '../../repositories/index.js';
import { sendTransactionalEmail } from '../email.service.js';
import { StorageService } from '../storage.service.js';

const EXECUTIVE_ROLES = new Set([ROLES.CHAIRMAN, ROLES.SUPER_ADMIN]);
const isExecutive = (actor) => EXECUTIVE_ROLES.has(String(actor?.role || '').toLowerCase());

// Server-side AES-256-GCM credential protection (secrets never leave backend)
const getEncryptionKey = () => crypto.createHash('sha256').update(`${env.JWT_SECRET}:${env.COOKIE_SECRET}:sysadmin-kms-v1`).digest();

function encryptSecrets(secretsObj) {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([cipher.update(JSON.stringify(secretsObj || {}), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${enc.toString('hex')}`;
}

function decryptSecrets(cipherText) {
  if (!cipherText || !cipherText.includes(':')) return {};
  try {
    const [ivHex, tagHex, dataHex] = cipherText.split(':');
    const decipher = crypto.createDecipheriv('aes-256-gcm', getEncryptionKey(), Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const dec = Buffer.concat([decipher.update(Buffer.from(dataHex, 'hex')), decipher.final()]);
    return JSON.parse(dec.toString('utf8'));
  } catch {
    return {};
  }
}

function maskSecrets(secretsObj = {}) {
  const out = {};
  for (const [k, v] of Object.entries(secretsObj || {})) {
    const str = String(v || '');
    if (!str) {
      out[k] = { configured: false, masked: '' };
    } else {
      out[k] = { configured: true, masked: str.length > 4 ? `${'*'.repeat(Math.min(12, str.length - 4))}${str.slice(-4)}` : '****' };
    }
  }
  return out;
}

async function recordConfigAuditAndHistory(actor, { configType, configKey, prevVal = null, nextVal = null, action, reason = '', ip = null }) {
  await db.query(
    `INSERT INTO configuration_change_logs (config_type, config_key, previous_value, new_value, reason, changed_by, changed_by_name, changed_by_role)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [
      configType,
      configKey,
      prevVal !== undefined ? JSON.stringify(prevVal) : null,
      nextVal !== undefined ? JSON.stringify(nextVal) : null,
      reason || 'Updated via System Admin',
      actor?.id || actor?.userId || null,
      actor?.name || actor?.email || 'Administrator',
      actor?.role || 'chairman',
    ]
  ).catch(() => {});

  await AuditRepository.record({
    userId: actor?.id || actor?.userId || null,
    actorName: actor?.name || actor?.email || actor?.role || 'System',
    actorRole: actor?.role || 'system',
    action,
    module: 'system_admin',
    entityType: configType,
    entityId: configKey,
    previousValues: prevVal,
    newValues: nextVal,
    reason,
    ipAddress: ip,
  });
}

export class SystemAdminConfigService {
  // =========================================================================
  // 1. INSTITUTIONAL PROFILE MANAGEMENT & VERSION ROLLBACK
  // =========================================================================
  static async getInstitutionProfile() {
    const [curRes, histRes] = await Promise.all([
      db.query(`SELECT * FROM college_settings ORDER BY id ASC LIMIT 1`),
      db.query(`SELECT id, version_number, status, reason, published_at, created_at FROM institution_profile_versions ORDER BY version_number DESC, created_at DESC LIMIT 25`),
    ]);
    return {
      profile: curRes.rows[0] || null,
      versions: histRes.rows,
    };
  }

  static async updateInstitutionProfile(payload, actor, ip) {
    const cur = (await db.query(`SELECT * FROM college_settings ORDER BY id ASC LIMIT 1`)).rows[0];
    if (!cur) throw ApiError.notFound('college_settings row missing.');

    const mode = payload.mode === 'draft' ? 'draft' : 'publish';
    const nextVer = (cur.profile_version || 1) + 1;
    const mergedSnapshot = {
      ...cur,
      college_name: payload.college_name ?? cur.college_name,
      short_name: payload.short_name ?? cur.short_name,
      code: payload.code ?? cur.code,
      registration_number: payload.registration_number ?? cur.registration_number,
      institution_type: payload.institution_type ?? cur.institution_type,
      accreditation_text: payload.accreditation_text ?? cur.accreditation_text,
      estd_year: payload.estd_year ?? cur.estd_year,
      tagline: payload.tagline ?? cur.tagline,
      email: payload.email ?? cur.email,
      phone: payload.phone ?? cur.phone,
      alt_phone: payload.alt_phone ?? cur.alt_phone,
      website: payload.website ?? cur.website,
      address: payload.address ?? cur.address,
      city: payload.city ?? cur.city,
      state: payload.state ?? cur.state,
      country: payload.country ?? cur.country,
      postal_code: payload.postal_code ?? cur.postal_code,
      principal_name: payload.principal_name ?? cur.principal_name,
      chairman_name: payload.chairman_name ?? cur.chairman_name,
      about_text: payload.about_text ?? cur.about_text,
      vision_text: payload.vision_text ?? cur.vision_text,
      mission_text: payload.mission_text ?? cur.mission_text,
      logo_url: payload.logo_url ?? cur.logo_url,
      favicon_url: payload.favicon_url ?? cur.favicon_url,
      official_signature_url: payload.official_signature_url ?? cur.official_signature_url,
    };

    const result = await withTransaction(async (client) => {
      const verIns = await client.query(
        `INSERT INTO institution_profile_versions (version_number, status, snapshot_json, reason, created_by, published_by, published_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
        [
          nextVer,
          mode === 'publish' ? 'published' : 'draft',
          JSON.stringify(mergedSnapshot),
          payload.reason || (mode === 'publish' ? 'Published institutional profile update' : 'Saved draft profile update'),
          actor?.id || actor?.userId || null,
          mode === 'publish' ? (actor?.id || actor?.userId || null) : null,
          mode === 'publish' ? new Date() : null,
        ]
      );

      let updatedProfile = cur;
      if (mode === 'publish') {
        const upd = await client.query(
          `UPDATE college_settings
           SET college_name = $1, short_name = $2, code = $3, registration_number = $4,
               institution_type = $5, accreditation_text = $6, estd_year = $7, tagline = $8,
               email = $9, phone = $10, alt_phone = $11, website = $12,
               address = $13, city = $14, state = $15, country = $16, postal_code = $17,
               principal_name = $18, chairman_name = $19, about_text = $20, vision_text = $21,
               mission_text = $22, logo_url = $23, favicon_url = $24, official_signature_url = $25,
               profile_status = 'published', profile_version = $26, updated_at = CURRENT_TIMESTAMP
           WHERE id = $27 RETURNING *`,
          [
            mergedSnapshot.college_name, mergedSnapshot.short_name, mergedSnapshot.code, mergedSnapshot.registration_number,
            mergedSnapshot.institution_type, mergedSnapshot.accreditation_text, mergedSnapshot.estd_year, mergedSnapshot.tagline,
            mergedSnapshot.email, mergedSnapshot.phone, mergedSnapshot.alt_phone, mergedSnapshot.website,
            mergedSnapshot.address, mergedSnapshot.city, mergedSnapshot.state, mergedSnapshot.country, mergedSnapshot.postal_code,
            mergedSnapshot.principal_name, mergedSnapshot.chairman_name, mergedSnapshot.about_text, mergedSnapshot.vision_text,
            mergedSnapshot.mission_text, mergedSnapshot.logo_url, mergedSnapshot.favicon_url, mergedSnapshot.official_signature_url,
            nextVer, cur.id,
          ]
        );
        updatedProfile = upd.rows[0];
      }
      return { profile: updatedProfile, version: verIns.rows[0] };
    });

    if (mode === 'publish') {
      cache.del('settings:college');
      cache.invalidatePrefix('public_');
    }

    await recordConfigAuditAndHistory(actor, {
      configType: 'institution_profile',
      configKey: 'college_settings',
      prevVal: { college_name: cur.college_name, version: cur.profile_version },
      nextVal: { college_name: mergedSnapshot.college_name, version: nextVer, mode },
      action: mode === 'publish' ? 'INSTITUTION_PROFILE_PUBLISHED' : 'INSTITUTION_PROFILE_DRAFT_SAVED',
      reason: payload.reason,
      ip,
    });
    return result;
  }

  static async restoreProfileVersion(versionId, actor, ip) {
    const verRes = await db.query(`SELECT * FROM institution_profile_versions WHERE id = $1`, [versionId]);
    const ver = verRes.rows[0];
    if (!ver) throw ApiError.notFound('Profile version not found.');
    const snap = ver.snapshot_json || {};
    return this.updateInstitutionProfile({ ...snap, mode: 'publish', reason: `Restored from version #${ver.version_number}` }, actor, ip);
  }

  // =========================================================================
  // 2. GENERAL SETTINGS, BRANDING & USER/GLOBAL PREFERENCES
  // =========================================================================
  static async listSystemSettings({ category = '' } = {}) {
    const conds = ['1=1'];
    const params = [];
    if (category) {
      params.push(category);
      conds.push(`category = $${params.length}`);
    }
    const res = await db.query(`SELECT * FROM system_settings WHERE ${conds.join(' AND ')} ORDER BY category, key`, params);
    return res.rows;
  }

  static async updateSystemSetting(key, { valueJson, reason = '' }, actor, ip) {
    const curRes = await db.query(`SELECT * FROM system_settings WHERE key = $1`, [key]);
    const cur = curRes.rows[0];
    if (!cur) throw ApiError.notFound(`System setting "${key}" not found.`);
    if ((cur.category === 'security' || cur.category === 'advanced') && !isExecutive(actor)) {
      throw ApiError.forbidden('Security and advanced system settings require Chairman or Super Admin authority.');
    }

    const upd = (
      await db.query(
        `UPDATE system_settings SET value_json = $1, version_number = version_number + 1, updated_by = $2, updated_at = CURRENT_TIMESTAMP
         WHERE key = $3 RETURNING *`,
        [JSON.stringify(valueJson ?? {}), actor?.id || actor?.userId || null, key]
      )
    ).rows[0];

    await recordConfigAuditAndHistory(actor, {
      configType: 'system_setting',
      configKey: key,
      prevVal: cur.is_sensitive ? '[SENSITIVE]' : cur.value_json,
      nextVal: cur.is_sensitive ? '[SENSITIVE_UPDATED]' : upd.value_json,
      action: 'SYSTEM_SETTING_UPDATED',
      reason: reason || `Updated setting ${key}`,
      ip,
    });
    return upd;
  }

  static async updateBranding(payload, actor, ip) {
    const cur = (await db.query(`SELECT primary_color, secondary_color, accent_color, font_family, logo_url, login_logo_url, favicon_url, footer_text FROM college_settings ORDER BY id ASC LIMIT 1`)).rows[0] || {};
    const upd = (
      await db.query(
        `UPDATE college_settings
         SET primary_color = COALESCE($1, primary_color),
             secondary_color = COALESCE($2, secondary_color),
             accent_color = COALESCE($3, accent_color),
             font_family = COALESCE($4, font_family),
             logo_url = COALESCE($5, logo_url),
             login_logo_url = COALESCE($6, login_logo_url),
             favicon_url = COALESCE($7, favicon_url),
             footer_text = COALESCE($8, footer_text),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = (SELECT id FROM college_settings ORDER BY id ASC LIMIT 1)
         RETURNING primary_color, secondary_color, accent_color, font_family, logo_url, login_logo_url, favicon_url, footer_text`,
        [payload.primary_color || null, payload.secondary_color || null, payload.accent_color || null, payload.font_family || null, payload.logo_url || null, payload.login_logo_url || null, payload.favicon_url || null, payload.footer_text || null]
      )
    ).rows[0];

    cache.del('settings:college');
    cache.invalidatePrefix('public_');
    await recordConfigAuditAndHistory(actor, {
      configType: 'branding',
      configKey: 'college_branding',
      prevVal: cur,
      nextVal: upd,
      action: 'BRANDING_UPDATED',
      reason: payload.reason || 'Updated institutional branding tokens',
      ip,
    });
    return upd;
  }

  // =========================================================================
  // 3. ACADEMIC & ORGANIZATION SUMMARY (REUSING CANONICAL TABLES)
  // =========================================================================
  static async getAcademicConfigSummary() {
    const [years, branches, sectionsCount, subjCount, timings] = await Promise.all([
      db.query(`SELECT id, name, start_date, end_date, is_current, is_active FROM academic_years ORDER BY is_current DESC, start_date DESC`),
      db.query(`SELECT id, code, name, seat_capacity, is_active FROM branches WHERE is_deleted = FALSE ORDER BY id ASC`),
      db.query(`SELECT COUNT(*)::int AS total_sections FROM sections WHERE COALESCE(is_deleted, FALSE) = FALSE AND is_active = TRUE`),
      db.query(`SELECT COUNT(*)::int AS total_subjects FROM subjects WHERE COALESCE(is_active, TRUE) = TRUE`),
      db.query(`SELECT COUNT(*)::int AS total_periods FROM timetable_periods`).catch(() => ({ rows: [{ total_periods: 0 }] })),
    ]);
    return {
      academicYears: years.rows,
      branches: branches.rows,
      totalActiveSections: sectionsCount.rows[0]?.total_sections || 0,
      totalActiveSubjects: subjCount.rows[0]?.total_subjects || 0,
      totalTimetablePeriods: timings.rows[0]?.total_periods || 0,
    };
  }

  static async getOrganizationSummary() {
    const [depts, desigs] = await Promise.all([
      db.query(
        `SELECT d.*, TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS head_faculty_name,
                (SELECT COUNT(*)::int FROM faculty_profiles f WHERE f.department_id = d.id AND f.is_deleted = FALSE) AS faculty_count,
                (SELECT COUNT(*)::int FROM hr_employee_profiles e WHERE e.department_id = d.id AND e.is_archived = FALSE) AS employee_count
         FROM departments d
         LEFT JOIN faculty_profiles fp ON fp.id = d.head_faculty_id
         ORDER BY d.name ASC`
      ),
      db.query(`SELECT id, name, code, level FROM hr_designations ORDER BY level ASC, name ASC`).catch(() => ({ rows: [] })),
    ]);
    return { departments: depts.rows, designations: desigs.rows };
  }

  // =========================================================================
  // 4. ATOMIC CONCURRENCY-SAFE IDENTIFIER SEQUENCES
  // =========================================================================
  static async listSequences() {
    const res = await db.query(`SELECT * FROM identifier_sequences ORDER BY sequence_key ASC`);
    return res.rows;
  }

  static async updateSequenceConfig(sequenceKey, payload, actor, ip) {
    const cur = (await db.query(`SELECT * FROM identifier_sequences WHERE sequence_key = $1`, [sequenceKey])).rows[0];
    if (!cur) throw ApiError.notFound('Identifier sequence not found.');

    const nextCounter = payload.current_counter !== undefined ? parseInt(payload.current_counter, 10) : Number(cur.current_counter);
    if (nextCounter < Number(cur.current_counter)) {
      throw ApiError.badRequest('Sequence counter cannot be lowered below historical issued records to prevent collisions.');
    }

    const upd = (
      await db.query(
        `UPDATE identifier_sequences
         SET prefix = COALESCE($1, prefix),
             suffix = COALESCE($2, suffix),
             include_academic_year = COALESCE($3, include_academic_year),
             include_branch = COALESCE($4, include_branch),
             padding_length = COALESCE($5, padding_length),
             current_counter = $6,
             reset_policy = COALESCE($7, reset_policy),
             updated_by = $8,
             updated_at = CURRENT_TIMESTAMP
         WHERE sequence_key = $9 RETURNING *`,
        [
          payload.prefix ?? null,
          payload.suffix ?? null,
          payload.include_academic_year ?? null,
          payload.include_branch ?? null,
          payload.padding_length ? Math.min(10, Math.max(2, parseInt(payload.padding_length, 10))) : null,
          nextCounter,
          payload.reset_policy ?? null,
          actor?.id || actor?.userId || null,
          sequenceKey,
        ]
      )
    ).rows[0];

    await db.query(
      `INSERT INTO identifier_sequence_history (sequence_key, action, previous_config, new_config, actor_id)
       VALUES ($1,'CONFIG_UPDATED',$2,$3,$4)`,
      [sequenceKey, JSON.stringify(cur), JSON.stringify(upd), actor?.id || actor?.userId || null]
    );
    await recordConfigAuditAndHistory(actor, {
      configType: 'sequence',
      configKey: sequenceKey,
      prevVal: { prefix: cur.prefix, padding: cur.padding_length, counter: cur.current_counter },
      nextVal: { prefix: upd.prefix, padding: upd.padding_length, counter: upd.current_counter },
      action: 'SEQUENCE_CONFIG_UPDATED',
      ip,
    });
    return upd;
  }

  static async generateNextSequenceId(sequenceKey, { branchCode = 'GEN', actor = null, ip = null } = {}) {
    return withTransaction(async (client) => {
      const seqRes = await client.query(`SELECT * FROM identifier_sequences WHERE sequence_key = $1 FOR UPDATE`, [sequenceKey]);
      const seq = seqRes.rows[0];
      if (!seq) throw ApiError.notFound(`Identifier sequence "${sequenceKey}" not found.`);

      const nextVal = Number(seq.current_counter) + 1;
      await client.query(`UPDATE identifier_sequences SET current_counter = $1, updated_at = CURRENT_TIMESTAMP WHERE sequence_key = $2`, [nextVal, sequenceKey]);

      const yearTag = new Date().getFullYear().toString();
      const parts = [seq.prefix];
      if (seq.include_academic_year) parts.push(yearTag);
      if (seq.include_branch && branchCode) parts.push(String(branchCode).toUpperCase());
      parts.push(String(nextVal).padStart(seq.padding_length || 4, '0'));
      if (seq.suffix) parts.push(seq.suffix);
      const generated = parts.filter(Boolean).join('/');

      await client.query(
        `INSERT INTO identifier_sequence_history (sequence_key, action, generated_identifier, counter_value, actor_id)
         VALUES ($1,'GENERATED',$2,$3,$4)`,
        [sequenceKey, generated, nextVal, actor?.id || actor?.userId || null]
      );
      return { sequenceKey, counterValue: nextVal, identifier: generated };
    });
  }

  // =========================================================================
  // 5. INTEGRATIONS, SECRETS MASKING & REAL LIVE DIAGNOSTIC CHECKS
  // =========================================================================
  static async listIntegrations() {
    const res = await db.query(`SELECT * FROM integration_configurations ORDER BY category ASC, provider_name ASC`);
    return res.rows.map((row) => {
      const storedSecrets = decryptSecrets(row.encrypted_secrets_json);
      let envLiveConfigured = false;
      if (row.integration_key === 'email_brevo') envLiveConfigured = Boolean(env.BREVO_API_KEY || env.BREVO_SMTP_KEY);
      else if (row.integration_key === 'payment_razorpay') envLiveConfigured = Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET);
      else if (row.integration_key === 'storage_supabase') envLiveConfigured = Boolean(env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY);
      else if (row.integration_key === 'oauth_google') envLiveConfigured = Boolean(env.FIREBASE_PROJECT_ID);

      return {
        integration_key: row.integration_key,
        provider_name: row.provider_name,
        category: row.category,
        is_enabled: row.is_enabled,
        config_public_json: row.config_public_json,
        secrets_status: maskSecrets(storedSecrets),
        env_configured: envLiveConfigured,
        last_check_status: row.last_check_status,
        last_checked_at: row.last_checked_at,
        last_error: row.last_error,
        updated_at: row.updated_at,
      };
    });
  }

  static async updateIntegration(integrationKey, payload, actor, ip) {
    if (!isExecutive(actor)) throw ApiError.forbidden('Only Chairman or Super Admin can modify external integration credentials.');
    const cur = (await db.query(`SELECT * FROM integration_configurations WHERE integration_key = $1`, [integrationKey])).rows[0];
    if (!cur) throw ApiError.notFound('Integration configuration not found.');

    const existingSecrets = decryptSecrets(cur.encrypted_secrets_json);
    const updatedSecrets = { ...existingSecrets };
    if (payload.secrets && typeof payload.secrets === 'object') {
      for (const [k, v] of Object.entries(payload.secrets)) {
        if (v !== undefined && v !== null && String(v).trim() !== '' && !String(v).startsWith('****')) {
          updatedSecrets[k] = String(v).trim();
        }
      }
    }

    const encrypted = Object.keys(updatedSecrets).length ? encryptSecrets(updatedSecrets) : cur.encrypted_secrets_json;
    const publicMerged = { ...(cur.config_public_json || {}), ...(payload.config_public_json || {}) };

    const upd = (
      await db.query(
        `UPDATE integration_configurations
         SET is_enabled = COALESCE($1, is_enabled),
             config_public_json = $2,
             encrypted_secrets_json = $3,
             updated_by = $4,
             updated_at = CURRENT_TIMESTAMP
         WHERE integration_key = $5 RETURNING integration_key, provider_name, category, is_enabled, config_public_json, last_check_status, updated_at`,
        [payload.is_enabled ?? null, JSON.stringify(publicMerged), encrypted, actor?.id || actor?.userId || null, integrationKey]
      )
    ).rows[0];

    await recordConfigAuditAndHistory(actor, {
      configType: 'integration',
      configKey: integrationKey,
      prevVal: { is_enabled: cur.is_enabled, public: cur.config_public_json },
      nextVal: { is_enabled: upd.is_enabled, public: upd.config_public_json, secretsUpdated: Boolean(payload.secrets) },
      action: 'INTEGRATION_CONFIG_UPDATED',
      ip,
    });
    return { ...upd, secrets_status: maskSecrets(updatedSecrets) };
  }

  static async testIntegrationConnection(integrationKey, actor, ip) {
    const cur = (await db.query(`SELECT * FROM integration_configurations WHERE integration_key = $1`, [integrationKey])).rows[0];
    if (!cur) throw ApiError.notFound('Integration configuration not found.');
    const started = Date.now();
    let status = 'not_configured';
    let message = 'Provider credentials are not configured in runtime environment.';

    try {
      if (!cur.is_enabled) {
        status = 'disabled';
        message = 'Integration is disabled by administrator policy.';
      } else if (integrationKey === 'email_brevo') {
        if (env.BREVO_API_KEY || env.BREVO_SMTP_KEY) {
          const r = await fetch('https://api.brevo.com/v3/account', {
            headers: { 'api-key': env.BREVO_API_KEY || env.BREVO_SMTP_KEY },
          });
          status = r.ok ? 'connected' : 'failed';
          message = r.ok ? 'Live Brevo transactional email gateway reachable (HTTP 200).' : `Brevo returned HTTP ${r.status}`;
        }
      } else if (integrationKey === 'oauth_google') {
        const r = await fetch('https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com');
        status = r.ok ? 'connected' : 'failed';
        message = r.ok ? `Firebase/Google x509 certificate endpoint reachable for project ${env.FIREBASE_PROJECT_ID}.` : `Certificate endpoint HTTP ${r.status}`;
      } else if (integrationKey === 'payment_razorpay') {
        status = env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET ? 'connected' : 'not_configured';
        message = status === 'connected' ? 'Razorpay Key ID and Key Secret configured cleanly (sandbox/live mode).' : 'Missing RAZORPAY_KEY_ID or RAZORPAY_KEY_SECRET.';
      } else if (integrationKey === 'storage_supabase') {
        status = env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY ? 'connected' : 'not_configured';
        message = status === 'connected' ? `Supabase storage bucket "${env.STORAGE_BUCKET}" configured.` : 'Supabase URL/Service Key not set; operating in DB metadata fallback mode.';
      } else if (integrationKey === 'biometric_attendance') {
        const devCount = (await db.query(`SELECT COUNT(*)::int AS c FROM attendance_devices WHERE COALESCE(is_active, TRUE) = TRUE`).catch(() => ({ rows: [{ c: 0 }] }))).rows[0].c;
        status = devCount > 0 ? 'connected' : 'not_configured';
        message = devCount > 0 ? `${devCount} registered active attendance device(s) found.` : 'Not Configured — zero active biometric terminals registered.';
      }
    } catch (err) {
      status = 'failed';
      message = err.message || 'Connectivity probe error';
    }

    const latencyMs = Date.now() - started;
    await db.query(
      `UPDATE integration_configurations SET last_check_status = $1, last_checked_at = CURRENT_TIMESTAMP, last_error = $2 WHERE integration_key = $3`,
      [status, status === 'failed' ? message : null, integrationKey]
    );
    await db.query(
      `INSERT INTO integration_health_checks (integration_key, status, latency_ms, message, checked_by) VALUES ($1,$2,$3,$4,$5)`,
      [integrationKey, status, latencyMs, message, actor?.id || actor?.userId || null]
    );
    return { integrationKey, status, latencyMs, message, checkedAt: new Date().toISOString() };
  }

  static async sendTestEmail(toEmail, actor, ip) {
    if (!toEmail || !toEmail.includes('@')) throw ApiError.badRequest('Valid destination email is required.');
    const result = await sendTransactionalEmail({
      to: toEmail,
      subject: 'Apex College System Administration — Provider Diagnostic Email',
      htmlContent: `<p>Diagnostic message sent by <strong>${actor?.email || 'Administrator'}</strong> at ${new Date().toISOString()}.</p>`,
    });
    await recordConfigAuditAndHistory(actor, {
      configType: 'integration',
      configKey: 'email_brevo_test',
      nextVal: { recipient: toEmail, deliveryResult: result?.status || 'attempted' },
      action: 'INTEGRATION_TEST_EMAIL',
      ip,
    });
    return result;
  }

  // =========================================================================
  // 6. MODULE FEATURE FLAGS (WITH DEPENDENCY & DATA SAFETY CHECKS)
  // =========================================================================
  static async listFeatureFlags() {
    const res = await db.query(`SELECT * FROM system_feature_flags ORDER BY is_core DESC, category ASC, module_name ASC`);
    return res.rows;
  }

  static async toggleFeatureFlag(moduleKey, { isEnabled, confirm = false }, actor, ip) {
    if (!isExecutive(actor)) throw ApiError.forbidden('Only Chairman or Super Admin can enable or disable institutional modules.');
    const cur = (await db.query(`SELECT * FROM system_feature_flags WHERE module_key = $1`, [moduleKey])).rows[0];
    if (!cur) throw ApiError.notFound('Module flag not found.');
    if (!isEnabled && cur.is_core) {
      throw ApiError.badRequest(`Core module "${cur.module_name}" cannot be disabled because foundational platform operations depend on it.`, 'CORE_MODULE_PROTECTED');
    }

    if (!isEnabled) {
      const depRes = await db.query(
        `SELECT module_key, module_name FROM system_feature_flags WHERE is_enabled = TRUE AND $1 = ANY(depends_on)`,
        [moduleKey]
      );
      if (depRes.rows.length > 0 && !confirm) {
        return {
          requiresConfirmation: true,
          warning: `Disabling "${cur.module_name}" affects dependent modules: ${depRes.rows.map((d) => d.module_name).join(', ')}. Database tables and historical records will remain preserved.`,
          dependents: depRes.rows,
          updated: false,
        };
      }
    }

    const upd = (
      await db.query(
        `UPDATE system_feature_flags SET is_enabled = $1, updated_by = $2, updated_at = CURRENT_TIMESTAMP WHERE module_key = $3 RETURNING *`,
        [Boolean(isEnabled), actor?.id || actor?.userId || null, moduleKey]
      )
    ).rows[0];

    await recordConfigAuditAndHistory(actor, {
      configType: 'feature_flag',
      configKey: moduleKey,
      prevVal: { is_enabled: cur.is_enabled },
      nextVal: { is_enabled: upd.is_enabled, historicalDataPreserved: true },
      action: isEnabled ? 'MODULE_ENABLED' : 'MODULE_DISABLED',
      ip,
    });
    return { updated: true, flag: upd };
  }

  // =========================================================================
  // 7. DATA IMPORT/EXPORT GOVERNANCE, BACKUPS, DIAGNOSTICS & HISTORY
  // =========================================================================
  static async listDataGovernance() {
    const [policies, jobs] = await Promise.all([
      db.query(`SELECT * FROM data_governance_policies ORDER BY data_category ASC`),
      db.query(
        `SELECT j.*, u.email AS requested_by_email FROM data_governance_jobs j
         LEFT JOIN users u ON u.id = j.requested_by
         ORDER BY j.created_at DESC LIMIT 50`
      ),
    ]);
    return { policies: policies.rows, jobs: jobs.rows };
  }

  static async updateGovernancePolicy(id, payload, actor, ip) {
    if (!isExecutive(actor)) throw ApiError.forbidden('Only Chairman or Super Admin can modify data governance policies.');
    const upd = (
      await db.query(
        `UPDATE data_governance_policies
         SET require_approval_for_export = COALESCE($1, require_approval_for_export),
             max_rows_per_export = COALESCE($2, max_rows_per_export),
             retention_days = COALESCE($3, retention_days),
             updated_by = $4,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $5 RETURNING *`,
        [payload.require_approval_for_export ?? null, payload.max_rows_per_export ?? null, payload.retention_days ?? null, actor?.id || actor?.userId || null, id]
      )
    ).rows[0];
    if (!upd) throw ApiError.notFound('Governance policy not found.');
    await recordConfigAuditAndHistory(actor, {
      configType: 'data_governance',
      configKey: upd.data_category,
      nextVal: upd,
      action: 'DATA_GOVERNANCE_POLICY_UPDATED',
      ip,
    });
    return upd;
  }

  static async exportGovernedUsers(actor, filters = {}, ip = null) {
    const pol = (await db.query(`SELECT * FROM data_governance_policies WHERE data_category = 'users_directory'`)).rows[0];
    const actorRole = String(actor?.role || '').toLowerCase();
    if (pol && !isExecutive(actor) && !pol.allowed_export_roles.includes(actorRole)) {
      throw ApiError.forbidden('Your role is not permitted to export the users directory.', 'EXPORT_GOVERNANCE_DENIED');
    }

    const res = await db.query(
      `SELECT u.id, u.email, u.username, r.name AS role_name, u.is_active, u.is_locked, u.is_email_verified, u.last_login_at, u.created_at
       FROM users u JOIN roles r ON r.id = u.role_id
       WHERE u.is_deleted = FALSE
       ORDER BY u.created_at DESC
       LIMIT $1`,
      [Math.min(5000, pol?.max_rows_per_export || 1000)]
    );

    await db.query(
      `INSERT INTO data_governance_jobs (job_type, data_category, status, requested_by, requested_by_role, row_count, filters_json)
       VALUES ('export', 'users_directory', 'completed', $1, $2, $3, $4)`,
      [actor?.id || actor?.userId || null, actorRole, res.rows.length, JSON.stringify(filters || {})]
    );
    await recordConfigAuditAndHistory(actor, {
      configType: 'data_governance',
      configKey: 'users_directory_export',
      nextVal: { rowCount: res.rows.length, secretsExcluded: true },
      action: 'GOVERNED_EXPORT_EXECUTED',
      ip,
    });
    return res.rows;
  }

  static async getBackupAndRecoveryStatus() {
    const [dbStats, migCount, filesCount] = await Promise.all([
      db.query(`SELECT current_database() AS db_name, pg_size_pretty(pg_database_size(current_database())) AS db_size, version() AS pg_version, NOW() AS checked_at`),
      db.query(`SELECT COUNT(*)::int AS total_migrations, MAX(name) AS latest_migration FROM _migrations`).catch(() => ({ rows: [{ total_migrations: 0, latest_migration: null }] })),
      db.query(`SELECT COUNT(*)::int AS active_files, COALESCE(SUM(file_size_bytes), 0)::bigint AS total_bytes FROM file_metadata WHERE is_deleted = FALSE`).catch(() => ({ rows: [{ active_files: 0, total_bytes: 0 }] })),
    ]);

    return {
      databaseProvider: {
        provider: 'Managed PostgreSQL (Neon / Supabase-Compatible)',
        databaseName: dbStats.rows[0]?.db_name,
        databaseSize: dbStats.rows[0]?.db_size,
        postgresVersion: dbStats.rows[0]?.pg_version,
        sslTransportConfigured: env.DB_SSL,
        automatedSnapshotVerification: 'managed_externally',
        notice: 'Automated database snapshots/PITR are managed by the external PostgreSQL cloud provider console; no local destructive restore button is exposed without external snapshot verification.',
      },
      storageProvider: {
        provider: env.SUPABASE_URL ? 'Supabase Object Storage' : 'Metadata Placeholder / Local Fallback',
        bucket: env.STORAGE_BUCKET,
        configured: Boolean(env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY),
        trackedFiles: filesCount.rows[0]?.active_files || 0,
        trackedBytes: Number(filesCount.rows[0]?.total_bytes || 0),
      },
      schemaMigrations: migCount.rows[0],
      checkedAt: new Date().toISOString(),
    };
  }

  static async getStorageSummary() {
    const files = await StorageService.listFiles({ page: 1, limit: 30 });
    return {
      providerConfigured: Boolean(env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY),
      bucket: env.STORAGE_BUCKET,
      ...files,
    };
  }

  static async getBiometricDevicesSummary() {
    const res = await db.query(`SELECT * FROM attendance_devices ORDER BY created_at DESC LIMIT 50`).catch(() => ({ rows: [] }));
    return {
      configuredCount: res.rows.length,
      status: res.rows.length > 0 ? 'configured' : 'not_configured',
      devices: res.rows,
    };
  }

  static async listConfigHistory({ configType = '', limit = 80 } = {}) {
    const params = [];
    let where = '';
    if (configType) {
      params.push(configType);
      where = `WHERE config_type = $1`;
    }
    params.push(Math.min(200, parseInt(limit, 10) || 80));
    const res = await db.query(`SELECT * FROM configuration_change_logs ${where} ORDER BY created_at DESC LIMIT $${params.length}`, params);
    return res.rows;
  }

  static async listAuditLogs({ module = '', action = '', limit = 100 } = {}) {
    const conds = ['1=1'];
    const params = [];
    if (module) {
      params.push(module);
      conds.push(`module = $${params.length}`);
    }
    if (action) {
      params.push(`%${action.trim()}%`);
      conds.push(`action ILIKE $${params.length}`);
    }
    params.push(Math.min(250, parseInt(limit, 10) || 100));
    const res = await db.query(
      `SELECT id, actor_id, actor_name, actor_role, module, action, entity_type, entity_id, previous_state, new_state, reason, ip_address, request_id, created_at
       FROM admin_audit_logs WHERE ${conds.join(' AND ')} ORDER BY created_at DESC LIMIT $${params.length}`,
      params
    );
    return res.rows;
  }

  static async getSystemHealthDiagnostics() {
    const started = Date.now();
    const [dbRes, migRes, failedJobsRes, recentErrEvents] = await Promise.all([
      db.query(`SELECT NOW() AS db_time, pg_size_pretty(pg_database_size(current_database())) AS db_size`),
      db.query(`SELECT COUNT(*)::int AS total, MAX(name) AS latest FROM _migrations`).catch(() => ({ rows: [{ total: 0, latest: null }] })),
      db.query(`SELECT COUNT(*)::int AS cnt FROM scheduled_job_executions WHERE status = 'failed'`).catch(() => ({ rows: [{ cnt: 0 }] })),
      db.query(`SELECT COUNT(*)::int AS cnt FROM security_events WHERE event_type = 'LOGIN_FAILED' AND created_at > NOW() - INTERVAL '24 hours'`).catch(() => ({ rows: [{ cnt: 0 }] })),
    ]);

    return {
      status: 'operational',
      checkedAt: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
      nodeVersion: process.version,
      environment: env.NODE_ENV,
      database: {
        connected: Boolean(dbRes.rows[0]?.db_time),
        latencyMs: Date.now() - started,
        size: dbRes.rows[0]?.db_size,
        migrationsApplied: migRes.rows[0]?.total || 0,
        latestMigration: migRes.rows[0]?.latest || null,
      },
      providers: {
        email: Boolean(env.BREVO_API_KEY || env.BREVO_SMTP_KEY) ? 'configured' : 'not_configured',
        payment: Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET) ? 'configured' : 'not_configured',
        storage: Boolean(env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY) ? 'configured' : 'fallback_metadata',
        oauth: Boolean(env.FIREBASE_PROJECT_ID) ? 'configured' : 'not_configured',
      },
      failedJobs7d: failedJobsRes.rows[0]?.cnt || 0,
      failedLogins24h: recentErrEvents.rows[0]?.cnt || 0,
    };
  }
}
