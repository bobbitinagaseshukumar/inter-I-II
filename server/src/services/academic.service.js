/**
 * Academic Structure, Branch, Class, Section, Subject & Faculty Allocation Domain Service
 * Module 08: Centralized Academic Master Data, Hierarchical Explorer, Curriculum & Workloads
 */

import { query, withTransaction, isConfigured } from '../database/index.js';
import { ApiError } from '../utils/apiError.js';

// =====================================================================
// IN-MEMORY DATA STORE FOR STANDALONE / TESTING OPERATION
// =====================================================================

let mockAcademicYears = [
  {
    id: 1,
    code: 'AY-2026-2027',
    name: '2026-2027',
    start_date: '2026-06-01',
    end_date: '2027-04-30',
    is_current: true,
    status: 'active',
    terms: [
      { name: 'Term 1 / First Semester', start: '2026-06-01', end: '2026-10-31' },
      { name: 'Term 2 / Second Semester', start: '2026-11-01', end: '2027-04-30' },
    ],
  },
  {
    id: 2,
    code: 'AY-2027-2028',
    name: '2027-2028',
    start_date: '2027-06-01',
    end_date: '2028-04-30',
    is_current: false,
    status: 'scheduled',
    terms: [],
  },
];

let mockCourses = [
  {
    id: 1,
    code: 'INTER-COLLEGE',
    name: 'Two-Year Intermediate Collegiate Program',
    description: 'Official Board of Intermediate Education curriculum.',
    duration_years: 2,
    degree_level: 'Intermediate',
    is_active: true,
  },
];

let mockBranches = [
  {
    id: 1,
    course_id: 1,
    code: 'MPC',
    name: 'MPC (Mathematics, Physics, Chemistry)',
    description: 'Engineering and Physical Sciences preparatory stream.',
    seat_capacity: 120,
    duration_years: 2,
    coordinator_name: 'Dr. G. V. Rao',
    status: 'active',
  },
  {
    id: 2,
    course_id: 1,
    code: 'BiPC',
    name: 'BiPC (Biology, Physics, Chemistry)',
    description: 'Medical and Biological Sciences preparatory stream.',
    seat_capacity: 120,
    duration_years: 2,
    coordinator_name: 'Dr. S. K. Lakshmi',
    status: 'active',
  },
  {
    id: 3,
    course_id: 1,
    code: 'MA',
    name: 'MA (Mathematics, Arts)',
    description: 'Humanities, Economics and Computational Social Sciences.',
    seat_capacity: 60,
    duration_years: 2,
    coordinator_name: 'Prof. K. Venkatesh',
    status: 'active',
  },
];

let mockStudyYears = [
  { id: 1, name: '1st Year', year_number: 1, description: 'Junior Intermediate' },
  { id: 2, name: '2nd Year', year_number: 2, description: 'Senior Intermediate' },
];

let mockClassrooms = [
  { id: 1, room_number: 'Room 101', building: 'Main Academic Block', floor: '1st Floor', capacity: 60, room_type: 'Classroom', equipment: 'Smart Board, Projector' },
  { id: 2, room_number: 'Room 102', building: 'Main Academic Block', floor: '1st Floor', capacity: 60, room_type: 'Classroom', equipment: 'Projector, Audio System' },
  { id: 3, room_number: 'Room 201', building: 'Main Academic Block', floor: '2nd Floor', capacity: 60, room_type: 'Classroom', equipment: 'Standard Board' },
  { id: 4, room_number: 'Physics Lab A', building: 'Science Complex', floor: 'Ground Floor', capacity: 40, room_type: 'Physics Lab', equipment: 'Galvanometers, Optical Benches, Spectrometers' },
  { id: 5, room_number: 'Chemistry Lab B', building: 'Science Complex', floor: '1st Floor', capacity: 40, room_type: 'Chemistry Lab', equipment: 'Fume Hood, Burettes, Reagent Benches' },
  { id: 6, room_number: 'Biology Lab C', building: 'Science Complex', floor: '2nd Floor', capacity: 40, room_type: 'Biology Lab', equipment: 'Compound Microscopes, Dissection Trays' },
];

let mockSections = [
  { id: 1, branch_id: 1, year_id: 1, name: 'Section A', code: 'MPC-1-A', max_capacity: 60, classroom_id: 1, status: 'active', class_teacher_name: 'Dr. G. V. Rao' },
  { id: 2, branch_id: 1, year_id: 1, name: 'Section B', code: 'MPC-1-B', max_capacity: 60, classroom_id: 2, status: 'active', class_teacher_name: 'Prof. R. Narayana' },
  { id: 3, branch_id: 2, year_id: 1, name: 'Section A', code: 'BIPC-1-A', max_capacity: 60, classroom_id: 3, status: 'active', class_teacher_name: 'Dr. S. K. Lakshmi' },
  { id: 4, branch_id: 1, year_id: 2, name: 'Section A', code: 'MPC-2-A', max_capacity: 60, classroom_id: 1, status: 'active', class_teacher_name: 'Dr. M. Srinivasan' },
  { id: 5, branch_id: 3, year_id: 1, name: 'Section A', code: 'MA-1-A', max_capacity: 60, classroom_id: 2, status: 'active', class_teacher_name: 'Prof. K. Venkatesh' },
];

let mockSubjectCategories = [
  { id: 1, code: 'CORE', name: 'Core Compulsory Subject' },
  { id: 2, code: 'PRACTICAL', name: 'Practical / Laboratory' },
  { id: 3, code: 'LANGUAGE', name: 'Languages' },
  { id: 4, code: 'ELECTIVE', name: 'Elective / Optional' },
];

