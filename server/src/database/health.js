import { pool } from './connection.js';

/**
 * Checks database connectivity and measures query roundtrip latency.
 *
 * @returns {Promise<{ connected: boolean, latencyMs: number | null, message: string }>}
 */
export const checkDatabaseHealth = async () => {
  if (!pool) {
    return {
      connected: false,
      latencyMs: null,
      message: 'DATABASE_URL is not configured (running in standalone development mode)',
    };
  }

  const start = Date.now();
  try {
    const res = await pool.query('SELECT 1 AS health');
    const latencyMs = Date.now() - start;

    if (res.rows?.[0]?.health === 1) {
      return {
        connected: true,
        latencyMs,
        message: 'PostgreSQL connection healthy and responsive',
      };
    }

    return {
      connected: false,
      latencyMs,
      message: 'Unexpected query response from database',
    };
  } catch (err) {
    const latencyMs = Date.now() - start;
    return {
      connected: false,
      latencyMs,
      message: `Database connection error: ${err.message}`,
    };
  }
};

export default checkDatabaseHealth;
