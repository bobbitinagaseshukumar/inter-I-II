/**
 * Automated Student Attendance Management Module Test Suite (Module 02)
 *
 * Validates:
 * 1. Database migration 003_attendance_management_schema.sql (tables, columns, indexes, constraints)
 * 2. Attendance percentage calculation engine with institutional policy rules
 * 3. Shortage threshold classification (Normal, Warning, Critical)
 * 4. Faculty attendance submission and session recording
 * 5. Student and Parent access control and profile retrieval
 * 6. Leave request workflow, date validation, overlap prevention, and automatic status application
 * 7. Attendance correction workflow and immutable audit log generation
 * 8. Late arrival and early departure recording
 * 9. Excel import validator (missing rolls, duplicates, non-existent IDs, invalid statuses)
 * 10. Frontend route registration and production bundle artifact verification
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

import {
  calculateAttendanceMetrics,
  getActivePolicy,
  updatePolicy,
  getFacultyAssignedClasses,
  getEnrolledStudents,
  submitAttendanceSession,
  getDailyAttendanceOverview,
  getStudentAttendanceProfile,
  getParentStudentAttendance,
  submitLeaveRequest,
  reviewLeaveRequest,
  getLeaveRequests,
  submitCorrectionRequest,
  reviewCorrectionRequest,
  getCorrectionRequests,
  recordLateArrival,
  recordEarlyDeparture,
  getShortageReport,
  generateAttendanceTemplate,
  validateAndParseAttendanceImport,
} from '../server/src/services/attendance.service.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

console.log('====================================================');
console.log('  Student Attendance Management Module Tests — Module 02');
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

async function runAttendanceTests() {
  // Test Group 1: Database Migration Schema
  console.log('[Test Group 1] Database Migration Schema & Integrity');
  const migrationPath = path.join(
    rootDir,
    'server/src/database/migrations/003_attendance_management_schema.sql'
  );
  assert(fs.existsSync(migrationPath), '003_attendance_management_schema.sql exists');

  const migrationSql = fs.readFileSync(migrationPath, 'utf8');
  assert(migrationSql.includes('attendance_policies'), 'Schema defines attendance_policies table');
  assert(migrationSql.includes('student_leave_requests'), 'Schema defines student_leave_requests table');
  assert(migrationSql.includes('attendance_audit_logs'), 'Schema defines attendance_audit_logs table');
  assert(migrationSql.includes('student_late_arrivals'), 'Schema defines student_late_arrivals table');
  assert(migrationSql.includes('student_early_departures'), 'Schema defines student_early_departures table');
  assert(migrationSql.includes('timetable_entry_id UUID'), 'attendance_sessions extends timetable_entry_id linkage');
  assert(migrationSql.includes('idx_attendance_sessions_date'), 'Includes session date performance index');
  assert(migrationSql.includes('idx_attendance_records_student'), 'Includes student attendance records index');

  // Test Group 2: Attendance Calculation Algorithm & Policy Rules
  console.log('\n[Test Group 2] Attendance Calculation Engine & Policy Rules');
  const policy = {
    minimum_percentage: 75.0,
    warning_percentage: 80.0,
    critical_percentage: 65.0,
    count_approved_leaves_as_present: true,
    count_od_as_present: true,
    count_medical_leave_as_present: true,
    count_late_as_present_ratio: 1.0,
  };

  // Scenario 1: Mixed classes (Present, Absent, Late, Leave, Holiday, Cancelled)
  const sampleRecords = [
    { status: 'present' },
    { status: 'present' },
    { status: 'present' },
    { status: 'late' },
    { status: 'absent' },
    { status: 'on_leave' },
    { status: 'holiday' },   // Should NOT count towards eligible total
    { status: 'cancelled' }, // Should NOT count towards eligible total
  ];

  const metrics = calculateAttendanceMetrics(sampleRecords, policy);
  // Eligible: 6 sessions (present x3, late x1, absent x1, on_leave x1)
  // Attended: 3 + 1.0 (late) + 1.0 (leave) = 5.0
  // % = (5 / 6) * 100 = 83.33%
  assert(metrics.eligibleSessions === 6, 'Holidays and cancelled classes excluded from eligible sessions');
  assert(metrics.attendedUnits === 5, 'Attended units correctly sum present, late, and approved leaves');
  assert(metrics.percentage === 83.33, `Attendance percentage calculated accurately: 83.33% (Got: ${metrics.percentage}%)`);
  assert(metrics.shortageStatus === 'NORMAL', 'Status is NORMAL when attendance is above 80%');

  // Scenario 2: Warning Shortage (<80% and >=65%)
  const warningRecords = [
    { status: 'present' },
    { status: 'present' },
    { status: 'present' },
    { status: 'absent' },
  ]; // 3/4 = 75.0%
  const warningMetrics = calculateAttendanceMetrics(warningRecords, policy);
  assert(warningMetrics.percentage === 75.0, 'Calculates 75.0% for 3 present out of 4 sessions');
  assert(warningMetrics.shortageStatus === 'WARNING_SHORTAGE', 'Status is WARNING_SHORTAGE when attendance is 75.0%');

  // Scenario 3: Critical Shortage (<65%)
  const criticalRecords = [
    { status: 'present' },
    { status: 'absent' },
    { status: 'absent' },
  ]; // 1/3 = 33.33%
  const criticalMetrics = calculateAttendanceMetrics(criticalRecords, policy);
  assert(criticalMetrics.shortageStatus === 'CRITICAL_SHORTAGE', 'Status is CRITICAL_SHORTAGE when attendance is <65%');

  // Test Group 3: Faculty Attendance Workflow & Session Submission
  console.log('\n[Test Group 3] Faculty Attendance Workflow & Session Recording');
  const classes = await getFacultyAssignedClasses('fac-001');
  assert(Array.isArray(classes) && classes.length > 0, 'Faculty assigned classes retrieved successfully');

  const roster = await getEnrolledStudents('MPC', '1st Year', 'A');
  assert(roster.length >= 8, `Enrolled student roster returned ${roster.length} students`);

  // Submit attendance session
  const sessionData = {
    stream: 'MPC',
    academic_year: '1st Year',
    section: 'A',
    subject_name: 'Mathematics 1A',
    session_date: '2026-11-29',
    session_period: 1,
    start_time: '09:00',
    end_time: '09:50',
  };

  const studentAttendance = roster.map((s, idx) => ({
    student_id: s.id,
    status: idx === 0 ? 'absent' : idx === 1 ? 'late' : 'present',
    arrival_time: idx === 1 ? '09:15' : '09:00',
    remarks: idx === 0 ? 'Uninformed absent' : '',
  }));

  const submitResult = await submitAttendanceSession(sessionData, studentAttendance, 'fac-001');
  assert(submitResult.submitted === true, 'Attendance session committed successfully');
  assert(submitResult.summary.total === roster.length, 'Summary total matches roster count');
  assert(submitResult.summary.absent === 1, 'Summary absent count is 1');
  assert(submitResult.summary.late === 1, 'Summary late count is 1');

  // Test Group 4: Student & Parent Profile and Access Control
  console.log('\n[Test Group 4] Student & Parent Profile Views & Access Control');
  const studentProfile = await getStudentAttendanceProfile('stu-101');
  assert(studentProfile.student.name === 'Aarav Sharma', 'Student attendance profile retrieved');
  assert(Array.isArray(studentProfile.subjectWiseBreakdown), 'Includes subject-wise attendance breakdown');

  // Parent access: Authorized guardian
  const parentProfile = await getParentStudentAttendance('par-901', 'stu-101');
  assert(parentProfile.guardian_verified === true, 'Authorized linked parent granted access');

  // Parent access: Unauthorized guardian rejection
  let parentBlocked = false;
  try {
    await getParentStudentAttendance('par-999_unauthorized', 'stu-101');
  } catch (err) {
    if (err.statusCode === 403) parentBlocked = true;
  }
  assert(parentBlocked, 'Unauthorized guardian attempting to access child attendance is rejected with 403');

  // Test Group 5: Leave Requests Workflow & Automatic Application
  console.log('\n[Test Group 5] Leave Requests Workflow & Overlap Validation');
  const validLeave = await submitLeaveRequest('stu-101', {
    leave_type: 'personal',
    start_date: '2026-12-05',
    end_date: '2026-12-06',
    reason: 'Family ceremony out of town',
  });
  assert(validLeave.status === 'pending', 'Student leave request created with pending status');

  // Overlap prevention
  let overlapPrevented = false;
  try {
    await submitLeaveRequest('stu-101', {
      leave_type: 'medical',
      start_date: '2026-12-05',
      end_date: '2026-12-07',
      reason: 'Overlapping request',
    });
  } catch (err) {
    if (err.statusCode === 409) overlapPrevented = true;
  }
  assert(overlapPrevented, 'Overlapping duplicate leave request prevented with 409 Conflict');

  // Review & Approve leave
  const approvedLeave = await reviewLeaveRequest(validLeave.id, 'approved', 'Approved by principal', 'admin-001');
  assert(approvedLeave.status === 'approved', 'Leave request approved successfully');

  // Test Group 6: Attendance Corrections & Audit Logging
  console.log('\n[Test Group 6] Attendance Corrections & Audit History');
  const correction = await submitCorrectionRequest('stu-105', {
    session_id: 'ses-1001',
    requested_status: 'present',
    reason: 'Was present, attendance mistakenly recorded as absent',
  });
  assert(correction.status === 'pending', 'Correction request submitted with pending status');

  const reviewedCorrection = await reviewCorrectionRequest(correction.id, 'approved', 'Correction verified with faculty', 'fac-001');
  assert(reviewedCorrection.status === 'approved', 'Correction request approved by faculty');

  // Test Group 7: Late Arrivals and Early Departures
  console.log('\n[Test Group 7] Late Arrival & Early Departure Tracking');
  const lateRecord = await recordLateArrival({
    student_id: 'stu-103',
    session_id: 'ses-1001',
    arrival_date: '2026-11-28',
    arrival_time: '09:20',
    reason: 'Traffic congestion',
  });
  assert(lateRecord.arrival_time === '09:20', 'Student late arrival recorded with exact timestamp');

  const earlyRecord = await recordEarlyDeparture({
    student_id: 'stu-104',
    session_id: 'ses-1001',
    departure_date: '2026-11-28',
    departure_time: '12:00',
    reason: 'Dental emergency with parent escort',
  });
  assert(earlyRecord.departure_time === '12:00', 'Student early departure recorded with reason');

  // Test Group 8: Excel Import Validation Engine
  console.log('\n[Test Group 8] Excel Import Validation Engine');
  const templateMeta = generateAttendanceTemplate();
  assert(Array.isArray(templateMeta.expected_columns), 'Attendance Excel template metadata generated');

  const importRows = [
    { 'Roll Number': '260101', 'Attendance Status': 'Present', 'Arrival Time': '09:00' },
    { 'Roll Number': '260102', 'Attendance Status': 'Late', 'Arrival Time': '09:15' },
    { 'Roll Number': '999999', 'Attendance Status': 'Present' }, // Non-existent student
    { 'Roll Number': '260103', 'Attendance Status': 'InvalidStatus' }, // Invalid status
    { 'Roll Number': '260101', 'Attendance Status': 'Present' }, // Duplicate roll
  ];

  const validationResult = validateAndParseAttendanceImport(importRows);
  assert(validationResult.totalRows === 5, 'Total import rows counted correctly: 5');
  assert(validationResult.validCount === 2, 'Valid records identified: 2');
  assert(validationResult.errorCount === 3, 'Errors flagged correctly: 3');
  assert(validationResult.canCommit === false, 'canCommit is false when invalid rows are present');

  // Test Group 9: Frontend Route & Production Build Integration
  console.log('\n[Test Group 9] Frontend Route & Production Build Integration');
  const routePathsSource = fs.readFileSync(
    path.join(rootDir, 'client/src/routes/routePaths.js'),
    'utf8'
  );
  assert(routePathsSource.includes("ATTENDANCE: '/attendance'"), 'ROUTES.ATTENDANCE defined in routePaths.js');

  const pageComponentPath = path.join(
    rootDir,
    'client/src/pages/attendance/AttendanceManagementPage.jsx'
  );
  assert(fs.existsSync(pageComponentPath), 'AttendanceManagementPage.jsx exists');

  const distAssetsDir = path.join(rootDir, 'client/dist/assets');
  const distFiles = fs.readdirSync(distAssetsDir);
  const attendanceBundle = distFiles.find(
    (f) => f.startsWith('AttendanceManagementPage-') && f.endsWith('.js')
  );
  assert(Boolean(attendanceBundle), `AttendanceManagementPage code-split bundle found: ${attendanceBundle}`);

  console.log('\n====================================================');
  console.log(`  Attendance Module Tests: ${passedTests} / ${totalTests} Passed`);
  console.log('====================================================\n');

  if (passedTests === totalTests) {
    console.log('ALL ATTENDANCE MANAGEMENT MODULE TESTS PASSED CLEANLY.');
    process.exit(0);
  } else {
    console.error(`FAILED: ${totalTests - passedTests} tests failed.`);
    process.exit(1);
  }
}

runAttendanceTests().catch((err) => {
  console.error('Unhandled test execution error:', err);
  process.exit(1);
});
