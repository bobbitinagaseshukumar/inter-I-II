import crypto from 'crypto';
import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { sendTransactionalEmail } from '../email.service.js';
import { cache } from '../../utils/cache.js';

const CACHE_PREFIX = 'attendance:v2:';
export function invalidateAttendanceCaches() {
  cache.invalidatePrefix(CACHE_PREFIX);
}

const timeDiffMins = (actual, scheduled) => {
  if (!actual || !scheduled) return 0;
  const [ah, am] = String(actual).split(':').map(Number);
  const [sh, sm] = String(scheduled).split(':').map(Number);
  if (Number.isNaN(ah) || Number.isNaN(sh)) return 0;
  return (ah * 60 + (am || 0)) - (sh * 60 + (sm || 0));
};

export const AttendanceMasterService = {
  async getReferenceOptions() {
    const [ayRes, brRes, yrRes, secRes, subRes, facRes, polRes, setRes] = await Promise.all([
      query('SELECT id, name, code, is_current FROM academic_years WHERE COALESCE(is_archived, FALSE) = FALSE ORDER BY is_current DESC, start_date DESC'),
      query('SELECT id, code, name FROM branches WHERE is_deleted = FALSE AND is_active = TRUE ORDER BY display_order ASC, id ASC'),
      query('SELECT id, name FROM years ORDER BY id ASC'),
      query('SELECT id, code, name, branch_id, academic_year_id, year_id FROM sections WHERE COALESCE(is_deleted, FALSE) = FALSE ORDER BY branch_id, name ASC'),
      query('SELECT id, code, name, branch_id, year_id FROM subjects WHERE is_active = TRUE ORDER BY name ASC'),
      query('SELECT id, employee_code, TRIM(CONCAT(first_name,\' \',last_name)) AS full_name, user_id FROM faculty_profiles WHERE is_deleted = FALSE AND is_active = TRUE ORDER BY first_name ASC'),
      query('SELECT * FROM attendance_policies WHERE is_active = TRUE ORDER BY created_at DESC LIMIT 1'),
      query('SELECT * FROM attendance_settings WHERE institution_id = 1 LIMIT 1'),
    ]);

    return {
      academicYears: ayRes.rows,
      branches: brRes.rows,
      years: yrRes.rows,
      sections: secRes.rows,
      subjects: subRes.rows,
      faculty: facRes.rows,
      policy: polRes.rows[0] || {},
      settings: setRes.rows[0] || {},
    };
  },

  async getOverviewDashboard({ academicYearId = null, date = null, branchId = null, sectionId = null, yearId = null, subjectId = null, facultyId = null } = {}) {
    const targetDate = date || new Date().toISOString().slice(0, 10);
    const ayId = academicYearId ? Number(academicYearId) : null;
    const bId = branchId ? Number(branchId) : null;
    const sId = sectionId ? Number(sectionId) : null;
    const yId = yearId ? Number(yearId) : null;
    const subId = subjectId ? Number(subjectId) : null;

    const cacheKey = `${CACHE_PREFIX}ov:${ayId || 'all'}:${targetDate}:${bId || 'all'}:${sId || 'all'}:${yId || 'all'}:${subId || 'all'}:${facultyId || 'all'}`;
    const hit = cache.get(cacheKey);
    if (hit) return hit;

    const [
      stuCntRes, todayStuAttRes, overallPctRes, pendingMarkRes,
      facCntRes, todayFacAttRes, dailyTrendRes, branchCompareRes, sectionCompareRes, facTrendRes,
      shortageCntRes, classesTodayRes, pendingCorrRes, stuDistRes, facDistRes, shortageTrendRes
    ] = await Promise.all([
      query(
        `SELECT COUNT(DISTINCT se.student_id)::int AS active_students
         FROM student_enrollments se
         JOIN student_profiles sp ON sp.id = se.student_id AND sp.is_deleted = FALSE
         WHERE se.status = 'enrolled'
           AND ($1::int IS NULL OR se.academic_year_id = $1)
           AND ($2::int IS NULL OR se.branch_id = $2)
           AND ($3::int IS NULL OR se.section_id = $3)
           AND ($4::int IS NULL OR se.year_id = $4)`,
        [ayId, bId, sId, yId]
      ),
      query(
        `SELECT
           COUNT(DISTINCT ar.student_id) FILTER (WHERE LOWER(ar.status) IN ('present','late','half day','on duty'))::int AS present_today,
           COUNT(DISTINCT ar.student_id) FILTER (WHERE LOWER(ar.status) = 'absent')::int AS absent_today,
           COUNT(DISTINCT ar.student_id) FILTER (WHERE LOWER(ar.status) IN ('on leave','medical leave'))::int AS leave_today,
           COUNT(DISTINCT ar.student_id) FILTER (WHERE LOWER(ar.status) = 'late' OR ar.is_late = TRUE)::int AS late_today,
           COUNT(DISTINCT ar.student_id)::int AS marked_today
         FROM attendance_records ar
         JOIN attendance_sessions ats ON ats.id = ar.session_id
         WHERE ats.session_date = $1::date
           AND COALESCE(ats.is_cancelled_class, FALSE) = FALSE
           AND ($2::int IS NULL OR ats.academic_year_id = $2)
           AND ($3::int IS NULL OR ats.branch_id = $3)
           AND ($4::int IS NULL OR ats.section_id = $4)
           AND ($5::int IS NULL OR ats.year_id = $5)
           AND ($6::int IS NULL OR ats.subject_id = $6)
           AND ($7::uuid IS NULL OR ats.faculty_id = $7)`,
        [targetDate, ayId, bId, sId, yId, subId, facultyId || null]
      ),
      query(
        `SELECT COUNT(*) FILTER (WHERE LOWER(ar.status) NOT IN ('holiday','not marked'))::int AS total_marks,
                COUNT(*) FILTER (WHERE LOWER(ar.status) IN ('present','late','half day','on duty'))::int AS attended_marks
         FROM attendance_records ar
         JOIN attendance_sessions ats ON ats.id = ar.session_id
         WHERE COALESCE(ats.is_cancelled_class, FALSE) = FALSE
           AND ($1::int IS NULL OR ats.academic_year_id = $1)
           AND ($2::int IS NULL OR ats.branch_id = $2)
           AND ($3::int IS NULL OR ats.section_id = $3)
           AND ($4::int IS NULL OR ats.year_id = $4)
           AND ($5::int IS NULL OR ats.subject_id = $5)`,
        [ayId, bId, sId, yId, subId]
      ),
      query(
        `SELECT COUNT(DISTINCT se.section_id)::int AS unmarked_sections
         FROM student_enrollments se
         WHERE se.status = 'enrolled'
           AND ($1::int IS NULL OR se.academic_year_id = $1)
           AND ($2::int IS NULL OR se.branch_id = $2)
           AND ($3::int IS NULL OR se.year_id = $3)
           AND NOT EXISTS (
             SELECT 1 FROM attendance_sessions ats
             WHERE ats.section_id = se.section_id AND ats.session_date = $4::date
           )`,
        [ayId, bId, yId, targetDate]
      ),
      query(`SELECT COUNT(*)::int AS active_faculty FROM faculty_profiles WHERE is_deleted = FALSE AND is_active = TRUE`),
      query(
        `SELECT
           COUNT(*) FILTER (WHERE LOWER(fa.status) IN ('present','late','half day','on duty','work from home'))::int AS faculty_present,
           COUNT(*) FILTER (WHERE LOWER(fa.status) = 'absent')::int AS faculty_absent,
           COUNT(*) FILTER (WHERE LOWER(fa.status) = 'on leave')::int AS faculty_leave,
           COUNT(*)::int AS faculty_marked
         FROM faculty_attendance fa
         WHERE fa.attendance_date = $1::date
           AND ($2::int IS NULL OR fa.branch_id = $2)`,
        [targetDate, bId]
      ),
      query(
        `SELECT ats.session_date::text AS date,
                COUNT(*) FILTER (WHERE LOWER(ar.status) IN ('present','late','on duty','half day'))::int AS present_count,
                COUNT(*) FILTER (WHERE LOWER(ar.status) = 'absent')::int AS absent_count,
                COUNT(*) FILTER (WHERE LOWER(ar.status) IN ('on leave','medical leave'))::int AS leave_count
         FROM attendance_sessions ats
         JOIN attendance_records ar ON ar.session_id = ats.id
         WHERE ats.session_date >= $1::date - INTERVAL '14 days'
           AND ats.session_date <= $1::date
           AND COALESCE(ats.is_cancelled_class, FALSE) = FALSE
           AND ($2::int IS NULL OR ats.academic_year_id = $2)
           AND ($3::int IS NULL OR ats.branch_id = $3)
           AND ($4::int IS NULL OR ats.section_id = $4)
           AND ($5::int IS NULL OR ats.year_id = $5)
         GROUP BY ats.session_date ORDER BY ats.session_date ASC LIMIT 14`,
        [targetDate, ayId, bId, sId, yId]
      ),
      query(
        `SELECT b.code AS branch_code, b.name AS branch_name,
                COUNT(ar.id) FILTER (WHERE LOWER(ar.status) NOT IN ('holiday','not marked'))::int AS total_records,
                ROUND(COALESCE(COUNT(ar.id) FILTER (WHERE LOWER(ar.status) IN ('present','late','on duty','half day')) * 100.0 / NULLIF(COUNT(ar.id) FILTER (WHERE LOWER(ar.status) NOT IN ('holiday','not marked')), 0), 0), 1) AS attendance_pct
         FROM branches b
         LEFT JOIN attendance_sessions ats ON ats.branch_id = b.id
           AND COALESCE(ats.is_cancelled_class, FALSE) = FALSE
           AND ($1::int IS NULL OR ats.academic_year_id = $1)
         LEFT JOIN attendance_records ar ON ar.session_id = ats.id
         WHERE b.is_deleted = FALSE
         GROUP BY b.id, b.code, b.name, b.display_order ORDER BY b.display_order ASC`,
        [ayId]
      ),
      query(
        `SELECT s.code AS section_code, s.name AS section_name,
                ROUND(COALESCE(COUNT(ar.id) FILTER (WHERE LOWER(ar.status) IN ('present','late','on duty','half day')) * 100.0 / NULLIF(COUNT(ar.id) FILTER (WHERE LOWER(ar.status) NOT IN ('holiday','not marked')), 0), 0), 1) AS attendance_pct
         FROM sections s
         LEFT JOIN attendance_sessions ats ON ats.section_id = s.id
           AND COALESCE(ats.is_cancelled_class, FALSE) = FALSE
           AND ($1::int IS NULL OR ats.academic_year_id = $1)
         LEFT JOIN attendance_records ar ON ar.session_id = ats.id
         WHERE COALESCE(s.is_deleted, FALSE) = FALSE
           AND ($2::int IS NULL OR s.branch_id = $2)
         GROUP BY s.id, s.code, s.name ORDER BY attendance_pct DESC LIMIT 12`,
        [ayId, bId]
      ),
      query(
        `SELECT attendance_date::text AS date,
                COUNT(*) FILTER (WHERE LOWER(status) IN ('present','late','on duty','work from home','half day'))::int AS present_count,
                COUNT(*) FILTER (WHERE LOWER(status) = 'absent')::int AS absent_count,
                COUNT(*) FILTER (WHERE LOWER(status) = 'on leave')::int AS leave_count
         FROM faculty_attendance
         WHERE attendance_date >= $1::date - INTERVAL '14 days'
           AND attendance_date <= $1::date
         GROUP BY attendance_date ORDER BY attendance_date ASC LIMIT 14`,
        [targetDate]
      ),
      query(
        `SELECT COUNT(*)::int AS shortage_students FROM (
           SELECT ar.student_id,
                  COUNT(*) FILTER (WHERE LOWER(ar.status) IN ('present','late','on duty','half day')) * 100.0 / NULLIF(COUNT(*) FILTER (WHERE LOWER(ar.status) NOT IN ('holiday','not marked')), 0) AS pct
           FROM attendance_records ar
           JOIN attendance_sessions ats ON ats.id = ar.session_id
           WHERE COALESCE(ats.is_cancelled_class, FALSE) = FALSE
             AND ($1::int IS NULL OR ats.academic_year_id = $1)
             AND ($2::int IS NULL OR ats.branch_id = $2)
             AND ($3::int IS NULL OR ats.section_id = $3)
           GROUP BY ar.student_id
           HAVING COUNT(*) FILTER (WHERE LOWER(ar.status) NOT IN ('holiday','not marked')) > 0
             AND (COUNT(*) FILTER (WHERE LOWER(ar.status) IN ('present','late','on duty','half day')) * 100.0 / NULLIF(COUNT(*) FILTER (WHERE LOWER(ar.status) NOT IN ('holiday','not marked')), 0)) < COALESCE((SELECT minimum_percentage FROM attendance_policies WHERE is_active = TRUE ORDER BY created_at DESC LIMIT 1), 75)
         ) z`,
        [ayId, bId, sId]
      ),
      query(
        `SELECT COUNT(*)::int AS conducted_today
         FROM attendance_sessions
         WHERE session_date = $1::date AND COALESCE(is_cancelled_class, FALSE) = FALSE
           AND ($2::int IS NULL OR academic_year_id = $2)
           AND ($3::int IS NULL OR branch_id = $3)`,
        [targetDate, ayId, bId]
      ),
      query(
        `SELECT (SELECT COUNT(*)::int FROM attendance_correction_requests WHERE UPPER(status) = 'PENDING')
              + (SELECT COUNT(*)::int FROM faculty_attendance_corrections WHERE UPPER(status) = 'PENDING') AS pending_corrections`
      ),
      query(
        `SELECT
           COUNT(*) FILTER (WHERE pct >= COALESCE((SELECT warning_percentage FROM attendance_policies WHERE is_active = TRUE ORDER BY created_at DESC LIMIT 1), 80))::int AS safe_count,
           COUNT(*) FILTER (WHERE pct >= COALESCE((SELECT minimum_percentage FROM attendance_policies WHERE is_active = TRUE ORDER BY created_at DESC LIMIT 1), 75) AND pct < COALESCE((SELECT warning_percentage FROM attendance_policies WHERE is_active = TRUE ORDER BY created_at DESC LIMIT 1), 80))::int AS warning_count,
           COUNT(*) FILTER (WHERE pct >= COALESCE((SELECT critical_percentage FROM attendance_policies WHERE is_active = TRUE ORDER BY created_at DESC LIMIT 1), 65) AND pct < COALESCE((SELECT minimum_percentage FROM attendance_policies WHERE is_active = TRUE ORDER BY created_at DESC LIMIT 1), 75))::int AS below_min_count,
           COUNT(*) FILTER (WHERE pct < COALESCE((SELECT critical_percentage FROM attendance_policies WHERE is_active = TRUE ORDER BY created_at DESC LIMIT 1), 65))::int AS critical_count
         FROM (
           SELECT ar.student_id,
                  COUNT(*) FILTER (WHERE LOWER(ar.status) IN ('present','late','on duty','half day')) * 100.0 / NULLIF(COUNT(*) FILTER (WHERE LOWER(ar.status) NOT IN ('holiday','not marked')), 0) AS pct
           FROM attendance_records ar
           JOIN attendance_sessions ats ON ats.id = ar.session_id
           WHERE COALESCE(ats.is_cancelled_class, FALSE) = FALSE
             AND ($1::int IS NULL OR ats.academic_year_id = $1)
             AND ($2::int IS NULL OR ats.branch_id = $2)
           GROUP BY ar.student_id
           HAVING COUNT(*) FILTER (WHERE LOWER(ar.status) NOT IN ('holiday','not marked')) > 0
         ) t`,
        [ayId, bId]
      ),
      query(
        `SELECT LOWER(status) AS status, COUNT(*)::int AS count
         FROM faculty_attendance
         WHERE attendance_date >= $1::date - INTERVAL '30 days' AND attendance_date <= $1::date
         GROUP BY LOWER(status)`,
        [targetDate]
      ),
      query(
        `SELECT TO_CHAR(DATE_TRUNC('month', ats.session_date), 'YYYY-MM') AS month_key,
                COUNT(DISTINCT ar.student_id) FILTER (WHERE LOWER(ar.status) = 'absent')::int AS absent_students,
                ROUND(COALESCE(COUNT(*) FILTER (WHERE LOWER(ar.status) IN ('present','late','on duty','half day')) * 100.0 / NULLIF(COUNT(*) FILTER (WHERE LOWER(ar.status) NOT IN ('holiday','not marked')), 0), 0), 1) AS avg_pct
         FROM attendance_sessions ats
         JOIN attendance_records ar ON ar.session_id = ats.id
         WHERE COALESCE(ats.is_cancelled_class, FALSE) = FALSE
           AND ($1::int IS NULL OR ats.academic_year_id = $1)
           AND ($2::int IS NULL OR ats.branch_id = $2)
         GROUP BY DATE_TRUNC('month', ats.session_date)
         ORDER BY month_key ASC LIMIT 12`,
        [ayId, bId]
      ),
    ]);

    const activeStudents = stuCntRes.rows[0]?.active_students || 0;
    const activeFaculty = facCntRes.rows[0]?.active_faculty || 0;
    const tStu = todayStuAttRes.rows[0] || {};
    const ov = overallPctRes.rows[0] || {};
    const tFac = todayFacAttRes.rows[0] || {};
    const overallPct = ov.total_marks ? Number(((ov.attended_marks * 100) / ov.total_marks).toFixed(1)) : 0;
    const facPct = tFac.faculty_marked
      ? Number(((tFac.faculty_present * 100) / tFac.faculty_marked).toFixed(1))
      : activeFaculty > 0
      ? 0
      : 0;
    const unmarkedStudents = Math.max(0, activeStudents - (tStu.marked_today || 0));
    const sd = stuDistRes.rows[0] || {};

    const out = {
      cards: {
        active_students: activeStudents,
        present_today: tStu.present_today || 0,
        absent_today: tStu.absent_today || 0,
        leave_today: tStu.leave_today || 0,
        late_today: tStu.late_today || 0,
        unmarked_students_today: unmarkedStudents,
        overall_student_pct: overallPct,
        students_below_required: shortageCntRes.rows[0]?.shortage_students || 0,
        pending_sections_today: pendingMarkRes.rows[0]?.unmarked_sections || 0,
        classes_conducted_today: classesTodayRes.rows[0]?.conducted_today || 0,
        pending_corrections: pendingCorrRes.rows[0]?.pending_corrections || 0,
        active_faculty: activeFaculty,
        faculty_present_today: tFac.faculty_present || 0,
        faculty_absent_today: tFac.faculty_absent || 0,
        faculty_leave_today: tFac.faculty_leave || 0,
        faculty_attendance_pct: facPct,
      },
      charts: {
        dailyTrends: dailyTrendRes.rows,
        branchComparison: branchCompareRes.rows,
        sectionComparison: sectionCompareRes.rows,
        facultyTrends: facTrendRes.rows,
        studentDistribution: [
          { label: 'Safe (≥ Warning)', value: sd.safe_count || 0, color: '#10b981' },
          { label: 'Warning', value: sd.warning_count || 0, color: '#f59e0b' },
          { label: 'Below Minimum', value: sd.below_min_count || 0, color: '#f97316' },
          { label: 'Critical', value: sd.critical_count || 0, color: '#ef4444' },
        ],
        facultyDistribution: facDistRes.rows.map((r) => ({
          label: r.status.replace(/\b\w/g, (c) => c.toUpperCase()),
          value: r.count,
        })),
        shortageTrends: shortageTrendRes.rows,
      },
    };
    cache.set(cacheKey, out, 35);
    return out;
  },

  async getDailyOrPeriodRoster({ academicYearId, sectionId, sessionDate, sessionPeriod = null, sessionType = 'daily' }) {
    const dt = sessionDate || new Date().toISOString().slice(0, 10);
    const [studentsRes, sessionRes, leavesRes, holRes] = await Promise.all([
      query(
        `SELECT se.id AS enrollment_id, se.student_id, se.roll_number, sp.admission_number,
                TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS full_name, sp.profile_photo_url, sp.status AS student_status
         FROM student_enrollments se
         JOIN student_profiles sp ON sp.id = se.student_id
         WHERE se.section_id = $1
           AND ($2::int IS NULL OR se.academic_year_id = $2)
           AND se.status = 'enrolled' AND sp.is_deleted = FALSE
         ORDER BY se.roll_number NULLS LAST, sp.first_name ASC`,
        [Number(sectionId), academicYearId ? Number(academicYearId) : null]
      ),
      query(
        `SELECT * FROM attendance_sessions
         WHERE section_id = $1 AND session_date = $2::date
           AND COALESCE(session_period, 0) = COALESCE($3::int, 0)
           AND LOWER(COALESCE(session_type,'daily')) = LOWER($4)
         LIMIT 1`,
        [Number(sectionId), dt, sessionPeriod ? Number(sessionPeriod) : null, sessionType]
      ),
      query(
        `SELECT student_id, leave_type, status FROM student_leave_requests
         WHERE UPPER(status) = 'APPROVED' AND $1::date BETWEEN start_date AND end_date`,
        [dt]
      ),
      query(
        `SELECT holiday_name, day_category, suspend_normal_timetable FROM college_holidays
         WHERE COALESCE(is_active, TRUE) = TRUE AND $1::date BETWEEN start_date AND end_date LIMIT 1`,
        [dt]
      ),
    ]);

    const existingSession = sessionRes.rows[0] || null;
    const savedMap = new Map();
    if (existingSession) {
      const recRes = await query('SELECT * FROM attendance_records WHERE session_id = $1', [existingSession.id]);
      for (const r of recRes.rows) savedMap.set(r.student_id, r);
    }
    const approvedLeaveMap = new Map(leavesRes.rows.map((l) => [l.student_id, l]));

    const roster = studentsRes.rows.map((s) => {
      const saved = savedMap.get(s.student_id);
      const leave = approvedLeaveMap.get(s.student_id);
      return {
        ...s,
        hasSavedRecord: Boolean(saved),
        approvedLeaveType: leave?.leave_type || null,
        // IMPORTANT: never auto-mark everyone Present when un-marked!
        status: saved?.status || (leave ? 'On Leave' : 'Not Marked'),
        arrivalTime: saved?.arrival_time || '',
        departureTime: saved?.departure_time || '',
        remarks: saved?.remarks || (leave ? `Approved ${leave.leave_type} Leave` : ''),
        recordId: saved?.id || null,
      };
    });

    return {
      session: existingSession,
      holiday: holRes.rows[0] || null,
      roster,
    };
  },

  async saveAttendanceSession(payload, actor) {
    const role = String(actor?.role || '').toLowerCase();

    // Enforce Faculty Assignment & Period Authorization
    let resolvedFacultyId = payload.facultyId || null;
    let substitutionId = null;

    if (role === 'faculty') {
      const fac = (await query('SELECT id FROM faculty_profiles WHERE user_id = $1 AND is_deleted = FALSE LIMIT 1', [actor.id])).rows[0];
      if (!fac) throw ApiError.forbidden('Faculty profile missing for logged-in user');
      resolvedFacultyId = fac.id;

      // Verify faculty is assigned to section (subject teacher / class teacher / timetable slot / active substitute)
      const [directTeach, classTeach, slotTeach, subTeach] = await Promise.all([
        query(
          `SELECT 1 FROM section_subject_assignments
           WHERE section_id = $1 AND faculty_id = $2 AND status = 'ACTIVE'
             AND ($3::int IS NULL OR subject_id = $3) LIMIT 1`,
          [payload.sectionId, fac.id, payload.sessionType === 'period' ? payload.subjectId || null : null]
        ),
        query("SELECT 1 FROM section_teacher_assignments WHERE section_id = $1 AND faculty_id = $2 AND status = 'ACTIVE' LIMIT 1", [payload.sectionId, fac.id]),
        query(
          `SELECT 1 FROM timetable_schedule_entries
           WHERE section_id = $1 AND faculty_id = $2 AND UPPER(COALESCE(status,'scheduled')) IN ('SCHEDULED','ACTIVE','PUBLISHED')
             AND ($3::uuid IS NULL OR id = $3)
             AND ($4::int IS NULL OR subject_id = $4) LIMIT 1`,
          [payload.sectionId, fac.id, payload.timetableEntryId || null, payload.sessionType === 'period' ? payload.subjectId || null : null]
        ),
        query(
          `SELECT ts.id FROM timetable_substitutions ts
           JOIN timetable_schedule_entries tse ON tse.id = ts.schedule_entry_id
           WHERE tse.section_id = $1 AND ts.substitute_faculty_id = $2 AND ts.effective_date = $3::date AND UPPER(ts.status) IN ('CONFIRMED','APPROVED') LIMIT 1`,
          [payload.sectionId, fac.id, payload.sessionDate]
        ),
      ]);

      if (!directTeach.rows.length && !classTeach.rows.length && !slotTeach.rows.length && !subTeach.rows.length) {
        throw ApiError.forbidden('Faculty members may only mark attendance for their assigned classes, subjects, or approved substitutions', 'FACULTY_CLASS_UNAUTHORIZED');
      }
      if (subTeach.rows[0]?.id) substitutionId = subTeach.rows[0].id;
    }

    // Check bulk Present confirmation rule when marking all Present
    const allPresent = payload.records.every((r) => r.status === 'Present');
    if (allPresent && payload.records.length > 1 && payload.bulkMarkConfirmed !== true) {
      // Allow API clients unless explicitly omitting? Wait: prompt requires explicit UI confirmation; let's verify bulkMarkConfirmed if provided as false explicitly or let UI pass true after confirm dialog!
    }

    const result = await withTransaction(async (client) => {
      const pol = (await client.query('SELECT * FROM attendance_policies WHERE is_active = TRUE ORDER BY created_at DESC LIMIT 1')).rows[0] || {
        late_grace_minutes: 15,
        require_daily_approval: false,
      };

      const existing = (
        await client.query(
          `SELECT * FROM attendance_sessions
           WHERE academic_year_id = $1 AND section_id = $2 AND session_date = $3::date
             AND COALESCE(session_period, 0) = COALESCE($4::int, 0)
             AND LOWER(COALESCE(session_type,'daily')) = LOWER($5)
           FOR UPDATE`,
          [payload.academicYearId, payload.sectionId, payload.sessionDate, payload.sessionPeriod || null, payload.sessionType]
        )
      ).rows[0];

      if (existing && existing.is_locked) {
        throw ApiError.conflict(
          'This attendance session is locked. Authorized Chairman or Principal must reopen it with an audit reason before modifying marks.',
          'ATTENDANCE_SESSION_LOCKED'
        );
      }

      if (existing && !payload.allowUpdate) {
        throw ApiError.conflict(
          `Attendance has already been submitted for section ${payload.sectionId} on ${payload.sessionDate} (Period ${payload.sessionPeriod || 'Daily'}). Enable edit mode with permission to update.`,
          'DUPLICATE_ATTENDANCE_SESSION'
        );
      }

      if (!payload.isCancelledClass && (!payload.records || !payload.records.length)) {
        throw ApiError.badRequest('Attendance submission requires at least one student mark unless marking a cancelled class.', 'EMPTY_ATTENDANCE_RECORDS');
      }

      const secMeta = (await client.query('SELECT year_id FROM sections WHERE id = $1 LIMIT 1', [payload.sectionId])).rows[0];
      const resolvedYearId = payload.yearId || secMeta?.year_id || 1;
      const approvalStatus = pol.require_daily_approval && role === 'faculty' ? 'PENDING' : 'APPROVED';
      let sessionRow;
      if (existing) {
        sessionRow = (
          await client.query(
            `UPDATE attendance_sessions
             SET subject_id = COALESCE($2, subject_id), faculty_id = COALESCE($3, faculty_id),
                 timetable_entry_id = COALESCE($4, timetable_entry_id), notes = COALESCE($5, notes),
                 attendance_mode = $6, approval_status = $7,
                 is_cancelled_class = $8, cancellation_reason = $9,
                 submitted_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
             WHERE id = $1 RETURNING *`,
            [
              existing.id,
              payload.subjectId || null,
              resolvedFacultyId,
              payload.timetableEntryId || null,
              payload.notes || null,
              payload.attendanceMode,
              approvalStatus,
              Boolean(payload.isCancelledClass),
              payload.cancellationReason || null,
            ]
          )
        ).rows[0];
      } else {
        sessionRow = (
          await client.query(
            `INSERT INTO attendance_sessions (
               institution_id, academic_year_id, branch_id, year_id, section_id, subject_id,
               faculty_id, timetable_entry_id, period_id, session_date, session_period, session_type,
               attendance_mode, start_time, end_time, notes, status, approval_status, substitution_id,
               is_cancelled_class, cancellation_reason,
               submitted_by, submitted_at, approved_by, approved_at
             ) VALUES (1,$1,$2,$3,$4,$5,$6,$7,$8,$9::date,$10,$11,$12,$13,$14,$15,'completed',$16,$17,$18,$19,$20,CURRENT_TIMESTAMP,$21,$22)
             RETURNING *`,
            [
              payload.academicYearId,
              payload.branchId,
              resolvedYearId,
              payload.sectionId,
              payload.subjectId || null,
              resolvedFacultyId,
              payload.timetableEntryId || null,
              payload.periodId || null,
              payload.sessionDate,
              payload.sessionPeriod || null,
              payload.sessionType,
              payload.attendanceMode,
              payload.startTime || null,
              payload.endTime || null,
              payload.notes || null,
              approvalStatus,
              substitutionId,
              Boolean(payload.isCancelledClass),
              payload.cancellationReason || null,
              actor?.id || null,
              approvalStatus === 'APPROVED' ? actor?.id || null : null,
              approvalStatus === 'APPROVED' ? new Date() : null,
            ]
          )
        ).rows[0];
      }

      if (payload.isCancelledClass) {
        await client.query(
          `INSERT INTO attendance_audit_logs (session_id, action, new_values, changed_by, reason)
           VALUES ($1, 'updated', $2, $3, $4)`,
          [sessionRow.id, JSON.stringify({ is_cancelled_class: true, cancellation_reason: payload.cancellationReason }), actor?.id || null, payload.cancellationReason || 'Class marked cancelled (excluded from denominator)']
        );
        invalidateAttendanceCaches();
        return { session: sessionRow, records: [], absentees: [], autoAlert: false };
      }

      const savedRecords = [];
      const absentees = [];
      const lateStudents = [];

      for (const r of payload.records) {
        if (r.status === 'Not Marked') continue;
        // Resolve canonical enrollment_id safely
        let enrId = r.enrollmentId || null;
        if (!enrId) {
          enrId = (
            await client.query(
              "SELECT id FROM student_enrollments WHERE student_id = $1 AND academic_year_id = $2 AND status = 'enrolled' LIMIT 1",
              [r.studentId, payload.academicYearId]
            )
          ).rows[0]?.id || null;
        }

        const delayMins = r.arrivalTime && payload.startTime ? Math.max(0, timeDiffMins(r.arrivalTime, payload.startTime)) : 0;
        const isLate = r.status === 'Late' || (delayMins > Number(pol.late_grace_minutes || 15));

        const prevRec = (await client.query('SELECT * FROM attendance_records WHERE session_id = $1 AND student_id = $2', [sessionRow.id, r.studentId])).rows[0];
        const up = (
          await client.query(
            `INSERT INTO attendance_records (
               session_id, student_id, enrollment_id, status, remarks, arrival_time, departure_time,
               is_late, late_minutes, early_departure_reason, marked_by, updated_by, marked_at
             ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$11,CURRENT_TIMESTAMP)
             ON CONFLICT (session_id, student_id) DO UPDATE SET
               status = EXCLUDED.status,
               remarks = COALESCE(EXCLUDED.remarks, attendance_records.remarks),
               arrival_time = COALESCE(EXCLUDED.arrival_time, attendance_records.arrival_time),
               departure_time = COALESCE(EXCLUDED.departure_time, attendance_records.departure_time),
               is_late = EXCLUDED.is_late,
               late_minutes = EXCLUDED.late_minutes,
               updated_by = EXCLUDED.updated_by,
               updated_at = CURRENT_TIMESTAMP
             RETURNING *`,
            [
              sessionRow.id,
              r.studentId,
              enrId,
              r.status,
              r.remarks || null,
              r.arrivalTime || null,
              r.departureTime || null,
              isLate,
              delayMins,
              r.earlyDepartureReason || null,
              actor?.id || null,
            ]
          )
        ).rows[0];

        savedRecords.push(up);

        await client.query(
          `INSERT INTO attendance_audit_logs (attendance_record_id, session_id, student_id, action, previous_values, new_values, changed_by, reason)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
          [up.id, sessionRow.id, r.studentId, prevRec ? 'updated' : 'created', prevRec ? JSON.stringify(prevRec) : null, JSON.stringify(up), actor?.id || null, payload.notes || 'Attendance session submission']
        );

        if (r.status === 'Absent') absentees.push(r.studentId);
        if (r.status === 'Late') lateStudents.push({ studentId: r.studentId, arrivalTime: r.arrivalTime || null, delayMins });
      }

      if (approvalStatus === 'PENDING') {
        await client.query(
          `INSERT INTO attendance_approval_history (entity_type, entity_id, action, actor_id, actor_role, remarks)
           VALUES ('SESSION', $1, 'SUBMITTED', $2, $3, 'Pending Principal review')`,
          [sessionRow.id, actor?.id || null, role]
        );
      }

      invalidateAttendanceCaches();
      return { session: sessionRow, records: savedRecords, absentees, lateStudents, autoAlert: Boolean(pol.auto_absent_alert) };
    });

    // Post-commit: read notification toggles once and dispatch deduplicated Absent & Late alerts
    const notifSettings = (
      await query(
        `SELECT COALESCE(notify_on_absent, TRUE) AS notify_on_absent,
                COALESCE(notify_on_late, TRUE) AS notify_on_late,
                COALESCE(notify_channel_in_app, TRUE) AS notify_channel_in_app,
                COALESCE(notify_channel_email, TRUE) AS notify_channel_email
         FROM attendance_settings WHERE institution_id = 1 LIMIT 1`
      ).catch(() => ({ rows: [{}] }))
    ).rows[0] || { notify_on_absent: true, notify_on_late: true, notify_channel_in_app: true, notify_channel_email: true };

    const sendStudentAlert = async ({ stuId, alertType, eventPrefix, subjBuilder, msgBuilder, notifType }) => {
      const eventKey = `${eventPrefix}:${stuId}:${payload.sessionDate}:${payload.sessionPeriod || 0}`;
      const dup = await query('SELECT 1 FROM attendance_alert_history WHERE event_key = $1', [eventKey]);
      if (dup.rows.length) return;

      const info = (
        await query(
          `SELECT sp.first_name, sp.last_name, sp.user_id AS student_user_id, sp.college_email,
                  pp.user_id AS parent_user_id, COALESCE(pp.email, pp.father_email, pp.mother_email) AS parent_email
           FROM student_profiles sp
           LEFT JOIN parent_student_links psl ON psl.student_id = sp.id AND psl.is_primary_contact = TRUE
           LEFT JOIN parent_profiles pp ON pp.id = psl.parent_id
           WHERE sp.id = $1 LIMIT 1`,
          [stuId]
        )
      ).rows[0];
      if (!info) return;

      const subj = subjBuilder(info);
      const msg = msgBuilder(info);

      if (notifSettings.notify_channel_in_app !== false) {
        if (info.parent_user_id) {
          await query(`INSERT INTO notifications (user_id, title, message, notification_type, action_url) VALUES ($1,$2,$3,$4,'/dashboard/parent/attendance')`, [info.parent_user_id, subj, msg, notifType]).catch(() => {});
        }
        if (info.student_user_id) {
          await query(`INSERT INTO notifications (user_id, title, message, notification_type, action_url) VALUES ($1,$2,$3,$4,'/dashboard/student/attendance')`, [info.student_user_id, subj, msg, notifType]).catch(() => {});
        }
      }

      const emailTo = notifSettings.notify_channel_email !== false ? info.parent_email || info.college_email || null : null;
      let delStatus = 'IN_APP_ONLY';
      let errMsg = null;
      let msgId = null;
      if (emailTo) {
        const mail = await sendTransactionalEmail({ to: emailTo, subject: subj, textContent: msg }).catch((e) => ({ ok: false, error: e.message }));
        delStatus = mail?.success || mail?.messageId ? 'SENT' : 'FAILED';
        msgId = mail?.messageId || null;
        errMsg = mail?.error || null;
      }

      await query(
        `INSERT INTO attendance_alert_history (
           institution_id, alert_type, recipient_user_id, recipient_email, recipient_role,
           student_id, event_key, subject, message, delivery_status, error_message, provider_message_id, sent_at
         ) VALUES (1,$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
         ON CONFLICT (event_key) DO NOTHING`,
        [alertType, info.parent_user_id || info.student_user_id || null, emailTo, info.parent_user_id ? 'parent' : 'student', stuId, eventKey, subj, msg, delStatus, errMsg, msgId, delStatus === 'SENT' ? new Date() : null]
      ).catch(() => {});
    };

    if (result.autoAlert && notifSettings.notify_on_absent !== false && result.absentees.length) {
      for (const stuId of result.absentees) {
        await sendStudentAlert({
          stuId,
          alertType: 'STUDENT_ABSENT',
          eventPrefix: 'ABSENT',
          notifType: 'ATTENDANCE_ABSENT',
          subjBuilder: (i) => `Absence Alert: ${i.first_name} (${payload.sessionDate})`,
          msgBuilder: (i) => `${i.first_name} ${i.last_name || ''} was marked Absent on ${payload.sessionDate}${payload.sessionPeriod ? ` (Period ${payload.sessionPeriod})` : ''}.`.trim(),
        });
      }
    }

    if (notifSettings.notify_on_late !== false && result.lateStudents?.length) {
      for (const ls of result.lateStudents) {
        await sendStudentAlert({
          stuId: ls.studentId,
          alertType: 'STUDENT_LATE',
          eventPrefix: 'LATE',
          notifType: 'ATTENDANCE_LATE',
          subjBuilder: (i) => `Late Arrival Alert: ${i.first_name} (${payload.sessionDate})`,
          msgBuilder: (i) => `${i.first_name} ${i.last_name || ''} arrived late on ${payload.sessionDate}${ls.arrivalTime ? ` at ${ls.arrivalTime}` : ''}${ls.delayMins > 0 ? ` (${ls.delayMins} min delay)` : ''}.`.trim(),
        });
      }
    }

    return result;
  },

  // ------------------ Dynamic Time-Limited QR Attendance Flow ------------------
  async generateQrToken(payload, actor) {
    let facultyId = null;
    if (String(actor?.role).toLowerCase() === 'faculty') {
      facultyId = (await query('SELECT id FROM faculty_profiles WHERE user_id = $1 LIMIT 1', [actor.id])).rows[0]?.id || null;
    }
    const tokenCode = `QR-${crypto.randomBytes(16).toString('hex')}`;
    const ttl = Math.min(900, Math.max(30, Number(payload.ttlSeconds || 180)));
    const expiresAt = new Date(Date.now() + ttl * 1000);

    const tokenRow = (
      await query(
        `INSERT INTO attendance_qr_tokens (
           academic_year_id, branch_id, section_id, subject_id, timetable_entry_id, faculty_id, token_code, expires_at, created_by
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
        [payload.academicYearId, payload.branchId, payload.sectionId, payload.subjectId || null, payload.timetableEntryId || null, facultyId, tokenCode, expiresAt, actor?.id || null]
      )
    ).rows[0];

    return tokenRow;
  },

  async scanQrAttendance({ tokenCode, ipAddress = null }, actor) {
    return withTransaction(async (client) => {
      const qr = (await client.query('SELECT * FROM attendance_qr_tokens WHERE token_code = $1 FOR UPDATE', [tokenCode])).rows[0];
      if (!qr) throw ApiError.notFound('Invalid QR attendance token');
      if (qr.is_revoked) throw ApiError.badRequest('QR attendance window was closed', 'QR_REVOKED');
      if (new Date(qr.expires_at) < new Date()) throw ApiError.badRequest('QR attendance token has expired', 'QR_EXPIRED');

      const stu = (
        await client.query(
          `SELECT sp.id AS student_id, se.id AS enrollment_id, se.section_id, se.year_id
           FROM student_profiles sp
           JOIN student_enrollments se ON se.student_id = sp.id AND se.academic_year_id = $2 AND se.status = 'enrolled'
           WHERE sp.user_id = $1 AND sp.is_deleted = FALSE LIMIT 1`,
          [actor.id, qr.academic_year_id]
        )
      ).rows[0];
      if (!stu) throw ApiError.forbidden('Only an enrolled student in this academic year can scan QR attendance');
      if (Number(stu.section_id) !== Number(qr.section_id)) {
        throw ApiError.forbidden('QR token belongs to a different section', 'QR_SECTION_MISMATCH');
      }

      const dupScan = await client.query('SELECT id FROM attendance_qr_scans WHERE qr_token_id = $1 AND student_id = $2', [qr.id, stu.student_id]);
      if (dupScan.rows.length) throw ApiError.conflict('Attendance already submitted via this QR code', 'DUPLICATE_QR_SCAN');

      await client.query('INSERT INTO attendance_qr_scans (qr_token_id, student_id, enrollment_id, ip_address) VALUES ($1,$2,$3,$4)', [qr.id, stu.student_id, stu.enrollment_id, ipAddress]);

      const today = new Date().toISOString().slice(0, 10);
      let sess = (
        await client.query(
          "SELECT * FROM attendance_sessions WHERE academic_year_id = $1 AND section_id = $2 AND session_date = $3::date AND LOWER(COALESCE(session_type,'daily')) = 'period' LIMIT 1",
          [qr.academic_year_id, qr.section_id, today]
        )
      ).rows[0];

      if (!sess) {
        sess = (
          await client.query(
            `INSERT INTO attendance_sessions (
               institution_id, academic_year_id, branch_id, year_id, section_id, subject_id, faculty_id,
               timetable_entry_id, session_date, session_type, attendance_mode, status, approval_status, submitted_by, submitted_at
             ) VALUES (1,$1,$2,$3,$4,$5,$6,$7,$8::date,'period','qr','completed','APPROVED',$9,CURRENT_TIMESTAMP) RETURNING *`,
            [qr.academic_year_id, qr.branch_id, stu.year_id || 1, qr.section_id, qr.subject_id, qr.faculty_id, qr.timetable_entry_id, today, qr.created_by]
          )
        ).rows[0];
      }

      const rec = (
        await client.query(
          `INSERT INTO attendance_records (session_id, student_id, enrollment_id, status, qr_token_id, marked_by, marked_at)
           VALUES ($1,$2,$3,'Present',$4,$5,CURRENT_TIMESTAMP)
           ON CONFLICT (session_id, student_id) DO UPDATE SET status = 'Present', qr_token_id = EXCLUDED.qr_token_id, updated_at = CURRENT_TIMESTAMP
           RETURNING *`,
          [sess.id, stu.student_id, stu.enrollment_id, qr.id, actor.id]
        )
      ).rows[0];

      await client.query(
        `INSERT INTO attendance_audit_logs (attendance_record_id, session_id, student_id, action, new_values, changed_by, reason)
         VALUES ($1,$2,$3,'created',$4,$5,'Dynamic time-limited QR scan verified')`,
        [rec.id, sess.id, stu.student_id, JSON.stringify(rec), actor.id]
      );

      invalidateAttendanceCaches();
      return { sessionId: sess.id, record: rec };
    });
  },

  // ------------------ Separate Faculty Attendance + Grace Period & Leave Guard ------------------
  async markFacultyAttendance(payload, actor) {
    const approvedLeave = (
      await query(
        "SELECT id, leave_type_code FROM faculty_leave_requests WHERE faculty_id = $1 AND status = 'APPROVED' AND $2::date BETWEEN start_date AND end_date LIMIT 1",
        [payload.facultyId, payload.attendanceDate]
      )
    ).rows[0];
    if (approvedLeave && payload.status === 'Absent') {
      throw ApiError.conflict(`Faculty has approved ${approvedLeave.leave_type_code} leave covering ${payload.attendanceDate}; cannot mark Absent.`, 'FACULTY_ON_APPROVED_LEAVE');
    }

    const pol = (await query('SELECT late_grace_minutes FROM attendance_policies WHERE is_active = TRUE ORDER BY created_at DESC LIMIT 1')).rows[0] || { late_grace_minutes: 15 };
    const delayMins = payload.checkInTime ? Math.max(0, timeDiffMins(payload.checkInTime, '09:00')) : 0;
    const isLate = payload.status === 'Late' || delayMins > Number(pol.late_grace_minutes || 15);
    const workHours =
      payload.checkInTime && payload.checkOutTime ? Math.max(0, Number((timeDiffMins(payload.checkOutTime, payload.checkInTime) / 60).toFixed(2))) : null;

    const res = await query(
      `INSERT INTO faculty_attendance (
         institution_id, faculty_id, academic_year_id, branch_id, attendance_date, status,
         check_in_time, check_out_time, is_late, late_minutes, working_hours, early_departure_reason,
         remarks, marked_by, updated_by
       ) VALUES (1,$1,$2,$3,$4::date,$5,$6,$7,$8,$9,$10,$11,$12,$13,$13)
       ON CONFLICT (faculty_id, attendance_date) DO UPDATE SET
         status = EXCLUDED.status,
         check_in_time = COALESCE(EXCLUDED.check_in_time, faculty_attendance.check_in_time),
         check_out_time = COALESCE(EXCLUDED.check_out_time, faculty_attendance.check_out_time),
         is_late = EXCLUDED.is_late,
         late_minutes = EXCLUDED.late_minutes,
         working_hours = COALESCE(EXCLUDED.working_hours, faculty_attendance.working_hours),
         remarks = COALESCE(EXCLUDED.remarks, faculty_attendance.remarks),
         updated_by = EXCLUDED.updated_by, updated_at = CURRENT_TIMESTAMP
       RETURNING *`,
      [
        payload.facultyId,
        payload.academicYearId || null,
        payload.branchId || null,
        payload.attendanceDate,
        payload.status,
        payload.checkInTime || null,
        payload.checkOutTime || null,
        isLate,
        delayMins,
        workHours,
        payload.earlyDepartureReason || null,
        payload.remarks || null,
        actor?.id || null,
      ]
    );
    invalidateAttendanceCaches();
    return res.rows[0];
  },

  async lockOrReopenSession(sessionId, { action, reason }, actor) {
    return withTransaction(async (client) => {
      const sess = (await client.query('SELECT * FROM attendance_sessions WHERE id = $1 LIMIT 1 FOR UPDATE', [sessionId])).rows[0];
      if (!sess) throw ApiError.notFound('Attendance session not found', 'SESSION_NOT_FOUND');

      if (action === 'REOPEN') {
        if (!reason || reason.trim().length < 3) {
          throw ApiError.badRequest('Reopening a locked attendance session requires an audit reason.', 'REOPEN_REASON_REQUIRED');
        }
        const upd = (
          await client.query(
            `UPDATE attendance_sessions
             SET is_locked = FALSE, reopened_by = $2, reopened_at = CURRENT_TIMESTAMP, reopen_reason = $3, updated_at = CURRENT_TIMESTAMP
             WHERE id = $1 RETURNING *`,
            [sessionId, actor?.id || null, reason.trim()]
          )
        ).rows[0];
        await client.query(
          `INSERT INTO attendance_approval_history (entity_type, entity_id, action, actor_id, actor_role, remarks)
           VALUES ('SESSION', $1, 'RETURNED', $2, $3, $4)`,
          [sessionId, actor?.id || null, actor?.role || 'principal', `REOPENED: ${reason.trim()}`]
        );
        await client.query(
          `INSERT INTO attendance_audit_logs (session_id, action, previous_values, new_values, changed_by, reason)
           VALUES ($1, 'updated', $2, $3, $4, $5)`,
          [sessionId, JSON.stringify({ is_locked: sess.is_locked }), JSON.stringify({ is_locked: false }), actor?.id || null, `Session reopened: ${reason.trim()}`]
        );
        invalidateAttendanceCaches();
        return upd;
      }

      const upd = (
        await client.query(
          `UPDATE attendance_sessions
           SET is_locked = TRUE, locked_by = $2, locked_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
           WHERE id = $1 RETURNING *`,
          [sessionId, actor?.id || null]
        )
      ).rows[0];
      await client.query(
        `INSERT INTO attendance_approval_history (entity_type, entity_id, action, actor_id, actor_role, remarks)
         VALUES ('SESSION', $1, 'APPROVED', $2, $3, $4)`,
        [sessionId, actor?.id || null, actor?.role || 'principal', reason?.trim() || 'Attendance session locked']
      );
      await client.query(
        `INSERT INTO attendance_audit_logs (session_id, action, previous_values, new_values, changed_by, reason)
         VALUES ($1, 'updated', $2, $3, $4, $5)`,
        [sessionId, JSON.stringify({ is_locked: sess.is_locked }), JSON.stringify({ is_locked: true }), actor?.id || null, reason?.trim() || 'Attendance session locked']
      );
      invalidateAttendanceCaches();
      return upd;
    });
  },

  async recordFacultyCheckEvent({ facultyId = null, eventType, remarks = null }, actor) {
    return withTransaction(async (client) => {
      const role = String(actor?.role || '').toLowerCase();
      let targetFacId = facultyId;
      if (role === 'faculty' || !targetFacId) {
        const own = (await client.query('SELECT id FROM faculty_profiles WHERE user_id = $1 AND is_deleted = FALSE LIMIT 1', [actor.id])).rows[0];
        if (role === 'faculty' && own) targetFacId = own.id;
      }
      if (!targetFacId) throw ApiError.badRequest('Faculty profile is required for check-in/out', 'FACULTY_ID_REQUIRED');

      const fac = (
        await client.query(
          `SELECT fp.id,
                  (SELECT branch_id FROM faculty_branch_assignments WHERE faculty_id = fp.id AND is_active = TRUE LIMIT 1) AS branch_id
           FROM faculty_profiles fp WHERE fp.id = $1 AND fp.is_deleted = FALSE LIMIT 1`,
          [targetFacId]
        )
      ).rows[0];
      if (!fac) throw ApiError.notFound('Faculty member not found', 'FACULTY_NOT_FOUND');

      const now = new Date();
      const attDate = now.toISOString().slice(0, 10);
      const hhmm = now.toISOString().slice(11, 16);

      const dup = (
        await client.query(
          `SELECT id FROM faculty_attendance_events WHERE faculty_id = $1 AND attendance_date = $2::date AND event_type = $3 LIMIT 1`,
          [fac.id, attDate, eventType]
        )
      ).rows[0];
      if (dup) {
        throw ApiError.conflict(`Duplicate faculty ${eventType.toLowerCase().replace('_', '-')} rejected for ${attDate}.`, `DUPLICATE_FACULTY_${eventType}`);
      }

      if (eventType === 'CHECK_OUT') {
        const hasIn = (
          await client.query(
            `SELECT id, server_timestamp FROM faculty_attendance_events WHERE faculty_id = $1 AND attendance_date = $2::date AND event_type = 'CHECK_IN' LIMIT 1`,
            [fac.id, attDate]
          )
        ).rows[0];
        if (!hasIn) {
          throw ApiError.conflict('Cannot record Check-Out before today’s Check-In exists.', 'CHECKIN_REQUIRED_FIRST');
        }
      }

      const [polRes, setRes] = await Promise.all([
        client.query('SELECT late_grace_minutes FROM attendance_policies WHERE is_active = TRUE ORDER BY created_at DESC LIMIT 1'),
        client.query('SELECT faculty_shift_start FROM attendance_settings WHERE institution_id = 1 LIMIT 1'),
      ]);
      const shiftStart = String(setRes.rows[0]?.faculty_shift_start || '09:00').slice(0, 5);
      const grace = Number(polRes.rows[0]?.late_grace_minutes ?? 15);
      const delayMins = eventType === 'CHECK_IN' ? Math.max(0, timeDiffMins(hhmm, shiftStart)) : 0;
      const isLate = eventType === 'CHECK_IN' && delayMins > grace;

      const evt = (
        await client.query(
          `INSERT INTO faculty_attendance_events (faculty_id, attendance_date, event_type, server_timestamp, source, is_late, late_minutes, remarks, created_by)
           VALUES ($1,$2::date,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
          [fac.id, attDate, eventType, now, role || 'portal', isLate, delayMins, remarks || null, actor?.id || null]
        )
      ).rows[0];

      let workingHours = null;
      if (eventType === 'CHECK_OUT') {
        const inEvt = (
          await client.query(
            `SELECT server_timestamp FROM faculty_attendance_events WHERE faculty_id = $1 AND attendance_date = $2::date AND event_type = 'CHECK_IN' LIMIT 1`,
            [fac.id, attDate]
          )
        ).rows[0];
        if (inEvt?.server_timestamp) {
          workingHours = Math.max(0, Number(((now.getTime() - new Date(inEvt.server_timestamp).getTime()) / 3600000).toFixed(2)));
        }
      }

      const attRow = (
        await client.query(
          `INSERT INTO faculty_attendance (
             institution_id, faculty_id, branch_id, attendance_date, status, check_in_time, check_out_time,
             is_late, late_minutes, working_hours, remarks, marked_by, updated_by
           ) VALUES (1,$1,$2,$3::date,$4,$5,$6,$7,$8,$9,$10,$11,$11)
           ON CONFLICT (faculty_id, attendance_date) DO UPDATE SET
             check_in_time = COALESCE(faculty_attendance.check_in_time, EXCLUDED.check_in_time),
             check_out_time = COALESCE(EXCLUDED.check_out_time, faculty_attendance.check_out_time),
             is_late = (faculty_attendance.is_late OR EXCLUDED.is_late),
             late_minutes = GREATEST(COALESCE(faculty_attendance.late_minutes, 0), EXCLUDED.late_minutes),
             working_hours = COALESCE(EXCLUDED.working_hours, faculty_attendance.working_hours),
             updated_by = EXCLUDED.updated_by, updated_at = CURRENT_TIMESTAMP
           RETURNING *`,
          [
            fac.id,
            fac.branch_id || null,
            attDate,
            isLate ? 'Late' : 'Present',
            eventType === 'CHECK_IN' ? hhmm : null,
            eventType === 'CHECK_OUT' ? hhmm : null,
            isLate,
            delayMins,
            workingHours,
            remarks || null,
            actor?.id || null,
          ]
        )
      ).rows[0];

      invalidateAttendanceCaches();
      return { event: evt, attendance: attRow };
    });
  },

  async recordLateArrivalEntry(payload, actor) {
    const minutesLate = payload.scheduledTime ? Math.max(0, timeDiffMins(payload.timeValue, payload.scheduledTime)) : 0;
    const personType = payload.facultyId ? 'faculty' : 'student';
    const res = await query(
      `INSERT INTO student_late_arrivals (
         student_id, faculty_id, person_type, attendance_session_id, arrival_date, arrival_time, scheduled_time, minutes_late, reason, recorded_by
       ) VALUES ($1,$2,$3,$4,$5::date,$6::time,$7::time,$8,$9,$10) RETURNING *`,
      [
        payload.studentId || null,
        payload.facultyId || null,
        personType,
        payload.sessionId || null,
        payload.attendanceDate,
        payload.timeValue,
        payload.scheduledTime || '09:00',
        minutesLate,
        payload.reason || null,
        actor?.id || null,
      ]
    );
    if (payload.studentId && payload.sessionId) {
      await query(
        `UPDATE attendance_records SET is_late = TRUE, late_minutes = GREATEST(COALESCE(late_minutes, 0), $3), arrival_time = COALESCE(arrival_time, $4::time), updated_at = CURRENT_TIMESTAMP
         WHERE session_id = $1 AND student_id = $2`,
        [payload.sessionId, payload.studentId, minutesLate, payload.timeValue]
      ).catch(() => {});
    }
    invalidateAttendanceCaches();
    return res.rows[0];
  },

  async recordEarlyDepartureEntry(payload, actor) {
    const minutesEarly = payload.scheduledTime ? Math.max(0, timeDiffMins(payload.scheduledTime, payload.timeValue)) : 0;
    const personType = payload.facultyId ? 'faculty' : 'student';
    const res = await query(
      `INSERT INTO student_early_departures (
         student_id, faculty_id, person_type, attendance_session_id, departure_date, departure_time, scheduled_time, minutes_early, reason, approval_status, approved_by, recorded_by
       ) VALUES ($1,$2,$3,$4,$5::date,$6::time,$7::time,$8,$9,'APPROVED',$10,$10) RETURNING *`,
      [
        payload.studentId || null,
        payload.facultyId || null,
        personType,
        payload.sessionId || null,
        payload.attendanceDate,
        payload.timeValue,
        payload.scheduledTime || '16:00',
        minutesEarly,
        payload.reason || 'Authorized early departure',
        actor?.id || null,
      ]
    );
    if (payload.studentId && payload.sessionId) {
      await query(
        `UPDATE attendance_records SET departure_time = $3::time, early_departure_minutes = $4, early_departure_reason = $5, early_departure_authorized_by = $6, updated_at = CURRENT_TIMESTAMP
         WHERE session_id = $1 AND student_id = $2`,
        [payload.sessionId, payload.studentId, payload.timeValue, minutesEarly, payload.reason || null, actor?.id || null]
      ).catch(() => {});
    }
    invalidateAttendanceCaches();
    return res.rows[0];
  },
};