let mockSubjects = [
  { id: 1, branch_id: 1, year_id: 1, category_id: 1, code: 'MATH-1A', name: 'Mathematics 1A', is_practical: false, credits: 4, weekly_hours: 6, total_marks: 75, passing_marks: 26 },
  { id: 2, branch_id: 1, year_id: 1, category_id: 1, code: 'PHY-1', name: 'Physics Theory 1', is_practical: false, credits: 4, weekly_hours: 4, total_marks: 60, passing_marks: 21 },
  { id: 3, branch_id: 1, year_id: 1, category_id: 2, code: 'PHY-1-LAB', name: 'Physics Practical Lab 1', is_practical: true, credits: 2, weekly_hours: 3, total_marks: 30, passing_marks: 11 },
  { id: 4, branch_id: 1, year_id: 1, category_id: 1, code: 'CHEM-1', name: 'Chemistry Theory 1', is_practical: false, credits: 4, weekly_hours: 4, total_marks: 60, passing_marks: 21 },
  { id: 5, branch_id: 1, year_id: 1, category_id: 3, code: 'ENG-1', name: 'General English 1', is_practical: false, credits: 3, weekly_hours: 4, total_marks: 100, passing_marks: 35 },
  { id: 6, branch_id: 2, year_id: 1, category_id: 1, code: 'BOT-1', name: 'Botany 1', is_practical: false, credits: 4, weekly_hours: 4, total_marks: 60, passing_marks: 21 },
  { id: 7, branch_id: 2, year_id: 1, category_id: 1, code: 'ZOO-1', name: 'Zoology 1', is_practical: false, credits: 4, weekly_hours: 4, total_marks: 60, passing_marks: 21 },
];

let mockCurriculumStructures = [
  { id: 1, academic_year_id: 1, course_id: 1, branch_id: 1, year_id: 1, title: 'MPC 1st Year Core Board Syllabus 2026-27', status: 'active' },
  { id: 2, academic_year_id: 1, course_id: 1, branch_id: 2, year_id: 1, title: 'BiPC 1st Year Core Board Syllabus 2026-27', status: 'active' },
];

let mockCurriculumSubjects = [
  { id: 1, curriculum_id: 1, subject_id: 1, is_elective: false, weekly_periods: 6, total_marks: 75 },
  { id: 2, curriculum_id: 1, subject_id: 2, is_elective: false, weekly_periods: 4, total_marks: 60 },
  { id: 3, curriculum_id: 1, subject_id: 3, is_elective: false, weekly_periods: 3, total_marks: 30 },
  { id: 4, curriculum_id: 1, subject_id: 4, is_elective: false, weekly_periods: 4, total_marks: 60 },
  { id: 5, curriculum_id: 1, subject_id: 5, is_elective: false, weekly_periods: 4, total_marks: 100 },
];

let mockSubjectClassAssignments = [
  { id: 1, academic_year_id: 1, section_id: 1, subject_id: 1, faculty_name: 'Dr. G. V. Rao', assignment_type: 'theory', weekly_periods: 6, status: 'active' },
  { id: 2, academic_year_id: 1, section_id: 1, subject_id: 2, faculty_name: 'Prof. R. Narayana', assignment_type: 'theory', weekly_periods: 4, status: 'active' },
  { id: 3, academic_year_id: 1, section_id: 1, subject_id: 3, faculty_name: 'Prof. R. Narayana', assignment_type: 'practical', weekly_periods: 3, status: 'active' },
  { id: 4, academic_year_id: 1, section_id: 1, subject_id: 4, faculty_name: 'Dr. K. Anupama', assignment_type: 'theory', weekly_periods: 4, status: 'active' },
  { id: 5, academic_year_id: 1, section_id: 1, subject_id: 5, faculty_name: 'Mrs. Mary Thomas', assignment_type: 'theory', weekly_periods: 4, status: 'active' },
];

let mockFacultyResponsibilities = [
  { id: 1, faculty_name: 'Dr. G. V. Rao', responsibility_type: 'class_teacher', section_id: 1, academic_year_id: 1, is_primary: true },
  { id: 2, faculty_name: 'Prof. R. Narayana', responsibility_type: 'class_teacher', section_id: 2, academic_year_id: 1, is_primary: true },
  { id: 3, faculty_name: 'Dr. S. K. Lakshmi', responsibility_type: 'class_teacher', section_id: 3, academic_year_id: 1, is_primary: true },
  { id: 4, faculty_name: 'Dr. G. V. Rao', responsibility_type: 'branch_coordinator', branch_id: 1, academic_year_id: 1, is_primary: true },
];

// Student placements map (student_id -> { academic_year_id, branch_id, year_id, section_id, roll_number })
let mockPlacements = [
  { id: 1, student_id: 'stu-uuid-001', student_name: 'Rahul Sharma', academic_year_id: 1, branch_id: 1, year_id: 1, section_id: 1, roll_number: '26-MPC-A-01', status: 'active' },
  { id: 2, student_id: 'stu-uuid-002', student_name: 'Ananya Reddy', academic_year_id: 1, branch_id: 2, year_id: 1, section_id: 3, roll_number: '26-BIPC-A-01', status: 'active' },
  { id: 3, student_id: 'stu-uuid-003', student_name: 'Karthik Verma', academic_year_id: 1, branch_id: 1, year_id: 2, section_id: 4, roll_number: '25-MPC-A-15', status: 'active' },
];

let mockChangeRequests = [];
let mockAuditLogs = [];

export class AcademicService {
  // =====================================================================
  // 1. ACADEMIC YEARS MANAGEMENT
  // =====================================================================

  static async getAcademicYears() {
    if (isConfigured()) {
      const res = await query('SELECT * FROM academic_years ORDER BY start_date DESC');
      return res.rows;
    }
    return mockAcademicYears;
  }

