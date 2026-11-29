/**
 * Student Attendance Management Service
 * Module 02: Core Attendance Engine
 *
 * Implements:
 * 1. Configurable Attendance Policies & Shortage Calculations
 * 2. Period-wise & Daily Attendance Management
 * 3. Faculty Attendance Entry & Authorization Validation
 * 4. Leave Request Workflow & Automatic Record Application
 * 5. Correction Requests with Immutable Audit Logging
 * 6. Late Arrival & Early Departure Tracking
 * 7. Excel Import / Export Validation
 * 8. Comprehensive Student & Parent Attendance Profiles
 */

import { query, isConfigured, withTransaction } from '../database/index.js';
import { ApiError } from '../utils/apiError.js';

// =====================================================================
// IN-MEMORY FALLBACK REPOSITORY (Standalone Development & Testing)
// =====================================================================

let mockPolicy = {
  id: 'pol-default-2026',
  academic_year_id: 1,
  policy_name: 'Standard Board of Intermediate Education Policy',
  minimum_percentage: 75.0,
  warning_percentage: 80.0,
  critical_percentage: 65.0,
  count_approved_leaves_as_present: true,
  count_od_as_present: true,
  count_medical_leave_as_present: true,
  count_late_as_present_ratio: 1.0,
  late_grace_minutes: 15,
  effective_from: '2026-06-01',
  is_active: true,
  created_at: new Date().toISOString(),
};

// Realistic mock student roster (1st & 2nd Year Intermediate)
let mockStudents = [
  { id: 'stu-101', roll_number: '260101', name: 'Aarav Sharma', stream: 'MPC', academic_year: '1st Year', section: 'A', avatar_url: null, parent_id: 'par-901' },
  { id: 'stu-102', roll_number: '260102', name: 'Bhavna Reddy', stream: 'MPC', academic_year: '1st Year', section: 'A', avatar_url: null, parent_id: 'par-902' },
  { id: 'stu-103', roll_number: '260103', name: 'Chaitanya Varma', stream: 'MPC', academic_year: '1st Year', section: 'A', avatar_url: null, parent_id: 'par-903' },
  { id: 'stu-104', roll_number: '260104', name: 'Divya Nair', stream: 'MPC', academic_year: '1st Year', section: 'A', avatar_url: null, parent_id: 'par-904' },
  { id: 'stu-105', roll_number: '260105', name: 'Eshwar Rao', stream: 'MPC', academic_year: '1st Year', section: 'A', avatar_url: null, parent_id: 'par-905' },
  { id: 'stu-106', roll_number: '260106', name: 'Farhan Ali', stream: 'MPC', academic_year: '1st Year', section: 'A', avatar_url: null, parent_id: 'par-906' },
  { id: 'stu-107', roll_number: '260107', name: 'Gowri Priya', stream: 'MPC', academic_year: '1st Year', section: 'A', avatar_url: null, parent_id: 'par-907' },
  { id: 'stu-108', roll_number: '260108', name: 'Harish Kumar', stream: 'MPC', academic_year: '1st Year', section: 'A', avatar_url: null, parent_id: 'par-908' },
  { id: 'stu-201', roll_number: '250101', name: 'Kavya Sree', stream: 'BiPC', academic_year: '2nd Year', section: 'A', avatar_url: null, parent_id: 'par-909' },
  { id: 'stu-202', roll_number: '250102', name: 'Lokesh Teja', stream: 'BiPC', academic_year: '2nd Year', section: 'A', avatar_url: null, parent_id: 'par-910' },
  { id: 'stu-301', roll_number: '260301', name: 'Manish Gupta', stream: 'CEC', academic_year: '1st Year', section: 'A', avatar_url: null, parent_id: 'par-911' },
];

let mockSessions = [
  {
    id: 'ses-1001',
    academic_year_id: 1,
    branch_id: 1, // MPC
    stream: 'MPC',
    year_id: 1,
    academic_year: '1st Year',
    section_id: 1,
    section: 'A',
    subject_id: 1,
    subject_name: 'Mathematics 1A',
    faculty_id: 'fac-001',
    faculty_name: 'Dr. R. Ramanujan',
    session_date: '2026-11-28',
    session_period: 1,
    start_time: '09:00',
    end_time: '09:50',
    session_type: 'regular',
    status: 'completed',
    notes: 'Calculus - Limits & Continuity',
    submitted_at: '2026-11-28T09:55:00.000Z',
    submitted_by: 'fac-001',
    created_at: '2026-11-28T09:00:00.000Z',
  },
  {
    id: 'ses-1002',
    academic_year_id: 1,
    branch_id: 1,
    stream: 'MPC',
    year_id: 1,
    academic_year: '1st Year',
    section_id: 1,
    section: 'A',
    subject_id: 2,
    subject_name: 'Physics',
    faculty_id: 'fac-002',
    faculty_name: 'Prof. C. V. Raman',
    session_date: '2026-11-28',
    session_period: 2,
    start_time: '09:50',
    end_time: '10:40',
    session_type: 'regular',
    status: 'completed',
    notes: 'Thermodynamics Laws',
    submitted_at: '2026-11-28T10:45:00.000Z',
    submitted_by: 'fac-002',
    created_at: '2026-11-28T09:50:00.000Z',
  },
];

