/**
 * Academic Documents Service
 * Manages Scanned Digital Answer Sheets, Question Paper Repository,
 * Answer Keys, Controlled Releases, Study Materials, and Retention Audit Logs
 */

import { query, withTransaction } from '../database/index.js';
import { ApiError } from '../utils/apiError.js';

const toValidUuid = (val) => {
  if (!val) return null;
  const str = String(val).trim();
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(str) ? str : null;
};

export class AcademicDocumentsService {
  /**
   * 1. DIGITAL ANSWER SHEETS MANAGEMENT
   */
  static async uploadAnswerSheet(data, uploadedByUserId) {
    const studentId = data.student_id || data.studentId;
    const studentAdmissionNo = data.student_admission_number || data.studentAdmissionNo || data.admission_number;
    const examinationId = data.examination_id || data.examinationId || null;
    let examinationName = data.examination_name || data.examinationName || data.exam_title;
    const subjectId = data.subject_id || data.subjectId || null;
    let subjectName = data.subject_name || data.subjectName;
    const branchId = data.branch_id || data.branchId || null;
    const yearId = data.year_id || data.yearId || null;
    const sectionId = data.section_id || data.sectionId || null;
    const academicYearId = data.academic_year_id || data.academicYearId || 1;
    const facultyId = data.faculty_id || data.facultyId || null;
    const facultyName = data.faculty_name || data.facultyName || null;
    const fileUrl = data.file_url || data.fileUrl;
    const fileName = data.file_name || data.fileName;
    const fileType = data.file_type || data.fileType || 'application/pdf';
    const fileSize = data.file_size || data.fileSize || 0;
    const documentType = data.document_type || data.documentType || 'internal_exam';
    const obtainedMarks = data.marks_awarded ?? data.obtainedMarks ?? data.obtained_marks ?? null;
    const maximumMarks = data.max_marks ?? data.maximumMarks ?? data.maximum_marks ?? 100;
    const remarks = data.evaluator_remarks || data.remarks || '';
    const evaluatedAt = data.evaluated_at || data.evaluatedAt || null;
    const storagePath = data.storage_path || data.storagePath || '';
    const storageBucket = data.storage_bucket || data.storageBucket || 'answer-sheets';

    if (!fileName || !fileUrl) {
      throw ApiError.badRequest('Scanned document file name and storage URL are required.');
    }

    // Auto-resolve examination name if missing
    if (!examinationName && examinationId) {
      const ex = await query('SELECT title FROM examinations WHERE id = $1', [examinationId]);
      if (ex.rows.length > 0) examinationName = ex.rows[0].title;
    }
    examinationName = examinationName || 'Annual Final Examination';

    // Auto-resolve subject name if missing
    if (!subjectName && subjectId) {
      const sb = await query('SELECT name FROM subjects WHERE id = $1', [subjectId]);
      if (sb.rows.length > 0) subjectName = sb.rows[0].name;
    }
    subjectName = subjectName || 'General Subject';

    // Resolve student profile if not directly provided
    let resolvedStudentId = studentId;
    let resolvedAdmissionNo = studentAdmissionNo;
    let resolvedStudentName = 'Student';

    if (!resolvedStudentId && resolvedAdmissionNo) {
      const st = await query(`
        SELECT id, admission_number, first_name, last_name FROM student_profiles
        WHERE admission_number = $1
      `, [resolvedAdmissionNo]);
      if (st.rows.length === 0) throw ApiError.notFound(`Student with admission number '${resolvedAdmissionNo}' not found.`);
      resolvedStudentId = st.rows[0].id;
      resolvedStudentName = `${st.rows[0].first_name} ${st.rows[0].last_name}`;
    } else if (resolvedStudentId) {
      const st = await query(`
        SELECT admission_number, first_name, last_name FROM student_profiles WHERE id = $1
      `, [resolvedStudentId]);
      if (st.rows.length > 0) {
        resolvedAdmissionNo = st.rows[0].admission_number;
        resolvedStudentName = `${st.rows[0].first_name} ${st.rows[0].last_name}`;
      }
    }

    if (!resolvedStudentId) {
      throw ApiError.badRequest('Valid student ID or admission number is required to map answer sheet.');
    }

    const safeUserId = toValidUuid(uploadedByUserId);

    return await withTransaction(async (client) => {
      const insRes = await client.query(`
        INSERT INTO academic_answer_sheets (
          student_id, student_admission_no, student_name, examination_id, examination_name,
          subject_id, subject_name, branch_id, year_id, section_id, academic_year_id,
          faculty_id, faculty_name, storage_bucket, storage_path, file_url,
          file_name, file_type, file_size, document_type, document_status,
          obtained_marks, maximum_marks, remarks, evaluated_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16,
          $17, $18, $19, $20, 'pending_review', $21, $22, $23, $24
        ) RETURNING *
      `, [
        resolvedStudentId, resolvedAdmissionNo, resolvedStudentName,
        examinationId, examinationName, subjectId, subjectName,
        branchId, yearId, sectionId, academicYearId, toValidUuid(facultyId), facultyName,
        storageBucket, storagePath || fileUrl, fileUrl, fileName,
        fileType, fileSize, documentType, obtainedMarks, maximumMarks,
        remarks, evaluatedAt || new Date()
      ]);

      const sheet = insRes.rows[0];

      // Record audit review history
      await client.query(`
        INSERT INTO answer_sheet_review_history (
          answer_sheet_id, action, previous_status, new_status, comments, performed_by
        ) VALUES ($1, 'UPLOADED', null, 'pending_review', 'Answer sheet uploaded by evaluator', $2)
      `, [sheet.id, safeUserId]);

      await client.query(`
        INSERT INTO academic_document_audit_logs (
          document_type, document_id, action, user_id, user_role, user_name, reason
        ) VALUES ('answer_sheet', $1, 'UPLOADED', $2, 'faculty', 'Evaluator', 'Initial upload of student answer sheet')
      `, [sheet.id, safeUserId]);

      return {
        ...sheet,
        status: sheet.document_status,
        marks_awarded: sheet.obtained_marks,
        max_marks: sheet.maximum_marks,
        admission_number: sheet.student_admission_no,
      };
    });
  }

