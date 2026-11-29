/**
 * Academic Structure, Branch, Class, Section, Subject & Faculty Allocation Domain Service
 * Module 08: Centralized Academic Master Data, Hierarchical Explorer, Curriculum & Workloads
 */

import { query, withTransaction, isConfigured } from '../database/index.js';
import { ApiError } from '../utils/ApiError.js';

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
    const { name, start_date, end_date, code } = data;
    if (!name || !start_date || !end_date) {
      throw new ApiError(400, 'Name, start date and end date are required.');
    }

    const yearCode = code || `AY-${name.replace(/\s+/g, '')}`;

    // Overlapping check with other active years
    const activeOverlap = mockAcademicYears.find(
      (y) => y.status === 'active' && ((start_date >= y.start_date && start_date <= y.end_date) || (end_date >= y.start_date && end_date <= y.end_date))
    );
    if (data.status === 'active' && activeOverlap) {
      throw new ApiError(409, `An active academic year (${activeOverlap.name}) already spans this timeframe. Only one academic year can be active simultaneously.`);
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

    this.recordAuditLog({
      actor_id: actorId,
      action: 'ACADEMIC_YEAR_CREATED',
      entity_type: 'academic_year',
      entity_id: newYear.id,
      new_data: newYear,
      reason: 'Created academic year cycle',
    });

    return newYear;
  }

  static async activateAcademicYear(id, actorId = null) {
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

    this.recordAuditLog({
      actor_id: actorId,
      action: 'ACADEMIC_YEAR_ACTIVATED',
      entity_type: 'academic_year',
      entity_id: year.id,
      new_data: { status: 'active', is_current: true },
      reason: 'Activated academic year',
    });

    return year;
  }

  static async closeAcademicYear(id, actorId = null) {
    const year = mockAcademicYears.find((y) => y.id === Number(id));
    if (!year) throw new ApiError(404, 'Academic year not found.');

    year.status = 'completed';
    year.is_current = false;

    this.recordAuditLog({
      actor_id: actorId,
      action: 'ACADEMIC_YEAR_CLOSED',
      entity_type: 'academic_year',
      entity_id: year.id,
      new_data: { status: 'completed' },
      reason: 'Formally closed academic year cycle',
    });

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
    let list = [...mockBranches];
    if (filters.courseId) list = list.filter((b) => b.course_id === Number(filters.courseId));
    if (filters.status) list = list.filter((b) => b.status === filters.status);
    return list;
  }

  static async getBranchById(id) {
    const b = mockBranches.find((item) => item.id === Number(id));
    if (!b) throw new ApiError(404, 'Branch not found.');

    const sections = mockSections.filter((s) => s.branch_id === b.id);
    const subjects = mockSubjects.filter((sub) => sub.branch_id === b.id);
    const studentCount = mockPlacements.filter((p) => p.branch_id === b.id).length;

    return {
      ...b,
      sections,
      subjects,
      student_count: studentCount,
    };
  }

  static async createBranch(data, actorId = null) {
    const { code, name, description, seat_capacity, duration_years, coordinator_name } = data;
    if (!code || !name) throw new ApiError(400, 'Branch code and name are required.');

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

    this.recordAuditLog({
      actor_id: actorId,
      action: 'BRANCH_CREATED',
      entity_type: 'branch',
      entity_id: newBranch.id,
      new_data: newBranch,
      reason: 'Added new academic branch',
    });

    return newBranch;
  }

  // =====================================================================
  // 4. STUDY YEARS & SECTIONS MANAGEMENT
  // =====================================================================

  static async getStudyYears() {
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
    let list = [...mockSections];
    if (filters.branchId) list = list.filter((s) => s.branch_id === Number(filters.branchId));
    if (filters.yearId) list = list.filter((s) => s.year_id === Number(filters.yearId));

    return list.map((sec) => {
      const branch = mockBranches.find((b) => b.id === sec.branch_id);
      const year = mockStudyYears.find((y) => y.id === sec.year_id);
      const room = mockClassrooms.find((r) => r.id === sec.classroom_id);
      const studentCount = mockPlacements.filter((p) => p.section_id === sec.id).length;
      return {
        ...sec,
        branch_name: branch?.name,
        branch_code: branch?.code,
        year_name: year?.name,
        classroom_number: room?.room_number || 'Unassigned',
        enrolled_students: studentCount,
        available_seats: Math.max(0, sec.max_capacity - studentCount),
      };
    });
  }

  static async createSection(data, actorId = null) {
    const { branch_id, year_id, name, max_capacity, classroom_id, class_teacher_name } = data;
    if (!branch_id || !year_id || !name) {
      throw new ApiError(400, 'Branch, study year, and section name are required.');
    }

    // Check duplicate section name/code in same branch + year
    const exists = mockSections.find(
      (s) => s.branch_id === Number(branch_id) && s.year_id === Number(year_id) && s.name.toUpperCase() === name.toUpperCase()
    );
    if (exists) {
      throw new ApiError(409, `Section ${name} already exists for this branch and study year.`);
    }

    const branch = mockBranches.find((b) => b.id === Number(branch_id));
    const code = `${branch?.code || 'SEC'}-${year_id}-${name.replace(/\s+/g, '')}`;

    const newSection = {
      id: mockSections.length + 1,
      branch_id: Number(branch_id),
      year_id: Number(year_id),
      name,
      code,
      max_capacity: Number(max_capacity || 60),
      classroom_id: classroom_id ? Number(classroom_id) : null,
      class_teacher_name: class_teacher_name || null,
      status: 'active',
    };
    mockSections.push(newSection);

    this.recordAuditLog({
      actor_id: actorId,
      action: 'SECTION_CREATED',
      entity_type: 'section',
      entity_id: newSection.id,
      new_data: newSection,
      reason: 'Configured new classroom section',
    });

    return newSection;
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
    let list = [...mockSubjects];
    if (filters.branchId) list = list.filter((s) => s.branch_id === Number(filters.branchId));
    if (filters.yearId) list = list.filter((s) => s.year_id === Number(filters.yearId));
    return list.map((sub) => {
      const cat = mockSubjectCategories.find((c) => c.id === sub.category_id);
      const branch = mockBranches.find((b) => b.id === sub.branch_id);
      return {
        ...sub,
        category_name: cat?.name || 'Core',
        branch_name: branch?.name,
      };
    });
  }

  static async createSubject(data, actorId = null) {
    const { branch_id, year_id, code, name, category_id, is_practical, credits, weekly_hours, total_marks, passing_marks } = data;
    if (!branch_id || !year_id || !code || !name) {
      throw new ApiError(400, 'Branch, study year, code and subject name are required.');
    }

    const exists = mockSubjects.find(
      (s) => s.branch_id === Number(branch_id) && s.year_id === Number(year_id) && s.code.toUpperCase() === code.toUpperCase()
    );
    if (exists) throw new ApiError(409, `Subject code ${code} already exists for this branch and year.`);

    const newSubject = {
      id: mockSubjects.length + 1,
      branch_id: Number(branch_id),
      year_id: Number(year_id),
      category_id: category_id ? Number(category_id) : 1,
      code: code.toUpperCase(),
      name,
      is_practical: Boolean(is_practical),
      credits: Number(credits || 4),
      weekly_hours: Number(weekly_hours || 4),
      total_marks: Number(total_marks || 100),
      passing_marks: Number(passing_marks || 35),
    };
    mockSubjects.push(newSubject);

    this.recordAuditLog({
      actor_id: actorId,
      action: 'SUBJECT_CREATED',
      entity_type: 'subject',
      entity_id: newSubject.id,
      new_data: newSubject,
      reason: 'Added new academic subject',
    });

    return newSubject;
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
    let list = [...mockSubjectClassAssignments];
    if (filters.sectionId) list = list.filter((a) => a.section_id === Number(filters.sectionId));
    return list.map((a) => {
      const sec = mockSections.find((s) => s.id === a.section_id);
      const sub = mockSubjects.find((s) => s.id === a.subject_id);
      return {
        ...a,
        section_name: sec?.name,
        section_code: sec?.code,
        subject_name: sub?.name,
        subject_code: sub?.code,
      };
    });
  }

  static async assignSubjectToSection(assignmentData, actorId = null) {
    const { section_id, subject_id, faculty_name, assignment_type = 'theory', weekly_periods = 4 } = assignmentData;
    if (!section_id || !subject_id || !faculty_name) {
      throw new ApiError(400, 'Section, subject, and faculty member are required.');
    }

    const sec = mockSections.find((s) => s.id === Number(section_id));
    const sub = mockSubjects.find((s) => s.id === Number(subject_id));
    if (!sec) throw new ApiError(404, 'Section not found.');
    if (!sub) throw new ApiError(404, 'Subject not found.');

    // Subject must belong to section branch
    if (sub.branch_id !== sec.branch_id) {
      throw new ApiError(400, `Subject ${sub.code} belongs to branch ${sub.branch_id} and cannot be assigned to section belonging to branch ${sec.branch_id}.`);
    }

    // Workload validation: Max 24 periods per week per faculty
    const facultyAssignments = mockSubjectClassAssignments.filter((a) => a.faculty_name === faculty_name);
    const currentLoad = facultyAssignments.reduce((acc, a) => acc + (a.weekly_periods || 0), 0);
    if (currentLoad + Number(weekly_periods) > 24) {
      throw new ApiError(400, `Faculty workload limit exceeded. ${faculty_name} currently has ${currentLoad} weekly periods (Max permitted: 24).`);
    }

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

    this.recordAuditLog({
      actor_id: actorId,
      action: 'FACULTY_CLASS_ASSIGNED',
      entity_type: 'subject_class_assignment',
      entity_id: newAssignment.id,
      new_data: newAssignment,
      reason: `Allocated ${faculty_name} to teach ${sub.name} in ${sec.code}`,
    });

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
    return mockClassrooms;
  }

  static async createClassroom(data, actorId = null) {
    const { room_number, building, floor, capacity, room_type, equipment } = data;
    if (!room_number) throw new ApiError(400, 'Room number is required.');

    const exists = mockClassrooms.find((c) => c.room_number.toUpperCase() === room_number.toUpperCase());
    if (exists) throw new ApiError(409, `Classroom ${room_number} already exists.`);

    const newRoom = {
      id: mockClassrooms.length + 1,
      room_number,
      building: building || 'Main Block',
      floor: floor || '1st Floor',
      capacity: Number(capacity || 60),
      room_type: room_type || 'Classroom',
      equipment: equipment || 'Standard Blackboard, Desks',
    };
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
