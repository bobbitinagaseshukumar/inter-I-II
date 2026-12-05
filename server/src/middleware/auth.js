import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ApiError } from '../utils/apiError.js';
import { ROLES } from '../config/roles.js';
import { db } from '../database/index.js';
import { cache } from '../utils/cache.js';

const loadLiveUserSecurity = async (userId) => {
  if (!db.pool || !userId) return null;
  const cacheKey = `auth_user_${userId}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  const res = await db.query(
    `SELECT u.id, u.is_active, COALESCE(u.is_deleted, FALSE) AS is_deleted,
            COALESCE(u.is_locked, FALSE) AS is_locked, u.locked_until,
            u.session_invalidated_at, r.name AS role_name
     FROM users u
     JOIN roles r ON r.id = u.role_id
     WHERE u.id = $1 LIMIT 1`,
    [userId]
  ).catch(() => ({ rows: [] }));

  const row = res.rows[0] || null;
  if (row) cache.set(cacheKey, row, 15_000);
  return row;
};

export const authenticateToken = async (req, res, next) => {
  let token = null;

  // 1. Check Authorization Bearer header
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.split(' ')[1];
  } else if (req.cookies && req.cookies.accessToken) {
    // 2. Fallback to HTTP-only cookie
    token = req.cookies.accessToken;
  }

  if (!token) {
    return next(ApiError.unauthorized('Authentication token is missing. Please login.'));
  }

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET);
    decoded.id = decoded.id || decoded.userId;
    decoded.userId = decoded.userId || decoded.id;

    // Live DB account & session revocation check (never allow revoked/locked/suspended JWTs)
    if (db.pool && decoded.id) {
      const liveUser = await loadLiveUserSecurity(decoded.id);
      if (liveUser) {
        if (liveUser.is_deleted || !liveUser.is_active) {
          return next(ApiError.forbidden('Account is suspended or deactivated.', 'ACCOUNT_DISABLED'));
        }
        if (liveUser.is_locked && (!liveUser.locked_until || new Date(liveUser.locked_until) > new Date())) {
          return next(ApiError.forbidden('Account is temporarily or administratively locked.', 'ACCOUNT_LOCKED'));
        }
        if (liveUser.session_invalidated_at && decoded.iat) {
          const invalidatedMs = new Date(liveUser.session_invalidated_at).getTime();
          if (decoded.iat * 1000 < invalidatedMs - 1000) {
            return next(ApiError.unauthorized('Your session has been revoked. Please sign in again.', 'SESSION_REVOKED'));
          }
        }
        if (decoded.sid) {
          const tokRes = await db.query(
            `SELECT is_revoked, last_active_at FROM user_tokens WHERE session_id = $1 AND user_id = $2 LIMIT 1`,
            [decoded.sid, decoded.id]
          ).catch(() => ({ rows: [] }));
          const sessRow = tokRes.rows[0];
          if (sessRow?.is_revoked) {
            return next(ApiError.unauthorized('This session has been revoked. Please sign in again.', 'SESSION_REVOKED'));
          }
          if (sessRow?.last_active_at) {
            const polCached = cache.get('sec_enforced_policies');
            const idleLimitMin = Number(polCached?.sessionMaxIdleMinutes || 240);
            const idleMs = Date.now() - new Date(sessRow.last_active_at).getTime();
            if (idleLimitMin > 0 && idleMs > idleLimitMin * 60 * 1000) {
              await db.query(`UPDATE user_tokens SET is_revoked = TRUE, logout_at = CURRENT_TIMESTAMP WHERE session_id = $1`, [decoded.sid]).catch(() => {});
              return next(ApiError.unauthorized('Session timed out due to inactivity.', 'SESSION_IDLE_EXPIRED'));
            }
            if (idleMs > 60_000) {
              db.query(`UPDATE user_tokens SET last_active_at = CURRENT_TIMESTAMP WHERE session_id = $1`, [decoded.sid]).catch(() => {});
            }
          }
        }
        decoded.role = liveUser.role_name || decoded.role;
      }
    }

    req.user = decoded; // { userId, id, email, role, roleId, sid }
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return next(ApiError.unauthorized('Session expired. Please refresh your token or login again.'));
    }
    return next(ApiError.unauthorized('Invalid authentication token.'));
  }
};

export const authorizeRole = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return next(ApiError.unauthorized('User is not authenticated.'));
    }

    const userRole = (req.user.role || '').toLowerCase().replace(/_/g, '');
    const normalizedAllowed = allowedRoles.map((r) => r.toLowerCase().replace(/_/g, ''));

    // Super Admin and Chairman have universal access
    if (userRole === 'superadmin' || userRole === 'chairman') {
      return next();
    }

    if (!normalizedAllowed.includes(userRole)) {
      return next(
        ApiError.forbidden(
          `Access denied. Role '${req.user.role}' is not authorized to access this resource.`
        )
      );
    }

    next();
  };
};

export const getEffectivePermissionsForUser = async (user) => {
  const role = String(user?.role || '').toLowerCase();
  if (role === ROLES.CHAIRMAN || role === ROLES.SUPER_ADMIN) {
    return ['*'];
  }
  const userId = user?.id || user?.userId;
  if (!db.pool || !userId) return [];

  const cacheKey = `rbac_user_${userId}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  const res = await db.query(
    `SELECT DISTINCT p.permission_key
     FROM permissions p
     JOIN role_permission_grants rpg ON rpg.permission_id = p.id
     JOIN roles r ON r.id = rpg.role_id AND r.is_active = TRUE
     WHERE LOWER(r.name) = LOWER($1)
        OR EXISTS (
          SELECT 1 FROM user_role_assignments ura
          WHERE ura.user_id = $2
            AND ura.role_id = r.id
            AND ura.is_active = TRUE
            AND (ura.starts_at IS NULL OR ura.starts_at <= CURRENT_TIMESTAMP)
            AND (ura.expires_at IS NULL OR ura.expires_at > CURRENT_TIMESTAMP)
        )`,
    [role, userId]
  ).catch(() => ({ rows: [] }));

  const keys = res.rows.map((r) => r.permission_key);
  cache.set(cacheKey, keys, 30_000);
  return keys;
};

export const requirePermission = (...requiredPermissions) => {
  return async (req, res, next) => {
    if (!req.user) {
      return next(ApiError.unauthorized('User is not authenticated.'));
    }
    const role = String(req.user.role || '').toLowerCase();
    if (role === ROLES.CHAIRMAN || role === ROLES.SUPER_ADMIN) {
      return next();
    }

    try {
      const effective = await getEffectivePermissionsForUser(req.user);
      const hasAny = requiredPermissions.some((k) => effective.includes('*') || effective.includes(k));
      if (!hasAny) {
        return next(
          ApiError.forbidden(
            `Access denied. Missing required permission (${requiredPermissions.join(' or ')}).`,
            'PERMISSION_DENIED'
          )
        );
      }
      return next();
    } catch (err) {
      return next(err);
    }
  };
};

export const optionalAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : req.cookies?.accessToken || null;
  if (!token) return next();
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET);
    decoded.id = decoded.id || decoded.userId;
    req.user = decoded;
  } catch {
    // Public route continues unauthenticated if optional token is invalid
  }
  next();
};

// Compatibility alias
export const requireRole = authorizeRole;

export default {
  authenticateToken,
  authorizeRole,
  requirePermission,
  getEffectivePermissionsForUser,
  optionalAuth,
  requireRole,
};
