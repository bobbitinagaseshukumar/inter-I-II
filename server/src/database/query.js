import { getPool } from './pool.js';
import { logger } from '../utils/logger.js';

/**
 * Executes a parameterized SQL query on the PostgreSQL connection pool.
 *
 * @param {string} text SQL statement with $1, $2 placeholders
 * @param {Array} [params] Array of values for placeholders
 * @returns {Promise<pg.QueryResult>} Query result object
 */
export const query = async (text, params = []) => {
  const pool = getPool();
  if (!pool) {
    throw new Error('Database pool is not configured. Set DATABASE_URL to enable queries.');
  }

  const start = Date.now();
  const transientCodes = ['EAI_AGAIN', 'ECONNRESET', 'ETIMEDOUT', 'ECONNREFUSED', 'ENOTFOUND'];
  const retryDelays = [500, 1200, 2500, 4000, 6000];
  let lastError;

  for (let attempt = 0; attempt <= retryDelays.length; attempt++) {
    try {
      const res = await pool.query(text, params);
      const durationMs = Date.now() - start;
      logger.debug('Executed database query', {
        text,
        durationMs,
        rowCount: res.rowCount,
      });
      return res;
    } catch (error) {
      lastError = error;
      if (transientCodes.includes(error.code) && attempt < retryDelays.length) {
        await new Promise((r) => setTimeout(r, retryDelays[attempt]));
        continue;
      }
      break;
    }
  }

  const durationMs = Date.now() - start;
  logger.error('Database query execution error', {
    text,
    durationMs,
    error: lastError.message,
  });
  throw lastError;
};

export default query;
