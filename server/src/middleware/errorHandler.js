import { ApiError } from '../utils/apiError.js';
import { logger } from '../utils/logger.js';
import { env } from '../config/env.js';

export const errorHandler = (err, req, res, next) => {
  let error = err;

  if (!(error instanceof ApiError)) {
    const statusCode = error.statusCode || 500;
    const message = error.message || 'Internal Server Error';
    error = new ApiError(statusCode, message, error?.errors || [], err.stack);
  }

  const response = {
    success: false,
    statusCode: error.statusCode,
    message: error.message,
    ...(error.errors?.length > 0 && { errors: error.errors }),
    ...(!env.isProduction && { stack: error.stack }),
  };

  logger.error(`[${req.method}] ${req.originalUrl} - ${error.statusCode} ${error.message}`, {
    body: req.body,
    ip: req.ip,
  });

  return res.status(error.statusCode).json(response);
};

export const notFoundHandler = (req, res, next) => {
  const error = ApiError.notFound(`Cannot ${req.method} ${req.originalUrl}`);
  next(error);
};
