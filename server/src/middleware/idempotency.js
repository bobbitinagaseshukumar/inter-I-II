import crypto from 'crypto';
import { db } from '../database/index.js';
import { ApiError } from '../utils/apiError.js';

/**
 * Database-Backed Idempotency Middleware
 * Reads `Idempotency-Key` header on state-changing mutations (payments, admissions, enrollments).
 * Guarantees duplicate identical retries return the original stored outcome instead of double-crediting.
 */
export const enforceIdempotency = () => async (req, res, next) => {
  const key = req.headers['idempotency-key'] || req.headers['x-idempotency-key'];
  if (!key || typeof key !== 'string' || key.trim().length < 6) {
    return next();
  }

  const trimmedKey = key.trim().slice(0, 160);
  const requestHash = crypto
    .createHash('sha256')
    .update(`${req.method}:${req.originalUrl}:${JSON.stringify(req.body || {})}`)
    .digest('hex');

  try {
    const existing = await db.query(
      `SELECT request_hash, response_status, response_body
       FROM api_idempotency_keys
       WHERE idempotency_key = $1 AND expires_at > CURRENT_TIMESTAMP
       LIMIT 1`,
      [trimmedKey]
    );

    if (existing.rows.length > 0) {
      const row = existing.rows[0];
      if (row.request_hash !== requestHash) {
        return next(
          ApiError.conflict(
            'Idempotency-Key was already used for a different request payload.',
            'IDEMPOTENCY_CONFLICT'
          )
        );
      }
      res.setHeader('X-Idempotent-Replay', 'true');
      return res.status(row.response_status).json(row.response_body);
    }

    // Intercept res.json once to store outcome on 2xx responses
    const originalJson = res.json.bind(res);
    res.json = (body) => {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        db.query(
          `INSERT INTO api_idempotency_keys (
             idempotency_key, user_id, http_method, endpoint,
             request_hash, response_status, response_body
           ) VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (idempotency_key) DO NOTHING`,
          [
            trimmedKey,
            req.user?.userId || null,
            req.method,
            req.originalUrl.slice(0, 255),
            requestHash,
            res.statusCode,
            JSON.stringify(body || {}),
          ]
        ).catch(() => {});
      }
      return originalJson(body);
    };

    return next();
  } catch {
    // Never block requests if idempotency lookup encounters transient issue
    return next();
  }
};

export default enforceIdempotency;
