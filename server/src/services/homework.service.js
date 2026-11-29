/**
 * Faculty Homework & Student Assignment Service
 * Manages Homework Assignment Creation, File Attachments,
 * Student Submissions, Late Submission Gating, and Faculty Evaluation Workflow
 */

import { query, withTransaction } from '../database/index.js';
import { ApiError } from '../utils/apiError.js';

const toValidUuid = (val) => {
  if (!val) return null;
  const str = String(val).trim();
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(str) ? str : null;
};

export class HomeworkService {
  /**
   * 1. FACULTY HOMEWORK CREATION & ATTACHMENTS
   */
  static async createHomework(data, facultyUserId) {
    const title = data.title;
    const description = data.description;
    const instructions = data.instructions || '';
    const subjectId = data.subject_id || data.subjectId || null;
    let subjectName = data.subject_name || data.subjectName;
    let branchId = data.branch_id || data.branchId || null;
    let yearId = data.year_id || data.yearId || null;
    const sectionId = data.section_id || data.sectionId || null;
    let sectionName = data.section_name || data.sectionName || null;
    const academicYearId = data.academic_year_id || data.academicYearId || 1;
    const homeworkType = data.homework_type || data.homeworkType || 'written';
    const assignedAt = data.assigned_at || data.assignedAt || new Date().toISOString().slice(0, 10);
    const dueAt = data.due_date || data.dueAt || data.due_at;
    const dueTime = data.due_time || data.dueTime || '23:59:00';
    const priority = data.priority || 'normal';
    const maximumMarks = data.max_marks ?? data.maximumMarks ?? data.maximum_marks ?? 25;
    const allowLateSubmission = data.allow_late_submission ?? data.allowLateSubmission ?? true;
    const submissionType = data.submission_type || data.submissionType || 'file';
    const allowedFileTypes = data.allowed_file_types || data.allowedFileTypes || ['pdf', 'doc', 'docx', 'png', 'jpg'];
    const maxFileSizeMb = data.max_file_size_mb || data.maxFileSizeMb || 25;
    const attachments = data.attachments || [];

    if (!title || !description || !dueAt) {
      throw ApiError.badRequest('Missing mandatory fields: title, description, and due date.');
    }

    if (sectionId && (!branchId || !yearId || !sectionName)) {
      const sRes = await query('SELECT branch_id, year_id, name FROM sections WHERE id = $1', [sectionId]);
      if (sRes.rows.length > 0) {
        branchId = branchId || sRes.rows[0].branch_id;
        yearId = yearId || sRes.rows[0].year_id;
        sectionName = sectionName || sRes.rows[0].name;
      }
    }

    if (!subjectName && subjectId) {
      const sb = await query('SELECT name FROM subjects WHERE id = $1', [subjectId]);
      if (sb.rows.length > 0) subjectName = sb.rows[0].name;
    }

    // Resolve faculty profile
    let facultyId = null;
    let facultyName = 'Faculty';
    const safeFacultyUserId = toValidUuid(facultyUserId);
    if (safeFacultyUserId) {
      const facRes = await query(`
        SELECT id, first_name, last_name FROM faculty_profiles WHERE user_id = $1
      `, [safeFacultyUserId]);
      if (facRes.rows.length > 0) {
        facultyId = facRes.rows[0].id;
        facultyName = `${facRes.rows[0].first_name} ${facRes.rows[0].last_name}`;
      }
    }

    return await withTransaction(async (client) => {
      const insHw = await client.query(`
        INSERT INTO faculty_homework (
          title, description, instructions, subject_id, subject_name,
          branch_id, year_id, section_id, section_name, academic_year_id,
          faculty_id, faculty_name, homework_type, assigned_at, due_at,
          due_time, priority, maximum_marks, allow_late_submission,
          submission_type, allowed_file_types, max_file_size_mb, status, published_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
          $11, $12, $13, $14, $15, $16, $17, $18, $19,
          $20, $21, $22, 'published', NOW()
        ) RETURNING *
      `, [
        title, description, instructions, subjectId, subjectName || 'General Academic',
        branchId, yearId, sectionId, sectionName, academicYearId,
        facultyId, facultyName, homeworkType, assignedAt, dueAt,
        dueTime, priority, maximumMarks, Boolean(allowLateSubmission),
        submissionType, allowedFileTypes, maxFileSizeMb
      ]);

      const hw = insHw.rows[0];

      // Insert attachments if present
      if (Array.isArray(attachments) && attachments.length > 0) {
        for (const att of attachments) {
          await client.query(`
            INSERT INTO faculty_homework_attachments (
              homework_id, file_name, file_type, file_size, storage_bucket, storage_path, file_url, uploaded_by
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
          `, [
            hw.id, att.fileName || att.file_name || 'Attachment', att.fileType || att.file_type || 'application/pdf',
            att.fileSize || att.file_size || 0, att.storageBucket || 'homework-attachments',
            att.storagePath || att.fileUrl || att.file_url, att.fileUrl || att.file_url, safeFacultyUserId
          ]);
        }
      }

      await client.query(`
        INSERT INTO academic_document_audit_logs (
          document_type, document_id, action, user_id, user_role, user_name, reason
        ) VALUES ('homework', $1, 'PUBLISHED', $2, 'faculty', $3, 'Homework assigned to section')
      `, [hw.id, safeFacultyUserId, facultyName]);

      return hw;
    });
  }

