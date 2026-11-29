import { getPool, closePool } from './pool.js';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

/**
 * Checks whether database credentials are configured in the environment.
 */
export const isConfigured = () => {
  return Boolean(env.DATABASE_URL && env.DATABASE_URL.trim() !== '');
};

/**
 * Acquires a dedicated PostgreSQL client from the pool.
 * Caller MUST release the client using `client.release()` in a finally block.
 */
export const getClient = async () => {
  const pool = getPool();
  if (!pool) {
    throw new Error('Database connection pool is not configured. Set DATABASE_URL in environment.');
  }
  return await pool.connect();
};

export { getPool, closePool };
export const pool = getPool();

export default {
  getPool,
  getClient,
  closePool,
  isConfigured,
};
