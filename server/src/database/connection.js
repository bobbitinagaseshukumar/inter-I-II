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
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    });

    pool.on('connect', () => {
      logger.debug('New PostgreSQL client connected to database pool');
    });

    pool.on('error', (err) => {
      logger.error('Unexpected error on idle PostgreSQL client', { error: err.message });
    });
  } catch (err) {
    logger.error('Failed to initialize PostgreSQL pool', { error: err.message });
  }
} else {
  logger.warn('DATABASE_URL not set. Running in development mode without active database pool.');
}

export const query = async (text, params) => {
  if (!pool) {
    throw new Error('Database connection pool is not configured. Please set DATABASE_URL.');
  }
  const start = Date.now();
  try {
    const res = await pool.query(text, params);
    const duration = Date.now() - start;
    logger.debug('Executed query', { text, duration, rows: res.rowCount });
    return res;
  } catch (error) {
    logger.error('Database query execution error', { text, error: error.message });
    throw error;
  }
};

export const checkConnection = async () => {
  if (!pool) {
    return { connected: false, message: 'DATABASE_URL not configured (running in standalone/dev mode)' };
  }
  try {
    const res = await pool.query('SELECT 1 AS health');
    return { connected: res.rows[0].health === 1, message: 'PostgreSQL connection healthy' };
  } catch (err) {
    return { connected: false, message: err.message };
  }
};

export { pool };
export default { query, checkConnection, pool };
