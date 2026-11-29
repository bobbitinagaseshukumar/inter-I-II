import { query } from '../server/src/database/index.js';

async function seed() {
  console.log('Seeding academic foundation data for timetable, documents, and learning modules...');

  // 1. Seed Classrooms
  const classrooms = [
    { room_number: 'Room 101', building: 'Academic Block A', floor: '1st Floor', capacity: 60, room_type: 'lecture_hall' },
    { room_number: 'Room 102', building: 'Academic Block A', floor: '1st Floor', capacity: 60, room_type: 'lecture_hall' },
    { room_number: 'Room 201', building: 'Academic Block A', floor: '2nd Floor', capacity: 60, room_type: 'lecture_hall' },
    { room_number: 'Room 202', building: 'Academic Block A', floor: '2nd Floor', capacity: 60, room_type: 'lecture_hall' },
    { room_number: 'Room 301', building: 'Science Wing B', floor: '3rd Floor', capacity: 70, room_type: 'smart_classroom' },
  ];

  for (const cr of classrooms) {
    const existing = await query('SELECT id FROM classrooms WHERE room_number = $1', [cr.room_number]);
    if (existing.rows.length === 0) {
      await query(`
        INSERT INTO classrooms (room_number, building, floor, capacity, room_type, is_active)
        VALUES ($1, $2, $3, $4, $5, true)
      `, [cr.room_number, cr.building, cr.floor, cr.capacity, cr.room_type]);
    }
  }
  console.log('✓ Classrooms seeded');

  // 2. Seed Labs
  const labs = [
    { name: 'Physics Laboratory', code: 'LAB-PHY-01', branch_id: 1, capacity: 40, location: 'Ground Floor, Science Block' },
    { name: 'Chemistry Laboratory', code: 'LAB-CHM-01', branch_id: 1, capacity: 40, location: 'Ground Floor, Science Block' },
    { name: 'Botany & Zoology Laboratory', code: 'LAB-BIO-01', branch_id: 2, capacity: 40, location: '1st Floor, Life Sciences' },
    { name: 'Computer Science Laboratory', code: 'LAB-CS-01', branch_id: 1, capacity: 45, location: '2nd Floor, IT Block' },
  ];

  for (const lb of labs) {
    const existing = await query('SELECT id FROM labs WHERE code = $1', [lb.code]);
    if (existing.rows.length === 0) {
      await query(`
        INSERT INTO labs (name, code, branch_id, capacity, location, is_active)
        VALUES ($1, $2, $3, $4, $5, true)
      `, [lb.name, lb.code, lb.branch_id, lb.capacity, lb.location]);
    }
  }
  console.log('✓ Labs seeded');

  // 3. Seed Subjects (branch 1=MPC, 2=BiPC, 3=MA, year 1=1st Year, 2=2nd Year)
  const subjects = [
    { branch_id: 1, year_id: 1, code: 'MATH1A', name: 'Mathematics 1A', is_practical: false, lab_id: null },
    { branch_id: 1, year_id: 1, code: 'MATH1B', name: 'Mathematics 1B', is_practical: false, lab_id: null },
    { branch_id: 1, year_id: 1, code: 'PHY1', name: 'Physics Theory 1', is_practical: false, lab_id: null },
    { branch_id: 1, year_id: 1, code: 'CHEM1', name: 'Chemistry Theory 1', is_practical: false, lab_id: null },
    { branch_id: 1, year_id: 1, code: 'ENG1', name: 'English 1', is_practical: false, lab_id: null },
    { branch_id: 1, year_id: 1, code: 'SAN1', name: 'Sanskrit 1', is_practical: false, lab_id: null },
    { branch_id: 1, year_id: 1, code: 'PHYLAB1', name: 'Physics Practical Lab 1', is_practical: true, lab_id: 1 },
    { branch_id: 1, year_id: 1, code: 'CHEMLAB1', name: 'Chemistry Practical Lab 1', is_practical: true, lab_id: 2 },
    { branch_id: 2, year_id: 1, code: 'BOT1', name: 'Botany Theory 1', is_practical: false, lab_id: null },
    { branch_id: 2, year_id: 1, code: 'ZOO1', name: 'Zoology Theory 1', is_practical: false, lab_id: null },
    { branch_id: 2, year_id: 1, code: 'BIOLAB1', name: 'Biology Practical Lab 1', is_practical: true, lab_id: 3 },
    { branch_id: 3, year_id: 1, code: 'HIST1', name: 'History 1', is_practical: false, lab_id: null },
    { branch_id: 3, year_id: 1, code: 'ECON1', name: 'Economics 1', is_practical: false, lab_id: null },
    { branch_id: 3, year_id: 1, code: 'CIV1', name: 'Civics 1', is_practical: false, lab_id: null },
  ];

  for (const sub of subjects) {
    const existing = await query('SELECT id FROM subjects WHERE code = $1', [sub.code]);
    if (existing.rows.length === 0) {
      await query(`
        INSERT INTO subjects (branch_id, year_id, code, name, is_practical, lab_id, is_active, total_marks, passing_marks)
        VALUES ($1, $2, $3, $4, $5, $6, true, 100, 35)
      `, [sub.branch_id, sub.year_id, sub.code, sub.name, sub.is_practical, sub.lab_id]);
    }
  }
  console.log('✓ Subjects seeded');

  // 4. Seed Faculty Users & Profiles
  const facultyMembers = [
    {
      userId: 'f8d1e2a3-0000-4000-a000-000000000011',
      profileId: 'e8d1e2a3-0000-4000-a000-000000000011',
      email: 'ananya.maths@intercollege.edu',
      empCode: 'FAC-M01',
      firstName: 'Ananya',
      lastName: 'Mukherjee',
      designation: 'Senior Mathematics Lecturer',
      specialization: 'Algebra & Calculus',
      phone: '9848011001',
    },
    {
      userId: 'f8d1e2a3-0000-4000-a000-000000000012',
      profileId: 'e8d1e2a3-0000-4000-a000-000000000012',
      email: 'vsrao.physics@intercollege.edu',
      empCode: 'FAC-P01',
      firstName: 'V. S.',
      lastName: 'Rao',
      designation: 'Associate Professor & HOD Physics',
      specialization: 'Electromagnetism & Optics',
      phone: '9848011002',
    },
    {
      userId: 'f8d1e2a3-0000-4000-a000-000000000013',
      profileId: 'e8d1e2a3-0000-4000-a000-000000000013',
      email: 'ramesh.chem@intercollege.edu',
      empCode: 'FAC-C01',
      firstName: 'Ramesh',
      lastName: 'Chandra',
      designation: 'Senior Chemistry Lecturer',
      specialization: 'Organic & Inorganic Chemistry',
      phone: '9848011003',
    },
    {
      userId: 'f8d1e2a3-0000-4000-a000-000000000014',
      profileId: 'e8d1e2a3-0000-4000-a000-000000000014',
      email: 'sunitha.eng@intercollege.edu',
      empCode: 'FAC-E01',
      firstName: 'S.',
      lastName: 'Sunitha',
      designation: 'Head of English Department',
      specialization: 'English Literature & Phonetics',
      phone: '9848011004',
    },
    {
      userId: 'f8d1e2a3-0000-4000-a000-000000000015',
      profileId: 'e8d1e2a3-0000-4000-a000-000000000015',
      email: 'venkat.bio@intercollege.edu',
      empCode: 'FAC-B01',
      firstName: 'K.',
      lastName: 'Venkat',
      designation: 'Lecturer in Biological Sciences',
      specialization: 'Botany & Cell Biology',
      phone: '9848011005',
    },
  ];

  for (const fm of facultyMembers) {
    const existingUser = await query('SELECT id FROM users WHERE email = $1', [fm.email]);
    if (existingUser.rows.length === 0) {
      await query(`
        INSERT INTO users (id, email, password_hash, role_id, is_active, is_email_verified)
        VALUES ($1, $2, '$2b$10$abcdefghijklmnopqrstuvwxyz123456', 3, true, true)
      `, [fm.userId, fm.email]);
    }

    const existingProf = await query('SELECT id FROM faculty_profiles WHERE employee_code = $1', [fm.empCode]);
    if (existingProf.rows.length === 0) {
      await query(`
        INSERT INTO faculty_profiles (
          id, user_id, employee_code, first_name, last_name, designation,
          specialization, years_of_experience, contact_phone, is_active
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, 8.5, $8, true)
      `, [fm.profileId, fm.userId, fm.empCode, fm.firstName, fm.lastName, fm.designation, fm.specialization, fm.phone]);
    }
  }
  console.log('✓ Faculty users and profiles seeded');

  // 5. Seed Examinations
  const exams = [
    { title: 'Unit Test 1 (July 2026)', exam_type: 'unit_test', start_date: '2026-07-20', end_date: '2026-07-25', academic_year_id: 1, year_id: 1 },
    { title: 'Mid-Term Examinations 2026', exam_type: 'midterm', start_date: '2026-09-15', end_date: '2026-09-24', academic_year_id: 1, year_id: 1 },
    { title: 'Pre-Final Board Model Exam 2027', exam_type: 'pre_final', start_date: '2027-01-10', end_date: '2027-01-20', academic_year_id: 1, year_id: 1 },
  ];

  for (const ex of exams) {
    const existing = await query('SELECT id FROM examinations WHERE title = $1', [ex.title]);
    if (existing.rows.length === 0) {
      await query(`
        INSERT INTO examinations (title, exam_type, start_date, end_date, academic_year_id, year_id, is_published)
        VALUES ($1, $2, $3, $4, $5, $6, true)
      `, [ex.title, ex.exam_type, ex.start_date, ex.end_date, ex.academic_year_id, ex.year_id]);
    }
  }
  console.log('✓ Examinations seeded');

  // 6. Seed Default Timetable Working Settings
  const ws = await query('SELECT id FROM timetable_working_settings WHERE is_active = true');
  if (ws.rows.length === 0) {
    await query(`
      INSERT INTO timetable_working_settings (
        academic_year_id, opening_time, closing_time, working_days, weekly_holidays,
        periods_per_day, period_duration_mins, short_break_duration_mins,
        lunch_break_duration_mins, afternoon_break_duration_mins, assembly_duration_mins,
        practical_duration_mins, is_active
      ) VALUES (1, '09:00:00', '16:00:00', '{1,2,3,4,5,6}', '{7}', 7, 45, 15, 45, 15, 15, 90, true)
    `);
    console.log('✓ Timetable working settings seeded');
  }

  // 7. Seed Master Timetable Config
  let configId;
  const cfg = await query("SELECT id FROM timetable_configs WHERE name = 'Term 1 Master Collegiate Timetable 2026-27'");
  if (cfg.rows.length === 0) {
    const insCfg = await query(`
      INSERT INTO timetable_configs (
        academic_year_id, name, description, working_days, periods_per_day,
        effective_from, effective_to, status
      ) VALUES (1, 'Term 1 Master Collegiate Timetable 2026-27', 'Annual timetable for Intermediate 1st & 2nd Years', '{1,2,3,4,5,6}', 7, '2026-06-01', '2026-11-30', 'published')
      RETURNING id
    `);
    configId = insCfg.rows[0].id;
    console.log('✓ Master Timetable Config seeded:', configId);
  } else {
    configId = cfg.rows[0].id;
  }

  // 8. Seed Standard Periods for this config
  const standardPeriods = [
    { num: 1, name: 'Assembly & Homeroom', start: '09:00:00', end: '09:15:00', type: 'assembly', is_break: false },
    { num: 2, name: 'Period 1', start: '09:15:00', end: '10:00:00', type: 'lecture', is_break: false },
    { num: 3, name: 'Period 2', start: '10:00:00', end: '10:45:00', type: 'lecture', is_break: false },
    { num: 4, name: 'Short Tea Break', start: '10:45:00', end: '11:00:00', type: 'break', is_break: true },
    { num: 5, name: 'Period 3', start: '11:00:00', end: '11:45:00', type: 'lecture', is_break: false },
    { num: 6, name: 'Period 4', start: '11:45:00', end: '12:30:00', type: 'lecture', is_break: false },
    { num: 7, name: 'Lunch Break', start: '12:30:00', end: '13:15:00', type: 'break', is_break: true },
    { num: 8, name: 'Period 5', start: '13:15:00', end: '14:00:00', type: 'lecture', is_break: false },
    { num: 9, name: 'Period 6', start: '14:00:00', end: '14:45:00', type: 'lecture', is_break: false },
    { num: 10, name: 'Afternoon Break', start: '14:45:00', end: '15:00:00', type: 'break', is_break: true },
    { num: 11, name: 'Period 7 / Study Hour', start: '15:00:00', end: '15:45:00', type: 'study', is_break: false },
    { num: 12, name: 'Closing Activities', start: '15:45:00', end: '16:00:00', type: 'sports', is_break: false },
  ];

  for (const pr of standardPeriods) {
    const existing = await query(`
      SELECT id FROM timetable_periods 
      WHERE timetable_config_id = $1 AND period_number = $2
    `, [configId, pr.num]);
    if (existing.rows.length === 0) {
      await query(`
        INSERT INTO timetable_periods (
          timetable_config_id, period_number, period_name, start_time, end_time,
          period_type, is_break, is_active
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, true)
      `, [configId, pr.num, pr.name, pr.start, pr.end, pr.type, pr.is_break]);
    }
  }
  console.log('✓ Standard timetable periods seeded');

  console.log('\nAll academic foundation data successfully seeded!');
  process.exit(0);
}

seed().catch(err => {
  console.error('Seeding failed:', err);
  process.exit(1);
});
