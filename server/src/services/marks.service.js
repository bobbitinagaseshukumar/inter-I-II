/**
 * Student Marks Entry & Academic Performance Management Service
 * Module 03: Core Examination & Marks Engine
 *
 * Implements:
 * 1. Flexible Assessment Configurations (Unit Tests, Midterms, Practicals, Final Theory)
 * 2. Assessment Sessions & Cohort Marks Recording
 * 3. Strict Marks Validation (Max marks, negatives, decimals, status isolation)
 * 4. Configurable Grade Scales & Result Calculation Algorithms
 * 5. Multi-Stage Workflow: Draft -> Submitted -> Verified -> Approved -> Published -> Locked
 * 6. Formal Correction Inquiries with Immutable Audit Trails
 * 7. Student & Parent Published Academic Transcripts
 * 8. Official Report Card Generator
 * 9. Academic Performance Analytics & Excel Import Validation
 */

import { query, isConfigured, withTransaction } from '../database/index.js';
import { ApiError } from '../utils/apiError.js';

// =====================================================================
// IN-MEMORY FALLBACK REPOSITORY (Standalone Development & Testing)
// =====================================================================

let mockGradeScales = [
  { id: 'grd-1', grade_name: 'A+', minimum_percentage: 90.0, maximum_percentage: 100.0, grade_points: 10.0, description: 'Outstanding', is_pass: true },
  { id: 'grd-2', grade_name: 'A',  minimum_percentage: 80.0, maximum_percentage: 89.99, grade_points: 9.0,  description: 'Excellent', is_pass: true },
  { id: 'grd-3', grade_name: 'B+', minimum_percentage: 70.0, maximum_percentage: 79.99, grade_points: 8.0,  description: 'Very Good', is_pass: true },
  { id: 'grd-4', grade_name: 'B',  minimum_percentage: 60.0, maximum_percentage: 69.99, grade_points: 7.0,  description: 'Good', is_pass: true },
  { id: 'grd-5', grade_name: 'C',  minimum_percentage: 50.0, maximum_percentage: 59.99, grade_points: 6.0,  description: 'Average', is_pass: true },
  { id: 'grd-6', grade_name: 'D',  minimum_percentage: 35.0, maximum_percentage: 49.99, grade_points: 5.0,  description: 'Pass', is_pass: true },
  { id: 'grd-7', grade_name: 'F',  minimum_percentage: 0.0,  maximum_percentage: 34.99, grade_points: 0.0,  description: 'Fail', is_pass: false },
];

let mockAssessmentConfigs = [
  {
    id: 'cfg-math-ut1',
    academic_year_id: 1,
    branch_id: 1, // MPC
    stream: 'MPC',
    year_id: 1,
    academic_year: '1st Year',
    section: 'A',
    subject_id: 1,
    subject_name: 'Mathematics 1A',
    assessment_name: 'Unit Test 1',
    assessment_type: 'unit_test',
    maximum_marks: 50.0,
    minimum_passing_marks: 17.5,
    weightage: 20.0,
    is_compulsory: true,
    contributes_to_final: true,
    allow_decimal: true,
    allow_negative: false,
    status: 'active',
    created_at: new Date().toISOString(),
  },
  {
    id: 'cfg-phy-theory',
    academic_year_id: 1,
    branch_id: 1,
    stream: 'MPC',
    year_id: 1,
    academic_year: '1st Year',
    section: 'A',
    subject_id: 2,
    subject_name: 'Physics',
    assessment_name: 'Midterm Theory Examination',
    assessment_type: 'midterm',
    maximum_marks: 100.0,
    minimum_passing_marks: 35.0,
    weightage: 40.0,
    is_compulsory: true,
    contributes_to_final: true,
    allow_decimal: false,
    allow_negative: false,
    status: 'active',
    created_at: new Date().toISOString(),
  },
  {
    id: 'cfg-bio-prac',
    academic_year_id: 1,
    branch_id: 2, // BiPC
    stream: 'BiPC',
    year_id: 2,
    academic_year: '2nd Year',
    section: 'A',
    subject_id: 4,
    subject_name: 'Biology Laboratory',
    assessment_name: 'Practical Dissection & Viva',
    assessment_type: 'practical',
    maximum_marks: 30.0,
    minimum_passing_marks: 12.0,
    weightage: 30.0,
    is_compulsory: true,
    contributes_to_final: true,
    allow_decimal: true,
    allow_negative: false,
    status: 'active',
    created_at: new Date().toISOString(),
  },
];