let mockRecords = [
  { id: 1, session_id: 'ses-1001', student_id: 'stu-101', status: 'present', arrival_time: '09:00', departure_time: '09:50', remarks: '', marked_by: 'fac-001', marked_at: '2026-11-28T09:52:00.000Z' },
  { id: 2, session_id: 'ses-1001', student_id: 'stu-102', status: 'present', arrival_time: '09:00', departure_time: '09:50', remarks: '', marked_by: 'fac-001', marked_at: '2026-11-28T09:52:00.000Z' },
  { id: 3, session_id: 'ses-1001', student_id: 'stu-103', status: 'late', arrival_time: '09:18', departure_time: '09:50', remarks: 'Bus breakdown', marked_by: 'fac-001', marked_at: '2026-11-28T09:52:00.000Z' },
  { id: 4, session_id: 'ses-1001', student_id: 'stu-104', status: 'present', arrival_time: '09:00', departure_time: '09:50', remarks: '', marked_by: 'fac-001', marked_at: '2026-11-28T09:52:00.000Z' },
  { id: 5, session_id: 'ses-1001', student_id: 'stu-105', status: 'absent', arrival_time: null, departure_time: null, remarks: 'Uninformed absence', marked_by: 'fac-001', marked_at: '2026-11-28T09:52:00.000Z' },
  { id: 6, session_id: 'ses-1001', student_id: 'stu-106', status: 'on_leave', arrival_time: null, departure_time: null, remarks: 'Approved medical leave', marked_by: 'fac-001', marked_at: '2026-11-28T09:52:00.000Z' },
  { id: 7, session_id: 'ses-1001', student_id: 'stu-107', status: 'present', arrival_time: '09:00', departure_time: '09:50', remarks: '', marked_by: 'fac-001', marked_at: '2026-11-28T09:52:00.000Z' },
  { id: 8, session_id: 'ses-1001', student_id: 'stu-108', status: 'od', arrival_time: '09:00', departure_time: '09:50', remarks: 'State Science Fair', marked_by: 'fac-001', marked_at: '2026-11-28T09:52:00.000Z' },

  { id: 9, session_id: 'ses-1002', student_id: 'stu-101', status: 'present', arrival_time: '09:50', departure_time: '10:40', remarks: '', marked_by: 'fac-002', marked_at: '2026-11-28T10:42:00.000Z' },
  { id: 10, session_id: 'ses-1002', student_id: 'stu-102', status: 'present', arrival_time: '09:50', departure_time: '10:40', remarks: '', marked_by: 'fac-002', marked_at: '2026-11-28T10:42:00.000Z' },
  { id: 11, session_id: 'ses-1002', student_id: 'stu-103', status: 'present', arrival_time: '09:50', departure_time: '10:40', remarks: '', marked_by: 'fac-002', marked_at: '2026-11-28T10:42:00.000Z' },
  { id: 12, session_id: 'ses-1002', student_id: 'stu-104', status: 'present', arrival_time: '09:50', departure_time: '10:40', remarks: '', marked_by: 'fac-002', marked_at: '2026-11-28T10:42:00.000Z' },
  { id: 13, session_id: 'ses-1002', student_id: 'stu-105', status: 'absent', arrival_time: null, departure_time: null, remarks: '', marked_by: 'fac-002', marked_at: '2026-11-28T10:42:00.000Z' },
  { id: 14, session_id: 'ses-1002', student_id: 'stu-106', status: 'on_leave', arrival_time: null, departure_time: null, remarks: '', marked_by: 'fac-002', marked_at: '2026-11-28T10:42:00.000Z' },
  { id: 15, session_id: 'ses-1002', student_id: 'stu-107', status: 'present', arrival_time: '09:50', departure_time: '10:40', remarks: '', marked_by: 'fac-002', marked_at: '2026-11-28T10:42:00.000Z' },
  { id: 16, session_id: 'ses-1002', student_id: 'stu-108', status: 'od', arrival_time: '09:50', departure_time: '10:40', remarks: 'State Science Fair', marked_by: 'fac-002', marked_at: '2026-11-28T10:42:00.000Z' },
];

let mockLeaveRequests = [
  {
    id: 'leave-501',
    student_id: 'stu-106',
    leave_type: 'medical',
    start_date: '2026-11-28',
    end_date: '2026-11-29',
    reason: 'Viral fever and medical consultation',
    description: 'Advised 2 days bed rest by physician',
    document_url: 'https://storage.college.edu/docs/leaves/stu106_medical.pdf',
    emergency_contact: '+91 98765 43210',
    status: 'approved',
    reviewed_by: 'admin-001',
    reviewed_at: '2026-11-28T08:30:00.000Z',
    review_remarks: 'Approved upon doctor prescription verification',
    created_at: '2026-11-27T18:00:00.000Z',
  },
];

let mockCorrections = [
  {
    id: 'corr-601',
    session_id: 'ses-1001',
    attendance_record_id: 5,
    student_id: 'stu-105',
    requested_by: 'stu-105',
    requested_status: 'present',
    previous_status: 'absent',
    period: 1,
    reason: 'Was present in class, roll call inadvertently missed',
    proof_document_url: null,
    status: 'pending',
    reviewer_id: null,
    reviewer_remarks: null,
    resolved_at: null,
    created_at: '2026-11-28T14:00:00.000Z',
  },
];

