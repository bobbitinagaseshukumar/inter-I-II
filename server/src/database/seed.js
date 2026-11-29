/**
 * Database Seeder for Development & Initial Configuration.
 * Seeds master roles, initial academic years, and branches.
 *
 * SAFETY GUARD:
 * Prevents execution in production environments unless explicitly forced.
 *
 * Usage:
 *   node src/database/seed.js [--force]
 */

import { fileURLToPath } from 'url';
import { env } from '../config/env.js';
import { getClient, isConfigured } from './connection.js';
import { logger } from '../utils/logger.js';

export const runSeeds = async (force = false) => {
  if (env.isProduction && !force) {
    console.error('[Database Seeder] BLOCKED: Seeding is disabled in production to protect data integrity.');
    console.error('Use --force flag only if you explicitly intend to seed production defaults.');
    return { success: false, reason: 'PRODUCTION_BLOCKED' };
  }

  if (!isConfigured()) {
    console.log('[Database Seeder] DATABASE_URL is not set. Skipping seed execution.');
    return { success: false, reason: 'NOT_CONFIGURED' };
  }

  const client = await getClient();
  try {
    console.log('\n====================================================');
    console.log('  Executing Database Seeds (Master Data)');
    console.log('====================================================');

    await client.query('BEGIN');

    // 1. Seed Master Roles
    console.log('  -> Seeding master roles...');
    await client.query(`
      INSERT INTO roles (name, display_name, description) VALUES
      ('super_admin', 'Super Admin', 'Full system infrastructure & developer controls'),
      ('principal', 'Principal', 'Chief Executive Academic Officer with centralized operational control'),
      ('admin_staff', 'Admin Staff', 'Admissions, student records, and general college administration'),
      ('faculty', 'Faculty Member', 'Academic assignments, daily attendance, marks, and homework'),
      ('student', 'Student', 'Personal academic portal, attendance, marks, and fee payment'),
      ('parent', 'Parent / Guardian', 'Monitor linked children progress, attendance, and fees'),
      ('accountant', 'College Accountant', 'Fee accounts, installment collection, and financial reconciliation'),
      ('admission_staff', 'Admission Desk', 'Document scrutiny, admission applications review'),
      ('librarian', 'Chief Librarian', 'Library cataloguing, issue/return circulation, inventory audits and digital resources')
      ON CONFLICT (name) DO NOTHING;
    `);

    // 2. Seed Initial Academic Years
    console.log('  -> Seeding academic years...');
    await client.query(`
      INSERT INTO academic_years (name, start_date, end_date, is_current) VALUES
      ('2025-2026', '2025-06-01', '2026-05-31', FALSE),
      ('2026-2027', '2026-06-01', '2027-05-31', TRUE)
      ON CONFLICT (name) DO NOTHING;
    `);

    // 3. Seed Configurable Branches (MPC, BiPC, MA)
    console.log('  -> Seeding configurable branches...');
    await client.query(`
      INSERT INTO branches (code, name, description, seat_capacity) VALUES
      ('MPC', 'Mathematics, Physics, Chemistry', 'Premier engineering and scientific foundation track for 1st & 2nd Year intermediate students', 120),
      ('BiPC', 'Biology, Physics, Chemistry', 'Premier medical and life sciences foundation track for 1st & 2nd Year intermediate students', 120),
      ('MA', 'Modern Arts & Humanities', 'Foundational humanities, social sciences, and civil services track', 60)
      ON CONFLICT (code) DO NOTHING;
    `);

    await client.query('COMMIT');
    console.log('  ✓ Master seed data successfully verified.\n');
    return { success: true };
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('  ✗ Database seeding failed:', err.message);
    throw err;
  } finally {
    client.release();
  }
};

// Direct CLI invocation
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const force = process.argv.includes('--force');
  runSeeds(force)
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[Seed Error]:', err.message);
      process.exit(1);
    });
}

export default runSeeds;
