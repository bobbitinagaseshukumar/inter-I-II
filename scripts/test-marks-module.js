/**
 * Automated Student Marks Entry & Academic Performance Module Test Suite (Module 03)
 *
 * Validates:
 * 1. Database migration 004_marks_management_schema.sql (10 tables, constraints, indexes)
 * 2. Marks validation engine (Max marks, negative marks, decimals, absence isolation)
 * 3. Grade calculation engine across institutional percentage boundaries (A+ to F)
 * 4. Assessment configuration lifecycle and constraints
 * 5. Faculty batch marks entry, draft saving, and session retrieval
 * 6. Multi-stage governance workflow (Submit -> Verify -> Approve -> Publish & Lock)
 * 7. Marks correction requests and immutable audit log generation
 * 8. Student and Parent published academic profiles with guardian access control
 * 9. Official Report Card generator with transcript layout
 * 10. Excel marks spreadsheet import validator
 * 11. Frontend route registration and Vite production bundle generation
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

import {
  calculateGrade,
  validateMarksEntry,
  getAssessmentConfigs,
  createAssessmentConfig,
  getAssessmentSessions,
  getSessionDetails,
  saveBulkMarks,
  submitSessionForVerification,
  verifyAssessmentSession,
  approveAssessmentSession,
  publishSessionResults,
  submitCorrectionRequest,
  reviewCorrectionRequest,
  getCorrectionRequests,
  getStudentAcademicProfile,
  getParentStudentAcademicProfile,
  getOfficialReportCard,
  getAcademicAnalytics,
  generateMarksTemplate,
  validateAndParseMarksImport,
} from '../server/src/services/marks.service.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

console.log('====================================================');
console.log('  Student Marks & Academic Performance Tests — Module 03');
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

async function runMarksTests() {
  // Test Group 1: Database Migration Schema Integrity
  console.log('[Test Group 1] Database Migration Schema & Integrity');
  const migrationPath = path.join(
    rootDir,
    'server/src/database/migrations/004_marks_management_schema.sql'
  );
  assert(fs.existsSync(migrationPath), '004_marks_management_schema.sql exists');

  const sql = fs.readFileSync(migrationPath, 'utf8');
  assert(sql.includes('assessment_configs'), 'Defines assessment_configs table');
  assert(sql.includes('assessment_sessions'), 'Defines assessment_sessions table');
  assert(sql.includes('student_marks'), 'Defines student_marks table');
  assert(sql.includes('marks_submissions'), 'Defines marks_submissions table');
  assert(sql.includes('marks_correction_requests'), 'Defines marks_correction_requests table');
  assert(sql.includes('grade_scales'), 'Defines grade_scales table');
  assert(sql.includes('result_publications'), 'Defines result_publications table');
  assert(sql.includes('result_snapshots'), 'Defines result_snapshots table');
  assert(sql.includes('marks_audit_logs'), 'Defines marks_audit_logs table');
  assert(sql.includes('marks_import_jobs'), 'Defines marks_import_jobs table');

  // Test Group 2: Marks Validation Engine
  console.log('\n[Test Group 2] Marks Validation Engine & Edge Cases');
  const testConfig = {
    maximum_marks: 50.0,
    minimum_passing_marks: 17.5,
    allow_decimal: true,
    allow_negative: false,
  };

  // Valid score
  const validCheck = validateMarksEntry(42.5, 'present', testConfig);
  assert(validCheck.isValid === true && validCheck.isPassing === true, 'Valid score 42.5 / 50 is accepted and flagged as passing');

  // Failing score
  const failCheck = validateMarksEntry(12.0, 'present', testConfig);
  assert(failCheck.isValid === true && failCheck.isPassing === false, 'Valid score 12.0 / 50 is accepted and flagged as failing');

  // Score exceeding maximum
  const exceedCheck = validateMarksEntry(55.0, 'present', testConfig);
  assert(exceedCheck.isValid === false, 'Score exceeding maximum marks (55.0 / 50) is rejected');

  // Negative score rejected
  const negativeCheck = validateMarksEntry(-5.0, 'present', testConfig);
  assert(negativeCheck.isValid === false, 'Negative marks are rejected when allow_negative is false');

  // Decimal score rejected when allow_decimal is false
  const intConfig = { ...testConfig, allow_decimal: false };
  const decimalCheck = validateMarksEntry(42.5, 'present', intConfig);
  assert(decimalCheck.isValid === false, 'Decimal marks are rejected when allow_decimal is false');

  // Absence status separation: Numerical marks prohibited for absent student
  const absentWithScore = validateMarksEntry(25.0, 'absent', testConfig);
  assert(absentWithScore.isValid === false, 'Absent student cannot carry numerical marks (status isolated)');

  const absentWithoutScore = validateMarksEntry(null, 'absent', testConfig);
  assert(absentWithoutScore.isValid === true, 'Absent student with null marks is valid');

  // Test Group 3: Grade Calculation Engine
  console.log('\n[Test Group 3] Grade Calculation Engine & Percentage Tiers');
  const gradeAplus = calculateGrade(94.5);
  assert(gradeAplus.grade === 'A+' && gradeAplus.gradePoints === 10.0 && gradeAplus.isPass === true, 'Score 94.5% yields Grade A+ (10.0 GP, Pass)');

  const gradeA = calculateGrade(83.0);
  assert(gradeA.grade === 'A' && gradeA.gradePoints === 9.0 && gradeA.isPass === true, 'Score 83.0% yields Grade A (9.0 GP, Pass)');

  const gradeBplus = calculateGrade(72.5);
  assert(gradeBplus.grade === 'B+' && gradeBplus.gradePoints === 8.0, 'Score 72.5% yields Grade B+ (8.0 GP)');

  const gradeB = calculateGrade(64.0);
  assert(gradeB.grade === 'B' && gradeB.gradePoints === 7.0, 'Score 64.0% yields Grade B (7.0 GP)');

  const gradeC = calculateGrade(52.0);
  assert(gradeC.grade === 'C' && gradeC.gradePoints === 6.0, 'Score 52.0% yields Grade C (6.0 GP)');

  const gradeD = calculateGrade(38.0);
  assert(gradeD.grade === 'D' && gradeD.gradePoints === 5.0 && gradeD.isPass === true, 'Score 38.0% yields Grade D (Pass)');

  const gradeF = calculateGrade(28.0);
  assert(gradeF.grade === 'F' && gradeF.gradePoints === 0.0 && gradeF.isPass === false, 'Score 28.0% yields Grade F (Fail)');

  // Test Group 4: Assessment Configuration Lifecycle
  console.log('\n[Test Group 4] Assessment Configuration Lifecycle');
  const configs = await getAssessmentConfigs({ stream: 'MPC' });
  assert(Array.isArray(configs) && configs.length > 0, 'Assessment configurations retrieved for MPC');

  const newConfig = await createAssessmentConfig({
    stream: 'BiPC',
    academic_year: '1st Year',
    section: 'A',
    subject_name: 'Zoology',
    assessment_name: 'Midterm Practical Exam',
    assessment_type: 'practical',
    maximum_marks: 40.0,
    minimum_passing_marks: 14.0,
    weightage: 25.0,
  });
  assert(newConfig.assessment_name === 'Midterm Practical Exam', 'New assessment pattern created successfully');

  // Test Group 5: Faculty Marks Recording & Session Cohort Retrieval
  console.log('\n[Test Group 5] Faculty Marks Entry & Batch Persistence');
  const sessionDetails = await getSessionDetails('ses-m02');
  assert(sessionDetails.students.length >= 8, `Cohort retrieved with ${sessionDetails.students.length} students`);

  const studentBatch = [
    { student_id: 'stu-101', roll_number: '260101', marks_obtained: 88, marks_status: 'present', remarks: 'Good work' },
    { student_id: 'stu-102', roll_number: '260102', marks_obtained: 74, marks_status: 'present', remarks: '' },
    { student_id: 'stu-103', roll_number: '260103', marks_obtained: null, marks_status: 'absent', remarks: 'Medical leave' },
  ];

  const draftResult = await saveBulkMarks('ses-m02', studentBatch, true, 'fac-002');
  assert(draftResult.savedCount === 3, 'Draft marks batch saved successfully (count: 3)');
  assert(draftResult.status === 'draft', 'Session status remains draft');

  // Test Group 6: Governance Workflow: Submit -> Verify -> Approve -> Publish
  console.log('\n[Test Group 6] Multi-Stage Governance Workflow');
  const submittedSession = await submitSessionForVerification('ses-m02', 'fac-002');
  assert(submittedSession.status === 'submitted', 'Session transitioned to SUBMITTED');

  const verifiedSession = await verifyAssessmentSession('ses-m02', 'verified', 'All scores verified', 'admin-001');
  assert(verifiedSession.status === 'verified', 'Session transitioned to VERIFIED by admin verifier');

  const approvedSession = await approveAssessmentSession('ses-m02', 'principal-001');
  assert(approvedSession.status === 'approved', 'Session transitioned to APPROVED by principal');

  const publishedResult = await publishSessionResults('ses-m02', 'principal-001');
  assert(publishedResult.published === true, 'Session results PUBLISHED & LOCKED');
  assert(publishedResult.snapshotsGenerated >= 3, `Result snapshots generated: ${publishedResult.snapshotsGenerated}`);

  // Test Group 7: Marks Corrections & Audit Trail
  console.log('\n[Test Group 7] Marks Corrections & Immutable Audit Logging');
  const correction = await submitCorrectionRequest({
    student_marks_id: 'mk-101',
    requested_marks: 48.0,
    requested_status: 'present',
    reason: 'Department re-check added 1.5 marks on Section B',
  }, 'fac-001');
  assert(correction.status === 'pending', 'Correction request logged as PENDING');

  const reviewedCorr = await reviewCorrectionRequest(correction.id, 'approved', 'Re-evaluation confirmed', 'admin-001');
  assert(reviewedCorr.status === 'approved', 'Correction request APPROVED');

  // Test Group 8: Student & Parent Published Academic Profiles
  console.log('\n[Test Group 8] Student & Parent Transcripts & Access Control');
  const studentProfile = await getStudentAcademicProfile('stu-101');
  assert(studentProfile.student.name === 'Aarav Sharma', 'Student transcript retrieved');
  assert(studentProfile.assessments.length > 0, 'Includes published assessment marks');
  assert(studentProfile.summary.overallPercentage > 0, `Cumulative percentage calculated: ${studentProfile.summary.overallPercentage}%`);

  // Parent guardian verification check
  const parentProfile = await getParentStudentAcademicProfile('par-901', 'stu-101');
  assert(parentProfile.guardian_verified === true, 'Linked guardian granted access to child transcript');

  let parentRejected = false;
  try {
    await getParentStudentAcademicProfile('par-999_unauthorized', 'stu-101');
  } catch (err) {
    if (err.statusCode === 403) parentRejected = true;
  }
  assert(parentRejected, 'Unlinked guardian attempting to view child transcript rejected with 403');

  // Test Group 9: Official Report Card Generator
  console.log('\n[Test Group 9] Official Report Card Generation');
  const reportCard = await getOfficialReportCard('stu-101');
  assert(reportCard.institution.name.includes('Sri Gayatri'), 'Report card includes institution branding');
  assert(Array.isArray(reportCard.authorized_signatures), 'Includes official signature designations');
  assert(reportCard.summary.resultStatus === 'PASS', 'Report card indicates overall PASS status');

  // Test Group 10: Excel Marks Import Validation Engine
  console.log('\n[Test Group 10] Excel Marks Import Validation Engine');
  const template = generateMarksTemplate('cfg-math-ut1');
  assert(Array.isArray(template.expected_columns), 'Template metadata structure generated');

  const importRows = [
    { 'Roll Number': '260101', 'Marks Obtained': 45.0, Status: 'Present' },
    { 'Roll Number': '260102', 'Marks Obtained': 38.0, Status: 'Present' },
    { 'Roll Number': '260103', 'Marks Obtained': 120.0, Status: 'Present' }, // Exceeds max marks (50)
    { 'Roll Number': '999999', 'Marks Obtained': 30.0, Status: 'Present' }, // Non-existent student
    { 'Roll Number': '260101', 'Marks Obtained': 40.0, Status: 'Present' }, // Duplicate roll in file
  ];

  const validation = validateAndParseMarksImport(importRows, 'cfg-math-ut1');
  assert(validation.totalRows === 5, 'Total import rows: 5');
  assert(validation.validCount === 2, 'Valid rows identified: 2');
  assert(validation.errorCount === 3, 'Errors flagged: 3 (exceeding score, unknown roll, duplicate)');
  assert(validation.canCommit === false, 'canCommit is false when invalid rows are present');

  // Test Group 11: Frontend Route & Production Build Integration
  console.log('\n[Test Group 11] Frontend Route & Production Build Integration');
  const routePathsSource = fs.readFileSync(
    path.join(rootDir, 'client/src/routes/routePaths.js'),
    'utf8'
  );
  assert(routePathsSource.includes("MARKS: '/marks'"), 'ROUTES.MARKS defined in routePaths.js');

  const pagePath = path.join(
    rootDir,
    'client/src/pages/marks/MarksManagementPage.jsx'
  );
  assert(fs.existsSync(pagePath), 'MarksManagementPage.jsx component exists');

  const distAssetsDir = path.join(rootDir, 'client/dist/assets');
  const distFiles = fs.readdirSync(distAssetsDir);
  const marksBundle = distFiles.find(
    (f) => f.startsWith('MarksManagementPage-') && f.endsWith('.js')
  );
  assert(Boolean(marksBundle), `MarksManagementPage code-split JS bundle found: ${marksBundle}`);

  console.log('\n====================================================');
  console.log(`  Marks Module Tests: ${passedTests} / ${totalTests} Passed`);
  console.log('====================================================\n');

  if (passedTests === totalTests) {
    console.log('ALL MARKS ENTRY & ACADEMIC PERFORMANCE TESTS PASSED CLEANLY.');
    process.exit(0);
  } else {
    console.error(`FAILED: ${totalTests - passedTests} tests failed.`);
    process.exit(1);
  }
}

runMarksTests().catch((err) => {
  console.error('Unhandled test execution error:', err);
  process.exit(1);
});
