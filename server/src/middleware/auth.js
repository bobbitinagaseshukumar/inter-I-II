import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ApiError } from '../utils/apiError.js';
import { ROLES } from '../config/roles.js';

export const authenticateToken = (req, res, next) => {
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
    req.user = decoded; // { userId, id, email, role, roleId }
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
  optionalAuth,
  requireRole,
  authorizeRole,
  requireRole,
};
