/**
 * Database Migration Runner for Supabase PostgreSQL.
 *
 * Usage:
 *   node src/database/migrate.js [up|status]
 */

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { getClient, isConfigured } from './connection.js';
import { logger } from '../utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MIGRATIONS_DIR = path.join(__dirname, 'migrations');

const calculateChecksum = (content) => {
  return crypto.createHash('sha256').update(content).digest('hex');
};

/**
 * Ensures the migration tracking table exists before running migrations.
 */
const ensureMigrationTable = async (client) => {
  const sql = `
    CREATE TABLE IF NOT EXISTS _migrations (
      id SERIAL PRIMARY KEY,
      name VARCHAR(255) UNIQUE NOT NULL,
      checksum VARCHAR(64),
      execution_time_ms INT NOT NULL,
      applied_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );
  `;
  await client.query(sql);
};

/**
 * Fetches all applied migrations from the database.
 */
const getAppliedMigrations = async (client) => {
  try {
    const res = await client.query('SELECT name, applied_at, checksum FROM _migrations ORDER BY id ASC');
    return new Map(res.rows.map((row) => [row.name, row]));
  } catch (err) {
    if (err.code === '42P01') {
      // relation "_migrations" does not exist yet
      return new Map();
    }
    throw err;
  }
};

/**
 * Reads and orders all SQL migration files from the migrations directory.
 */
export const getMigrationFiles = () => {
  if (!fs.existsSync(MIGRATIONS_DIR)) return [];

  return fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((file) => file.endsWith('.sql'))
    .sort();
};

/**
 * Shows current migration status.
 */
export const showStatus = async () => {
  if (!isConfigured()) {
    console.log('[Migration Runner] DATABASE_URL is not set. Cannot inspect migration status.');
    return { success: false, reason: 'NOT_CONFIGURED' };
  }

  const client = await getClient();
  try {
    await ensureMigrationTable(client);
    const applied = await getAppliedMigrations(client);
    const files = getMigrationFiles();

    console.log('\n====================================================');
    console.log('  Database Migration Status (Supabase PostgreSQL)');
    console.log('====================================================');

    if (files.length === 0) {
      console.log('  No migration files found in migrations directory.');
      return { success: true, appliedCount: 0, pendingCount: 0 };
    }

    let appliedCount = 0;
    let pendingCount = 0;

    for (const file of files) {
      const record = applied.get(file);
      if (record) {
        console.log(`  [APPLIED]  ${file} (on ${new Date(record.applied_at).toLocaleString()})`);
        appliedCount++;
      } else {
        console.log(`  [PENDING]  ${file}`);
        pendingCount++;
      }
    }

    console.log('====================================================');
    console.log(`  Total: ${files.length} | Applied: ${appliedCount} | Pending: ${pendingCount}\n`);

    return { success: true, appliedCount, pendingCount, files };
  } finally {
    client.release();
  }
};

/**
 * Applies all pending migrations in sequential order.
 */
export const runMigrations = async () => {
  if (!isConfigured()) {
    console.log('[Migration Runner] DATABASE_URL is not set. Skipping migration execution.');
    return { success: false, reason: 'NOT_CONFIGURED', applied: 0 };
  }

  const client = await getClient();
  try {
    await ensureMigrationTable(client);
    const applied = await getAppliedMigrations(client);
    const files = getMigrationFiles();

    console.log('\n====================================================');
    console.log('  Executing Database Migrations (Supabase PostgreSQL)');
    console.log('====================================================');

    const pendingFiles = files.filter((f) => !applied.has(f));

    if (pendingFiles.length === 0) {
      console.log('  Database schema is up to date. No pending migrations.\n');
      return { success: true, applied: 0 };
    }

    let executedCount = 0;

    for (const file of pendingFiles) {
      const filePath = path.join(MIGRATIONS_DIR, file);
      const sqlContent = fs.readFileSync(filePath, 'utf8');
      const checksum = calculateChecksum(sqlContent);

      console.log(`  -> Applying migration: ${file}...`);
      const start = Date.now();

      try {
        await client.query('BEGIN');
        await client.query(sqlContent);

        const executionTimeMs = Date.now() - start;
        await client.query(
          'INSERT INTO _migrations (name, checksum, execution_time_ms) VALUES ($1, $2, $3)',
          [file, checksum, executionTimeMs]
        );

        await client.query('COMMIT');
        console.log(`     ✓ Successfully applied ${file} in ${executionTimeMs}ms`);
        executedCount++;
      } catch (err) {
        await client.query('ROLLBACK');
        console.error(`     ✗ Failed applying migration ${file}:`, err.message);
        throw err;
      }
    }

    console.log('====================================================');
    console.log(`  Applied ${executedCount} migration(s) successfully.\n`);

    return { success: true, applied: executedCount };
  } finally {
    client.release();
  }
};

// Direct CLI invocation
const command = process.argv[2] || 'up';
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (command === 'status') {
    showStatus()
      .then(() => process.exit(0))
      .catch((err) => {
        console.error('[Migration Runner Error]:', err.message);
        process.exit(1);
      });
  } else {
    runMigrations()
      .then(() => process.exit(0))
      .catch((err) => {
        console.error('[Migration Runner Error]:', err.message);
        process.exit(1);
      });
  }
}

export default { runMigrations, showStatus, getMigrationFiles };
