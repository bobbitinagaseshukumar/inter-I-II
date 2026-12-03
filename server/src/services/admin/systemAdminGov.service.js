import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { db, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { cache } from '../../utils/cache.js';
import { ROLES, ROLE_HIERARCHY } from '../../config/roles.js';
import { AuditRepository } from '../../repositories/index.js';
import { validatePassword } from '../../utils/passwordPolicy.js';
import { sendTransactionalEmail } from '../email.service.js';
import { env } from '../../config/env.js';

const EXECUTIVE_ROLES = new Set([ROLES.CHAIRMAN, ROLES.SUPER_ADMIN]);
const PROTECTED_ROLES = new Set([ROLES.CHAIRMAN, ROLES.SUPER_ADMIN]);
const hashToken = (t) => crypto.createHash('sha256').update(String(t)).digest('hex');

const isExecutive = (actor) => EXECUTIVE_ROLES.has(String(actor?.role || '').toLowerCase());

async function recordAdminGovAudit(actor, { action, entityType, entityId, prev = null, next = null, reason = null, ip = null }) {
  await AuditRepository.record({
    userId: actor?.id || actor?.userId || null,
    actorName: actor?.name || actor?.email || actor?.role || 'System',
    actorRole: actor?.role || 'system',
    action,
    module: 'system_admin',
    entityType,
    entityId: entityId ? String(entityId) : null,
    previousValues: prev,
    newValues: next,
    reason,
    ipAddress: ip,
  });
}

async function logConfigChange(clientOrDb, actor, { configType, configKey, prevVal, nextVal, reason = 'Updated via System Admin' }) {
  await clientOrDb.query(
    `INSERT INTO configuration_change_logs (config_type, config_key, previous_value, new_value, reason, changed_by, changed_by_name, changed_by_role)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [
      configType,
      configKey,
      prevVal !== undefined ? JSON.stringify(prevVal) : null,
      nextVal !== undefined ? JSON.stringify(nextVal) : null,
      reason,
      actor?.id || actor?.userId || null,
      actor?.name || actor?.email || 'Administrator',
      actor?.role || 'chairman',
    ]
  ).catch(() => {});
}

export class SystemAdminGovService {
  // =========================================================================
  // 1. SYSTEM ADMINISTRATION OVERVIEW (100% REAL DATABASE METRICS)
  // =========================================================================
  static async getSystemOverview(filters = {}) {
    const branchId = filters.branchId ? parseInt(filters.branchId, 10) : null;
    const roleFilter = filters.role || null;

    const userConds = ['u.is_deleted = FALSE'];
    const userParams = [];
    if (roleFilter) {
      userParams.push(roleFilter);
      userConds.push(`LOWER(r.name) = LOWER($${userParams.length})`);
    }
    if (branchId) {
      userParams.push(branchId);
      userConds.push(`EXISTS (SELECT 1 FROM user_role_assignments ura WHERE ura.user_id = u.id AND ura.branch_id = $${userParams.length} AND ura.is_active = TRUE)`);
    }

    const [
      userCountsRes,
      multiRoleRes,
      noRoleRes,
      invRes,
      loginStatsRes,
      sessRes,
      cfgChangesRes,
      intRes,
      featRes,
      alertsRes,
      recentAuditRes,
    ] = await Promise.all([
      db.query(
        `SELECT
           COUNT(*)::int AS total_users,
           COUNT(*) FILTER (WHERE u.is_active = TRUE AND COALESCE(u.is_locked, FALSE) = FALSE)::int AS active_users,
           COUNT(*) FILTER (WHERE u.is_active = FALSE)::int AS suspended_or_inactive,
           COUNT(*) FILTER (WHERE COALESCE(u.is_locked, FALSE) = TRUE)::int AS locked_users
         FROM users u
         JOIN roles r ON r.id = u.role_id
         WHERE ${userConds.join(' AND ')}`,
        userParams
      ),
      db.query(
        `SELECT COUNT(*)::int AS cnt FROM (
           SELECT user_id FROM user_role_assignments
           WHERE is_active = TRUE AND (expires_at IS NULL OR expires_at > CURRENT_TIMESTAMP)
           GROUP BY user_id HAVING COUNT(DISTINCT role_id) > 1
         ) m`
      ),
      db.query(
        `SELECT COUNT(*)::int AS cnt FROM users u
         WHERE u.is_deleted = FALSE
           AND NOT EXISTS (SELECT 1 FROM user_role_assignments ura WHERE ura.user_id = u.id AND ura.is_active = TRUE)`
      ),
      db.query(`SELECT COUNT(*) FILTER (WHERE status = 'pending' AND expires_at > CURRENT_TIMESTAMP)::int AS pending_invitations FROM user_invitations`),
      db.query(
        `SELECT
           COUNT(*) FILTER (WHERE event_type IN ('LOGIN_SUCCESS','GOOGLE_LOGIN_SUCCESS','MFA_VERIFIED') AND created_at > NOW() - INTERVAL '7 days')::int AS recent_logins_7d,
           COUNT(*) FILTER (WHERE event_type = 'LOGIN_FAILED' AND created_at > NOW() - INTERVAL '7 days')::int AS failed_logins_7d
         FROM security_events`
      ),
      db.query(`SELECT COUNT(*)::int AS active_sessions FROM user_tokens WHERE is_revoked = FALSE AND expires_at > CURRENT_TIMESTAMP`),
      db.query(`SELECT COUNT(*)::int AS recent_changes FROM configuration_change_logs WHERE created_at > NOW() - INTERVAL '7 days'`),
      db.query(`SELECT integration_key, provider_name, category, is_enabled, last_check_status, last_checked_at FROM integration_configurations ORDER BY category, provider_name`),
      db.query(
        `SELECT COUNT(*) FILTER (WHERE is_enabled = TRUE)::int AS enabled_count,
                COUNT(*) FILTER (WHERE is_enabled = FALSE)::int AS disabled_count
         FROM system_feature_flags`
      ),
      db.query(`SELECT COUNT(*) FILTER (WHERE status NOT IN ('resolved','dismissed'))::int AS open_alerts FROM dashboard_alerts`).catch(() => ({ rows: [{ open_alerts: 0 }] })),
      db.query(`SELECT id, actor_name, actor_role, action, entity_type, entity_id, reason, created_at FROM admin_audit_logs ORDER BY created_at DESC LIMIT 12`),
    ]);

    const uc = userCountsRes.rows[0] || {};
    const ls = loginStatsRes.rows[0] || {};
    const ff = featRes.rows[0] || {};

    return {
      kpis: {
        totalUsers: uc.total_users || 0,
        activeUsers: uc.active_users || 0,
        inactiveOrSuspendedUsers: uc.suspended_or_inactive || 0,
        lockedUsers: uc.locked_users || 0,
        pendingInvitations: invRes.rows[0]?.pending_invitations || 0,
        usersWithoutRoles: noRoleRes.rows[0]?.cnt || 0,
        multiRoleUsers: multiRoleRes.rows[0]?.cnt || 0,
        recentLogins7d: ls.recent_logins_7d || 0,
        failedLogins7d: ls.failed_logins_7d || 0,
        activeSessions: sessRes.rows[0]?.active_sessions || 0,
        recentSettingsChanges7d: cfgChangesRes.rows[0]?.recent_changes || 0,
        enabledModules: ff.enabled_count || 0,
        disabledModules: ff.disabled_count || 0,
        securityAlertsCount: alertsRes.rows[0]?.open_alerts || 0,
      },
      integrations: intRes.rows,
      recentAdminActivities: recentAuditRes.rows,
      generatedAt: new Date().toISOString(),
    };
  }

  // =========================================================================
  // 2. COMPLETE USER DIRECTORY, LIFECYCLE & CANONICAL IDENTITY LINKING
  // =========================================================================
  static async listUsers({ search = '', role = '', status = '', departmentId = '', branchId = '', page = 1, limit = 25 } = {}) {
    const conds = ['u.is_deleted = FALSE'];
    const params = [];

    if (search) {
      params.push(`%${search.trim()}%`);
      conds.push(`(u.email ILIKE $${params.length} OR u.username ILIKE $${params.length} OR COALESCE(sp.first_name||' '||sp.last_name,'') ILIKE $${params.length} OR COALESCE(fp.first_name||' '||fp.last_name,'') ILIKE $${params.length})`);
    }
    if (role) {
      params.push(role);
      conds.push(`LOWER(r.name) = LOWER($${params.length})`);
    }
    if (status === 'active') conds.push(`u.is_active = TRUE AND COALESCE(u.is_locked, FALSE) = FALSE`);
    else if (status === 'inactive' || status === 'suspended') conds.push(`u.is_active = FALSE`);
    else if (status === 'locked') conds.push(`COALESCE(u.is_locked, FALSE) = TRUE`);
    else if (status === 'no_role') conds.push(`NOT EXISTS (SELECT 1 FROM user_role_assignments ura WHERE ura.user_id = u.id AND ura.is_active = TRUE)`);

    if (departmentId) {
      params.push(parseInt(departmentId, 10));
      conds.push(`(fp.department_id = $${params.length} OR EXISTS (SELECT 1 FROM user_role_assignments ura WHERE ura.user_id = u.id AND ura.department_id = $${params.length} AND ura.is_active = TRUE))`);
    }
    if (branchId) {
      params.push(parseInt(branchId, 10));
      conds.push(`EXISTS (SELECT 1 FROM user_role_assignments ura WHERE ura.user_id = u.id AND ura.branch_id = $${params.length} AND ura.is_active = TRUE)`);
    }

    const safeLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 25));
    const safePage = Math.max(1, parseInt(page, 10) || 1);
    const offset = (safePage - 1) * safeLimit;

    const whereSql = conds.join(' AND ');
    const [countRes, rowsRes] = await Promise.all([
      db.query(
        `SELECT COUNT(DISTINCT u.id)::int AS total
         FROM users u
         JOIN roles r ON r.id = u.role_id
         LEFT JOIN student_profiles sp ON sp.user_id = u.id
         LEFT JOIN faculty_profiles fp ON fp.user_id = u.id
         WHERE ${whereSql}`,
        params
      ),
      db.query(
        `SELECT DISTINCT ON (u.id) u.id, u.email, u.username, u.phone, u.is_active, u.is_locked,
                u.is_email_verified, u.mfa_enabled, u.last_login_at, u.created_at,
                r.id AS role_id, r.name AS role_name, r.display_name AS role_display_name,
                COALESCE(sp.first_name || ' ' || sp.last_name, fp.first_name || ' ' || fp.last_name, ap.first_name || ' ' || ap.last_name, pp.father_name, pp.guardian_name, u.username, u.email) AS full_name,
                sp.id AS linked_student_id, sp.admission_number,
                fp.id AS linked_faculty_id, fp.employee_code,
                pp.id AS linked_parent_id,
                d.name AS department_name,
                (SELECT COUNT(*)::int FROM user_role_assignments ura WHERE ura.user_id = u.id AND ura.is_active = TRUE) AS role_assignments_count
         FROM users u
         JOIN roles r ON r.id = u.role_id
         LEFT JOIN student_profiles sp ON sp.user_id = u.id AND sp.is_deleted = FALSE
         LEFT JOIN faculty_profiles fp ON fp.user_id = u.id AND fp.is_deleted = FALSE
         LEFT JOIN admin_profiles ap ON ap.user_id = u.id
         LEFT JOIN parent_profiles pp ON pp.user_id = u.id
         LEFT JOIN departments d ON d.id = fp.department_id
         WHERE ${whereSql}
         ORDER BY u.id, u.created_at DESC`,
        params
      ),
    ]);

    const sorted = rowsRes.rows.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    return {
      total: countRes.rows[0]?.total || 0,
      page: safePage,
      limit: safeLimit,
      users: sorted.slice(offset, offset + safeLimit),
    };
  }

  static async createUser(payload, actor, ip) {
    const email = String(payload.email || '').trim().toLowerCase();
    const username = payload.username ? String(payload.username).trim().toLowerCase() : null;
    if (!email || !email.includes('@')) throw ApiError.badRequest('A valid email address is required.');

    const roleRes = await db.query(`SELECT id, name, hierarchy_level, is_protected FROM roles WHERE id = $1 OR LOWER(name) = LOWER($2) LIMIT 1`, [
      parseInt(payload.roleId, 10) || -1,
      String(payload.roleName || 'student'),
    ]);
    const targetRole = roleRes.rows[0];
    if (!targetRole) throw ApiError.badRequest('Invalid role specified.');

    // Anti-escalation guard: non-Chairman/SuperAdmin cannot create Chairman/Super Admin accounts
    if ((targetRole.is_protected || PROTECTED_ROLES.has(targetRole.name.toLowerCase())) && !isExecutive(actor)) {
      throw ApiError.forbidden('Only the Chairman or System Owner may create Chairman or Super Admin accounts.');
    }

    const dup = await db.query(`SELECT id FROM users WHERE LOWER(email) = $1 OR ($2::text IS NOT NULL AND LOWER(username) = $2)`, [email, username]);
    if (dup.rows.length > 0) {
      throw ApiError.conflict('An account with this email or username already exists.');
    }

    const passwordToUse = payload.password || crypto.randomBytes(16).toString('hex') + 'A1!';
    if (payload.password) {
      const check = validatePassword(payload.password);
      if (!check.isValid) throw ApiError.badRequest(check.errors[0]);
    }
    const passwordHash = await bcrypt.hash(passwordToUse, 10);

    const created = await withTransaction(async (client) => {
      const ins = await client.query(
        `INSERT INTO users (email, username, phone, password_hash, role_id, is_active, is_email_verified, force_password_reset)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         RETURNING id, email, username, role_id, is_active, created_at`,
        [email, username, payload.phone || null, passwordHash, targetRole.id, payload.isActive !== false, Boolean(payload.emailVerified), !payload.password]
      );
      const newUser = ins.rows[0];

      // Link canonical student/faculty/parent profile cleanly if specified and unlinked
      if (payload.linkEntityType === 'student' && payload.linkEntityId) {
        await client.query(`UPDATE student_profiles SET user_id = $1 WHERE id = $2 AND user_id IS NULL`, [newUser.id, payload.linkEntityId]);
      } else if (payload.linkEntityType === 'faculty' && payload.linkEntityId) {
        await client.query(`UPDATE faculty_profiles SET user_id = $1 WHERE id = $2 AND user_id IS NULL`, [newUser.id, payload.linkEntityId]);
      } else if (payload.linkEntityType === 'parent' && payload.linkEntityId) {
        await client.query(`UPDATE parent_profiles SET user_id = $1 WHERE id = $2 AND user_id IS NULL`, [newUser.id, payload.linkEntityId]);
      }

      const uraIns = await client.query(
        `INSERT INTO user_role_assignments (user_id, role_id, is_primary, branch_id, department_id, academic_year_id, is_active, assigned_by)
         VALUES ($1,$2,TRUE,$3,$4,$5,TRUE,$6) RETURNING id`,
        [
          newUser.id,
          targetRole.id,
          payload.branchId || null,
          payload.departmentId || null,
          payload.academicYearId || null,
          actor?.id || actor?.userId || null,
        ]
      );
      await client.query(
        `INSERT INTO role_assignment_history (assignment_id, user_id, role_id, action, scope_snapshot, actor_id, reason)
         VALUES ($1,$2,$3,'ASSIGNED',$4,$5,'Account provisioned via User Management')`,
        [uraIns.rows[0].id, newUser.id, targetRole.id, JSON.stringify({ branchId: payload.branchId || null, departmentId: payload.departmentId || null }), actor?.id || actor?.userId || null]
      );

      await recordAdminGovAudit(actor, {
        action: 'SYSTEM_USER_CREATED',
        entityType: 'users',
        entityId: newUser.id,
        next: { email, role: targetRole.name, linkedType: payload.linkEntityType || null },
        ip,
      });
      return newUser;
    });

    return { ...created, role_name: targetRole.name };
  }

  static async updateUserStatus(userId, { action, reason = '' }, actor, ip) {
    const targetRes = await db.query(
      `SELECT u.id, u.email, u.is_active, u.is_locked, r.name AS role_name
       FROM users u JOIN roles r ON r.id = u.role_id
       WHERE u.id = $1 AND u.is_deleted = FALSE LIMIT 1`,
      [userId]
    );
    const target = targetRes.rows[0];
    if (!target) throw ApiError.notFound('User account not found.');

    // Protect root system owner / Chairman from accidental deactivation or lock by self or non-Chairman
    if (PROTECTED_ROLES.has(target.role_name.toLowerCase()) && ['suspend', 'deactivate', 'lock'].includes(action)) {
      if (String(target.id) === String(actor?.id || actor?.userId)) {
        throw ApiError.badRequest('You cannot suspend, lock, or deactivate your own root executive account.');
      }
      if (!isExecutive(actor)) {
        throw ApiError.forbidden('Protected Chairman/Super Admin accounts cannot be disabled by non-executive administrators.');
      }
    }

    if (action === 'lock') {
      await db.query(`UPDATE users SET is_locked = TRUE, session_invalidated_at = CURRENT_TIMESTAMP WHERE id = $1`, [userId]);
      await db.query(`UPDATE user_tokens SET is_revoked = TRUE WHERE user_id = $1`, [userId]);
    } else if (action === 'unlock') {
      await db.query(`UPDATE users SET is_locked = FALSE, locked_until = NULL, failed_login_attempts = 0 WHERE id = $1`, [userId]);
    } else if (action === 'suspend' || action === 'deactivate') {
      await db.query(`UPDATE users SET is_active = FALSE, session_invalidated_at = CURRENT_TIMESTAMP WHERE id = $1`, [userId]);
      await db.query(`UPDATE user_tokens SET is_revoked = TRUE WHERE user_id = $1`, [userId]);
    } else if (action === 'activate' || action === 'reactivate') {
      await db.query(`UPDATE users SET is_active = TRUE, is_locked = FALSE, failed_login_attempts = 0 WHERE id = $1`, [userId]);
    } else if (action === 'revoke_sessions') {
      await db.query(`UPDATE users SET session_invalidated_at = CURRENT_TIMESTAMP WHERE id = $1`, [userId]);
      await db.query(`UPDATE user_tokens SET is_revoked = TRUE WHERE user_id = $1`, [userId]);
    } else {
      throw ApiError.badRequest(`Unsupported user lifecycle action "${action}"`);
    }

    cache.del(`auth_user_${userId}`);
    cache.del(`rbac_user_${userId}`);
    await recordAdminGovAudit(actor, {
      action: `USER_${action.toUpperCase()}`,
      entityType: 'users',
      entityId: userId,
      prev: { is_active: target.is_active, is_locked: target.is_locked },
      reason: reason || `Executed ${action} via System Admin`,
      ip,
    });
    return { userId, action, statusUpdated: true };
  }

  // =========================================================================
  // 3. ROLES, GRANULAR PERMISSIONS MATRIX, COMPARISON & ANTI-ESCALATION
  // =========================================================================
  static async listRoles() {
    const res = await db.query(
      `SELECT r.*, COUNT(DISTINCT u.id) FILTER (WHERE u.is_deleted = FALSE)::int AS users_count,
              COUNT(DISTINCT rpg.permission_id)::int AS permissions_count
       FROM roles r
       LEFT JOIN users u ON u.role_id = r.id
       LEFT JOIN role_permission_grants rpg ON rpg.role_id = r.id
       GROUP BY r.id
       ORDER BY r.hierarchy_level DESC, r.id ASC`
    );
    return res.rows;
  }

  static async createRole(payload, actor, ip) {
    if (!isExecutive(actor)) {
      throw ApiError.forbidden('Only Chairman or Super Admin can create institutional roles.');
    }
    const cleanName = String(payload.name || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
    const displayName = String(payload.displayName || '').trim();
    if (!cleanName || !displayName) throw ApiError.badRequest('Role name key and display name are required.');
    const hierarchy = Math.min(85, Math.max(10, parseInt(payload.hierarchyLevel, 10) || 45));

    const res = await db.query(
      `INSERT INTO roles (name, display_name, description, is_system, is_protected, hierarchy_level)
       VALUES ($1,$2,$3,FALSE,FALSE,$4) RETURNING *`,
      [cleanName, displayName, payload.description || '', hierarchy]
    );
    await recordAdminGovAudit(actor, {
      action: 'ROLE_CREATED',
      entityType: 'roles',
      entityId: res.rows[0].id,
      next: res.rows[0],
      ip,
    });
    return res.rows[0];
  }

  static async listPermissions() {
    const res = await db.query(`SELECT * FROM permissions ORDER BY module_key ASC, id ASC`);
    return res.rows;
  }

  static async getRolePermissions(roleId) {
    const roleRes = await db.query(`SELECT * FROM roles WHERE id = $1`, [roleId]);
    if (roleRes.rows.length === 0) throw ApiError.notFound('Role not found.');
    const role = roleRes.rows[0];

    const permsRes = await db.query(
      `SELECT p.*, (rpg.id IS NOT NULL) AS granted
       FROM permissions p
       LEFT JOIN role_permission_grants rpg ON rpg.permission_id = p.id AND rpg.role_id = $1
       ORDER BY p.module_key ASC, p.id ASC`,
      [roleId]
    );
    return { role, permissions: permsRes.rows };
  }

  static async updateRolePermissions(roleId, permissionKeys = [], actor, ip) {
    const roleRes = await db.query(`SELECT * FROM roles WHERE id = $1`, [roleId]);
    const role = roleRes.rows[0];
    if (!role) throw ApiError.notFound('Role not found.');

    // Anti-escalation guards
    if ((role.is_protected || PROTECTED_ROLES.has(role.name.toLowerCase())) && !isExecutive(actor)) {
      throw ApiError.forbidden('Protected Chairman/Super Admin permissions cannot be modified by ordinary administrators.', 'PRIVILEGE_ESCALATION_BLOCKED');
    }
    const actorRole = String(actor?.role || '').toLowerCase();
    if (role.name.toLowerCase() === actorRole && !isExecutive(actor)) {
      throw ApiError.forbidden('Administrators cannot escalate or modify their own role permissions.', 'SELF_ESCALATION_BLOCKED');
    }

    const cleanKeys = [...new Set((Array.isArray(permissionKeys) ? permissionKeys : []).map((k) => String(k).trim()))];
    const validPerms = await db.query(`SELECT id, permission_key FROM permissions WHERE permission_key = ANY($1::text[])`, [cleanKeys]);

    await withTransaction(async (client) => {
      const prevRes = await client.query(
        `SELECT p.permission_key FROM role_permission_grants rpg JOIN permissions p ON p.id = rpg.permission_id WHERE rpg.role_id = $1`,
        [roleId]
      );
      const prevKeys = prevRes.rows.map((r) => r.permission_key);

      await client.query(`DELETE FROM role_permission_grants WHERE role_id = $1`, [roleId]);
      for (const perm of validPerms.rows) {
        await client.query(
          `INSERT INTO role_permission_grants (role_id, permission_id, granted_by) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`,
          [roleId, perm.id, actor?.id || actor?.userId || null]
        );
      }

      await logConfigChange(client, actor, {
        configType: 'permission_matrix',
        configKey: `role.${role.name}`,
        prevVal: prevKeys,
        nextVal: validPerms.rows.map((r) => r.permission_key),
        reason: `Updated granular permissions for role ${role.name}`,
      });
      await recordAdminGovAudit(actor, {
        action: 'ROLE_PERMISSIONS_UPDATED',
        entityType: 'roles',
        entityId: roleId,
        prev: { permissions: prevKeys },
        next: { permissions: validPerms.rows.map((r) => r.permission_key) },
        ip,
      });
    });

    cache.invalidatePrefix('rbac_user_');
    return this.getRolePermissions(roleId);
  }

  static async compareRoles(leftRoleId, rightRoleId) {
    const [left, right] = await Promise.all([this.getRolePermissions(leftRoleId), this.getRolePermissions(rightRoleId)]);
    return {
      left: { role: left.role, grantedKeys: left.permissions.filter((p) => p.granted).map((p) => p.permission_key) },
      right: { role: right.role, grantedKeys: right.permissions.filter((p) => p.granted).map((p) => p.permission_key) },
      allPermissions: left.permissions.map((p) => ({ permission_key: p.permission_key, module_label: p.module_label, description: p.description })),
    };
  }

  // =========================================================================
  // 4. SCOPED & TEMPORARY ROLE ASSIGNMENTS
  // =========================================================================
  static async listRoleAssignments({ userId = null } = {}) {
    const conds = ['1=1'];
    const params = [];
    if (userId) {
      params.push(userId);
      conds.push(`ura.user_id = $${params.length}`);
    }
    const res = await db.query(
      `SELECT ura.*, u.email, r.name AS role_name, r.display_name AS role_display_name,
              b.name AS branch_name, d.name AS department_name, ay.name AS academic_year_name, s.name AS section_name
       FROM user_role_assignments ura
       JOIN users u ON u.id = ura.user_id
       JOIN roles r ON r.id = ura.role_id
       LEFT JOIN branches b ON b.id = ura.branch_id
       LEFT JOIN departments d ON d.id = ura.department_id
       LEFT JOIN academic_years ay ON ay.id = ura.academic_year_id
       LEFT JOIN sections s ON s.id = ura.section_id
       WHERE ${conds.join(' AND ')}
       ORDER BY ura.created_at DESC LIMIT 200`,
      params
    );
    return res.rows;
  }

  static async createRoleAssignment(payload, actor, ip) {
    const { userId, roleId, isPrimary = false, branchId = null, departmentId = null, academicYearId = null, sectionId = null, expiresAt = null, reason = '' } = payload;
    if (!userId || !roleId) throw ApiError.badRequest('userId and roleId are required.');

    const roleRes = await db.query(`SELECT id, name, is_protected FROM roles WHERE id = $1`, [roleId]);
    const role = roleRes.rows[0];
    if (!role) throw ApiError.notFound('Target role not found.');
    if ((role.is_protected || PROTECTED_ROLES.has(role.name.toLowerCase())) && !isExecutive(actor)) {
      throw ApiError.forbidden('Only Chairman or Super Admin can assign Chairman/Super Admin roles.', 'PRIVILEGE_ESCALATION_BLOCKED');
    }

    const row = await withTransaction(async (client) => {
      if (isPrimary) {
        await client.query(`UPDATE user_role_assignments SET is_primary = FALSE WHERE user_id = $1`, [userId]);
        await client.query(`UPDATE users SET role_id = $1 WHERE id = $2`, [roleId, userId]);
      }
      const ins = await client.query(
        `INSERT INTO user_role_assignments (user_id, role_id, is_primary, branch_id, department_id, academic_year_id, section_id, expires_at, is_active, assigned_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,TRUE,$9) RETURNING *`,
        [userId, roleId, Boolean(isPrimary), branchId || null, departmentId || null, academicYearId || null, sectionId || null, expiresAt || null, actor?.id || actor?.userId || null]
      );
      await client.query(
        `INSERT INTO role_assignment_history (assignment_id, user_id, role_id, action, scope_snapshot, actor_id, reason)
         VALUES ($1,$2,$3,'ASSIGNED',$4,$5,$6)`,
        [ins.rows[0].id, userId, roleId, JSON.stringify({ branchId, departmentId, academicYearId, sectionId, expiresAt }), actor?.id || actor?.userId || null, reason || 'Role assignment granted']
      );
      await recordAdminGovAudit(actor, {
        action: 'ROLE_ASSIGNMENT_GRANTED',
        entityType: 'user_role_assignments',
        entityId: ins.rows[0].id,
        next: { userId, role: role.name, branchId, departmentId, expiresAt },
        ip,
      });
      return ins.rows[0];
    });

    cache.del(`auth_user_${userId}`);
    cache.del(`rbac_user_${userId}`);
    return row;
  }

  static async revokeRoleAssignment(assignmentId, actor, ip) {
    const curRes = await db.query(
      `SELECT ura.*, r.name AS role_name, r.is_protected FROM user_role_assignments ura JOIN roles r ON r.id = ura.role_id WHERE ura.id = $1`,
      [assignmentId]
    );
    const cur = curRes.rows[0];
    if (!cur) throw ApiError.notFound('Role assignment not found.');
    if ((cur.is_protected || PROTECTED_ROLES.has(cur.role_name.toLowerCase())) && !isExecutive(actor)) {
      throw ApiError.forbidden('Protected role assignments cannot be modified by ordinary administrators.');
    }

    await db.query(`UPDATE user_role_assignments SET is_active = FALSE, updated_at = CURRENT_TIMESTAMP WHERE id = $1`, [assignmentId]);
    await db.query(
      `INSERT INTO role_assignment_history (assignment_id, user_id, role_id, action, actor_id, reason)
       VALUES ($1,$2,$3,'REVOKED',$4,'Revoked via System Admin')`,
      [assignmentId, cur.user_id, cur.role_id, actor?.id || actor?.userId || null]
    );
    cache.del(`auth_user_${cur.user_id}`);
    cache.del(`rbac_user_${cur.user_id}`);
    await recordAdminGovAudit(actor, {
      action: 'ROLE_ASSIGNMENT_REVOKED',
      entityType: 'user_role_assignments',
      entityId: assignmentId,
      prev: { role: cur.role_name, userId: cur.user_id },
      ip,
    });
    return { revoked: true, assignmentId };
  }

  // =========================================================================
  // 5. USER INVITATIONS & CRYPTOGRAPHIC SINGLE-USE ONBOARDING
  // =========================================================================
  static async listInvitations({ status = '' } = {}) {
    const conds = ['1=1'];
    const params = [];
    if (status) {
      params.push(status);
      conds.push(`ui.status = $${params.length}`);
    }
    const res = await db.query(
      `SELECT ui.id, ui.email, ui.full_name, ui.role_id, r.name AS role_name, r.display_name AS role_display_name,
              ui.linked_entity_type, ui.linked_entity_id, ui.branch_id, ui.department_id,
              ui.status, ui.expires_at, ui.accepted_at, ui.created_at
       FROM user_invitations ui
       JOIN roles r ON r.id = ui.role_id
       WHERE ${conds.join(' AND ')}
       ORDER BY ui.created_at DESC LIMIT 100`,
      params
    );
    return res.rows;
  }

  static async createInvitation(payload, actor, ip) {
    const email = String(payload.email || '').trim().toLowerCase();
    const fullName = String(payload.fullName || '').trim();
    if (!email || !email.includes('@') || !fullName) {
      throw ApiError.badRequest('Valid recipient email and full name are required.');
    }

    const existingUser = await db.query(`SELECT id FROM users WHERE LOWER(email) = $1 AND is_deleted = FALSE`, [email]);
    if (existingUser.rows.length > 0) {
      throw ApiError.conflict('An active user account with this email already exists.');
    }

    const roleRes = await db.query(`SELECT id, name, is_protected FROM roles WHERE id = $1 OR LOWER(name) = LOWER($2) LIMIT 1`, [
      parseInt(payload.roleId, 10) || -1,
      String(payload.roleName || 'student'),
    ]);
    const role = roleRes.rows[0];
    if (!role) throw ApiError.badRequest('Invalid role specified.');
    if ((role.is_protected || PROTECTED_ROLES.has(role.name.toLowerCase())) && !isExecutive(actor)) {
      throw ApiError.forbidden('Only Chairman or Super Admin can invite Chairman/Super Admin roles.');
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHashed = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000);

    const ins = await db.query(
      `INSERT INTO user_invitations (email, full_name, role_id, linked_entity_type, linked_entity_id, branch_id, department_id, token_hash, status, expires_at, invited_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'pending',$9,$10)
       RETURNING id, email, full_name, role_id, status, expires_at, created_at`,
      [email, fullName, role.id, payload.linkedEntityType || null, payload.linkedEntityId || null, payload.branchId || null, payload.departmentId || null, tokenHashed, expiresAt, actor?.id || actor?.userId || null]
    );

    const inviteUrl = `${env.FRONTEND_URL}/accept-invitation?token=${rawToken}`;
    await sendTransactionalEmail({
      to: email,
      subject: `Institutional Portal Onboarding Invitation (${role.name.toUpperCase()})`,
      htmlContent: `<p>Hello <strong>${fullName}</strong>,</p><p>You have been invited to activate your institutional account as <strong>${role.name}</strong>.</p><p><a href="${inviteUrl}">Activate Your Account</a> (valid for 72 hours).</p>`,
    }).catch(() => {});

    await recordAdminGovAudit(actor, {
      action: 'USER_INVITATION_SENT',
      entityType: 'user_invitations',
      entityId: ins.rows[0].id,
      next: { email, role: role.name },
      ip,
    });

    return {
      invitation: { ...ins.rows[0], role_name: role.name },
      activationUrl: env.isProduction ? undefined : inviteUrl,
      rawToken: env.isProduction ? undefined : rawToken,
    };
  }

  static async cancelInvitation(invitationId, actor, ip) {
    const upd = await db.query(
      `UPDATE user_invitations SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND status = 'pending' RETURNING *`,
      [invitationId]
    );
    if (upd.rows.length === 0) throw ApiError.notFound('Pending invitation not found.');
    await recordAdminGovAudit(actor, { action: 'INVITATION_CANCELLED', entityType: 'user_invitations', entityId: invitationId, ip });
    return upd.rows[0];
  }

  static async validateInvitationToken(rawToken) {
    if (!rawToken) throw ApiError.badRequest('Invitation token is required.');
    const inv = (
      await db.query(
        `SELECT ui.id, ui.email, ui.full_name, ui.status, ui.expires_at, r.name AS role_name, r.display_name AS role_display_name
         FROM user_invitations ui JOIN roles r ON r.id = ui.role_id
         WHERE ui.token_hash = $1 LIMIT 1`,
        [hashToken(rawToken)]
      )
    ).rows[0];
    if (!inv) throw ApiError.notFound('Invalid invitation link.');
    if (inv.status !== 'pending') throw ApiError.badRequest(`This invitation has already been ${inv.status}.`);
    if (new Date(inv.expires_at) < new Date()) throw ApiError.badRequest('This invitation link has expired.');
    return inv;
  }

  static async acceptInvitationToken(rawToken, { password, username = null }, ip) {
    if (!rawToken || !password) throw ApiError.badRequest('Invitation token and password are required.');
    const check = validatePassword(password);
    if (!check.isValid) throw ApiError.badRequest(check.errors[0]);

    const tokenHashed = hashToken(rawToken);
    const pwHash = await bcrypt.hash(password, 10);

    return withTransaction(async (client) => {
      const invRes = await client.query(
        `SELECT ui.*, r.name AS role_name FROM user_invitations ui JOIN roles r ON r.id = ui.role_id WHERE ui.token_hash = $1 FOR UPDATE`,
        [tokenHashed]
      );
      const inv = invRes.rows[0];
      if (!inv) throw ApiError.notFound('Invalid invitation link.');
      if (inv.status !== 'pending') throw ApiError.badRequest(`This invitation is already ${inv.status}.`);
      if (new Date(inv.expires_at) < new Date()) {
        await client.query(`UPDATE user_invitations SET status = 'expired' WHERE id = $1`, [inv.id]);
        throw ApiError.badRequest('This invitation has expired.');
      }

      const dup = await client.query(`SELECT id FROM users WHERE LOWER(email) = LOWER($1) AND is_deleted = FALSE`, [inv.email]);
      if (dup.rows.length > 0) throw ApiError.conflict('Account with this email already exists.');

      const userIns = await client.query(
        `INSERT INTO users (email, username, password_hash, role_id, is_active, is_email_verified)
         VALUES ($1,$2,$3,$4,TRUE,TRUE) RETURNING id, email, role_id`,
        [inv.email.toLowerCase(), username || null, pwHash, inv.role_id]
      );
      const newUser = userIns.rows[0];

      if (inv.linked_entity_type === 'student' && inv.linked_entity_id) {
        await client.query(`UPDATE student_profiles SET user_id = $1 WHERE id = $2 AND user_id IS NULL`, [newUser.id, inv.linked_entity_id]);
      } else if (inv.linked_entity_type === 'faculty' && inv.linked_entity_id) {
        await client.query(`UPDATE faculty_profiles SET user_id = $1 WHERE id = $2 AND user_id IS NULL`, [newUser.id, inv.linked_entity_id]);
      } else if (inv.linked_entity_type === 'parent' && inv.linked_entity_id) {
        await client.query(`UPDATE parent_profiles SET user_id = $1 WHERE id = $2 AND user_id IS NULL`, [newUser.id, inv.linked_entity_id]);
      }

      await client.query(
        `INSERT INTO user_role_assignments (user_id, role_id, is_primary, branch_id, department_id, is_active, assigned_by)
         VALUES ($1,$2,TRUE,$3,$4,TRUE,$5)`,
        [newUser.id, inv.role_id, inv.branch_id || null, inv.department_id || null, inv.invited_by || null]
      );
      await client.query(
        `UPDATE user_invitations SET status = 'accepted', accepted_user_id = $1, accepted_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
        [newUser.id, inv.id]
      );
      await recordAdminGovAudit({ id: newUser.id, email: newUser.email, role: inv.role_name }, {
        action: 'INVITATION_ACCEPTED',
        entityType: 'users',
        entityId: newUser.id,
        next: { invitationId: inv.id, email: inv.email, role: inv.role_name },
        ip,
      });
      return { activated: true, userId: newUser.id, email: newUser.email, role: inv.role_name };
    });
  }

  // =========================================================================
  // 6. SESSIONS, DEVICES & LOGIN ACTIVITY (NO RAW TOKENS EXPOSED)
  // =========================================================================
  static async listActiveSessions() {
    const res = await db.query(
      `SELECT ut.id, ut.user_id, ut.session_id, ut.device_name, ut.user_agent, ut.ip_address,
              ut.expires_at, ut.is_revoked, ut.last_active_at, ut.created_at, ut.logout_at,
              u.email, r.name AS role_name
       FROM user_tokens ut
       JOIN users u ON u.id = ut.user_id
       JOIN roles r ON r.id = u.role_id
       ORDER BY ut.created_at DESC LIMIT 120`
    );
    return res.rows;
  }

  static async revokeSingleSession(tokenRowId, actor, ip) {
    const cur = (await db.query(`SELECT id, user_id, session_id FROM user_tokens WHERE id = $1`, [tokenRowId])).rows[0];
    if (!cur) throw ApiError.notFound('Session record not found.');
    await db.query(`UPDATE user_tokens SET is_revoked = TRUE, logout_at = CURRENT_TIMESTAMP WHERE id = $1`, [tokenRowId]);
    cache.del(`auth_user_${cur.user_id}`);
    await recordAdminGovAudit(actor, {
      action: 'SESSION_REVOKED_SINGLE',
      entityType: 'user_tokens',
      entityId: tokenRowId,
      next: { userId: cur.user_id, sessionId: cur.session_id },
      ip,
    });
    return { revoked: true, id: tokenRowId };
  }

  static async listLoginActivity({ eventType = '' } = {}) {
    const params = [];
    let where = '';
    if (eventType) {
      params.push(eventType);
      where = `WHERE se.event_type = $1`;
    }
    const res = await db.query(
      `SELECT se.id, se.user_id, se.event_type, se.ip_address, se.user_agent, se.details, se.created_at,
              u.email, r.name AS role_name
       FROM security_events se
       LEFT JOIN users u ON u.id = se.user_id
       LEFT JOIN roles r ON r.id = u.role_id
       ${where}
       ORDER BY se.created_at DESC LIMIT 120`,
      params
    );
    return res.rows;
  }
}
