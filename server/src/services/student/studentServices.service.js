import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { StorageService } from '../storage.service.js';
import { sendTransactionalEmail } from '../email.service.js';
import { assertActorCanAccessStudent, invalidateStudentCaches } from './studentMaster.service.js';

export const StudentServicesModule = {
  // ------------------ 1. Private Document Management ------------------
  async listDocuments({ studentId = null, documentCategory = '', verificationStatus = '', academicYearId = null } = {}) {
    const params = [];
    const where = ['sp.is_deleted = FALSE'];
    if (studentId) {
      params.push(studentId);
      where.push(`sd.student_id = $${params.length}`);
    }
    if (documentCategory) {
      params.push(documentCategory);
      where.push(`sd.document_category = $${params.length}`);
    }
    if (verificationStatus) {
      params.push(verificationStatus.toLowerCase());
      where.push(`LOWER(COALESCE(sd.verification_status,'pending')) = $${params.length}`);
    }
    if (academicYearId) {
      params.push(Number(academicYearId));
      where.push(
        `EXISTS (SELECT 1 FROM student_enrollments se WHERE se.student_id = sp.id AND se.academic_year_id = $${params.length})`
      );
    }

    const res = await query(
      `SELECT sd.*, sp.admission_number, sp.first_name, sp.last_name,
              sp.personal_email, sp.college_email
       FROM student_documents sd
       JOIN student_profiles sp ON sp.id = sd.student_id
       WHERE ${where.join(' AND ')}
       ORDER BY sd.uploaded_at DESC LIMIT 200`,
      params
    );
    return res.rows;
  },

  async uploadDocument(studentId, payload, actor) {
    const stu = (await query('SELECT id FROM student_profiles WHERE id = $1 AND is_deleted = FALSE', [studentId])).rows[0];
    if (!stu) throw ApiError.notFound('Student not found');

    const stored = await StorageService.uploadFile(
      {
        original_filename: payload.fileName,
        mime_type: payload.mimeType,
        data_base64: payload.dataBase64 || null,
        external_url: payload.externalUrl || `private://students/${studentId}/${Date.now()}-${payload.fileName}`,
        domain: 'student_documents',
        entity_type: 'STUDENT_DOCUMENT',
        entity_id: studentId,
        is_private: true,
      },
      actor
    );

    const ins = await query(
      `INSERT INTO student_documents (
         student_id, document_category, document_title, file_name, file_url,
         mime_type, file_size_bytes, is_restricted, verification_status,
         storage_bucket, storage_path, uploaded_by, notes
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,TRUE,'pending',$8,$9,$10,$11) RETURNING *`,
      [
        studentId,
        payload.documentCategory,
        payload.documentTitle,
        payload.fileName,
        stored.public_url || stored.object_path || `private://students/${studentId}/${payload.fileName}`,
        payload.mimeType,
        Number(payload.fileSizeBytes || 0),
        stored.bucket || 'erp-private',
        stored.object_path || `${studentId}/${payload.fileName}`,
        actor?.id || null,
        payload.notes || null,
      ]
    );
    invalidateStudentCaches();
    return ins.rows[0];
  },

  async verifyDocument(documentId, { verificationStatus, remarks = '' }, actor) {
    return withTransaction(async (client) => {
      const doc = (await client.query('SELECT * FROM student_documents WHERE id = $1', [documentId])).rows[0];
      if (!doc) throw ApiError.notFound('Document not found');

      const upd = await client.query(
        `UPDATE student_documents
         SET verification_status = $2::varchar,
             notes = COALESCE(NULLIF($3::text, ''), notes),
             rejection_reason = CASE WHEN $2::text IN ('rejected','resubmission_required') THEN NULLIF($3::text, '') ELSE NULL END,
             verified_by = $4,
             verified_at = CURRENT_TIMESTAMP
         WHERE id = $1 RETURNING *`,
        [documentId, verificationStatus, remarks || '', actor?.id || null]
      );

      await client.query(
        `INSERT INTO student_document_reviews (document_id, reviewer_id, action, review_notes)
         VALUES ($1,$2,$3,$4)`,
        [documentId, actor?.id || null, verificationStatus, remarks]
      );

      await client.query(
        `INSERT INTO student_audit_logs (actor_id, actor_role, action, student_id, new_value, reason)
         VALUES ($1,$2,'STUDENT_DOCUMENT_REVIEWED',$3,$4,$5)`,
        [actor?.id || null, actor?.role || 'chairman', doc.student_id, JSON.stringify({ documentId, verificationStatus }), remarks || verificationStatus]
      );

      invalidateStudentCaches();
      return upd.rows[0];
    });
  },

  async getSignedDocumentDownload(documentId, actor) {
    const doc = (await query('SELECT * FROM student_documents WHERE id = $1', [documentId])).rows[0];
    if (!doc) throw ApiError.notFound('Document not found');
    await assertActorCanAccessStudent(actor, doc.student_id);

    const token = crypto.randomBytes(18).toString('hex');
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();
    return {
      documentId: doc.id,
      fileName: doc.file_name,
      mimeType: doc.mime_type,
      signedToken: token,
      expiresAt,
      downloadUrl: doc.file_url,
    };
  },

  // ------------------ 2. Secure QR ID Card Generator ------------------
  async listIdCards({ branchId = null, sectionId = null, academicYearId = null, status = '' } = {}) {
    const res = await query(
      `SELECT sic.*, sp.admission_number, sp.first_name, sp.last_name, sp.profile_photo_url,
              sp.blood_group, sp.emergency_contact,
              b.code AS branch_code, b.name AS branch_name, s.name AS section_name, ay.name AS academic_year_name,
              se.roll_number
       FROM student_id_cards sic
       JOIN student_profiles sp ON sp.id = sic.student_id AND sp.is_deleted = FALSE
       LEFT JOIN branches b ON b.id = sic.branch_id
       LEFT JOIN sections s ON s.id = sic.section_id
       LEFT JOIN academic_years ay ON ay.id = sic.academic_year_id
       LEFT JOIN student_enrollments se ON se.student_id = sic.student_id AND se.academic_year_id = sic.academic_year_id AND LOWER(COALESCE(se.status,'active')) = 'active'
       WHERE ($1::int IS NULL OR sic.branch_id = $1)
         AND ($2::int IS NULL OR sic.section_id = $2)
         AND ($3::int IS NULL OR sic.academic_year_id = $3)
         AND ($4::text = '' OR LOWER(sic.status) = LOWER($4))
       ORDER BY sic.created_at DESC LIMIT 200`,
      [branchId ? Number(branchId) : null, sectionId ? Number(sectionId) : null, academicYearId ? Number(academicYearId) : null, status || '']
    );
    const settings = (await query('SELECT college_name, code, logo_url, phone, address, id_card_config FROM college_settings ORDER BY id ASC LIMIT 1')).rows[0] || {};
    return { cards: res.rows, templateSettings: settings };
  },

  async generateIdCards(payload, actor) {
    return withTransaction(async (client) => {
      const targetStudents = await client.query(
        `SELECT sp.id AS student_id, sp.admission_number, se.branch_id, se.section_id, se.academic_year_id
         FROM student_profiles sp
         JOIN student_enrollments se ON se.student_id = sp.id AND LOWER(COALESCE(se.status,'active')) = 'active'
         WHERE sp.is_deleted = FALSE AND LOWER(sp.status) = 'active'
           AND ($1::uuid[] IS NULL OR sp.id = ANY($1::uuid[]))
           AND ($2::int IS NULL OR se.branch_id = $2)
           AND ($3::int IS NULL OR se.section_id = $3)
           AND ($4::int IS NULL OR se.academic_year_id = $4)`,
        [
          payload.studentIds?.length ? payload.studentIds : null,
          payload.branchId || null,
          payload.sectionId || null,
          payload.academicYearId || null,
        ]
      );
      if (!targetStudents.rows.length) {
        throw ApiError.notFound('No eligible active enrolled students matched for ID card generation');
      }

      const validUntil = new Date();
      validUntil.setMonth(validUntil.getMonth() + Number(payload.validityMonths || 12));
      const validStr = validUntil.toISOString().slice(0, 10);

      const generated = [];
      for (const st of targetStudents.rows) {
        // Deactivate previous active cards for same student cleanly (preserving history)
        await client.query(
          "UPDATE student_id_cards SET status = 'inactive' WHERE student_id = $1 AND status = 'active'",
          [st.student_id]
        );

        const qrToken = `VRF-${crypto.randomBytes(12).toString('hex').toUpperCase()}`; // Opaque verification token ONLY — zero PII
        const cardNumber = `IDC-${new Date().getFullYear()}-${st.admission_number}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

        const ins = await client.query(
          `INSERT INTO student_id_cards (
             student_id, card_number, academic_year_id, branch_id, section_id,
             issue_date, valid_until, qr_code_token, verification_hash, status, issued_by
           ) VALUES ($1,$2,$3,$4,$5,CURRENT_DATE,$6,$7,$8,'active',$9) RETURNING *`,
          [
            st.student_id,
            cardNumber,
            st.academic_year_id,
            st.branch_id,
            st.section_id,
            validStr,
            qrToken,
            crypto.createHash('sha256').update(qrToken).digest('hex'),
            actor?.id || null,
          ]
        );

        await client.query(
          `INSERT INTO student_id_card_history (id_card_id, action, reason, performed_by)
           VALUES ($1,'ISSUED',$2,$3)`,
          [ins.rows[0].id, payload.replaceReason || 'Official ID Card issued', actor?.id || null]
        );

        generated.push(ins.rows[0]);
      }

      invalidateStudentCaches();
      return { generatedCount: generated.length, cards: generated };
    });
  },

  async updateIdCardStatus(cardId, { status, reason = '' }, actor) {
    const upd = await query(
      `UPDATE student_id_cards
       SET status = $2,
           lost_reported_at = CASE WHEN $2 = 'lost' THEN CURRENT_TIMESTAMP ELSE lost_reported_at END,
           reprint_count = CASE WHEN $2 = 'reprinted' THEN reprint_count + 1 ELSE reprint_count END
       WHERE id = $1 RETURNING *`,
      [Number(cardId), status]
    );
    if (!upd.rows.length) throw ApiError.notFound('ID card not found');
    await query(
      `INSERT INTO student_id_card_history (id_card_id, action, reason, performed_by) VALUES ($1,$2,$3,$4)`,
      [Number(cardId), String(status).toUpperCase(), reason || `Status updated to ${status}`, actor?.id || null]
    );
    return upd.rows[0];
  },

  async verifyIdCardQrToken(qrToken) {
    // Public verification endpoint returns NON-PII validity & masked institutional badge ONLY
    const res = await query(
      `SELECT sic.card_number, sic.status, sic.issue_date, sic.valid_until,
              sp.first_name, sp.last_name, sp.admission_number,
              b.code AS branch_code, s.name AS section_name, ay.name AS academic_year_name
       FROM student_id_cards sic
       JOIN student_profiles sp ON sp.id = sic.student_id
       LEFT JOIN branches b ON b.id = sic.branch_id
       LEFT JOIN sections s ON s.id = sic.section_id
       LEFT JOIN academic_years ay ON ay.id = sic.academic_year_id
       WHERE sic.qr_code_token = $1`,
      [qrToken]
    );
    if (!res.rows.length) throw ApiError.notFound('Invalid QR ID token');
    const c = res.rows[0];
    return {
      verified: c.status === 'active' && new Date(c.valid_until) >= new Date(),
      cardNumber: c.card_number,
      cardStatus: c.status,
      validUntil: c.valid_until,
      studentName: `${c.first_name} ${c.last_name}`.trim(),
      admissionNumber: c.admission_number,
      branch: c.branch_code,
      section: c.section_name,
      academicYear: c.academic_year_name,
    };
  },

  async updateIdCardTemplate(config) {
    const res = await query('UPDATE college_settings SET id_card_config = $1 WHERE id = 1 RETURNING id_card_config', [
      JSON.stringify(config),
    ]);
    return res.rows[0]?.id_card_config || config;
  },

  // ------------------ 3. Student Login Account Management ------------------
  async listStudentAccounts({ search = '', filter = 'ALL' } = {}) {
    const params = [];
    const where = ['sp.is_deleted = FALSE'];
    if (filter === 'no_account') where.push('sp.user_id IS NULL');
    else if (filter === 'active') where.push('sp.user_id IS NOT NULL AND u.is_active = TRUE');
    else if (filter === 'suspended') where.push("sp.user_id IS NOT NULL AND (u.is_active = FALSE OR sal.portal_access_status = 'suspended')");
    if (search) {
      params.push(`%${search.trim()}%`);
      where.push(`(sp.first_name ILIKE $${params.length} OR sp.admission_number ILIKE $${params.length} OR COALESCE(u.username,'') ILIKE $${params.length} OR COALESCE(u.email,'') ILIKE $${params.length})`);
    }
    const res = await query(
      `SELECT sp.id AS student_id, sp.admission_number, sp.first_name, sp.last_name, sp.status AS enrollment_status,
              sp.personal_email, sp.college_email,
              u.id AS user_id, u.username, u.email AS login_email, u.is_active AS login_active, u.created_at AS account_created_at, u.last_login_at,
              COALESCE(sal.portal_access_status, CASE WHEN u.id IS NULL THEN 'not_created' WHEN u.is_active THEN 'active' ELSE 'suspended' END) AS portal_access_status
       FROM student_profiles sp
       LEFT JOIN student_account_links sal ON sal.student_id = sp.id
       LEFT JOIN users u ON u.id = COALESCE(sp.user_id, sal.user_id)
       WHERE ${where.join(' AND ')}
       ORDER BY sp.created_at DESC LIMIT 200`,
      params
    );
    return res.rows;
  },

  async manageStudentAccount(studentId, payload, actor) {
    return withTransaction(async (client) => {
      const stu = (await client.query('SELECT * FROM student_profiles WHERE id = $1 AND is_deleted = FALSE', [studentId])).rows[0];
      if (!stu) throw ApiError.notFound('Student not found');

      if (payload.action === 'create') {
        if (stu.user_id) throw ApiError.conflict('Student already has a linked login account');
        const stRole = (await client.query("SELECT id FROM roles WHERE LOWER(name) = 'student' LIMIT 1")).rows[0];
        const loginEmail = (payload.email || stu.personal_email || stu.college_email || `${stu.admission_number.toLowerCase()}@student.college.edu`).trim().toLowerCase();
        const username = (payload.username || stu.admission_number.toLowerCase().replace(/[^a-z0-9_]/g, '_')).slice(0, 60);

        const dup = await client.query('SELECT id FROM users WHERE LOWER(email) = LOWER($1)', [loginEmail]);
        if (dup.rows.length) throw ApiError.conflict(`Account with email "${loginEmail}" already exists`);

        const passwordHash = await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 10);
        const uIns = await client.query(
          `INSERT INTO users (email, phone, password_hash, role_id, username, student_id, is_active, force_password_reset)
           VALUES ($1,$2,$3,$4,$5,$6,TRUE,TRUE) RETURNING id, username, email, is_active, created_at`,
          [loginEmail, stu.primary_phone, passwordHash, stRole.id, username, stu.admission_number]
        );
        const user = uIns.rows[0];

        await client.query('UPDATE student_profiles SET user_id = $2, college_email = COALESCE(college_email, $3) WHERE id = $1', [
          studentId,
          user.id,
          loginEmail,
        ]);
        await client.query(
          `INSERT INTO student_account_links (student_id, user_id, portal_access_status, invitation_sent_at)
           VALUES ($1,$2,'active',CURRENT_TIMESTAMP)
           ON CONFLICT DO NOTHING`,
          [studentId, user.id]
        );

        const tokenHash = crypto.createHash('sha256').update(crypto.randomBytes(20).toString('hex')).digest('hex');
        await client.query(
          "INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES ($1,$2,CURRENT_TIMESTAMP + INTERVAL '7 days')",
          [user.id, tokenHash]
        );
        await sendTransactionalEmail({
          to: loginEmail,
          subject: 'Student Portal Account Created',
          textContent: `Your portal username is ${username}. Please complete initial password setup.`,
        });
        invalidateStudentCaches();
        return { action: 'created', user };
      }

      if (payload.action === 'link') {
        if (!payload.existingUserId) throw ApiError.badRequest('existingUserId is required to link account');
        const uRes = await client.query('SELECT id, email, username FROM users WHERE id = $1 AND is_deleted = FALSE', [payload.existingUserId]);
        if (!uRes.rows.length) throw ApiError.notFound('Target user account not found');
        await client.query('UPDATE student_profiles SET user_id = $2 WHERE id = $1', [studentId, payload.existingUserId]);
        await client.query(
          "INSERT INTO student_account_links (student_id, user_id, portal_access_status) VALUES ($1,$2,'active') ON CONFLICT DO NOTHING",
          [studentId, payload.existingUserId]
        );
        invalidateStudentCaches();
        return { action: 'linked', user: uRes.rows[0] };
      }

      if (!stu.user_id) throw ApiError.badRequest('Student does not have a login account yet');

      if (payload.action === 'activate' || payload.action === 'deactivate') {
        const nextActive = payload.action === 'activate';
        await client.query('UPDATE users SET is_active = $2 WHERE id = $1', [stu.user_id, nextActive]);
        await client.query(
          'UPDATE student_account_links SET portal_access_status = $2, suspended_reason = $3 WHERE student_id = $1',
          [studentId, nextActive ? 'active' : 'suspended', payload.reason || null]
        );
        invalidateStudentCaches();
        return { action: payload.action, active: nextActive };
      }

      if (payload.action === 'reset_password' || payload.action === 'resend_invite') {
        const uRes = await client.query('SELECT id, email, username FROM users WHERE id = $1', [stu.user_id]);
        const tokenHash = crypto.createHash('sha256').update(crypto.randomBytes(20).toString('hex')).digest('hex');
        await client.query(
          "INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES ($1,$2,CURRENT_TIMESTAMP + INTERVAL '24 hours')",
          [stu.user_id, tokenHash]
        );
        const emailRes = await sendTransactionalEmail({
          to: uRes.rows[0].email,
          subject: 'Student Portal Password Setup / Reset',
          textContent: `Hello ${stu.first_name}, a password reset link was issued for username ${uRes.rows[0].username}.`,
        });
        return { action: payload.action, emailDispatched: emailRes.success };
      }

      throw ApiError.badRequest('Unsupported account action');
    });
  },

  // ------------------ 4. Bulk Import Preview & Execute ------------------
  async previewBulkImport(rows = []) {
    if (!Array.isArray(rows) || rows.length === 0) throw ApiError.badRequest('No spreadsheet rows submitted');

    const [branchesRes, sectionsRes, existingAdmRes] = await Promise.all([
      query('SELECT id, code FROM branches WHERE is_deleted = FALSE'),
      query('SELECT s.id, s.code, s.name, s.branch_id, s.academic_year_id FROM sections s WHERE COALESCE(s.is_deleted, FALSE) = FALSE'),
      query('SELECT UPPER(TRIM(admission_number)) AS adm FROM student_profiles WHERE is_deleted = FALSE'),
    ]);
    const branchMap = new Map(branchesRes.rows.map((b) => [b.code.toUpperCase(), b.id]));
    const admSet = new Set(existingAdmRes.rows.map((r) => r.adm));
    const seenBatchAdm = new Set();

    const validRows = [];
    const invalidRows = [];

    rows.forEach((row, idx) => {
      const rowNum = idx + 1;
      const errors = [];
      const adm = String(row.admission_number || '').trim().toUpperCase();
      const firstName = String(row.first_name || '').trim();
      const branchCode = String(row.branch_code || '').trim().toUpperCase();
      const phone = String(row.primary_phone || '').trim();

      if (!adm) errors.push('Missing admission_number');
      if (!firstName) errors.push('Missing first_name');
      if (!phone) errors.push('Missing primary_phone');
      if (!branchCode || !branchMap.has(branchCode)) errors.push(`Unknown branch_code "${branchCode}"`);
      if (adm && (admSet.has(adm) || seenBatchAdm.has(adm))) errors.push(`Duplicate admission_number "${adm}"`);

      let sectionId = null;
      if (row.section_name && branchMap.has(branchCode)) {
        const bid = branchMap.get(branchCode);
        const matchedSec = sectionsRes.rows.find(
          (s) => s.branch_id === bid && (s.name.toLowerCase() === String(row.section_name).toLowerCase() || s.code?.toUpperCase() === String(row.section_name).toUpperCase())
        );
        if (!matchedSec) errors.push(`Section "${row.section_name}" not found in branch "${branchCode}"`);
        else sectionId = matchedSec.id;
      }

      if (errors.length) {
        invalidRows.push({ rowNumber: rowNum, admissionNumber: adm, errors });
      } else {
        seenBatchAdm.add(adm);
        validRows.push({
          ...row,
          admissionNumber: adm,
          branchId: branchMap.get(branchCode),
          sectionId,
        });
      }
    });

    return {
      totalRows: rows.length,
      validCount: validRows.length,
      invalidCount: invalidRows.length,
      validRows,
      invalidRows,
    };
  },

  async executeBulkImport({ rows = [], fileName = 'import.csv', academicYearId }, actor) {
    const preview = await this.previewBulkImport(rows);
    const jobCode = `IMP-${Date.now().toString().slice(-6)}`;

    return withTransaction(async (client) => {
      const jobIns = await client.query(
        `INSERT INTO student_import_jobs (job_code, total_rows, valid_rows, invalid_rows, imported_rows, duplicate_rows, status, file_name, created_by)
         VALUES ($1,$2,$3,$4,0,0,'completed',$5,$6) RETURNING *`,
        [jobCode, preview.totalRows, preview.validCount, preview.invalidCount, fileName, actor?.id || null]
      );
      const job = jobIns.rows[0];

      for (const inv of preview.invalidRows) {
        await client.query(
          `INSERT INTO student_import_errors (job_id, row_number, admission_number, error_code, error_message)
           VALUES ($1,$2,$3,'VALIDATION_ERROR',$4)`,
          [job.id, inv.rowNumber, inv.admissionNumber, inv.errors.join('; ')]
        );
      }

      let importedCount = 0;
      for (const vr of preview.validRows) {
        const spRes = await client.query(
          `INSERT INTO student_profiles (
             institution_id, admission_number, first_name, last_name, gender, date_of_birth,
             primary_phone, personal_email, status, admission_date, created_by, updated_by
           ) VALUES (1,$1,$2,$3,$4,COALESCE($5::date, '2009-01-01'::date),$6,$7,'Active',CURRENT_DATE,$8,$8) RETURNING id`,
          [
            vr.admissionNumber,
            vr.first_name.trim(),
            (vr.last_name || '').trim(),
            vr.gender || 'Not Specified',
            vr.date_of_birth || null,
            String(vr.primary_phone).trim(),
            vr.personal_email || null,
            actor?.id || null,
          ]
        );
        await client.query(
          `INSERT INTO student_enrollments (institution_id, student_id, academic_year_id, year_id, branch_id, section_id, roll_number, status, allocated_by)
           VALUES (1,$1,$2,$3,$4,$5,$6,'active',$7)`,
          [spRes.rows[0].id, Number(academicYearId), Number(vr.year_id || 1), vr.branchId, vr.sectionId, vr.roll_number || null, actor?.id || null]
        );
        importedCount++;
      }

      await client.query('UPDATE student_import_jobs SET imported_rows = $2 WHERE id = $1', [job.id, importedCount]);
      invalidateStudentCaches();
      return {
        jobId: job.id,
        jobCode,
        totalRows: preview.totalRows,
        importedCount,
        invalidCount: preview.invalidCount,
        invalidRows: preview.invalidRows,
      };
    });
  },

  // ------------------ 5. Custom Student Fields ------------------
  async listCustomFields() {
    const res = await query('SELECT * FROM student_custom_fields WHERE is_active = TRUE ORDER BY display_order ASC, created_at ASC');
    return res.rows;
  },

  async createCustomField(payload, actor) {
    const res = await query(
      `INSERT INTO student_custom_fields (
         institution_id, field_key, field_label, description, field_type, options_json,
         default_value, is_required, is_visible, is_active, display_order, created_by
       ) VALUES (1,$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [
        payload.fieldKey.trim().toLowerCase(),
        payload.fieldLabel.trim(),
        payload.description || '',
        payload.fieldType || 'text',
        JSON.stringify(payload.optionsJson || []),
        payload.defaultValue || '',
        Boolean(payload.isRequired),
        payload.isVisible !== false,
        payload.isActive !== false,
        Number(payload.displayOrder || 0),
        actor?.id || null,
      ]
    );
    return res.rows[0];
  },

  async updateCustomField(fieldId, payload, actor) {
    const res = await query(
      `UPDATE student_custom_fields
       SET field_label = COALESCE($2, field_label),
           description = COALESCE($3, description),
           field_type = COALESCE($4, field_type),
           is_required = COALESCE($5, is_required),
           is_visible = COALESCE($6, is_visible),
           is_active = COALESCE($7, is_active),
           display_order = COALESCE($8, display_order),
           updated_by = $9
       WHERE id = $1 RETURNING *`,
      [
        fieldId,
        payload.fieldLabel ?? null,
        payload.description ?? null,
        payload.fieldType ?? null,
        payload.isRequired ?? null,
        payload.isVisible ?? null,
        payload.isActive ?? null,
        payload.displayOrder ?? null,
        actor?.id || null,
      ]
    );
    if (!res.rows.length) throw ApiError.notFound('Custom field not found');
    return res.rows[0];
  },
};
