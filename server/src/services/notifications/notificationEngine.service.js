import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { env } from '../../config/env.js';
import { sendTransactionalEmail } from '../email.service.js';
import { AuditRepository } from '../../repositories/audit.repository.js';

const EXECUTIVE_ROLES = new Set(['chairman', 'super_admin', 'principal']);
const STAFF_SCOPED_ROLES = new Set(['faculty', 'librarian', 'accountant', 'admin_staff']);

const BASE_ALLOWED_VARIABLES = new Set([
  'student_name',
  'parent_name',
  'college_name',
  'amount',
  'due_date',
  'receipt_number',
  'exam_name',
  'assignment_title',
  'branch_name',
  'academic_year',
  'admission_number',
  'subject_name',
  'section_name',
  'book_title',
  'leave_status',
  'reference_code',
  'actor_name',
  'date',
  'time',
]);

const CATEGORY_PREFERENCE_COLUMN = {
  fees: 'fee_reminders',
  attendance: 'attendance_alerts',
  examinations: 'exam_alerts',
  exams: 'exam_alerts',
  homework: 'assignment_alerts',
  assignments: 'assignment_alerts',
  circulars: 'circular_alerts',
  announcement: 'circular_alerts',
  announcements: 'circular_alerts',
  events: 'event_alerts',
  security: 'security_alerts',
};

let emailTransportOverride = null;

/**
 * Allows deterministic provider transport injection during integration tests
 * without modifying production Brevo delivery behavior.
 */
export function setEmailTransportForTests(fn) {
  emailTransportOverride = typeof fn === 'function' ? fn : null;
}

/**
 * Escapes HTML special characters so dynamic template placeholders never inject markup.
 */
export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function extractPlaceholders(templateStr) {
  const matches = String(templateStr || '').match(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g) || [];
  return [...new Set(matches.map((m) => m.replace(/^\{\{\s*|\s*\}\}$/g, '')))];
}

function normalizeArray(val, fallback = ['in_app']) {
  if (Array.isArray(val) && val.length > 0) return [...new Set(val.map((x) => String(x).toLowerCase()))];
  return fallback;
}

function isWithinQuietHours(startStr, endStr, date = new Date()) {
  if (!startStr || !endStr) return false;
  const parseMinutes = (hhmm) => {
    const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm).trim());
    if (!m) return null;
    return Number(m[1]) * 60 + Number(m[2]);
  };
  const start = parseMinutes(startStr);
  const end = parseMinutes(endStr);
  if (start === null || end === null || start === end) return false;
  const nowMin = date.getHours() * 60 + date.getMinutes();
  return start < end ? nowMin >= start && nowMin < end : nowMin >= start || nowMin < end;
}

function classifyDeliveryFailure(message) {
  const msg = String(message || '').toLowerCase();
  if (!msg || msg.includes('timeout') || msg.includes('etimedout')) {
    return { classification: 'provider_timeout', isRetryable: true };
  }
  if (msg.includes('network') || msg.includes('econnreset') || msg.includes('503') || msg.includes('429')) {
    return { classification: 'temporary_network', isRetryable: true };
  }
  if (msg.includes('invalid') || msg.includes('not found') || msg.includes('bad email') || msg.includes('bounce')) {
    return { classification: 'invalid_recipient', isRetryable: false };
  }
  return { classification: 'permanent_rejection', isRetryable: false };
}

function computeNextRetryTimestamp(attemptNumber) {
  const delaySeconds = Math.min(3600, Math.pow(2, Math.max(1, attemptNumber)) * 60);
  return new Date(Date.now() + delaySeconds * 1000);
}

/**
 * Reports actual configured notification channel capabilities without fabricating readiness.
 */
export function getChannelCapabilities() {
  const smsConfigured = Boolean(process.env.TWILIO_ACCOUNT_SID || process.env.MSG91_AUTH_KEY);
  const pushConfigured = Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
  const emailConfigured = Boolean(env.BREVO_API_KEY);
  return {
    in_app: { configured: true, status: 'operational', provider: 'PostgreSQL In-App Feed' },
    email: {
      configured: emailConfigured,
      status: emailConfigured ? 'operational' : 'not_configured',
      provider: emailConfigured ? 'Brevo Transactional API' : 'Not Configured (Simulation Fallback Active)',
    },
    sms: {
      configured: smsConfigured,
      status: smsConfigured ? 'operational' : 'not_configured',
      provider: smsConfigured ? 'SMS Gateway' : 'Not Configured',
    },
    push: {
      configured: pushConfigured,
      status: pushConfigured ? 'operational' : 'not_configured',
      provider: pushConfigured ? 'WebPush VAPID' : 'Not Configured',
    },
  };
}

/**
 * Manages versioned notification templates with strict placeholder allowlist and safe HTML escaping.
 */