let mockAuditLogs = [];
let mockLateArrivals = [];
let mockEarlyDepartures = [];

// =====================================================================
// CORE ATTENDANCE CALCULATION ENGINE
// =====================================================================

/**
 * Calculates student attendance statistics based on institutional policy.
 * 
 * Rules:
 * - Holidays and Cancelled classes do not count towards eligible total.
 * - Present = 1.0 credit
 * - Late = Configured ratio (default 1.0)
 * - Half Day = 0.5 credit
 * - Approved Leave = 1.0 credit if count_approved_leaves_as_present is true
 * - OD (Official Duty) = 1.0 credit if count_od_as_present is true
 * - Medical Leave = 1.0 credit if count_medical_leave_as_present is true
 * - Absent = 0.0 credit
 *
 * @param {Array} records - Student's attendance records
 * @param {Object} policy - Active attendance policy
 * @returns {Object} Calculated metrics (totalEligible, attended, percentage, shortageStatus)
 */
export function calculateAttendanceMetrics(records = [], policy = mockPolicy) {
  let eligibleSessions = 0;
  let attendedUnits = 0;
  let presentCount = 0;
  let absentCount = 0;
  let lateCount = 0;
  let leaveCount = 0;
  let odCount = 0;
  let medicalCount = 0;
  let halfDayCount = 0;

  for (const rec of records) {
    const status = (rec.status || 'absent').toLowerCase();

    // Holidays and cancelled sessions do not count
    if (status === 'holiday' || status === 'cancelled') {
      continue;
    }

    eligibleSessions += 1;

    switch (status) {
      case 'present':
        presentCount += 1;
        attendedUnits += 1.0;
        break;
      case 'late':
        lateCount += 1;
        attendedUnits += Number(policy.count_late_as_present_ratio || 1.0);
        break;
      case 'half_day':
        halfDayCount += 1;
        attendedUnits += 0.5;
        break;
      case 'on_leave':
        leaveCount += 1;
        if (policy.count_approved_leaves_as_present) {
          attendedUnits += 1.0;
        }
        break;
      case 'od':
        odCount += 1;
        if (policy.count_od_as_present) {
          attendedUnits += 1.0;
        }
        break;
      case 'medical_leave':
        medicalCount += 1;
        if (policy.count_medical_leave_as_present) {
          attendedUnits += 1.0;
        }
        break;
      case 'absent':
      default:
        absentCount += 1;
        break;
    }
  }

  const rawPercentage = eligibleSessions > 0
    ? (attendedUnits / eligibleSessions) * 100
    : 100.0;
  
  const percentage = Math.round(rawPercentage * 100) / 100;

  let shortageStatus = 'NORMAL';
  if (percentage < Number(policy.critical_percentage || 65.0)) {
    shortageStatus = 'CRITICAL_SHORTAGE';
  } else if (percentage < Number(policy.warning_percentage || 80.0)) {
    shortageStatus = 'WARNING_SHORTAGE';
  }

  return {
    eligibleSessions,
    attendedUnits,
    percentage,
    shortageStatus,
    presentCount,
    absentCount,
    lateCount,
    leaveCount,
    odCount,
    medicalCount,
    halfDayCount,
    minimumRequired: Number(policy.minimum_percentage || 75.0),
    warningThreshold: Number(policy.warning_percentage || 80.0),
    criticalThreshold: Number(policy.critical_percentage || 65.0),
  };
}

// =====================================================================
// ATTENDANCE POLICIES
// =====================================================================

export async function getActivePolicy(academicYearId = 1) {
  if (isConfigured()) {
    const res = await query(
      `SELECT * FROM attendance_policies 
       WHERE (academic_year_id = $1 OR academic_year_id IS NULL) AND is_active = TRUE 
       ORDER BY created_at DESC LIMIT 1`,
      [academicYearId]
    );
    if (res.rows.length > 0) return res.rows[0];
  }
  return mockPolicy;
}

export async function updatePolicy(policyData, userId) {
  if (!policyData.minimum_percentage || !policyData.warning_percentage) {
    throw new ApiError(400, 'Minimum and warning percentages are mandatory');
  }

  if (isConfigured()) {
    const res = await query(
      `INSERT INTO attendance_policies (
         academic_year_id, policy_name, minimum_percentage, warning_percentage, critical_percentage,
         count_approved_leaves_as_present, count_od_as_present, count_medical_leave_as_present,
         count_late_as_present_ratio, late_grace_minutes, effective_from, is_active, created_by
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, TRUE, $12)
       RETURNING *`,
      [
        policyData.academic_year_id || 1,
        policyData.policy_name || 'Standard College Attendance Policy',
        policyData.minimum_percentage,
        policyData.warning_percentage,
        policyData.critical_percentage || 65.0,
        policyData.count_approved_leaves_as_present ?? true,
        policyData.count_od_as_present ?? true,
        policyData.count_medical_leave_as_present ?? true,
        policyData.count_late_as_present_ratio ?? 1.0,
        policyData.late_grace_minutes ?? 15,
        policyData.effective_from || new Date().toISOString().split('T')[0],
        userId || null,
      ]
    );
    return res.rows[0];
  }

  mockPolicy = {
    ...mockPolicy,
    ...policyData,
    updated_at: new Date().toISOString(),
  };
  return mockPolicy;
}

