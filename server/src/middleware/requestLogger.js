import { logger } from '../utils/logger.js';
import { env } from '../config/env.js';

/**
 * HTTP Request Logger middleware.
 * Measures response latency and outputs correlated logs with request ID.
 */
export const requestLogger = (req, res, next) => {
  // Skip verbose request logging during automated tests
  if (env.isTest) {
    return next();
  }

  const startTime = process.hrtime();

  res.on('finish', () => {
    const diff = process.hrtime(startTime);
    const durationMs = Math.round((diff[0] * 1e3 + diff[1] * 1e-6) * 100) / 100;

    const logMeta = {
      method: req.method,
      url: req.originalUrl || req.url,
      statusCode: res.statusCode,
      durationMs,
      ip: req.ip || req.socket.remoteAddress,
      userAgent: req.get('user-agent') || 'unknown',
    };

    if (res.statusCode >= 500) {
      logger.error(`HTTP ${req.method} ${logMeta.url} ${res.statusCode} - ${durationMs}ms`, logMeta, req.id);
    } else if (res.statusCode >= 400) {
      logger.warn(`HTTP ${req.method} ${logMeta.url} ${res.statusCode} - ${durationMs}ms`, logMeta, req.id);
    } else {
      logger.info(`HTTP ${req.method} ${logMeta.url} ${res.statusCode} - ${durationMs}ms`, logMeta, req.id);
    }
  });

  next();
};

export default requestLogger;
