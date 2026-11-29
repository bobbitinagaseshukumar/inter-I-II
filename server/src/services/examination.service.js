/**
 * Examination Management & Operations Service
 * Module 04: Core Examination Engine
 *
 * Implements:
 * 1. Examination Planning, Subject Scheduling & Timetables
 * 2. Schedule Overlap & Conflict Detection Engine
 * 3. Cohort Registration & Attendance-Integrated Eligibility Verification
 * 4. Hall Capacity Management & Automated Seating Engine
 * 5. Secure QR-Verifiable Hall Ticket Generation
 * 6. Invigilator Assignment & Double-Booking Conflict Prevention
 * 7. Examination-Day Attendance & Material Tracking
 * 8. Malpractice Incident Reporting & Administrative Adjudication
 * 9. Rescheduling Version Audit & Operational Reports
 */

import crypto from 'crypto';
import { query, isConfigured, withTransaction } from '../database/index.js';
import { ApiError } from '../utils/apiError.js';

// =====================================================================
// IN-MEMORY FALLBACK REPOSITORY (Standalone Development & Testing)
// =====================================================================

let mockExaminations = [
  {
    id: 1,
    name: 'Midterm Examination 2026',
    title: 'Midterm Examination 2026',
    examination_type: 'midterm',
    academic_year_id: 1,
    academic_year_name: '2026–2027',
    branches: ['MPC', 'BiPC', 'MA'],
    years: ['1st Year', '2nd Year'],
    start_date: '2026-12-10',
    end_date: '2026-12-18',
    registration_start: '2026-11-20',
    registration_end: '2026-12-05',
    status: 'published',
    instructions: 'Candidates must report 30 minutes prior with physical Hall Ticket and ID badge. Electronic devices are strictly prohibited.',
    created_by: 'principal-001',
    created_at: '2026-11-15T10:00:00.000Z',
    updated_at: '2026-11-15T10:00:00.000Z',
  },
  {
    id: 2,
    name: 'Pre-Final Collegiate Examination 2027',
    title: 'Pre-Final Collegiate Examination 2027',
    examination_type: 'pre_final',
    academic_year_id: 1,
    academic_year_name: '2026–2027',
    branches: ['MPC', 'BiPC'],
    years: ['2nd Year'],
    start_date: '2027-01-20',
    end_date: '2027-01-30',
    registration_start: '2027-01-02',
    registration_end: '2027-01-15',
    status: 'draft',
    instructions: 'Comprehensive pre-board simulation covering 100% syllabi.',
    created_by: 'admin-001',
    created_at: '2026-11-28T10:00:00.000Z',
    updated_at: '2026-11-28T10:00:00.000Z',
  },
];

let mockExamSubjects = [
  {
    id: 101,
    examination_id: 1,
    subject_id: 1,
    subject_name: 'Mathematics 1A',
    branch_id: 1,
    stream: 'MPC',
    year_id: 1,
    academic_year: '1st Year',
    section: 'A',
    exam_date: '2026-12-10',
    start_time: '09:00',
    end_time: '12:00',
    duration_minutes: 180,
    maximum_marks: 100,
    passing_marks: 35,
    examination_mode: 'theory',
    status: 'scheduled',
  },
  {
    id: 102,
    examination_id: 1,
    subject_id: 2,
    subject_name: 'Physics',
    branch_id: 1,
    stream: 'MPC',
    year_id: 1,
    academic_year: '1st Year',
    section: 'A',
    exam_date: '2026-12-12',
    start_time: '09:00',
    end_time: '12:00',
    duration_minutes: 180,
    maximum_marks: 100,
    passing_marks: 35,
    examination_mode: 'theory',
    status: 'scheduled',
  },
  {
    id: 103,
    examination_id: 1,
    subject_id: 4,
    subject_name: 'Biology Laboratory Practical',
    branch_id: 2,
    stream: 'BiPC',
    year_id: 1,
    academic_year: '1st Year',
    section: 'A',
    exam_date: '2026-12-14',
    start_time: '10:00',
    end_time: '13:00',
    duration_minutes: 180,
    maximum_marks: 50,
    passing_marks: 18,
    examination_mode: 'practical',
    status: 'scheduled',
  },
];