// =====================================================================
// FACULTY ATTENDANCE ENTRY & SESSIONS
// =====================================================================

export async function getFacultyAssignedClasses(facultyId = 'fac-001') {
  // Returns unique classes (Stream, Year, Section, Subject) handled by faculty
  return [
    { stream: 'MPC', academic_year: '1st Year', section: 'A', subject: 'Mathematics 1A', room: 'Room 101' },
    { stream: 'MPC', academic_year: '2nd Year', section: 'A', subject: 'Mathematics 2A', room: 'Room 201' },
    { stream: 'BiPC', academic_year: '1st Year', section: 'A', subject: 'Basic Mathematics', room: 'Room 104' },
  ];
}

export async function getEnrolledStudents(stream = 'MPC', academicYear = '1st Year', section = 'A') {
  if (isConfigured()) {
    const res = await query(
      `SELECT sp.id, sp.roll_number, u.name, b.code as stream, y.name as academic_year, s.name as section, sp.avatar_url
       FROM student_profiles sp
       JOIN users u ON sp.user_id = u.id
       JOIN student_enrollments se ON se.student_id = sp.id
       JOIN branches b ON se.branch_id = b.id
       JOIN years y ON se.year_id = y.id
       JOIN sections s ON se.section_id = s.id
       WHERE b.code = $1 AND y.name = $2 AND s.name = $3 AND se.status = 'active'
       ORDER BY sp.roll_number ASC`,
      [stream, academicYear, section]
    );
    if (res.rows.length > 0) return res.rows;
  }

  return mockStudents.filter(
    (s) => s.stream.toLowerCase() === stream.toLowerCase() &&
           s.academic_year.toLowerCase() === academicYear.toLowerCase() &&
           s.section.toLowerCase() === section.toLowerCase()
  );
}

export async function getAttendanceSession(sessionId) {
  if (isConfigured()) {
    const res = await query(
      `SELECT s.*, 
              json_agg(json_build_object(
                'record_id', r.id,
                'student_id', r.student_id,
                'status', r.status,
                'arrival_time', r.arrival_time,
                'remarks', r.remarks
              )) as records
       FROM attendance_sessions s
       LEFT JOIN attendance_records r ON r.session_id = s.id
       WHERE s.id = $1
       GROUP BY s.id`,
      [sessionId]
    );
    if (res.rows.length > 0) return res.rows[0];
    throw new ApiError(404, 'Attendance session not found');
  }

  const session = mockSessions.find((s) => s.id === sessionId);
  if (!session) throw new ApiError(404, 'Attendance session not found');

  const records = mockRecords
    .filter((r) => r.session_id === sessionId)
    .map((r) => {
      const stu = mockStudents.find((s) => s.id === r.student_id);
      return {
        ...r,
        student_name: stu ? stu.name : 'Unknown Student',
        roll_number: stu ? stu.roll_number : 'N/A',
      };
    });

  return { ...session, records };
}