let mockAssessmentSessions = [
  {
    id: 'ses-m01',
    assessment_config_id: 'cfg-math-ut1',
    examination_id: 1,
    academic_year_id: 1,
    stream: 'MPC',
    academic_year: '1st Year',
    section: 'A',
    subject_name: 'Mathematics 1A',
    assessment_name: 'Unit Test 1',
    assessment_date: '2026-11-20',
    entry_deadline: '2026-11-27',
    status: 'published', // Published session for student & parent viewing
    created_by: 'fac-001',
    created_at: '2026-11-20T10:00:00.000Z',
    updated_at: '2026-11-25T15:00:00.000Z',
  },
  {
    id: 'ses-m02',
    assessment_config_id: 'cfg-phy-theory',
    examination_id: 1,
    academic_year_id: 1,
    stream: 'MPC',
    academic_year: '1st Year',
    section: 'A',
    subject_name: 'Physics',
    assessment_name: 'Midterm Theory Examination',
    assessment_date: '2026-11-25',
    entry_deadline: '2026-12-05',
    status: 'draft', // Active draft for faculty entry
    created_by: 'fac-002',
    created_at: '2026-11-25T10:00:00.000Z',
    updated_at: '2026-11-25T10:00:00.000Z',
  },
];

let mockStudentMarks = [
  { id: 'mk-101', assessment_session_id: 'ses-m01', student_id: 'stu-101', marks_obtained: 46.5, marks_status: 'present', remarks: 'Outstanding analytical skills', entered_by: 'fac-001', entered_at: '2026-11-22T10:00:00.000Z' },
  { id: 'mk-102', assessment_session_id: 'ses-m01', student_id: 'stu-102', marks_obtained: 41.0, marks_status: 'present', remarks: 'Good accuracy in calculus', entered_by: 'fac-001', entered_at: '2026-11-22T10:00:00.000Z' },
  { id: 'mk-103', assessment_session_id: 'ses-m01', student_id: 'stu-103', marks_obtained: 34.0, marks_status: 'present', remarks: 'Satisfactory, practice needed', entered_by: 'fac-001', entered_at: '2026-11-22T10:00:00.000Z' },
  { id: 'mk-104', assessment_session_id: 'ses-m01', student_id: 'stu-104', marks_obtained: 48.0, marks_status: 'present', remarks: 'Top performer', entered_by: 'fac-001', entered_at: '2026-11-22T10:00:00.000Z' },
  { id: 'mk-105', assessment_session_id: 'ses-m01', student_id: 'stu-105', marks_obtained: 14.0, marks_status: 'present', remarks: 'Needs remedial coaching in trigonometry', entered_by: 'fac-001', entered_at: '2026-11-22T10:00:00.000Z' },
  { id: 'mk-106', assessment_session_id: 'ses-m01', student_id: 'stu-106', marks_obtained: null, marks_status: 'medical_exemption', remarks: 'Approved medical leave', entered_by: 'fac-001', entered_at: '2026-11-22T10:00:00.000Z' },
  { id: 'mk-107', assessment_session_id: 'ses-m01', student_id: 'stu-107', marks_obtained: 39.5, marks_status: 'present', remarks: '', entered_by: 'fac-001', entered_at: '2026-11-22T10:00:00.000Z' },
  { id: 'mk-108', assessment_session_id: 'ses-m01', student_id: 'stu-108', marks_obtained: null, marks_status: 'official_exemption', remarks: 'Representing college at State Olympiad', entered_by: 'fac-001', entered_at: '2026-11-22T10:00:00.000Z' },

  // Draft session (ses-m02) partial entries
  { id: 'mk-201', assessment_session_id: 'ses-m02', student_id: 'stu-101', marks_obtained: 88.0, marks_status: 'present', remarks: '', entered_by: 'fac-002', entered_at: '2026-11-26T10:00:00.000Z' },
  { id: 'mk-202', assessment_session_id: 'ses-m02', student_id: 'stu-102', marks_obtained: 74.0, marks_status: 'present', remarks: '', entered_by: 'fac-002', entered_at: '2026-11-26T10:00:00.000Z' },
  { id: 'mk-203', assessment_session_id: 'ses-m02', student_id: 'stu-103', marks_obtained: null, marks_status: 'absent', remarks: 'Uninformed absence', entered_by: 'fac-002', entered_at: '2026-11-26T10:00:00.000Z' },
];