let mockHalls = [
  { id: 'hall-101', hall_name: 'Ramanujan Main Examination Hall', building: 'Block A - Science Tower', floor: 1, room_number: '101', capacity: 60, facilities: 'AC, CCTV Surveillance, Acoustic Padding', availability_status: 'available' },
  { id: 'hall-102', hall_name: 'Aryabhata Examination Hall', building: 'Block A - Science Tower', floor: 2, room_number: '201', capacity: 60, facilities: 'CCTV Surveillance, High Lumens Lighting', availability_status: 'available' },
  { id: 'hall-103', hall_name: 'Visvesvaraya Auditorium Hall', building: 'Central Academic Block', floor: 1, room_number: 'Auditorium-A', capacity: 120, facilities: 'Air Conditioned, Double Desk Spacing, Dual CCTV', availability_status: 'available' },
  { id: 'hall-lab1', hall_name: 'Central Life Sciences Bio-Lab', building: 'Sir CV Raman Block', floor: 1, room_number: 'Lab-104', capacity: 35, facilities: 'Dissection Tables, Microscopic Workstations', availability_status: 'available' },
];

let mockRegistrations = [
  { id: 'reg-01', examination_id: 1, student_id: 'stu-101', registration_status: 'approved', eligibility_status: 'eligible', registration_date: '2026-11-22', remarks: 'Attendance: 83.3% (Satisfied)' },
  { id: 'reg-02', examination_id: 1, student_id: 'stu-102', registration_status: 'approved', eligibility_status: 'eligible', registration_date: '2026-11-22', remarks: 'Attendance: 85.0% (Satisfied)' },
  { id: 'reg-03', examination_id: 1, student_id: 'stu-103', registration_status: 'approved', eligibility_status: 'eligible', registration_date: '2026-11-22', remarks: 'Attendance: 78.5% (Within warning range, approved)' },
  { id: 'reg-04', examination_id: 1, student_id: 'stu-104', registration_status: 'approved', eligibility_status: 'eligible', registration_date: '2026-11-22', remarks: 'Attendance: 92.0% (Satisfied)' },
  { id: 'reg-05', examination_id: 1, student_id: 'stu-105', registration_status: 'pending', eligibility_status: 'pending_review', registration_date: '2026-11-23', remarks: 'Attendance shortage: 62.5% (Sent for Dean review)' },
  { id: 'reg-06', examination_id: 1, student_id: 'stu-106', registration_status: 'approved', eligibility_status: 'exempted', registration_date: '2026-11-23', remarks: 'Special medical exemption approved' },
  { id: 'reg-07', examination_id: 1, student_id: 'stu-107', registration_status: 'approved', eligibility_status: 'eligible', registration_date: '2026-11-23', remarks: 'Attendance: 88.0% (Satisfied)' },
  { id: 'reg-08', examination_id: 1, student_id: 'stu-108', registration_status: 'approved', eligibility_status: 'eligible', registration_date: '2026-11-23', remarks: 'Official duty exemption recorded' },
];

let mockHallAllocations = [
  { id: 'alloc-101', examination_subject_id: 101, examination_hall_id: 'hall-101', allocated_capacity: 60, allocation_status: 'allocated' },
];

let mockSeating = [
  { id: 'seat-01', hall_allocation_id: 'alloc-101', student_id: 'stu-101', row_number: 1, seat_number: 1, allocation_method: 'sequential' },
  { id: 'seat-02', hall_allocation_id: 'alloc-101', student_id: 'stu-102', row_number: 1, seat_number: 2, allocation_method: 'sequential' },
  { id: 'seat-03', hall_allocation_id: 'alloc-101', student_id: 'stu-103', row_number: 1, seat_number: 3, allocation_method: 'sequential' },
  { id: 'seat-04', hall_allocation_id: 'alloc-101', student_id: 'stu-104', row_number: 1, seat_number: 4, allocation_method: 'sequential' },
];

let mockHallTickets = [
  {
    id: 'ht-101',
    examination_id: 1,
    student_id: 'stu-101',
    verification_token_hash: 'tok-verify-stu101-exam1-hash8842',
    status: 'issued',
    generated_at: '2026-11-28T10:00:00.000Z',
    version_number: 1,
  },
];

let mockInvigilators = [
  {
    id: 'inv-01',
    examination_subject_id: 101,
    hall_allocation_id: 'alloc-101',
    faculty_id: 'fac-001',
    faculty_name: 'Dr. R. Ramanujan',
    duty_role: 'chief_superintendent',
    reporting_time: '08:15',
    assignment_status: 'assigned',
  },
];

