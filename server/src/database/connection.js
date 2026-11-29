import pg from 'pg';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

const { Pool } = pg;

let pool = null;

if (env.DATABASE_URL) {
  try {
    pool = new Pool({
      connectionString: env.DATABASE_URL,
      ssl: env.isProduction || env.DATABASE_URL.includes('supabase.co')
        ? { rejectUnauthorized: false }
        : false,
      max: 20, // Max clients in connection pool
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    });

    pool.on('connect', () => {
      logger.debug('New PostgreSQL client established in connection pool');
    });

    pool.on('error', (err) => {
      logger.error('Unexpected idle client error in PostgreSQL pool', { error: err.message });
    });
  } catch (err) {
    logger.error('Failed to initialize PostgreSQL pool', { error: err.message });
  }
} else {
  logger.warn('DATABASE_URL is not set. Operating in standalone development mode.');
}

/**
 * Execute parameterized query on the connection pool.
 */
export const query = async (text, params = []) => {
  if (!pool) {
    throw new Error('Database pool is not configured. Set DATABASE_URL to enable queries.');
  }
  const start = Date.now();
  try {
    const res = await pool.query(text, params);
    const duration = Date.now() - start;
    logger.debug('Executed database query', { text, durationMs: duration, rowCount: res.rowCount });
    return res;
  } catch (error) {
    logger.error('Database query failure', { text, error: error.message });
    throw error;
  }
};

/**
 * Close database pool gracefully.
 */
export const closePool = async () => {
  if (pool) {
    await pool.end();
    logger.info('PostgreSQL pool connection terminated.');
  }
};

export { pool };
export default { query, closePool, pool };