  static async getAnswerSheets(filters = {}) {
    const {
      branchId,
      yearId,
      sectionId,
      examinationName,
      subjectName,
      status,
      admissionNo,
      limit = 50,
      offset = 0,
    } = filters;

    let sql = `
      SELECT aas.*, sec.name as section_name, b.code as branch_code
      FROM academic_answer_sheets aas
      LEFT JOIN sections sec ON aas.section_id = sec.id
      LEFT JOIN branches b ON aas.branch_id = b.id
      WHERE aas.deleted_at IS NULL
    `;
    const params = [];

    if (branchId) {
      params.push(branchId);
      sql += ` AND aas.branch_id = $${params.length}`;
    }
    if (yearId) {
      params.push(yearId);
      sql += ` AND aas.year_id = $${params.length}`;
    }
    if (sectionId) {
      params.push(sectionId);
      sql += ` AND aas.section_id = $${params.length}`;
    }
    if (status) {
      params.push(status);
      sql += ` AND aas.document_status = $${params.length}`;
    }
    if (examinationName) {
      params.push(`%${examinationName}%`);
      sql += ` AND aas.examination_name ILIKE $${params.length}`;
    }
    if (subjectName) {
      params.push(`%${subjectName}%`);
      sql += ` AND aas.subject_name ILIKE $${params.length}`;
    }
    if (admissionNo) {
      params.push(`%${admissionNo}%`);
      sql += ` AND aas.student_admission_no ILIKE $${params.length}`;
    }

    sql += ` ORDER BY aas.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(Number(limit), Number(offset));

    const res = await query(sql, params);
    return res.rows;
  }

  static async updateAnswerSheetStatus({ sheetId, status, comments = '', reviewerUserId }) {
    const validStatuses = ['approved', 'published', 'rejected', 'verified', 'archived'];
    if (!validStatuses.includes(status)) {
      throw ApiError.badRequest(`Invalid status. Must be one of: ${validStatuses.join(', ')}`);
    }

    return await withTransaction(async (client) => {
      const cur = await client.query('SELECT * FROM academic_answer_sheets WHERE id = $1', [sheetId]);
      if (cur.rows.length === 0) throw ApiError.notFound('Answer sheet not found.');
      const sheet = cur.rows[0];

      const isPublishing = status === 'published';
      const isApproving = status === 'approved';

      const safeReviewerId = toValidUuid(reviewerUserId);

      const updateRes = await client.query(`
        UPDATE academic_answer_sheets
        SET document_status = $1,
            approved_by = CASE WHEN $2 = true THEN $3 ELSE approved_by END,
            approved_at = CASE WHEN $2 = true THEN NOW() ELSE approved_at END,
            published_at = CASE WHEN $4 = true THEN NOW() ELSE published_at END,
            updated_at = NOW()
        WHERE id = $5
        RETURNING *
      `, [status, isApproving || isPublishing, safeReviewerId, isPublishing, sheetId]);

      // Record audit history
      await client.query(`
        INSERT INTO answer_sheet_review_history (
          answer_sheet_id, action, previous_status, new_status, comments, performed_by
        ) VALUES ($1, $2, $3, $4, $5, $6)
      `, [sheetId, status.toUpperCase(), sheet.document_status, status, comments, safeReviewerId]);

      await client.query(`
        INSERT INTO academic_document_audit_logs (
          document_type, document_id, action, user_id, user_role, reason
        ) VALUES ('answer_sheet', $1, $2, $3, 'admin', $4)
      `, [sheetId, status.toUpperCase(), safeReviewerId, comments || `Status changed to ${status}`]);

      const updated = updateRes.rows[0];
      return {
        ...updated,
        status: updated.document_status,
        marks_awarded: updated.obtained_marks,
        max_marks: updated.maximum_marks,
      };
    });
  }

  static async getStudentAnswerSheets(studentUserId) {
    const validUserId = toValidUuid(studentUserId);
    if (!validUserId) return [];

    // Resolve student
    const stRes = await query('SELECT id FROM student_profiles WHERE user_id = $1', [validUserId]);
    if (stRes.rows.length === 0) return [];
    const studentId = stRes.rows[0].id;

    const res = await query(`
      SELECT aas.id, aas.examination_name as exam_title, aas.subject_name, aas.document_type,
             aas.obtained_marks as marks_awarded, aas.maximum_marks as max_marks, aas.remarks as evaluator_remarks,
             aas.evaluated_at, aas.published_at, aas.file_name, aas.file_url, aas.file_size,
             'published' as status
      FROM academic_answer_sheets aas
      WHERE aas.student_id = $1
        AND aas.document_status = 'published'
        AND aas.deleted_at IS NULL
      ORDER BY aas.evaluated_at DESC, aas.published_at DESC
    `, [studentId]);

    return res.rows;
  }

  static async deleteAnswerSheet({ sheetId, reason, deletedByUserId }) {
    if (!reason) throw ApiError.badRequest('Mandatory deletion reason is required for audit compliance.');

    return await withTransaction(async (client) => {
      const cur = await client.query('SELECT * FROM academic_answer_sheets WHERE id = $1', [sheetId]);
      if (cur.rows.length === 0) throw ApiError.notFound('Answer sheet not found.');

      const res = await client.query(`
        UPDATE academic_answer_sheets
        SET deleted_at = NOW(),
            deleted_by = $1,
            deletion_reason = $2,
            document_status = 'archived',
            updated_at = NOW()
        WHERE id = $3
        RETURNING *
      `, [deletedByUserId, reason, sheetId]);

      await client.query(`
        INSERT INTO academic_document_audit_logs (
          document_type, document_id, action, user_id, user_role, reason
        ) VALUES ('answer_sheet', $1, 'DELETED', $2, 'admin', $3)
      `, [sheetId, deletedByUserId, reason]);

      return res.rows[0];
    });
  }

  /**
   * 2. EXAMINATION QUESTION PAPER REPOSITORY & RELEASE GATING
   */
  static async uploadQuestionPaper(data, uploadedByUserId) {
    const title = data.title;
    const documentType = data.document_type || data.documentType || 'previous_year';
    const examinationId = data.examination_id || data.examinationId || null;
    const subjectId = data.subject_id || data.subjectId || null;
    let subjectName = data.subject_name || data.subjectName;
    const branchId = data.branch_id || data.branchId || null;
    const yearId = data.year_id || data.yearId || null;
    const academicYearId = data.academic_year_id || data.academicYearId || 1;
    const fileUrl = data.file_url || data.fileUrl;
    const fileName = data.file_name || data.fileName;
    const mimeType = data.mime_type || data.mimeType || 'application/pdf';
    const fileSize = data.file_size || data.fileSize || 0;
    const description = data.description || '';
    const tags = data.tags || [];
    const visibility = data.visibility || 'students_after_exam';
    const releaseAt = data.release_at || data.releaseAt || null;
    const expirationAt = data.expiration_at || data.expirationAt || null;
    const status = data.status || 'published';

    if (!subjectName && subjectId) {
      const sb = await query('SELECT name FROM subjects WHERE id = $1', [subjectId]);
      if (sb.rows.length > 0) subjectName = sb.rows[0].name;
    }
    subjectName = subjectName || 'General Academic';

    if (!title || !fileUrl || !fileName) {
      throw ApiError.badRequest('Missing mandatory fields: title, file name, and storage URL.');
    }

    const insRes = await query(`
      INSERT INTO examination_documents (
        title, document_type, examination_id, subject_id, subject_name,
        branch_id, year_id, academic_year_id, uploaded_by, storage_path,
        file_url, file_name, mime_type, file_size, description, tags,
        visibility, release_at, expiration_at, status, published_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
        $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, NOW()
      ) RETURNING *
    `, [
      title, documentType, examinationId, subjectId, subjectName,
      branchId, yearId, academicYearId, toValidUuid(uploadedByUserId), fileUrl,
      fileUrl, fileName, mimeType, fileSize, description, tags,
      visibility, releaseAt, expirationAt, status
    ]);

    const doc = insRes.rows[0];

    await query(`
      INSERT INTO academic_document_audit_logs (
        document_type, document_id, action, user_id, user_role, reason
      ) VALUES ('question_paper', $1, 'UPLOADED', $2, 'faculty', $3)
    `, [doc.id, toValidUuid(uploadedByUserId), `Uploaded question paper '${title}'`]);

    return doc;
  }

  static async getQuestionPapers(filters = {}, userRole = 'admin') {
    const {
      branchId,
      yearId,
      subjectId,
      documentType,
      search,
      limit = 50,
      offset = 0,
    } = filters;

    let sql = `
      SELECT ed.*, b.name as branch_name, b.code as branch_code, y.name as year_name
      FROM examination_documents ed
      LEFT JOIN branches b ON ed.branch_id = b.id
      LEFT JOIN years y ON ed.year_id = y.id
      WHERE 1=1
    `;
    const params = [];

    // STRICT STUDENT ACCESS GATING:
    // If student, unreleased question papers must NEVER be accessible
    if (userRole === 'student') {
      sql += ` AND ed.status = 'published'
               AND ed.visibility IN ('students_immediate', 'students_after_exam', 'public_approved')
               AND (ed.release_at IS NULL OR ed.release_at <= NOW())`;
    }

    if (branchId) {
      params.push(branchId);
      sql += ` AND (ed.branch_id = $${params.length} OR ed.branch_id IS NULL)`;
    }
    if (yearId) {
      params.push(yearId);
      sql += ` AND (ed.year_id = $${params.length} OR ed.year_id IS NULL)`;
    }
    if (subjectId) {
      params.push(subjectId);
      sql += ` AND ed.subject_id = $${params.length}`;
    }
    if (documentType) {
      params.push(documentType);
      sql += ` AND ed.document_type = $${params.length}`;
    }
    if (search) {
      params.push(`%${search}%`);
      sql += ` AND (ed.title ILIKE $${params.length} OR ed.subject_name ILIKE $${params.length})`;
    }

    sql += ` ORDER BY ed.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(Number(limit), Number(offset));

    const res = await query(sql, params);
    return res.rows;
  }