let mockCorrectionRequests = [
  {
    id: 'cor-m01',
    student_marks_id: 'mk-103',
    old_marks: 34.0,
    requested_marks: 38.0,
    old_status: 'present',
    requested_status: 'present',
    reason: 'Question 4 calculation was re-evaluated by department head',
    evidence_url: 'https://storage.college.edu/marks/reeval_103.pdf',
    status: 'pending',
    requested_by: 'fac-001',
    reviewed_by: null,
    reviewed_at: null,
    review_remarks: null,
    created_at: '2026-11-26T14:00:00.000Z',
  },
];

let mockMarksAuditLogs = [];
let mockResultSnapshots = [];

// Realistic student roster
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

// =====================================================================
// GRADE & RESULT CALCULATION ENGINE
// =====================================================================

/**
 * Calculates grade and performance parameters based on score percentage.
 *
 * @param {number} percentage - Computed score percentage
 * @param {Array} scales - Optional custom grade scales
 * @returns {Object} Grade breakdown (grade_name, grade_points, description, is_pass)
 */
export function calculateGrade(percentage, scales = mockGradeScales) {
  const pct = Math.max(0, Math.min(100, Number(percentage) || 0));

  for (const scale of scales) {
    if (pct >= scale.minimum_percentage && pct <= scale.maximum_percentage) {
      return {
        grade: scale.grade_name,
        gradePoints: scale.grade_points,
        description: scale.description,
        isPass: scale.is_pass,
      };
    }
  }

  // Fallback for edge cases
  if (pct >= 35.0) {
    return { grade: 'D', gradePoints: 5.0, description: 'Pass', isPass: true };
  }
  return { grade: 'F', gradePoints: 0.0, description: 'Fail', isPass: false };
}

/**
 * Validates individual marks input against assessment configuration constraints.
 *
 * @param {number|null} marksObtained - Entered score
 * @param {string} marksStatus - e.g. 'present', 'absent', 'medical_exemption'
 * @param {Object} config - Assessment configuration
 * @returns {Object} { isValid, error }
 */
export function validateMarksEntry(marksObtained, marksStatus = 'present', config) {
  if (!config) {
    return { isValid: false, error: 'Missing assessment configuration' };
  }

  const status = marksStatus.toLowerCase();
  const maxMarks = Number(config.maximum_marks);
  const minPassing = Number(config.minimum_passing_marks);

  // Statuses that do not require numerical scores
  if (['absent', 'medical_exemption', 'official_exemption', 'withheld', 'not_applicable'].includes(status)) {
    if (marksObtained !== null && marksObtained !== undefined && marksObtained !== '') {
      return { isValid: false, error: `Student with status '${status}' must not have numerical marks recorded.` };
    }
    return { isValid: true };
  }

  // For present students, numerical marks are mandatory
  if (marksObtained === null || marksObtained === undefined || marksObtained === '') {
    return { isValid: false, error: 'Marks obtained is required for present students.' };
  }

  const num = Number(marksObtained);
  if (isNaN(num)) {
    return { isValid: false, error: 'Marks obtained must be a valid numerical value.' };
  }

  if (!config.allow_negative && num < 0) {
    return { isValid: false, error: 'Negative marks are not allowed for this assessment.' };
  }

  if (num > maxMarks) {
    return { isValid: false, error: `Marks obtained (${num}) cannot exceed configured maximum marks (${maxMarks}).` };
  }

  if (!config.allow_decimal && !Number.isInteger(num)) {
    return { isValid: false, error: 'Decimal marks are not permitted for this assessment.' };
  }

  return {
    isValid: true,
    isPassing: num >= minPassing,
  };
}

// =====================================================================
// ASSESSMENT CONFIGURATIONS
// =====================================================================

