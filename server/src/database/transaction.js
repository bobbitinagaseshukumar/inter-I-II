import { getClient } from './connection.js';
import { logger } from '../utils/logger.js';

/**
 * Executes a series of database operations within an isolated ACID transaction.
 * Automatically handles BEGIN, COMMIT, ROLLBACK, and releases the client connection back to the pool.
 *
 * @param {Function} callback Async callback function receiving dedicated client `async (client) => { ... }`
 * @returns {Promise<any>} The value returned by the callback
 *
 * @example
 * const result = await withTransaction(async (client) => {
 *   const user = await client.query('INSERT INTO users (...) VALUES (...) RETURNING id', [...]);
 *   await client.query('INSERT INTO profiles (user_id, ...) VALUES ($1, ...)', [user.rows[0].id]);
 *   return user.rows[0];
 * });
 */
export const withTransaction = async (callback) => {
  const client = await getClient();
  const start = Date.now();

  try {
    await client.query('BEGIN');
    logger.debug('Transaction BEGIN');

    const result = await callback(client);

    await client.query('COMMIT');
    const durationMs = Date.now() - start;
    logger.debug('Transaction COMMIT', { durationMs });

    return result;
  } catch (error) {
    const durationMs = Date.now() - start;
    logger.error('Transaction ROLLBACK triggered by error', {
      durationMs,
      error: error.message,
    });
    try {
      await client.query('ROLLBACK');
    } catch (rollbackErr) {
      logger.error('Failed to rollback transaction', { error: rollbackErr.message });
    }
    throw error;
  } finally {
    client.release();
    logger.debug('Transaction client connection released back to pool');
  }
};

export default withTransaction;
