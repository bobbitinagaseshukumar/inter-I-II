import crypto from 'crypto';
import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { sendTransactionalEmail } from '../email.service.js';
import { LeaveMasterService, calculateWorkingLeaveDays, invalidateLeaveCaches } from './leaveMaster.service.js';

const genReqNo = (prefix) => `${prefix}-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

const timeToMins = (hhmm) => {
  const [h, m] = String(hhmm || '').split(':').map(Number);
  return Number.isNaN(h) ? -1 : h * 60 + (m || 0);
};

export const LeaveWorkflowOpsService = {
  // =========================================================================
  // 1. SHORT-DURATION PERMISSIONS (Students, Faculty, Staff)
  // =========================================================================
  async listPermissions({ personType = null, status = null } = {}, actor) {
    const role = String(actor?.role || '').toLowerCase();
    const hideMedical = role === 'accountant' || role === 'faculty';
    let stuId = null;
    let facId = null;
    let staffUid = null;

    if (role === 'student') {
      stuId = await LeaveMasterService.resolveAuthorizedStudentId(actor, null);
    } else if (role === 'parent') {
      const wards = await query('SELECT psl.student_id FROM parent_student_links psl JOIN parent_profiles pp ON pp.id = psl.parent_id WHERE pp.user_id = $1 LIMIT 1', [actor.id]);
      stuId = wards.rows[0]?.student_id || '00000000-0000-0000-0000-000000000000';
    } else if (role === 'faculty') {
      const f = (await query('SELECT id FROM faculty_profiles WHERE user_id = $1 AND is_deleted = FALSE LIMIT 1', [actor.id])).rows[0];
      facId = f?.id || '00000000-0000-0000-0000-000000000000';
    } else if (['admin_staff', 'librarian', 'admission_staff'].includes(role)) {
      staffUid = actor.id;
    }

    const rows = (
      await query(
        `SELECT pr.*,
                COALESCE(TRIM(CONCAT(sp.first_name,' ',sp.last_name)), TRIM(CONCAT(fp.first_name,' ',fp.last_name)), u.email, 'Staff') AS person_name,
                COALESCE(sp.admission_number, fp.employee_code, 'STAFF') AS person_code,
                b.code AS branch_code, s.code AS section_code
         FROM permission_requests pr
         LEFT JOIN student_profiles sp ON sp.id = pr.student_id
         LEFT JOIN faculty_profiles fp ON fp.id = pr.faculty_id
         LEFT JOIN users u ON u.id = pr.staff_user_id
         LEFT JOIN branches b ON b.id = pr.branch_id
         LEFT JOIN sections s ON s.id = pr.section_id
         WHERE ($1::text IS NULL OR pr.person_type = $1::text)
           AND ($2::text IS NULL OR UPPER(pr.status) = UPPER($2::text))
           AND ($3::uuid IS NULL OR pr.student_id = $3::uuid)
           AND ($4::uuid IS NULL OR pr.faculty_id = $4::uuid)
           AND ($5::uuid IS NULL OR pr.staff_user_id = $5::uuid)
         ORDER BY pr.permission_date DESC, pr.created_at DESC LIMIT 200`,
        [personType || null, status || null, stuId, facId, staffUid]
      )
    ).rows;

    return rows.map((r) =>
      hideMedical && r.is_confidential_medical && r.submitted_by !== actor.id
        ? { ...r, document_url: r.document_url ? '[Confidential Medical Document Restricted]' : null }
        : r
    );
  },

  async submitPermission(payload, actor) {
    const role = String(actor?.role || '').toLowerCase();
    const pType = payload.personType || (role === 'student' || role === 'parent' ? 'student' : role === 'faculty' ? 'faculty' : 'staff');
    const startM = timeToMins(payload.fromTime);
    const endM = timeToMins(payload.toTime);
    if (startM < 0 || endM <= startM) {
      throw ApiError.badRequest('Permission To-Time must be strictly later than From-Time.', 'INVALID_PERMISSION_TIME');
    }

    let stuId = null;
    let facId = null;
    let staffUid = null;
    let branchId = null;
    let sectionId = null;
    let ayId = null;

    if (pType === 'student') {
      stuId = await LeaveMasterService.resolveAuthorizedStudentId(actor, payload.studentId || null);
      const enr = (await query("SELECT branch_id, section_id, academic_year_id FROM student_enrollments WHERE student_id = $1 AND status = 'enrolled' ORDER BY id DESC LIMIT 1", [stuId])).rows[0];
      branchId = enr?.branch_id || null;
      sectionId = enr?.section_id || null;
      ayId = enr?.academic_year_id || null;
    } else if (pType === 'faculty') {
      const f = (await query('SELECT id FROM faculty_profiles WHERE user_id = $1 AND is_deleted = FALSE LIMIT 1', [actor.id])).rows[0];
      if (!f) throw ApiError.badRequest('Authenticated faculty profile missing');
      facId = f.id;
    } else {
      staffUid = actor.id;
    }

    const overlap = (
      await query(
        `SELECT id, request_number FROM permission_requests
         WHERE permission_date = $1::date AND status IN ('PENDING','APPROVED')
           AND (($2::uuid IS NOT NULL AND student_id = $2::uuid) OR ($3::uuid IS NOT NULL AND faculty_id = $3::uuid) OR ($4::uuid IS NOT NULL AND staff_user_id = $4::uuid))
           AND (from_time, to_time) OVERLAPS ($5::time, $6::time) LIMIT 1`,
        [payload.permissionDate, stuId, facId, staffUid, payload.fromTime, payload.toTime]
      )
    ).rows[0];
    if (overlap) {
      throw ApiError.conflict(`Overlapping permission request already exists (${overlap.request_number}).`, 'OVERLAPPING_PERMISSION');
    }

    const row = (
      await query(
        `INSERT INTO permission_requests (
           request_number, person_type, student_id, faculty_id, staff_user_id, academic_year_id, branch_id, section_id,
           permission_date, from_time, to_time, duration_minutes, permission_category, reason, contact_details,
           document_url, is_confidential_medical, status, submitted_by
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::date,$10::time,$11::time,$12,$13,$14,$15,$16,$17,'PENDING',$18) RETURNING *`,
        [
          genReqNo('PRM'),
          pType,
          stuId,
          facId,
          staffUid,
          ayId,
          branchId,
          sectionId,
          payload.permissionDate,
          payload.fromTime,
          payload.toTime,
          endM - startM,
          payload.permissionCategory,
          payload.reason,
          payload.contactDetails || null,
          payload.documentUrl || null,
          Boolean(payload.isConfidentialMedical),
          actor?.id || null,
        ]
      )
    ).rows[0];

    await query(
      `INSERT INTO leave_approval_history (entity_type, entity_id, approval_stage, previous_status, new_status, actor_id, actor_role, remarks)
       VALUES ('PERMISSION', $1, 'SUBMITTED', 'NEW', 'PENDING', $2, $3, $4)`,
      [row.id, actor?.id || null, role, payload.reason]
    );
    invalidateLeaveCaches();
    return row;
  },

  async decidePermission(permId, { decision, remarks = '' }, actor) {
    const finalStatus = decision === 'APPROVED' ? 'APPROVED' : 'REJECTED';
    return withTransaction(async (client) => {
      const pr = (await client.query('SELECT * FROM permission_requests WHERE id = $1 FOR UPDATE', [permId])).rows[0];
      if (!pr) throw ApiError.notFound('Permission request not found');
      if (pr.submitted_by === actor.id) {
        throw ApiError.forbidden('Requesters cannot approve their own permission request.', 'SELF_APPROVAL_FORBIDDEN');
      }

      const upd = (
        await client.query(
          `UPDATE permission_requests
           SET status = $2, reviewed_by = $3, reviewed_at = CURRENT_TIMESTAMP, review_remarks = $4, updated_at = CURRENT_TIMESTAMP
           WHERE id = $1 RETURNING *`,
          [permId, finalStatus, actor?.id || null, remarks || null]
        )
      ).rows[0];

      // Note: short-duration permission logs early departure/exit note without converting full-day absent into full-day Present
      if (finalStatus === 'APPROVED' && pr.student_id) {
        await client.query(
          `UPDATE attendance_records ar
           SET departure_time = COALESCE(ar.departure_time, $3::text),
               early_departure_reason = COALESCE(ar.early_departure_reason, $4),
               early_departure_authorized_by = $5, updated_at = CURRENT_TIMESTAMP
           FROM attendance_sessions ats
           WHERE ar.session_id = ats.id AND ar.student_id = $1 AND ats.session_date = $2::date`,
          [pr.student_id, pr.permission_date, String(pr.from_time).slice(0, 5), `Authorized Permission (${pr.request_number}): ${pr.permission_category}`, actor?.id || null]
        );
      }

      await client.query(
        `INSERT INTO leave_approval_history (entity_type, entity_id, approval_stage, previous_status, new_status, actor_id, actor_role, remarks)
         VALUES ('PERMISSION', $1, 'REVIEW', $2, $3, $4, $5, $6)`,
        [permId, pr.status, finalStatus, actor?.id || null, actor?.role || 'principal', remarks || finalStatus]
      );

      if (pr.submitted_by) {
        await client.query(`INSERT INTO notifications (user_id, title, message, notification_type) VALUES ($1,$2,$3,'PERMISSION_DECISION')`, [pr.submitted_by, `Permission ${finalStatus}`, `Permission ${pr.request_number} was ${finalStatus}.`]).catch(() => {});
      }
      invalidateLeaveCaches();
      return upd;
    });
  },

  // =========================================================================
  // 2. ON-DUTY (OD) REQUESTS (Distinct OD Attendance Integration)
  // =========================================================================
  async listOnDuty({ personType = null, status = null } = {}, actor) {
    const role = String(actor?.role || '').toLowerCase();
    let stuId = null;
    let facId = null;
    if (role === 'student') stuId = await LeaveMasterService.resolveAuthorizedStudentId(actor, null);
    else if (role === 'faculty') {
      const f = (await query('SELECT id FROM faculty_profiles WHERE user_id = $1 AND is_deleted = FALSE LIMIT 1', [actor.id])).rows[0];
      facId = f?.id || '00000000-0000-0000-0000-000000000000';
    }

    return (
      await query(
        `SELECT od.*,
                COALESCE(TRIM(CONCAT(sp.first_name,' ',sp.last_name)), TRIM(CONCAT(fp.first_name,' ',fp.last_name)), u.email, 'Staff') AS person_name,
                COALESCE(sp.admission_number, fp.employee_code, 'STAFF') AS person_code,
                b.code AS branch_code, s.code AS section_code
         FROM on_duty_requests od
         LEFT JOIN student_profiles sp ON sp.id = od.student_id
         LEFT JOIN faculty_profiles fp ON fp.id = od.faculty_id
         LEFT JOIN users u ON u.id = od.staff_user_id
         LEFT JOIN branches b ON b.id = od.branch_id
         LEFT JOIN sections s ON s.id = od.section_id
         WHERE ($1::text IS NULL OR od.person_type = $1::text)
           AND ($2::text IS NULL OR UPPER(od.status) = UPPER($2::text))
           AND ($3::uuid IS NULL OR od.student_id = $3::uuid)
           AND ($4::uuid IS NULL OR od.faculty_id = $4::uuid)
         ORDER BY od.start_date DESC, od.created_at DESC LIMIT 200`,
        [personType || null, status || null, stuId, facId]
      )
    ).rows;
  },

  async submitOnDuty(payload, actor) {
    const role = String(actor?.role || '').toLowerCase();
    const pType = payload.personType || (role === 'student' || role === 'parent' ? 'student' : role === 'faculty' ? 'faculty' : 'staff');
    if (new Date(payload.endDate) < new Date(payload.startDate)) {
      throw ApiError.badRequest('OD end date cannot precede start date', 'INVALID_OD_DATES');
    }

    const ls = (await query('SELECT student_od_enabled FROM leave_settings WHERE institution_id = 1 LIMIT 1')).rows[0];
    if (pType === 'student' && ls && ls.student_od_enabled === false && role === 'student') {
      throw ApiError.forbidden('Student self-service OD requests are currently disabled by administration');
    }

    let stuId = null;
    let facId = null;
    let staffUid = null;
    let branchId = null;
    let sectionId = null;
    let ayId = null;

    if (pType === 'student') {
      stuId = await LeaveMasterService.resolveAuthorizedStudentId(actor, payload.studentId || null);
      const enr = (await query("SELECT branch_id, section_id, academic_year_id FROM student_enrollments WHERE student_id = $1 AND status = 'enrolled' ORDER BY id DESC LIMIT 1", [stuId])).rows[0];
      branchId = enr?.branch_id || null;
      sectionId = enr?.section_id || null;
      ayId = enr?.academic_year_id || null;
    } else if (pType === 'faculty') {
      const f = (await query('SELECT id FROM faculty_profiles WHERE user_id = $1 AND is_deleted = FALSE LIMIT 1', [actor.id])).rows[0];
      if (!f) throw ApiError.badRequest('Faculty profile required');
      facId = f.id;
    } else {
      staffUid = actor.id;
    }

    const totalDays = Math.max(1, Math.round((new Date(payload.endDate) - new Date(payload.startDate)) / 86400000) + 1);
    const row = (
      await query(
        `INSERT INTO on_duty_requests (
           request_number, person_type, student_id, faculty_id, staff_user_id, academic_year_id, branch_id, section_id,
           od_type, event_name, purpose, start_date, end_date, total_days, location, organizer, responsible_faculty_id,
           document_url, status, submitted_by
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::date,$13::date,$14,$15,$16,$17,$18,'PENDING',$19) RETURNING *`,
        [
          genReqNo('OD'),
          pType,
          stuId,
          facId,
          staffUid,
          ayId,
          branchId,
          sectionId,
          payload.odType,
          payload.eventName,
          payload.purpose,
          payload.startDate,
          payload.endDate,
          totalDays,
          payload.location || null,
          payload.organizer || null,
          payload.responsibleFacultyId || null,
          payload.documentUrl || null,
          actor?.id || null,
        ]
      )
    ).rows[0];

    await query(
      `INSERT INTO leave_approval_history (entity_type, entity_id, approval_stage, previous_status, new_status, actor_id, actor_role, remarks)
       VALUES ('ON_DUTY', $1, 'SUBMITTED', 'NEW', 'PENDING', $2, $3, $4)`,
      [row.id, actor?.id || null, role, `${payload.eventName}: ${payload.purpose}`]
    );
    invalidateLeaveCaches();
    return row;
  },

  async decideOnDuty(odId, { decision, remarks = '' }, actor) {
    const finalStatus = decision === 'APPROVED' ? 'APPROVED' : decision === 'RETURNED' ? 'DEPT_REVIEW' : 'REJECTED';
    return withTransaction(async (client) => {
      const od = (await client.query('SELECT * FROM on_duty_requests WHERE id = $1 FOR UPDATE', [odId])).rows[0];
      if (!od) throw ApiError.notFound('On-Duty request not found');
      if (od.submitted_by === actor.id) {
        throw ApiError.forbidden('Requesters cannot approve their own OD request.', 'SELF_APPROVAL_FORBIDDEN');
      }

      const upd = (
        await client.query(
          `UPDATE on_duty_requests SET status = $2, reviewed_by = $3, reviewed_at = CURRENT_TIMESTAMP, review_remarks = $4, updated_at = CURRENT_TIMESTAMP
           WHERE id = $1 RETURNING *`,
          [odId, finalStatus, actor?.id || null, remarks || null]
        )
      ).rows[0];

      // Distinct OD attendance integration (NEVER converts to generic 'Present'!)
      if (finalStatus === 'APPROVED' && od.student_id) {
        await client.query(
          `UPDATE attendance_records ar
           SET status = 'OD', remarks = $4, updated_by = $5, updated_at = CURRENT_TIMESTAMP
           FROM attendance_sessions ats
           WHERE ar.session_id = ats.id AND ar.student_id = $1 AND ats.session_date BETWEEN $2::date AND $3::date`,
          [od.student_id, od.start_date, od.end_date, `Approved On-Duty (${od.request_number}): ${od.event_name}`, actor?.id || null]
        );
      }

      await client.query(
        `INSERT INTO leave_approval_history (entity_type, entity_id, approval_stage, previous_status, new_status, actor_id, actor_role, remarks)
         VALUES ('ON_DUTY', $1, 'PRINCIPAL_APPROVAL', $2, $3, $4, $5, $6)`,
        [odId, od.status, finalStatus, actor?.id || null, actor?.role || 'principal', remarks || finalStatus]
      );
      if (od.submitted_by) {
        await client.query(`INSERT INTO notifications (user_id, title, message, notification_type) VALUES ($1,$2,$3,'OD_DECISION')`, [od.submitted_by, `On-Duty Request ${finalStatus}`, `OD ${od.request_number} (${od.event_name}) was marked ${finalStatus}.`]).catch(() => {});
      }
      invalidateLeaveCaches();
      return upd;
    });
  },

  // =========================================================================
  // 3. CANCELLATION & EXTENSION WORKFLOWS (Future Leaves + Balance Restore)
  // =========================================================================
  async listCancellationsAndExtensions() {
    const [canRes, extRes] = await Promise.all([
      query(
        `SELECT lcr.*, COALESCE(slr.request_number, flr.request_number) AS leave_request_number
         FROM leave_cancellation_requests lcr
         LEFT JOIN student_leave_requests slr ON lcr.source_table = 'student_leave_requests' AND slr.id = lcr.leave_request_id
         LEFT JOIN faculty_leave_requests flr ON lcr.source_table = 'faculty_leave_requests' AND flr.id = lcr.leave_request_id
         ORDER BY lcr.created_at DESC LIMIT 120`
      ),
      query(
        `SELECT ler.*, COALESCE(slr.request_number, flr.request_number) AS leave_request_number
         FROM leave_extension_requests ler
         LEFT JOIN student_leave_requests slr ON ler.source_table = 'student_leave_requests' AND slr.id = ler.leave_request_id
         LEFT JOIN faculty_leave_requests flr ON ler.source_table = 'faculty_leave_requests' AND flr.id = ler.leave_request_id
         ORDER BY ler.created_at DESC LIMIT 120`
      ),
    ]);
    return { cancellations: canRes.rows, extensions: extRes.rows };
  },

  async submitCancellation({ sourceTable, leaveRequestId, reason }, actor) {
    const lr = (await query(`SELECT * FROM ${sourceTable} WHERE id = $1 LIMIT 1`, [leaveRequestId])).rows[0];
    if (!lr) throw ApiError.notFound('Original leave request not found');
    const role = String(actor?.role || '').toLowerCase();
    if (!['chairman', 'super_admin', 'principal'].includes(role) && lr.submitted_by !== actor.id) {
      throw ApiError.forbidden('You can only request cancellation of your own leave application');
    }
    if (String(lr.status).toUpperCase() === 'CANCELLED') throw ApiError.badRequest('Leave is already cancelled');

    const row = (
      await query(
        `INSERT INTO leave_cancellation_requests (request_number, source_table, leave_request_id, person_type, reason, status, requested_by)
         VALUES ($1,$2,$3,$4,$5,'PENDING',$6) RETURNING *`,
        [genReqNo('CXL'), sourceTable, leaveRequestId, sourceTable === 'student_leave_requests' ? 'student' : lr.person_type || 'faculty', reason, actor?.id || null]
      )
    ).rows[0];
    invalidateLeaveCaches();
    return row;
  },

  async decideCancellation(cxlId, { decision, remarks = '' }, actor) {
    const finalStatus = decision === 'APPROVED' ? 'APPROVED' : 'REJECTED';
    return withTransaction(async (client) => {
      const cxl = (await client.query('SELECT * FROM leave_cancellation_requests WHERE id = $1 FOR UPDATE', [cxlId])).rows[0];
      if (!cxl) throw ApiError.notFound('Cancellation request not found');
      if (cxl.status !== 'PENDING') throw ApiError.badRequest('Cancellation already decided');

      const upd = (
        await client.query(
          `UPDATE leave_cancellation_requests SET status = $2, reviewed_by = $3, reviewed_at = CURRENT_TIMESTAMP, review_remarks = $4, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`,
          [cxlId, finalStatus, actor?.id || null, remarks || null]
        )
      ).rows[0];

      if (finalStatus === 'APPROVED') {
        const lr = (await client.query(`SELECT * FROM ${cxl.source_table} WHERE id = $1 FOR UPDATE`, [cxl.leave_request_id])).rows[0];
        const prevUpper = String(lr?.status || '').toUpperCase();
        await client.query(
          `UPDATE ${cxl.source_table} SET status = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
          [cxl.leave_request_id, cxl.source_table === 'student_leave_requests' ? 'cancelled' : 'CANCELLED']
        );

        // Restore balance ONLY if leave was previously APPROVED and had deducted balance!
        if (cxl.source_table === 'faculty_leave_requests' && prevUpper === 'APPROVED') {
          const dedTx = (
            await client.query(
              `SELECT * FROM leave_balance_transactions WHERE reference_leave_id = $1 AND transaction_type = 'APPROVED_DEDUCTION' LIMIT 1`,
              [cxl.leave_request_id]
            )
          ).rows[0];
          if (dedTx) {
            const restoreAmt = Math.abs(Number(dedTx.days_delta));
            await client.query('UPDATE leave_balance_accounts SET used_days = GREATEST(0, used_days - $2), updated_at = CURRENT_TIMESTAMP WHERE id = $1', [dedTx.balance_account_id, restoreAmt]);
            await client.query(
              `INSERT INTO leave_balance_transactions (balance_account_id, transaction_type, days_delta, reference_leave_id, reason, created_by)
               VALUES ($1,'CANCELLATION_RESTORE',$2,$3,$4,$5)`,
              [dedTx.balance_account_id, restoreAmt, cxl.leave_request_id, `Restored via approved cancellation ${cxl.request_number}`, actor?.id || null]
            );
          }
        }
      }

      await client.query(
        `INSERT INTO leave_approval_history (entity_type, entity_id, approval_stage, previous_status, new_status, actor_id, actor_role, remarks)
         VALUES ('CANCELLATION', $1, 'REVIEW', 'PENDING', $2, $3, $4, $5)`,
        [cxlId, finalStatus, actor?.id || null, actor?.role || 'principal', remarks || finalStatus]
      );
      invalidateLeaveCaches();
      return upd;
    });
  },

  async submitExtension({ sourceTable, leaveRequestId, requestedNewEndDate, reason, documentUrl = null }, actor) {
    const lr = (await query(`SELECT * FROM ${sourceTable} WHERE id = $1 LIMIT 1`, [leaveRequestId])).rows[0];
    if (!lr) throw ApiError.notFound('Original leave request not found');
    if (String(lr.status).toUpperCase() !== 'APPROVED') throw ApiError.badRequest('Only approved leave requests can be extended');
    if (new Date(requestedNewEndDate) <= new Date(lr.end_date)) {
      throw ApiError.badRequest('Extended end date must be strictly after current leave end date', 'INVALID_EXTENSION_DATE');
    }

    const extraDays = Math.round((new Date(requestedNewEndDate) - new Date(lr.end_date)) / 86400000);
    const row = (
      await query(
        `INSERT INTO leave_extension_requests (request_number, source_table, leave_request_id, person_type, original_end_date, requested_new_end_date, extra_days, reason, document_url, status, requested_by)
         VALUES ($1,$2,$3,$4,$5::date,$6::date,$7,$8,$9,'PENDING',$10) RETURNING *`,
        [genReqNo('EXT'), sourceTable, leaveRequestId, sourceTable === 'student_leave_requests' ? 'student' : lr.person_type || 'faculty', lr.end_date, requestedNewEndDate, extraDays, reason, documentUrl, actor?.id || null]
      )
    ).rows[0];
    invalidateLeaveCaches();
    return row;
  },

  async decideExtension(extId, { decision, remarks = '' }, actor) {
    const finalStatus = decision === 'APPROVED' ? 'APPROVED' : 'REJECTED';
    return withTransaction(async (client) => {
      const ext = (await client.query('SELECT * FROM leave_extension_requests WHERE id = $1 FOR UPDATE', [extId])).rows[0];
      if (!ext) throw ApiError.notFound('Extension request not found');
      if (ext.status !== 'PENDING') throw ApiError.badRequest('Extension request already decided');

      const upd = (
        await client.query(
          `UPDATE leave_extension_requests SET status = $2, reviewed_by = $3, reviewed_at = CURRENT_TIMESTAMP, review_remarks = $4, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`,
          [extId, finalStatus, actor?.id || null, remarks || null]
        )
      ).rows[0];

      if (finalStatus === 'APPROVED') {
        await client.query(
          `UPDATE ${ext.source_table}
           SET end_date = $2::date, total_days = COALESCE(total_days, 1) + $3, working_days = COALESCE(working_days, total_days, 1) + $3, updated_at = CURRENT_TIMESTAMP
           WHERE id = $1`,
          [ext.leave_request_id, ext.requested_new_end_date, ext.extra_days]
        );
      }

      await client.query(
        `INSERT INTO leave_approval_history (entity_type, entity_id, approval_stage, previous_status, new_status, actor_id, actor_role, remarks)
         VALUES ('EXTENSION', $1, 'REVIEW', 'PENDING', $2, $3, $4, $5)`,
        [extId, finalStatus, actor?.id || null, actor?.role || 'principal', remarks || finalStatus]
      );
      invalidateLeaveCaches();
      return upd;
    });
  },

  // =========================================================================
  // 4. HOLIDAY MANAGEMENT + LEAVE CALENDAR + 20 OFFICIAL REPORTS + SETTINGS
  // =========================================================================
  async listHolidays({ academicYearId = null } = {}) {
    return (
      await query(
        `SELECT h.*, ay.name AS academic_year_name
         FROM college_holidays h
         LEFT JOIN academic_years ay ON ay.id = h.academic_year_id
         WHERE ($1::int IS NULL OR h.academic_year_id = $1)
         ORDER BY h.start_date ASC LIMIT 250`,
        [academicYearId ? Number(academicYearId) : null]
      )
    ).rows;
  },

  async createOrPublishHoliday(payload, actor) {
    const startDt = payload.startDate;
    const endDt = payload.endDate || payload.startDate;
    const { calendarDays } = await calculateWorkingLeaveDays(query, startDt, endDt, null, null, false);
    let ayId = payload.academicYearId || (await query('SELECT id FROM academic_years WHERE is_current = TRUE ORDER BY id DESC LIMIT 1')).rows[0]?.id || 2;

    const dup = (
      await query(
        `SELECT id FROM college_holidays WHERE COALESCE(academic_year_id, 2) = $1 AND LOWER(holiday_name) = LOWER($2) AND start_date = $3::date AND is_active = TRUE LIMIT 1`,
        [ayId, payload.holidayName, startDt]
      )
    ).rows[0];
    if (dup) throw ApiError.conflict(`Holiday "${payload.holidayName}" already exists on ${startDt}`, 'DUPLICATE_HOLIDAY');

    const row = (
      await query(
        `INSERT INTO college_holidays (
           holiday_name, holiday_type, start_date, end_date, total_days, description, academic_year_id,
           applicable_branches, applicable_departments, applicable_person_types,
           status, is_active, suspend_normal_timetable, is_half_day, half_day_session, day_category, repeat_annually,
           published_by, published_at, holiday_history
         ) VALUES ($1,$2,$3::date,$4::date,$5,$6,$7,$8,$9,$10,$11,TRUE,$12,$13,$14,$15,$16,$17,$18,$19) RETURNING *`,
        [
          payload.holidayName,
          payload.holidayType || 'Institutional Holiday',
          startDt,
          endDt,
          calendarDays,
          payload.description || null,
          ayId,
          JSON.stringify(payload.applicableBranchIds || []),
          JSON.stringify(payload.applicableDepartmentIds || []),
          JSON.stringify(payload.applicablePersonTypes || ['student', 'faculty', 'staff']),
          payload.status || 'published',
          Boolean(payload.suspendNormalTimetable ?? true),
          Boolean(payload.isHalfDay),
          payload.halfDaySession || null,
          payload.dayCategory || 'Holiday',
          Boolean(payload.repeatAnnually),
          (payload.status || 'published') === 'published' ? actor?.id || null : null,
          (payload.status || 'published') === 'published' ? new Date() : null,
          JSON.stringify([{ action: 'CREATED', by: actor?.email || 'admin', at: new Date().toISOString() }]),
        ]
      )
    ).rows[0];

    invalidateLeaveCaches();
    return row;
  },

  async cancelOrArchiveHoliday(holidayId, reason = 'Cancelled by authority', actor) {
    const upd = (
      await query(
        `UPDATE college_holidays
         SET status = 'archived', is_active = FALSE, cancelled_reason = $2,
             holiday_history = COALESCE(holiday_history, '[]'::jsonb) || $3::jsonb,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1 RETURNING *`,
        [holidayId, reason, JSON.stringify([{ action: 'CANCELLED', reason, by: actor?.email || 'admin', at: new Date().toISOString() }])]
      )
    ).rows[0];
    if (!upd) throw ApiError.notFound('Holiday not found');
    invalidateLeaveCaches();
    return upd;
  },

  async getLeaveCalendar({ month = null, year = null, branchId = null, departmentId = null } = {}, actor) {
    const role = String(actor?.role || '').toLowerCase();
    const isRestrictedViewer = role === 'student' || role === 'parent';

    const [holRes, stuRes, facRes, odRes] = await Promise.all([
      query(`SELECT * FROM college_holidays WHERE COALESCE(is_active, TRUE) = TRUE ORDER BY start_date ASC LIMIT 120`),
      isRestrictedViewer
        ? Promise.resolve({ rows: [] })
        : query(
            `SELECT slr.id, slr.request_number, slr.start_date, slr.end_date, slr.leave_type,
                    TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS person_name, b.code AS branch_code
             FROM student_leave_requests slr
             JOIN student_profiles sp ON sp.id = slr.student_id
             LEFT JOIN student_enrollments se ON se.id = slr.enrollment_id
             LEFT JOIN branches b ON b.id = se.branch_id
             WHERE LOWER(slr.status) = 'approved' AND ($1::int IS NULL OR se.branch_id = $1)
             ORDER BY slr.start_date DESC LIMIT 100`,
            [branchId ? Number(branchId) : null]
          ),
      // Privacy protection: students & parents never see private faculty/staff reasons!
      query(
        `SELECT flr.id, flr.request_number, flr.start_date, flr.end_date,
                COALESCE(TRIM(CONCAT(fp.first_name,' ',fp.last_name)), u.email, 'Staff') AS person_name,
                ${isRestrictedViewer ? `'Scheduled Availability Update'::text` : 'flr.leave_type_code'} AS leave_label
         FROM faculty_leave_requests flr
         LEFT JOIN faculty_profiles fp ON fp.id = flr.faculty_id
         LEFT JOIN users u ON u.id = flr.staff_user_id
         WHERE UPPER(flr.status) = 'APPROVED' AND ($1::int IS NULL OR COALESCE(flr.department_id, fp.department_id) = $1)
         ORDER BY flr.start_date DESC LIMIT 100`,
        [departmentId ? Number(departmentId) : null]
      ),
      isRestrictedViewer
        ? Promise.resolve({ rows: [] })
        : query(
            `SELECT id, request_number, person_type, event_name, start_date, end_date, location
             FROM on_duty_requests WHERE status = 'APPROVED' ORDER BY start_date DESC LIMIT 80`
          ),
    ]);

    return { holidays: holRes.rows, studentLeaves: stuRes.rows, facultyLeaves: facRes.rows, odSchedules: odRes.rows };
  },

  async generateReport(reportType = 'student_leave', { branchId = null, departmentId = null } = {}, actor) {
    switch (reportType) {
      case 'faculty_leave':
        return LeaveMasterService.listLeaveRequests({ personType: 'faculty', departmentId }, actor);
      case 'staff_leave':
        return LeaveMasterService.listLeaveRequests({ personType: 'staff', departmentId }, actor);
      case 'parent_leave':
        return LeaveMasterService.listLeaveRequests({ personType: 'parent', branchId }, actor);
      case 'pending_approval':
        return LeaveMasterService.listLeaveRequests({ status: 'PENDING' }, actor);
      case 'approved_leave':
        return LeaveMasterService.listLeaveRequests({ status: 'APPROVED' }, actor);
      case 'rejected_leave':
        return LeaveMasterService.listLeaveRequests({ status: 'REJECTED' }, actor);
      case 'emergency_leave':
        return LeaveMasterService.listLeaveRequests({ emergencyOnly: true }, actor);
      case 'leave_balance':
        return (await LeaveMasterService.listBalances({}, actor)).accounts;
      case 'permission_report':
        return this.listPermissions({}, actor);
      case 'od_report':
        return this.listOnDuty({}, actor);
      case 'holiday_report':
        return this.listHolidays({});
      case 'cancellation_report':
        return (await this.listCancellationsAndExtensions()).cancellations;
      case 'extension_report':
        return (await this.listCancellationsAndExtensions()).extensions;
      case 'approval_activity':
        return (await query(`SELECT lah.*, COALESCE(u.email,'System') AS actor_email FROM leave_approval_history lah LEFT JOIN users u ON u.id = lah.actor_id ORDER BY lah.created_at DESC LIMIT 200`)).rows;
      default:
        return LeaveMasterService.listLeaveRequests({ personType: 'student', branchId }, actor);
    }
  },
};
