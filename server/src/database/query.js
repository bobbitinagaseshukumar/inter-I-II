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
    // Retry once on transient cloud DNS/socket glitches
    if (['EAI_AGAIN', 'ECONNRESET', 'ETIMEDOUT'].includes(error.code)) {
      await new Promise((r) => setTimeout(r, 250));
      const res = await pool.query(text, params);
      return res;
    }
    const durationMs = Date.now() - start;
    logger.error('Database query execution error', {
      text,
      durationMs,
      error: error.message,
    });
    throw error;
  }
};

export default query;