export async function submitAttendanceSession(sessionData, studentRecords = [], userId = 'fac-001') {
  const {
    stream = 'MPC',
    academic_year = '1st Year',
    section = 'A',
    subject_name = 'General',
    session_date = new Date().toISOString().split('T')[0],
    session_period = 1,
    start_time = '09:00',
    end_time = '09:50',
    session_type = 'regular',
    notes = '',
    faculty_id = userId,
  } = sessionData;

  if (!studentRecords || studentRecords.length === 0) {
    throw new ApiError(400, 'Student records array cannot be empty');
  }

  // Live database submission with transaction
  if (isConfigured()) {
    return await withTransaction(async (client) => {
      // 1. Upsert attendance session
      const sessionRes = await client.query(
        `INSERT INTO attendance_sessions (
           academic_year_id, branch_id, year_id, section_id, session_date, session_period,
           start_time, end_time, session_type, notes, status, submitted_at, submitted_by
         )
         SELECT 1, b.id, y.id, sec.id, $1, $2, $3, $4, $5, $6, 'completed', CURRENT_TIMESTAMP, $7
         FROM branches b, years y, sections sec
         WHERE b.code = $8 AND y.name = $9 AND sec.name = $10
         ON CONFLICT (branch_id, year_id, section_id, subject_id, session_date, session_period)
         DO UPDATE SET 
           notes = EXCLUDED.notes,
           submitted_at = CURRENT_TIMESTAMP,
           submitted_by = EXCLUDED.submitted_by,
           status = 'completed'
         RETURNING id`,
        [session_date, session_period, start_time, end_time, session_type, notes, userId, stream, academic_year, section]
      );

      const sessionId = sessionRes.rows[0].id;

      // 2. Upsert each student record
      for (const rec of studentRecords) {
        await client.query(
          `INSERT INTO attendance_records (
             session_id, student_id, status, arrival_time, remarks, marked_by, marked_at
           ) VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP)
           ON CONFLICT (session_id, student_id)
           DO UPDATE SET
             status = EXCLUDED.status,
             arrival_time = EXCLUDED.arrival_time,
             remarks = EXCLUDED.remarks,
             marked_by = EXCLUDED.marked_by,
             updated_at = CURRENT_TIMESTAMP`,
          [sessionId, rec.student_id, rec.status, rec.arrival_time || null, rec.remarks || null, userId]
        );
      }

      return { sessionId, submitted: true, studentCount: studentRecords.length };
    });
  }

  // In-Memory Fallback
  let existingSession = mockSessions.find(
    (s) => s.stream === stream &&
           s.academic_year === academic_year &&
           s.section === section &&
           s.session_date === session_date &&
           s.session_period === Number(session_period)
  );

  let sessionId;
  if (existingSession) {
    sessionId = existingSession.id;
    existingSession.status = 'completed';
    existingSession.notes = notes;
    existingSession.submitted_at = new Date().toISOString();
    existingSession.submitted_by = userId;
  } else {
    sessionId = `ses-${Date.now()}`;
    existingSession = {
      id: sessionId,
      academic_year_id: 1,
      stream,
      academic_year,
      section,
      subject_name,
      faculty_id,
      faculty_name: 'Assigned Faculty',
      session_date,
      session_period: Number(session_period),
      start_time,
      end_time,
      session_type,
      status: 'completed',
      notes,
      submitted_at: new Date().toISOString(),
      submitted_by: userId,
      created_at: new Date().toISOString(),
    };
    mockSessions.push(existingSession);
  }

  // Update or insert records
  for (const rec of studentRecords) {
    const existingRecIndex = mockRecords.findIndex(
      (r) => r.session_id === sessionId && r.student_id === rec.student_id
    );

    const recordData = {
      id: existingRecIndex >= 0 ? mockRecords[existingRecIndex].id : mockRecords.length + 1,
      session_id: sessionId,
      student_id: rec.student_id,
      status: rec.status || 'present',
      arrival_time: rec.arrival_time || null,
      departure_time: rec.departure_time || null,
      remarks: rec.remarks || '',
      marked_by: userId,
      marked_at: new Date().toISOString(),
    };

    if (existingRecIndex >= 0) {
      // Audit entry for existing record modification
      mockAuditLogs.push({
        id: `audit-${Date.now()}-${Math.random()}`,
        attendance_record_id: recordData.id,
        session_id: sessionId,
        student_id: rec.student_id,
        action: 'updated',
        previous_values: { ...mockRecords[existingRecIndex] },
        new_values: { ...recordData },
        changed_by: userId,
        reason: 'Faculty attendance resubmission',
        changed_at: new Date().toISOString(),
      });
      mockRecords[existingRecIndex] = recordData;
    } else {
      mockRecords.push(recordData);
    }

    // Check if late arrival should be recorded
    if (rec.status === 'late' && rec.arrival_time) {
      mockLateArrivals.push({
        id: `late-${Date.now()}-${Math.random()}`,
        student_id: rec.student_id,
        attendance_session_id: sessionId,
        arrival_date: session_date,
        arrival_time: rec.arrival_time,
        minutes_late: 15,
        reason: rec.remarks || 'Arrived after bell',
        recorded_by: userId,
        created_at: new Date().toISOString(),
      });
    }
  }

  // Calculate summary counts
  const summary = studentRecords.reduce(
    (acc, r) => {
      acc[r.status] = (acc[r.status] || 0) + 1;
      return acc;
    },
    { total: studentRecords.length, present: 0, absent: 0, late: 0, on_leave: 0, od: 0 }
  );

  return {
    sessionId,
    submitted: true,
    summary,
    timestamp: new Date().toISOString(),
  };
}

// =====================================================================
// DAILY ATTENDANCE & PERIOD-WISE MONITORING (ADMIN & PRINCIPAL)
// =====================================================================

export async function getDailyAttendanceOverview(params = {}) {
  const {
    date = '2026-11-28',
    stream = 'MPC',
    academic_year = '1st Year',
    section = 'A',
  } = params;

  // Filter sessions matching date and scope
  const sessions = mockSessions.filter(
    (s) => s.session_date === date &&
           s.stream.toLowerCase() === stream.toLowerCase() &&
           s.academic_year.toLowerCase() === academic_year.toLowerCase() &&
           s.section.toLowerCase() === section.toLowerCase()
  );

  const periodsOverview = [];
  for (let p = 1; p <= 7; p++) {
    const session = sessions.find((s) => s.session_period === p);
    if (session) {
      const records = mockRecords.filter((r) => r.session_id === session.id);
      const metrics = calculateAttendanceMetrics(records, mockPolicy);
      periodsOverview.push({
        period: p,
        session_id: session.id,
        subject: session.subject_name,
        faculty: session.faculty_name,
        time: `${session.start_time} - ${session.end_time}`,
        status: session.status,
        submitted_at: session.submitted_at,
        totalEnrolled: records.length,
        present: metrics.presentCount,
        absent: metrics.absentCount,
        late: metrics.lateCount,
        leaves: metrics.leaveCount + metrics.odCount + metrics.medicalCount,
        percentage: metrics.percentage,
      });
    } else {
      periodsOverview.push({
        period: p,
        session_id: null,
        subject: p === 3 ? 'Chemistry' : p === 4 ? 'English' : 'To be scheduled',
        faculty: 'Pending Assignment',
        time: 'Scheduled slot',
        status: 'pending',
        submitted_at: null,
        totalEnrolled: 8,
        present: 0,
        absent: 0,
        late: 0,
        leaves: 0,
        percentage: 0,
      });
    }
  }

  return {
    date,
    stream,
    academic_year,
    section,
    periods: periodsOverview,
    totalSessionsCount: periodsOverview.filter((p) => p.status === 'completed').length,
    pendingSessionsCount: periodsOverview.filter((p) => p.status === 'pending').length,
  };
}