export async function getAssessmentConfigs(params = {}) {
  const { stream, academic_year, section } = params;
  let configs = [...mockAssessmentConfigs];
  if (stream) configs = configs.filter((c) => c.stream.toLowerCase() === stream.toLowerCase());
  if (academic_year) configs = configs.filter((c) => c.academic_year.toLowerCase() === academic_year.toLowerCase());
  return configs;
}

export async function createAssessmentConfig(data, userId = 'admin-001') {
  const {
    stream = 'MPC',
    academic_year = '1st Year',
    section = 'A',
    subject_name = 'Subject',
    assessment_name,
    assessment_type = 'unit_test',
    maximum_marks = 100,
    minimum_passing_marks = 35,
    weightage = 100,
    is_compulsory = true,
    allow_decimal = false,
  } = data;

  if (!assessment_name) throw new ApiError(400, 'Assessment name is mandatory');
  if (maximum_marks <= 0) throw new ApiError(400, 'Maximum marks must be greater than zero');
  if (minimum_passing_marks > maximum_marks) {
    throw new ApiError(400, 'Minimum passing marks cannot exceed maximum marks');
  }

  const newConfig = {
    id: `cfg-${Date.now()}`,
    academic_year_id: 1,
    stream,
    academic_year,
    section,
    subject_name,
    assessment_name,
    assessment_type,
    maximum_marks: Number(maximum_marks),
    minimum_passing_marks: Number(minimum_passing_marks),
    weightage: Number(weightage),
    is_compulsory,
    allow_decimal,
    status: 'active',
    created_by: userId,
    created_at: new Date().toISOString(),
  };

  mockAssessmentConfigs.push(newConfig);
  return newConfig;
}

// =====================================================================
// ASSESSMENT SESSIONS & BATCH MARKS RECORDING
// =====================================================================

export async function getAssessmentSessions(params = {}) {
  let sessions = [...mockAssessmentSessions];
  if (params.status) sessions = sessions.filter((s) => s.status === params.status);
  return sessions;
}

export async function getSessionDetails(sessionId) {
  const session = mockAssessmentSessions.find((s) => s.id === sessionId);
  if (!session) throw new ApiError(404, `Assessment session '${sessionId}' not found`);

  const config = mockAssessmentConfigs.find((c) => c.id === session.assessment_config_id) || {};
  const marks = mockStudentMarks.filter((m) => m.assessment_session_id === sessionId);

  // Merge enrolled students with their existing marks
  const studentsInScope = mockStudents.filter(
    (s) => s.stream.toLowerCase() === session.stream.toLowerCase() &&
           s.academic_year.toLowerCase() === session.academic_year.toLowerCase() &&
           s.section.toLowerCase() === session.section.toLowerCase()
  );

  const rosterWithMarks = studentsInScope.map((s) => {
    const mark = marks.find((m) => m.student_id === s.id);
    return {
      student_id: s.id,
      roll_number: s.roll_number,
      student_name: s.name,
      mark_id: mark ? mark.id : null,
      marks_obtained: mark ? mark.marks_obtained : null,
      marks_status: mark ? mark.marks_status : 'present',
      remarks: mark ? mark.remarks : '',
    };
  });

  return {
    ...session,
    config,
    students: rosterWithMarks,
    stats: {
      total: rosterWithMarks.length,
      entered: marks.length,
      present: marks.filter((m) => m.marks_status === 'present').length,
      absent: marks.filter((m) => m.marks_status === 'absent').length,
      exempted: marks.filter((m) => m.marks_status.includes('exemption')).length,
    },
  };
}