  /**
   * 3. DIGITAL STUDY MATERIALS & CLASSROOM REPOSITORY
   */
  static async uploadLearningMaterial(data, uploadedByUserId) {
    const title = data.title;
    const description = data.description || '';
    const materialType = data.material_type || data.category || data.materialType || 'subject_notes';
    const subjectId = data.subject_id || data.subjectId || null;
    let subjectName = data.subject_name || data.subjectName;
    const branchId = data.branch_id || data.branchId || null;
    const yearId = data.year_id || data.yearId || null;
    const sectionId = data.section_id || data.sectionId || null;
    const academicYearId = data.academic_year_id || data.academicYearId || 1;
    const chapter = data.unit_name || data.chapter || '';
    const topic = data.topic || '';
    const facultyId = data.faculty_id || data.facultyId || null;
    const facultyName = data.faculty_name || data.facultyName || '';
    const fileUrl = data.file_url || data.fileUrl;
    const fileName = data.file_name || data.fileName;
    const fileSize = data.file_size || data.fileSize || 0;
    const mimeType = data.mime_type || data.mimeType || 'application/pdf';
    const visibility = data.visibility || 'assigned_sections';
    const downloadAllowed = data.download_allowed ?? data.downloadAllowed ?? true;
    const status = data.status || 'published';

    if (!subjectName && subjectId) {
      const sb = await query('SELECT name FROM subjects WHERE id = $1', [subjectId]);
      if (sb.rows.length > 0) subjectName = sb.rows[0].name;
    }
    subjectName = subjectName || 'General Academic';

    if (!title || !fileUrl || !fileName) {
      throw ApiError.badRequest('Material title, file name, and file URL are mandatory.');
    }

    const insRes = await query(`
      INSERT INTO academic_learning_materials (
        title, description, material_type, subject_id, subject_name,
        branch_id, year_id, section_id, academic_year_id, chapter, topic,
        faculty_id, faculty_name, storage_path, file_url, file_name,
        file_size, mime_type, visibility, download_allowed, status
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13,
        $14, $15, $16, $17, $18, $19, $20, $21
      ) RETURNING *
    `, [
      title, description, materialType, subjectId, subjectName,
      branchId, yearId, sectionId, academicYearId, chapter, topic,
      toValidUuid(facultyId), facultyName, fileUrl, fileUrl, fileName,
      fileSize, mimeType, visibility, Boolean(downloadAllowed), status
    ]);

    const mat = insRes.rows[0];

    await query(`
      INSERT INTO academic_document_audit_logs (
        document_type, document_id, action, user_id, user_role, reason
      ) VALUES ('study_material', $1, 'UPLOADED', $2, 'faculty', $3)
    `, [mat.id, toValidUuid(uploadedByUserId), `Uploaded study material '${title}'`]);

    return mat;
  }

