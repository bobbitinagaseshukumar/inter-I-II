import crypto from 'crypto';
import { db, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { cache } from '../../utils/cache.js';
import { AuditRepository } from '../../repositories/audit.repository.js';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function generateBase32Secret(bytes = 20) {
  const buf = crypto.randomBytes(bytes);
  let out = '';
  let bits = 0;
  let value = 0;
  for (const b of buf) {
    value = (value << 8) | b;
    bits += 8;
    while (bits >= 5) {
      out += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

function decodeBase32(str) {
  const clean = String(str || '').toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const bytes = [];
  for (const ch of clean) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx < 0) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

/**
 * Generates RFC 6238 TOTP code for a given Base32 secret & time step.
 */
export function generateTotpCode(secretBase32, stepOffset = 0, digits = 6) {
  const key = decodeBase32(secretBase32);
  const counter = Math.floor(Date.now() / 1000 / 30) + stepOffset;
  const msg = Buffer.alloc(8);
  msg.writeBigInt64BE(BigInt(counter), 0);
  const hmac = crypto.createHmac('sha1', key).update(msg).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code = ((hmac.readUInt32BE(offset) & 0x7fffffff) % 10 ** digits).toString().padStart(digits, '0');
  return code;
}

export function verifyTotpCode(secretBase32, inputCode) {
  const clean = String(inputCode || '').trim();
  if (!/^\d{6}$/.test(clean) || !secretBase32) return false;
  for (const offset of [-1, 0, 1]) {
    if (generateTotpCode(secretBase32, offset) === clean) return true;
  }
  return false;
}

const isExecutive = (actor) => ['chairman', 'super_admin'].includes(String(actor?.role || '').toLowerCase());

async function recordSecAudit(actor, { action, entityType, entityId, prev = null, next = null, reason = null, meta = {} }) {
  await AuditRepository.record({
    userId: actor?.id || actor?.userId || null,
    actorName: actor?.name || actor?.email || actor?.role || 'System',
    actorRole: actor?.role || 'system',
    module: 'security',
    action,
    entityType,
    entityId: entityId ? String(entityId) : null,
    previousValues: prev,
    newValues: next,
    reason,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    requestId: meta.requestId,
  });
}

export const SecurityOverviewService = {
  async getOverview(filters = {}) {
    const days = Math.min(365, Math.max(1, Number(filters.days) || 30));
    const roleFilter = filters.role || null;
    const userIdFilter = filters.userId || null;

    const eventConds = [`created_at >= CURRENT_TIMESTAMP - ($1 || ' days')::interval`];
    const eventParams = [days];
    if (userIdFilter) {
      eventParams.push(userIdFilter);
      eventConds.push(`user_id = $${eventParams.length}`);
    }

    const userConds = [`u.is_deleted = FALSE`];
    const userParams = [];
    if (roleFilter) {
      userParams.push(roleFilter);
      userConds.push(`LOWER(r.name) = LOWER($${userParams.length})`);
    }

    const [
      userCountsRes,
      mfaGapRes,
      privCountRes,
      eventStatsRes,
      sessStatsRes,
      permChangesRes,
      incidentStatsRes,
      vulnStatsRes,
      backupRes,
      restoreRes,
      intWarnRes,
      expiredRes,
    ] = await Promise.all([
      db.query(
        `SELECT
           COUNT(*) FILTER (WHERE u.is_active = TRUE AND COALESCE(u.is_locked, FALSE) = FALSE)::int AS active_users,
           COUNT(*) FILTER (WHERE COALESCE(u.is_locked, FALSE) = TRUE)::int AS locked_accounts,
           COUNT(*) FILTER (WHERE u.is_active = FALSE)::int AS suspended_accounts
         FROM users u JOIN roles r ON r.id = u.role_id WHERE ${userConds.join(' AND ')}`,
        userParams
      ),
      db.query(`SELECT COUNT(*)::int AS cnt FROM users WHERE is_deleted = FALSE AND is_active = TRUE AND (COALESCE(mfa_enabled, FALSE) = FALSE OR mfa_method = 'none')`),
      db.query(`SELECT COUNT(*)::int AS cnt FROM users u JOIN roles r ON r.id = u.role_id WHERE u.is_deleted = FALSE AND LOWER(r.name) IN ('chairman','super_admin','principal','accountant')`),
      db.query(
        `SELECT
           COUNT(*) FILTER (WHERE event_type = 'LOGIN_FAILED')::int AS failed_logins,
           COUNT(*) FILTER (WHERE event_type IN ('LOGIN_PORTAL_MISMATCH','MFA_FAILED','SUSPICIOUS_ACTIVITY'))::int AS suspicious_events,
           COUNT(*) FILTER (WHERE event_type = 'UNAUTHORIZED_ACCESS')::int AS unauthorized_api_attempts
         FROM security_events WHERE ${eventConds.join(' AND ')}`,
        eventParams
      ),
      db.query(
        `SELECT
           COUNT(*) FILTER (WHERE is_revoked = FALSE AND expires_at > CURRENT_TIMESTAMP)::int AS active_sessions,
           COUNT(*) FILTER (WHERE is_revoked = TRUE AND logout_at >= CURRENT_TIMESTAMP - INTERVAL '7 days')::int AS revoked_sessions_7d
         FROM user_tokens`
      ),
      db.query(`SELECT COUNT(*)::int AS cnt FROM role_assignment_history WHERE created_at >= CURRENT_TIMESTAMP - ($1 || ' days')::interval`, [days]).catch(() => ({ rows: [{ cnt: 0 }] })),
      db.query(
        `SELECT
           COUNT(*) FILTER (WHERE status IN ('open','investigating','contained'))::int AS open_incidents,
           COUNT(*) FILTER (WHERE severity = 'critical' AND status <> 'closed')::int AS critical_incidents
         FROM security_incidents`
      ),
      db.query(`SELECT COUNT(*) FILTER (WHERE fix_status IN ('open','triaged'))::int AS open_vulnerabilities FROM security_vulnerability_findings`),
      db.query(`SELECT backup_ref, status, backup_timestamp FROM backup_records WHERE status = 'verified' ORDER BY backup_timestamp DESC LIMIT 1`),
      db.query(`SELECT id, status, finished_at, records_validated FROM restore_test_runs WHERE status = 'passed' ORDER BY finished_at DESC LIMIT 1`),
      db.query(`SELECT COUNT(*)::int AS cnt FROM integration_configurations WHERE is_enabled = TRUE AND COALESCE(last_check_status, '') NOT IN ('connected','')`),
      db.query(`SELECT COUNT(*)::int AS cnt FROM user_role_assignments WHERE is_active = TRUE AND expires_at IS NOT NULL AND expires_at < CURRENT_TIMESTAMP`).catch(() => ({ rows: [{ cnt: 0 }] })),
    ]);

    return {
      windowDays: days,
      metrics: {
        activeUsers: userCountsRes.rows[0]?.active_users || 0,
        lockedAccounts: userCountsRes.rows[0]?.locked_accounts || 0,
        suspendedAccounts: userCountsRes.rows[0]?.suspended_accounts || 0,
        failedLoginAttempts: eventStatsRes.rows[0]?.failed_logins || 0,
        suspiciousLoginEvents: eventStatsRes.rows[0]?.suspicious_events || 0,
        activeSessions: sessStatsRes.rows[0]?.active_sessions || 0,
        recentlyRevokedSessions: sessStatsRes.rows[0]?.revoked_sessions_7d || 0,
        usersWithoutMfa: mfaGapRes.rows[0]?.cnt || 0,
        privilegedAccounts: privCountRes.rows[0]?.cnt || 0,
        recentPermissionChanges: permChangesRes.rows[0]?.cnt || 0,
        unauthorizedApiAttempts: eventStatsRes.rows[0]?.unauthorized_api_attempts || 0,
        openIncidents: incidentStatsRes.rows[0]?.open_incidents || 0,
        criticalIncidents: incidentStatsRes.rows[0]?.critical_incidents || 0,
        openVulnerabilities: vulnStatsRes.rows[0]?.open_vulnerabilities || 0,
        integrationWarnings: intWarnRes.rows[0]?.cnt || 0,
        expiredConfigurationsOrRoles: expiredRes.rows[0]?.cnt || 0,
      },
      lastVerifiedBackup: backupRes.rows[0] || null,
      lastSuccessfulRestoreTest: restoreRes.rows[0] || null,
      generatedAt: new Date().toISOString(),
    };
  },

  async listSecurityEvents({ eventType, severity, userId, search, limit = 100 } = {}) {
    const conds = ['1=1'];
    const params = [];
    if (eventType) {
      params.push(eventType);
      conds.push(`se.event_type = $${params.length}`);
    }
    if (userId) {
      params.push(userId);
      conds.push(`se.user_id = $${params.length}`);
    }
    if (search) {
      params.push(`%${search}%`);
      conds.push(`(se.event_type ILIKE $${params.length} OR u.email ILIKE $${params.length} OR se.ip_address ILIKE $${params.length})`);
    }
    const res = await db.query(
      `SELECT se.id, se.user_id, se.event_type, se.ip_address, se.user_agent, se.details, se.created_at,
              u.email, r.name AS role_name
       FROM security_events se
       LEFT JOIN users u ON u.id = se.user_id
       LEFT JOIN roles r ON r.id = u.role_id
       WHERE ${conds.join(' AND ')}
       ORDER BY se.created_at DESC
       LIMIT ${Math.min(250, Number(limit) || 100)}`,
      params
    );
    return res.rows;
  },
};

export const SecurityPolicyService = {
  async listPolicies() {
    return (
      await db.query(
        `SELECT sp.*, u.email AS updated_by_email
         FROM security_policies sp
         LEFT JOIN users u ON u.id = sp.updated_by
         ORDER BY sp.category ASC, sp.title ASC`
      )
    ).rows;
  },

  async updatePolicy(policyId, payload, actor, meta = {}) {
    if (!isExecutive(actor)) {
      throw ApiError.forbidden('Only Chairman or Super Admin can modify institutional security policies.');
    }
    return withTransaction(async (client) => {
      const cur = (
        await client.query(`SELECT * FROM security_policies WHERE id::text = $1 OR policy_key = $1 LIMIT 1`, [String(policyId)])
      ).rows[0];
      if (!cur) throw ApiError.notFound('Security policy not found.');

      const nextRules = payload.rules_json ? { ...cur.rules_json, ...payload.rules_json } : cur.rules_json;
      const nextVer = Number(cur.version_number || 1) + 1;

      await client.query(
        `INSERT INTO security_policy_versions (policy_id, version_number, rules_json, change_reason, changed_by)
         VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (policy_id, version_number) DO NOTHING`,
        [cur.id, cur.version_number, JSON.stringify(cur.rules_json), 'Snapshot before policy revision', cur.updated_by || null]
      );

      const upd = (
        await client.query(
          `UPDATE security_policies
           SET title = COALESCE($2, title),
               description = COALESCE($3, description),
               owner_name = COALESCE($4, owner_name),
               effective_date = COALESCE($5::date, effective_date),
               rules_json = $6,
               is_enforced = COALESCE($7, is_enforced),
               version_number = $8,
               updated_by = $9,
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $1 RETURNING *`,
          [
            cur.id,
            payload.title || null,
            payload.description || null,
            payload.owner_name || null,
            payload.effective_date || null,
            JSON.stringify(nextRules),
            payload.is_enforced ?? null,
            nextVer,
            actor?.id || actor?.userId || null,
          ]
        )
      ).rows[0];

      await client.query(
        `INSERT INTO security_policy_versions (policy_id, version_number, rules_json, change_reason, changed_by)
         VALUES ($1,$2,$3,$4,$5)`,
        [cur.id, nextVer, JSON.stringify(nextRules), payload.change_reason || 'Updated via Security Governance', actor?.id || actor?.userId || null]
      );

      cache.del('sec_enforced_policies');

      await recordSecAudit(actor, {
        action: 'SECURITY_POLICY_UPDATED',
        entityType: 'security_policies',
        entityId: cur.id,
        prev: { version: cur.version_number, rules: cur.rules_json },
        next: { version: nextVer, rules: nextRules },
        reason: payload.change_reason || 'Security policy updated',
        meta,
      });

      return upd;
    });
  },

  async getPolicyHistory(policyId) {
    return (
      await db.query(
        `SELECT v.*, u.email AS changed_by_email
         FROM security_policy_versions v
         LEFT JOIN users u ON u.id = v.changed_by
         WHERE v.policy_id = $1
         ORDER BY v.version_number DESC`,
        [policyId]
      )
    ).rows;
  },
};

export const MfaSecurityService = {
  getCapabilities() {
    const smsConfigured = Boolean(process.env.TWILIO_ACCOUNT_SID || process.env.MSG91_AUTH_KEY);
    return {
      emailOtp: { supported: true, configured: Boolean(process.env.BREVO_API_KEY || process.env.BREVO_SMTP_KEY), status: 'operational' },
      authenticatorTotp: { supported: true, configured: true, status: 'operational' },
      recoveryCodes: { supported: true, configured: true, status: 'operational' },
      smsOtp: {
        supported: false,
        configured: smsConfigured,
        status: smsConfigured ? 'operational' : 'not_configured',
        limitation: smsConfigured ? null : 'SMS OTP gateway credentials are not configured in server environment.',
      },
    };
  },

  async getMfaOverview() {
    const [summaryRes, privilegedGaps] = await Promise.all([
      db.query(
        `SELECT
           COUNT(*)::int AS total_users,
           COUNT(*) FILTER (WHERE COALESCE(mfa_enabled, FALSE) = TRUE)::int AS mfa_enabled_count,
           COUNT(*) FILTER (WHERE COALESCE(mfa_enabled, FALSE) = FALSE OR mfa_method = 'none')::int AS mfa_disabled_count
         FROM users WHERE is_deleted = FALSE`
      ),
      db.query(
        `SELECT u.id, u.email, r.name AS role_name, u.mfa_enabled, u.mfa_method, u.last_login_at
         FROM users u JOIN roles r ON r.id = u.role_id
         WHERE u.is_deleted = FALSE AND u.is_active = TRUE
         ORDER BY (CASE WHEN LOWER(r.name) IN ('chairman','super_admin','principal') THEN 0 ELSE 1 END), u.email ASC
         LIMIT 100`
      ),
    ]);
    return {
      capabilities: this.getCapabilities(),
      summary: summaryRes.rows[0],
      accounts: privilegedGaps.rows,
    };
  },

  async beginTotpEnrollment(userId, actor, meta = {}) {
    const secret = generateBase32Secret(20);
    const user = (await db.query(`SELECT email FROM users WHERE id = $1`, [userId])).rows[0];
    if (!user) throw ApiError.notFound('User not found.');
    await db.query(`UPDATE users SET mfa_secret = $1 WHERE id = $2`, [secret, userId]);
    await recordSecAudit(actor, {
      action: 'MFA_TOTP_ENROLLMENT_STARTED',
      entityType: 'users',
      entityId: userId,
      next: { method: 'totp' },
      meta,
    });
    const issuer = encodeURIComponent('Apex College Portal');
    const account = encodeURIComponent(user.email);
    return {
      secret,
      otpauthUrl: `otpauth://totp/${issuer}:${account}?secret=${secret}&issuer=${issuer}`,
    };
  },

  async verifyTotpEnrollment(userId, code, actor, meta = {}) {
    const user = (await db.query(`SELECT mfa_secret FROM users WHERE id = $1`, [userId])).rows[0];
    if (!user?.mfa_secret) throw ApiError.badRequest('TOTP enrollment not initialized.');
    if (!verifyTotpCode(user.mfa_secret, code)) {
      throw ApiError.badRequest('Invalid authenticator verification code.');
    }
    await db.query(`UPDATE users SET mfa_enabled = TRUE, mfa_method = 'totp' WHERE id = $1`, [userId]);
    await recordSecAudit(actor, {
      action: 'MFA_TOTP_ENABLED',
      entityType: 'users',
      entityId: userId,
      next: { mfa_enabled: true, mfa_method: 'totp' },
      meta,
    });
    return { enabled: true, method: 'totp' };
  },

  async generateRecoveryCodes(userId, actor, meta = {}) {
    const rawCodes = Array.from({ length: 8 }, () =>
      `${crypto.randomBytes(2).toString('hex').toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`
    );
    await withTransaction(async (client) => {
      await client.query(`DELETE FROM mfa_recovery_codes WHERE user_id = $1`, [userId]);
      for (const code of rawCodes) {
        const hash = crypto.createHash('sha256').update(`${userId}:${code}`).digest('hex');
        await client.query(`INSERT INTO mfa_recovery_codes (user_id, code_hash) VALUES ($1,$2)`, [userId, hash]);
      }
    });
    await recordSecAudit(actor, {
      action: 'MFA_RECOVERY_CODES_REGENERATED',
      entityType: 'users',
      entityId: userId,
      next: { count: rawCodes.length, hashedOnly: true },
      meta,
    });
    // Return plaintext codes once; database holds SHA-256 hashes only
    return { recoveryCodes: rawCodes };
  },

  async resetUserMfa(targetUserId, actor, meta = {}) {
    if (!isExecutive(actor)) throw ApiError.forbidden('Only Chairman or Super Admin can reset another user MFA configuration.');
    await withTransaction(async (client) => {
      await client.query(
        `UPDATE users SET mfa_enabled = FALSE, mfa_method = 'none', mfa_secret = NULL, mfa_otp_hash = NULL, mfa_otp_expires_at = NULL WHERE id = $1`,
        [targetUserId]
      );
      await client.query(`DELETE FROM mfa_recovery_codes WHERE user_id = $1`, [targetUserId]);
    });
    await recordSecAudit(actor, {
      action: 'MFA_RESET_BY_ADMIN',
      entityType: 'users',
      entityId: targetUserId,
      next: { mfa_enabled: false },
      meta,
    });
    return { reset: true, userId: targetUserId };
  },
};

export const SessionSecurityService = {
  async listSessions({ userId = null, activeOnly = false } = {}) {
    const conds = ['1=1'];
    const params = [];
    if (userId) {
      params.push(userId);
      conds.push(`ut.user_id = $${params.length}`);
    }
    if (activeOnly === true || activeOnly === 'true') {
      conds.push(`ut.is_revoked = FALSE AND ut.expires_at > CURRENT_TIMESTAMP`);
    }
    // Never select refresh_token_hash
    return (
      await db.query(
        `SELECT ut.id, ut.user_id, ut.session_id, ut.device_name, ut.user_agent, ut.ip_address,
                ut.expires_at, ut.is_revoked, ut.last_active_at, ut.created_at, ut.logout_at,
                u.email, r.name AS role_name
         FROM user_tokens ut
         JOIN users u ON u.id = ut.user_id
         JOIN roles r ON r.id = u.role_id
         WHERE ${conds.join(' AND ')}
         ORDER BY ut.created_at DESC
         LIMIT 150`,
        params
      )
    ).rows;
  },

  async revokeSession(sessionRowId, actor, meta = {}) {
    const cur = (await db.query(`SELECT id, user_id, session_id FROM user_tokens WHERE id = $1`, [sessionRowId])).rows[0];
    if (!cur) throw ApiError.notFound('Session record not found.');
    const actorId = actor?.id || actor?.userId;
    if (!isExecutive(actor) && String(cur.user_id) !== String(actorId)) {
      throw ApiError.forbidden('You can only revoke your own sessions.');
    }
    await db.query(`UPDATE user_tokens SET is_revoked = TRUE, logout_at = CURRENT_TIMESTAMP WHERE id = $1`, [sessionRowId]);
    cache.del(`auth_user_${cur.user_id}`);
    await recordSecAudit(actor, {
      action: 'SESSION_REVOKED',
      entityType: 'user_tokens',
      entityId: sessionRowId,
      next: { userId: cur.user_id, sessionId: cur.session_id },
      meta,
    });
    return { revoked: true, sessionRowId };
  },

  async revokeAllSessionsForUser(targetUserId, actor, meta = {}) {
    const actorId = actor?.id || actor?.userId;
    if (!isExecutive(actor) && String(targetUserId) !== String(actorId)) {
      throw ApiError.forbidden('Only Chairman or Super Admin can revoke sessions for another user.');
    }
    const upd = await db.query(
      `UPDATE user_tokens SET is_revoked = TRUE, logout_at = CURRENT_TIMESTAMP WHERE user_id = $1 AND is_revoked = FALSE`,
      [targetUserId]
    );
    await db.query(`UPDATE users SET session_invalidated_at = CURRENT_TIMESTAMP WHERE id = $1`, [targetUserId]);
    cache.del(`auth_user_${targetUserId}`);
    await recordSecAudit(actor, {
      action: 'ALL_USER_SESSIONS_REVOKED',
      entityType: 'users',
      entityId: targetUserId,
      next: { revokedRows: upd.rowCount || 0 },
      meta,
    });
    return { revokedCount: upd.rowCount || 0, userId: targetUserId };
  },
};

export const PermissionAuditService = {
  async runRbacSecurityAudit() {
    const [noRoleUsers, inactiveWithRoles, multiRoleUsers, expiringRoles, privilegedUsers, roleCounts, deniedAccess] = await Promise.all([
      db.query(
        `SELECT u.id, u.email, r.name AS primary_role
         FROM users u JOIN roles r ON r.id = u.role_id
         WHERE u.is_deleted = FALSE
           AND NOT EXISTS (SELECT 1 FROM user_role_assignments ura WHERE ura.user_id = u.id AND ura.is_active = TRUE)
         LIMIT 100`
      ),
      db.query(
        `SELECT u.id, u.email, ura.id AS assignment_id, r.name AS role_name
         FROM users u
         JOIN user_role_assignments ura ON ura.user_id = u.id AND ura.is_active = TRUE
         JOIN roles r ON r.id = ura.role_id
         WHERE u.is_active = FALSE OR u.is_deleted = TRUE
         LIMIT 100`
      ),
      db.query(
        `SELECT u.id, u.email, COUNT(DISTINCT ura.role_id)::int AS role_count
         FROM users u
         JOIN user_role_assignments ura ON ura.user_id = u.id AND ura.is_active = TRUE
         GROUP BY u.id, u.email
         HAVING COUNT(DISTINCT ura.role_id) > 1`
      ),
      db.query(
        `SELECT ura.id, u.email, r.name AS role_name, ura.expires_at
         FROM user_role_assignments ura
         JOIN users u ON u.id = ura.user_id
         JOIN roles r ON r.id = ura.role_id
         WHERE ura.is_active = TRUE AND ura.expires_at IS NOT NULL
           AND ura.expires_at <= CURRENT_TIMESTAMP + INTERVAL '14 days'
         ORDER BY ura.expires_at ASC`
      ),
      db.query(
        `SELECT u.id, u.email, r.name AS role_name, u.mfa_enabled, u.last_login_at
         FROM users u JOIN roles r ON r.id = u.role_id
         WHERE u.is_deleted = FALSE AND LOWER(r.name) IN ('chairman','super_admin','principal','accountant')
         ORDER BY r.name, u.email`
      ),
      db.query(
        `SELECT r.name AS role_name, COUNT(rpg.permission_id)::int AS permission_count
         FROM roles r LEFT JOIN role_permission_grants rpg ON rpg.role_id = r.id
         GROUP BY r.name ORDER BY permission_count DESC`
      ),
      db.query(
        `SELECT user_id, actor_role, COUNT(*)::int AS denied_count, MAX(created_at) AS latest_attempt
         FROM data_access_events WHERE result = 'denied'
         GROUP BY user_id, actor_role ORDER BY denied_count DESC LIMIT 30`
      ),
    ]);

    return {
      usersWithoutRoleAssignments: noRoleUsers.rows,
      inactiveUsersWithActiveRoles: inactiveWithRoles.rows,
      multiRoleUsers: multiRoleUsers.rows,
      expiringTemporaryRoles: expiringRoles.rows,
      privilegedUsers: privilegedUsers.rows,
      rolePermissionMatrixSummary: roleCounts.rows,
      unusualDeniedAccessPatterns: deniedAccess.rows,
      auditedAt: new Date().toISOString(),
    };
  },
};

export const DataProtectionService = {
  async listClassifications() {
    return (await db.query(`SELECT * FROM data_classifications ORDER BY classification DESC, display_name ASC`)).rows;
  },

  async updateClassification(id, payload, actor, meta = {}) {
    if (!isExecutive(actor)) throw ApiError.forbidden('Only Chairman or Super Admin can modify data classification levels.');
    const upd = (
      await db.query(
        `UPDATE data_classifications
         SET classification = COALESCE($2, classification),
             requires_mfa_or_exec = COALESCE($3, requires_mfa_or_exec),
             retention_days = COALESCE($4, retention_days),
             updated_by = $5,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1 RETURNING *`,
        [id, payload.classification || null, payload.requires_mfa_or_exec ?? null, payload.retention_days ?? null, actor?.id || actor?.userId || null]
      )
    ).rows[0];
    if (!upd) throw ApiError.notFound('Classification record not found.');
    await recordSecAudit(actor, {
      action: 'DATA_CLASSIFICATION_UPDATED',
      entityType: 'data_classifications',
      entityId: id,
      next: upd,
      meta,
    });
    return upd;
  },

  async listAccessEvents({ resourceType, result, userId, limit = 120 } = {}) {
    const conds = ['1=1'];
    const params = [];
    if (resourceType) {
      params.push(resourceType);
      conds.push(`dae.resource_type = $${params.length}`);
    }
    if (result) {
      params.push(result);
      conds.push(`dae.result = $${params.length}`);
    }
    if (userId) {
      params.push(userId);
      conds.push(`dae.user_id = $${params.length}`);
    }
    return (
      await db.query(
        `SELECT dae.*, u.email AS actor_email
         FROM data_access_events dae
         LEFT JOIN users u ON u.id = dae.user_id
         WHERE ${conds.join(' AND ')}
         ORDER BY dae.created_at DESC
         LIMIT ${Math.min(250, Number(limit) || 120)}`,
        params
      )
    ).rows;
  },

  async recordAccessEvent({ userId, actorRole, action, resourceType, resourceId, classification = 'confidential', result = 'allowed', requestId = null, ipAddress = null, scopeInfo = {} }) {
    await db.query(
      `INSERT INTO data_access_events (user_id, actor_role, action, resource_type, resource_id, classification, result, request_id, ip_address, scope_info)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [userId || null, actorRole || null, action, resourceType, resourceId ? String(resourceId) : null, classification, result, requestId, ipAddress, JSON.stringify(scopeInfo)]
    ).catch(() => {});
  },

  async runSafeRetentionCleanup({ dryRun = true, actor = null, meta = {} } = {}) {
    // Only clean genuinely transient expired operational tokens; NEVER delete academic, financial, or deactivated account records!
    const expiredSessRes = await db.query(
      `SELECT COUNT(*)::int AS c FROM user_tokens WHERE is_revoked = TRUE OR expires_at < CURRENT_TIMESTAMP - INTERVAL '30 days'`
    );
    const expiredResetRes = await db.query(
      `SELECT COUNT(*)::int AS c FROM password_reset_tokens WHERE is_used = TRUE OR expires_at < CURRENT_TIMESTAMP - INTERVAL '7 days'`
    ).catch(() => ({ rows: [{ c: 0 }] }));

    let deletedSessions = 0;
    let deletedResetTokens = 0;
    if (!dryRun) {
      if (!isExecutive(actor)) throw ApiError.forbidden('Only Chairman or Super Admin can execute retention cleanup.');
      const ds = await db.query(`DELETE FROM user_tokens WHERE is_revoked = TRUE AND expires_at < CURRENT_TIMESTAMP - INTERVAL '30 days'`);
      const dr = await db.query(`DELETE FROM password_reset_tokens WHERE is_used = TRUE OR expires_at < CURRENT_TIMESTAMP - INTERVAL '7 days'`).catch(() => ({ rowCount: 0 }));
      deletedSessions = ds.rowCount || 0;
      deletedResetTokens = dr.rowCount || 0;

      await recordSecAudit(actor, {
        action: 'RETENTION_CLEANUP_EXECUTED',
        entityType: 'data_retention',
        entityId: 'transient_tokens',
        next: { deletedSessions, deletedResetTokens, protectedAcademicAndFinancialRetained: true },
        meta,
      });
    }

    return {
      dryRun: Boolean(dryRun),
      eligibleExpiredSessions: expiredSessRes.rows[0]?.c || 0,
      eligibleExpiredResetTokens: expiredResetRes.rows[0]?.c || 0,
      deletedSessions,
      deletedResetTokens,
      protectedTablesUntouched: ['users', 'student_profiles', 'student_fee_accounts', 'payments', 'marks', 'audit_logs'],
    };
  },
};