export async function saveBulkMarks(sessionId, studentMarksList = [], isDraft = false, userId = 'fac-001') {
  const session = mockAssessmentSessions.find((s) => s.id === sessionId);
  if (!session) throw new ApiError(404, 'Assessment session not found');

  if (session.status === 'locked') {
    throw new ApiError(403, 'Session is locked. Published marks cannot be modified without formal approval.');
  }

  const config = mockAssessmentConfigs.find((c) => c.id === session.assessment_config_id);

  // Validate all records before saving
  const errors = [];
  studentMarksList.forEach((entry, idx) => {
    const validation = validateMarksEntry(entry.marks_obtained, entry.marks_status, config);
    if (!validation.isValid) {
      errors.push({ student_id: entry.student_id, roll_number: entry.roll_number, error: validation.error });
    }
  });

  if (errors.length > 0) {
    throw new ApiError(400, 'Marks validation failed for one or more students', errors);
  }

  // Update or insert records atomically
  for (const entry of studentMarksList) {
    const existingIdx = mockStudentMarks.findIndex(
      (m) => m.assessment_session_id === sessionId && m.student_id === entry.student_id
    );

    const record = {
      id: existingIdx >= 0 ? mockStudentMarks[existingIdx].id : `mk-${Date.now()}-${Math.random()}`,
      assessment_session_id: sessionId,
      student_id: entry.student_id,
      marks_obtained: entry.marks_status === 'present' ? Number(entry.marks_obtained) : null,
      marks_status: entry.marks_status || 'present',
      remarks: entry.remarks || '',
      entered_by: userId,
      entered_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    if (existingIdx >= 0) {
      mockMarksAuditLogs.push({
        id: `aud-${Date.now()}`,
        student_marks_id: record.id,
        action: 'updated',
        previous_values: { ...mockStudentMarks[existingIdx] },
        new_values: { ...record },
        changed_by: userId,
        reason: isDraft ? 'Draft update' : 'Marks submission',
        changed_at: new Date().toISOString(),
      });
      mockStudentMarks[existingIdx] = record;
    } else {
      mockStudentMarks.push(record);
    }
  }

  session.status = isDraft ? 'draft' : 'submitted';
  session.updated_at = new Date().toISOString();

  return {
    sessionId,
    savedCount: studentMarksList.length,
    status: session.status,
    timestamp: new Date().toISOString(),
  };
}

// =====================================================================
// VERIFICATION, APPROVAL & RESULT PUBLICATION WORKFLOW
// =====================================================================

export async function submitSessionForVerification(sessionId, userId = 'fac-001') {
  const session = mockAssessmentSessions.find((s) => s.id === sessionId);
  if (!session) throw new ApiError(404, 'Assessment session not found');

  session.status = 'submitted';
  session.updated_at = new Date().toISOString();
  return session;
}

export async function verifyAssessmentSession(sessionId, status = 'verified', remarks = '', verifierId = 'admin-001') {
  const session = mockAssessmentSessions.find((s) => s.id === sessionId);
  if (!session) throw new ApiError(404, 'Assessment session not found');

  if (!['verified', 'rejected'].includes(status)) {
    throw new ApiError(400, 'Verification status must be verified or rejected');
  }

  session.status = status === 'verified' ? 'verified' : 'rejected';
  session.updated_at = new Date().toISOString();
  return { session, status, remarks, verifierId };
}

export async function approveAssessmentSession(sessionId, approverId = 'principal-001') {
  const session = mockAssessmentSessions.find((s) => s.id === sessionId);
  if (!session) throw new ApiError(404, 'Assessment session not found');

  session.status = 'approved';
  session.updated_at = new Date().toISOString();
  return session;
}

export async function publishSessionResults(sessionId, publisherId = 'principal-001') {
  const session = mockAssessmentSessions.find((s) => s.id === sessionId);
  if (!session) throw new ApiError(404, 'Assessment session not found');

  const config = mockAssessmentConfigs.find((c) => c.id === session.assessment_config_id);
  const marks = mockStudentMarks.filter((m) => m.assessment_session_id === sessionId);

  // Generate / update result snapshots
  for (const m of marks) {
    const maxMarks = Number(config.maximum_marks);
    const obtained = m.marks_status === 'present' ? Number(m.marks_obtained) : 0;
    const percentage = Math.round(((obtained / maxMarks) * 100) * 100) / 100;
    const gradeInfo = calculateGrade(percentage);

    const snapshot = {
      id: `snp-${Date.now()}-${m.student_id}`,
      student_id: m.student_id,
      academic_year_id: 1,
      assessment_session_id: sessionId,
      total_marks: obtained,
      maximum_marks: maxMarks,
      percentage,
      grade: gradeInfo.grade,
      result_status: m.marks_status === 'absent' ? 'fail' : gradeInfo.isPass ? 'pass' : 'fail',
      calculated_at: new Date().toISOString(),
    };

    const existingSnp = mockResultSnapshots.findIndex(
      (s) => s.student_id === m.student_id && s.assessment_session_id === sessionId
    );
    if (existingSnp >= 0) {
      mockResultSnapshots[existingSnp] = snapshot;
    } else {
      mockResultSnapshots.push(snapshot);
    }
  }

  session.status = 'published';
  session.updated_at = new Date().toISOString();

  return {
    sessionId,
    published: true,
    published_by: publisherId,
    published_at: new Date().toISOString(),
    snapshotsGenerated: marks.length,
  };
}

// =====================================================================
// FORMAL MARKS CORRECTIONS
// =====================================================================

export async function submitCorrectionRequest(data, requestedBy = 'fac-001') {
  const { student_marks_id, requested_marks, requested_status = 'present', reason, evidence_url } = data;
  if (!student_marks_id || !reason) {
    throw new ApiError(400, 'Student marks ID and reason are required');
  }

  const mark = mockStudentMarks.find((m) => m.id === student_marks_id);
  if (!mark) throw new ApiError(404, 'Target student marks record not found');

  const correction = {
    id: `cor-${Date.now()}`,
    student_marks_id,
    old_marks: mark.marks_obtained,
    requested_marks: Number(requested_marks),
    old_status: mark.marks_status,
    requested_status,
    reason,
    evidence_url: evidence_url || null,
    status: 'pending',
    requested_by: requestedBy,
    reviewed_by: null,
    reviewed_at: null,
    review_remarks: null,
    created_at: new Date().toISOString(),
  };

  mockCorrectionRequests.push(correction);
  return correction;
}

export async function reviewCorrectionRequest(correctionId, status, reviewRemarks = '', reviewerId = 'admin-001') {
  const correction = mockCorrectionRequests.find((c) => c.id === correctionId);
  if (!correction) throw new ApiError(404, 'Correction request not found');

  if (!['approved', 'rejected'].includes(status)) {
    throw new ApiError(400, 'Status must be approved or rejected');
  }

  correction.status = status;
  correction.review_remarks = reviewRemarks;
  correction.reviewed_by = reviewerId;
  correction.reviewed_at = new Date().toISOString();

  // If approved, apply change to student_marks and append to audit log
  if (status === 'approved') {
    const mark = mockStudentMarks.find((m) => m.id === correction.student_marks_id);
    if (mark) {
      const prev = { ...mark };
      mark.marks_obtained = correction.requested_marks;
      mark.marks_status = correction.requested_status;
      mark.remarks = `Corrected: ${reviewRemarks || correction.reason}`;
      mark.updated_at = new Date().toISOString();

      mockMarksAuditLogs.push({
        id: `aud-${Date.now()}`,
        student_marks_id: mark.id,
        action: 'corrected',
        previous_values: prev,
        new_values: { ...mark },
        changed_by: reviewerId,
        reason: correction.reason,
        changed_at: new Date().toISOString(),
      });
    }
  }

  return correction;
}

export async function getCorrectionRequests(params = {}) {
  let list = [...mockCorrectionRequests];
  if (params.status) list = list.filter((c) => c.status === params.status);
  return list.map((c) => {
    const mark = mockStudentMarks.find((m) => m.id === c.student_marks_id);
    const student = mark ? mockStudents.find((s) => s.id === mark.student_id) : null;
    return {
      ...c,
      student_name: student ? student.name : 'Unknown Student',
      roll_number: student ? student.roll_number : 'N/A',
    };
  });
}

// =====================================================================
// STUDENT & PARENT RESULT TRANSCRIPTS & REPORT CARDS
// =====================================================================

export async function getStudentAcademicProfile(studentId) {
  const student = mockStudents.find((s) => s.id === studentId);
  if (!student) throw new ApiError(404, 'Student not found');

  // ONLY return published results to student & parent
  const publishedSessions = mockAssessmentSessions.filter((s) => s.status === 'published');
  const publishedSessionIds = new Set(publishedSessions.map((s) => s.id));

  const marks = mockStudentMarks.filter(
    (m) => m.student_id === studentId && publishedSessionIds.has(m.assessment_session_id)
  );

  let totalMax = 0;
  let totalObtained = 0;

  const assessmentResults = marks.map((m) => {
    const session = publishedSessions.find((s) => s.id === m.assessment_session_id) || {};
    const config = mockAssessmentConfigs.find((c) => c.id === session.assessment_config_id) || {};
    const maxMarks = Number(config.maximum_marks || 100);
    const obtained = m.marks_status === 'present' ? Number(m.marks_obtained) : 0;

    totalMax += maxMarks;
    totalObtained += obtained;

    const percentage = Math.round(((obtained / maxMarks) * 100) * 100) / 100;
    const gradeInfo = calculateGrade(percentage);

    return {
      mark_id: m.id,
      session_id: m.assessment_session_id,
      subject_name: session.subject_name || 'General',
      assessment_name: session.assessment_name || 'Assessment',
      maximum_marks: maxMarks,
      marks_obtained: m.marks_obtained,
      marks_status: m.marks_status,
      percentage,
      grade: gradeInfo.grade,
      isPass: m.marks_status === 'present' && obtained >= Number(config.minimum_passing_marks || 35),
      remarks: m.remarks,
    };
  });

  const overallPercentage = totalMax > 0 ? Math.round(((totalObtained / totalMax) * 100) * 100) / 100 : 0;
  const overallGrade = calculateGrade(overallPercentage);

  return {
    student: {
      id: student.id,
      roll_number: student.roll_number,
      name: student.name,
      stream: student.stream,
      academic_year: student.academic_year,
      section: student.section,
    },
    summary: {
      totalAssessments: assessmentResults.length,
      totalMaximumMarks: totalMax,
      totalMarksObtained: totalObtained,
      overallPercentage,
      overallGrade: overallGrade.grade,
      resultStatus: overallGrade.isPass ? 'PASS' : 'FAIL',
    },
    assessments: assessmentResults,
  };
}

export async function getParentStudentAcademicProfile(parentId = 'par-901', studentId = 'stu-101') {
  const student = mockStudents.find((s) => s.id === studentId);
  if (!student) throw new ApiError(404, 'Student not found');

  if (student.parent_id !== parentId) {
    throw new ApiError(403, 'Unauthorized: Access restricted to authorized linked guardian');
  }

  const profile = await getStudentAcademicProfile(studentId);
  return {
    ...profile,
    guardian_verified: true,
  };
}

export async function getOfficialReportCard(studentId = 'stu-101') {
  const profile = await getStudentAcademicProfile(studentId);
  return {
    institution: {
      name: 'Sri Gayatri Junior College of Higher Learning',
      affiliation: 'Board of Intermediate Education, Andhra Pradesh',
      accreditation: 'NAAC A+ Accredited Collegiate Institute',
      address: 'Main Academic Campus, Ashok Nagar, Vijayawada - 520002',
    },
    report_title: 'OFFICIAL ACADEMIC PROGRESS REPORT & TRANSCRIPT',
    academic_term: 'Academic Session 2026–2027',
    issue_date: new Date().toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' }),
    student: profile.student,
    summary: profile.summary,
    subject_marks: profile.assessments,
    authorized_signatures: [
      { designation: 'Class Academic Counselor', name: 'Dr. R. Ramanujan' },
      { designation: 'Head of Examination Board', name: 'Prof. K. Venkatesh' },
      { designation: 'College Principal', name: 'Dr. S. Radhakrishnan' },
    ],
  };
}

// =====================================================================
// ACADEMIC ANALYTICS & EXCEL IMPORT VALIDATION
// =====================================================================

export async function getAcademicAnalytics(params = {}) {
  // Aggregate metrics over published sessions
  const publishedSessions = mockAssessmentSessions.filter((s) => s.status === 'published');
  const marks = mockStudentMarks.filter((m) =>
    publishedSessions.some((s) => s.id === m.assessment_session_id)
  );

  const presentMarks = marks.filter((m) => m.marks_status === 'present');
  const scores = presentMarks.map((m) => Number(m.marks_obtained));

  const total = presentMarks.length;
  const passCount = presentMarks.filter((m) => m.marks_obtained >= 17.5).length;
  const failCount = total - passCount;
  const passRate = total > 0 ? Math.round((passCount / total) * 100) : 0;

  const highest = scores.length > 0 ? Math.max(...scores) : 0;
  const lowest = scores.length > 0 ? Math.min(...scores) : 0;
  const average = scores.length > 0 ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10 : 0;

  return {
    totalStudentsEvaluated: total,
    passCount,
    failCount,
    passRate,
    highestScore: highest,
    lowestScore: lowest,
    averageScore: average,
    activeSessionsCount: mockAssessmentSessions.length,
    publishedSessionsCount: publishedSessions.length,
  };
}

export function generateMarksTemplate(configId = 'cfg-math-ut1') {
  const config = mockAssessmentConfigs.find((c) => c.id === configId) || mockAssessmentConfigs[0];
  return {
    template_name: `marks_import_${config.stream}_${config.subject_name.replace(/\s+/g, '_')}.xlsx`,
    assessment_name: config.assessment_name,
    maximum_marks: config.maximum_marks,
    minimum_passing_marks: config.minimum_passing_marks,
    expected_columns: [
      'Roll Number',
      'Student Name',
      'Marks Obtained',
      'Status (Present/Absent/Medical Exemption/Official Exemption)',
      'Remarks',
    ],
    sample_rows: [
      { 'Roll Number': '260101', 'Student Name': 'Aarav Sharma', 'Marks Obtained': 45.0, Status: 'Present', Remarks: '' },
      { 'Roll Number': '260102', 'Student Name': 'Bhavna Reddy', 'Marks Obtained': '', Status: 'Absent', Remarks: 'Fever' },
    ],
  };
}

export function validateAndParseMarksImport(rows = [], configId = 'cfg-math-ut1') {
  const config = mockAssessmentConfigs.find((c) => c.id === configId) || mockAssessmentConfigs[0];
  const maxMarks = Number(config.maximum_marks);

  if (!Array.isArray(rows) || rows.length === 0) {
    throw new ApiError(400, 'Uploaded spreadsheet file is empty or formatted incorrectly');
  }

  const validStatuses = ['present', 'absent', 'medical_exemption', 'official_exemption'];
  const validRecords = [];
  const errors = [];
  const seenRolls = new Set();

  rows.forEach((row, idx) => {
    const rowNum = idx + 2;
    const roll = String(row['Roll Number'] || row.roll_number || '').trim();
    const statusRaw = String(row['Status'] || row.status || 'present').trim().toLowerCase().replace(/\s+/g, '_');
    const marksRaw = row['Marks Obtained'] !== undefined ? row['Marks Obtained'] : row.marks_obtained;

    if (!roll) {
      errors.push({ row: rowNum, error: 'Missing Roll Number' });
      return;
    }

    if (seenRolls.has(roll)) {
      errors.push({ row: rowNum, roll, error: 'Duplicate roll number in import file' });
      return;
    }
    seenRolls.add(roll);

    const student = mockStudents.find((s) => s.roll_number === roll);
    if (!student) {
      errors.push({ row: rowNum, roll, error: `Student roll '${roll}' not found in cohort roster` });
      return;
    }

    if (!validStatuses.includes(statusRaw)) {
      errors.push({ row: rowNum, roll, error: `Invalid status '${statusRaw}'. Allowed: ${validStatuses.join(', ')}` });
      return;
    }

    if (statusRaw === 'present') {
      if (marksRaw === null || marksRaw === undefined || marksRaw === '') {
        errors.push({ row: rowNum, roll, error: 'Marks value is required for present status' });
        return;
      }
      const num = Number(marksRaw);
      if (isNaN(num)) {
        errors.push({ row: rowNum, roll, error: 'Marks must be a valid number' });
        return;
      }
      if (num < 0) {
        errors.push({ row: rowNum, roll, error: 'Marks cannot be negative' });
        return;
      }
      if (num > maxMarks) {
        errors.push({ row: rowNum, roll, error: `Marks (${num}) exceeds maximum allowed (${maxMarks})` });
        return;
      }
      validRecords.push({
        student_id: student.id,
        roll_number: roll,
        name: student.name,
        marks_obtained: num,
        marks_status: statusRaw,
        remarks: row['Remarks'] || row.remarks || '',
      });
    } else {
      validRecords.push({
        student_id: student.id,
        roll_number: roll,
        name: student.name,
        marks_obtained: null,
        marks_status: statusRaw,
        remarks: row['Remarks'] || row.remarks || '',
      });
    }
  });

  return {
    totalRows: rows.length,
    validCount: validRecords.length,
    errorCount: errors.length,
    validRecords,
    errors,
    canCommit: errors.length === 0,
  };
}
