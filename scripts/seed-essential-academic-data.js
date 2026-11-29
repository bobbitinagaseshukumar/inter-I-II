import dotenv from '../server/node_modules/dotenv/lib/main.js';
dotenv.config({ path: 'server/.env' });
import { getPool } from '../server/src/database/pool.js';

async function seed() {
  const pool = getPool();
  try {
    console.log('Seeding standard sections...');
    await pool.query(`
      INSERT INTO sections (branch_id, year_id, name, max_capacity, is_active) VALUES
      (1, 1, 'A', 60, true),
      (1, 1, 'B', 60, true),
      (1, 2, 'A', 60, true),
      (1, 2, 'B', 60, true),
      (2, 1, 'A', 60, true),
      (2, 1, 'B', 60, true),
      (3, 1, 'A', 60, true)
      ON CONFLICT (branch_id, year_id, name) DO NOTHING;
    `);

    console.log('Checking student profiles...');
    const existingSt = await pool.query('SELECT COUNT(*) as c FROM student_profiles');
    if (Number(existingSt.rows[0].c) === 0) {
      console.log('Seeding initial student profiles & enrollments...');
      // Insert user first
      const dummyHash = '$2a$10$dummyhashplaceholderforstudentacademicrecords2026';
      const uRes = await pool.query(`
        INSERT INTO users (email, phone, password_hash, role_id, is_active, is_email_verified) VALUES
        ('rahul.varma@intercollege.edu', '+91 98480 11111', $1, 5, true, true),
        ('priya.reddy@intercollege.edu', '+91 98480 22222', $1, 5, true, true),
        ('ananya.sharma@intercollege.edu', '+91 98480 33333', $1, 5, true, true)
        ON CONFLICT (email) DO UPDATE SET is_active = true
        RETURNING id, email;
      `, [dummyHash]);

      const u1 = uRes.rows[0];
      const u2 = uRes.rows[1] || u1;
      const u3 = uRes.rows[2] || u1;

      // Insert student profiles
      const st1 = await pool.query(`
        INSERT INTO student_profiles (
          user_id, admission_number, roll_number, first_name, last_name,
          gender, date_of_birth, primary_phone, college_email, status
        ) VALUES ($1, 'ADM-2026-001', '101', 'Rahul', 'Varma', 'Male', '2009-06-15', '+91 98480 11111', 'rahul.varma@intercollege.edu', 'active')
        RETURNING id;
      `, [u1.id]);

      const st2 = await pool.query(`
        INSERT INTO student_profiles (
          user_id, admission_number, roll_number, first_name, last_name,
          gender, date_of_birth, primary_phone, college_email, status
        ) VALUES ($1, 'ADM-2026-002', '102', 'Priya', 'Reddy', 'Female', '2009-08-20', '+91 98480 22222', 'priya.reddy@intercollege.edu', 'active')
        RETURNING id;
      `, [u2.id]);

      const st3 = await pool.query(`
        INSERT INTO student_profiles (
          user_id, admission_number, roll_number, first_name, last_name,
          gender, date_of_birth, primary_phone, college_email, status
        ) VALUES ($1, 'ADM-2026-003', '103', 'Ananya', 'Sharma', 'Female', '2009-03-12', '+91 98480 33333', 'ananya.sharma@intercollege.edu', 'active')
        RETURNING id;
      `, [u3.id]);

      // Fetch Section A id
      const secA = await pool.query("SELECT id FROM sections WHERE branch_id = 1 AND year_id = 1 AND name = 'A'");
      const sectionAId = secA.rows[0]?.id || 1;

      // Insert enrollments
      await pool.query(`
        INSERT INTO student_enrollments (
          student_id, academic_year_id, branch_id, year_id, section_id, status
        ) VALUES
        ($1, 2, 1, 1, $4, 'active'),
        ($2, 2, 1, 1, $4, 'active'),
        ($3, 2, 2, 1, $4, 'active');
      `, [st1.rows[0].id, st2.rows[0].id, st3.rows[0].id, sectionAId]);

      // Insert parent profile & link
      const pUser = await pool.query(`
        INSERT INTO users (email, phone, password_hash, role_id, is_active, is_email_verified) VALUES
        ('suresh.varma@parent.edu', '+91 98480 99999', $1, 6, true, true)
        ON CONFLICT (email) DO UPDATE SET is_active = true
        RETURNING id;
      `, [dummyHash]);

      const parentProf = await pool.query(`
        INSERT INTO parent_profiles (
          user_id, father_name, father_phone, email
        ) VALUES ($1, 'Suresh Varma', '+91 98480 99999', 'suresh.varma@parent.edu')
        RETURNING id;
      `, [pUser.rows[0].id]);

      await pool.query(`
        INSERT INTO parent_student_links (parent_id, student_id, relationship_type, is_primary_contact)
        VALUES ($1, $2, 'Father', true)
        ON CONFLICT (parent_id, student_id) DO NOTHING;
      `, [parentProf.rows[0].id, st1.rows[0].id]);

      console.log('Seeded students and parent relationship successfully.');
    } else {
      console.log(`Found ${existingSt.rows[0].c} existing student profiles.`);
    }

    // Insert accountant user and profile
    const dummyHash = '$2a$10$dummyhashplaceholderforstudentacademicrecords2026';
    const accUser = await pool.query(`
      INSERT INTO users (id, email, phone, password_hash, role_id, is_active, is_email_verified) VALUES
      ('f8d1e2a3-0000-4000-a000-000000000007', 'accountant@intercollege.edu', '+91 98480 77777', $1, 7, true, true)
      ON CONFLICT (email) DO UPDATE SET role_id = 7, is_active = true
      RETURNING id;
    `, [dummyHash]);

    await pool.query(`
      INSERT INTO accountant_profiles (user_id, employee_code, counter_name, phone, status) VALUES
      ($1, 'ACC-001', 'Main Fee Counter 1', '+91 98480 77777', 'active')
      ON CONFLICT (user_id) DO NOTHING;
    `, [accUser.rows[0].id]);

    console.log('Essential academic seeding complete!');
  } catch (err) {
    console.error('Seeding error:', err);
  } finally {
    process.exit(0);
  }
}

seed();