export const NotificationTemplateService = {
  async listTemplates({ category, channel, status, search } = {}) {
    const clauses = [];
    const params = [];
    if (category) {
      params.push(category);
      clauses.push(`LOWER(category) = LOWER($${params.length})`);
    }
    if (channel) {
      params.push(channel);
      clauses.push(`channel = $${params.length}`);
    }
    if (status) {
      params.push(status);
      clauses.push(`status = $${params.length}`);
    }
    if (search) {
      params.push(`%${search}%`);
      clauses.push(`(name ILIKE $${params.length} OR template_key ILIKE $${params.length} OR subject_template ILIKE $${params.length})`);
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const res = await query(`SELECT * FROM notification_templates ${where} ORDER BY category ASC, name ASC`, params);
    return res.rows;
  },

  async getCategories() {
    const res = await query(
      `SELECT category,
              COUNT(*)::int AS template_count,
              COUNT(*) FILTER (WHERE status = 'published')::int AS published_count
       FROM notification_templates
       GROUP BY category
       ORDER BY category ASC`
    );
    return res.rows;
  },

  async getTemplateDetail(idOrKey) {
    const tpl = (
      await query(
        `SELECT * FROM notification_templates WHERE id::text = $1 OR template_key = $1 LIMIT 1`,
        [String(idOrKey)]
      )
    ).rows[0];
    if (!tpl) throw ApiError.notFound('Notification template not found');
    const versions = (
      await query(
        `SELECT v.*, u.email AS changed_by_email
         FROM notification_template_versions v
         LEFT JOIN users u ON u.id = v.changed_by
         WHERE v.template_id = $1
         ORDER BY v.version_number DESC`,
        [tpl.id]
      )
    ).rows;
    return { ...tpl, versions };
  },

  validateTemplatePlaceholders(subjectTemplate, bodyTemplate, customAllowed = []) {
    const raw = `${subjectTemplate || ''} ${bodyTemplate || ''}`;
    if (/<script[\s>]/i.test(raw) || /javascript:/i.test(raw)) {
      throw ApiError.badRequest('Executable script content is not allowed in notification templates');
    }
    const allowed = new Set([...BASE_ALLOWED_VARIABLES, ...(customAllowed || [])]);
    const used = extractPlaceholders(raw);
    const invalid = used.filter((v) => !allowed.has(v));
    if (invalid.length > 0) {
      throw ApiError.badRequest(`Disallowed template placeholder(s): ${invalid.join(', ')}`);
    }
    return used;
  },

  renderTemplate(template, variables = {}, { escapeValues = true } = {}) {
    const mergedVars = { college_name: 'Apex Junior College', ...variables };
    const replaceFn = (str) =>
      String(str || '').replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (_, key) => {
        const val = mergedVars[key];
        if (val === undefined || val === null) return '';
        return escapeValues ? escapeHtml(val) : String(val);
      });
    return {
      subject: replaceFn(template.subject_template || template.title || ''),
      body: replaceFn(template.body_template || template.message || ''),
      usedVariables: extractPlaceholders(`${template.subject_template} ${template.body_template}`),
    };
  },

  async createOrUpdateTemplate(payload, actor, meta = {}) {
    const {
      id,
      template_key,
      name,
      category = 'general',
      channel = 'in_app',
      subject_template,
      body_template,
      allowed_variables = [...BASE_ALLOWED_VARIABLES],
      language = 'en',
      status = 'published',
      change_note = 'Updated template',
    } = payload;

    this.validateTemplatePlaceholders(subject_template, body_template, allowed_variables);

    return withTransaction(async (client) => {
      let existing = null;
      if (id) {
        existing = (await client.query(`SELECT * FROM notification_templates WHERE id = $1`, [id])).rows[0];
      } else if (template_key) {
        existing = (await client.query(`SELECT * FROM notification_templates WHERE template_key = $1`, [template_key])).rows[0];
      }

      let row;
      if (existing) {
        const nextVer = Number(existing.version_number || 1) + 1;
        row = (
          await client.query(
            `UPDATE notification_templates
             SET name = COALESCE($2, name),
                 category = COALESCE($3, category),
                 channel = COALESCE($4, channel),
                 subject_template = $5,
                 body_template = $6,
                 allowed_variables = $7,
                 language = COALESCE($8, language),
                 status = COALESCE($9, status),
                 version_number = $10,
                 updated_by = $11,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $1
             RETURNING *`,
            [existing.id, name, category, channel, subject_template, body_template, allowed_variables, language, status, nextVer, actor?.id || null]
          )
        ).rows[0];

        await client.query(
          `INSERT INTO notification_template_versions (template_id, version_number, subject_template, body_template, changed_by, change_note)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [row.id, nextVer, subject_template, body_template, actor?.id || null, change_note]
        );
      } else {
        const key = String(template_key || `TPL_${Date.now()}`).toUpperCase().replace(/[^A-Z0-9_]/g, '_');
        row = (
          await client.query(
            `INSERT INTO notification_templates
             (template_key, name, category, channel, subject_template, body_template, allowed_variables, language, status, version_number, created_by, updated_by)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 1, $10, $10)
             RETURNING *`,
            [key, name, category, channel, subject_template, body_template, allowed_variables, language, status, actor?.id || null]
          )
        ).rows[0];

        await client.query(
          `INSERT INTO notification_template_versions (template_id, version_number, subject_template, body_template, changed_by, change_note)
           VALUES ($1, 1, $2, $3, $4, $5)`,
          [row.id, subject_template, body_template, actor?.id || null, 'Initial version']
        );
      }

      await AuditRepository.record({
        client,
        userId: actor?.id,
        actorRole: actor?.role,
        module: 'notifications',
        action: existing ? 'NOTIFICATION_TEMPLATE_UPDATED' : 'NOTIFICATION_TEMPLATE_CREATED',
        entityType: 'notification_template',
        entityId: row.id,
        newValues: { template_key: row.template_key, version_number: row.version_number, status: row.status },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        requestId: meta.requestId,
      });

      return row;
    });
  },
};

/**
 * Resolves recipients cleanly using canonical user, enrollment, faculty, parent-link, and group tables.
 */
export const RecipientResolverService = {
  async resolveRecipients(filter = {}, actor = null, { enforceScope = true } = {}) {
    const actorRole = String(actor?.role || '').toLowerCase();
    if (enforceScope && actor && ['student', 'parent'].includes(actorRole)) {
      throw ApiError.forbidden('Students and parents cannot broadcast administrative notifications');
    }

    const userIds = Array.isArray(filter.userIds) ? filter.userIds.filter(Boolean) : [];
    const roles = Array.isArray(filter.roles) ? filter.roles.map((r) => String(r).toLowerCase()).filter(Boolean) : [];
    const branchId = filter.branchId ? Number(filter.branchId) : null;
    const yearId = filter.yearId ? Number(filter.yearId) : null;
    const sectionId = filter.sectionId ? Number(filter.sectionId) : null;
    const academicYearId = filter.academicYearId ? Number(filter.academicYearId) : null;
    const groupId = filter.groupId ? String(filter.groupId) : null;
    const studentId = filter.studentId ? String(filter.studentId) : null;
    const includeParents = Boolean(filter.includeParents);
    const sendToAll = Boolean(filter.sendToAll);

    if (enforceScope && actor && STAFF_SCOPED_ROLES.has(actorRole)) {
      if (sendToAll || roles.some((r) => EXECUTIVE_ROLES.has(r))) {
        throw ApiError.forbidden('Only Principal or Chairman can broadcast institution-wide or executive notices');
      }
    }

    const recipientMap = new Map();
    const addRows = (rows) => {
      for (const r of rows) {
        if (r?.id && !recipientMap.has(r.id)) {
          recipientMap.set(r.id, {
            id: r.id,
            email: r.email || null,
            phone: r.phone || null,
            role: String(r.role || '').toLowerCase(),
            displayName: r.display_name || r.email || 'User',
          });
        }
      }
    };

    if (userIds.length > 0) {
      const res = await query(
        `SELECT u.id, u.email, u.phone, LOWER(r.name) AS role,
                COALESCE(NULLIF(TRIM(CONCAT(sp.first_name,' ',sp.last_name)),''), NULLIF(TRIM(CONCAT(fp.first_name,' ',fp.last_name)),''), NULLIF(pp.father_name,''), NULLIF(pp.mother_name,''), NULLIF(pp.guardian_name,''), u.email) AS display_name
         FROM users u
         JOIN roles r ON r.id = u.role_id
         LEFT JOIN student_profiles sp ON sp.user_id = u.id AND sp.is_deleted = FALSE
         LEFT JOIN faculty_profiles fp ON fp.user_id = u.id AND fp.is_deleted = FALSE
         LEFT JOIN parent_profiles pp ON pp.user_id = u.id
         WHERE u.id = ANY($1::uuid[]) AND u.is_active = TRUE`,
        [userIds]
      );
      addRows(res.rows);
    }

    if (studentId) {
      const sRes = await query(
        `SELECT u.id, u.email, u.phone, LOWER(r.name) AS role,
                TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS display_name
         FROM student_profiles sp
         JOIN users u ON u.id = sp.user_id AND u.is_active = TRUE
         JOIN roles r ON r.id = u.role_id
         WHERE sp.id = $1 AND sp.is_deleted = FALSE`,
        [studentId]
      );
      addRows(sRes.rows);
      if (includeParents) {
        const pRes = await query(
          `SELECT u.id, u.email, u.phone, LOWER(r.name) AS role,
                  COALESCE(NULLIF(pp.father_name,''), NULLIF(pp.mother_name,''), NULLIF(pp.guardian_name,''), u.email) AS display_name
           FROM parent_student_links psl
           JOIN parent_profiles pp ON pp.id = psl.parent_id
           JOIN users u ON u.id = pp.user_id AND u.is_active = TRUE
           JOIN roles r ON r.id = u.role_id
           WHERE psl.student_id = $1
             AND COALESCE(LOWER(psl.verification_status), 'verified') IN ('verified', 'approved')`,
          [studentId]
        );
        addRows(pRes.rows);
      }
    }

    if (groupId) {
      const gRes = await query(
        `SELECT u.id, u.email, u.phone, LOWER(r.name) AS role, u.email AS display_name
         FROM communication_group_members cgm
         JOIN users u ON u.id = cgm.user_id AND u.is_active = TRUE
         JOIN roles r ON r.id = u.role_id
         WHERE cgm.group_id = $1`,
        [groupId]
      );
      addRows(gRes.rows);
    }

    if (sendToAll || roles.length > 0 || branchId || yearId || sectionId) {
      const conds = ['u.is_active = TRUE'];
      const params = [];

      if (roles.length > 0 && !sendToAll) {
        params.push(roles);
        conds.push(`LOWER(r.name) = ANY($${params.length}::text[])`);
      }

      if (branchId || yearId || sectionId || academicYearId) {
        const stuConds = [`se.status = 'enrolled'`];
        if (branchId) {
          params.push(branchId);
          stuConds.push(`se.branch_id = $${params.length}`);
        }
        if (yearId) {
          params.push(yearId);
          stuConds.push(`se.year_id = $${params.length}`);
        }
        if (sectionId) {
          params.push(sectionId);
          stuConds.push(`se.section_id = $${params.length}`);
        }
        if (academicYearId) {
          params.push(academicYearId);
          stuConds.push(`se.academic_year_id = $${params.length}`);
        }
        conds.push(`(
          EXISTS (
            SELECT 1 FROM student_profiles sp
            JOIN student_enrollments se ON se.student_id = sp.id
            WHERE sp.user_id = u.id AND sp.is_deleted = FALSE AND ${stuConds.join(' AND ')}
          )
          ${
            includeParents || roles.includes('parent')
              ? `OR EXISTS (
                  SELECT 1 FROM parent_profiles pp
                  JOIN parent_student_links psl ON psl.parent_id = pp.id
                  JOIN student_enrollments se ON se.student_id = psl.student_id
                  WHERE pp.user_id = u.id AND ${stuConds.join(' AND ')}
                )`
              : ''
          }
          ${
            branchId && (roles.length === 0 || roles.includes('faculty'))
              ? `OR EXISTS (
                  SELECT 1 FROM faculty_profiles fp
                  WHERE fp.user_id = u.id AND fp.is_deleted = FALSE AND fp.primary_branch_id = ${Number(branchId)}
                )`
              : ''
          }
        )`);
      }

      const qRes = await query(
        `SELECT u.id, u.email, u.phone, LOWER(r.name) AS role,
                COALESCE(NULLIF(TRIM(CONCAT(sp.first_name,' ',sp.last_name)),''), NULLIF(TRIM(CONCAT(fp.first_name,' ',fp.last_name)),''), NULLIF(pp.father_name,''), NULLIF(pp.mother_name,''), NULLIF(pp.guardian_name,''), u.email) AS display_name
         FROM users u
         JOIN roles r ON r.id = u.role_id
         LEFT JOIN student_profiles sp ON sp.user_id = u.id AND sp.is_deleted = FALSE
         LEFT JOIN faculty_profiles fp ON fp.user_id = u.id AND fp.is_deleted = FALSE
         LEFT JOIN parent_profiles pp ON pp.user_id = u.id
         WHERE ${conds.join(' AND ')}
         ORDER BY u.created_at DESC
         LIMIT 500`,
        params
      );
      addRows(qRes.rows);
    }

    return [...recipientMap.values()];
  },
};

/**
 * Core Notification Center, Event Dispatch, Preference Enforcement, Bulk Processing & Delivery Tracking.
 */
export const NotificationService = {
  getCapabilities() {
    return getChannelCapabilities();
  },

  async getPreferences(userId) {
    const row = (
      await query(`SELECT * FROM portal_notification_preferences WHERE user_id = $1 LIMIT 1`, [userId])
    ).rows[0];
    return (
      row || {
        user_id: userId,
        in_app_alerts: true,
        email_alerts: true,
        sms_alerts: false,
        push_alerts: false,
        attendance_alerts: true,
        fee_reminders: true,
        exam_alerts: true,
        assignment_alerts: true,
        circular_alerts: true,
        event_alerts: true,
        security_alerts: true,
        quiet_hours_start: null,
        quiet_hours_end: null,
        digest_frequency: 'instant',
        preferred_language: 'en',
      }
    );
  },

  async updatePreferences(userId, updates = {}, actor = null, meta = {}) {
    const existing = await this.getPreferences(userId);
    const merged = {
      in_app_alerts: updates.in_app_alerts ?? existing.in_app_alerts,
      email_alerts: updates.email_alerts ?? existing.email_alerts,
      sms_alerts: updates.sms_alerts ?? existing.sms_alerts,
      push_alerts: updates.push_alerts ?? existing.push_alerts,
      attendance_alerts: updates.attendance_alerts ?? existing.attendance_alerts,
      fee_reminders: updates.fee_reminders ?? existing.fee_reminders,
      exam_alerts: updates.exam_alerts ?? existing.exam_alerts,
      assignment_alerts: updates.assignment_alerts ?? existing.assignment_alerts,
      circular_alerts: updates.circular_alerts ?? existing.circular_alerts,
      event_alerts: updates.event_alerts ?? existing.event_alerts,
      security_alerts: updates.security_alerts ?? existing.security_alerts,
      quiet_hours_start: updates.quiet_hours_start !== undefined ? updates.quiet_hours_start : existing.quiet_hours_start,
      quiet_hours_end: updates.quiet_hours_end !== undefined ? updates.quiet_hours_end : existing.quiet_hours_end,
      digest_frequency: updates.digest_frequency ?? existing.digest_frequency ?? 'instant',
      preferred_language: updates.preferred_language ?? existing.preferred_language ?? 'en',
    };

    const row = (
      await query(
        `INSERT INTO portal_notification_preferences
         (user_id, in_app_alerts, email_alerts, sms_alerts, push_alerts, attendance_alerts, fee_reminders, exam_alerts, assignment_alerts, circular_alerts, event_alerts, security_alerts, quiet_hours_start, quiet_hours_end, digest_frequency, preferred_language, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,CURRENT_TIMESTAMP)
         ON CONFLICT (user_id) DO UPDATE SET
           in_app_alerts = EXCLUDED.in_app_alerts,
           email_alerts = EXCLUDED.email_alerts,
           sms_alerts = EXCLUDED.sms_alerts,
           push_alerts = EXCLUDED.push_alerts,
           attendance_alerts = EXCLUDED.attendance_alerts,
           fee_reminders = EXCLUDED.fee_reminders,
           exam_alerts = EXCLUDED.exam_alerts,
           assignment_alerts = EXCLUDED.assignment_alerts,
           circular_alerts = EXCLUDED.circular_alerts,
           event_alerts = EXCLUDED.event_alerts,
           security_alerts = EXCLUDED.security_alerts,
           quiet_hours_start = EXCLUDED.quiet_hours_start,
           quiet_hours_end = EXCLUDED.quiet_hours_end,
           digest_frequency = EXCLUDED.digest_frequency,
           preferred_language = EXCLUDED.preferred_language,
           updated_at = CURRENT_TIMESTAMP
         RETURNING *`,
        [
          userId,
          merged.in_app_alerts,
          merged.email_alerts,
          merged.sms_alerts,
          merged.push_alerts,
          merged.attendance_alerts,
          merged.fee_reminders,
          merged.exam_alerts,
          merged.assignment_alerts,
          merged.circular_alerts,
          merged.event_alerts,
          merged.security_alerts,
          merged.quiet_hours_start || null,
          merged.quiet_hours_end || null,
          merged.digest_frequency,
          merged.preferred_language,
        ]
      )
    ).rows[0];

    await AuditRepository.record({
      userId: actor?.id || userId,
      actorRole: actor?.role || 'user',
      module: 'notifications',
      action: 'NOTIFICATION_PREFERENCES_UPDATED',
      entityType: 'portal_notification_preferences',
      entityId: userId,
      newValues: merged,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      requestId: meta.requestId,
    });

    return row;
  },

  async executeChannelDelivery(notificationRow, recipient, channel, { idempotencyKey = null } = {}) {
    const ch = String(channel).toLowerCase();
    const attemptIdemKey = idempotencyKey ? `${idempotencyKey}:${ch}:1` : `${notificationRow.id}:${ch}:1`;
    const caps = getChannelCapabilities();

    if (ch === 'in_app') {
      const attempt = (
        await query(
          `INSERT INTO notification_delivery_attempts
           (notification_id, user_id, channel, provider_name, recipient_contact, status, attempt_number, max_attempts, idempotency_key)
           VALUES ($1,$2,'in_app','in_app_postgres',$3,'delivered',1,1,$4)
           ON CONFLICT (idempotency_key) DO NOTHING
           RETURNING *`,
          [notificationRow.id, recipient.id, recipient.id, attemptIdemKey]
        )
      ).rows[0];
      return { status: 'delivered', attempt };
    }

    if (ch === 'email') {
      if (!recipient.email) {
        const attempt = (
          await query(
            `INSERT INTO notification_delivery_attempts
             (notification_id, user_id, channel, provider_name, recipient_contact, status, error_classification, error_message, is_retryable, attempt_number, max_attempts, idempotency_key)
             VALUES ($1,$2,'email','brevo','','rejected','invalid_recipient','Recipient email missing',FALSE,1,3,$3)
             ON CONFLICT (idempotency_key) DO NOTHING
             RETURNING *`,
            [notificationRow.id, recipient.id, attemptIdemKey]
          )
        ).rows[0];
        return { status: 'rejected', attempt };
      }

      let emailResult;
      try {
        const transport = emailTransportOverride || sendTransactionalEmail;
        emailResult = await transport({
          to: recipient.email,
          subject: notificationRow.title,
          htmlContent: `<div style="font-family:sans-serif;line-height:1.5"><h3>${escapeHtml(notificationRow.title)}</h3><p>${escapeHtml(notificationRow.message)}</p></div>`,
          textContent: `${notificationRow.title}\n\n${notificationRow.message}`,
        });
      } catch (err) {
        emailResult = { success: false, error: err.message };
      }

      if (emailResult?.success) {
        const status = emailResult.simulated ? 'accepted' : 'accepted';
        const attempt = (
          await query(
            `INSERT INTO notification_delivery_attempts
             (notification_id, user_id, channel, provider_name, recipient_contact, status, provider_message_id, attempt_number, max_attempts, idempotency_key)
             VALUES ($1,$2,'email',$3,$4,$5,$6,1,3,$7)
             ON CONFLICT (idempotency_key) DO NOTHING
             RETURNING *`,
            [
              notificationRow.id,
              recipient.id,
              emailResult.simulated ? 'brevo_simulated' : 'brevo',
              recipient.email,
              status,
              emailResult.messageId || `sim-${notificationRow.id}`,
              attemptIdemKey,
            ]
          )
        ).rows[0];
        return { status, attempt };
      }

      const classified = classifyDeliveryFailure(emailResult?.error || 'Email delivery failure');
      const nextRetryAt = classified.isRetryable ? computeNextRetryTimestamp(1) : null;
      const attempt = (
        await query(
          `INSERT INTO notification_delivery_attempts
           (notification_id, user_id, channel, provider_name, recipient_contact, status, error_classification, error_message, is_retryable, attempt_number, max_attempts, next_retry_at, idempotency_key)
           VALUES ($1,$2,'email','brevo',$3,'failed',$4,$5,$6,1,3,$7,$8)
           ON CONFLICT (idempotency_key) DO NOTHING
           RETURNING *`,
          [
            notificationRow.id,
            recipient.id,
            recipient.email,
            classified.classification,
            emailResult?.error || 'Email send failed',
            classified.isRetryable,
            nextRetryAt,
            attemptIdemKey,
          ]
        )
      ).rows[0];
      return { status: 'failed', attempt };
    }

    // SMS or Push: explicitly mark not_configured when provider credentials are absent
    if (!caps[ch]?.configured) {
      const attempt = (
        await query(
          `INSERT INTO notification_delivery_attempts
           (notification_id, user_id, channel, provider_name, recipient_contact, status, error_classification, error_message, is_retryable, attempt_number, max_attempts, idempotency_key)
           VALUES ($1,$2,$3,$4,$5,'not_configured','not_configured',$6,FALSE,1,1,$7)
           ON CONFLICT (idempotency_key) DO NOTHING
           RETURNING *`,
          [
            notificationRow.id,
            recipient.id,
            ch,
            caps[ch]?.provider || 'Unconfigured',
            recipient.phone || recipient.email || recipient.id,
            `${ch.toUpperCase()} gateway credentials are not configured in server environment.`,
            attemptIdemKey,
          ]
        )
      ).rows[0];
      return { status: 'not_configured', attempt };
    }

    return { status: 'queued', attempt: null };
  },

  /**
   * Dispatches a structured notification safely across eligible recipients & channels with deduplication.
   */
  async dispatchToUsers({
    title,
    message,
    category = 'general',
    sourceModule = 'system',
    notificationType = 'info',
    priority = 'normal',
    actionUrl = null,
    channels = ['in_app'],
    recipients = [],
    relatedEntityType = null,
    relatedEntityId = null,
    idempotencyPrefix = null,
    scheduledFor = null,
    metadata = {},
    forceCritical = false,
  }) {
    const channelList = normalizeArray(channels, ['in_app']);
    const isScheduledFuture = Boolean(scheduledFor && new Date(scheduledFor).getTime() > Date.now() + 2000);
    const primaryChannel = channelList.includes('in_app') ? 'in_app' : channelList[0];

    const createdNotifications = [];
    let skippedByPreference = 0;
    let deduplicatedCount = 0;
    const deliveryAttempts = [];

    const userIds = recipients.map((r) => r.id);
    const prefRows = userIds.length
      ? (await query(`SELECT * FROM portal_notification_preferences WHERE user_id = ANY($1::uuid[])`, [userIds])).rows
      : [];
    const prefByUser = new Map(prefRows.map((p) => [p.user_id, p]));
    const catCol = CATEGORY_PREFERENCE_COLUMN[String(category || '').toLowerCase()];

    for (const recipient of recipients) {
      const pref = prefByUser.get(recipient.id);
      if (!forceCritical && priority !== 'urgent' && pref) {
        if (catCol && pref[catCol] === false) {
          skippedByPreference++;
          continue;
        }
        if (isWithinQuietHours(pref.quiet_hours_start, pref.quiet_hours_end)) {
          skippedByPreference++;
          continue;
        }
      }

      const activeChannels = channelList.filter((ch) => {
        if (forceCritical || priority === 'urgent' || !pref) return true;
        if (ch === 'in_app') return pref.in_app_alerts !== false;
        if (ch === 'email') return pref.email_alerts !== false;
        if (ch === 'sms') return pref.sms_alerts === true;
        if (ch === 'push') return pref.push_alerts === true;
        return true;
      });

      if (activeChannels.length === 0) {
        skippedByPreference++;
        continue;
      }

      const idemKey = idempotencyPrefix ? `${idempotencyPrefix}:${recipient.id}` : null;
      const inserted = (
        await query(
          `INSERT INTO notifications
           (user_id, title, message, notification_type, action_url, channel, delivery_status, idempotency_key, related_entity_type, related_entity_id, category, source_module, priority, scheduled_for, sent_at, metadata)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
           ON CONFLICT (idempotency_key, user_id) WHERE idempotency_key IS NOT NULL DO NOTHING
           RETURNING *`,
          [
            recipient.id,
            String(title).slice(0, 250),
            String(message),
            notificationType,
            actionUrl,
            primaryChannel,
            isScheduledFuture ? 'scheduled' : 'queued',
            idemKey,
            relatedEntityType,
            relatedEntityId ? String(relatedEntityId) : null,
            category,
            sourceModule,
            priority,
            scheduledFor ? new Date(scheduledFor) : null,
            isScheduledFuture ? null : new Date(),
            JSON.stringify({ ...metadata, requestedChannels: activeChannels }),
          ]
        )
      ).rows[0];

      if (!inserted) {
        deduplicatedCount++;
        continue;
      }

      if (!isScheduledFuture) {
        const statuses = [];
        for (const ch of activeChannels) {
          const res = await this.executeChannelDelivery(inserted, recipient, ch, { idempotencyKey: idemKey });
          statuses.push(res.status);
          if (res.attempt) deliveryAttempts.push(res.attempt);
        }
        const finalStatus = statuses.includes('delivered') || statuses.includes('accepted')
          ? 'delivered'
          : statuses.includes('not_configured') && statuses.every((s) => s === 'not_configured')
            ? 'not_configured'
            : 'failed';
        const failureReason = deliveryAttempts.find((a) => a?.notification_id === inserted.id && a.error_message)?.error_message || null;
        const updated = (
          await query(
            `UPDATE notifications SET delivery_status = $2, failure_reason = $3, sent_at = COALESCE(sent_at, CURRENT_TIMESTAMP) WHERE id = $1 RETURNING *`,
            [inserted.id, finalStatus, failureReason]
          )
        ).rows[0];
        createdNotifications.push(updated || inserted);
      } else {
        createdNotifications.push(inserted);
      }
    }

    return {
      createdCount: createdNotifications.length,
      deduplicatedCount,
      skippedByPreference,
      notifications: createdNotifications,
      deliveryAttempts,
    };
  },

  async getUserUnreadCount(userId) {
    const res = await query(
      `SELECT COUNT(*)::int AS unread_count
       FROM notifications
       WHERE user_id = $1
         AND is_read = FALSE
         AND is_archived = FALSE
         AND delivery_status <> 'scheduled'
         AND (scheduled_for IS NULL OR scheduled_for <= CURRENT_TIMESTAMP)`,
      [userId]
    );
    return res.rows[0]?.unread_count || 0;
  },

  async listUserNotifications(userId, { filter = 'all', category, channel, search, page = 1, limit = 30 } = {}) {
    const clauses = [
      `user_id = $1`,
      `delivery_status <> 'scheduled'`,
      `(scheduled_for IS NULL OR scheduled_for <= CURRENT_TIMESTAMP)`,
    ];
    const params = [userId];

    if (filter === 'unread') {
      clauses.push(`is_read = FALSE AND is_archived = FALSE`);
    } else if (filter === 'read') {
      clauses.push(`is_read = TRUE AND is_archived = FALSE`);
    } else if (filter === 'archived') {
      clauses.push(`is_archived = TRUE`);
    } else {
      clauses.push(`is_archived = FALSE`);
    }

    if (category) {
      params.push(category);
      clauses.push(`LOWER(category) = LOWER($${params.length})`);
    }
    if (channel) {
      params.push(channel);
      clauses.push(`LOWER(channel) = LOWER($${params.length})`);
    }
    if (search) {
      params.push(`%${search}%`);
      clauses.push(`(title ILIKE $${params.length} OR message ILIKE $${params.length})`);
    }

    const lim = Math.min(100, Math.max(1, Number(limit) || 30));
    const offset = (Math.max(1, Number(page) || 1) - 1) * lim;
    const where = clauses.join(' AND ');

    const [rowsRes, countRes, unreadCount] = await Promise.all([
      query(
        `SELECT * FROM notifications WHERE ${where} ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, lim, offset]
      ),
      query(`SELECT COUNT(*)::int AS total FROM notifications WHERE ${where}`, params),
      this.getUserUnreadCount(userId),
    ]);

    return {
      items: rowsRes.rows,
      total: countRes.rows[0]?.total || 0,
      unreadCount,
      page: Number(page) || 1,
      limit: lim,
    };
  },

  async markAsRead(userId, notificationId) {
    const row = (
      await query(
        `UPDATE notifications SET is_read = TRUE, read_at = COALESCE(read_at, CURRENT_TIMESTAMP)
         WHERE id = $1 AND user_id = $2 RETURNING *`,
        [notificationId, userId]
      )
    ).rows[0];
    if (!row) throw ApiError.notFound('Notification not found');
    return row;
  },

  async markAsUnread(userId, notificationId) {
    const row = (
      await query(
        `UPDATE notifications SET is_read = FALSE, read_at = NULL
         WHERE id = $1 AND user_id = $2 RETURNING *`,
        [notificationId, userId]
      )
    ).rows[0];
    if (!row) throw ApiError.notFound('Notification not found');
    return row;
  },

  async markAllAsRead(userId) {
    const res = await query(
      `UPDATE notifications SET is_read = TRUE, read_at = COALESCE(read_at, CURRENT_TIMESTAMP)
       WHERE user_id = $1 AND is_read = FALSE`,
      [userId]
    );
    return { updated: res.rowCount || 0 };
  },

  async archiveNotification(userId, notificationId) {
    const row = (
      await query(
        `UPDATE notifications SET is_archived = TRUE WHERE id = $1 AND user_id = $2 RETURNING *`,
        [notificationId, userId]
      )
    ).rows[0];
    if (!row) throw ApiError.notFound('Notification not found');
    return row;
  },

  async createManualNotification(payload, actor, meta = {}) {
    const {
      title,
      message,
      template_key,
      variables = {},
      category = 'general',
      source_module = 'admin_notification_center',
      priority = 'normal',
      channels = ['in_app'],
      action_url = null,
      scheduled_for = null,
      recipient_filter = {},
      preview_only = false,
      force_critical = false,
      idempotency_key = null,
    } = payload;

    let finalTitle = title;
    let finalMessage = message;
    let finalCategory = category;

    if (template_key) {
      const tpl = await NotificationTemplateService.getTemplateDetail(template_key);
      const rendered = NotificationTemplateService.renderTemplate(tpl, variables);
      finalTitle = finalTitle || rendered.subject;
      finalMessage = finalMessage || rendered.body;
      finalCategory = finalCategory || tpl.category;
    }

    if (!finalTitle || !finalMessage) {
      throw ApiError.badRequest('Notification title and message are required');
    }

    const recipients = await RecipientResolverService.resolveRecipients(recipient_filter, actor);
    if (preview_only) {
      return {
        preview: true,
        recipientCount: recipients.length,
        sampleRecipients: recipients.slice(0, 15),
        renderedTitle: finalTitle,
        renderedMessage: finalMessage,
        channels: normalizeArray(channels, ['in_app']),
        capabilities: getChannelCapabilities(),
      };
    }

    if (recipients.length === 0) {
      throw ApiError.badRequest('No matching active recipients found for the selected filter');
    }

    const result = await this.dispatchToUsers({
      title: finalTitle,
      message: finalMessage,
      category: finalCategory,
      sourceModule: source_module,
      priority,
      actionUrl: action_url,
      channels,
      recipients,
      scheduledFor: scheduled_for,
      idempotencyPrefix: idempotency_key || `manual:${Date.now()}:${actor?.id || 'sys'}`,
      forceCritical: force_critical,
      metadata: { createdBy: actor?.id || null, templateKey: template_key || null },
    });

    await AuditRepository.record({
      userId: actor?.id,
      actorRole: actor?.role,
      module: 'notifications',
      action: scheduled_for ? 'NOTIFICATION_SCHEDULED' : 'NOTIFICATION_DISPATCHED',
      entityType: 'notification_dispatch',
      entityId: String(result.createdCount),
      newValues: { title: finalTitle, category: finalCategory, channels, recipientCount: recipients.length, createdCount: result.createdCount },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      requestId: meta.requestId,
    });

    return result;
  },

  async createBulkNotification(payload, actor, meta = {}) {
    const {
      title,
      message,
      category = 'announcement',
      channels = ['in_app'],
      audience_filter = {},
      scheduled_for = null,
      priority = 'normal',
      action_url = null,
    } = payload;

    const recipients = await RecipientResolverService.resolveRecipients(audience_filter, actor);
    if (recipients.length === 0) {
      throw ApiError.badRequest('No eligible recipients found for bulk campaign');
    }

    const job = (
      await query(
        `INSERT INTO notification_bulk_jobs
         (title, message, category, audience_filter, channels, total_recipients, status, scheduled_for, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
         RETURNING *`,
        [
          title,
          message,
          category,
          JSON.stringify(audience_filter),
          normalizeArray(channels, ['in_app']),
          recipients.length,
          scheduled_for ? 'scheduled' : 'processing',
          scheduled_for ? new Date(scheduled_for) : null,
          actor?.id || null,
        ]
      )
    ).rows[0];

    let processed = 0;
    let failed = 0;
    const chunkSize = 50;
    for (let i = 0; i < recipients.length; i += chunkSize) {
      const chunk = recipients.slice(i, i + chunkSize);
      const res = await this.dispatchToUsers({
        title,
        message,
        category,
        sourceModule: 'bulk_notifications',
        priority,
        actionUrl: action_url,
        channels,
        recipients: chunk,
        scheduledFor: scheduled_for,
        idempotencyPrefix: `bulk:${job.id}`,
        relatedEntityType: 'notification_bulk_job',
        relatedEntityId: job.id,
      });
      processed += res.createdCount;
      failed += res.deliveryAttempts.filter((a) => a?.status === 'failed' || a?.status === 'rejected').length;
    }

    const updatedJob = (
      await query(
        `UPDATE notification_bulk_jobs
         SET processed_count = $2, failed_count = $3, status = $4, updated_at = CURRENT_TIMESTAMP
         WHERE id = $1 RETURNING *`,
        [job.id, processed, failed, scheduled_for ? 'scheduled' : failed > 0 && processed === 0 ? 'partial' : 'completed']
      )
    ).rows[0];

    await AuditRepository.record({
      userId: actor?.id,
      actorRole: actor?.role,
      module: 'notifications',
      action: 'BULK_NOTIFICATION_PROCESSED',
      entityType: 'notification_bulk_job',
      entityId: job.id,
      newValues: { total: recipients.length, processed, failed, channels },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      requestId: meta.requestId,
    });

    return updatedJob;
  },

  async listBulkJobs() {
    return (
      await query(
        `SELECT nbj.*, u.email AS created_by_email
         FROM notification_bulk_jobs nbj
         LEFT JOIN users u ON u.id = nbj.created_by
         ORDER BY nbj.created_at DESC LIMIT 100`
      )
    ).rows;
  },

  async listAdminNotifications({ status, channel, category, sourceModule, priority, isRead, search, page = 1, limit = 40 } = {}) {
    const clauses = [];
    const params = [];

    if (status === 'scheduled') {
      clauses.push(`n.delivery_status = 'scheduled'`);
    } else if (status === 'failed') {
      clauses.push(`n.delivery_status IN ('failed','rejected','dead_letter','not_configured')`);
    } else if (status) {
      params.push(status);
      clauses.push(`n.delivery_status = $${params.length}`);
    }

    if (channel) {
      params.push(channel);
      clauses.push(`LOWER(n.channel) = LOWER($${params.length})`);
    }
    if (category) {
      params.push(category);
      clauses.push(`LOWER(n.category) = LOWER($${params.length})`);
    }
    if (sourceModule) {
      params.push(sourceModule);
      clauses.push(`LOWER(n.source_module) = LOWER($${params.length})`);
    }
    if (priority) {
      params.push(priority);
      clauses.push(`LOWER(n.priority) = LOWER($${params.length})`);
    }
    if (isRead === 'true' || isRead === true) clauses.push(`n.is_read = TRUE`);
    if (isRead === 'false' || isRead === false) clauses.push(`n.is_read = FALSE`);
    if (search) {
      params.push(`%${search}%`);
      clauses.push(`(n.title ILIKE $${params.length} OR n.message ILIKE $${params.length} OR u.email ILIKE $${params.length})`);
    }

    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const lim = Math.min(100, Math.max(1, Number(limit) || 40));
    const offset = (Math.max(1, Number(page) || 1) - 1) * lim;

    const [rowsRes, countRes] = await Promise.all([
      query(
        `SELECT n.*, u.email AS recipient_email, LOWER(r.name) AS recipient_role
         FROM notifications n
         LEFT JOIN users u ON u.id = n.user_id
         LEFT JOIN roles r ON r.id = u.role_id
         ${where}
         ORDER BY n.created_at DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, lim, offset]
      ),
      query(`SELECT COUNT(*)::int AS total FROM notifications n LEFT JOIN users u ON u.id = n.user_id ${where}`, params),
    ]);

    return { items: rowsRes.rows, total: countRes.rows[0]?.total || 0, page: Number(page) || 1, limit: lim };
  },

  async listDeliveryAttempts({ channel, status, notificationId, limit = 80 } = {}) {
    const clauses = [];
    const params = [];
    if (channel) {
      params.push(channel);
      clauses.push(`LOWER(nda.channel) = LOWER($${params.length})`);
    }
    if (status) {
      params.push(status);
      clauses.push(`LOWER(nda.status) = LOWER($${params.length})`);
    }
    if (notificationId) {
      params.push(notificationId);
      clauses.push(`nda.notification_id = $${params.length}`);
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    return (
      await query(
        `SELECT nda.*, n.title AS notification_title, n.category, n.source_module
         FROM notification_delivery_attempts nda
         LEFT JOIN notifications n ON n.id = nda.notification_id
         ${where}
         ORDER BY nda.created_at DESC
         LIMIT ${Math.min(200, Number(limit) || 80)}`,
        params
      )
    ).rows;
  },

  async retryDeliveryAttempt(attemptId, actor = null, meta = {}) {
    const attempt = (
      await query(`SELECT * FROM notification_delivery_attempts WHERE id = $1`, [attemptId])
    ).rows[0];
    if (!attempt) throw ApiError.notFound('Delivery attempt not found');
    if (['delivered', 'accepted', 'not_configured'].includes(attempt.status)) {
      throw ApiError.badRequest(`Attempt in state "${attempt.status}" cannot be retried`);
    }
    if (attempt.attempt_number >= attempt.max_attempts) {
      const dl = (
        await query(
          `UPDATE notification_delivery_attempts
           SET status = 'dead_letter', is_retryable = FALSE, updated_at = CURRENT_TIMESTAMP
           WHERE id = $1 RETURNING *`,
          [attemptId]
        )
      ).rows[0];
      return { attempt: dl, deadLettered: true };
    }

    const notif = (await query(`SELECT * FROM notifications WHERE id = $1`, [attempt.notification_id])).rows[0];
    const user = (await query(`SELECT id, email, phone FROM users WHERE id = $1`, [attempt.user_id])).rows[0];
    const nextAttemptNum = Number(attempt.attempt_number || 1) + 1;

    if (attempt.channel === 'email' && notif && user?.email) {
      const transport = emailTransportOverride || sendTransactionalEmail;
      let res;
      try {
        res = await transport({
          to: user.email,
          subject: notif.title,
          htmlContent: `<p>${escapeHtml(notif.message)}</p>`,
          textContent: notif.message,
        });
      } catch (err) {
        res = { success: false, error: err.message };
      }

      if (res?.success) {
        const updated = (
          await query(
            `UPDATE notification_delivery_attempts
             SET status = 'accepted', provider_message_id = COALESCE($2, provider_message_id), attempt_number = $3,
                 is_retryable = FALSE, error_message = NULL, error_classification = NULL, next_retry_at = NULL, updated_at = CURRENT_TIMESTAMP
             WHERE id = $1 RETURNING *`,
            [attemptId, res.messageId || `retry-${Date.now()}`, nextAttemptNum]
          )
        ).rows[0];
        await query(`UPDATE notifications SET delivery_status = 'delivered', failure_reason = NULL WHERE id = $1`, [notif.id]);
        await AuditRepository.record({
          userId: actor?.id,
          actorRole: actor?.role,
          module: 'notifications',
          action: 'DELIVERY_ATTEMPT_RETRIED_SUCCESS',
          entityType: 'notification_delivery_attempt',
          entityId: attemptId,
          newValues: { attempt_number: nextAttemptNum, status: 'accepted' },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
          requestId: meta.requestId,
        });
        return { attempt: updated, deadLettered: false };
      }

      const exhausted = nextAttemptNum >= attempt.max_attempts;
      const nextRetryAt = exhausted ? null : computeNextRetryTimestamp(nextAttemptNum);
      const updated = (
        await query(
          `UPDATE notification_delivery_attempts
           SET status = $2, attempt_number = $3, is_retryable = $4, next_retry_at = $5,
               error_message = $6, updated_at = CURRENT_TIMESTAMP
           WHERE id = $1 RETURNING *`,
          [attemptId, exhausted ? 'dead_letter' : 'failed', nextAttemptNum, !exhausted, nextRetryAt, res?.error || 'Retry failed']
        )
      ).rows[0];
      return { attempt: updated, deadLettered: exhausted };
    }

    throw ApiError.badRequest('Channel retry requires valid notification and recipient contact');
  },

  async handleDeliveryWebhook({ providerMessageId, event, reason = null }) {
    if (!providerMessageId || !event) {
      throw ApiError.badRequest('providerMessageId and event are required');
    }
    const normalized = String(event).toLowerCase();
    let newStatus = 'delivered';
    let retryable = false;
    let errClass = null;

    if (['bounce', 'bounced', 'hard_bounce'].includes(normalized)) {
      newStatus = 'bounced';
      errClass = 'invalid_recipient';
    } else if (['rejected', 'blocked', 'spam'].includes(normalized)) {
      newStatus = 'rejected';
      errClass = 'permanent_rejection';
    } else if (['deferred', 'soft_bounce'].includes(normalized)) {
      newStatus = 'failed';
      retryable = true;
      errClass = 'temporary_network';
    }

    const row = (
      await query(
        `UPDATE notification_delivery_attempts
         SET status = $2,
             error_classification = $3,
             error_message = $4,
             is_retryable = $5,
             next_retry_at = CASE WHEN $5 THEN CURRENT_TIMESTAMP + interval '2 minutes' ELSE NULL END,
             updated_at = CURRENT_TIMESTAMP
         WHERE provider_message_id = $1
         RETURNING *`,
        [providerMessageId, newStatus, errClass, reason, retryable]
      )
    ).rows[0];
    if (!row) throw ApiError.notFound('Provider message ID not found');

    if (row.notification_id) {
      await query(`UPDATE notifications SET delivery_status = $2, failure_reason = $3 WHERE id = $1`, [
        row.notification_id,
        newStatus === 'delivered' ? 'delivered' : 'failed',
        reason,
      ]);
    }
    return row;
  },

  async getOverviewStats() {
    const [notifCounts, channelBreakdown, ruleStats, reminderStats, jobStats, workflowStats, bulkStats] = await Promise.all([
      query(`SELECT
               COUNT(*)::int AS total_notifications,
               COUNT(*) FILTER (WHERE is_read = FALSE)::int AS unread_notifications,
               COUNT(*) FILTER (WHERE is_read = TRUE)::int AS read_notifications,
               COUNT(*) FILTER (WHERE delivery_status = 'scheduled')::int AS scheduled_notifications,
               COUNT(*) FILTER (WHERE delivery_status IN ('failed','rejected','dead_letter'))::int AS failed_notifications,
               COUNT(*) FILTER (WHERE delivery_status IN ('delivered','sent'))::int AS delivered_notifications
             FROM notifications`),
      query(`SELECT channel, status, COUNT(*)::int AS count FROM notification_delivery_attempts GROUP BY channel, status ORDER BY channel, status`),
      query(`SELECT COUNT(*)::int AS total_rules, COUNT(*) FILTER (WHERE is_active = TRUE)::int AS active_rules FROM notification_rules`),
      query(`SELECT COUNT(*)::int AS total_reminders, COUNT(*) FILTER (WHERE status = 'active')::int AS active_reminders, COUNT(*) FILTER (WHERE status = 'stopped_by_rule')::int AS auto_stopped_reminders FROM notification_reminders`),
      query(`SELECT
               (SELECT COUNT(*)::int FROM scheduled_jobs) AS total_jobs,
               (SELECT COUNT(*)::int FROM scheduled_jobs WHERE is_enabled = TRUE) AS enabled_jobs,
               (SELECT COUNT(*)::int FROM scheduled_job_executions WHERE status = 'failed') AS failed_executions,
               (SELECT COUNT(*)::int FROM scheduled_job_executions WHERE status = 'dead_letter') AS dead_letter_executions`),
      query(`SELECT COUNT(*)::int AS total_workflows, COUNT(*) FILTER (WHERE is_active = TRUE)::int AS active_workflows FROM workflow_automations`),
      query(`SELECT COUNT(*)::int AS total_bulk_jobs FROM notification_bulk_jobs`),
    ]);

    return {
      summary: notifCounts.rows[0],
      channelBreakdown: channelBreakdown.rows,
      rules: ruleStats.rows[0],
      reminders: reminderStats.rows[0],
      jobs: jobStats.rows[0],
      workflows: workflowStats.rows[0],
      bulkJobs: bulkStats.rows[0],
      capabilities: getChannelCapabilities(),
    };
  },

  async getDeliveryReports({ days = 14 } = {}) {
    const windowDays = Math.min(90, Math.max(1, Number(days) || 14));
    const [byChannel, dailySeries, failuresByReason] = await Promise.all([
      query(
        `SELECT channel,
                COUNT(*)::int AS total,
                COUNT(*) FILTER (WHERE status IN ('delivered','accepted'))::int AS succeeded,
                COUNT(*) FILTER (WHERE status IN ('failed','bounced','rejected','dead_letter'))::int AS failed,
                COUNT(*) FILTER (WHERE status = 'not_configured')::int AS not_configured
         FROM notification_delivery_attempts
         WHERE created_at >= CURRENT_TIMESTAMP - ($1 || ' days')::interval
         GROUP BY channel`,
        [windowDays]
      ),
      query(
        `SELECT DATE(created_at) AS day,
                COUNT(*)::int AS total,
                COUNT(*) FILTER (WHERE status IN ('delivered','accepted'))::int AS delivered,
                COUNT(*) FILTER (WHERE status IN ('failed','bounced','rejected','dead_letter'))::int AS failed
         FROM notification_delivery_attempts
         WHERE created_at >= CURRENT_TIMESTAMP - ($1 || ' days')::interval
         GROUP BY DATE(created_at)
         ORDER BY day DESC`,
        [windowDays]
      ),
      query(
        `SELECT COALESCE(error_classification, 'unknown') AS reason, COUNT(*)::int AS count
         FROM notification_delivery_attempts
         WHERE status IN ('failed','bounced','rejected','dead_letter','not_configured')
           AND created_at >= CURRENT_TIMESTAMP - ($1 || ' days')::interval
         GROUP BY COALESCE(error_classification, 'unknown')
         ORDER BY count DESC`,
        [windowDays]
      ),
    ]);

    return {
      windowDays,
      byChannel: byChannel.rows,
      dailySeries: dailySeries.rows,
      failuresByReason: failuresByReason.rows,
      capabilities: getChannelCapabilities(),
    };
  },

  async listAuditHistory({ limit = 80 } = {}) {
    return (
      await query(
        `SELECT al.*, u.email AS actor_email
         FROM audit_logs al
         LEFT JOIN users u ON u.id = al.user_id
         WHERE al.module IN ('notifications', 'communication')
         ORDER BY al.created_at DESC
         LIMIT ${Math.min(200, Number(limit) || 80)}`
      )
    ).rows;
  },
};
