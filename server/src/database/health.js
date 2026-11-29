import { getPool } from './pool.js';
import { isConfigured } from './connection.js';

/**
 * Checks database connectivity and measures roundtrip latency.
 *
 * @returns {Promise<{
 *   status: 'connected' | 'unavailable' | 'not_configured',
 *   connected: boolean,
 *   latencyMs: number | null,
 *   message: string
 * }>}
 */
export const checkDatabaseHealth = async () => {
  if (!isConfigured()) {
    return {
      status: 'not_configured',
      connected: false,
      latencyMs: null,
      message: 'DATABASE_URL is not configured (running in standalone development mode)',
    };
  }

  const pool = getPool();
  if (!pool) {
    return {
      status: 'unavailable',
      connected: false,
      latencyMs: null,
      message: 'Failed to obtain active PostgreSQL pool',
    };
  }

  const start = Date.now();
  try {
    const res = await pool.query('SELECT 1 AS health');
    const latencyMs = Date.now() - start;

    if (res.rows?.[0]?.health === 1) {
      return {
        status: 'connected',
        connected: true,
        latencyMs,
        message: 'PostgreSQL connection healthy and responsive',
      };
    }

    return {
      status: 'unavailable',
      connected: false,
      latencyMs,
      message: 'Unexpected query response from database',
    };
  } catch (err) {
    const latencyMs = Date.now() - start;
    return {
      status: 'unavailable',
      connected: false,
      latencyMs,
      message: `Database connection error: ${err.message}`,
    };
  }
};

export default checkDatabaseHealth;