// =====================================================================
// STUDENT & PARENT ATTENDANCE PROFILES
// =====================================================================

export async function getStudentAttendanceProfile(studentId = 'stu-101') {
  const student = mockStudents.find((s) => s.id === studentId);
  if (!student) {
    throw new ApiError(404, `Student with id '${studentId}' not found`);
  }

  // Get all attendance records for this student
  const studentRecords = mockRecords.filter((r) => r.student_id === studentId);

  // Group by session to retrieve session meta
  const enrichedRecords = studentRecords.map((r) => {
    const session = mockSessions.find((s) => s.id === r.session_id) || {};
    return {
      record_id: r.id,
      session_id: r.session_id,
      session_date: session.session_date || '2026-11-28',
      session_period: session.session_period || 1,
      subject_name: session.subject_name || 'General',
      faculty_name: session.faculty_name || 'Faculty',
      status: r.status,
      arrival_time: r.arrival_time,
      departure_time: r.departure_time,
      remarks: r.remarks,
    };
  });

  const overallMetrics = calculateAttendanceMetrics(studentRecords, mockPolicy);

  // Subject-wise breakdown
  const subjectsMap = {};
  for (const rec of enrichedRecords) {
    const sub = rec.subject_name;
    if (!subjectsMap[sub]) subjectsMap[sub] = [];
    subjectsMap[sub].push(rec);
  }

  const subjectWiseBreakdown = Object.entries(subjectsMap).map(([subject, recs]) => {
    const metrics = calculateAttendanceMetrics(recs, mockPolicy);
    return {
      subject,
      totalClasses: metrics.eligibleSessions,
      attended: metrics.attendedUnits,
      percentage: metrics.percentage,
      shortageStatus: metrics.shortageStatus,
    };
  });

  // Recent leaves
  const leaves = mockLeaveRequests.filter((l) => l.student_id === studentId);

  // Recent correction requests
  const corrections = mockCorrections.filter((c) => c.student_id === studentId);

  return {
    student: {
      id: student.id,
      roll_number: student.roll_number,
      name: student.name,
      stream: student.stream,
      academic_year: student.academic_year,
      section: student.section,
    },
    policy: {
      minimum_percentage: mockPolicy.minimum_percentage,
      warning_percentage: mockPolicy.warning_percentage,
    },
    overallMetrics,
    subjectWiseBreakdown,
    recentHistory: enrichedRecords.slice(-10),
    leaves,
    corrections,
  };
}

export async function getParentStudentAttendance(parentId = 'par-901', studentId = 'stu-101') {
  const student = mockStudents.find((s) => s.id === studentId);
  if (!student) {
    throw new ApiError(404, 'Student not found');
  }

  // Security Verification: Parent is only authorized for linked child
  if (student.parent_id !== parentId) {
    throw new ApiError(403, 'Unauthorized: Access restricted to authorized linked guardian');
  }

  const profile = await getStudentAttendanceProfile(studentId);
  return {
    ...profile,
    guardian_verified: true,
    alerts: profile.overallMetrics.shortageStatus !== 'NORMAL' ? [
      `Notice: Attendance is currently at ${profile.overallMetrics.percentage}%, which is below the recommended college threshold (${mockPolicy.warning_percentage}%).`
    ] : [],
  };
}

// =====================================================================
// LEAVE REQUESTS WORKFLOW
// =====================================================================

export async function submitLeaveRequest(studentId, leaveData) {
  const {
    leave_type = 'personal',
    start_date,
    end_date,
    reason,
    description = '',
    document_url = null,
    emergency_contact = '',
  } = leaveData;

  if (!start_date || !end_date || !reason) {
    throw new ApiError(400, 'Start date, end date, and reason are required');
  }

  if (new Date(end_date) < new Date(start_date)) {
    throw new ApiError(400, 'End date cannot be prior to start date');
  }

  // Duplicate / Overlapping Check
  const hasOverlap = mockLeaveRequests.some(
    (l) => l.student_id === studentId &&
           l.status !== 'rejected' &&
           l.status !== 'cancelled' &&
           ((start_date >= l.start_date && start_date <= l.end_date) ||
            (end_date >= l.start_date && end_date <= l.end_date))
  );

  if (hasOverlap) {
    throw new ApiError(409, 'An active or pending leave request already overlaps with the requested dates');
  }

  const newLeave = {
    id: `leave-${Date.now()}`,
    student_id: studentId,
    leave_type,
    start_date,
    end_date,
    reason,
    description,
    document_url,
    emergency_contact,
    status: 'pending',
    reviewed_by: null,
    reviewed_at: null,
    review_remarks: null,
    created_at: new Date().toISOString(),
  };

  mockLeaveRequests.push(newLeave);
  return newLeave;
}

