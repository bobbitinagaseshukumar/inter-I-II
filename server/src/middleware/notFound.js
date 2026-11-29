import { ApiError } from '../utils/apiError.js';

/**
 * 404 Not Found Catch-All Middleware.
 */
export const notFound = (req, res, next) => {
  const message = `Route '${req.method} ${req.originalUrl || req.url}' not found on this server`;
  next(ApiError.notFound(message, 'ROUTE_NOT_FOUND'));
};

export default notFound;
