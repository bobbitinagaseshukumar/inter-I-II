import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { invalidateExamCaches } from './examPlanning.service.js';

export const MarksWorkflowService = {
  async assertFacultyAssignedToSubject(actor, es) {
    const role = String(actor?.role || '').toLowerCase();
    if (['chairman', 'super_admin', 'principal'].includes(role)) return null;
    if (role !== 'faculty') throw ApiError.forbidden('Role is not permitted to enter examination marks');

    const fac = (await query('SELECT id FROM faculty_profiles WHERE user_id = $1 AND is_deleted = FALSE LIMIT 1', [actor.id])).rows[0];
    if (!fac) throw ApiError.forbidden('Faculty profile not linked to account');

    if (es.faculty_id === fac.id || es.examiner_id === fac.id) return fac.id;

    const [ssa, tse, sta] = await Promise.all([
      query(
        "SELECT 1 FROM section_subject_assignments WHERE subject_id = $1 AND faculty_id = $2 AND status = 'ACTIVE' AND ($3::int IS NULL OR section_id = $3) LIMIT 1",
        [es.subject_id, fac.id, es.section_id || null]
      ),
      query(
        "SELECT 1 FROM timetable_schedule_entries WHERE subject_id = $1 AND faculty_id = $2 AND UPPER(COALESCE(status,'scheduled')) IN ('SCHEDULED','ACTIVE','PUBLISHED') AND ($3::int IS NULL OR section_id = $3) LIMIT 1",
        [es.subject_id, fac.id, es.section_id || null]
      ),
      query(
        "SELECT 1 FROM section_teacher_assignments WHERE faculty_id = $1 AND status = 'ACTIVE' AND ($2::int IS NULL OR section_id = $2) LIMIT 1",
        [fac.id, es.section_id || null]
      ),
    ]);

    if (!ssa.rows.length && !tse.rows.length && !sta.rows.length) {
      throw ApiError.forbidden('Faculty members may only enter marks for subjects and classes assigned to them', 'FACULTY_SUBJECT_UNAUTHORIZED');
    }
    return fac.id;
  },

  async listAssessmentComponents({ academicYearId = null, branchId = null, subjectId = null } = {}) {
    return (
      await query(
        `SELECT ac.*, sub.code AS subject_code, sub.name AS subject_name, b.code AS branch_code
         FROM assessment_configs ac
         JOIN subjects sub ON sub.id = ac.subject_id
         JOIN branches b ON b.id = ac.branch_id
         WHERE ($1::int IS NULL OR ac.academic_year_id = $1)
           AND ($2::int IS NULL OR ac.branch_id = $2)
           AND ($3::int IS NULL OR ac.subject_id = $3)
           AND ac.status <> 'archived'
         ORDER BY ac.created_at DESC`,
        [academicYearId ? Number(academicYearId) : null, branchId ? Number(branchId) : null, subjectId ? Number(subjectId) : null]
      )
    ).rows;
  },

  async createAssessmentComponent(payload, actor) {
    if (Number(payload.minimumPassingMarks) > Number(payload.maximumMarks)) {
      throw ApiError.badRequest('Minimum passing marks cannot exceed component maximum marks');
    }
    const existWeight = (
      await query(
        `SELECT COALESCE(SUM(weightage), 0)::numeric AS total_w
         FROM assessment_configs
         WHERE academic_year_id = $1 AND branch_id = $2 AND subject_id = $3 AND status = 'active'
           AND assessment_type IN ('unit_test','assignment','midterm','practical','project','viva','internal')`,
        [payload.academicYearId, payload.branchId, payload.subjectId]
      )
    ).rows[0].total_w;

    if (Number(existWeight) + Number(payload.weightage) > 100) {
      throw ApiError.badRequest(
        `Total internal weightage (${Number(existWeight) + Number(payload.weightage)}%) exceeds 100% scheme limit`,
        'WEIGHTAGE_EXCEEDED'
      );
    }

    const secYear = payload.sectionId ? (await query('SELECT year_id FROM sections WHERE id = $1', [payload.sectionId])).rows[0]?.year_id : null;
    const yearId = payload.yearId || secYear || (await query('SELECT id FROM years ORDER BY id ASC LIMIT 1')).rows[0]?.id || 1;

    return (
      await query(
        `INSERT INTO assessment_configs (
           academic_year_id, branch_id, year_id, section_id, subject_id, assessment_name, assessment_type,
           maximum_marks, minimum_passing_marks, weightage, status, created_by
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'active',$11) RETURNING *`,
        [
          payload.academicYearId, payload.branchId, yearId, payload.sectionId || null, payload.subjectId,
          payload.assessmentName, payload.assessmentType, payload.maximumMarks, payload.minimumPassingMarks,
          payload.weightage, actor?.id || null,
        ]
      )
    ).rows[0];
  },

  async getMarksSheet({ examinationSubjectId }, actor) {
    const es = (
      await query(
        `SELECT es.*, e.academic_year_id, e.title AS exam_title, sub.code AS subject_code, sub.name AS subject_name, b.code AS branch_code
         FROM examination_subjects es
         JOIN examinations e ON e.id = es.examination_id
         JOIN subjects sub ON sub.id = es.subject_id
         JOIN branches b ON b.id = es.branch_id
         WHERE es.id = $1`,
        [Number(examinationSubjectId)]
      )
    ).rows[0];
    if (!es) throw ApiError.notFound('Scheduled examination subject not found');
    await this.assertFacultyAssignedToSubject(actor, es);

    const [sessRes, regStudentsRes] = await Promise.all([
      query('SELECT * FROM assessment_sessions WHERE examination_subject_id = $1 ORDER BY created_at DESC LIMIT 1', [es.id]),
      query(
        `SELECT er.student_id, er.enrollment_id, er.registration_status, er.eligibility_status,
                se.roll_number, sp.admission_number, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS full_name,
                sm.id AS student_marks_id, sm.marks_obtained, sm.marks_status, sm.internal_marks,
                sm.external_marks, sm.practical_marks, sm.viva_marks, sm.remarks
         FROM examination_registrations er
         JOIN student_profiles sp ON sp.id = er.student_id
         LEFT JOIN student_enrollments se ON se.id = er.enrollment_id
         LEFT JOIN assessment_sessions ats ON ats.examination_subject_id = $1
         LEFT JOIN student_marks sm ON sm.assessment_session_id = ats.id AND sm.student_id = er.student_id
         WHERE er.examination_id = $2
           AND er.registration_status IN ('registered','approved')
           AND ($3::int IS NULL OR se.branch_id = $3)
           AND ($4::int IS NULL OR se.section_id = $4)
         ORDER BY se.roll_number NULLS LAST, sp.first_name ASC`,
        [es.id, es.examination_id, es.branch_id, es.section_id || null]
      ),
    ]);

    return { subjectSchedule: es, session: sessRes.rows[0] || null, students: regStudentsRes.rows };
  },

  async saveBulkMarks(payload, actor) {
    const es = (
      await query(
        `SELECT es.*, e.academic_year_id, e.results_published, sub.name AS subject_name
         FROM examination_subjects es JOIN examinations e ON e.id = es.examination_id JOIN subjects sub ON sub.id = es.subject_id
         WHERE es.id = $1`,
        [payload.examinationSubjectId]
      )
    ).rows[0];
    if (!es) throw ApiError.notFound('Scheduled examination subject not found');
    if (Number(es.examination_id) !== Number(payload.examinationId)) {
      throw ApiError.badRequest('Subject schedule does not belong to selected examination', 'EXAM_MISMATCH');
    }

    const facultyId = await this.assertFacultyAssignedToSubject(actor, es);

    const maxAllowed =
      payload.componentCategory === 'internal'
        ? Number(es.internal_max_marks || es.maximum_marks)
        : payload.componentCategory === 'practical'
        ? Number(es.practical_max_marks || es.maximum_marks)
        : payload.componentCategory === 'external_theory'
        ? Number(es.external_max_marks || es.maximum_marks)
        : Number(es.maximum_marks);

    // Validate marks bounds on backend before starting transaction
    const seenStudents = new Set();
    for (const item of payload.entries) {
      if (seenStudents.has(item.studentId)) {
        throw ApiError.conflict(`Duplicate student entry in marks submission`, 'DUPLICATE_MARKS_ROW');
      }
      seenStudents.add(item.studentId);

      const m = Number(item.marksObtained ?? 0);
      if (Number.isNaN(m) || m < 0) {
        throw ApiError.badRequest('Marks cannot be below 0', 'NEGATIVE_MARKS_INVALID');
      }
      if (m > maxAllowed) {
        throw ApiError.badRequest(`Marks obtained (${m}) exceed maximum allowed (${maxAllowed}) for ${es.subject_name}`, 'MARKS_EXCEED_MAX');
      }
    }

    return withTransaction(async (client) => {
      // Find or create canonical assessment_config + assessment_session for this examination_subject_id
      let sess = (
        await client.query(
          'SELECT * FROM assessment_sessions WHERE examination_subject_id = $1 AND LOWER(COALESCE(component_category,\'combined\')) = LOWER($2) FOR UPDATE',
          [es.id, payload.componentCategory]
        )
      ).rows[0];

      if (sess && ['approved', 'published', 'locked'].includes(sess.status)) {
        throw ApiError.conflict(
          `Marks session is already "${sess.status}" and locked against normal editing. Authorized post-approval correction is required.`,
          'MARKS_LOCKED_AFTER_APPROVAL'
        );
      }

      if (!sess) {
        const cfgType = payload.componentCategory === 'practical' ? 'practical' : payload.componentCategory === 'internal' ? 'internal' : 'final_theory';
        const acfg = (
          await client.query(
            `INSERT INTO assessment_configs (
               academic_year_id, branch_id, year_id, section_id, subject_id, assessment_name, assessment_type,
               maximum_marks, minimum_passing_marks, weightage, status, created_by
             ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,100,'active',$10) RETURNING *`,
            [es.academic_year_id, es.branch_id, es.year_id, es.section_id || null, es.subject_id, `${es.subject_name} (${payload.componentCategory})`, cfgType, maxAllowed, Number(es.passing_marks || 0), actor?.id || null]
          )
        ).rows[0];

        sess = (
          await client.query(
            `INSERT INTO assessment_sessions (
               assessment_config_id, examination_id, examination_subject_id, academic_year_id, subject_id,
               branch_id, year_id, section_id, faculty_id, component_category, maximum_marks, minimum_passing_marks,
               assessment_date, status, remarks, created_by
             ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::date,$14,$15,$16) RETURNING *`,
            [
              acfg.id, es.examination_id, es.id, es.academic_year_id, es.subject_id,
              es.branch_id, es.year_id, es.section_id || payload.sectionId || null, facultyId,
              payload.componentCategory, maxAllowed, Number(es.passing_marks || 0),
              payload.assessmentDate || es.exam_date, payload.submitForVerification ? 'submitted' : 'draft', payload.remarks || null, actor?.id || null,
            ]
          )
        ).rows[0];
      } else if (payload.submitForVerification) {
        sess = (await client.query("UPDATE assessment_sessions SET status = 'submitted', updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *", [sess.id])).rows[0];
      }

      const saved = [];
      for (const item of payload.entries) {
        // Must be registered in examination_registrations!
        const reg = (
          await client.query(
            "SELECT id, enrollment_id FROM examination_registrations WHERE examination_id = $1 AND student_id = $2 AND registration_status IN ('registered','approved') LIMIT 1",
            [es.examination_id, item.studentId]
          )
        ).rows[0];
        if (!reg) {
          throw ApiError.badRequest(`Student ${item.studentId} is not registered for this examination`, 'UNREGISTERED_STUDENT_MARKS');
        }

        const effectiveMarks = item.marksStatus === 'absent' ? 0 : Number(item.marksObtained ?? 0);
        const prev = (await client.query('SELECT * FROM student_marks WHERE assessment_session_id = $1 AND student_id = $2', [sess.id, item.studentId])).rows[0];

        const up = (
          await client.query(
            `INSERT INTO student_marks (
               assessment_session_id, examination_id, examination_subject_id, student_id, enrollment_id,
               marks_obtained, marks_status, internal_marks, external_marks, practical_marks, viva_marks,
               maximum_marks, remarks, entered_by, updated_by, entered_at, updated_at
             ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$14,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
             ON CONFLICT (assessment_session_id, student_id) DO UPDATE SET
               marks_obtained = EXCLUDED.marks_obtained,
               marks_status = EXCLUDED.marks_status,
               internal_marks = COALESCE(EXCLUDED.internal_marks, student_marks.internal_marks),
               external_marks = COALESCE(EXCLUDED.external_marks, student_marks.external_marks),
               practical_marks = COALESCE(EXCLUDED.practical_marks, student_marks.practical_marks),
               viva_marks = COALESCE(EXCLUDED.viva_marks, student_marks.viva_marks),
               remarks = COALESCE(EXCLUDED.remarks, student_marks.remarks),
               updated_by = EXCLUDED.updated_by, updated_at = CURRENT_TIMESTAMP
             RETURNING *`,
            [
              sess.id, es.examination_id, es.id, item.studentId, reg.enrollment_id,
              effectiveMarks, item.marksStatus,
              item.internalMarks ?? 0, item.externalMarks ?? 0, item.practicalMarks ?? 0, item.vivaMarks ?? 0,
              maxAllowed, item.remarks || null, actor?.id || null,
            ]
          )
        ).rows[0];
        saved.push(up);

        await client.query(
          `INSERT INTO marks_audit_logs (student_marks_id, assessment_session_id, action, previous_values, new_values, changed_by, reason)
           VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [up.id, sess.id, prev ? 'updated' : 'created', prev ? JSON.stringify(prev) : null, JSON.stringify(up), actor?.id || null, payload.remarks || 'Marks entry']
        );
      }

      if (payload.submitForVerification) {
        await client.query(
          `INSERT INTO marks_submissions (assessment_session_id, submitted_by, submission_status, verification_status)
           VALUES ($1,$2,'submitted','pending')`,
          [sess.id, actor?.id || null]
        );
      }

      invalidateExamCaches();
      return { session: sess, marks: saved };
    });
  },

  async validateMarksImport({ examinationId, examinationSubjectId, rows = [] }) {
    const es = (await query('SELECT * FROM examination_subjects WHERE id = $1 AND examination_id = $2', [examinationSubjectId, examinationId])).rows[0];
    if (!es) throw ApiError.notFound('Scheduled examination subject not found');
    const regRows = (
      await query(
        `SELECT er.student_id, sp.admission_number, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS full_name
         FROM examination_registrations er JOIN student_profiles sp ON sp.id = er.student_id
         WHERE er.examination_id = $1 AND er.registration_status IN ('registered','approved')`,
        [examinationId]
      )
    ).rows;
    const byAdm = new Map(regRows.map((r) => [String(r.admission_number || '').toUpperCase(), r]));
    const seen = new Set();
    const validRows = [];
    const invalidRows = [];

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const adm = String(r.admissionNumber || '').trim().toUpperCase();
      const stu = byAdm.get(adm);
      const val = Number(r.marksObtained);
      const errors = [];
      if (!stu) errors.push('Student not registered for this exam');
      if (seen.has(adm)) errors.push('Duplicate row in file');
      if (Number.isNaN(val) || val < 0 || val > Number(es.maximum_marks)) errors.push(`Marks must be 0-${es.maximum_marks}`);
      seen.add(adm);

      if (errors.length) invalidRows.push({ rowNumber: i + 1, ...r, errors });
      else validRows.push({ rowNumber: i + 1, studentId: stu.student_id, fullName: stu.full_name, admissionNumber: adm, marksObtained: val });
    }

    return { totalRows: rows.length, validCount: validRows.length, invalidCount: invalidRows.length, validRows, invalidRows };
  },

  // Verification & Approval Workflow
  async listSessions({ examinationId = null, status = null } = {}) {
    return (
      await query(
        `SELECT ats.*, e.title AS exam_title, sub.code AS subject_code, sub.name AS subject_name,
                b.code AS branch_code, s.code AS section_code,
                TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS faculty_name,
                (SELECT COUNT(*)::int FROM student_marks sm WHERE sm.assessment_session_id = ats.id) AS marks_count
         FROM assessment_sessions ats
         LEFT JOIN examinations e ON e.id = ats.examination_id
         LEFT JOIN subjects sub ON sub.id = ats.subject_id
         LEFT JOIN branches b ON b.id = ats.branch_id
         LEFT JOIN sections s ON s.id = ats.section_id
         LEFT JOIN faculty_profiles fp ON fp.id = ats.faculty_id
         WHERE ($1::int IS NULL OR ats.examination_id = $1)
           AND ($2::text IS NULL OR ats.status = $2)
         ORDER BY ats.updated_at DESC`,
        [examinationId ? Number(examinationId) : null, status || null]
      )
    ).rows;
  },

  async transitionSessionStatus(sessionId, action, remarks, actor) {
    return withTransaction(async (client) => {
      const sess = (await client.query('SELECT * FROM assessment_sessions WHERE id = $1 FOR UPDATE', [sessionId])).rows[0];
      if (!sess) throw ApiError.notFound('Marks session not found');

      let nextStatus = sess.status;
      if (action === 'SUBMIT') {
        nextStatus = 'submitted';
        await client.query("INSERT INTO marks_submissions (assessment_session_id, submitted_by, submission_status, verification_status) VALUES ($1,$2,'submitted','pending')", [sessionId, actor?.id || null]);
      } else if (action === 'VERIFY') {
        if (sess.status !== 'submitted') throw ApiError.badRequest('Only submitted marks can be verified');
        nextStatus = 'verified';
        await client.query("UPDATE assessment_sessions SET status = 'verified', verified_by = $2, verified_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = $1", [sessionId, actor?.id || null]);
        await client.query("UPDATE marks_submissions SET verification_status = 'verified', verified_by = $2, verified_at = CURRENT_TIMESTAMP, verification_remarks = $3 WHERE assessment_session_id = $1", [sessionId, actor?.id || null, remarks || 'Verified cleanly']);
      } else if (action === 'RETURN' || action === 'REJECT') {
        nextStatus = 'rejected';
        await client.query("UPDATE assessment_sessions SET status = 'rejected', remarks = COALESCE($2, remarks), updated_at = CURRENT_TIMESTAMP WHERE id = $1", [sessionId, remarks || 'Returned for correction']);
        await client.query("UPDATE marks_submissions SET submission_status = 'returned', verification_status = 'rejected', verification_remarks = $2 WHERE assessment_session_id = $1", [sessionId, remarks || 'Returned']);
      } else if (action === 'APPROVE') {
        if (sess.status !== 'verified') {
          throw ApiError.conflict('Unverified marks cannot be approved. Complete Marks Verification first.', 'UNVERIFIED_MARKS_CANNOT_APPROVE');
        }
        nextStatus = 'approved';
        await client.query("UPDATE assessment_sessions SET status = 'approved', approved_by = $2, approved_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = $1", [sessionId, actor?.id || null]);
        await client.query("UPDATE marks_submissions SET submission_status = 'approved' WHERE assessment_session_id = $1", [sessionId]);
        await client.query("INSERT INTO marks_audit_logs (assessment_session_id, action, new_values, changed_by, reason) VALUES ($1,'approved',$2,$3,$4)", [sessionId, JSON.stringify({ status: 'approved' }), actor?.id || null, remarks || 'Approved and locked']);
      }

      if (action === 'SUBMIT') {
        await client.query("UPDATE assessment_sessions SET status = 'submitted', updated_at = CURRENT_TIMESTAMP WHERE id = $1", [sessionId]);
      }

      invalidateExamCaches();
      return { sessionId, status: nextStatus };
    });
  },

  async correctApprovedMark({ studentMarksId, revisedMarks, reason }, actor) {
    return withTransaction(async (client) => {
      const sm = (
        await client.query(
          `SELECT sm.*, ats.maximum_marks AS session_max
           FROM student_marks sm JOIN assessment_sessions ats ON ats.id = sm.assessment_session_id WHERE sm.id = $1 FOR UPDATE`,
          [studentMarksId]
        )
      ).rows[0];
      if (!sm) throw ApiError.notFound('Marks record not found');
      const maxM = Number(sm.session_max || sm.maximum_marks || 100);
      if (revisedMarks < 0 || revisedMarks > maxM) throw ApiError.badRequest(`Revised marks must be between 0 and ${maxM}`);

      await client.query(
        `INSERT INTO marks_correction_requests (
           student_marks_id, old_marks, requested_marks, old_status, requested_status, reason,
           status, requested_by, reviewed_by, reviewed_at, review_remarks
         ) VALUES ($1,$2,$3,$4,$4,$5,'approved',$6,$6,CURRENT_TIMESTAMP,'Authorized post-approval correction')`,
        [sm.id, sm.marks_obtained, revisedMarks, sm.marks_status, reason, actor?.id || null]
      );

      const upd = (
        await client.query(
          "UPDATE student_marks SET marks_obtained = $2, updated_by = $3, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *",
          [sm.id, revisedMarks, actor?.id || null]
        )
      ).rows[0];

      await client.query(
        `INSERT INTO marks_audit_logs (student_marks_id, assessment_session_id, action, previous_values, new_values, changed_by, reason)
         VALUES ($1,$2,'corrected',$3,$4,$5,$6)`,
        [sm.id, sm.assessment_session_id, JSON.stringify({ marks_obtained: sm.marks_obtained }), JSON.stringify({ marks_obtained: revisedMarks }), actor?.id || null, reason]
      );

      invalidateExamCaches();
      return upd;
    });
  },

  // ------------------ Controlled Marks Moderation Workflow ------------------
  async listModerations({ examinationId = null, status = null } = {}) {
    return (
      await query(
        `SELECT em.*, e.title AS exam_title, sub.code AS subject_code, sub.name AS subject_name,
                sp.admission_number, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS student_name,
                COALESCE(ru.email,'System') AS requested_by_email, COALESCE(au.email,'—') AS approved_by_email
         FROM examination_moderation em
         JOIN examinations e ON e.id = em.examination_id
         LEFT JOIN examination_subjects es ON es.id = em.examination_subject_id
         LEFT JOIN subjects sub ON sub.id = es.subject_id
         JOIN student_profiles sp ON sp.id = em.student_id
         LEFT JOIN users ru ON ru.id = em.requested_by
         LEFT JOIN users au ON au.id = em.approved_by
         WHERE ($1::int IS NULL OR em.examination_id = $1)
           AND ($2::text IS NULL OR UPPER(em.status) = UPPER($2))
         ORDER BY em.created_at DESC LIMIT 200`,
        [examinationId ? Number(examinationId) : null, status || null]
      )
    ).rows;
  },

  async createModeration({ examinationId, studentMarksId, recommendedMarks, reason }, actor) {
    const sm = (
      await query(
        `SELECT sm.*, ats.maximum_marks AS session_max
         FROM student_marks sm JOIN assessment_sessions ats ON ats.id = sm.assessment_session_id
         WHERE sm.id = $1`,
        [studentMarksId]
      )
    ).rows[0];
    if (!sm) throw ApiError.notFound('Student marks record not found');
    const maxM = Number(sm.session_max || sm.maximum_marks || 100);
    if (recommendedMarks < 0 || recommendedMarks > maxM) {
      throw ApiError.badRequest(`Moderated marks must be between 0 and ${maxM}`, 'INVALID_MODERATION_MARKS');
    }
    const prev = Number(sm.marks_obtained || 0);
    const delta = Number((recommendedMarks - prev).toFixed(2));
    const row = (
      await query(
        `INSERT INTO examination_moderation (
           examination_id, examination_subject_id, student_marks_id, student_id,
           previous_marks, recommended_marks, adjustment_delta, reason, status, requested_by
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'PENDING',$9) RETURNING *`,
        [examinationId, sm.examination_subject_id || null, sm.id, sm.student_id, prev, recommendedMarks, delta, reason, actor?.id || null]
      )
    ).rows[0];
    await query(
      `INSERT INTO examination_audit_logs (examination_id, actor_id, actor_role, action, entity_type, entity_id, details_json)
       VALUES ($1,$2,$3,'MODERATION_REQUESTED','examination_moderation',$4,$5)`,
      [examinationId, actor?.id || null, actor?.role || 'faculty', row.id, JSON.stringify({ previousMarks: prev, recommendedMarks, delta, reason })]
    );
    invalidateExamCaches();
    return row;
  },

  async reviewModeration(moderationId, { decision, finalMarks = null, remarks = '' }, actor) {
    return withTransaction(async (client) => {
      const mod = (await client.query('SELECT * FROM examination_moderation WHERE id = $1 FOR UPDATE', [moderationId])).rows[0];
      if (!mod) throw ApiError.notFound('Moderation record not found');
      if (mod.status !== 'PENDING') throw ApiError.badRequest(`Moderation request is already ${mod.status}`);

      const appliedMarks = decision === 'APPROVED' ? Number(finalMarks ?? mod.recommended_marks) : null;
      if (decision === 'APPROVED') {
        const sm = (
          await client.query(
            `SELECT sm.id, sm.assessment_session_id, ats.maximum_marks AS session_max
             FROM student_marks sm JOIN assessment_sessions ats ON ats.id = sm.assessment_session_id
             WHERE sm.id = $1 FOR UPDATE`,
            [mod.student_marks_id]
          )
        ).rows[0];
        if (!sm) throw ApiError.notFound('Target student marks record missing');
        const maxM = Number(sm.session_max || 100);
        if (appliedMarks < 0 || appliedMarks > maxM) {
          throw ApiError.badRequest(`Approved moderated marks must be between 0 and ${maxM}`);
        }
        await client.query(
          `UPDATE student_marks SET marks_obtained = $2, updated_by = $3, updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
          [sm.id, appliedMarks, actor?.id || null]
        );
        await client.query(
          `INSERT INTO marks_audit_logs (student_marks_id, assessment_session_id, action, previous_values, new_values, changed_by, reason)
           VALUES ($1,$2,'corrected',$3,$4,$5,$6)`,
          [
            sm.id,
            sm.assessment_session_id,
            JSON.stringify({ marks_obtained: mod.previous_marks }),
            JSON.stringify({ marks_obtained: appliedMarks, moderation_id: mod.id }),
            actor?.id || null,
            `Moderation APPROVED: ${remarks || mod.reason}`,
          ]
        );
      }

      const upd = (
        await client.query(
          `UPDATE examination_moderation
           SET status = $2, final_marks = $3, approved_by = $4, approved_at = CURRENT_TIMESTAMP,
               reviewer_remarks = $5, updated_at = CURRENT_TIMESTAMP
           WHERE id = $1 RETURNING *`,
          [moderationId, decision, appliedMarks, actor?.id || null, remarks || null]
        )
      ).rows[0];

      await client.query(
        `INSERT INTO examination_audit_logs (examination_id, actor_id, actor_role, action, entity_type, entity_id, details_json)
         VALUES ($1,$2,$3,$4,'examination_moderation',$5,$6)`,
        [mod.examination_id, actor?.id || null, actor?.role || 'principal', `MODERATION_${decision}`, mod.id, JSON.stringify({ previous: mod.previous_marks, final: appliedMarks, remarks })]
      );
      invalidateExamCaches();
      return upd;
    });
  },
};