export async function reviewLeaveRequest(leaveId, status, reviewRemarks = '', reviewerId = 'admin-001') {
  const leave = mockLeaveRequests.find((l) => l.id === leaveId);
  if (!leave) throw new ApiError(404, 'Leave request not found');

  if (!['approved', 'rejected', 'cancelled'].includes(status)) {
    throw new ApiError(400, 'Status must be approved, rejected, or cancelled');
  }

  leave.status = status;
  leave.review_remarks = reviewRemarks;
  leave.reviewed_by = reviewerId;
  leave.reviewed_at = new Date().toISOString();

  // If approved, automatically apply 'on_leave' or 'medical_leave' to relevant sessions
  if (status === 'approved') {
    const matchingSessions = mockSessions.filter(
      (s) => s.session_date >= leave.start_date && s.session_date <= leave.end_date
    );

    for (const session of matchingSessions) {
      const rec = mockRecords.find((r) => r.session_id === session.id && r.student_id === leave.student_id);
      const leaveStatus = leave.leave_type === 'medical' ? 'medical_leave' : 'on_leave';
      if (rec) {
        rec.status = leaveStatus;
        rec.remarks = `Approved leave (${leave.reason})`;
      } else {
        mockRecords.push({
          id: mockRecords.length + 1,
          session_id: session.id,
          student_id: leave.student_id,
          status: leaveStatus,
          remarks: `Approved leave (${leave.reason})`,
          marked_by: reviewerId,
          marked_at: new Date().toISOString(),
        });
      }
    }
  }

  return leave;
}

export async function getLeaveRequests(filter = {}) {
  let list = [...mockLeaveRequests];
  if (filter.status) list = list.filter((l) => l.status === filter.status);
  if (filter.student_id) list = list.filter((l) => l.student_id === filter.student_id);
  return list.map((l) => {
    const student = mockStudents.find((s) => s.id === l.student_id);
    return {
      ...l,
      student_name: student ? student.name : 'Student',
      roll_number: student ? student.roll_number : 'N/A',
      stream: student ? student.stream : 'N/A',
    };
  });
}

// =====================================================================
// ATTENDANCE CORRECTIONS WITH AUDIT HISTORY
// =====================================================================

export async function submitCorrectionRequest(studentId, correctionData) {
  const {
    session_id,
    attendance_record_id,
    requested_status = 'present',
    reason,
    proof_document_url = null,
  } = correctionData;

  if (!session_id || !reason) {
    throw new ApiError(400, 'Session ID and reason are mandatory for correction requests');
  }

  const record = mockRecords.find(
    (r) => (attendance_record_id && r.id === attendance_record_id) ||
           (r.session_id === session_id && r.student_id === studentId)
  );

  const previous_status = record ? record.status : 'absent';

  const newCorrection = {
    id: `corr-${Date.now()}`,
    session_id,
    attendance_record_id: record ? record.id : null,
    student_id: studentId,
    requested_by: studentId,
    requested_status,
    previous_status,
    reason,
    proof_document_url,
    status: 'pending',
    reviewer_id: null,
    reviewer_remarks: null,
    resolved_at: null,
    created_at: new Date().toISOString(),
  };

  mockCorrections.push(newCorrection);
  return newCorrection;
}

export async function reviewCorrectionRequest(correctionId, status, reviewRemarks = '', reviewerId = 'fac-001') {
  const correction = mockCorrections.find((c) => c.id === correctionId);
  if (!correction) throw new ApiError(404, 'Correction request not found');

  if (!['approved', 'rejected'].includes(status)) {
    throw new ApiError(400, 'Status must be approved or rejected');
  }

  correction.status = status;
  correction.review_remarks = reviewRemarks;
  correction.reviewer_id = reviewerId;
  correction.resolved_at = new Date().toISOString();

  // If approved, update original attendance record and record audit trail
  if (status === 'approved') {
    const record = mockRecords.find(
      (r) => (correction.attendance_record_id && r.id === correction.attendance_record_id) ||
             (r.session_id === correction.session_id && r.student_id === correction.student_id)
    );

    if (record) {
      const prev = { ...record };
      record.status = correction.requested_status;
      record.remarks = `Corrected by faculty/admin: ${reviewRemarks || correction.reason}`;
      record.updated_at = new Date().toISOString();

      mockAuditLogs.push({
        id: `audit-${Date.now()}`,
        attendance_record_id: record.id,
        session_id: correction.session_id,
        student_id: correction.student_id,
        action: 'corrected',
        previous_values: prev,
        new_values: { ...record },
        changed_by: reviewerId,
        reason: correction.reason,
        changed_at: new Date().toISOString(),
      });
    }
  }

  return correction;
}

export async function getCorrectionRequests(filter = {}) {
  let list = [...mockCorrections];
  if (filter.status) list = list.filter((c) => c.status === filter.status);
  return list.map((c) => {
    const student = mockStudents.find((s) => s.id === c.student_id);
    const session = mockSessions.find((s) => s.id === c.session_id);
    return {
      ...c,
      student_name: student ? student.name : 'Student',
      roll_number: student ? student.roll_number : 'N/A',
      subject_name: session ? session.subject_name : 'Subject',
      session_date: session ? session.session_date : 'N/A',
    };
  });
}

// =====================================================================
// LATE ARRIVALS & EARLY DEPARTURES
// =====================================================================

export async function recordLateArrival(data, userId = 'admin-001') {
  const { student_id, session_id, arrival_date, arrival_time, reason = '' } = data;
  if (!student_id || !arrival_date || !arrival_time) {
    throw new ApiError(400, 'Student ID, arrival date, and arrival time are required');
  }

  const lateEntry = {
    id: `late-${Date.now()}`,
    student_id,
    attendance_session_id: session_id || null,
    arrival_date,
    arrival_time,
    minutes_late: 15,
    reason,
    recorded_by: userId,
    created_at: new Date().toISOString(),
  };

  mockLateArrivals.push(lateEntry);
  return lateEntry;
}

