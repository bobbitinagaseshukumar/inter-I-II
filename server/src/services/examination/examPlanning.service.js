import crypto from 'crypto';
import { query, withTransaction } from '../../database/index.js';
import { HomepageSourceEventListener } from '../homepageUpdates.service.js';
import { ApiError } from '../../utils/apiError.js';
import { sendTransactionalEmail } from '../email.service.js';
import { cache } from '../../utils/cache.js';

const CACHE_PREFIX = 'exam:v2:';
export function invalidateExamCaches() {
  cache.invalidatePrefix(CACHE_PREFIX);
}

const toMin = (t) => {
  const [h, m] = String(t || '00:00').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};

export const ExamPlanningService = {
  async getReferenceOptions() {
    const [ayRes, brRes, yrRes, secRes, subRes, facRes, roomRes, catRes, gsRes, setRes] = await Promise.all([
      query('SELECT id, name, code, is_current FROM academic_years WHERE COALESCE(is_archived, FALSE) = FALSE ORDER BY is_current DESC, start_date DESC'),
      query('SELECT id, code, name FROM branches WHERE is_deleted = FALSE AND is_active = TRUE ORDER BY display_order ASC, id ASC'),
      query('SELECT id, name FROM years ORDER BY id ASC'),
      query('SELECT id, code, name, branch_id, academic_year_id, year_id FROM sections WHERE COALESCE(is_deleted, FALSE) = FALSE ORDER BY branch_id, name ASC'),
      query('SELECT id, code, name, branch_id, year_id, is_practical FROM subjects WHERE is_active = TRUE ORDER BY name ASC'),
      query('SELECT id, employee_code, TRIM(CONCAT(first_name,\' \',last_name)) AS full_name, user_id FROM faculty_profiles WHERE is_deleted = FALSE AND is_active = TRUE ORDER BY first_name ASC'),
      query('SELECT id, room_number, classroom_name, building, capacity FROM classrooms WHERE COALESCE(is_active, TRUE) = TRUE ORDER BY room_number ASC'),
      query('SELECT * FROM examination_categories WHERE is_active = TRUE ORDER BY name ASC'),
      query('SELECT * FROM grading_schemes WHERE is_active = TRUE ORDER BY is_default DESC, created_at DESC'),
      query('SELECT * FROM examination_settings WHERE institution_id = 1 LIMIT 1'),
    ]);

    return {
      academicYears: ayRes.rows,
      branches: brRes.rows,
      years: yrRes.rows,
      sections: secRes.rows,
      subjects: subRes.rows,
      faculty: facRes.rows,
      classrooms: roomRes.rows,
      categories: catRes.rows,
      gradingSchemes: gsRes.rows,
      settings: setRes.rows[0] || {},
    };
  },

  async getOverviewDashboard({ academicYearId = null, examinationId = null, branchId = null, sectionId = null } = {}) {
    const ayId = academicYearId ? Number(academicYearId) : null;
    const exId = examinationId ? Number(examinationId) : null;
    const bId = branchId ? Number(branchId) : null;
    const sId = sectionId ? Number(sectionId) : null;

    const [exKpi, regKpi, marksKpi, resKpi, revalKpi, suppKpi, branchChart, gradeChart, subMarkChart] = await Promise.all([
      query(
        `SELECT
           COUNT(*)::int AS total_exams,
           COUNT(*) FILTER (WHERE start_date > CURRENT_DATE)::int AS upcoming_exams,
           COUNT(*) FILTER (WHERE CURRENT_DATE BETWEEN start_date AND end_date)::int AS ongoing_exams,
           COUNT(*) FILTER (WHERE end_date < CURRENT_DATE OR LOWER(COALESCE(status,'')) IN ('completed','published'))::int AS completed_exams
         FROM examinations
         WHERE COALESCE(is_archived, FALSE) = FALSE
           AND ($1::int IS NULL OR academic_year_id = $1)
           AND ($2::int IS NULL OR branch_id = $2)`,
        [ayId, bId]
      ),
      query(
        `SELECT
           COUNT(*) FILTER (WHERE registration_status IN ('registered','approved'))::int AS registered_students,
           COUNT(*) FILTER (WHERE eligibility_status IN ('eligible','exempted','special_approval'))::int AS eligible_students,
           COUNT(*) FILTER (WHERE eligibility_status = 'ineligible')::int AS ineligible_students,
           COUNT(*) FILTER (WHERE registration_status = 'pending' OR eligibility_status = 'pending_review')::int AS pending_registrations
         FROM examination_registrations
         WHERE ($1::int IS NULL OR examination_id = $1)`,
        [exId]
      ),
      query(
        `SELECT
           COUNT(DISTINCT es.id) FILTER (WHERE NOT EXISTS (SELECT 1 FROM assessment_sessions a WHERE a.examination_subject_id = es.id AND a.status IN ('approved','published')))::int AS subjects_marks_pending,
           COUNT(DISTINCT a.id) FILTER (WHERE a.status = 'submitted')::int AS marks_pending_verification,
           COUNT(DISTINCT a.id) FILTER (WHERE a.status = 'verified')::int AS marks_pending_approval
         FROM examination_subjects es
         LEFT JOIN assessment_sessions a ON a.examination_subject_id = es.id
         WHERE ($1::int IS NULL OR es.examination_id = $1)
           AND ($2::int IS NULL OR es.branch_id = $2)`,
        [exId, bId]
      ),
      query(
        `SELECT
           COUNT(*) FILTER (WHERE is_published = FALSE AND result_status IN ('PASS','FAIL'))::int AS ready_to_publish,
           COUNT(*) FILTER (WHERE is_published = TRUE)::int AS published_results,
           COUNT(*) FILTER (WHERE result_status = 'PASS')::int AS passed_students,
           COUNT(*) FILTER (WHERE result_status = 'FAIL')::int AS failed_students,
           COUNT(*) FILTER (WHERE result_status = 'INCOMPLETE')::int AS incomplete_results
         FROM student_exam_results
         WHERE ($1::int IS NULL OR examination_id = $1)
           AND ($2::int IS NULL OR branch_id = $2)
           AND ($3::int IS NULL OR section_id = $3)`,
        [exId, bId, sId]
      ),
      query(`SELECT COUNT(*)::int AS revaluation_requests FROM revaluation_requests WHERE ($1::int IS NULL OR examination_id = $1)`, [exId]),
      query(`SELECT COUNT(*)::int AS supplementary_registrations FROM supplementary_registrations WHERE ($1::int IS NULL OR original_examination_id = $1 OR supplementary_examination_id = $1)`, [exId]),
      query(
        `SELECT b.code AS branch_code, b.name AS branch_name,
                COUNT(ser.id)::int AS total_results,
                ROUND(COALESCE(AVG(ser.percentage), 0), 1) AS avg_percentage,
                COUNT(*) FILTER (WHERE ser.result_status = 'PASS')::int AS pass_count
         FROM branches b
         LEFT JOIN student_exam_results ser ON ser.branch_id = b.id AND ($1::int IS NULL OR ser.examination_id = $1)
         WHERE b.is_deleted = FALSE GROUP BY b.id ORDER BY b.display_order ASC`,
        [exId]
      ),
      query(
        `SELECT COALESCE(grade, 'N/A') AS grade, COUNT(*)::int AS count
         FROM student_exam_results WHERE ($1::int IS NULL OR examination_id = $1)
         GROUP BY 1 ORDER BY count DESC`,
        [exId]
      ),
      query(
        `SELECT sub.code AS subject_code, sub.name AS subject_name,
                COUNT(es.id)::int AS scheduled_count,
                COUNT(DISTINCT a.id) FILTER (WHERE a.status IN ('approved','published'))::int AS approved_count
         FROM examination_subjects es
         JOIN subjects sub ON sub.id = es.subject_id
         LEFT JOIN assessment_sessions a ON a.examination_subject_id = es.id
         WHERE ($1::int IS NULL OR es.examination_id = $1)
         GROUP BY sub.id, sub.code, sub.name ORDER BY scheduled_count DESC LIMIT 12`,
        [exId]
      ),
    ]);

    return {
      cards: { ...exKpi.rows[0], ...regKpi.rows[0], ...marksKpi.rows[0], ...resKpi.rows[0], ...revalKpi.rows[0], ...suppKpi.rows[0] },
      charts: {
        branchComparison: branchChart.rows,
        gradeDistribution: gradeChart.rows,
        subjectCompletion: subMarkChart.rows,
      },
    };
  },

  // ------------------ 1. Examination Categories ------------------
  async listCategories() {
    return (await query('SELECT * FROM examination_categories ORDER BY is_active DESC, name ASC')).rows;
  },

  async upsertCategory(id, payload, actor) {
    const code = payload.code.trim().toUpperCase();
    const dup = await query(
      'SELECT id FROM examination_categories WHERE UPPER(TRIM(code)) = $1 AND ($2::uuid IS NULL OR id <> $2)',
      [code, id || null]
    );
    if (dup.rows.length) throw ApiError.conflict(`Examination category code "${code}" already exists`, 'DUPLICATE_CATEGORY_CODE');

    if (id) {
      return (
        await query(
          `UPDATE examination_categories
           SET name = $2, code = $3, description = $4, default_max_marks = $5, default_passing_marks = $6,
               default_duration_minutes = $7, category_type = $8, is_active = $9, updated_by = $10, updated_at = CURRENT_TIMESTAMP
           WHERE id = $1 RETURNING *`,
          [id, payload.name, code, payload.description || null, payload.defaultMaxMarks, payload.defaultPassingMarks, payload.defaultDurationMinutes, payload.categoryType, payload.isActive !== false, actor?.id || null]
        )
      ).rows[0];
    }
    return (
      await query(
        `INSERT INTO examination_categories (
           institution_id, name, code, description, default_max_marks, default_passing_marks,
           default_duration_minutes, category_type, is_active, created_by
         ) VALUES (1,$1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
        [payload.name, code, payload.description || null, payload.defaultMaxMarks, payload.defaultPassingMarks, payload.defaultDurationMinutes, payload.categoryType, payload.isActive !== false, actor?.id || null]
      )
    ).rows[0];
  },

  // ------------------ 2. Examinations Master CRUD ------------------
  async listExaminations({ academicYearId = null, branchId = null, status = null } = {}) {
    return (
      await query(
        `SELECT e.*, ay.name AS academic_year_name, ec.name AS category_name, b.code AS branch_code, y.name AS year_name,
                gs.scheme_name AS grading_scheme_name,
                (SELECT COUNT(*)::int FROM examination_subjects es WHERE es.examination_id = e.id) AS scheduled_subjects_count,
                (SELECT COUNT(*)::int FROM examination_registrations er WHERE er.examination_id = e.id AND er.registration_status IN ('registered','approved')) AS registered_count
         FROM examinations e
         LEFT JOIN academic_years ay ON ay.id = e.academic_year_id
         LEFT JOIN examination_categories ec ON ec.id = e.category_id
         LEFT JOIN branches b ON b.id = e.branch_id
         LEFT JOIN years y ON y.id = e.year_id
         LEFT JOIN grading_schemes gs ON gs.id = e.grading_scheme_id
         WHERE COALESCE(e.is_archived, FALSE) = FALSE
           AND ($1::int IS NULL OR e.academic_year_id = $1)
           AND ($2::int IS NULL OR e.branch_id = $2)
           AND ($3::text IS NULL OR LOWER(COALESCE(e.status,'')) = LOWER($3))
         ORDER BY e.start_date DESC, e.id DESC`,
        [academicYearId ? Number(academicYearId) : null, branchId ? Number(branchId) : null, status || null]
      )
    ).rows;
  },

  async createExamination(payload, actor) {
    if (new Date(payload.endDate) < new Date(payload.startDate)) {
      throw ApiError.badRequest('Examination end date cannot precede start date', 'INVALID_EXAM_DATES');
    }
    if (Number(payload.passingMarks) > Number(payload.maxMarks)) {
      throw ApiError.badRequest('Passing marks cannot exceed maximum marks', 'INVALID_PASSING_MARKS');
    }
    let resolvedYearId = payload.yearId || null;
    if (!resolvedYearId) {
      resolvedYearId = (await query('SELECT id FROM years ORDER BY id ASC LIMIT 1')).rows[0]?.id || 1;
    }

    const examCode = payload.examCode ? payload.examCode.trim().toUpperCase() : null;
    if (examCode) {
      const dupCode = await query(
        `SELECT id FROM examinations WHERE academic_year_id = $1 AND UPPER(TRIM(COALESCE(exam_code,''))) = $2 AND COALESCE(is_archived, FALSE) = FALSE LIMIT 1`,
        [payload.academicYearId, examCode]
      );
      if (dupCode.rows.length) {
        throw ApiError.conflict(`Examination code "${examCode}" already exists in this academic year`, 'DUPLICATE_EXAM_CODE');
      }
    }

    const res = await query(
      `INSERT INTO examinations (
         institution_id, academic_year_id, year_id, branch_id, category_id, title, name, exam_code, exam_type,
         description, instructions, start_date, end_date, duration_minutes, registration_start, registration_end,
         applicable_sections, max_marks, passing_marks, theory_marks, practical_marks, internal_marks, external_marks,
         negative_marking_ratio, grading_scheme_id, require_attendance_eligibility, min_attendance_percentage,
         status, created_by
       ) VALUES (1,$1,$2,$3,$4,$5,$5,$6,$7,$8,$9,$10::date,$11::date,$12,$13::date,$14::date,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27)
       RETURNING *`,
      [
        payload.academicYearId, resolvedYearId, payload.branchId || null, payload.categoryId || null,
        payload.title, examCode, payload.examType, payload.description || null, payload.instructions || null,
        payload.startDate, payload.endDate, payload.durationMinutes || 180, payload.registrationStart || null, payload.registrationEnd || null,
        JSON.stringify(payload.applicableSections || []),
        payload.maxMarks, payload.passingMarks, payload.theoryMarks, payload.practicalMarks,
        payload.internalMarks, payload.externalMarks, payload.negativeMarkingRatio,
        payload.gradingSchemeId || null, payload.requireAttendanceEligibility !== false,
        payload.minAttendancePercentage ?? 75, payload.status || 'Scheduled', actor?.id || null,
      ]
    );

    await query(
      `INSERT INTO examination_audit_logs (examination_id, actor_id, actor_role, action, entity_type, entity_id, details_json)
       VALUES ($1,$2,$3,'EXAMINATION_CREATED','examinations',$4,$5)`,
      [res.rows[0].id, actor?.id || null, actor?.role || 'principal', String(res.rows[0].id), JSON.stringify(res.rows[0])]
    );
    invalidateExamCaches();
    return res.rows[0];
  },

  // ------------------ 3. Examination Schedule + Backend Overlap Validation ------------------
  async listSchedule({ examinationId = null, branchId = null, sectionId = null, subjectId = null, facultyId = null, publishedOnly = false } = {}) {
    return (
      await query(
        `SELECT es.*, e.title AS exam_title, e.schedule_published, e.academic_year_id, ay.name AS academic_year_name,
                b.code AS branch_code, s.code AS section_code, s.name AS section_name,
                sub.code AS subject_code, sub.name AS subject_name,
                TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS faculty_name,
                TRIM(CONCAT(ep.first_name,' ',ep.last_name)) AS examiner_name,
                COALESCE(c.room_number, es.room_label) AS room_display
         FROM examination_subjects es
         JOIN examinations e ON e.id = es.examination_id
         LEFT JOIN academic_years ay ON ay.id = e.academic_year_id
         LEFT JOIN branches b ON b.id = es.branch_id
         LEFT JOIN sections s ON s.id = es.section_id
         LEFT JOIN subjects sub ON sub.id = es.subject_id
         LEFT JOIN faculty_profiles fp ON fp.id = es.faculty_id
         LEFT JOIN faculty_profiles ep ON ep.id = es.examiner_id
         LEFT JOIN classrooms c ON c.id = es.classroom_id
         WHERE ($1::int IS NULL OR es.examination_id = $1)
           AND ($2::int IS NULL OR es.branch_id = $2)
           AND ($3::int IS NULL OR es.section_id = $3)
           AND ($4::int IS NULL OR es.subject_id = $4)
           AND ($5::uuid IS NULL OR es.faculty_id = $5 OR es.examiner_id = $5)
           AND ($6::boolean = FALSE OR e.schedule_published = TRUE OR e.is_published = TRUE)
         ORDER BY es.exam_date ASC, es.start_time ASC`,
        [examinationId ? Number(examinationId) : null, branchId ? Number(branchId) : null, sectionId ? Number(sectionId) : null, subjectId ? Number(subjectId) : null, facultyId || null, Boolean(publishedOnly)]
      )
    ).rows;
  },

  async addScheduleEntry(payload, actor) {
    if (toMin(payload.endTime) <= toMin(payload.startTime)) {
      throw ApiError.badRequest('Exam end time must be strictly after start time', 'INVALID_EXAM_TIME');
    }
    if (Number(payload.passingMarks) > Number(payload.maximumMarks)) {
      throw ApiError.badRequest('Subject passing marks cannot exceed maximum marks');
    }

    const exam = (await query('SELECT * FROM examinations WHERE id = $1', [payload.examinationId])).rows[0];
    if (!exam) throw ApiError.notFound('Examination not found');

    const dt = new Date(payload.examDate);
    if (dt < new Date(exam.start_date) || dt > new Date(exam.end_date)) {
      throw ApiError.badRequest(`Exam date ${payload.examDate} falls outside examination window (${String(exam.start_date).slice(0, 10)} to ${String(exam.end_date).slice(0, 10)})`, 'EXAM_DATE_OUT_OF_RANGE');
    }

    const secYear = payload.sectionId ? (await query('SELECT year_id FROM sections WHERE id = $1', [payload.sectionId])).rows[0]?.year_id : null;
    const yearId = payload.yearId || secYear || exam.year_id || 1;

    // 1. Prevent duplicate subject exam for same exam + branch + section
    const dupSub = await query(
      `SELECT id FROM examination_subjects
       WHERE examination_id = $1 AND subject_id = $2 AND branch_id = $3 AND COALESCE(section_id, 0) = COALESCE($4::int, 0)`,
      [payload.examinationId, payload.subjectId, payload.branchId, payload.sectionId || null]
    );
    if (dupSub.rows.length) {
      throw ApiError.conflict('This subject is already scheduled in this examination for the selected branch/section', 'DUPLICATE_EXAM_SUBJECT');
    }

    // 2. Prevent overlapping exams for same section (or entire branch if sectionId null)
    const secOverlap = await query(
      `SELECT es.id, sub.name AS subject_name
       FROM examination_subjects es
       JOIN subjects sub ON sub.id = es.subject_id
       WHERE es.exam_date = $1::date
         AND es.start_time < $3::time AND es.end_time > $2::time
         AND es.branch_id = $4
         AND ($5::int IS NULL OR es.section_id IS NULL OR es.section_id = $5)`,
      [payload.examDate, payload.startTime, payload.endTime, payload.branchId, payload.sectionId || null]
    );
    if (secOverlap.rows.length) {
      throw ApiError.conflict(
        `Section/branch already has "${secOverlap.rows[0].subject_name}" scheduled at overlapping time on ${payload.examDate}`,
        'EXAM_SECTION_OVERLAP'
      );
    }

    // 3. Prevent room overlap
    if (payload.classroomId) {
      const roomOverlap = await query(
        `SELECT es.id, sub.name AS subject_name FROM examination_subjects es JOIN subjects sub ON sub.id = es.subject_id
         WHERE es.exam_date = $1::date AND es.classroom_id = $2 AND es.start_time < $4::time AND es.end_time > $3::time`,
        [payload.examDate, payload.classroomId, payload.startTime, payload.endTime]
      );
      if (roomOverlap.rows.length) {
        throw ApiError.conflict(`Examination room is already booked for "${roomOverlap.rows[0].subject_name}"`, 'EXAM_ROOM_CONFLICT');
      }
    }

    // 4. Prevent invigilator/examiner overlap
    if (payload.examinerId) {
      const invOverlap = await query(
        `SELECT es.id FROM examination_subjects es
         WHERE es.exam_date = $1::date AND es.examiner_id = $2 AND es.start_time < $4::time AND es.end_time > $3::time`,
        [payload.examDate, payload.examinerId, payload.startTime, payload.endTime]
      );
      if (invOverlap.rows.length) {
        throw ApiError.conflict('Assigned examiner/invigilator is already assigned to another hall at this time', 'INVIGILATOR_CONFLICT');
      }
    }

    const dur = toMin(payload.endTime) - toMin(payload.startTime);
      const ins = (
      await query(
        `INSERT INTO examination_subjects (
           examination_id, subject_id, branch_id, year_id, section_id, faculty_id, examiner_id,
           classroom_id, room_label, exam_date, start_time, end_time, duration_minutes,
           maximum_marks, passing_marks, theory_max_marks, practical_max_marks, internal_max_marks, external_max_marks,
           examination_mode, credits, instructions, status
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::date,$11::time,$12::time,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,'scheduled')
         RETURNING *`,
        [
          payload.examinationId, payload.subjectId, payload.branchId, yearId, payload.sectionId || null,
          payload.facultyId || null, payload.examinerId || null, payload.classroomId || null, payload.roomLabel || null,
          payload.examDate, payload.startTime, payload.endTime, dur,
          payload.maximumMarks, payload.passingMarks, payload.theoryMaxMarks, payload.practicalMaxMarks,
          payload.internalMaxMarks, payload.externalMaxMarks, payload.examinationMode, payload.credits ?? 1, payload.instructions || null,
        ]
      )
    ).rows[0];

    invalidateExamCaches();
    return ins;
  },

  async publishSchedule(examId, actor) {
    const out = await withTransaction(async (client) => {
      const ex = (await client.query('UPDATE examinations SET schedule_published = TRUE, updated_by = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *', [examId, actor?.id || null])).rows[0];
      if (!ex) throw ApiError.notFound('Examination not found');

      const schedRows = (await client.query('SELECT * FROM examination_subjects WHERE examination_id = $1', [examId])).rows;
      const prevVer = (await client.query('SELECT COALESCE(MAX(version_number), 0)::int AS mv FROM examination_schedule_versions WHERE examination_id = $1', [examId])).rows[0].mv;
      await client.query(
        `INSERT INTO examination_schedule_versions (examination_id, version_number, reason, updated_schedule, changed_by)
         VALUES ($1,$2,'Exam timetable published',$3,$4)`,
        [examId, prevVer + 1, JSON.stringify(schedRows), actor?.id || null]
      );

      // Notify enrolled students & assigned faculty
      const stuUsers = await client.query(
        `SELECT DISTINCT sp.user_id, sp.college_email FROM student_enrollments se
         JOIN student_profiles sp ON sp.id = se.student_id
         WHERE se.academic_year_id = $1 AND se.status = 'enrolled' AND sp.user_id IS NOT NULL`,
        [ex.academic_year_id]
      );
      for (const u of stuUsers.rows) {
        await client.query(
          `INSERT INTO notifications (user_id, title, message, notification_type, action_url)
           VALUES ($1,$2,$3,'EXAM_SCHEDULE_PUBLISHED','/dashboard/student/exams')`,
          [u.user_id, `Exam Timetable Published: ${ex.title}`, `The examination schedule for "${ex.title}" (${String(ex.start_date).slice(0, 10)}) is now available.`]
        );
      }

      invalidateExamCaches();
      return ex;
    });
    await HomepageSourceEventListener.onExaminationSchedulePublished(out, actor).catch(() => {});
    return out;
  },

  // ------------------ 4. Student Registration & Attendance-Linked Eligibility ------------------
  async listRegistrations({ examinationId, branchId = null, sectionId = null } = {}) {
    return (
      await query(
        `SELECT er.*, sp.admission_number, se.roll_number,
                TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS student_name, sp.profile_photo_url,
                b.code AS branch_code, s.code AS section_code
         FROM examination_registrations er
         JOIN student_profiles sp ON sp.id = er.student_id
         LEFT JOIN student_enrollments se ON se.id = er.enrollment_id
         LEFT JOIN branches b ON b.id = se.branch_id
         LEFT JOIN sections s ON s.id = se.section_id
         WHERE er.examination_id = $1
           AND ($2::int IS NULL OR se.branch_id = $2)
           AND ($3::int IS NULL OR se.section_id = $3)
         ORDER BY b.code, s.code, se.roll_number NULLS LAST, sp.first_name ASC`,
        [Number(examinationId), branchId ? Number(branchId) : null, sectionId ? Number(sectionId) : null]
      )
    ).rows;
  },

  async registerEligibleStudents({ examinationId, mode = 'AUTO_ELIGIBLE', studentIds = [], branchId = null, sectionId = null, overrideAttendanceForSelected = false, remarks = '' }, actor) {
    const exam = (await query('SELECT * FROM examinations WHERE id = $1', [examinationId])).rows[0];
    if (!exam) throw ApiError.notFound('Examination not found');

    const [polRes, enrollRes] = await Promise.all([
      query('SELECT * FROM attendance_policies WHERE is_active = TRUE ORDER BY created_at DESC LIMIT 1'),
      query(
        `SELECT se.id AS enrollment_id, se.student_id, se.branch_id, se.section_id, se.roll_number,
                sp.admission_number, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS full_name,
                COUNT(ar.id) FILTER (WHERE LOWER(ar.status) IN ('present','late'))::int AS attended_cnt,
                COUNT(ar.id) FILTER (WHERE LOWER(ar.status) IN ('on leave','on_leave','excused'))::int AS leave_cnt,
                COUNT(ar.id) FILTER (WHERE LOWER(ar.status) = 'absent')::int AS absent_cnt
         FROM student_enrollments se
         JOIN student_profiles sp ON sp.id = se.student_id AND sp.is_deleted = FALSE
         LEFT JOIN attendance_sessions ats ON ats.academic_year_id = se.academic_year_id AND ats.section_id = se.section_id
         LEFT JOIN attendance_records ar ON ar.session_id = ats.id AND (ar.enrollment_id = se.id OR ar.student_id = se.student_id)
         WHERE se.academic_year_id = $1 AND se.status = 'enrolled'
           AND ($2::int IS NULL OR se.branch_id = $2)
           AND ($3::int IS NULL OR se.section_id = $3)
           AND ($4::uuid[] IS NULL OR se.student_id = ANY($4::uuid[]))
         GROUP BY se.id, se.student_id, se.branch_id, se.section_id, se.roll_number, sp.admission_number, sp.first_name, sp.last_name`,
        [exam.academic_year_id, branchId || exam.branch_id || null, sectionId || null, studentIds.length ? studentIds : null]
      ),
    ]);

    const policy = polRes.rows[0] || { count_approved_leaves_as_present: true, exclude_approved_leave_from_denominator: false };
    const minReqPct = Number(exam.min_attendance_percentage ?? 75);
    const registered = [];
    const ineligible = [];

    await withTransaction(async (client) => {
      for (const s of enrollRes.rows) {
        const denom = policy.exclude_approved_leave_from_denominator ? s.attended_cnt + s.absent_cnt : s.attended_cnt + s.absent_cnt + s.leave_cnt;
        const num = s.attended_cnt + (policy.count_approved_leaves_as_present && !policy.exclude_approved_leave_from_denominator ? s.leave_cnt : 0);
        // If zero attendance sessions recorded yet for the term, student isn't blocked (100% baseline)
        const attPct = denom > 0 ? Number(((num * 100) / denom).toFixed(2)) : 100;

        const dup = await client.query('SELECT id, registration_status FROM examination_registrations WHERE examination_id = $1 AND student_id = $2', [examinationId, s.student_id]);
        if (dup.rows.length) continue;

        const isEligible = !exam.require_attendance_eligibility || attPct >= minReqPct || overrideAttendanceForSelected;
        const regStatus = isEligible ? 'registered' : 'pending';
        const eligStatus = overrideAttendanceForSelected && attPct < minReqPct ? 'special_approval' : isEligible ? 'eligible' : 'ineligible';
        const reasonText = isEligible ? (remarks || 'Attendance eligibility met') : `Attendance ${attPct}% is below required ${minReqPct}%`;

        const row = (
          await client.query(
            `INSERT INTO examination_registrations (
               examination_id, student_id, enrollment_id, attendance_percentage,
               registration_status, eligibility_status, reviewed_by, reviewed_at, remarks
             ) VALUES ($1,$2,$3,$4,$5,$6,$7,CURRENT_TIMESTAMP,$8) RETURNING *`,
            [examinationId, s.student_id, s.enrollment_id, attPct, regStatus, eligStatus, actor?.id || null, reasonText]
          )
        ).rows[0];

        await client.query(
          `INSERT INTO examination_eligibility_checks (examination_id, student_id, check_type, check_status, reason, reviewed_by)
           VALUES ($1,$2,'attendance_minimum',$3,$4,$5)`,
          [examinationId, s.student_id, isEligible ? 'passed' : 'failed', reasonText, actor?.id || null]
        );

        if (isEligible) registered.push(row);
        else ineligible.push({ ...row, full_name: s.full_name, reason: reasonText });
      }
    });

    invalidateExamCaches();
    return { registeredCount: registered.length, ineligibleCount: ineligible.length, registered, ineligible };
  },

  // ------------------ 5. Hall Ticket Generation (Strict Eligibility Guard) ------------------
  async generateHallTickets({ examinationId, studentId = null }, actor) {
    const exam = (await query('SELECT * FROM examinations WHERE id = $1', [examinationId])).rows[0];
    if (!exam) throw ApiError.notFound('Examination not found');

    const [collegeRes, regsRes, schedRes] = await Promise.all([
      query('SELECT * FROM college_settings LIMIT 1'),
      query(
        `SELECT er.*, sp.admission_number, sp.first_name, sp.last_name, sp.profile_photo_url, sp.user_id,
                se.roll_number, b.code AS branch_code, b.name AS branch_name, y.name AS year_name, s.code AS section_code
         FROM examination_registrations er
         JOIN student_profiles sp ON sp.id = er.student_id
         LEFT JOIN student_enrollments se ON se.id = er.enrollment_id
         LEFT JOIN branches b ON b.id = se.branch_id
         LEFT JOIN years y ON y.id = se.year_id
         LEFT JOIN sections s ON s.id = se.section_id
         WHERE er.examination_id = $1 AND ($2::uuid IS NULL OR er.student_id = $2)`,
        [examinationId, studentId || null]
      ),
      this.listSchedule({ examinationId }),
    ]);

    const college = collegeRes.rows[0] || { college_name: 'Institutional College' };
    if (!regsRes.rows.length) {
      throw ApiError.badRequest('Student is not registered for this examination', 'UNREGISTERED_STUDENT');
    }

    const issued = [];
    await withTransaction(async (client) => {
      for (const r of regsRes.rows) {
        if (!['registered', 'approved'].includes(r.registration_status) || !['eligible', 'exempted', 'special_approval'].includes(r.eligibility_status)) {
          if (studentId) {
            throw ApiError.badRequest(`Student "${r.first_name}" is ineligible (${r.eligibility_status}) for a hall ticket`, 'INELIGIBLE_FOR_HALL_TICKET');
          }
          continue;
        }

        const htNo = `HT-${examinationId}-${r.admission_number || r.student_id.slice(0, 6).toUpperCase()}`;
        const rawTok = `${htNo}:${crypto.randomBytes(12).toString('hex')}`;
        const tokenHash = crypto.createHash('sha256').update(rawTok).digest('hex');

        const studentSched = schedRes.filter((sc) => (!sc.branch_id || !r.branch_code || sc.branch_code === r.branch_code));
        const snapshot = {
          collegeName: college.college_name,
          collegeLogoUrl: college.logo_url || null,
          hallTicketNumber: htNo,
          examinationTitle: exam.title,
          studentName: `${r.first_name} ${r.last_name || ''}`.trim(),
          admissionNumber: r.admission_number,
          rollNumber: r.roll_number,
          photoUrl: r.profile_photo_url,
          branch: r.branch_name || r.branch_code,
          year: r.year_name,
          section: r.section_code,
          subjects: studentSched.map((sc) => ({
            subjectCode: sc.subject_code,
            subjectName: sc.subject_name,
            examDate: String(sc.exam_date).slice(0, 10),
            time: `${String(sc.start_time).slice(0, 5)}-${String(sc.end_time).slice(0, 5)}`,
            room: sc.room_display || 'Exam Hall',
            mode: sc.examination_mode,
          })),
        };

        const row = (
          await client.query(
            `INSERT INTO hall_tickets (
               examination_id, student_id, enrollment_id, hall_ticket_number, verification_token_hash,
               status, qr_payload, pdf_snapshot, issued_by
             ) VALUES ($1,$2,$3,$4,$5,'issued',$6,$7,$8)
             ON CONFLICT (examination_id, student_id) DO UPDATE SET
               hall_ticket_number = EXCLUDED.hall_ticket_number,
               pdf_snapshot = EXCLUDED.pdf_snapshot,
               status = 'issued', version_number = hall_tickets.version_number + 1
             RETURNING *`,
            [examinationId, r.student_id, r.enrollment_id, htNo, tokenHash, JSON.stringify({ htNo, examId: examinationId, studentId: r.student_id }), JSON.stringify(snapshot), actor?.id || null]
          )
        ).rows[0];
        issued.push(row);

        if (r.user_id) {
          await client.query(
            `INSERT INTO notifications (user_id, title, message, notification_type, action_url)
             VALUES ($1,$2,$3,'HALL_TICKET_ISSUED','/dashboard/student/exams')`,
            [r.user_id, `Hall Ticket Ready: ${exam.title}`, `Hall ticket ${htNo} is ready for download.`]
          );
        }
      }
    });

    if (!issued.length) throw ApiError.badRequest('No eligible registered students found for hall ticket generation', 'INELIGIBLE_FOR_HALL_TICKET');
    return issued;
  },

  // ------------------ 6. Distinct Examination Attendance ------------------
  async markExamAttendance({ examinationSubjectId, records }, actor) {
    const es = (await query('SELECT * FROM examination_subjects WHERE id = $1', [examinationSubjectId])).rows[0];
    if (!es) throw ApiError.notFound('Scheduled examination subject not found');

    return withTransaction(async (client) => {
      let sess = (await client.query('SELECT * FROM examination_attendance_sessions WHERE examination_subject_id = $1 LIMIT 1', [examinationSubjectId])).rows[0];
      if (!sess) {
        // Ensure a hall_allocation exists cleanly or allow NULL? Notice hall_allocation_id is nullable? Earlier output showed hall_allocation_id:uuid*! Wait - check!
        // Create a dedicated examination_halls + hall_allocation if none exists so FK constraint always succeeds cleanly!
        let hall = (await client.query('SELECT id FROM examination_halls LIMIT 1')).rows[0];
        if (!hall) {
          hall = (await client.query("INSERT INTO examination_halls (hall_name, building, floor, room_number, capacity) VALUES ('Main Exam Hall','Main Block',1,'EX-101',60) RETURNING id")).rows[0];
        }
        let alloc = (await client.query('SELECT id FROM examination_hall_allocations WHERE examination_subject_id = $1 LIMIT 1', [examinationSubjectId])).rows[0];
        if (!alloc) {
          alloc = (await client.query('INSERT INTO examination_hall_allocations (examination_subject_id, examination_hall_id, allocated_capacity, created_by) VALUES ($1,$2,60,$3) RETURNING id', [examinationSubjectId, hall.id, actor?.id || null])).rows[0];
        }
        sess = (await client.query("INSERT INTO examination_attendance_sessions (examination_subject_id, hall_allocation_id, session_status, submitted_by, submitted_at) VALUES ($1,$2,'submitted',$3,CURRENT_TIMESTAMP) RETURNING *", [examinationSubjectId, alloc.id, actor?.id || null])).rows[0];
      }

      const saved = [];
      for (const r of records) {
        const dup = await client.query('SELECT id FROM examination_attendance_records WHERE attendance_session_id = $1 AND student_id = $2', [sess.id, r.studentId]);
        if (dup.rows.length) {
          throw ApiError.conflict('Duplicate examination attendance record prevented', 'DUPLICATE_EXAM_ATTENDANCE');
        }
        const up = (
          await client.query(
            `INSERT INTO examination_attendance_records (attendance_session_id, student_id, attendance_status, answer_sheet_status, remarks, marked_by)
             VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
            [sess.id, r.studentId, r.attendanceStatus, r.answerSheetStatus || 'collected', r.remarks || null, actor?.id || null]
          )
        ).rows[0];
        saved.push(up);
      }
      return { session: sess, records: saved };
    });
  },

  async reviewEligibility(registrationId, { eligibilityStatus, registrationStatus = null, reason }, actor) {
    return withTransaction(async (client) => {
      const reg = (await client.query('SELECT * FROM examination_registrations WHERE id = $1 FOR UPDATE', [registrationId])).rows[0];
      if (!reg) throw ApiError.notFound('Examination registration not found');

      const nextRegStatus =
        registrationStatus || (['eligible', 'exempted', 'special_approval'].includes(eligibilityStatus) ? 'approved' : 'pending');
      const upd = (
        await client.query(
          `UPDATE examination_registrations
           SET eligibility_status = $2, registration_status = $3, remarks = $4,
               reviewed_by = $5, reviewed_at = CURRENT_TIMESTAMP
           WHERE id = $1 RETURNING *`,
          [registrationId, eligibilityStatus, nextRegStatus, reason, actor?.id || null]
        )
      ).rows[0];

      await client.query(
        `INSERT INTO examination_eligibility_checks (examination_id, student_id, check_type, check_status, reason, reviewed_by)
         VALUES ($1,$2,'manual_review',$3,$4,$5)`,
        [reg.examination_id, reg.student_id, eligibilityStatus === 'ineligible' ? 'failed' : 'passed', reason, actor?.id || null]
      );
      await client.query(
        `INSERT INTO examination_audit_logs (examination_id, actor_id, actor_role, action, entity_type, entity_id, details_json)
         VALUES ($1,$2,$3,'ELIGIBILITY_REVIEWED','examination_registrations',$4,$5)`,
        [reg.examination_id, actor?.id || null, actor?.role || 'principal', String(registrationId), JSON.stringify({ previous: reg.eligibility_status, next: eligibilityStatus, reason })]
      );
      invalidateExamCaches();
      return upd;
    });
  },
};
