import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { sendTransactionalEmail } from '../email.service.js';
import { cache } from '../../utils/cache.js';

const CACHE_PREFIX = 'classroom:v2:';
export function invalidateClassroomCaches() {
  cache.invalidatePrefix(CACHE_PREFIX);
}

const isExecutive = (role) => ['chairman', 'super_admin', 'principal'].includes(String(role || '').toLowerCase());
const toIsoDate = (v) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v || '').slice(0, 10));

export const ClassroomMasterService = {
  async verifyFacultyClassAccess(clientOrQ, actor, sectionId, subjectId = null) {
    const db = typeof clientOrQ?.query === 'function' ? clientOrQ : { query: typeof clientOrQ === 'function' ? clientOrQ : query };
    const role = String(actor?.role || '').toLowerCase();
    if (isExecutive(role)) {
      if (actor?.facultyId) return actor.facultyId;
      const execFac = (await db.query('SELECT id, TRIM(CONCAT(first_name,\' \',last_name)) AS full_name FROM faculty_profiles WHERE user_id = $1 AND is_deleted = FALSE LIMIT 1', [actor.id])).rows[0];
      return execFac || { id: null, full_name: actor.email || 'Administration' };
    }
    if (role !== 'faculty') {
      throw ApiError.forbidden('Only assigned faculty or authorized academic leaders may manage classroom work');
    }

    const fac = (await db.query('SELECT id, TRIM(CONCAT(first_name,\' \',last_name)) AS full_name FROM faculty_profiles WHERE user_id = $1 AND is_deleted = FALSE LIMIT 1', [actor.id])).rows[0];
    if (!fac) throw ApiError.forbidden('Authenticated faculty profile missing');

    const [subMatch, clsMatch, ttMatch] = await Promise.all([
      db.query(
        `SELECT 1 FROM section_subject_assignments
         WHERE section_id = $1 AND faculty_id = $2 AND status = 'ACTIVE'
           AND ($3::int IS NULL OR subject_id = $3) LIMIT 1`,
        [Number(sectionId), fac.id, subjectId ? Number(subjectId) : null]
      ),
      db.query(
        `SELECT 1 FROM section_teacher_assignments WHERE section_id = $1 AND faculty_id = $2 AND status = 'ACTIVE' LIMIT 1`,
        [Number(sectionId), fac.id]
      ),
      db.query(
        `SELECT 1 FROM timetable_schedule_entries
         WHERE section_id = $1 AND faculty_id = $2 AND UPPER(COALESCE(status,'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED')
           AND ($3::int IS NULL OR subject_id = $3) LIMIT 1`,
        [Number(sectionId), fac.id, subjectId ? Number(subjectId) : null]
      ),
    ]);

    if (!subMatch.rows.length && !clsMatch.rows.length && !ttMatch.rows.length) {
      throw ApiError.forbidden('Faculty is not assigned to this section/subject', 'UNAUTHORIZED_CLASS_ASSIGNMENT');
    }
    return fac;
  },

  async resolveAuthorizedStudentEnrollment(actor, requestedStudentId = null) {
    const role = String(actor?.role || '').toLowerCase();
    let stuId = requestedStudentId;
    if (role === 'student') {
      const own = (await query('SELECT id FROM student_profiles WHERE user_id = $1 AND is_deleted = FALSE LIMIT 1', [actor.id])).rows[0];
      if (!own || (requestedStudentId && own.id !== requestedStudentId)) {
        throw ApiError.forbidden('Students may only access their own digital classroom work', 'STUDENT_OWN_CLASSROOM_ONLY');
      }
      stuId = own.id;
    } else if (role === 'parent') {
      const link = (
        await query(
          `SELECT psl.student_id
           FROM parent_student_links psl
           JOIN parent_profiles pp ON pp.id = psl.parent_id
           WHERE pp.user_id = $1 AND ($2::uuid IS NULL OR psl.student_id = $2)
           ORDER BY psl.is_primary_contact DESC LIMIT 1`,
          [actor.id, requestedStudentId || null]
        )
      ).rows[0];
      if (!link) throw ApiError.forbidden('Parents may only view linked children digital classroom records', 'PARENT_UNLINKED_STUDENT');
      stuId = link.student_id;
    } else if (!isExecutive(role) && role !== 'faculty') {
      throw ApiError.forbidden('Unauthorized role for student classroom access');
    }

    const row = (
      await query(
        `SELECT sp.id AS student_id, sp.admission_number, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS student_name,
                se.id AS enrollment_id, se.academic_year_id, se.branch_id, se.year_id, se.section_id, se.roll_number,
                b.code AS branch_code, s.code AS section_code
         FROM student_profiles sp
         LEFT JOIN student_enrollments se ON se.student_id = sp.id AND se.status = 'enrolled'
         LEFT JOIN branches b ON b.id = se.branch_id
         LEFT JOIN sections s ON s.id = se.section_id
         WHERE sp.id = $1 AND sp.is_deleted = FALSE
         ORDER BY se.created_at DESC NULLS LAST LIMIT 1`,
        [stuId]
      )
    ).rows[0];
    if (!row) throw ApiError.notFound('Enrolled student record not found');
    return row;
  },

  async getReferenceOptions(actor) {
    const role = String(actor?.role || '').toLowerCase();
    const [ayRes, brRes, yrRes, secRes, subRes, unitRes, catRes, facRes, setRes] = await Promise.all([
      query('SELECT id, name, code, is_current FROM academic_years WHERE COALESCE(is_archived, FALSE) = FALSE ORDER BY is_current DESC, start_date DESC'),
      query('SELECT id, code, name FROM branches WHERE is_deleted = FALSE AND is_active = TRUE ORDER BY display_order ASC, id ASC'),
      query('SELECT id, name FROM years ORDER BY id ASC'),
      query('SELECT id, code, name, branch_id, academic_year_id, year_id FROM sections WHERE COALESCE(is_deleted, FALSE) = FALSE ORDER BY branch_id, name ASC'),
      query('SELECT id, code, name, branch_id, year_id FROM subjects WHERE is_active = TRUE ORDER BY name ASC'),
      query('SELECT su.*, s.code AS subject_code, s.name AS subject_name FROM subject_units su JOIN subjects s ON s.id = su.subject_id WHERE su.is_active = TRUE ORDER BY s.name, su.unit_number ASC'),
      query('SELECT * FROM learning_resource_categories WHERE is_active = TRUE ORDER BY name ASC'),
      query("SELECT id, employee_code, TRIM(CONCAT(first_name,' ',last_name)) AS full_name, user_id FROM faculty_profiles WHERE is_deleted = FALSE AND is_active = TRUE ORDER BY first_name ASC"),
      query('SELECT * FROM digital_classroom_settings WHERE institution_id = 1 LIMIT 1'),
    ]);

    let myClasses = [];
    if (role === 'faculty') {
      const fac = facRes.rows.find((f) => f.user_id === actor.id);
      if (fac) {
        myClasses = (
          await query(
            `SELECT DISTINCT ssa.section_id, ssa.subject_id, ssa.academic_year_id, s.code AS section_code, s.name AS section_name,
                    b.id AS branch_id, b.code AS branch_code, sub.code AS subject_code, sub.name AS subject_name, ay.name AS academic_year_name,
                    (SELECT COUNT(*)::int FROM student_enrollments se WHERE se.section_id = ssa.section_id AND se.academic_year_id = ssa.academic_year_id AND se.status = 'enrolled') AS student_count
             FROM section_subject_assignments ssa
             JOIN sections s ON s.id = ssa.section_id
             JOIN branches b ON b.id = s.branch_id
             JOIN subjects sub ON sub.id = ssa.subject_id
             JOIN academic_years ay ON ay.id = ssa.academic_year_id
             WHERE ssa.faculty_id = $1 AND ssa.status = 'ACTIVE'
             UNION
             SELECT DISTINCT tse.section_id, tse.subject_id, tc.academic_year_id, s.code AS section_code, s.name AS section_name,
                    b.id AS branch_id, b.code AS branch_code, sub.code AS subject_code, sub.name AS subject_name, ay.name AS academic_year_name,
                    (SELECT COUNT(*)::int FROM student_enrollments se WHERE se.section_id = tse.section_id AND se.academic_year_id = tc.academic_year_id AND se.status = 'enrolled') AS student_count
             FROM timetable_schedule_entries tse
             JOIN timetable_configs tc ON tc.id = tse.timetable_config_id
             JOIN sections s ON s.id = tse.section_id
             JOIN branches b ON b.id = s.branch_id
             JOIN subjects sub ON sub.id = tse.subject_id
             JOIN academic_years ay ON ay.id = tc.academic_year_id
             WHERE tse.faculty_id = $1`,
            [fac.id]
          )
        ).rows;
      }
    } else if (isExecutive(role)) {
      myClasses = (
        await query(
          `SELECT s.id AS section_id, sub.id AS subject_id, ay.id AS academic_year_id, s.code AS section_code, s.name AS section_name,
                  b.id AS branch_id, b.code AS branch_code, sub.code AS subject_code, sub.name AS subject_name, ay.name AS academic_year_name,
                  (SELECT COUNT(*)::int FROM student_enrollments se WHERE se.section_id = s.id AND se.status = 'enrolled') AS student_count
           FROM sections s
           JOIN branches b ON b.id = s.branch_id
           JOIN subjects sub ON (sub.branch_id IS NULL OR sub.branch_id = s.branch_id) AND sub.is_active = TRUE
           CROSS JOIN (SELECT id, name FROM academic_years WHERE is_current = TRUE ORDER BY id DESC LIMIT 1) ay
           WHERE COALESCE(s.is_deleted, FALSE) = FALSE LIMIT 60`
        )
      ).rows;
    }

    return {
      academicYears: ayRes.rows,
      branches: brRes.rows,
      years: yrRes.rows,
      sections: secRes.rows,
      subjects: subRes.rows,
      units: unitRes.rows,
      categories: catRes.rows,
      faculty: facRes.rows,
      settings: setRes.rows[0] || {},
      myClasses,
    };
  },

  async getOverviewDashboard(actor) {
    const role = String(actor?.role || '').toLowerCase();
    const today = new Date().toISOString().slice(0, 10);

    if (role === 'student' || role === 'parent') {
      const stu = await this.resolveAuthorizedStudentEnrollment(actor, null);
      const [wkRes, subRes, matRes, annRes, dbtRes] = await Promise.all([
        query(
          `SELECT fh.id, fh.item_kind, fh.due_at, shs.submission_status, shs.marks_obtained, shs.is_late
           FROM faculty_homework fh
           LEFT JOIN student_homework_submissions shs ON shs.homework_id = fh.id AND shs.student_id = $1
           WHERE fh.status = 'published'
             AND (fh.section_id = $2 OR EXISTS (SELECT 1 FROM homework_targets ht WHERE ht.homework_id = fh.id AND (ht.section_id = $2 OR ht.student_id = $1)))`,
          [stu.student_id, stu.section_id || 0]
        ),
        query(`SELECT COUNT(*)::int AS submitted_count FROM student_homework_submissions WHERE student_id = $1`, [stu.student_id]),
        query(`SELECT COUNT(*)::int AS materials_count FROM academic_learning_materials WHERE status = 'published' AND (section_id = $1 OR visibility = 'all_sections')`, [stu.section_id || 0]),
        query(`SELECT COUNT(*)::int AS ann_count FROM announcements WHERE is_active = TRUE AND (section_id IS NULL OR section_id = $1)`, [stu.section_id || 0]),
        query(`SELECT COUNT(*) FILTER (WHERE status = 'OPEN')::int AS open_doubts FROM student_doubts WHERE student_id = $1`, [stu.student_id]),
      ]);
      const items = wkRes.rows;
      return {
        perspective: role,
        student: stu,
        cards: {
          assigned_homework: items.filter((i) => i.item_kind === 'homework').length,
          pending_work: items.filter((i) => !i.submission_status || i.submission_status === 'resubmission_required').length,
          upcoming_assignments: items.filter((i) => i.item_kind === 'assignment' && toIsoDate(i.due_at) >= today).length,
          submitted_work: subRes.rows[0]?.submitted_count || 0,
          late_submissions: items.filter((i) => i.is_late).length,
          evaluated_work: items.filter((i) => i.submission_status === 'evaluated').length,
          study_materials: matRes.rows[0]?.materials_count || 0,
          announcements: annRes.rows[0]?.ann_count || 0,
          unanswered_doubts: dbtRes.rows[0]?.open_doubts || 0,
        },
      };
    }

    const facRow = role === 'faculty' ? (await query('SELECT id FROM faculty_profiles WHERE user_id = $1 AND is_deleted = FALSE LIMIT 1', [actor.id])).rows[0] : null;
    const facId = facRow?.id || null;

    const [hwStats, subStats, matStats, dbtStats, branchActivity] = await Promise.all([
      query(
        `SELECT COUNT(*) FILTER (WHERE item_kind = 'homework' AND status = 'published')::int AS active_homework,
                COUNT(*) FILTER (WHERE item_kind = 'assignment' AND status = 'published')::int AS active_assignments,
                COUNT(*) FILTER (WHERE item_kind = 'practical' AND status = 'published')::int AS active_practicals,
                COUNT(*) FILTER (WHERE status = 'published' AND due_at >= $2::date)::int AS upcoming_deadlines
         FROM faculty_homework
         WHERE ($1::uuid IS NULL OR faculty_id = $1)`,
        [facId, today]
      ),
      query(
        `SELECT COUNT(*)::int AS total_submissions,
                COUNT(*) FILTER (WHERE shs.is_late = TRUE)::int AS late_submissions,
                COUNT(*) FILTER (WHERE shs.submission_status IN ('submitted','late_submitted','under_review'))::int AS pending_evaluations,
                COUNT(*) FILTER (WHERE shs.submission_status = 'evaluated')::int AS evaluated_count
         FROM student_homework_submissions shs
         JOIN faculty_homework fh ON fh.id = shs.homework_id
         WHERE ($1::uuid IS NULL OR fh.faculty_id = $1)`,
        [facId]
      ),
      query(`SELECT COUNT(*)::int AS study_materials FROM academic_learning_materials WHERE status = 'published' AND ($1::uuid IS NULL OR faculty_id = $1)`, [facId]),
      query(`SELECT COUNT(*) FILTER (WHERE status IN ('OPEN','REOPENED'))::int AS open_doubts FROM student_doubts WHERE ($1::uuid IS NULL OR assigned_faculty_id = $1)`, [facId]),
      query(
        `SELECT b.code AS branch_code, b.name AS branch_name, COUNT(fh.id)::int AS work_count
         FROM branches b
         LEFT JOIN faculty_homework fh ON fh.branch_id = b.id AND fh.status = 'published'
         WHERE b.is_deleted = FALSE GROUP BY b.id, b.code, b.name ORDER BY b.display_order ASC`
      ),
    ]);

    const hw = hwStats.rows[0] || {};
    const sb = subStats.rows[0] || {};
    return {
      perspective: role,
      cards: {
        active_homework: hw.active_homework || 0,
        active_assignments: hw.active_assignments || 0,
        active_practicals: hw.active_practicals || 0,
        upcoming_deadlines: hw.upcoming_deadlines || 0,
        total_submissions: sb.total_submissions || 0,
        late_submissions: sb.late_submissions || 0,
        pending_evaluations: sb.pending_evaluations || 0,
        evaluated_count: sb.evaluated_count || 0,
        study_materials: matStats.rows[0]?.study_materials || 0,
        open_doubts: dbtStats.rows[0]?.open_doubts || 0,
      },
      branchActivity: branchActivity.rows,
    };
  },

  async listClassroomWork({ itemKind = null, branchId = null, sectionId = null, subjectId = null, status = null, studentId = null } = {}, actor) {
    const role = String(actor?.role || '').toLowerCase();
    if (role === 'accountant') throw ApiError.forbidden('Accountant does not have access to student homework submissions');

    if (role === 'student' || role === 'parent') {
      const stu = await this.resolveAuthorizedStudentEnrollment(actor, studentId || null);
      return (
        await query(
          `SELECT fh.*, sub.code AS subject_code, sub.name AS subject_name, b.code AS branch_code, s.code AS section_code,
                  shs.id AS my_submission_id, shs.submission_status, shs.submitted_at, shs.marks_obtained,
                  shs.feedback AS my_feedback, shs.is_late, shs.attempt_number, shs.resubmission_required,
                  (SELECT COALESCE(json_agg(att), '[]'::json) FROM faculty_homework_attachments att WHERE att.homework_id = fh.id) AS attachments
           FROM faculty_homework fh
           LEFT JOIN subjects sub ON sub.id = fh.subject_id
           LEFT JOIN branches b ON b.id = fh.branch_id
           LEFT JOIN sections s ON s.id = fh.section_id
           LEFT JOIN student_homework_submissions shs ON shs.homework_id = fh.id AND shs.student_id = $1
           WHERE fh.status = 'published'
             AND (fh.scheduled_publish_at IS NULL OR fh.scheduled_publish_at <= CURRENT_TIMESTAMP)
             AND (fh.section_id = $2 OR EXISTS (SELECT 1 FROM homework_targets ht WHERE ht.homework_id = fh.id AND (ht.section_id = $2 OR ht.student_id = $1)))
             AND ($3::text IS NULL OR fh.item_kind = $3::text)
             AND ($4::int IS NULL OR fh.subject_id = $4)
           ORDER BY fh.due_at ASC, fh.created_at DESC LIMIT 200`,
          [stu.student_id, stu.section_id || 0, itemKind || null, subjectId ? Number(subjectId) : null]
        )
      ).rows;
    }

    const facRow = role === 'faculty' ? (await query('SELECT id FROM faculty_profiles WHERE user_id = $1 AND is_deleted = FALSE LIMIT 1', [actor.id])).rows[0] : null;
    return (
      await query(
        `SELECT fh.*, sub.code AS subject_code, sub.name AS subject_name, b.code AS branch_code, s.code AS section_code,
                COUNT(DISTINCT shs.id)::int AS submission_count,
                COUNT(DISTINCT shs.id) FILTER (WHERE shs.submission_status = 'evaluated')::int AS evaluated_count,
                COUNT(DISTINCT shs.id) FILTER (WHERE shs.is_late = TRUE)::int AS late_count
         FROM faculty_homework fh
         LEFT JOIN subjects sub ON sub.id = fh.subject_id
         LEFT JOIN branches b ON b.id = fh.branch_id
         LEFT JOIN sections s ON s.id = fh.section_id
         LEFT JOIN student_homework_submissions shs ON shs.homework_id = fh.id
         WHERE ($1::uuid IS NULL OR fh.faculty_id = $1)
           AND ($2::text IS NULL OR fh.item_kind = $2::text)
           AND ($3::int IS NULL OR fh.branch_id = $3)
           AND ($4::int IS NULL OR fh.section_id = $4)
           AND ($5::int IS NULL OR fh.subject_id = $5)
           AND ($6::text IS NULL OR fh.status = $6::text)
         GROUP BY fh.id, sub.code, sub.name, b.code, s.code
         ORDER BY fh.created_at DESC LIMIT 200`,
        [facRow?.id || null, itemKind || null, branchId ? Number(branchId) : null, sectionId ? Number(sectionId) : null, subjectId ? Number(subjectId) : null, status || null]
      )
    ).rows;
  },

  async createClassroomWork(payload, actor) {
    return withTransaction(async (client) => {
      const fac = await this.verifyFacultyClassAccess(client, actor, payload.sectionId, payload.subjectId);
      // Validate extra multi-section targets too if provided!
      const allSecIds = Array.from(new Set([Number(payload.sectionId), ...(payload.targetSectionIds || [])]));
      for (const sid of allSecIds) {
        await this.verifyFacultyClassAccess(client, actor, sid, payload.subjectId);
      }

      const [subMeta, secMeta] = await Promise.all([
        client.query('SELECT name FROM subjects WHERE id = $1 LIMIT 1', [payload.subjectId]),
        client.query('SELECT code, name, academic_year_id, year_id FROM sections WHERE id = $1 LIMIT 1', [payload.sectionId]),
      ]);
      const subjectName = subMeta.rows[0]?.name || 'Subject';
      const secRow = secMeta.rows[0] || {};
      const ayId = payload.academicYearId || secRow.academic_year_id || null;

      const hw = (
        await client.query(
          `INSERT INTO faculty_homework (
             item_kind, title, description, instructions, learning_objectives, evaluation_criteria,
             subject_id, subject_name, branch_id, year_id, section_id, section_name, academic_year_id,
             faculty_id, faculty_name, homework_type, assigned_at, due_at, due_time, priority,
             maximum_marks, allow_late_submission, require_late_approval, late_penalty_percent,
             allow_resubmission, max_resubmissions, submission_type, allowed_file_types,
             status, scheduled_publish_at, unit_id, target_scope, experiment_number, materials_required, procedure_steps, allow_external_link
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17::date,$18::date,$19::time,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31,$32,$33,$34,$35,$36)
           RETURNING *`,
          [
            payload.itemKind || 'homework',
            payload.title,
            payload.description,
            payload.instructions || null,
            payload.learningObjectives || null,
            payload.evaluationCriteria || null,
            payload.subjectId,
            subjectName,
            payload.branchId,
            payload.yearId || secRow.year_id || 1,
            payload.sectionId,
            secRow.code || secRow.name || '',
            ayId,
            fac?.id || null,
            fac?.full_name || actor.email,
            payload.homeworkType || 'written',
            payload.assignedAt || new Date().toISOString().slice(0, 10),
            payload.dueAt,
            payload.dueTime || '23:59:00',
            payload.priority || 'normal',
            payload.maximumMarks ?? null,
            Boolean(payload.allowLateSubmission),
            Boolean(payload.requireLateApproval),
            payload.latePenaltyPercent ?? 0,
            Boolean(payload.allowResubmission),
            payload.maxResubmissions ?? 3,
            payload.submissionType || 'both',
            payload.allowedFileTypes || ['pdf', 'doc', 'docx', 'png', 'jpg', 'jpeg', 'zip'],
            payload.status || 'published',
            payload.scheduledPublishAt || null,
            payload.unitId || null,
            payload.targetStudentIds?.length ? 'selected_students' : allSecIds.length > 1 ? 'multi_section' : 'section',
            payload.experimentNumber || null,
            payload.materialsRequired || null,
            payload.procedureSteps || null,
            Boolean(payload.allowExternalLink ?? true),
          ]
        )
      ).rows[0];

      for (const sid of allSecIds) {
        if (!payload.targetStudentIds?.length) {
          await client.query('INSERT INTO homework_targets (homework_id, section_id) VALUES ($1,$2)', [hw.id, sid]);
        }
      }
      for (const stId of payload.targetStudentIds || []) {
        await client.query('INSERT INTO homework_targets (homework_id, student_id) VALUES ($1,$2)', [hw.id, stId]);
      }

      for (const att of payload.attachments || []) {
        await client.query(
          `INSERT INTO faculty_homework_attachments (homework_id, file_name, file_type, file_size, storage_bucket, storage_path, file_url, uploaded_by)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
          [hw.id, att.fileName, att.fileType, att.fileSize, att.storageBucket, att.storagePath, att.fileUrl, actor?.id || null]
        );
      }

      await client.query(
        `INSERT INTO homework_versions (homework_id, version_number, previous_due_at, new_due_at, change_summary, snapshot_json, changed_by)
         VALUES ($1, 1, $2::date, $2::date, $3, $4, $5)`,
        [hw.id, payload.dueAt, `Initial ${payload.status} version`, JSON.stringify(hw), actor?.id || null]
      );

      await client.query(
        `INSERT INTO academic_document_audit_logs (document_type, document_id, action, user_id, user_role, reason)
         VALUES ($1, $2, 'UPLOADED', $3, $4, $5)`,
        [payload.itemKind, hw.id, actor?.id || null, actor?.role || 'faculty', `${payload.title} (${payload.status})`]
      );

      if (payload.status === 'published') {
        const targetStudents = (
          await client.query(
            `SELECT sp.user_id FROM student_enrollments se
             JOIN student_profiles sp ON sp.id = se.student_id
             WHERE se.section_id = ANY($1::int[]) AND se.status = 'enrolled' AND sp.user_id IS NOT NULL LIMIT 100`,
            [allSecIds]
          )
        ).rows;
        for (const s of targetStudents) {
          await client.query(
            `INSERT INTO notifications (user_id, title, message, notification_type, action_url)
             VALUES ($1,$2,$3,'CLASSROOM_WORK_PUBLISHED','/student/learning-portal')`,
            [s.user_id, `New ${payload.itemKind}: ${payload.title}`, `Due on ${payload.dueAt} for ${subjectName}.`]
          ).catch(() => {});
        }
      }

      invalidateClassroomCaches();
      return hw;
    });
  },

  async extendWorkDeadline(homeworkId, { newDueAt, extensionReason }, actor) {
    return withTransaction(async (client) => {
      const hw = (await client.query('SELECT * FROM faculty_homework WHERE id = $1 LIMIT 1 FOR UPDATE', [homeworkId])).rows[0];
      if (!hw) throw ApiError.notFound('Homework/Assignment not found');
      await this.verifyFacultyClassAccess(client, actor, hw.section_id, hw.subject_id);

      const nextVer = Number(hw.version_number || 1) + 1;
      const upd = (
        await client.query(
          `UPDATE faculty_homework SET due_at = $2::date, version_number = $3, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`,
          [homeworkId, newDueAt, nextVer]
        )
      ).rows[0];

      await client.query(
        `INSERT INTO homework_versions (homework_id, version_number, previous_due_at, new_due_at, change_summary, snapshot_json, changed_by)
         VALUES ($1,$2,$3::date,$4::date,$5,$6,$7)`,
        [homeworkId, nextVer, hw.due_at, newDueAt, `Deadline Extended: ${extensionReason}`, JSON.stringify(upd), actor?.id || null]
      );
      invalidateClassroomCaches();
      return upd;
    });
  },

  async submitStudentWork(homeworkId, payload, actor) {
    return withTransaction(async (client) => {
      const stu = await this.resolveAuthorizedStudentEnrollment(actor, null);
      const hw = (await client.query("SELECT * FROM faculty_homework WHERE id = $1 AND status = 'published' LIMIT 1", [homeworkId])).rows[0];
      if (!hw) throw ApiError.notFound('Published homework or assignment not found');

      // Validate student is targeted (enrolled section or explicit target)
      const targeted =
        hw.section_id === stu.section_id ||
        (await client.query('SELECT 1 FROM homework_targets WHERE homework_id = $1 AND (section_id = $2 OR student_id = $3) LIMIT 1', [homeworkId, stu.section_id || 0, stu.student_id])).rows.length > 0;
      if (!targeted) throw ApiError.forbidden('You are not assigned to this section work', 'STUDENT_NOT_TARGETED');

      // Validate file types if uploaded
      const allowed = new Set((hw.allowed_file_types || []).map((x) => x.toLowerCase()));
      for (const f of payload.files || []) {
        const ext = String(f.fileName || '').split('.').pop()?.toLowerCase();
        if (allowed.size && ext && !allowed.has(ext)) {
          throw ApiError.badRequest(`File extension '.${ext}' is not permitted for this assignment.`, 'DISALLOWED_FILE_EXTENSION');
        }
      }

      if (!payload.submissionText && !payload.externalLinkUrl && !(payload.files || []).length) {
        throw ApiError.badRequest('Provide written response, uploaded file, or external link to submit.', 'EMPTY_SUBMISSION');
      }

      const deadlineDt = new Date(`${toIsoDate(hw.due_at)}T${hw.due_time || '23:59:00'}`);
      const isLate = new Date() > deadlineDt;
      if (isLate && !hw.allow_late_submission) {
        throw ApiError.conflict('Deadline has passed and late submissions are disabled for this assignment.', 'LATE_SUBMISSION_REJECTED');
      }

      const existing = (await client.query('SELECT * FROM student_homework_submissions WHERE homework_id = $1 AND student_id = $2 FOR UPDATE', [homeworkId, stu.student_id])).rows[0];
      if (existing) {
        if (!hw.allow_resubmission) {
          throw ApiError.conflict('Resubmission is disabled; duplicate submission blocked.', 'DUPLICATE_SUBMISSION_BLOCKED');
        }
        if (Number(existing.attempt_number) >= Number(hw.max_resubmissions || 3)) {
          throw ApiError.conflict(`Maximum resubmission limit (${hw.max_resubmissions}) reached.`, 'MAX_RESUBMISSIONS_REACHED');
        }
      }

      const attemptNo = existing ? Number(existing.attempt_number) + 1 : 1;
      const nextStatus = isLate ? 'late_submitted' : 'submitted';

      let subRow;
      if (existing) {
        subRow = (
          await client.query(
            `UPDATE student_homework_submissions
             SET submission_text = $2, external_link_url = $3, submission_remarks = $4,
                 submission_status = $5, is_late = $6, attempt_number = $7, resubmission_required = FALSE,
                 submitted_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
             WHERE id = $1 RETURNING *`,
            [existing.id, payload.submissionText || null, payload.externalLinkUrl || null, payload.submissionRemarks || null, nextStatus, isLate, attemptNo]
          )
        ).rows[0];
      } else {
        subRow = (
          await client.query(
            `INSERT INTO student_homework_submissions (
               homework_id, student_id, enrollment_id, student_admission_no, student_roll_no, student_name,
               submission_text, external_link_url, submission_remarks, submission_status, is_late, attempt_number
             ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
            [
              homeworkId,
              stu.student_id,
              stu.enrollment_id,
              stu.admission_number,
              stu.roll_number || null,
              stu.student_name,
              payload.submissionText || null,
              payload.externalLinkUrl || null,
              payload.submissionRemarks || null,
              nextStatus,
              isLate,
              attemptNo,
            ]
          )
        ).rows[0];
      }

      const fileSnapshots = [];
      for (const f of payload.files || []) {
        const insF = (
          await client.query(
            `INSERT INTO student_homework_submission_files (submission_id, file_name, file_type, file_size, storage_bucket, storage_path, file_url)
             VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
            [subRow.id, f.fileName, f.fileType, f.fileSize, f.storageBucket, f.storagePath, f.fileUrl]
          )
        ).rows[0];
        fileSnapshots.push(insF);
      }

      await client.query(
        `INSERT INTO homework_submission_versions (submission_id, attempt_number, submission_text, external_link_url, files_snapshot, is_late)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [subRow.id, attemptNo, payload.submissionText || null, payload.externalLinkUrl || null, JSON.stringify(fileSnapshots), isLate]
      );

      // Notify assigned faculty cleanly
      if (hw.faculty_id) {
        const fUser = (await client.query('SELECT user_id FROM faculty_profiles WHERE id = $1 LIMIT 1', [hw.faculty_id])).rows[0];
        if (fUser?.user_id) {
          await client.query(
            `INSERT INTO notifications (user_id, title, message, notification_type)
             VALUES ($1,$2,$3,'HOMEWORK_SUBMITTED')`,
            [fUser.user_id, `Submission ${isLate ? '(LATE) ' : ''}: ${hw.title}`, `${stu.student_name} (${stu.admission_number}) submitted Attempt #${attemptNo}.`]
          ).catch(() => {});
        }
      }

      invalidateClassroomCaches();
      return { submission: subRow, files: fileSnapshots };
    });
  },

  async listSubmissions({ homeworkId = null, status = null, lateOnly = false } = {}, actor) {
    const role = String(actor?.role || '').toLowerCase();
    if (role === 'accountant') throw ApiError.forbidden('Accountant cannot access student academic submissions');

    if (role === 'student' || role === 'parent') {
      const stu = await this.resolveAuthorizedStudentEnrollment(actor, null);
      return (
        await query(
          `SELECT shs.*, fh.title AS homework_title, fh.item_kind, fh.maximum_marks, fh.due_at, sub.name AS subject_name,
                  (SELECT COALESCE(json_agg(f), '[]'::json) FROM student_homework_submission_files f WHERE f.submission_id = shs.id) AS files,
                  (SELECT COALESCE(json_agg(v ORDER BY v.attempt_number DESC), '[]'::json) FROM homework_submission_versions v WHERE v.submission_id = shs.id) AS versions
           FROM student_homework_submissions shs
           JOIN faculty_homework fh ON fh.id = shs.homework_id
           LEFT JOIN subjects sub ON sub.id = fh.subject_id
           WHERE shs.student_id = $1 AND ($2::uuid IS NULL OR shs.homework_id = $2)
           ORDER BY shs.submitted_at DESC LIMIT 150`,
          [stu.student_id, homeworkId || null]
        )
      ).rows;
    }

    const facRow = role === 'faculty' ? (await query('SELECT id FROM faculty_profiles WHERE user_id = $1 AND is_deleted = FALSE LIMIT 1', [actor.id])).rows[0] : null;
    return (
      await query(
        `SELECT shs.*, fh.title AS homework_title, fh.item_kind, fh.maximum_marks, fh.due_at, fh.section_id, sub.name AS subject_name, s.code AS section_code,
                (SELECT COALESCE(json_agg(f), '[]'::json) FROM student_homework_submission_files f WHERE f.submission_id = shs.id) AS files,
                (SELECT COALESCE(json_agg(v ORDER BY v.attempt_number DESC), '[]'::json) FROM homework_submission_versions v WHERE v.submission_id = shs.id) AS versions
         FROM student_homework_submissions shs
         JOIN faculty_homework fh ON fh.id = shs.homework_id
         LEFT JOIN subjects sub ON sub.id = fh.subject_id
         LEFT JOIN sections s ON s.id = fh.section_id
         WHERE ($1::uuid IS NULL OR fh.faculty_id = $1)
           AND ($2::uuid IS NULL OR shs.homework_id = $2)
           AND ($3::text IS NULL OR shs.submission_status = $3::text)
           AND ($4::boolean = FALSE OR shs.is_late = TRUE)
         ORDER BY shs.submitted_at DESC LIMIT 200`,
        [facRow?.id || null, homeworkId || null, status || null, Boolean(lateOnly)]
      )
    ).rows;
  },

  async evaluateSubmission(submissionId, payload, actor) {
    const out = await withTransaction(async (client) => {
      const sub = (
        await client.query(
          `SELECT shs.*, fh.section_id, fh.subject_id, fh.maximum_marks, fh.title AS homework_title
           FROM student_homework_submissions shs
           JOIN faculty_homework fh ON fh.id = shs.homework_id
           WHERE shs.id = $1 LIMIT 1 FOR UPDATE`,
          [submissionId]
        )
      ).rows[0];
      if (!sub) throw ApiError.notFound('Submission record not found');

      const evaluator = await this.verifyFacultyClassAccess(client, actor, sub.section_id, sub.subject_id);
      if (sub.maximum_marks !== null && Number(payload.marksObtained) > Number(sub.maximum_marks)) {
        throw ApiError.badRequest(`Marks obtained (${payload.marksObtained}) cannot exceed maximum marks (${sub.maximum_marks}).`, 'MARKS_EXCEED_MAXIMUM');
      }

      const nextStatus = payload.resubmissionRequired ? 'resubmission_required' : 'evaluated';
      const upd = (
        await client.query(
          `UPDATE student_homework_submissions
           SET marks_obtained = $2, feedback = $3, strengths = $4, areas_for_improvement = $5,
               correction_instructions = $6, resubmission_required = $7,
               submission_status = $8, evaluated_by = $9, evaluated_by_name = $10,
               evaluated_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
           WHERE id = $1 RETURNING *`,
          [
            submissionId,
            payload.marksObtained,
            payload.feedback,
            payload.strengths || null,
            payload.areasForImprovement || null,
            payload.correctionInstructions || null,
            Boolean(payload.resubmissionRequired),
            nextStatus,
            evaluator?.id || null,
            evaluator?.full_name || actor.email,
          ]
        )
      ).rows[0];

      await client.query(
        `INSERT INTO homework_evaluation_history (submission_id, marks_obtained, previous_marks, feedback, strengths, areas_for_improvement, resubmission_required, evaluated_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [submissionId, payload.marksObtained, sub.marks_obtained, payload.feedback, payload.strengths || null, payload.areasForImprovement || null, Boolean(payload.resubmissionRequired), actor?.id || null]
      );

      const stuUser = (await client.query('SELECT user_id, college_email FROM student_profiles WHERE id = $1 LIMIT 1', [sub.student_id])).rows[0];
      if (stuUser?.user_id) {
        await client.query(
          `INSERT INTO notifications (user_id, title, message, notification_type, action_url)
           VALUES ($1,$2,$3,'ASSIGNMENT_EVALUATED','/student/learning-portal')`,
          [stuUser.user_id, `Evaluated: ${sub.homework_title}`, `Marks: ${payload.marksObtained}/${sub.maximum_marks || '-'} • Feedback: ${payload.feedback}`]
        ).catch(() => {});
      }

      invalidateClassroomCaches();
      return { evaluated: upd, stuEmail: stuUser?.college_email || null, hwTitle: sub.homework_title };
    });

    if (out.stuEmail) {
      await sendTransactionalEmail({
        to: out.stuEmail,
        subject: `Assignment Evaluated: ${out.hwTitle}`,
        textContent: `Your submission has been evaluated. Marks: ${out.evaluated.marks_obtained}. Feedback: ${out.evaluated.feedback}`,
      }).catch(() => {});
    }
    return out.evaluated;
  },
};
