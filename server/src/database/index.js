import { pool, query, closePool } from './connection.js';
import { checkDatabaseHealth } from './health.js';

export const db = {
  pool,
  query,
  closePool,
  checkHealth: checkDatabaseHealth,
};

export default db;