let mockExamAttendance = [];
let mockExamMaterials = [];
let mockIncidents = [
  {
    id: 'inc-01',
    examination_id: 1,
    examination_subject_id: 101,
    student_id: 'stu-105',
    hall_id: 'hall-101',
    incident_type: 'unauthorized_materials',
    description: 'Calculus formula sheet discovered concealed in geometry box during initial inspection.',
    reported_by: 'fac-001',
    review_status: 'pending_review',
    reviewed_by: null,
    resolution: null,
    created_at: '2026-12-10T09:15:00.000Z',
  },
];
let mockScheduleVersions = [];

// Realistic student list
const mockStudents = [
  { id: 'stu-101', roll_number: '260101', name: 'Aarav Sharma', stream: 'MPC', academic_year: '1st Year', section: 'A', parent_id: 'par-901' },
  { id: 'stu-102', roll_number: '260102', name: 'Bhavna Reddy', stream: 'MPC', academic_year: '1st Year', section: 'A', parent_id: 'par-902' },
  { id: 'stu-103', roll_number: '260103', name: 'Chaitanya Varma', stream: 'MPC', academic_year: '1st Year', section: 'A', parent_id: 'par-903' },
  { id: 'stu-104', roll_number: '260104', name: 'Divya Nair', stream: 'MPC', academic_year: '1st Year', section: 'A', parent_id: 'par-904' },
  { id: 'stu-105', roll_number: '260105', name: 'Eshwar Rao', stream: 'MPC', academic_year: '1st Year', section: 'A', parent_id: 'par-905' },
  { id: 'stu-106', roll_number: '260106', name: 'Farhan Ali', stream: 'MPC', academic_year: '1st Year', section: 'A', parent_id: 'par-906' },
  { id: 'stu-107', roll_number: '260107', name: 'Gowri Priya', stream: 'MPC', academic_year: '1st Year', section: 'A', parent_id: 'par-907' },
  { id: 'stu-108', roll_number: '260108', name: 'Harish Kumar', stream: 'MPC', academic_year: '1st Year', section: 'A', parent_id: 'par-908' },
  { id: 'stu-201', roll_number: '250101', name: 'Kavya Sree', stream: 'BiPC', academic_year: '2nd Year', section: 'A', parent_id: 'par-909' },
  { id: 'stu-202', roll_number: '250102', name: 'Lokesh Teja', stream: 'BiPC', academic_year: '2nd Year', section: 'A', parent_id: 'par-910' },
];

// Helper: Check time overlap
function doTimesOverlap(startA, endA, startB, endB) {
  return startA < endB && endA > startB;
}

// =====================================================================
// EXAMINATION PLANNING & LIFECYCLE
// =====================================================================

export async function getExaminations(params = {}) {
  let list = [...mockExaminations];
  if (params.status) list = list.filter((e) => e.status === params.status);
  return list;
}

export async function getExaminationById(id) {
  const exam = mockExaminations.find((e) => e.id === Number(id));
  if (!exam) throw new ApiError(404, `Examination '${id}' not found`);

  const subjects = mockExamSubjects.filter((s) => s.examination_id === Number(id));
  const registrations = mockRegistrations.filter((r) => r.examination_id === Number(id));

  return {
    ...exam,
    subjects,
    statistics: {
      totalSubjects: subjects.length,
      totalRegistered: registrations.length,
      eligibleCount: registrations.filter((r) => r.eligibility_status === 'eligible').length,
      pendingReviewCount: registrations.filter((r) => r.eligibility_status === 'pending_review').length,
    },
  };
}