  /**
   * 2. LIST HOMEWORK (Admin & Faculty view)
   */
  static async getHomeworkList(filters = {}) {
    const {
      facultyUserId,
      sectionId,
      branchId,
      yearId,
      status,
      limit = 50,
      offset = 0,
    } = filters;

    let sql = `
      SELECT fh.*,
             (SELECT COUNT(*) FROM student_enrollments se WHERE se.section_id = fh.section_id AND se.status = 'active') as total_students_count,
             (SELECT COUNT(*) FROM student_homework_submissions shs WHERE shs.homework_id = fh.id) as total_submissions_count,
             (SELECT COUNT(*) FROM student_homework_submissions shs WHERE shs.homework_id = fh.id AND shs.submission_status = 'evaluated') as evaluated_count
      FROM faculty_homework fh
      WHERE 1=1
    `;
    const params = [];

    if (facultyUserId) {
      params.push(facultyUserId);
      sql += ` AND fh.faculty_id = (SELECT id FROM faculty_profiles WHERE user_id = $${params.length})`;
    }
    if (sectionId) {
      params.push(sectionId);
      sql += ` AND fh.section_id = $${params.length}`;
    }
    if (branchId) {
      params.push(branchId);
      sql += ` AND fh.branch_id = $${params.length}`;
    }
    if (yearId) {
      params.push(yearId);
      sql += ` AND fh.year_id = $${params.length}`;
    }
    if (status) {
      params.push(status);
      sql += ` AND fh.status = $${params.length}`;
    }

    sql += ` ORDER BY fh.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(Number(limit), Number(offset));

    const res = await query(sql, params);
    return res.rows;
  }

  /**
   * 3. STUDENT HOMEWORK PORTAL
   */
  static async getStudentHomework(studentUserId) {
    const validUserId = toValidUuid(studentUserId);
    if (!validUserId) return [];

    // 1. Resolve student profile and active enrollment section
    const stRes = await query(`
      SELECT sp.id as student_id, sp.admission_number, COALESCE(se.section_id, (SELECT id FROM sections LIMIT 1)) as section_id
      FROM student_profiles sp
      LEFT JOIN student_enrollments se ON se.student_id = sp.id AND se.status IN ('enrolled', 'active')
      WHERE sp.user_id = $1
    `, [validUserId]);

    if (stRes.rows.length === 0) return [];
    const student = stRes.rows[0];

    // 2. Fetch homework assigned to this section
    const res = await query(`
      SELECT fh.*,
             shs.id as submission_id,
             shs.submission_status,
             shs.submitted_at,
             shs.is_late,
             shs.marks_obtained,
             shs.feedback,
             shs.evaluated_at,
             shs.evaluated_by_name,
             (
               SELECT json_agg(json_build_object(
                 'id', fha.id, 'fileName', fha.file_name, 'fileUrl', fha.file_url, 'fileSize', fha.file_size
               )) FROM faculty_homework_attachments fha WHERE fha.homework_id = fh.id
             ) as attachments,
             (
               SELECT json_agg(json_build_object(
                 'id', shsf.id, 'fileName', shsf.file_name, 'fileUrl', shsf.file_url, 'fileSize', shsf.file_size
               )) FROM student_homework_submission_files shsf WHERE shsf.submission_id = shs.id
             ) as submission_files
      FROM faculty_homework fh
      LEFT JOIN student_homework_submissions shs
        ON shs.homework_id = fh.id AND shs.student_id = $1
      WHERE fh.section_id = $2 AND fh.status = 'published'
      ORDER BY fh.due_at ASC, fh.created_at DESC
    `, [student.student_id, student.section_id]);

    const now = new Date();
    return res.rows.map(item => {
      const dueDate = new Date(`${item.due_at}T${item.due_time || '23:59:00'}`);
      let derivedStatus = 'pending';

      if (item.submission_status) {
        derivedStatus = item.submission_status;
      } else if (now > dueDate) {
        derivedStatus = 'overdue';
      }

      return {
        ...item,
        computed_status: derivedStatus,
        is_overdue: !item.submission_status && now > dueDate,
      };
    });
  }

  /**
   * 4. STUDENT SUBMISSION WITH LATE SUBMISSION VALIDATION
   */
  static async submitHomework(data) {
    const homeworkId = data.homeworkId || data.homework_id;
    const studentUserId = toValidUuid(data.studentUserId || data.student_user_id || data.userId);
    const submissionText = data.submissionText || data.submission_text || '';
    const files = data.files || [];

    if (!homeworkId) throw ApiError.badRequest('Homework ID is required.');

    // 1. Resolve student profile
    const stRes = await query(`
      SELECT sp.id, sp.admission_number, sp.roll_number, sp.first_name, sp.last_name
      FROM student_profiles sp WHERE sp.user_id = $1
    `, [studentUserId]);
    if (stRes.rows.length === 0) throw ApiError.notFound('Student profile not found.');
    const student = stRes.rows[0];

    // 2. Fetch homework details
    const hwRes = await query('SELECT * FROM faculty_homework WHERE id = $1', [homeworkId]);
    if (hwRes.rows.length === 0) throw ApiError.notFound('Homework assignment not found.');
    const hw = hwRes.rows[0];

    const now = new Date();
    const dueDate = new Date(`${hw.due_at}T${hw.due_time || '23:59:00'}`);
    const isLate = now > dueDate;

    if (isLate && !hw.allow_late_submission) {
      throw ApiError.badRequest('The submission deadline has passed and late submissions are strictly not allowed for this assignment.');
    }

    const submissionStatus = isLate ? 'late_submitted' : 'submitted';

    return await withTransaction(async (client) => {
      // Upsert submission
      const insSub = await client.query(`
        INSERT INTO student_homework_submissions (
          homework_id, student_id, student_admission_no, student_roll_no,
          student_name, submission_text, submission_status, submitted_at, is_late
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), $8)
        ON CONFLICT (homework_id, student_id)
        DO UPDATE SET
          submission_text = EXCLUDED.submission_text,
          submission_status = EXCLUDED.submission_status,
          submitted_at = NOW(),
          is_late = EXCLUDED.is_late,
          updated_at = NOW()
        RETURNING *
      `, [
        homeworkId, student.id, student.admission_number, student.roll_number,
        `${student.first_name} ${student.last_name}`, submissionText,
        submissionStatus, isLate
      ]);

      const sub = insSub.rows[0];

      // Insert submission files
      if (Array.isArray(files) && files.length > 0) {
        for (const f of files) {
          const fileName = f.fileName || f.file_name || 'Solution File';
          const fileType = f.fileType || f.file_type || 'application/pdf';
          const fileSize = f.fileSize || f.file_size || 0;
          const fileUrl = f.fileUrl || f.file_url || '';
          const storagePath = f.storagePath || f.storage_path || fileUrl || fileName;
          const storageBucket = f.storageBucket || f.storage_bucket || 'homework-submissions';

          await client.query(`
            INSERT INTO student_homework_submission_files (
              submission_id, file_name, file_type, file_size, storage_bucket, storage_path, file_url
            ) VALUES ($1, $2, $3, $4, $5, $6, $7)
          `, [
            sub.id, fileName, fileType, fileSize, storageBucket, storagePath, fileUrl
          ]);
        }
      }

      await client.query(`
        INSERT INTO academic_document_audit_logs (
          document_type, document_id, action, user_id, user_role, user_name, reason
        ) VALUES ('submission', $1, 'SUBMITTED', $2, 'student', $3, $4)
      `, [
        sub.id, studentUserId, `${student.first_name} ${student.last_name}`,
        isLate ? 'Late submission submitted' : 'On-time homework submission'
      ]);

      return {
        ...sub,
        status: sub.submission_status,
        marks_awarded: sub.marks_obtained,
      };
    });
  }

  /**
   * 5. FACULTY HOMEWORK EVALUATION DASHBOARD
   */
  static async getSubmissionsForEvaluation(homeworkId) {
    const hwRes = await query('SELECT * FROM faculty_homework WHERE id = $1', [homeworkId]);
    if (hwRes.rows.length === 0) throw ApiError.notFound('Homework not found.');
    const hw = hwRes.rows[0];

    const res = await query(`
      SELECT sp.id as student_id, sp.admission_number, sp.roll_number,
             sp.first_name, sp.last_name, sp.profile_photo_url,
             shs.id as submission_id,
             shs.submission_text,
             COALESCE(shs.submission_status, 'not_submitted') as submission_status,
             shs.submitted_at,
             shs.is_late,
             shs.marks_obtained,
             shs.feedback,
             shs.evaluated_at,
             (
               SELECT json_agg(json_build_object(
                 'id', shsf.id, 'fileName', shsf.file_name, 'fileUrl', shsf.file_url, 'fileSize', shsf.file_size
               )) FROM student_homework_submission_files shsf WHERE shsf.submission_id = shs.id
             ) as files
      FROM student_enrollments se
      JOIN student_profiles sp ON se.student_id = sp.id
      LEFT JOIN student_homework_submissions shs
        ON shs.student_id = sp.id AND shs.homework_id = $1
      WHERE se.section_id = $2 AND se.status = 'active'
      ORDER BY sp.admission_number ASC
    `, [homeworkId, hw.section_id]);

    return {
      homework: hw,
      submissions: res.rows,
    };
  }

  static async evaluateSubmission(data) {
    const submissionId = data.submissionId || data.submission_id;
    const marksObtained = data.marksObtained ?? data.marks_awarded ?? data.marks_obtained;
    const feedback = data.feedback || '';
    const status = data.status || 'evaluated';
    const evaluatorUserId = toValidUuid(data.evaluatorUserId || data.evaluator_user_id);

    if (!submissionId) throw ApiError.badRequest('Submission ID is required.');

    // Resolve evaluator faculty
    let facultyId = null;
    let facultyName = 'Faculty Evaluator';
    if (evaluatorUserId) {
      const facRes = await query('SELECT id, first_name, last_name FROM faculty_profiles WHERE user_id = $1', [evaluatorUserId]);
      if (facRes.rows.length > 0) {
        facultyId = facRes.rows[0].id;
        facultyName = `${facRes.rows[0].first_name} ${facRes.rows[0].last_name}`;
      }
    }

    const updateRes = await query(`
      UPDATE student_homework_submissions
      SET marks_obtained = $1,
          feedback = $2,
          submission_status = $3,
          evaluated_by = $4,
          evaluated_by_name = $5,
          evaluated_at = NOW(),
          updated_at = NOW()
      WHERE id = $6
      RETURNING *
    `, [marksObtained, feedback, status, facultyId, facultyName, submissionId]);

    if (updateRes.rows.length === 0) throw ApiError.notFound('Submission not found.');

    await query(`
      INSERT INTO academic_document_audit_logs (
        document_type, document_id, action, user_id, user_role, user_name, reason
      ) VALUES ('submission', $1, 'EVALUATED', $2, 'faculty', $3, $4)
    `, [submissionId, evaluatorUserId, facultyName, `Graded: ${marksObtained} marks. Feedback: ${feedback}`]);

    return {
      ...updateRes.rows[0],
      status: updateRes.rows[0].submission_status,
      marks_awarded: updateRes.rows[0].marks_obtained,
    };
  }
}

export default HomeworkService;