  static async getLearningMaterials(filters = {}, studentUserId = null) {
    const {
      branchId,
      yearId,
      sectionId,
      subjectId,
      materialType,
      search,
      chapter,
      limit = 50,
      offset = 0,
    } = filters;

    let sql = `
      SELECT alm.*, b.name as branch_name, sec.name as section_name,
             ${studentUserId ? `EXISTS(SELECT 1 FROM learning_material_bookmarks lmb JOIN student_profiles sp ON lmb.student_id = sp.id WHERE lmb.material_id = alm.id AND sp.user_id = $${1}) as is_bookmarked` : 'false as is_bookmarked'}
      FROM academic_learning_materials alm
      LEFT JOIN branches b ON alm.branch_id = b.id
      LEFT JOIN sections sec ON alm.section_id = sec.id
      WHERE alm.status = 'published'
    `;
    const params = studentUserId ? [studentUserId] : [];

    if (branchId) {
      params.push(branchId);
      sql += ` AND (alm.branch_id = $${params.length} OR alm.branch_id IS NULL)`;
    }
    if (yearId) {
      params.push(yearId);
      sql += ` AND (alm.year_id = $${params.length} OR alm.year_id IS NULL)`;
    }
    if (sectionId) {
      params.push(sectionId);
      sql += ` AND (alm.section_id = $${params.length} OR alm.section_id IS NULL)`;
    }
    if (subjectId) {
      params.push(subjectId);
      sql += ` AND alm.subject_id = $${params.length}`;
    }
    if (materialType) {
      params.push(materialType);
      sql += ` AND alm.material_type = $${params.length}`;
    }
    if (chapter) {
      params.push(`%${chapter}%`);
      sql += ` AND alm.chapter ILIKE $${params.length}`;
    }
    if (search) {
      params.push(`%${search}%`);
      sql += ` AND (alm.title ILIKE $${params.length} OR alm.description ILIKE $${params.length} OR alm.subject_name ILIKE $${params.length})`;
    }

    sql += ` ORDER BY alm.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(Number(limit), Number(offset));

    const res = await query(sql, params);
    return res.rows;
  }

  static async toggleBookmark(materialId, studentUserId) {
    const validUserId = toValidUuid(studentUserId);
    if (!validUserId) throw ApiError.badRequest('Valid student user ID required.');
    const stRes = await query('SELECT id FROM student_profiles WHERE user_id = $1', [validUserId]);
    if (stRes.rows.length === 0) throw ApiError.notFound('Student profile not found.');
    const studentId = stRes.rows[0].id;

    const existing = await query(`
      SELECT id FROM learning_material_bookmarks WHERE student_id = $1 AND material_id = $2
    `, [studentId, materialId]);

    if (existing.rows.length > 0) {
      await query(`
        DELETE FROM learning_material_bookmarks WHERE student_id = $1 AND material_id = $2
      `, [studentId, materialId]);
      return { is_bookmarked: false, isBookmarked: false, message: 'Bookmark removed.' };
    } else {
      await query(`
        INSERT INTO learning_material_bookmarks (student_id, material_id)
        VALUES ($1, $2)
      `, [studentId, materialId]);
      return { is_bookmarked: true, isBookmarked: true, message: 'Material bookmarked successfully.' };
    }
  }

  /**
   * 4. DOCUMENT AUDIT LOGS & RETENTION CONTROL
   */
  static async getDocumentAuditLogs(limit = 50) {
    const res = await query(`
      SELECT adal.*, u.email as user_email
      FROM academic_document_audit_logs adal
      LEFT JOIN users u ON adal.user_id = u.id
      ORDER BY adal.created_at DESC LIMIT $1
    `, [limit]);
    return res.rows;
  }
}

export default AcademicDocumentsService;