  static async createAcademicYear(data, actorId = null) {
    const { name, start_date, end_date, code, terms, admissions_start_date, admissions_end_date, exams_schedule_notes, fee_collection_notes, calendar_notes } = data;
    if (!name || !start_date || !end_date) {
      throw new ApiError(400, 'Name, start date and end date are required.');
    }

    const yearCode = code || `AY-${name.replace(/\s+/g, '')}`;

    if (isConfigured()) {
      const overlap = await query(
        `SELECT id, name FROM academic_years WHERE status = 'active' AND daterange(start_date, end_date, '[]') && daterange($1::date, $2::date, '[]')`,
        [start_date, end_date]
      ).catch(() => ({ rows: [] }));
      if (data.status === 'active' && overlap.rows.length > 0) {
        throw new ApiError(409, `An active academic year (${overlap.rows[0].name}) spans this timeframe.`);
      }
      const res = await query(
        `INSERT INTO academic_years (
           code, name, start_date, end_date, is_current, is_active, status, terms,
           admissions_start_date, admissions_end_date, exams_schedule_notes, fee_collection_notes, calendar_notes
         ) VALUES ($1,$2,$3,$4,$5,TRUE,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
        [
          yearCode,
          name.trim(),
          start_date,
          end_date,
          Boolean(data.status === 'active' || data.is_current),
          data.status || 'scheduled',
          JSON.stringify(terms || []),
          admissions_start_date || null,
          admissions_end_date || null,
          exams_schedule_notes || null,
          fee_collection_notes || null,
          calendar_notes || null,
        ]
      );
      return res.rows[0];
    }

    // Fallback standalone mode
    const activeOverlap = mockAcademicYears.find(
      (y) => y.status === 'active' && ((start_date >= y.start_date && start_date <= y.end_date) || (end_date >= y.start_date && end_date <= y.end_date))
    );
    if (data.status === 'active' && activeOverlap) {
      throw new ApiError(409, `An active academic year (${activeOverlap.name}) already spans this timeframe.`);
    }
    const newYear = {
      id: mockAcademicYears.length + 1,
      code: yearCode,
      name,
      start_date,
      end_date,
      is_current: data.is_current ?? false,
      status: data.status || 'scheduled',
      terms: data.terms || [],
    };
    mockAcademicYears.unshift(newYear);
    return newYear;
  }

  static async updateAcademicYear(id, data) {
    if (isConfigured()) {
      const res = await query(
        `UPDATE academic_years
         SET name = COALESCE($1, name),
             code = COALESCE($2, code),
             start_date = COALESCE($3, start_date),
             end_date = COALESCE($4, end_date),
             admissions_start_date = COALESCE($5, admissions_start_date),
             admissions_end_date = COALESCE($6, admissions_end_date),
             exams_schedule_notes = COALESCE($7, exams_schedule_notes),
             fee_collection_notes = COALESCE($8, fee_collection_notes),
             calendar_notes = COALESCE($9, calendar_notes),
             terms = COALESCE($10, terms),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $11 RETURNING *`,
        [
          data.name || null,
          data.code || null,
          data.start_date || null,
          data.end_date || null,
          data.admissions_start_date || null,
          data.admissions_end_date || null,
          data.exams_schedule_notes || null,
          data.fee_collection_notes || null,
          data.calendar_notes || null,
          data.terms ? JSON.stringify(data.terms) : null,
          Number(id),
        ]
      );
      if (res.rows.length === 0) throw new ApiError(404, 'Academic year not found.');
      return res.rows[0];
    }
    const y = mockAcademicYears.find((item) => item.id === Number(id));
    if (!y) throw new ApiError(404, 'Academic year not found.');
    Object.assign(y, data);
    return y;
  }

  static async activateAcademicYear(id, actorId = null) {
    if (isConfigured()) {
      const target = await query(`SELECT * FROM academic_years WHERE id = $1`, [Number(id)]);
      if (target.rows.length === 0) throw new ApiError(404, 'Academic year not found.');
      await query(`UPDATE academic_years SET is_current = FALSE, status = CASE WHEN status = 'active' THEN 'completed' ELSE status END WHERE id <> $1`, [Number(id)]);
      const upd = await query(`UPDATE academic_years SET is_current = TRUE, status = 'active', is_active = TRUE, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`, [Number(id)]);
      return upd.rows[0];
    }
    const year = mockAcademicYears.find((y) => y.id === Number(id));
    if (!year) throw new ApiError(404, 'Academic year not found.');
    mockAcademicYears.forEach((y) => {
      if (y.id === year.id) {
        y.status = 'active';
        y.is_current = true;
      } else {
        y.is_current = false;
        if (y.status === 'active') y.status = 'completed';
      }
    });
    return year;
  }

  static async closeAcademicYear(id, actorId = null) {
    if (isConfigured()) {
      const upd = await query(`UPDATE academic_years SET status = 'completed', is_current = FALSE, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`, [Number(id)]);
      if (upd.rows.length === 0) throw new ApiError(404, 'Academic year not found.');
      return upd.rows[0];
    }
    const year = mockAcademicYears.find((y) => y.id === Number(id));
    if (!year) throw new ApiError(404, 'Academic year not found.');
    year.status = 'completed';
    year.is_current = false;
    return year;
  }

  static async archiveAcademicYear(id) {
    if (isConfigured()) {
      const upd = await query(`UPDATE academic_years SET status = 'archived', is_current = FALSE, is_active = FALSE, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`, [Number(id)]);
      if (upd.rows.length === 0) throw new ApiError(404, 'Academic year not found.');
      return upd.rows[0];
    }
    const year = mockAcademicYears.find((y) => y.id === Number(id));
    if (!year) throw new ApiError(404, 'Academic year not found.');
    year.status = 'archived';
    year.is_current = false;
    return year;
  }

  // =====================================================================
  // 2. COURSES / PROGRAMS MANAGEMENT
  // =====================================================================

  static async getCourses() {
    if (isConfigured()) {
      const res = await query('SELECT * FROM courses ORDER BY id ASC');
      return res.rows;
    }
    return mockCourses;
  }

  static async createCourse(data, actorId = null) {
    const { code, name, description, duration_years, degree_level } = data;
    if (!code || !name) throw new ApiError(400, 'Course code and name are required.');

    const exists = mockCourses.find((c) => c.code.toUpperCase() === code.toUpperCase());
    if (exists) throw new ApiError(409, `Course code ${code} already exists.`);

    const newCourse = {
      id: mockCourses.length + 1,
      code: code.toUpperCase(),
      name,
      description: description || null,
      duration_years: Number(duration_years || 2),
      degree_level: degree_level || 'Intermediate',
      is_active: true,
    };
    mockCourses.push(newCourse);

    this.recordAuditLog({
      actor_id: actorId,
      action: 'COURSE_CREATED',
      entity_type: 'course',
      entity_id: newCourse.id,
      new_data: newCourse,
      reason: 'Created course program master',
    });

    return newCourse;
  }

  // =====================================================================
  // 3. BRANCHES MANAGEMENT
  // =====================================================================

  static async getBranches(filters = {}) {
    if (isConfigured()) {
      const conds = ['b.is_deleted = FALSE'];
      const params = [];
      if (filters.status && filters.status !== 'all') {
        params.push(filters.status);
        conds.push(`b.status = $${params.length}`);
      }
      if (filters.academicYearId) {
        params.push(Number(filters.academicYearId));
        conds.push(`(b.academic_year_id = $${params.length} OR b.academic_year_id IS NULL)`);
      }
      const res = await query(
        `SELECT b.*,
                ay.name AS academic_year_name,
                COUNT(DISTINCT s.id)::int AS sections_count,
                COUNT(DISTINCT se.student_id)::int AS student_count
         FROM branches b
         LEFT JOIN academic_years ay ON ay.id = b.academic_year_id
         LEFT JOIN sections s ON s.branch_id = b.id AND s.is_active = TRUE
         LEFT JOIN student_enrollments se ON se.branch_id = b.id
         WHERE ${conds.join(' AND ')}
         GROUP BY b.id, ay.name
         ORDER BY b.id ASC`,
        params
      );
      return res.rows;
    }
    let list = [...mockBranches];
    if (filters.courseId) list = list.filter((b) => b.course_id === Number(filters.courseId));
    if (filters.status) list = list.filter((b) => b.status === filters.status);
    return list;
  }

  static async getBranchById(id) {
    if (isConfigured()) {
      const bRes = await query(`SELECT * FROM branches WHERE id = $1 AND is_deleted = FALSE`, [Number(id)]);
      if (bRes.rows.length === 0) throw new ApiError(404, 'Branch not found.');
      const [secRes, subRes, cntRes] = await Promise.all([
        query(`SELECT * FROM sections WHERE branch_id = $1 ORDER BY year_id, name`, [Number(id)]),
        query(`SELECT * FROM subjects WHERE branch_id = $1 ORDER BY year_id, name`, [Number(id)]),
        query(`SELECT COUNT(*)::int AS cnt FROM student_enrollments WHERE branch_id = $1`, [Number(id)]),
      ]);
      return {
        ...bRes.rows[0],
        sections: secRes.rows,
        subjects: subRes.rows,
        student_count: cntRes.rows[0]?.cnt || 0,
      };
    }
    const b = mockBranches.find((item) => item.id === Number(id));
    if (!b) throw new ApiError(404, 'Branch not found.');
    return {
      ...b,
      sections: mockSections.filter((s) => s.branch_id === b.id),
      subjects: mockSubjects.filter((sub) => sub.branch_id === b.id),
      student_count: mockPlacements.filter((p) => p.branch_id === b.id).length,
    };
  }

  static async createBranch(data, actorId = null) {
    const { code, name, description, seat_capacity, duration_years, coordinator_name, academic_year_id, show_on_website = true } = data;
    if (!code || !name) throw new ApiError(400, 'Branch code and name are required.');

    if (isConfigured()) {
      const exist = await query(`SELECT id FROM branches WHERE UPPER(code) = $1 AND is_deleted = FALSE`, [code.trim().toUpperCase()]);
      if (exist.rows.length > 0) throw new ApiError(409, `Branch code ${code} already exists.`);
      const res = await query(
        `INSERT INTO branches (code, name, description, seat_capacity, duration_years, coordinator_name, academic_year_id, show_on_website, status, is_active, course_id)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'active',TRUE,1) RETURNING *`,
        [
          code.trim().toUpperCase(),
          name.trim(),
          description || '',
          Number(seat_capacity || 120),
          Number(duration_years || 2),
          coordinator_name || 'Unassigned',
          academic_year_id ? Number(academic_year_id) : null,
          Boolean(show_on_website),
        ]
      );
      return res.rows[0];
    }

    const exists = mockBranches.find((b) => b.code.toUpperCase() === code.toUpperCase());
    if (exists) throw new ApiError(409, `Branch code ${code} already exists.`);
    const newBranch = {
      id: mockBranches.length + 1,
      course_id: 1,
      code: code.toUpperCase(),
      name,
      description: description || null,
      seat_capacity: Number(seat_capacity || 120),
      duration_years: Number(duration_years || 2),
      coordinator_name: coordinator_name || 'Unassigned',
      status: 'active',
    };
    mockBranches.push(newBranch);
    return newBranch;
  }

  static async updateBranch(id, data) {
    if (isConfigured()) {
      const status = data.status;
      const isActive = status ? status === 'active' : data.is_active;
      const res = await query(
        `UPDATE branches
         SET name = COALESCE($1, name),
             code = COALESCE($2, code),
             description = COALESCE($3, description),
             seat_capacity = COALESCE($4, seat_capacity),
             coordinator_name = COALESCE($5, coordinator_name),
             academic_year_id = COALESCE($6, academic_year_id),
             show_on_website = COALESCE($7, show_on_website),
             status = COALESCE($8, status),
             is_active = COALESCE($9, is_active),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $10 RETURNING *`,
        [
          data.name || null,
          data.code ? data.code.trim().toUpperCase() : null,
          data.description !== undefined ? data.description : null,
          data.seat_capacity !== undefined ? Number(data.seat_capacity) : null,
          data.coordinator_name !== undefined ? data.coordinator_name : null,
          data.academic_year_id ? Number(data.academic_year_id) : null,
          typeof data.show_on_website === 'boolean' ? data.show_on_website : null,
          status || null,
          typeof isActive === 'boolean' ? isActive : null,
          Number(id),
        ]
      );
      if (res.rows.length === 0) throw new ApiError(404, 'Branch not found.');
      return res.rows[0];
    }
    const b = mockBranches.find((item) => item.id === Number(id));
    if (!b) throw new ApiError(404, 'Branch not found.');
    Object.assign(b, data);
    return b;
  }

  // =====================================================================
  // 4. STUDY YEARS & SECTIONS MANAGEMENT
  // =====================================================================

  static async getStudyYears() {
    if (isConfigured()) {
      const res = await query(`SELECT * FROM years ORDER BY year_number ASC`);
      return res.rows;
    }
    return mockStudyYears;
  }

  static async createStudyYear(data, actorId = null) {
    const { name, year_number, description } = data;
    if (!name || !year_number) throw new ApiError(400, 'Year name and number are required.');

    const exists = mockStudyYears.find((y) => y.year_number === Number(year_number));
    if (exists) throw new ApiError(409, `Study year number ${year_number} already exists.`);

    const newYear = {
      id: mockStudyYears.length + 1,
      name,
      year_number: Number(year_number),
      description: description || '',
    };
    mockStudyYears.push(newYear);
    return newYear;
  }

  static async getSections(filters = {}) {
    if (isConfigured()) {
      const conds = ['1=1'];
      const params = [];
      if (filters.branchId) {
        params.push(Number(filters.branchId));
        conds.push(`s.branch_id = $${params.length}`);
      }
      if (filters.yearId) {
        params.push(Number(filters.yearId));
        conds.push(`s.year_id = $${params.length}`);
      }
      if (filters.academicYearId) {
        params.push(Number(filters.academicYearId));
        conds.push(`(s.academic_year_id = $${params.length} OR s.academic_year_id IS NULL)`);
      }
      const res = await query(
        `SELECT s.*,
                b.name AS branch_name, b.code AS branch_code,
                y.name AS year_name,
                ay.name AS academic_year_name,
                c.room_number AS classroom_number,
                COUNT(DISTINCT se.student_id)::int AS enrolled_students,
                GREATEST(0, s.max_capacity - COUNT(DISTINCT se.student_id)::int) AS available_seats
         FROM sections s
         LEFT JOIN branches b ON b.id = s.branch_id
         LEFT JOIN years y ON y.id = s.year_id
         LEFT JOIN academic_years ay ON ay.id = s.academic_year_id
         LEFT JOIN classrooms c ON c.id = s.classroom_id
         LEFT JOIN student_enrollments se ON se.section_id = s.id
         WHERE ${conds.join(' AND ')}
         GROUP BY s.id, b.id, b.name, b.code, y.name, y.year_number, ay.name, c.room_number
         ORDER BY b.id, y.year_number, s.name`,
        params
      );
      return res.rows;
    }

    let list = [...mockSections];
    if (filters.branchId) list = list.filter((s) => s.branch_id === Number(filters.branchId));
    if (filters.yearId) list = list.filter((s) => s.year_id === Number(filters.yearId));
    return list;
  }

  static async createSection(data, actorId = null) {
    const { branch_id, year_id, academic_year_id, name, max_capacity, classroom_id, class_teacher_name } = data;
    if (!branch_id || !year_id || !name) {
      throw new ApiError(400, 'Branch, study year, and section name are required.');
    }

    if (isConfigured()) {
      const dup = await query(
        `SELECT id FROM sections WHERE branch_id = $1 AND year_id = $2 AND UPPER(name) = $3 AND COALESCE(academic_year_id, 2) = COALESCE($4, 2)`,
        [Number(branch_id), Number(year_id), name.trim().toUpperCase(), academic_year_id ? Number(academic_year_id) : 2]
      );
      if (dup.rows.length > 0) {
        throw new ApiError(409, `Section ${name} already exists for this branch and study year.`);
      }
      const bRes = await query(`SELECT code FROM branches WHERE id = $1`, [Number(branch_id)]);
      const bCode = bRes.rows[0]?.code || 'SEC';
      const secCode = `${bCode}-${year_id}-${name.trim().replace(/\s+/g, '')}`;
      const ins = await query(
        `INSERT INTO sections (branch_id, year_id, academic_year_id, name, code, max_capacity, classroom_id, class_teacher_name, status, is_active)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'active',TRUE) RETURNING *`,
        [
          Number(branch_id),
          Number(year_id),
          academic_year_id ? Number(academic_year_id) : 2,
          name.trim(),
          secCode,
          Number(max_capacity || 60),
          classroom_id ? Number(classroom_id) : null,
          class_teacher_name || null,
        ]
      );
      return ins.rows[0];
    }

    const newSection = {
      id: mockSections.length + 1,
      branch_id: Number(branch_id),
      year_id: Number(year_id),
      name,
      max_capacity: Number(max_capacity || 60),
      status: 'active',
    };
    mockSections.push(newSection);
    return newSection;
  }

  static async updateSection(id, data) {
    if (isConfigured()) {
      const status = data.status;
      const isActive = status ? status === 'active' : data.is_active;
      const res = await query(
        `UPDATE sections
         SET name = COALESCE($1, name),
             max_capacity = COALESCE($2, max_capacity),
             classroom_id = COALESCE($3, classroom_id),
             class_teacher_name = COALESCE($4, class_teacher_name),
             status = COALESCE($5, status),
             is_active = COALESCE($6, is_active),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $7 RETURNING *`,
        [
          data.name || null,
          data.max_capacity !== undefined ? Number(data.max_capacity) : null,
          data.classroom_id ? Number(data.classroom_id) : null,
          data.class_teacher_name !== undefined ? data.class_teacher_name : null,
          status || null,
          typeof isActive === 'boolean' ? isActive : null,
          Number(id),
        ]
      );
      if (res.rows.length === 0) throw new ApiError(404, 'Section not found.');
      return res.rows[0];
    }
    const sec = mockSections.find((s) => s.id === Number(id));
    if (!sec) throw new ApiError(404, 'Section not found.');
    Object.assign(sec, data);
    return sec;
  }

  static async assignStudentToSection(sectionId, studentData, actorId = null) {
    const sec = mockSections.find((s) => s.id === Number(sectionId));
    if (!sec) throw new ApiError(404, 'Section not found.');

    const currentStudents = mockPlacements.filter((p) => p.section_id === sec.id);
    if (currentStudents.length >= sec.max_capacity) {
      throw new ApiError(400, `Section capacity limit reached (${sec.max_capacity} students). Cannot place additional students without administrator capacity expansion.`);
    }

    const placement = {
      id: mockPlacements.length + 1,
      student_id: studentData.student_id,
      student_name: studentData.student_name || 'Enrolled Student',
      academic_year_id: 1,
      branch_id: sec.branch_id,
      year_id: sec.year_id,
      section_id: sec.id,
      roll_number: studentData.roll_number || `${sec.code}-${currentStudents.length + 1}`,
      status: 'active',
    };
    mockPlacements.push(placement);

    return placement;
  }

  // =====================================================================
  // 5. SUBJECTS MASTER & CATEGORIES
  // =====================================================================

  static async getSubjectCategories() {
    return mockSubjectCategories;
  }

  static async getSubjects(filters = {}) {
    if (isConfigured()) {
      const conds = ['1=1'];
      const params = [];
      if (filters.branchId) {
        params.push(Number(filters.branchId));
        conds.push(`sub.branch_id = $${params.length}`);
      }
      if (filters.yearId) {
        params.push(Number(filters.yearId));
        conds.push(`sub.year_id = $${params.length}`);
      }
      const res = await query(
        `SELECT sub.*, b.name AS branch_name, b.code AS branch_code, y.name AS year_name, sc.name AS category_name
         FROM subjects sub
         LEFT JOIN branches b ON b.id = sub.branch_id
         LEFT JOIN years y ON y.id = sub.year_id
         LEFT JOIN subject_categories sc ON sc.id = sub.category_id
         WHERE ${conds.join(' AND ')}
         ORDER BY sub.branch_id, sub.year_id, sub.name`,
        params
      );
      return res.rows;
    }
    let list = [...mockSubjects];
    if (filters.branchId) list = list.filter((s) => s.branch_id === Number(filters.branchId));
    if (filters.yearId) list = list.filter((s) => s.year_id === Number(filters.yearId));
    return list;
  }

  static async createSubject(data, actorId = null) {
    const { branch_id, year_id, code, name, category_id, is_practical, credits, weekly_hours, total_marks, passing_marks, syllabus_url } = data;
    if (!branch_id || !year_id || !code || !name) {
      throw new ApiError(400, 'Branch, study year, code and subject name are required.');
    }

    if (isConfigured()) {
      const dup = await query(
        `SELECT id FROM subjects WHERE branch_id = $1 AND year_id = $2 AND UPPER(code) = $3`,
        [Number(branch_id), Number(year_id), code.trim().toUpperCase()]
      );
      if (dup.rows.length > 0) throw new ApiError(409, `Subject code ${code} already exists for this branch and year.`);
      const res = await query(
        `INSERT INTO subjects (branch_id, year_id, category_id, code, name, is_practical, credits, weekly_hours, total_marks, passing_marks, syllabus_url, is_active)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,TRUE) RETURNING *`,
        [
          Number(branch_id),
          Number(year_id),
          category_id ? Number(category_id) : 1,
          code.trim().toUpperCase(),
          name.trim(),
          Boolean(is_practical),
          Number(credits || 4),
          Number(weekly_hours || 4),
          Number(total_marks || 100),
          Number(passing_marks || 35),
          syllabus_url || null,
        ]
      );
      return res.rows[0];
    }

    const newSubject = {
      id: mockSubjects.length + 1,
      branch_id: Number(branch_id),
      year_id: Number(year_id),
      code: code.toUpperCase(),
      name,
    };
    mockSubjects.push(newSubject);
    return newSubject;
  }

  static async updateSubject(id, data) {
    if (isConfigured()) {
      const res = await query(
        `UPDATE subjects
         SET name = COALESCE($1, name),
             code = COALESCE($2, code),
             weekly_hours = COALESCE($3, weekly_hours),
             total_marks = COALESCE($4, total_marks),
             passing_marks = COALESCE($5, passing_marks),
             syllabus_url = COALESCE($6, syllabus_url),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $7 RETURNING *`,
        [
          data.name || null,
          data.code ? data.code.trim().toUpperCase() : null,
          data.weekly_hours !== undefined ? Number(data.weekly_hours) : null,
          data.total_marks !== undefined ? Number(data.total_marks) : null,
          data.passing_marks !== undefined ? Number(data.passing_marks) : null,
          data.syllabus_url !== undefined ? data.syllabus_url : null,
          Number(id),
        ]
      );
      if (res.rows.length === 0) throw new ApiError(404, 'Subject not found.');
      return res.rows[0];
    }
    const sub = mockSubjects.find((s) => s.id === Number(id));
    if (!sub) throw new ApiError(404, 'Subject not found.');
    Object.assign(sub, data);
    return sub;
  }

  // =====================================================================
  // 6. CURRICULUM CONFIGURATION
  // =====================================================================

  static async getCurriculums(filters = {}) {
    let list = [...mockCurriculumStructures];
    if (filters.branchId) list = list.filter((c) => c.branch_id === Number(filters.branchId));
    return list.map((curr) => {
      const subjects = mockCurriculumSubjects
        .filter((cs) => cs.curriculum_id === curr.id)
        .map((cs) => {
          const s = mockSubjects.find((sub) => sub.id === cs.subject_id);
          return {
            ...cs,
            subject_name: s?.name,
            subject_code: s?.code,
          };
        });
      return {
        ...curr,
        subjects,
        total_subjects: subjects.length,
      };
    });
  }

  static async createCurriculumStructure(data, actorId = null) {
    const { branch_id, year_id, title } = data;
    if (!branch_id || !year_id || !title) {
      throw new ApiError(400, 'Branch, study year, and title are required.');
    }

    const newCurr = {
      id: mockCurriculumStructures.length + 1,
      academic_year_id: 1,
      course_id: 1,
      branch_id: Number(branch_id),
      year_id: Number(year_id),
      title,
      status: 'active',
    };
    mockCurriculumStructures.push(newCurr);
    return newCurr;
  }

  static async assignSubjectToCurriculum(curriculumId, data, actorId = null) {
    const { subject_id, weekly_periods, max_marks, is_elective } = data;
    const curr = mockCurriculumStructures.find((c) => c.id === Number(curriculumId));
    if (!curr) throw new ApiError(404, 'Curriculum not found.');

    const exists = mockCurriculumSubjects.find(
      (cs) => cs.curriculum_id === curr.id && cs.subject_id === Number(subject_id)
    );
    if (exists) throw new ApiError(409, 'Subject is already part of this curriculum structure.');

    const item = {
      id: mockCurriculumSubjects.length + 1,
      curriculum_id: curr.id,
      subject_id: Number(subject_id),
      is_elective: Boolean(is_elective),
      weekly_periods: Number(weekly_periods || 5),
      max_marks: Number(max_marks || 100),
    };
    mockCurriculumSubjects.push(item);
    return item;
  }

  // =====================================================================
  // 7. SUBJECT CLASS ALLOCATION & FACULTY WORKLOAD
  // =====================================================================

  static async getSubjectClassAssignments(filters = {}) {
    if (isConfigured()) {
      const conds = ['1=1'];
      const params = [];
      if (filters.sectionId) {
        params.push(Number(filters.sectionId));
        conds.push(`sca.section_id = $${params.length}`);
      }
      const res = await query(
        `SELECT sca.*, s.name AS section_name, s.code AS section_code,
                b.code AS branch_code, sub.name AS subject_name, sub.code AS subject_code,
                COALESCE(fp.first_name || ' ' || fp.last_name, u.email, 'Assigned Faculty') AS faculty_name
         FROM subject_class_assignments sca
         LEFT JOIN sections s ON s.id = sca.section_id
         LEFT JOIN branches b ON b.id = s.branch_id
         LEFT JOIN subjects sub ON sub.id = sca.subject_id
         LEFT JOIN users u ON u.id = sca.faculty_id
         LEFT JOIN faculty_profiles fp ON fp.user_id = sca.faculty_id
         WHERE ${conds.join(' AND ')}
         ORDER BY sca.id DESC`,
        params
      );
      return res.rows;
    }

    let list = [...mockSubjectClassAssignments];
    if (filters.sectionId) list = list.filter((a) => a.section_id === Number(filters.sectionId));
    return list;
  }

  static async assignSubjectToSection(assignmentData, actorId = null) {
    const { section_id, subject_id, faculty_id, faculty_name, academic_year_id = 2, assignment_type = 'theory', weekly_periods = 4 } = assignmentData;
    if (!section_id || !subject_id || (!faculty_id && !faculty_name)) {
      throw new ApiError(400, 'Section, subject, and faculty member are required.');
    }

    if (isConfigured()) {
      const ins = await query(
        `INSERT INTO subject_class_assignments (academic_year_id, section_id, subject_id, faculty_id, assignment_type, weekly_periods, status)
         VALUES ($1,$2,$3,$4,$5,$6,'active')
         RETURNING *`,
        [Number(academic_year_id), Number(section_id), Number(subject_id), faculty_id || null, assignment_type, Number(weekly_periods)]
      );
      return ins.rows[0];
    }

    const sec = mockSections.find((s) => s.id === Number(section_id));
    const sub = mockSubjects.find((s) => s.id === Number(subject_id));
    if (!sec) throw new ApiError(404, 'Section not found.');
    if (!sub) throw new ApiError(404, 'Subject not found.');
    const newAssignment = {
      id: mockSubjectClassAssignments.length + 1,
      academic_year_id: 1,
      section_id: Number(section_id),
      subject_id: Number(subject_id),
      faculty_name,
      assignment_type,
      weekly_periods: Number(weekly_periods),
      status: 'active',
    };
    mockSubjectClassAssignments.push(newAssignment);
    return newAssignment;
  }

  static async assignFacultyResponsibility(respData, actorId = null) {
    const { faculty_name, responsibility_type, section_id, branch_id, is_primary = true } = respData;
    if (!faculty_name || !responsibility_type) {
      throw new ApiError(400, 'Faculty name and responsibility type are required.');
    }

    // Single primary class teacher per section rule
    if (responsibility_type === 'class_teacher' && section_id && is_primary) {
      const existing = mockFacultyResponsibilities.find(
        (r) => r.responsibility_type === 'class_teacher' && r.section_id === Number(section_id) && r.is_primary
      );
      if (existing) {
        existing.is_primary = false; // supersede
      }
      const sec = mockSections.find((s) => s.id === Number(section_id));
      if (sec) sec.class_teacher_name = faculty_name;
    }

    const newResp = {
      id: mockFacultyResponsibilities.length + 1,
      faculty_name,
      responsibility_type,
      section_id: section_id ? Number(section_id) : null,
      branch_id: branch_id ? Number(branch_id) : null,
      academic_year_id: 1,
      is_primary: Boolean(is_primary),
    };
    mockFacultyResponsibilities.push(newResp);

    return newResp;
  }

  // =====================================================================
  // 8. CLASSROOMS MASTER
  // =====================================================================

  static async getClassrooms() {
    if (isConfigured()) {
      const res = await query(`SELECT * FROM classrooms ORDER BY id ASC`);
      return res.rows;
    }
    return mockClassrooms;
  }

  static async createClassroom(data, actorId = null) {
    const { room_number, building, floor, capacity, room_type, equipment } = data;
    if (!room_number) throw new ApiError(400, 'Room number is required.');

    if (isConfigured()) {
      const dup = await query(`SELECT id FROM classrooms WHERE UPPER(room_number) = $1`, [room_number.trim().toUpperCase()]);
      if (dup.rows.length > 0) throw new ApiError(409, `Classroom ${room_number} already exists.`);
      const ins = await query(
        `INSERT INTO classrooms (room_number, building, floor, capacity, room_type, equipment, is_active)
         VALUES ($1,$2,$3,$4,$5,$6,TRUE) RETURNING *`,
        [room_number.trim(), building || 'Main Block', floor || '1st Floor', Number(capacity || 60), room_type || 'Classroom', equipment || 'Standard Seating']
      );
      return ins.rows[0];
    }

    const exists = mockClassrooms.find((c) => c.room_number.toUpperCase() === room_number.toUpperCase());
    if (exists) throw new ApiError(409, `Classroom ${room_number} already exists.`);
    const newRoom = { id: mockClassrooms.length + 1, room_number, building, floor, capacity: Number(capacity || 60), room_type };
    mockClassrooms.push(newRoom);
    return newRoom;
  }

  // =====================================================================
  // 9. HIERARCHICAL VISUAL EXPLORER & DASHBOARD OVERVIEW
  // =====================================================================

  static async getHierarchyTree() {
    const year = mockAcademicYears.find((y) => y.is_current) || mockAcademicYears[0];
    const courses = mockCourses.map((c) => {
      const branches = mockBranches
        .filter((b) => b.course_id === c.id)
        .map((b) => {
          const studyYears = mockStudyYears.map((y) => {
            const sections = mockSections
              .filter((s) => s.branch_id === b.id && s.year_id === y.id)
              .map((s) => {
                const assignments = mockSubjectClassAssignments
                  .filter((a) => a.section_id === s.id)
                  .map((a) => {
                    const sub = mockSubjects.find((item) => item.id === a.subject_id);
                    return {
                      assignment_id: a.id,
                      subject_code: sub?.code,
                      subject_name: sub?.name,
                      faculty_name: a.faculty_name,
                      weekly_periods: a.weekly_periods,
                    };
                  });
                const studentCount = mockPlacements.filter((p) => p.section_id === s.id).length;
                return {
                  section_id: s.id,
                  section_name: s.name,
                  section_code: s.code,
                  class_teacher: s.class_teacher_name || 'Unassigned',
                  enrolled_count: studentCount,
                  capacity: s.max_capacity,
                  subjects: assignments,
                };
              });
            return {
              year_id: y.id,
              year_name: y.name,
              sections,
            };
          });
          return {
            branch_id: b.id,
            branch_code: b.code,
            branch_name: b.name,
            coordinator: b.coordinator_name,
            study_years: studyYears,
          };
        });
      return {
        course_id: c.id,
        course_name: c.name,
        branches,
      };
    });

    return {
      academic_year: year.name,
      academic_year_code: year.code,
      status: year.status,
      hierarchy: courses,
    };
  }

  static async getAcademicOverviewReport() {
    const totalCourses = mockCourses.length;
    const totalBranches = mockBranches.length;
    const totalSections = mockSections.length;
    const totalSubjects = mockSubjects.length;
    const totalPlacements = mockPlacements.length;

    const sectionsWithoutTeacher = mockSections.filter((s) => !s.class_teacher_name).length;
    const assignedSections = new Set(mockSubjectClassAssignments.map((a) => a.section_id)).size;
    const coverageRate = totalSections > 0 ? `${Math.round((assignedSections / totalSections) * 100)}%` : '100%';

    return {
      metrics: {
        total_courses: totalCourses,
        total_branches: totalBranches,
        total_sections: totalSections,
        total_subjects: totalSubjects,
        total_enrolled_students: totalPlacements,
        sections_without_teacher: sectionsWithoutTeacher,
        faculty_coverage_rate: coverageRate,
      },
      capacity_utilization: mockSections.map((s) => {
        const enrolled = mockPlacements.filter((p) => p.section_id === s.id).length;
        return {
          section_code: s.code,
          enrolled,
          capacity: s.max_capacity,
          utilization_percentage: `${Math.round((enrolled / s.max_capacity) * 100)}%`,
        };
      }),
    };
  }

  // =====================================================================
  // 10. AUDIT LOGGING & CONTROLLED CHANGE MANAGEMENT
  // =====================================================================

  static recordAuditLog(logEntry) {
    const entry = {
      id: mockAuditLogs.length + 1,
      actor_id: logEntry.actor_id || 'system',
      action: logEntry.action,
      entity_type: logEntry.entity_type,
      entity_id: logEntry.entity_id || null,
      new_data: logEntry.new_data || null,
      reason: logEntry.reason || null,
      created_at: new Date().toISOString(),
    };
    mockAuditLogs.unshift(entry);
    return entry;
  }

  static async getAuditLogs() {
    return mockAuditLogs;
  }
}
