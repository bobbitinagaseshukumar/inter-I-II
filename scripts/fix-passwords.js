import bcrypt from '../server/node_modules/bcryptjs/index.js';
import { getPool, closePool } from '../server/src/database/pool.js';

async function updatePasswords() {
  const pool = getPool();
  const hash = await bcrypt.hash('College@2026A', 10);
  console.log('Generated real bcrypt hash for College@2026A');

  await pool.query(
    `UPDATE users
     SET password_hash = $1, is_locked = false, locked_until = NULL, failed_login_attempts = 0
     WHERE email LIKE '%collegeportal.edu' OR email LIKE '%intercollege.edu'`,
    [hash]
  );

  const accRole = await pool.query("SELECT id FROM roles WHERE name = 'accountant'");
  if (accRole.rows.length > 0) {
    await pool.query(
      `INSERT INTO users (id, email, password_hash, role_id, is_active, is_email_verified)
       VALUES ('f8d1e2a3-0000-4000-a000-000000000006', 'accountant@collegeportal.edu', $1, $2, true, true)
       ON CONFLICT (email)
       DO UPDATE SET password_hash = $1, is_locked = false, locked_until = NULL, failed_login_attempts = 0`,
      [hash, accRole.rows[0].id]
    );
  }

  console.log('✅ Updated demo account password hashes in Neon DB successfully.');
  await closePool();
}

updatePasswords().catch(async (e) => {
  console.error('Failed to update passwords:', e);
  await closePool();
  process.exit(1);
});
