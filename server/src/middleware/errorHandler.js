import { ApiError } from '../utils/apiError.js';
import { logger } from '../utils/logger.js';
import { env } from '../config/env.js';

/**
 * Centralized Error Handling Middleware.
 * Normalizes all thrown errors into the standard application error envelope.
 */
export const errorHandler = (err, req, res, next) => {
  let error = err;

  // Handle body-parser JSON syntax errors
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    error = ApiError.badRequest('Malformed JSON payload in request body', 'INVALID_JSON_BODY');
  }

  // Handle Zod validation errors
  if (err.name === 'ZodError') {
    const details = err.errors?.map((e) => ({
      path: e.path.join('.'),
      message: e.message,
    })) || [];
    error = ApiError.badRequest('Input validation failed', 'VALIDATION_ERROR', details);
  }

  // Handle CORS errors
  if (err.message && err.message.startsWith('CORS blocked')) {
    error = ApiError.forbidden(err.message, 'CORS_ERROR');
  }

  // Fallback to internal error if not an ApiError instance
  if (!(error instanceof ApiError)) {
    const statusCode = err.statusCode || 500;
    const message = env.isProduction && statusCode >= 500
      ? 'An unexpected internal server error occurred.'
      : (err.message || 'An unexpected internal error occurred');
    error = new ApiError(statusCode, message, 'INTERNAL_SERVER_ERROR');
  }

  const requestId = req.id || res.getHeader('X-Request-Id') || 'unknown';

  // Standard Error Response Envelope
  const responsePayload = {
    success: false,
    message: error.message,
    error: {
      code: error.code || 'UNKNOWN_ERROR',
      details: error.details || null,
      ...(!env.isProduction && { stack: err.stack }),
    },
    requestId,
  };

  // Structured logging of error
  logger.error(
    `[${req.method}] ${req.originalUrl || req.url} - ${error.statusCode} ${error.message}`,
    {
      code: error.code,
      details: error.details,
      ip: req.ip,
      ...(error.statusCode >= 500 && { stack: err.stack }),
    },
    requestId
  );

  return res.status(error.statusCode).json(responsePayload);
};

export default errorHandler;
