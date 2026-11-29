import { getPool, closePool } from './pool.js';
import { getClient, isConfigured } from './connection.js';
import { query } from './query.js';
import { withTransaction } from './transaction.js';
import { checkDatabaseHealth } from './health.js';

export const db = {
  get pool() {
    return getPool();
  },
  getPool,
  getClient,
  closePool,
  isConfigured,
  query,
  withTransaction,
  checkHealth: checkDatabaseHealth,
};

export { getPool, getClient, closePool, isConfigured, query, withTransaction, checkDatabaseHealth };
export default db;
