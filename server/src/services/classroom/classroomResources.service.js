import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { ClassroomMasterService, invalidateClassroomCaches } from './classroomMaster.service.js';

const isExecutive = (role) => ['chairman', 'super_admin', 'principal'].includes(String(role || '').toLowerCase());

const assertSafeVideoUrl = (url) => {
  if (!url) return;
  const ok = /^https?:\/\/[a-zA-Z0-9.-]+/i.test(url) || url.startsWith('/');
  if (!ok || /javascript:/i.test(url) || /data:/i.test(url)) {
    throw ApiError.badRequest('Untrusted or invalid video URL protocol', 'UNSAFE_VIDEO_URL');
  }
};

export const ClassroomResourcesService = {
  // =========================================================================
  // 1. CATEGORIES, SUBJECT UNITS & STUDY MATERIALS / VIDEOS
  // =========================================================================
  async saveCategory(payload, actor) {
    const code = payload.code.trim().toUpperCase();
    return (
      await query(
        `INSERT INTO learning_resource_categories (code, name, description, is_active, created_by)
         VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description, is_active = EXCLUDED.is_active
         RETURNING *`,
        [code, payload.name.trim(), payload.description || null, Boolean(payload.isActive ?? true), actor?.id || null]
      )
    ).rows[0];
  },

  async saveSubjectUnit(payload) {
    return (
      await query(
        `INSERT INTO subject_units (subject_id, branch_id, year_id, unit_number, unit_title, description)
         VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (subject_id, unit_number, unit_title) DO UPDATE SET description = EXCLUDED.description
         RETURNING *`,
        [payload.subjectId, payload.branchId || null, payload.yearId || null, payload.unitNumber, payload.unitTitle.trim(), payload.description || null]
      )
    ).rows[0];
  },

  async listMaterials({ subjectId = null, branchId = null, sectionId = null, materialType = null, unitId = null, videoOnly = false } = {}, actor) {
    const role = String(actor?.role || '').toLowerCase();
    if (role === 'student' || role === 'parent') {
      const stu = await ClassroomMasterService.resolveAuthorizedStudentEnrollment(actor, null);
      return (
        await query(
          `SELECT alm.*, s.code AS subject_code, s.name AS subject_name, su.unit_title, lrc.name AS category_name
           FROM academic_learning_materials alm
           LEFT JOIN subjects s ON s.id = alm.subject_id
           LEFT JOIN subject_units su ON su.id = alm.unit_id
           LEFT JOIN learning_resource_categories lrc ON lrc.id = alm.category_id
           WHERE alm.status = 'published'
             AND alm.visibility <> 'faculty_only'
             AND (alm.visibility = 'all_sections' OR alm.section_id IS NULL OR alm.section_id = $1)
             AND ($2::int IS NULL OR alm.subject_id = $2)
             AND ($3::text IS NULL OR alm.material_type = $3::text)
             AND ($4::uuid IS NULL OR alm.unit_id = $4)
             AND ($5::boolean = FALSE OR alm.material_type IN ('video_lecture','recorded_class') OR alm.external_video_url IS NOT NULL)
           ORDER BY alm.created_at DESC LIMIT 200`,
          [stu.section_id || 0, subjectId ? Number(subjectId) : null, materialType || null, unitId || null, Boolean(videoOnly)]
        )
      ).rows;
    }

    return (
      await query(
        `SELECT alm.*, s.code AS subject_code, s.name AS subject_name, sec.code AS section_code, su.unit_title, lrc.name AS category_name
         FROM academic_learning_materials alm
         LEFT JOIN subjects s ON s.id = alm.subject_id
         LEFT JOIN sections sec ON sec.id = alm.section_id
         LEFT JOIN subject_units su ON su.id = alm.unit_id
         LEFT JOIN learning_resource_categories lrc ON lrc.id = alm.category_id
         WHERE ($1::int IS NULL OR alm.subject_id = $1)
           AND ($2::int IS NULL OR alm.branch_id = $2)
           AND ($3::int IS NULL OR alm.section_id = $3)
           AND ($4::text IS NULL OR alm.material_type = $4::text)
           AND ($5::uuid IS NULL OR alm.unit_id = $5)
           AND ($6::boolean = FALSE OR alm.material_type IN ('video_lecture','recorded_class') OR alm.external_video_url IS NOT NULL)
         ORDER BY alm.created_at DESC LIMIT 200`,
        [subjectId ? Number(subjectId) : null, branchId ? Number(branchId) : null, sectionId ? Number(sectionId) : null, materialType || null, unitId || null, Boolean(videoOnly)]
      )
    ).rows;
  },

  async publishMaterial(payload, actor) {
    assertSafeVideoUrl(payload.externalVideoUrl);
    return withTransaction(async (client) => {
      let fac = null;
      if (payload.sectionId) {
        fac = await ClassroomMasterService.verifyFacultyClassAccess(client, actor, payload.sectionId, payload.subjectId);
      } else if (!isExecutive(actor.role)) {
        fac = (await client.query("SELECT id, TRIM(CONCAT(first_name,' ',last_name)) AS full_name FROM faculty_profiles WHERE user_id = $1 AND is_deleted = FALSE LIMIT 1", [actor.id])).rows[0];
        if (!fac) throw ApiError.forbidden('Faculty assignment or executive authorization required');
      }

      const subRow = (await client.query('SELECT name FROM subjects WHERE id = $1 LIMIT 1', [payload.subjectId])).rows[0];
      const finalUrl = payload.fileUrl || payload.externalVideoUrl || '';
      if (!finalUrl) throw ApiError.badRequest('Either uploaded file URL or authorized video URL is required', 'MATERIAL_URL_REQUIRED');

      const mat = (
        await client.query(
          `INSERT INTO academic_learning_materials (
             title, description, material_type, subject_id, subject_name, branch_id, year_id, section_id,
             academic_year_id, unit_id, category_id, chapter, topic, faculty_id, faculty_name,
             storage_path, file_url, file_name, file_size, mime_type, external_video_url, video_source_type,
             duration_seconds, visibility, download_allowed, status
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26)
           RETURNING *`,
          [
            payload.title,
            payload.description || null,
            payload.materialType,
            payload.subjectId,
            subRow?.name || 'Subject',
            payload.branchId || null,
            payload.yearId || null,
            payload.sectionId || null,
            payload.academicYearId || null,
            payload.unitId || null,
            payload.categoryId || null,
            payload.chapter || null,
            payload.topic || null,
            fac?.id || null,
            fac?.full_name || actor.email,
            payload.storagePath || finalUrl,
            finalUrl,
            payload.fileName || payload.title,
            payload.fileSize ?? 0,
            payload.mimeType || (payload.externalVideoUrl ? 'video/mp4' : 'application/pdf'),
            payload.externalVideoUrl || null,
            payload.videoSourceType || (payload.externalVideoUrl ? 'external_url' : 'uploaded_file'),
            payload.durationSeconds || null,
            payload.visibility || 'assigned_sections',
            Boolean(payload.downloadAllowed ?? true),
            payload.status || 'published',
          ]
        )
      ).rows[0];

      await client.query(
        `INSERT INTO study_material_versions (material_id, version_number, file_name, file_url, change_note, replaced_by)
         VALUES ($1, 1, $2, $3, 'Initial upload', $4)`,
        [mat.id, mat.file_name, mat.file_url, actor?.id || null]
      );
      await client.query(
        `INSERT INTO academic_document_audit_logs (document_type, document_id, action, user_id, user_role, reason)
         VALUES ('study_material', $1, 'UPLOADED', $2, $3, $4)`,
        [mat.id, actor?.id || null, actor?.role || 'faculty', mat.title]
      );
      invalidateClassroomCaches();
      return mat;
    });
  },

  // =========================================================================
  // 2. PROJECT WORK, GROUPS & MILESTONES
  // =========================================================================
  async listProjects(actor) {
    const role = String(actor?.role || '').toLowerCase();
    let stuSecId = null;
    if (role === 'student' || role === 'parent') {
      const stu = await ClassroomMasterService.resolveAuthorizedStudentEnrollment(actor, null);
      stuSecId = stu.section_id || 0;
    }
    return (
      await query(
        `SELECT pw.*, s.code AS subject_code, s.name AS subject_name, sec.code AS section_code,
                (SELECT COALESCE(json_agg(pg), '[]'::json) FROM project_groups pg WHERE pg.project_id = pw.id) AS groups,
                (SELECT COALESCE(json_agg(pm), '[]'::json) FROM project_milestones pm WHERE pm.project_id = pw.id) AS milestones
         FROM project_work pw
         LEFT JOIN subjects s ON s.id = pw.subject_id
         LEFT JOIN sections sec ON sec.id = pw.section_id
         WHERE ($1::int IS NULL OR pw.section_id = $1)
         ORDER BY pw.created_at DESC LIMIT 120`,
        [stuSecId]
      )
    ).rows;
  },

  async createProject(payload, actor) {
    return withTransaction(async (client) => {
      const fac = await ClassroomMasterService.verifyFacultyClassAccess(client, actor, payload.sectionId, payload.subjectId);
      const pw = (
        await client.query(
          `INSERT INTO project_work (title, description, subject_id, academic_year_id, branch_id, year_id, section_id, project_type, start_date, due_date, maximum_marks, evaluation_criteria, faculty_id)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::date,$10::date,$11,$12,$13) RETURNING *`,
          [
            payload.title,
            payload.description,
            payload.subjectId,
            payload.academicYearId || null,
            payload.branchId || null,
            payload.yearId || null,
            payload.sectionId,
            payload.projectType || 'group',
            payload.startDate || new Date().toISOString().slice(0, 10),
            payload.dueDate,
            payload.maximumMarks ?? 50,
            payload.evaluationCriteria || null,
            fac?.id || null,
          ]
        )
      ).rows[0];

      for (const m of payload.milestones || []) {
        await client.query(`INSERT INTO project_milestones (project_id, milestone_title, due_date, weight_percent) VALUES ($1,$2,$3::date,$4)`, [pw.id, m.milestoneTitle, m.dueDate, m.weightPercent]);
      }
      invalidateClassroomCaches();
      return pw;
    });
  },

  async createProjectGroup(projectId, payload, actor) {
    return withTransaction(async (client) => {
      const pw = (await client.query('SELECT * FROM project_work WHERE id = $1 LIMIT 1', [projectId])).rows[0];
      if (!pw) throw ApiError.notFound('Project not found');
      await ClassroomMasterService.verifyFacultyClassAccess(client, actor, pw.section_id, pw.subject_id);

      const grp = (
        await client.query(
          `INSERT INTO project_groups (project_id, group_name, leader_student_id) VALUES ($1,$2,$3) RETURNING *`,
          [projectId, payload.groupName, payload.leaderStudentId || payload.memberStudentIds[0]]
        )
      ).rows[0];

      for (const stuId of payload.memberStudentIds) {
        await client.query(
          `INSERT INTO project_group_members (group_id, student_id, role_in_team) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`,
          [grp.id, stuId, stuId === grp.leader_student_id ? 'Leader' : 'Member']
        );
      }
      invalidateClassroomCaches();
      return grp;
    });
  },

  async submitProjectGroupWork(groupId, payload, actor) {
    const stu = await ClassroomMasterService.resolveAuthorizedStudentEnrollment(actor, null);
    const isMem = (await query('SELECT 1 FROM project_group_members WHERE group_id = $1 AND student_id = $2 LIMIT 1', [groupId, stu.student_id])).rows[0];
    if (!isMem) throw ApiError.forbidden('You are not a member of this project group', 'NOT_PROJECT_GROUP_MEMBER');

    return (
      await query(
        `UPDATE project_groups
         SET submission_text = $2, demo_link = $3, report_url = $4, source_archive_url = $5, submitted_at = CURRENT_TIMESTAMP
         WHERE id = $1 RETURNING *`,
        [groupId, payload.submissionText || null, payload.demoLink || null, payload.reportUrl || null, payload.sourceArchiveUrl || null]
      )
    ).rows[0];
  },

  async evaluateProjectGroup(groupId, payload, actor) {
    const row = (await query('SELECT pg.*, pw.section_id, pw.subject_id, pw.maximum_marks FROM project_groups pg JOIN project_work pw ON pw.id = pg.project_id WHERE pg.id = $1', [groupId])).rows[0];
    if (!row) throw ApiError.notFound('Project group not found');
    await ClassroomMasterService.verifyFacultyClassAccess(query, actor, row.section_id, row.subject_id);
    if (Number(payload.marksObtained) > Number(row.maximum_marks || 100)) {
      throw ApiError.badRequest('Project marks cannot exceed maximum marks', 'MARKS_EXCEED_MAXIMUM');
    }
    return (
      await query(`UPDATE project_groups SET marks_obtained = $2, faculty_feedback = $3 WHERE id = $1 RETURNING *`, [groupId, payload.marksObtained, payload.facultyFeedback])
    ).rows[0];
  },

  // =========================================================================
  // 3. QUESTION PAPER LIBRARY & IMPORTANT QUESTIONS (Confidentiality Gated)
  // =========================================================================
  async listQuestionPapers({ importantOnly = false, subjectId = null, unitId = null } = {}, actor) {
    const role = String(actor?.role || '').toLowerCase();
    const isStuOrPar = role === 'student' || role === 'parent';

    return (
      await query(
        `SELECT ed.*, s.code AS subject_code, s.name AS subject_name, su.unit_title
         FROM examination_documents ed
         LEFT JOIN subjects s ON s.id = ed.subject_id
         LEFT JOIN subject_units su ON su.id = ed.unit_id
         WHERE ($1::int IS NULL OR ed.subject_id = $1)
           AND ($2::uuid IS NULL OR ed.unit_id = $2)
           AND ($3::boolean = FALSE OR ed.document_type = 'important_questions')
           AND ($4::boolean = FALSE OR (ed.status = 'published' AND ed.visibility IN ('students_immediate','students_after_exam','public_approved')))
         ORDER BY ed.created_at DESC LIMIT 200`,
        [subjectId ? Number(subjectId) : null, unitId || null, Boolean(importantOnly), isStuOrPar]
      )
    ).rows;
  },

  async publishQuestionPaper(payload, actor) {
    const subRow = (await query('SELECT name FROM subjects WHERE id = $1 LIMIT 1', [payload.subjectId])).rows[0];
    return (
      await query(
        `INSERT INTO examination_documents (
           title, document_type, subject_id, subject_name, branch_id, year_id, academic_year_id,
           unit_id, question_format, is_revision_only, description, uploaded_by, uploaded_by_name,
           storage_path, file_url, file_name, mime_type, file_size, visibility, status, published_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21) RETURNING *`,
        [
          payload.title,
          payload.documentType,
          payload.subjectId,
          subRow?.name || 'Subject',
          payload.branchId || null,
          payload.yearId || null,
          payload.academicYearId || null,
          payload.unitId || null,
          payload.questionFormat || null,
          Boolean(payload.isRevisionOnly ?? true),
          payload.description || null,
          actor?.id || null,
          actor?.email || 'Faculty',
          payload.storagePath || payload.fileUrl,
          payload.fileUrl,
          payload.fileName || payload.title,
          payload.mimeType || 'application/pdf',
          payload.fileSize ?? 0,
          payload.visibility || 'students_immediate',
          payload.status || 'published',
          payload.status === 'published' ? new Date() : null,
        ]
      )
    ).rows[0];
  },

  // =========================================================================
  // 4. CLASS ANNOUNCEMENTS & PRIVATE STUDENT DOUBTS
  // =========================================================================
  async listAnnouncements(actor) {
    const role = String(actor?.role || '').toLowerCase();
    if (role === 'student' || role === 'parent') {
      const stu = await ClassroomMasterService.resolveAuthorizedStudentEnrollment(actor, null);
      return (
        await query(
          `SELECT a.*, s.code AS section_code, sub.name AS subject_name, COALESCE(u.email,'Administration') AS publisher_email
           FROM announcements a
           LEFT JOIN sections s ON s.id = a.section_id
           LEFT JOIN subjects sub ON sub.id = a.subject_id
           LEFT JOIN users u ON u.id = a.published_by
           WHERE a.is_active = TRUE
             AND (a.publish_at IS NULL OR a.publish_at <= CURRENT_TIMESTAMP)
             AND (a.expires_at IS NULL OR a.expires_at >= CURRENT_TIMESTAMP)
             AND (a.section_id IS NULL OR a.section_id = $1)
             AND (a.branch_id IS NULL OR a.branch_id = $2)
           ORDER BY a.created_at DESC LIMIT 100`,
          [stu.section_id || 0, stu.branch_id || 0]
        )
      ).rows;
    }
    return (
      await query(
        `SELECT a.*, s.code AS section_code, sub.name AS subject_name, COALESCE(u.email,'Administration') AS publisher_email
         FROM announcements a
         LEFT JOIN sections s ON s.id = a.section_id
         LEFT JOIN subjects sub ON sub.id = a.subject_id
         LEFT JOIN users u ON u.id = a.published_by
         WHERE a.is_active = TRUE ORDER BY a.created_at DESC LIMIT 120`
      )
    ).rows;
  },

  async createAnnouncement(payload, actor) {
    if (payload.sectionId && String(actor?.role || '').toLowerCase() === 'faculty') {
      await ClassroomMasterService.verifyFacultyClassAccess(query, actor, payload.sectionId, payload.subjectId || null);
    }
    return (
      await query(
        `INSERT INTO announcements (title, content, audience, branch_id, year_id, section_id, subject_id, priority, is_emergency, attachment_url, published_by, publish_at, expires_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,COALESCE($12::timestamptz, CURRENT_TIMESTAMP),$13::timestamptz) RETURNING *`,
        [
          payload.title,
          payload.content,
          payload.audience || 'students',
          payload.branchId || null,
          payload.yearId || null,
          payload.sectionId || null,
          payload.subjectId || null,
          payload.priority || 'normal',
          payload.priority === 'urgent',
          payload.attachmentUrl || null,
          actor?.id || null,
          payload.publishAt || null,
          payload.expiresAt || null,
        ]
      )
    ).rows[0];
  },

  async listDoubts(actor) {
    const role = String(actor?.role || '').toLowerCase();
    if (role === 'accountant') throw ApiError.forbidden('Accountant cannot access student doubts');
    let stuId = null;
    if (role === 'student' || role === 'parent') {
      const stu = await ClassroomMasterService.resolveAuthorizedStudentEnrollment(actor, null);
      stuId = stu.student_id;
    }
    return (
      await query(
        `SELECT sd.*, sub.code AS subject_code, sub.name AS subject_name, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS student_name,
                (SELECT COALESCE(json_agg(r ORDER BY r.created_at ASC), '[]'::json) FROM student_doubt_responses r WHERE r.doubt_id = sd.id) AS responses
         FROM student_doubts sd
         JOIN subjects sub ON sub.id = sd.subject_id
         JOIN student_profiles sp ON sp.id = sd.student_id
         WHERE ($1::uuid IS NULL OR sd.student_id = $1)
         ORDER BY sd.updated_at DESC LIMIT 150`,
        [stuId]
      )
    ).rows;
  },

  async submitDoubt(payload, actor) {
    const stu = await ClassroomMasterService.resolveAuthorizedStudentEnrollment(actor, null);
    const assignFac = (
      await query(
        `SELECT faculty_id FROM section_subject_assignments WHERE section_id = $1 AND subject_id = $2 AND status = 'ACTIVE' LIMIT 1`,
        [stu.section_id || 0, payload.subjectId]
      )
    ).rows[0];
    return (
      await query(
        `INSERT INTO student_doubts (student_id, academic_year_id, section_id, subject_id, topic, title, description, attachment_url, status, assigned_faculty_id)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'OPEN',$9) RETURNING *`,
        [stu.student_id, stu.academic_year_id, stu.section_id, payload.subjectId, payload.topic || null, payload.title, payload.description, payload.attachmentUrl || null, assignFac?.faculty_id || null]
      )
    ).rows[0];
  },

  async replyToDoubt(doubtId, payload, actor) {
    const role = String(actor?.role || '').toLowerCase();
    const d = (await query('SELECT * FROM student_doubts WHERE id = $1 LIMIT 1', [doubtId])).rows[0];
    if (!d) throw ApiError.notFound('Doubt thread not found');
    if (role === 'student') {
      const stu = await ClassroomMasterService.resolveAuthorizedStudentEnrollment(actor, null);
      if (stu.student_id !== d.student_id) throw ApiError.forbidden('Students may only reply on their own doubt thread');
    }

    const rep = (
      await query(
        `INSERT INTO student_doubt_responses (doubt_id, responder_user_id, responder_role, message, attachment_url)
         VALUES ($1,$2,$3,$4,$5) RETURNING *`,
        [doubtId, actor?.id || null, role, payload.message, payload.attachmentUrl || null]
      )
    ).rows[0];

    const nextStat = payload.nextStatus || (role === 'student' ? 'OPEN' : 'ANSWERED');
    await query('UPDATE student_doubts SET status = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1', [doubtId, nextStat]);
    return { response: rep, status: nextStat };
  },

  // =========================================================================
  // 5. PARENT LEARNING OVERVIEW & 16 OFFICIAL REPORTS
  // =========================================================================
  async getParentLearningOverview(requestedStudentId, actor) {
    const stu = await ClassroomMasterService.resolveAuthorizedStudentEnrollment(actor, requestedStudentId || null);
    const [work, materials, anns, setRes] = await Promise.all([
      ClassroomMasterService.listClassroomWork({ studentId: stu.student_id }, actor),
      this.listMaterials({}, actor),
      this.listAnnouncements(actor),
      query('SELECT parent_can_view_feedback, parent_can_view_marks FROM digital_classroom_settings WHERE institution_id = 1 LIMIT 1'),
    ]);
    const cfg = setRes.rows[0] || { parent_can_view_feedback: true, parent_can_view_marks: true };
    const safeWork = work.map((w) => ({
      ...w,
      marks_obtained: cfg.parent_can_view_marks ? w.marks_obtained : null,
      my_feedback: cfg.parent_can_view_feedback ? w.my_feedback : null,
    }));
    return { student: stu, work: safeWork, materials, announcements: anns };
  },

  async generateReport(reportType = 'homework_publication', { branchId = null, sectionId = null } = {}, actor) {
    const bId = branchId ? Number(branchId) : null;
    const sId = sectionId ? Number(sectionId) : null;
    switch (reportType) {
      case 'student_submission':
      case 'pending_evaluation':
      case 'late_submission':
      case 'assignment_marks':
        return ClassroomMasterService.listSubmissions({ lateOnly: reportType === 'late_submission' }, actor);
      case 'study_material_upload':
        return this.listMaterials({ branchId: bId, sectionId: sId }, actor);
      case 'video_resource':
        return this.listMaterials({ branchId: bId, sectionId: sId, videoOnly: true }, actor);
      case 'project_completion':
        return this.listProjects(actor);
      case 'doubt_response':
        return this.listDoubts(actor);
      case 'branch_wise':
        return (
          await query(
            `SELECT b.code AS branch_code, b.name AS branch_name,
                    COUNT(DISTINCT fh.id)::int AS published_tasks,
                    COUNT(DISTINCT shs.id)::int AS submissions
             FROM branches b
             LEFT JOIN faculty_homework fh ON fh.branch_id = b.id AND fh.status = 'published'
             LEFT JOIN student_homework_submissions shs ON shs.homework_id = fh.id
             WHERE b.is_deleted = FALSE GROUP BY b.id ORDER BY b.display_order ASC`
          )
        ).rows;
      case 'subject_wise':
        return (
          await query(
            `SELECT sub.code AS subject_code, sub.name AS subject_name,
                    COUNT(DISTINCT fh.id)::int AS tasks_published,
                    COUNT(DISTINCT alm.id)::int AS study_materials
             FROM subjects sub
             LEFT JOIN faculty_homework fh ON fh.subject_id = sub.id AND fh.status = 'published'
             LEFT JOIN academic_learning_materials alm ON alm.subject_id = sub.id AND alm.status = 'published'
             WHERE sub.is_active = TRUE GROUP BY sub.id ORDER BY sub.name ASC`
          )
        ).rows;
      default:
        return ClassroomMasterService.listClassroomWork({ branchId: bId, sectionId: sId }, actor);
    }
  },
};
