import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { AuditRepository } from '../../repositories/index.js';
import { StorageService } from '../storage.service.js';
import { sendTransactionalEmail } from '../email.service.js';
import {
  assertActorCanAccessFaculty,
  invalidateFacultyCaches,
  validateFacultyDocMeta,
} from './facultyMaster.service.js';

export const FacultyOperationsService = {
  // ------------------ 1. Employee Attendance (Separate from student_attendance) ------------------
  async listAttendance({ facultyId = null, startDate = null, endDate = null, status = null } = {}) {
    const res = await query(
      `SELECT fa.*, TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS faculty_name, fp.employee_code, d.name AS department_name
       FROM faculty_attendance fa
       JOIN faculty_profiles fp ON fp.id = fa.faculty_id
       LEFT JOIN departments d ON d.id = fp.department_id
       WHERE ($1::uuid IS NULL OR fa.faculty_id = $1)
         AND ($2::date IS NULL OR fa.attendance_date >= $2::date)
         AND ($3::date IS NULL OR fa.attendance_date <= $3::date)
         AND ($4::text IS NULL OR LOWER(fa.status) = LOWER($4))
       ORDER BY fa.attendance_date DESC, fp.first_name ASC
       LIMIT 300`,
      [facultyId || null, startDate || null, endDate || null, status || null]
    );
    return res.rows;
  },

  async markAttendance(payload, actor) {
    const res = await query(
      `INSERT INTO faculty_attendance (
         institution_id, faculty_id, academic_year_id, attendance_date, status,
         check_in_time, check_out_time, is_late, remarks, marked_by, updated_by
       ) VALUES (1,$1,$2,$3::date,$4,$5,$6,$7,$8,$9,$9)
       ON CONFLICT (faculty_id, attendance_date) DO UPDATE SET
         status = EXCLUDED.status,
         check_in_time = COALESCE(EXCLUDED.check_in_time, faculty_attendance.check_in_time),
         check_out_time = COALESCE(EXCLUDED.check_out_time, faculty_attendance.check_out_time),
         is_late = EXCLUDED.is_late,
         remarks = COALESCE(EXCLUDED.remarks, faculty_attendance.remarks),
         updated_by = EXCLUDED.updated_by,
         updated_at = CURRENT_TIMESTAMP
       RETURNING *`,
      [
        payload.facultyId,
        payload.academicYearId || null,
        payload.attendanceDate,
        payload.status,
        payload.checkInTime || null,
        payload.checkOutTime || null,
        Boolean(payload.isLate || payload.status === 'Late'),
        payload.remarks || null,
        actor?.id || null,
      ]
    );
    invalidateFacultyCaches();
    return res.rows[0];
  },

  // ------------------ 2. Leave Management + Attendance Sync & Overlap Guard ------------------
  async listLeaves({ facultyId = null, status = null } = {}, actor = null) {
    const role = String(actor?.role || '').toLowerCase();
    let scopedFacultyId = facultyId;
    if (role === 'faculty') {
      const own = (await query('SELECT id FROM faculty_profiles WHERE user_id = $1 LIMIT 1', [actor?.id])).rows[0];
      if (!own) return [];
      scopedFacultyId = own.id;
    }

    const res = await query(
      `SELECT flr.*, TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS faculty_name, fp.employee_code, d.name AS department_name,
              flt.name AS leave_type_name
       FROM faculty_leave_requests flr
       JOIN faculty_profiles fp ON fp.id = flr.faculty_id
       LEFT JOIN departments d ON d.id = fp.department_id
       LEFT JOIN faculty_leave_types flt ON flt.id = flr.leave_type_id
       WHERE ($1::uuid IS NULL OR flr.faculty_id = $1)
         AND ($2::text IS NULL OR UPPER(flr.status) = UPPER($2))
       ORDER BY flr.created_at DESC LIMIT 200`,
      [scopedFacultyId || null, status || null]
    );
    return res.rows;
  },

  async submitLeaveRequest(payload, actor) {
    let targetFacultyId = payload.facultyId;
    if (!targetFacultyId && String(actor?.role).toLowerCase() === 'faculty') {
      targetFacultyId = (await query('SELECT id FROM faculty_profiles WHERE user_id = $1 LIMIT 1', [actor.id])).rows[0]?.id;
    }
    if (!targetFacultyId) throw ApiError.badRequest('Target faculty profile could not be resolved');
    await assertActorCanAccessFaculty(actor, targetFacultyId, { section: 'general' });

    if (new Date(payload.endDate) < new Date(payload.startDate)) {
      throw ApiError.badRequest('Leave end date cannot precede start date', 'INVALID_LEAVE_DATES');
    }

    const res = await withTransaction(async (client) => {
      const overlap = await client.query(
        `SELECT id, start_date, end_date, status FROM faculty_leave_requests
         WHERE faculty_id = $1 AND status IN ('PENDING','APPROVED')
           AND daterange(start_date, end_date, '[]') && daterange($2::date, $3::date, '[]')
         LIMIT 1`,
        [targetFacultyId, payload.startDate, payload.endDate]
      );
      if (overlap.rows.length) {
        throw ApiError.conflict(
          `An existing ${overlap.rows[0].status} leave already covers part of ${payload.startDate} to ${payload.endDate}`,
          'OVERLAPPING_LEAVE_REQUEST'
        );
      }

      const lt = (await client.query('SELECT id FROM faculty_leave_types WHERE UPPER(code) = UPPER($1) LIMIT 1', [payload.leaveTypeCode])).rows[0];
      const conflictPeriods = (
        await client.query('SELECT COUNT(*)::int AS cnt FROM timetable_entries WHERE faculty_id = $1', [targetFacultyId])
      ).rows[0].cnt;

      const ins = (
        await client.query(
          `INSERT INTO faculty_leave_requests (
             faculty_id, leave_type_id, leave_type_code, start_date, end_date, total_days,
             reason, supporting_doc_url, status, timetable_conflict_count
           ) VALUES ($1,$2,$3,$4::date,$5::date,$6,$7,$8,'PENDING',$9) RETURNING *`,
          [
            targetFacultyId,
            lt?.id || null,
            payload.leaveTypeCode.toUpperCase(),
            payload.startDate,
            payload.endDate,
            payload.totalDays,
            payload.reason,
            payload.supportingDocUrl || null,
            conflictPeriods,
          ]
        )
      ).rows[0];

      await client.query(
        `INSERT INTO faculty_activity_logs (faculty_id, actor_id, actor_role, action, new_value, reason)
         VALUES ($1,$2,$3,'LEAVE_REQUESTED',$4,$5)`,
        [targetFacultyId, actor?.id || null, actor?.role || 'faculty', JSON.stringify({ startDate: payload.startDate, endDate: payload.endDate, type: payload.leaveTypeCode }), payload.reason]
      );

      invalidateFacultyCaches();
      return ins;
    });

    return res;
  },

  async reviewLeaveRequest(leaveId, { decision, remarks = '' }, actor) {
    const out = await withTransaction(async (client) => {
      const lr = (await client.query('SELECT * FROM faculty_leave_requests WHERE id = $1 FOR UPDATE', [leaveId])).rows[0];
      if (!lr) throw ApiError.notFound('Leave request not found');
      if (lr.status !== 'PENDING') throw ApiError.badRequest(`Leave request is already ${lr.status}`);

      if (decision === 'APPROVED') {
        const dupApr = await client.query(
          `SELECT id FROM faculty_leave_requests
           WHERE faculty_id = $1 AND id <> $2 AND status = 'APPROVED'
             AND daterange(start_date, end_date, '[]') && daterange($3::date, $4::date, '[]')`,
          [lr.faculty_id, leaveId, lr.start_date, lr.end_date]
        );
        if (dupApr.rows.length) {
          throw ApiError.conflict('Cannot approve overlapping leave dates', 'OVERLAPPING_APPROVED_LEAVE');
        }
      }

      const upd = (
        await client.query(
          `UPDATE faculty_leave_requests
           SET status = $2, reviewed_by = $3, reviewed_at = CURRENT_TIMESTAMP, review_remarks = $4, updated_at = CURRENT_TIMESTAMP
           WHERE id = $1 RETURNING *`,
          [leaveId, decision, actor?.id || null, remarks || null]
        )
      ).rows[0];

      // Audited integration: Approved leave automatically reflects in separate faculty_attendance table (timezone-safe PG generate_series)
      if (decision === 'APPROVED') {
        await client.query(
          `INSERT INTO faculty_attendance (institution_id, faculty_id, attendance_date, status, remarks, marked_by, updated_by)
           SELECT 1, $1, gs::date, 'On Leave', $4, $5, $5
           FROM generate_series($2::date, $3::date, '1 day'::interval) AS gs
           ON CONFLICT (faculty_id, attendance_date) DO UPDATE SET
             status = 'On Leave',
             remarks = EXCLUDED.remarks,
             updated_by = EXCLUDED.updated_by,
             updated_at = CURRENT_TIMESTAMP`,
          [lr.faculty_id, lr.start_date, lr.end_date, `Approved ${lr.leave_type_code} leave`, actor?.id || null]
        );
      }

      const fp = (await client.query('SELECT * FROM faculty_profiles WHERE id = $1', [lr.faculty_id])).rows[0];

      await client.query(
        `INSERT INTO faculty_activity_logs (faculty_id, actor_id, actor_role, action, previous_value, new_value, reason)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [lr.faculty_id, actor?.id || null, actor?.role || 'principal', `LEAVE_${decision}`, JSON.stringify({ status: 'PENDING' }), JSON.stringify({ status: decision }), remarks || decision]
      );

      invalidateFacultyCaches();
      return { leave: upd, fp };
    });

    if (out.fp?.official_email) {
      await sendTransactionalEmail({
        to: out.fp.official_email,
        subject: `Leave Request ${decision}`,
        textContent: `Your ${out.leave.leave_type_code} leave (${String(out.leave.start_date).slice(0, 10)} to ${String(out.leave.end_date).slice(0, 10)}) has been ${decision}. ${remarks || ''}`,
      });
    }

    return out.leave;
  },

  // ------------------ 3. Documents ------------------
  async listDocuments({ facultyId = null, documentType = null, verificationStatus = null } = {}, actor) {
    if (facultyId) await assertActorCanAccessFaculty(actor, facultyId, { section: 'general' });
    const res = await query(
      `SELECT fd.*, TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS faculty_name, fp.employee_code
       FROM faculty_documents fd
       JOIN faculty_profiles fp ON fp.id = fd.faculty_id
       WHERE ($1::uuid IS NULL OR fd.faculty_id = $1)
         AND ($2::text IS NULL OR LOWER(fd.document_type) = LOWER($2))
         AND ($3::text IS NULL OR UPPER(fd.verification_status) = UPPER($3))
       ORDER BY fd.created_at DESC LIMIT 200`,
      [facultyId || null, documentType || null, verificationStatus || null]
    );
    return res.rows;
  },

  async uploadDocument(facultyId, payload, actor) {
    await assertActorCanAccessFaculty(actor, facultyId, { section: 'general' });
    validateFacultyDocMeta(payload);
    const stored = await StorageService.uploadFile(
      {
        original_filename: payload.originalFilename,
        mime_type: payload.mimeType,
        data_base64: payload.dataBase64 || null,
        external_url: payload.externalUrl || null,
        domain: 'faculty',
        entity_type: 'faculty_document',
        entity_id: facultyId,
        is_private: true,
      },
      actor
    );

    const ins = await query(
      `INSERT INTO faculty_documents (
         faculty_id, document_type, document_title, original_filename, storage_bucket, storage_path,
         mime_type, file_size_bytes, verification_status, uploaded_by
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'PENDING',$9) RETURNING *`,
      [facultyId, payload.documentType, payload.documentTitle, payload.originalFilename, stored.bucket || 'erp-private', stored.object_path || `faculty/${facultyId}/${payload.originalFilename}`, payload.mimeType, payload.fileSizeBytes, actor?.id || null]
    );
    invalidateFacultyCaches();
    return ins.rows[0];
  },

  async verifyDocument(docId, { verificationStatus, remarks = '' }, actor) {
    const res = await query(
      `UPDATE faculty_documents
       SET verification_status = $2::varchar,
           verification_remarks = NULLIF($3::text,''),
           verified_by = $4,
           verified_at = CURRENT_TIMESTAMP
       WHERE id = $1 RETURNING *`,
      [docId, verificationStatus, remarks || '', actor?.id || null]
    );
    if (!res.rows.length) throw ApiError.notFound('Document not found');
    invalidateFacultyCaches();
    return res.rows[0];
  },

  async getSignedDocumentDownload(docId, actor) {
    const doc = (await query('SELECT * FROM faculty_documents WHERE id = $1', [docId])).rows[0];
    if (!doc) throw ApiError.notFound('Document not found');
    await assertActorCanAccessFaculty(actor, doc.faculty_id, { section: 'general' });

    return {
      documentId: doc.id,
      originalFilename: doc.original_filename,
      mimeType: doc.mime_type,
      storageBucket: doc.storage_bucket,
      storagePath: doc.storage_path,
      signedToken: crypto.randomBytes(20).toString('hex'),
      expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
    };
  },

  // ------------------ 4. Accounts ------------------
  async manageAccount(facultyId, { action, existingUserId = null, email = null }, actor) {
    const out = await withTransaction(async (client) => {
      const fp = (await client.query('SELECT * FROM faculty_profiles WHERE id = $1 AND is_deleted = FALSE FOR UPDATE', [facultyId])).rows[0];
      if (!fp) throw ApiError.notFound('Faculty member not found');

      if (action === 'CREATE') {
        if (fp.user_id) throw ApiError.conflict('Faculty already has a linked login account');
        const loginEmail = (email || fp.official_email || `${fp.employee_code.toLowerCase()}@faculty.college.edu`).trim().toLowerCase();
        const dup = await client.query('SELECT id FROM users WHERE LOWER(email) = $1', [loginEmail]);
        if (dup.rows.length) throw ApiError.conflict(`Email "${loginEmail}" is already in use`);
        const facRole = (await client.query("SELECT id FROM roles WHERE LOWER(name) = 'faculty' LIMIT 1")).rows[0];
        const passHash = await bcrypt.hash(crypto.randomBytes(20).toString('hex'), 10);
        const uIns = await client.query(
          `INSERT INTO users (email, phone, password_hash, role_id, username, faculty_id, is_active, force_password_reset)
           VALUES ($1,$2,$3,$4,$5,$6,TRUE,TRUE) RETURNING id, email, username, is_active`,
          [loginEmail, fp.contact_phone, passHash, facRole.id, fp.employee_code.toLowerCase(), fp.employee_code]
        );
        await client.query('UPDATE faculty_profiles SET user_id = $2, official_email = $3 WHERE id = $1', [facultyId, uIns.rows[0].id, loginEmail]);
        invalidateFacultyCaches();
        return { action, user: uIns.rows[0] };
      }

      if (action === 'LINK' && existingUserId) {
        await client.query('UPDATE faculty_profiles SET user_id = $2 WHERE id = $1', [facultyId, existingUserId]);
        invalidateFacultyCaches();
        return { action, userId: existingUserId };
      }

      if (!fp.user_id) throw ApiError.badRequest('Faculty has no linked user account yet');
      if (action === 'ACTIVATE' || action === 'DEACTIVATE') {
        const nextActive = action === 'ACTIVATE';
        const u = (await client.query('UPDATE users SET is_active = $2 WHERE id = $1 RETURNING id, is_active', [fp.user_id, nextActive])).rows[0];
        invalidateFacultyCaches();
        return { action, user: u };
      }

      const token = crypto.randomBytes(20).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
      await client.query('INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES ($1,$2,CURRENT_TIMESTAMP + INTERVAL \'3 days\')', [fp.user_id, tokenHash]);
      return { action, tokenCreated: true, email: fp.official_email };
    });

    if (out.email && ['SEND_INVITE', 'RESET_PASSWORD'].includes(action)) {
      await sendTransactionalEmail({
        to: out.email,
        subject: 'Faculty Portal Password Setup',
        textContent: 'A secure password setup link has been generated by administration.',
      });
    }
    return out;
  },

  // ------------------ 5. Performance & Salary Integration (via college_expenses) ------------------
  async listPerformance({ facultyId = null } = {}, actor) {
    if (String(actor?.role).toLowerCase() === 'accountant') {
      throw ApiError.forbidden('Accountant role cannot access confidential performance reviews', 'CONFIDENTIAL_PERFORMANCE_RESTRICTED');
    }
    if (facultyId) await assertActorCanAccessFaculty(actor, facultyId, { section: 'performance' });

    const res = await query(
      `SELECT fpr.*, TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS faculty_name, fp.employee_code
       FROM faculty_performance_reviews fpr
       JOIN faculty_profiles fp ON fp.id = fpr.faculty_id
       WHERE ($1::uuid IS NULL OR fpr.faculty_id = $1)
       ORDER BY fpr.review_date DESC LIMIT 100`,
      [facultyId || null]
    );
    return res.rows;
  },

  async createPerformanceReview(payload, actor) {
    const res = await query(
      `INSERT INTO faculty_performance_reviews (
         faculty_id, academic_year_id, review_period, review_date, reviewer_id,
         indicators, remarks, recommendations, review_status, is_confidential
       ) VALUES ($1,$2,$3,COALESCE($4::date, CURRENT_DATE),$5,$6,$7,$8,$9,$10) RETURNING *`,
      [
        payload.facultyId,
        payload.academicYearId || null,
        payload.reviewPeriod,
        payload.reviewDate || null,
        actor?.id || null,
        JSON.stringify(payload.indicators || {}),
        payload.remarks,
        payload.recommendations || null,
        payload.reviewStatus || 'COMPLETED',
        payload.isConfidential !== false,
      ]
    );
    return res.rows[0];
  },

  async getSalaryOverview({ facultyId = null } = {}, actor) {
    if (facultyId) await assertActorCanAccessFaculty(actor, facultyId, { section: 'salary' });
    const [profiles, payouts] = await Promise.all([
      query(
        `SELECT fp.id AS faculty_id, fp.employee_code, TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS faculty_name,
                fp.designation, d.name AS department_name,
                COALESCE(fsp.pay_grade, 'Standard') AS pay_grade,
                COALESCE(fsp.basic_pay, 0)::numeric(12,2) AS basic_pay,
                COALESCE(fsp.allowances, 0)::numeric(12,2) AS allowances,
                COALESCE(fsp.deductions, 0)::numeric(12,2) AS deductions,
                GREATEST(0, COALESCE(fsp.basic_pay,0) + COALESCE(fsp.allowances,0) - COALESCE(fsp.deductions,0))::numeric(12,2) AS net_monthly_salary,
                fsp.bank_account_masked
         FROM faculty_profiles fp
         LEFT JOIN faculty_salary_profiles fsp ON fsp.faculty_id = fp.id
         LEFT JOIN departments d ON d.id = fp.department_id
         WHERE fp.is_deleted = FALSE AND ($1::uuid IS NULL OR fp.id = $1)
         ORDER BY fp.first_name ASC`,
        [facultyId || null]
      ),
      query(
        `SELECT ce.*, TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS faculty_name, fp.employee_code
         FROM college_expenses ce
         JOIN faculty_profiles fp ON fp.id = ce.faculty_id
         WHERE ($1::uuid IS NULL OR ce.faculty_id = $1)
         ORDER BY ce.expense_date DESC LIMIT 100`,
        [facultyId || null]
      ),
    ]);
    return { structures: profiles.rows, payouts: payouts.rows };
  },

  async upsertSalaryProfile(facultyId, payload, actor) {
    const res = await query(
      `INSERT INTO faculty_salary_profiles (faculty_id, pay_grade, basic_pay, allowances, deductions, bank_account_masked, pan_masked, updated_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       ON CONFLICT (faculty_id) DO UPDATE SET
         pay_grade = EXCLUDED.pay_grade,
         basic_pay = EXCLUDED.basic_pay,
         allowances = EXCLUDED.allowances,
         deductions = EXCLUDED.deductions,
         bank_account_masked = COALESCE(EXCLUDED.bank_account_masked, faculty_salary_profiles.bank_account_masked),
         pan_masked = COALESCE(EXCLUDED.pan_masked, faculty_salary_profiles.pan_masked),
         updated_by = EXCLUDED.updated_by,
         updated_at = CURRENT_TIMESTAMP
       RETURNING *`,
      [facultyId, payload.payGrade || 'Lecturer Grade I', payload.basicPay, payload.allowances || 0, payload.deductions || 0, payload.bankAccountMasked || null, payload.panMasked || null, actor?.id || null]
    );
    return res.rows[0];
  },

  async recordSalaryPayout(payload, actor) {
    const fp = (await query('SELECT id, first_name, last_name, employee_code FROM faculty_profiles WHERE id = $1 AND is_deleted = FALSE', [payload.facultyId])).rows[0];
    if (!fp) throw ApiError.notFound('Faculty member not found');

    const title = `Faculty Salary (${payload.payMonth}) — ${fp.first_name} ${fp.last_name} (${fp.employee_code})`;
    const ins = await query(
      `INSERT INTO college_expenses (
         expense_title, category, amount, payment_mode, voucher_number, spent_by, approved_by, expense_date, faculty_id, pay_month, salary_status
       ) VALUES ($1,'Faculty Salary',$2,$3,$4,$5,$5,COALESCE($6::date, CURRENT_DATE),$7,$8,'PAID') RETURNING *`,
      [
        title,
        payload.amount,
        payload.paymentMode || 'bank_transfer',
        payload.voucherNumber || `SAL-${Date.now().toString().slice(-6)}`,
        actor?.id || null,
        payload.expenseDate || null,
        fp.id,
        payload.payMonth,
      ]
    );
    await AuditRepository.record({
      userId: actor?.id,
      actorName: actor?.name || actor?.email,
      actorRole: actor?.role,
      action: 'FACULTY_SALARY_DISBURSED',
      module: 'finance',
      entityType: 'COLLEGE_EXPENSE',
      entityId: ins.rows[0].id,
      newValues: { facultyId: fp.id, amount: payload.amount, payMonth: payload.payMonth },
      reason: 'Recorded faculty salary disbursement in canonical accounting expenses ledger',
    });
    return ins.rows[0];
  },

  // ------------------ 6. Custom Fields, Activity, Settings & 15 Reports ------------------
  async listCustomFields() {
    return (await query('SELECT * FROM faculty_custom_fields ORDER BY display_order ASC, created_at ASC')).rows;
  },

  async createCustomField(payload, actor) {
    const res = await query(
      `INSERT INTO faculty_custom_fields (
         institution_id, field_key, field_label, description, field_type, options_json,
         is_required, is_visible, is_active, display_order, created_by
       ) VALUES (1,$1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [
        payload.fieldKey.toLowerCase().replace(/[^a-z0-9_]/g, '_'),
        payload.fieldLabel,
        payload.description || null,
        payload.fieldType,
        JSON.stringify(payload.options || []),
        Boolean(payload.isRequired),
        payload.isVisible !== false,
        payload.isActive !== false,
        Number(payload.displayOrder || 0),
        actor?.id || null,
      ]
    );
    return res.rows[0];
  },

  async updateSettings(payload, actor) {
    const res = await query(
      `UPDATE faculty_settings
       SET employment_types = COALESCE($1, employment_types),
           default_max_weekly_periods = COALESCE($2, default_max_weekly_periods),
           default_max_daily_periods = COALESCE($3, default_max_daily_periods),
           allow_faculty_self_profile_edit = COALESCE($4, allow_faculty_self_profile_edit),
           updated_by = $5,
           updated_at = CURRENT_TIMESTAMP
       WHERE institution_id = 1 RETURNING *`,
      [
        payload.employmentTypes ? JSON.stringify(payload.employmentTypes) : null,
        payload.defaultMaxWeeklyPeriods ?? null,
        payload.defaultMaxDailyPeriods ?? null,
        payload.allowFacultySelfProfileEdit ?? null,
        actor?.id || null,
      ]
    );
    return res.rows[0];
  },

  async listActivityLogs({ facultyId = null, limit = 100 } = {}) {
    return (
      await query(
        `SELECT fal.*, TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS faculty_name, fp.employee_code
         FROM faculty_activity_logs fal
         LEFT JOIN faculty_profiles fp ON fp.id = fal.faculty_id
         WHERE ($1::uuid IS NULL OR fal.faculty_id = $1)
         ORDER BY fal.created_at DESC LIMIT $2`,
        [facultyId || null, Math.min(250, Number(limit) || 100)]
      )
    ).rows;
  },

  async generateReport(reportType = 'directory', { departmentId = null, branchId = null } = {}) {
    switch (reportType) {
      case 'without_login':
        return (await query('SELECT employee_code, first_name, last_name, designation, contact_phone, official_email FROM faculty_profiles WHERE is_deleted = FALSE AND user_id IS NULL ORDER BY employee_code')).rows;
      case 'qualifications':
        return (
          await query(
            `SELECT fp.employee_code, TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS faculty_name,
                    fq.degree, fq.specialization, fq.institution, fq.university, fq.completion_year, fq.percentage_or_cgpa
             FROM faculty_qualifications fq JOIN faculty_profiles fp ON fp.id = fq.faculty_id WHERE fp.is_deleted = FALSE ORDER BY fp.first_name`
          )
        ).rows;
      case 'documents':
        return (
          await query(
            `SELECT fp.employee_code, TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS faculty_name,
                    fd.document_type, fd.original_filename, fd.verification_status, fd.created_at
             FROM faculty_documents fd JOIN faculty_profiles fp ON fp.id = fd.faculty_id ORDER BY fd.created_at DESC`
          )
        ).rows;
      case 'attendance':
        return this.listAttendance({});
      case 'leaves':
        return this.listLeaves({});
      default:
        return (
          await query(
            `SELECT fp.employee_code, TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS full_name,
                    fp.designation, d.name AS department, fp.employment_type, fp.employment_status,
                    fp.date_of_joining, fp.contact_phone, COALESCE(fp.official_email, u.email) AS email
             FROM faculty_profiles fp
             LEFT JOIN departments d ON d.id = fp.department_id
             LEFT JOIN users u ON u.id = fp.user_id
             WHERE fp.is_deleted = FALSE
               AND ($1::int IS NULL OR fp.department_id = $1)
             ORDER BY fp.first_name ASC`,
            [departmentId ? Number(departmentId) : null]
          )
        ).rows;
    }
  },
};