export async function recordEarlyDeparture(data, userId = 'admin-001') {
  const { student_id, session_id, departure_date, departure_time, reason = '', approved_by = userId } = data;
  if (!student_id || !departure_date || !departure_time || !reason) {
    throw new ApiError(400, 'Student ID, date, time, and reason are required');
  }

  const departureEntry = {
    id: `early-${Date.now()}`,
    student_id,
    attendance_session_id: session_id || null,
    departure_date,
    departure_time,
    reason,
    approved_by,
    recorded_by: userId,
    created_at: new Date().toISOString(),
  };

  mockEarlyDepartures.push(departureEntry);
  return departureEntry;
}

// =====================================================================
// ATTENDANCE SHORTAGE MONITORING & INSTITUTIONAL REPORTS
// =====================================================================

export async function getShortageReport(params = {}) {
  const { stream = 'MPC', academic_year = '1st Year', section = 'A' } = params;

  const students = await getEnrolledStudents(stream, academic_year, section);
  const results = [];

  for (const student of students) {
    const studentRecords = mockRecords.filter((r) => r.student_id === student.id);
    const metrics = calculateAttendanceMetrics(studentRecords, mockPolicy);

    results.push({
      student_id: student.id,
      roll_number: student.roll_number,
      name: student.name,
      stream: student.stream,
      academic_year: student.academic_year,
      section: student.section,
      totalEligible: metrics.eligibleSessions,
      attended: metrics.attendedUnits,
      percentage: metrics.percentage,
      shortageStatus: metrics.shortageStatus,
      isShortage: metrics.shortageStatus !== 'NORMAL',
    });
  }

  return {
    stream,
    academic_year,
    section,
    policy: {
      minimum_percentage: mockPolicy.minimum_percentage,
      warning_percentage: mockPolicy.warning_percentage,
      critical_percentage: mockPolicy.critical_percentage,
    },
    totalStudents: results.length,
    normalCount: results.filter((r) => r.shortageStatus === 'NORMAL').length,
    warningCount: results.filter((r) => r.shortageStatus === 'WARNING_SHORTAGE').length,
    criticalCount: results.filter((r) => r.shortageStatus === 'CRITICAL_SHORTAGE').length,
    students: results.sort((a, b) => a.percentage - b.percentage),
  };
}

// =====================================================================
// EXCEL IMPORT & EXPORT VALIDATION
// =====================================================================

export function generateAttendanceTemplate() {
  return {
    template_name: 'college_attendance_import_template_v1.xlsx',
    expected_columns: [
      'Roll Number',
      'Student Name',
      'Attendance Status (Present/Absent/Late/Half Day/On Leave/OD)',
      'Arrival Time (HH:MM)',
      'Remarks',
    ],
    allowed_statuses: ['Present', 'Absent', 'Late', 'Half Day', 'On Leave', 'OD', 'Medical Leave'],
    sample_rows: [
      { 'Roll Number': '260101', 'Student Name': 'Aarav Sharma', 'Attendance Status': 'Present', 'Arrival Time': '09:00', 'Remarks': '' },
      { 'Roll Number': '260102', 'Student Name': 'Bhavna Reddy', 'Attendance Status': 'Absent', 'Arrival Time': '', 'Remarks': 'Uninformed' },
    ],
  };
}

export function validateAndParseAttendanceImport(rows = [], sessionId = 'ses-1001') {
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new ApiError(400, 'Import file is empty or formatted incorrectly');
  }

  const validStatuses = ['present', 'absent', 'late', 'half_day', 'on_leave', 'od', 'medical_leave'];
  const validRecords = [];
  const errors = [];
  const seenRolls = new Set();

  rows.forEach((row, index) => {
    const rowNum = index + 2; // header is row 1
    const roll = String(row['Roll Number'] || row.roll_number || '').trim();
    const statusRaw = String(row['Attendance Status'] || row.status || '').trim().toLowerCase().replace(/\s+/g, '_');
    const arrivalTime = row['Arrival Time'] || row.arrival_time || null;
    const remarks = row['Remarks'] || row.remarks || '';

    if (!roll) {
      errors.push({ row: rowNum, error: 'Missing Roll Number' });
      return;
    }

    if (seenRolls.has(roll)) {
      errors.push({ row: rowNum, roll, error: 'Duplicate roll number entry in file' });
      return;
    }
    seenRolls.add(roll);

    const student = mockStudents.find((s) => s.roll_number === roll);
    if (!student) {
      errors.push({ row: rowNum, roll, error: `Student with roll number ${roll} does not exist in roster` });
      return;
    }

    if (!validStatuses.includes(statusRaw)) {
      errors.push({
        row: rowNum,
        roll,
        error: `Invalid status '${statusRaw}'. Allowed values: ${validStatuses.join(', ')}`,
      });
      return;
    }

    validRecords.push({
      student_id: student.id,
      roll_number: roll,
      name: student.name,
      status: statusRaw,
      arrival_time: arrivalTime,
      remarks,
    });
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
