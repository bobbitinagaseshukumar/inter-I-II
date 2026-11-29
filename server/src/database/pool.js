import pg from 'pg';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

const { Pool } = pg;

let pool = null;

/**
 * Initializes and returns the shared PostgreSQL connection pool.
 * Singleton pattern ensures exactly one connection pool exists.
 */
export const getPool = () => {
  if (pool) return pool;

  if (!env.DATABASE_URL) {
    logger.warn('DATABASE_URL is not set. Operating in standalone development mode.');
    return null;
  }

  try {
    const isRemote = env.DATABASE_URL.includes('supabase.co') || env.DATABASE_URL.includes('neon.tech') || env.DATABASE_URL.includes('sslmode=require');
    const sslConfig = env.DB_SSL && (env.isProduction || isRemote)
      ? { rejectUnauthorized: false }
      : false;

    pool = new Pool({
      connectionString: env.DATABASE_URL,
      ssl: sslConfig,
      min: env.DB_POOL_MIN,
      max: env.DB_POOL_MAX,
      connectionTimeoutMillis: env.DB_CONNECTION_TIMEOUT,
      idleTimeoutMillis: env.DB_IDLE_TIMEOUT,
    });

    pool.on('connect', () => {
      logger.debug('New PostgreSQL client acquired from connection pool');
    });

    pool.on('error', (err) => {
      logger.error('Unexpected idle client error in PostgreSQL pool', { error: err.message });
    });

    return pool;
  } catch (err) {
    logger.error('Failed to instantiate PostgreSQL connection pool', { error: err.message });
    return null;
  }
};

/**
 * Closes the shared connection pool gracefully.
 */
export const closePool = async () => {
  if (pool) {
    await pool.end();
    pool = null;
    logger.info('PostgreSQL connection pool has been closed.');
  }
};

export default { getPool, closePool };
