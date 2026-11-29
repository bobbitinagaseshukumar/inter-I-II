/**
 * Centralized Application Error class.
 * Normalizes HTTP status codes, error codes, and validation details.
 */
export class ApiError extends Error {
  constructor(statusCode, message = 'An unexpected error occurred', code = 'INTERNAL_ERROR', details = null) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true; // Indicates expected operational error vs programmer bug

    Error.captureStackTrace(this, this.constructor);
  }

  static badRequest(message = 'Bad Request', code = 'BAD_REQUEST', details = null) {
    return new ApiError(400, message, code, details);
  }

  static unauthorized(message = 'Authentication required', code = 'UNAUTHORIZED', details = null) {
    return new ApiError(401, message, code, details);
  }

  static forbidden(message = 'Access forbidden. Insufficient permissions', code = 'FORBIDDEN', details = null) {
    return new ApiError(403, message, code, details);
  }

  static notFound(message = 'Resource not found', code = 'NOT_FOUND', details = null) {
    return new ApiError(404, message, code, details);
  }

  static conflict(message = 'Resource conflict detected', code = 'CONFLICT', details = null) {
    return new ApiError(409, message, code, details);
  }

  static tooManyRequests(message = 'Too many requests. Please slow down', code = 'TOO_MANY_REQUESTS', details = null) {
    return new ApiError(429, message, code, details);
  }

  static internal(message = 'Internal server error', code = 'INTERNAL_SERVER_ERROR', details = null) {
    return new ApiError(500, message, code, details);
  }
}

export default ApiError;