export async function createExamination(data, userId = 'admin-001') {
  const {
    name,
    examination_type = 'midterm',
    academic_year_id = 1,
    branches = ['MPC', 'BiPC'],
    years = ['1st Year'],
    start_date,
    end_date,
    registration_start,
    registration_end,
    instructions = '',
  } = data;

  if (!name || !start_date || !end_date) {
    throw new ApiError(400, 'Examination name, start date, and end date are mandatory');
  }

  if (new Date(end_date) < new Date(start_date)) {
    throw new ApiError(400, 'End date cannot be prior to start date');
  }

  const newExam = {
    id: mockExaminations.length + 1,
    name,
    title: name,
    examination_type,
    academic_year_id,
    academic_year_name: '2026–2027',
    branches,
    years,
    start_date,
    end_date,
    registration_start: registration_start || start_date,
    registration_end: registration_end || end_date,
    status: 'draft',
    instructions,
    created_by: userId,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  mockExaminations.push(newExam);
  return newExam;
}

export async function publishExamination(id, userId = 'principal-001') {
  const exam = mockExaminations.find((e) => e.id === Number(id));
  if (!exam) throw new ApiError(404, 'Examination not found');

  exam.status = 'published';
  exam.updated_at = new Date().toISOString();
  return exam;
}

export async function rescheduleExamination(id, newScheduleData, reason, userId = 'principal-001') {
  const exam = mockExaminations.find((e) => e.id === Number(id));
  if (!exam) throw new ApiError(404, 'Examination not found');
  if (!reason) throw new ApiError(400, 'Rescheduling reason is mandatory for audit records');

  const previousSchedule = { start_date: exam.start_date, end_date: exam.end_date };
  exam.start_date = newScheduleData.start_date || exam.start_date;
  exam.end_date = newScheduleData.end_date || exam.end_date;
  exam.updated_at = new Date().toISOString();

  const version = {
    id: `ver-${Date.now()}`,
    examination_id: exam.id,
    version_number: mockScheduleVersions.filter((v) => v.examination_id === exam.id).length + 1,
    previous_schedule: previousSchedule,
    updated_schedule: { start_date: exam.start_date, end_date: exam.end_date },
    reason,
    changed_by: userId,
    changed_at: new Date().toISOString(),
  };

  mockScheduleVersions.push(version);
  return { exam, version };
}

// =====================================================================
// SUBJECT TIMETABLE SCHEDULING & CONFLICT DETECTION ENGINE
// =====================================================================

export async function addExaminationSubject(examId, subjectData) {
  const exam = mockExaminations.find((e) => e.id === Number(examId));
  if (!exam) throw new ApiError(404, 'Examination not found');

  const {
    subject_id,
    subject_name,
    stream = 'MPC',
    academic_year = '1st Year',
    section = 'A',
    exam_date,
    start_time,
    end_time,
    duration_minutes = 180,
    maximum_marks = 100,
    passing_marks = 35,
    examination_mode = 'theory',
  } = subjectData;

  if (!exam_date || !start_time || !end_time) {
    throw new ApiError(400, 'Exam date, start time, and end time are required');
  }

  // Check 1: Date must be within examination period
  if (exam_date < exam.start_date || exam_date > exam.end_date) {
    throw new ApiError(400, `Exam date (${exam_date}) must fall within examination period (${exam.start_date} to ${exam.end_date})`);
  }

  // Check 2: Conflict detection for same class/cohort at overlapping times
  const cohortConflict = mockExamSubjects.find(
    (s) => s.examination_id === Number(examId) &&
           s.stream.toLowerCase() === stream.toLowerCase() &&
           s.academic_year.toLowerCase() === academic_year.toLowerCase() &&
           s.section.toLowerCase() === section.toLowerCase() &&
           s.exam_date === exam_date &&
           doTimesOverlap(s.start_time, s.end_time, start_time, end_time)
  );

  if (cohortConflict) {
    throw new ApiError(409, `Schedule conflict: ${stream} ${academic_year} Section ${section} already has '${cohortConflict.subject_name}' scheduled on ${exam_date} from ${cohortConflict.start_time} to ${cohortConflict.end_time}`);
  }

  const newSubject = {
    id: mockExamSubjects.length + 101,
    examination_id: Number(examId),
    subject_id: subject_id || 1,
    subject_name: subject_name || 'Subject',
    branch_id: 1,
    stream,
    year_id: 1,
    academic_year,
    section,
    exam_date,
    start_time,
    end_time,
    duration_minutes: Number(duration_minutes),
    maximum_marks: Number(maximum_marks),
    passing_marks: Number(passing_marks),
    examination_mode,
    status: 'scheduled',
  };

  mockExamSubjects.push(newSubject);
  return newSubject;
}

export async function validateExaminationSchedule(examId) {
  const subjects = mockExamSubjects.filter((s) => s.examination_id === Number(examId));
  const conflicts = [];

  for (let i = 0; i < subjects.length; i++) {
    for (let j = i + 1; j < subjects.length; j++) {
      const a = subjects[i];
      const b = subjects[j];

      if (a.stream === b.stream &&
          a.academic_year === b.academic_year &&
          a.section === b.section &&
          a.exam_date === b.exam_date &&
          doTimesOverlap(a.start_time, a.end_time, b.start_time, b.end_time)) {
        conflicts.push({
          type: 'CLASS_COHORT_OVERLAP',
          message: `Double-booked class: ${a.stream} ${a.academic_year} on ${a.exam_date} (${a.subject_name} vs ${b.subject_name})`,
          subjectA: a.id,
          subjectB: b.id,
        });
      }
    }
  }

  return {
    examinationId: Number(examId),
    totalSubjects: subjects.length,
    hasConflicts: conflicts.length > 0,
    conflicts,
  };
}

// =====================================================================
// REGISTRATION & ATTENDANCE-BASED ELIGIBILITY VERIFICATION
// =====================================================================

export async function registerStudentsForExamination(examId, studentList = []) {
  const exam = mockExaminations.find((e) => e.id === Number(examId));
  if (!exam) throw new ApiError(404, 'Examination not found');

  const targets = studentList.length > 0 ? studentList : mockStudents;
  const createdRegistrations = [];

  for (const stu of targets) {
    const existing = mockRegistrations.find(
      (r) => r.examination_id === Number(examId) && r.student_id === stu.id
    );

    if (!existing) {
      // In a real system, inspect student attendance percentage from attendance module
      // If student is stu-105, simulate attendance shortage requiring review
      const isShortage = stu.id === 'stu-105';
      const eligibility_status = isShortage ? 'pending_review' : 'eligible';
      const remarks = isShortage ? 'Attendance shortage flagged (62.5%): Pending Dean approval' : 'Attendance verified (Above threshold)';

      const reg = {
        id: `reg-${Date.now()}-${stu.id}`,
        examination_id: Number(examId),
        student_id: stu.id,
        registration_status: 'approved',
        eligibility_status,
        registration_date: new Date().toISOString().split('T')[0],
        remarks,
      };

      mockRegistrations.push(reg);
      createdRegistrations.push(reg);
    }
  }

  return {
    examinationId: Number(examId),
    registeredCount: createdRegistrations.length,
    registrations: createdRegistrations,
  };
}

export async function reviewStudentEligibility(examId, studentId, status, reason = '', reviewerId = 'admin-001') {
  const reg = mockRegistrations.find(
    (r) => r.examination_id === Number(examId) && r.student_id === studentId
  );
  if (!reg) throw new ApiError(404, 'Registration not found for student');

  reg.eligibility_status = status;
  reg.remarks = `Administrative decision (${reviewerId}): ${reason}`;
  reg.reviewed_by = reviewerId;
  reg.reviewed_at = new Date().toISOString();

  return reg;
}

// =====================================================================
// EXAMINATION HALLS & AUTOMATIC SEATING ENGINE
// =====================================================================

export async function getExaminationHalls() {
  return mockHalls;
}

export async function createExaminationHall(data) {
  const { hall_name, building, room_number, capacity = 40, facilities = '' } = data;
  if (!hall_name || !building || !room_number) {
    throw new ApiError(400, 'Hall name, building, and room number are mandatory');
  }

  const newHall = {
    id: `hall-${Date.now()}`,
    hall_name,
    building,
    floor: 1,
    room_number,
    capacity: Number(capacity),
    facilities,
    availability_status: 'available',
  };

  mockHalls.push(newHall);
  return newHall;
}

/**
 * Automated Seating Generator:
 * Allocates eligible registered students into designated halls without exceeding capacity,
 * avoiding duplicate seating and generating physical row/seat matrix.
 */
export async function allocateHallsAndGenerateSeating(subjectExamId, hallIds = [], method = 'sequential') {
  const subjectExam = mockExamSubjects.find((s) => s.id === Number(subjectExamId));
  if (!subjectExam) throw new ApiError(404, 'Examination subject not found');

  // 1. Identify eligible registered students
  const eligibleRegistrations = mockRegistrations.filter(
    (r) => r.examination_id === subjectExam.examination_id &&
           (r.eligibility_status === 'eligible' || r.eligibility_status === 'exempted')
  );

  const eligibleStudents = eligibleRegistrations.map((r) =>
    mockStudents.find((s) => s.id === r.student_id)
  ).filter(Boolean);

  // 2. Retrieve selected halls and calculate capacity
  const targetHalls = mockHalls.filter((h) => hallIds.includes(h.id));
  const selectedHalls = targetHalls.length > 0 ? targetHalls : [mockHalls[0]];
  const totalCapacity = selectedHalls.reduce((sum, h) => sum + h.capacity, 0);

  if (totalCapacity < eligibleStudents.length) {
    throw new ApiError(400, `Insufficient hall capacity: Selected halls accommodate ${totalCapacity} students, but ${eligibleStudents.length} are registered.`);
  }

  // 3. Wipe any existing seating for this subject allocation to avoid duplicates
  const existingAllocations = mockHallAllocations.filter(
    (a) => a.examination_subject_id === Number(subjectExamId)
  );
  const existingAllocIds = new Set(existingAllocations.map((a) => a.id));
  mockSeating = mockSeating.filter((s) => !existingAllocIds.has(s.hall_allocation_id));
  mockHallAllocations = mockHallAllocations.filter((a) => a.examination_subject_id !== Number(subjectExamId));

  // 4. Distribute students across halls
  let studentIdx = 0;
  const createdAllocations = [];
  const createdSeats = [];

  for (const hall of selectedHalls) {
    const allocId = `alloc-${Date.now()}-${hall.id}`;
    const hallAllocation = {
      id: allocId,
      examination_subject_id: Number(subjectExamId),
      examination_hall_id: hall.id,
      allocated_capacity: hall.capacity,
      allocation_status: 'allocated',
    };
    mockHallAllocations.push(hallAllocation);
    createdAllocations.push(hallAllocation);

    // Fill seats up to hall capacity
    let hallSeatCount = 0;
    const seatsPerRow = 5;

    while (studentIdx < eligibleStudents.length && hallSeatCount < hall.capacity) {
      const student = eligibleStudents[studentIdx];
      const row = Math.floor(hallSeatCount / seatsPerRow) + 1;
      const col = (hallSeatCount % seatsPerRow) + 1;

      const seat = {
        id: `seat-${Date.now()}-${student.id}`,
        hall_allocation_id: allocId,
        student_id: student.id,
        roll_number: student.roll_number,
        student_name: student.name,
        hall_name: hall.hall_name,
        room_number: hall.room_number,
        row_number: row,
        seat_number: col,
        allocation_method: method,
      };

      mockSeating.push(seat);
      createdSeats.push(seat);
      studentIdx++;
      hallSeatCount++;
    }
  }

  return {
    subjectExamId: Number(subjectExamId),
    allocatedStudents: createdSeats.length,
    hallsUsed: createdAllocations.length,
    seatingPlan: createdSeats,
  };
}

export async function getSubjectSeatingPlan(subjectExamId) {
  const allocations = mockHallAllocations.filter((a) => a.examination_subject_id === Number(subjectExamId));
  const allocIds = new Set(allocations.map((a) => a.id));
  const seats = mockSeating.filter((s) => allocIds.has(s.hall_allocation_id));

  return seats.map((seat) => {
    const student = mockStudents.find((s) => s.id === seat.student_id);
    const alloc = mockHallAllocations.find((a) => a.id === seat.hall_allocation_id);
    const hall = alloc ? mockHalls.find((h) => h.id === alloc.examination_hall_id) : null;
    return {
      ...seat,
      student_name: student ? student.name : 'Student',
      roll_number: student ? student.roll_number : 'N/A',
      stream: student ? student.stream : 'N/A',
      hall_name: hall ? hall.hall_name : 'Examination Hall',
      room_number: hall ? hall.room_number : '101',
    };
  });
}

// =====================================================================
// OFFICIAL HALL TICKETS & SECURE VERIFICATION
// =====================================================================

export async function generateHallTickets(examId) {
  const exam = mockExaminations.find((e) => e.id === Number(examId));
  if (!exam) throw new ApiError(404, 'Examination not found');

  const eligibleRegs = mockRegistrations.filter(
    (r) => r.examination_id === Number(examId) &&
           (r.eligibility_status === 'eligible' || r.eligibility_status === 'exempted')
  );

  const issuedTickets = [];

  for (const reg of eligibleRegs) {
    const existingIdx = mockHallTickets.findIndex(
      (ht) => ht.examination_id === Number(examId) && ht.student_id === reg.student_id
    );

    // Cryptographic hash token for QR code verification without exposing PII
    const rawPayload = `${examId}:${reg.student_id}:${Date.now()}`;
    const tokenHash = crypto.createHash('sha256').update(rawPayload).digest('hex').substring(0, 32);

    const ticket = {
      id: existingIdx >= 0 ? mockHallTickets[existingIdx].id : `ht-${Date.now()}-${reg.student_id}`,
      examination_id: Number(examId),
      student_id: reg.student_id,
      verification_token_hash: tokenHash,
      status: 'issued',
      generated_at: new Date().toISOString(),
      version_number: existingIdx >= 0 ? mockHallTickets[existingIdx].version_number + 1 : 1,
    };

    if (existingIdx >= 0) {
      mockHallTickets[existingIdx] = ticket;
    } else {
      mockHallTickets.push(ticket);
    }
    issuedTickets.push(ticket);
  }

  return {
    examinationId: Number(examId),
    generatedCount: issuedTickets.length,
    tickets: issuedTickets,
  };
}

export async function getStudentHallTicket(examId, studentId) {
  const exam = mockExaminations.find((e) => e.id === Number(examId));
  if (!exam) throw new ApiError(404, 'Examination not found');

  const student = mockStudents.find((s) => s.id === studentId);
  if (!student) throw new ApiError(404, 'Student not found');

  const ticket = mockHallTickets.find(
    (ht) => ht.examination_id === Number(examId) && ht.student_id === studentId
  );

  if (!ticket || ticket.status !== 'issued') {
    throw new ApiError(404, 'Official hall ticket not yet issued or currently withheld for review');
  }

  // Get scheduled subjects for student's branch and year
  const subjects = mockExamSubjects.filter(
    (s) => s.examination_id === Number(examId) &&
           s.stream.toLowerCase() === student.stream.toLowerCase()
  );

  // Map seating details
  const scheduledTimetable = subjects.map((sub) => {
    const seat = mockSeating.find((st) => st.student_id === studentId);
    return {
      subject_name: sub.subject_name,
      exam_date: sub.exam_date,
      timings: `${sub.start_time} - ${sub.end_time}`,
      duration: `${sub.duration_minutes} Minutes`,
      hall_name: seat ? seat.hall_name || 'Ramanujan Main Hall' : 'Ramanujan Main Hall (Room 101)',
      seat_number: seat ? `Row ${seat.row_number}, Seat ${seat.seat_number}` : 'Row 1, Seat 1',
    };
  });

  return {
    ticket_id: ticket.id,
    verification_token: ticket.verification_token_hash,
    institution: {
      name: 'Sri Gayatri Junior College of Higher Learning',
      affiliation: 'Board of Intermediate Education, Andhra Pradesh',
    },
    examination: {
      name: exam.name,
      term: 'Academic Year 2026–2027',
      instructions: exam.instructions,
    },
    student: {
      name: student.name,
      roll_number: student.roll_number,
      stream: student.stream,
      academic_year: student.academic_year,
      section: student.section,
    },
    schedule: scheduledTimetable,
    signatures: {
      controller_of_examinations: 'Prof. K. Venkatesh',
      principal: 'Dr. S. Radhakrishnan',
    },
  };
}

export async function verifyHallTicketToken(tokenHash) {
  const ticket = mockHallTickets.find((ht) => ht.verification_token_hash === tokenHash);
  if (!ticket) {
    return { verified: false, message: 'Invalid or expired hall ticket verification token' };
  }

  const exam = mockExaminations.find((e) => e.id === ticket.examination_id);
  const student = mockStudents.find((s) => s.id === ticket.student_id);

  return {
    verified: true,
    status: ticket.status,
    examination_name: exam ? exam.name : 'College Examination',
    student_roll: student ? student.roll_number : 'Verified Candidate',
    student_name: student ? student.name : 'Candidate',
    stream: student ? student.stream : 'Collegiate Stream',
    issued_date: ticket.generated_at,
  };
}

// =====================================================================
// INVIGILATOR ASSIGNMENT & DOUBLE-BOOKING DETECTION
// =====================================================================

export async function assignInvigilator(data, assignedBy = 'admin-001') {
  const {
    examination_subject_id,
    hall_allocation_id = 'alloc-101',
    faculty_id,
    duty_role = 'hall_invigilator',
    reporting_time = '08:15',
  } = data;

  const targetSubject = mockExamSubjects.find((s) => s.id === Number(examination_subject_id));
  if (!targetSubject) throw new ApiError(404, 'Examination subject slot not found');

  // Check double booking: Is faculty already assigned during overlapping exam date/time?
  const conflict = mockInvigilators.find((inv) => {
    if (inv.faculty_id !== faculty_id) return false;
    const existingSubject = mockExamSubjects.find((s) => s.id === inv.examination_subject_id);
    if (!existingSubject) return false;
    return (
      existingSubject.exam_date === targetSubject.exam_date &&
      doTimesOverlap(existingSubject.start_time, existingSubject.end_time, targetSubject.start_time, targetSubject.end_time)
    );
  });

  if (conflict) {
    throw new ApiError(409, `Invigilator double-booking conflict: Faculty is already assigned to duty on ${targetSubject.exam_date} during overlapping time.`);
  }

  const assignment = {
    id: `inv-${Date.now()}`,
    examination_subject_id: Number(examination_subject_id),
    hall_allocation_id,
    faculty_id,
    faculty_name: 'Assigned Faculty',
    duty_role,
    reporting_time,
    assignment_status: 'assigned',
    assigned_by: assignedBy,
  };

  mockInvigilators.push(assignment);
  return assignment;
}

export async function getFacultyExamDuties(facultyId = 'fac-001') {
  const duties = mockInvigilators.filter((inv) => inv.faculty_id === facultyId);
  return duties.map((duty) => {
    const subject = mockExamSubjects.find((s) => s.id === duty.examination_subject_id) || {};
    const alloc = mockHallAllocations.find((a) => a.id === duty.hall_allocation_id) || {};
    const hall = mockHalls.find((h) => h.id === alloc.examination_hall_id) || {};
    return {
      ...duty,
      subject_name: subject.subject_name || 'Examination Subject',
      exam_date: subject.exam_date || '2026-12-10',
      timings: `${subject.start_time} - ${subject.end_time}`,
      hall_name: hall.hall_name || 'Main Hall',
      room_number: hall.room_number || '101',
    };
  });
}

// =====================================================================
// EXAMINATION-DAY ATTENDANCE & MALPRACTICE INCIDENTS
// =====================================================================

export async function submitExamAttendance(subjectExamId, hallAllocId, attendanceRecords = [], userId = 'fac-001') {
  const sessionId = `exam-att-${subjectExamId}-${hallAllocId}`;

  for (const rec of attendanceRecords) {
    mockExamAttendance.push({
      id: `eatt-${Date.now()}-${rec.student_id}`,
      attendance_session_id: sessionId,
      student_id: rec.student_id,
      attendance_status: rec.attendance_status || 'present',
      arrival_time: rec.arrival_time || '08:50',
      answer_sheet_status: rec.answer_sheet_status || 'collected',
      remarks: rec.remarks || '',
      marked_by: userId,
      created_at: new Date().toISOString(),
    });
  }

  return {
    subjectExamId: Number(subjectExamId),
    attendanceMarked: attendanceRecords.length,
    status: 'locked',
  };
}

export async function reportExamIncident(data, reportedBy = 'fac-001') {
  const {
    examination_id = 1,
    examination_subject_id = 101,
    student_id,
    hall_id = 'hall-101',
    incident_type = 'suspected_malpractice',
    description,
    evidence_path = null,
  } = data;

  if (!description) throw new ApiError(400, 'Incident description is mandatory');

  const incident = {
    id: `inc-${Date.now()}`,
    examination_id: Number(examination_id),
    examination_subject_id: Number(examination_subject_id),
    student_id: student_id || 'stu-105',
    hall_id,
    incident_type,
    description,
    evidence_path,
    reported_by: reportedBy,
    review_status: 'pending_review',
    reviewed_by: null,
    resolution: null,
    created_at: new Date().toISOString(),
  };

  mockIncidents.push(incident);
  return incident;
}

export async function reviewExamIncident(incidentId, status, resolution = '', reviewerId = 'principal-001') {
  const incident = mockIncidents.find((i) => i.id === incidentId);
  if (!incident) throw new ApiError(404, 'Incident record not found');

  incident.review_status = status;
  incident.resolution = resolution;
  incident.reviewed_by = reviewerId;
  incident.resolved_at = new Date().toISOString();

  return incident;
}

export async function getExamIncidents(params = {}) {
  return mockIncidents.map((inc) => {
    const student = mockStudents.find((s) => s.id === inc.student_id);
    return {
      ...inc,
      student_name: student ? student.name : 'Unknown Student',
      roll_number: student ? student.roll_number : 'N/A',
    };
  });
}

// =====================================================================
// EXAMINATION OPERATIONAL REPORTS & DASHBOARD METRICS
// =====================================================================

export async function getExamDashboardStats() {
  return {
    totalExaminations: mockExaminations.length,
    activeExaminations: mockExaminations.filter((e) => e.status === 'published').length,
    totalScheduledSlots: mockExamSubjects.length,
    registeredStudents: mockRegistrations.length,
    hallTicketsIssued: mockHallTickets.length,
    totalHalls: mockHalls.length,
    invigilatorDutiesAssigned: mockInvigilators.length,
    openIncidents: mockIncidents.filter((i) => i.review_status === 'pending_review').length,
  };
}
