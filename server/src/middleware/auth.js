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

    // Super Admin and Chairman have universal access
    if (req.user.role === ROLES.SUPER_ADMIN || req.user.role === ROLES.CHAIRMAN) {
      return next();
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        ApiError.forbidden(
          `Access denied. Role '${req.user.role}' is not authorized to access this resource.`
        )
      );
    }

    next();
  };
};
