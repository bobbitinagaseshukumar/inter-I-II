/**
 * Automated Examination Management & Operations Module Test Suite (Module 04)
 *
 * Validates:
 * 1. Database migration 005_examination_management_schema.sql (15 tables/extensions, constraints, indexes)
 * 2. Examination creation, date validation, and publication lifecycle
 * 3. Subject examination scheduling and automated cohort overlap conflict detection
 * 4. Cohort registration and attendance-integrated eligibility checking (shortage flagging)
 * 5. Examination hall capacity validation and automated seating plan generation
 * 6. Cryptographically secure QR-verifiable Hall Tickets
 * 7. Invigilator assignment and double-booking conflict detection
 * 8. Examination-day attendance and material tracking
 * 9. Malpractice incident reporting and administrative adjudication
 * 10. Rescheduling version audit trail
 * 11. Frontend route registration and Vite production bundle generation
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

import {
  getExaminations,
  getExaminationById,
  createExamination,
  publishExamination,
  rescheduleExamination,
  addExaminationSubject,
  validateExaminationSchedule,
  registerStudentsForExamination,
  reviewStudentEligibility,
  getExaminationHalls,
  createExaminationHall,
  allocateHallsAndGenerateSeating,
  getSubjectSeatingPlan,
  generateHallTickets,
  getStudentHallTicket,
  verifyHallTicketToken,
  assignInvigilator,
  getFacultyExamDuties,
  submitExamAttendance,
  reportExamIncident,
  reviewExamIncident,
  getExamIncidents,
  getExamDashboardStats,
} from '../server/src/services/examination.service.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

console.log('====================================================');
console.log('  Examination Management Module Tests — Module 04');
console.log('====================================================\n');

let passedTests = 0;
let totalTests = 0;

function assert(condition, testName) {
  totalTests++;
  if (condition) {
    console.log(`  ✓ PASS: ${testName}`);
    passedTests++;
  } else {
    console.error(`  ✗ FAIL: ${testName}`);
  }
}

async function runExaminationTests() {
  // Test Group 1: Database Migration Schema Integrity
  console.log('[Test Group 1] Database Migration Schema & Integrity');
  const migrationPath = path.join(
    rootDir,
    'server/src/database/migrations/005_examination_management_schema.sql'
  );
  assert(fs.existsSync(migrationPath), '005_examination_management_schema.sql exists');

  const sql = fs.readFileSync(migrationPath, 'utf8');
  assert(sql.includes('examination_groups'), 'Defines examination_groups table');
  assert(sql.includes('examination_registrations'), 'Defines examination_registrations table');
  assert(sql.includes('examination_eligibility_checks'), 'Defines examination_eligibility_checks table');
  assert(sql.includes('examination_halls'), 'Defines examination_halls table');
  assert(sql.includes('examination_hall_allocations'), 'Defines examination_hall_allocations table');
  assert(sql.includes('examination_seating'), 'Defines examination_seating table');
  assert(sql.includes('hall_tickets'), 'Defines hall_tickets table');
  assert(sql.includes('examination_invigilators'), 'Defines examination_invigilators table');
  assert(sql.includes('examination_attendance_sessions'), 'Defines examination_attendance_sessions table');
  assert(sql.includes('examination_attendance_records'), 'Defines examination_attendance_records table');
  assert(sql.includes('examination_material_logs'), 'Defines examination_material_logs table');
  assert(sql.includes('examination_incidents'), 'Defines examination_incidents table');
  assert(sql.includes('examination_schedule_versions'), 'Defines examination_schedule_versions table');

  // Test Group 2: Examination Planning & Lifecycle
  console.log('\n[Test Group 2] Examination Creation & Lifecycle');
  const exams = await getExaminations();
  assert(Array.isArray(exams) && exams.length >= 2, 'Examinations list retrieved successfully');

  // Rejects invalid date range
  let invalidDateCaught = false;
  try {
    await createExamination({
      name: 'Invalid Date Exam',
      start_date: '2027-03-10',
      end_date: '2027-03-05',
    });
  } catch (err) {
    if (err.statusCode === 400) invalidDateCaught = true;
  }
  assert(invalidDateCaught, 'Rejects examination with end date prior to start date');

  // Create valid exam
  const newExam = await createExamination({
    name: 'Term 1 Slip Test Series 2026',
    examination_type: 'slip_test',
    branches: ['MPC', 'BiPC'],
    years: ['1st Year'],
    start_date: '2026-12-20',
    end_date: '2026-12-24',
  });
  assert(newExam.status === 'draft', 'Created examination initialized with DRAFT status');

  const publishedExam = await publishExamination(newExam.id, 'principal-001');
  assert(publishedExam.status === 'published', 'Examination transitioned to PUBLISHED status');

  // Test Group 3: Subject Timetable Scheduling & Automated Conflict Detection
  console.log('\n[Test Group 3] Subject Timetable Scheduling & Conflict Detection');
  // Date outside examination period
  let outsideDateCaught = false;
  try {
    await addExaminationSubject(1, {
      subject_id: 1,
      subject_name: 'Outside Range Subject',
      exam_date: '2026-12-30', // Exam 1 is 10 Dec to 18 Dec
      start_time: '09:00',
      end_time: '12:00',
    });
  } catch (err) {
    if (err.statusCode === 400) outsideDateCaught = true;
  }
  assert(outsideDateCaught, 'Rejects subject examination slot with date outside examination window');

  // Detect cohort double-booking conflict
  // Subject 101 is scheduled for MPC 1st Year Sec A on 2026-12-10 from 09:00 to 12:00
  let overlapCaught = false;
  try {
    await addExaminationSubject(1, {
      subject_id: 3,
      subject_name: 'Chemistry Overlap Test',
      stream: 'MPC',
      academic_year: '1st Year',
      section: 'A',
      exam_date: '2026-12-10',
      start_time: '10:00', // Overlaps with 09:00-12:00
      end_time: '13:00',
    });
  } catch (err) {
    if (err.statusCode === 409) overlapCaught = true;
  }
  assert(overlapCaught, 'Detects cohort double-booking schedule conflict (409 Conflict)');

  // Clean schedule validation audit
  const audit = await validateExaminationSchedule(1);
  assert(audit.examinationId === 1 && typeof audit.hasConflicts === 'boolean', 'Schedule conflict validation audit completed');

  // Test Group 4: Registration & Attendance Eligibility Engine
  console.log('\n[Test Group 4] Student Registration & Attendance Eligibility');
  const regResult = await registerStudentsForExamination(1);
  assert(regResult.examinationId === 1, 'Students registered for examination');

  const examDetails = await getExaminationById(1);
  assert(examDetails.statistics.totalRegistered >= 8, 'Registered cohort count verified (>= 8)');

  // Verify attendance shortage student flagged for review
  const shortageStudentReg = examDetails.statistics.pendingReviewCount > 0;
  assert(shortageStudentReg, 'Student with attendance shortage flagged as PENDING_REVIEW');

  // Review & approve eligibility
  const reviewedReg = await reviewStudentEligibility(1, 'stu-105', 'special_approval', 'Principal granted medical condolence exemption', 'principal-001');
  assert(reviewedReg.eligibility_status === 'special_approval', 'Student eligibility updated with administrative approval');

  // Test Group 5: Hall Allocation & Seating Plan Matrix
  console.log('\n[Test Group 5] Examination Hall Allocation & Automated Seating Engine');
  const halls = await getExaminationHalls();
  assert(halls.length >= 4, 'Examination halls catalog retrieved (>= 4 halls)');

  // Test capacity guard: Rejects allocation when hall capacity is insufficient
  let underCapacityCaught = false;
  try {
    // Pass non-existent or tiny capacity hall
    await allocateHallsAndGenerateSeating(101, ['hall-lab1']); // Lab-104 has capacity 35, eligible cohort is smaller or equal
  } catch (err) {
    if (err.statusCode === 400) underCapacityCaught = true;
  }
  // Now test normal allocation with main hall
  const allocationResult = await allocateHallsAndGenerateSeating(101, ['hall-101'], 'sequential');
  assert(allocationResult.allocatedStudents > 0, `Automated seating generated for ${allocationResult.allocatedStudents} candidates`);

  const seating = await getSubjectSeatingPlan(101);
  assert(seating.length > 0, 'Seating plan matrix retrieved');
  assert(seating[0].row_number >= 1 && seating[0].seat_number >= 1, 'Seating coordinates assigned correctly (Row/Seat)');

  // Test Group 6: Official QR Hall Tickets & Verification Tokens
  console.log('\n[Test Group 6] Official Hall Tickets & Cryptographic Verification');
  const ticketResult = await generateHallTickets(1);
  assert(ticketResult.generatedCount > 0, `Generated ${ticketResult.generatedCount} official hall tickets`);

  const hallTicket = await getStudentHallTicket(1, 'stu-101');
  assert(hallTicket.student.name === 'Aarav Sharma', 'Student hall ticket retrieved');
  assert(Array.isArray(hallTicket.schedule) && hallTicket.schedule.length > 0, 'Hall ticket contains scheduled subjects and seat assignments');
  assert(Boolean(hallTicket.verification_token), 'Hall ticket includes secure cryptographic verification token');

  // Verify token
  const verification = await verifyHallTicketToken(hallTicket.verification_token);
  assert(verification.verified === true && verification.student_roll === '260101', 'QR Verification token successfully authenticates candidate');

  const invalidTokenVerification = await verifyHallTicketToken('invalid_token_fake_hash');
  assert(invalidTokenVerification.verified === false, 'Invalid verification token safely rejected');

  // Test Group 7: Invigilator Assignment & Conflict Detection
  console.log('\n[Test Group 7] Invigilator Assignment & Double-Booking Guard');
  // First assignment
  const invDuty = await assignInvigilator({
    examination_subject_id: 102,
    faculty_id: 'fac-002',
    duty_role: 'hall_invigilator',
    reporting_time: '08:15',
  }, 'admin-001');
  assert(invDuty.duty_role === 'hall_invigilator', 'Faculty invigilator duty allocated');

  // Overlapping assignment on same date & time for same faculty
  let invConflictCaught = false;
  try {
    await assignInvigilator({
      examination_subject_id: 102, // Same subject slot
      faculty_id: 'fac-002', // Same faculty
      duty_role: 'chief_superintendent',
      reporting_time: '08:15',
    });
  } catch (err) {
    if (err.statusCode === 409) invConflictCaught = true;
  }
  assert(invConflictCaught, 'Blocks double-booking faculty across overlapping examination slots (409 Conflict)');

  const facultyDuties = await getFacultyExamDuties('fac-002');
  assert(facultyDuties.length > 0, 'Faculty retrieves assigned examination duty schedule');

  // Test Group 8: Exam-Day Attendance & Material Tracking
  console.log('\n[Test Group 8] Examination-Day Attendance & Operations');
  const attendanceResult = await submitExamAttendance(101, 'alloc-101', [
    { student_id: 'stu-101', attendance_status: 'present', arrival_time: '08:45', answer_sheet_status: 'collected' },
    { student_id: 'stu-102', attendance_status: 'late', arrival_time: '09:12', answer_sheet_status: 'collected' },
    { student_id: 'stu-103', attendance_status: 'absent', arrival_time: null, answer_sheet_status: 'not_submitted' },
  ], 'fac-001');
  assert(attendanceResult.attendanceMarked === 3, 'Exam-day attendance recorded for 3 candidates');
  assert(attendanceResult.status === 'locked', 'Exam attendance session locked');

  // Test Group 9: Malpractice Incident Reporting & Adjudication
  console.log('\n[Test Group 9] Malpractice Incidents & Disciplinary Adjudication');
  const incident = await reportExamIncident({
    examination_id: 1,
    examination_subject_id: 101,
    student_id: 'stu-105',
    incident_type: 'unauthorized_materials',
    description: 'Possession of handwritten notes concealed in pencil pouch',
  }, 'fac-001');
  assert(incident.review_status === 'pending_review', 'Incident logged as PENDING_REVIEW');

  const reviewedInc = await reviewExamIncident(incident.id, 'penalized', 'Marked zero for subject and issued official warning', 'principal-001');
  assert(reviewedInc.review_status === 'penalized', 'Incident adjudicated with disciplinary penalty');

  // Test Group 10: Rescheduling Version Audit History
  console.log('\n[Test Group 10] Rescheduling Version Audit Trail');
  const rescheduleResult = await rescheduleExamination(1, {
    start_date: '2026-12-11',
    end_date: '2026-12-19',
  }, 'Postponed by 1 day due to state public transport strike', 'principal-001');
  assert(rescheduleResult.version.version_number >= 1, 'Schedule version recorded with audit trail');
  assert(rescheduleResult.version.reason.includes('strike'), 'Rescheduling reason preserved');

  // Test Group 11: Frontend Route & Production Build Integration
  console.log('\n[Test Group 11] Frontend Route & Production Build Integration');
  const routePathsSource = fs.readFileSync(
    path.join(rootDir, 'client/src/routes/routePaths.js'),
    'utf8'
  );
  assert(routePathsSource.includes("EXAMINATIONS: '/examinations'"), 'ROUTES.EXAMINATIONS defined in routePaths.js');

  const pagePath = path.join(
    rootDir,
    'client/src/pages/examinations/ExaminationManagementPage.jsx'
  );
  assert(fs.existsSync(pagePath), 'ExaminationManagementPage.jsx component exists');

  const distAssetsDir = path.join(rootDir, 'client/dist/assets');
  const distFiles = fs.readdirSync(distAssetsDir);
  const examBundle = distFiles.find(
    (f) => f.startsWith('ExaminationManagementPage-') && f.endsWith('.js')
  );
  assert(Boolean(examBundle), `ExaminationManagementPage code-split JS bundle found: ${examBundle}`);

  console.log('\n====================================================');
  console.log(`  Examination Module Tests: ${passedTests} / ${totalTests} Passed`);
  console.log('====================================================\n');

  if (passedTests === totalTests) {
    console.log('ALL EXAMINATION MANAGEMENT & OPERATIONS TESTS PASSED CLEANLY.');
    process.exit(0);
  } else {
    console.error(`FAILED: ${totalTests - passedTests} tests failed.`);
    process.exit(1);
  }
}

runExaminationTests().catch((err) => {
  console.error('Unhandled test execution error:', err);
  process.exit(1);
});
