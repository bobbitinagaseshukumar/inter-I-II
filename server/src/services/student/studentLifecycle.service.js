import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { AuditRepository } from '../../repositories/index.js';
import { generateNextRollNumberTx } from '../section/sectionHelpers.js';
import { invalidateStudentCaches } from './studentMaster.service.js';
import { sendTransactionalEmail } from '../email.service.js';

export const StudentLifecycleService = {
  // ------------------ Promotion Engine ------------------
  async getPromotionPolicy() {
    const res = await query('SELECT * FROM student_promotion_policies ORDER BY created_at ASC LIMIT 1');
    return res.rows[0] || { min_attendance_percentage: 75, require_exam_pass: false, require_no_pending_dues: false };
  },

  async previewPromotion({ sourceAcademicYearId, targetAcademicYearId, branchId = null, sectionId = null }) {
    if (Number(sourceAcademicYearId) === Number(targetAcademicYearId)) {
      throw ApiError.badRequest('Source and target academic years must be different');
    }
    const policy = await this.getPromotionPolicy();

    const candidatesRes = await query(
      `SELECT sp.id AS student_id, sp.admission_number, sp.first_name, sp.last_name, sp.status AS student_status,
              se.id AS source_enrollment_id, se.branch_id, se.section_id, se.year_id AS source_year_id, se.roll_number,
              b.code AS branch_code, s.name AS section_name,
              EXISTS (
                SELECT 1 FROM student_enrollments target_se
                WHERE target_se.student_id = sp.id AND target_se.academic_year_id = $2
                  AND LOWER(COALESCE(target_se.status,'active')) IN ('active','promoted')
              ) AS already_promoted,
              COALESCE((
                SELECT CASE WHEN COUNT(ar.id) > 0
                  THEN ROUND((COUNT(ar.id) FILTER (WHERE LOWER(ar.status) IN ('present','late'))::numeric / COUNT(ar.id)) * 100, 1)
                  ELSE 100 END
                FROM attendance_records ar
                JOIN attendance_sessions ats ON ats.id = ar.session_id AND ats.academic_year_id = $1
                WHERE ar.student_id = sp.id
              ), 100) AS attendance_pct,
              COALESCE((
                SELECT COUNT(*)::int FROM marks m
                JOIN examination_subjects es ON es.id = m.examination_subject_id
                JOIN examinations ex ON ex.id = es.examination_id AND ex.academic_year_id = $1
                WHERE m.student_id = sp.id AND (COALESCE(m.is_absent, FALSE) = TRUE OR m.marks_obtained < COALESCE(es.passing_marks, 35))
              ), 0) AS failed_subjects_count,
              COALESCE((
                SELECT SUM(GREATEST(0, COALESCE(net_payable, total_fee, 0) - COALESCE(total_paid, 0)))::numeric(12,2)
                FROM student_fee_accounts sfa WHERE sfa.student_id = sp.id AND sfa.academic_year_id = $1
              ), 0) AS pending_dues
       FROM student_enrollments se
       JOIN student_profiles sp ON sp.id = se.student_id AND sp.is_deleted = FALSE
       JOIN branches b ON b.id = se.branch_id
       LEFT JOIN sections s ON s.id = se.section_id
       WHERE se.academic_year_id = $1
         AND LOWER(COALESCE(se.status,'active')) = 'active'
         AND ($3::int IS NULL OR se.branch_id = $3)
         AND ($4::int IS NULL OR se.section_id = $4)
       ORDER BY b.code ASC, se.roll_number ASC NULLS LAST, sp.first_name ASC`,
      [Number(sourceAcademicYearId), Number(targetAcademicYearId), branchId ? Number(branchId) : null, sectionId ? Number(sectionId) : null]
    );

    const categorized = {
      readyForPromotion: [],
      requiresApproval: [],
      retained: [],
      excluded: [],
      alreadyPromoted: [],
    };

    for (const c of candidatesRes.rows) {
      if (c.already_promoted) {
        categorized.alreadyPromoted.push({ ...c, category: 'ALREADY_PROMOTED', recommendedAction: 'EXCLUDE' });
        continue;
      }
      if (!['active'].includes(String(c.student_status).toLowerCase())) {
        categorized.excluded.push({ ...c, category: 'EXCLUDED', recommendedAction: 'EXCLUDE', reason: `Status: ${c.student_status}` });
        continue;
      }
      const needsReview =
        Number(c.attendance_pct) < Number(policy.min_attendance_percentage || 75) ||
        (policy.require_exam_pass && Number(c.failed_subjects_count) > 0) ||
        (policy.require_no_pending_dues && Number(c.pending_dues) > 0);

      if (needsReview) {
        categorized.requiresApproval.push({
          ...c,
          category: 'REQUIRES_APPROVAL',
          recommendedAction: 'RETAIN',
          reason: `Attendance ${c.attendance_pct}%, Failed subjects: ${c.failed_subjects_count}, Pending dues: ₹${c.pending_dues}`,
        });
      } else {
        categorized.readyForPromotion.push({ ...c, category: 'READY', recommendedAction: 'PROMOTE' });
      }
    }

    return { policy, totalCandidates: candidatesRes.rows.length, categorized };
  },

  async executePromotion(payload, actor) {
    if (Number(payload.sourceAcademicYearId) === Number(payload.targetAcademicYearId)) {
      throw ApiError.badRequest('Source and target academic years must be different');
    }

    return withTransaction(async (client) => {
      const batchCode = `PROM-${payload.sourceAcademicYearId}-${payload.targetAcademicYearId}-${Date.now().toString().slice(-5)}`;
      const batchIns = await client.query(
        `INSERT INTO student_progression_batches (
           batch_code, source_academic_year_id, target_academic_year_id,
           source_year_id, target_year_id, branch_id, total_candidates, status, executed_by
         ) VALUES ($1,$2,$3,1,$4,$5,$6,'completed',$7) RETURNING *`,
        [
          batchCode,
          payload.sourceAcademicYearId,
          payload.targetAcademicYearId,
          payload.targetYearId || 2,
          payload.targetBranchId || null,
          payload.decisions.length,
          actor?.id || null,
        ]
      );
      const batch = batchIns.rows[0];

      let promotedCount = 0;
      let detainedCount = 0;
      let skippedCount = 0;

      for (const dec of payload.decisions) {
        const srcEnrRes = await client.query(
          `SELECT * FROM student_enrollments
           WHERE student_id = $1 AND academic_year_id = $2 AND LOWER(COALESCE(status,'active')) = 'active'`,
          [dec.studentId, payload.sourceAcademicYearId]
        );
        if (!srcEnrRes.rows.length) {
          skippedCount++;
          continue;
        }
        const srcEnr = srcEnrRes.rows[0];

        if (dec.action === 'EXCLUDE') {
          skippedCount++;
          await client.query(
            `INSERT INTO student_progression_records (batch_id, student_id, source_year_id, target_year_id, source_section_id, status, remarks)
             VALUES ($1,$2,$3,$4,$5,'excluded',$6)`,
            [batch.id, dec.studentId, srcEnr.year_id || 1, payload.targetYearId || 2, srcEnr.section_id, dec.remarks || 'Excluded']
          );
          continue;
        }

        if (dec.action === 'RETAIN') {
          detainedCount++;
          await client.query(
            `INSERT INTO student_progression_records (batch_id, student_id, source_year_id, target_year_id, source_section_id, status, remarks)
             VALUES ($1,$2,$3,$3,$4,'retained',$5)`,
            [batch.id, dec.studentId, srcEnr.year_id || 1, srcEnr.section_id, dec.remarks || 'Retained in same level']
          );
          continue;
        }

        // PROMOTE: preserve old enrollment & insert brand-new enrollment in targetAcademicYearId
        const destBranchId = Number(dec.targetBranchId || payload.targetBranchId || srcEnr.branch_id);
        const destSectionId = dec.targetSectionId || payload.targetSectionId || null;
        const already = await client.query(
          `SELECT id FROM student_enrollments WHERE student_id = $1 AND academic_year_id = $2 AND LOWER(COALESCE(status,'active')) = 'active'`,
          [dec.studentId, payload.targetAcademicYearId]
        );
        if (already.rows.length) {
          skippedCount++;
          continue;
        }

        let newRoll = null;
        if (destSectionId) {
          const secRow = (
            await client.query(
              'SELECT s.*, b.code AS branch_code FROM sections s JOIN branches b ON b.id = s.branch_id WHERE s.id = $1',
              [destSectionId]
            )
          ).rows[0];
          if (secRow) {
            newRoll = await generateNextRollNumberTx(client, { section: secRow, academicYearId: payload.targetAcademicYearId });
          }
        }

        // Preserve previous academic year enrollment intact cleanly (mark 'promoted' rather than overwriting/deleting)
        await client.query(
          "UPDATE student_enrollments SET status = 'promoted', ended_at = CURRENT_TIMESTAMP WHERE id = $1",
          [srcEnr.id]
        );

        await client.query(
          `INSERT INTO student_enrollments (
             institution_id, student_id, academic_year_id, year_id, branch_id, section_id,
             roll_number, enrollment_date, status, allocated_by, remarks
           ) VALUES (1,$1,$2,$3,$4,$5,$6,CURRENT_DATE,'active',$7,$8)`,
          [
            dec.studentId,
            payload.targetAcademicYearId,
            payload.targetYearId || Math.min(2, (srcEnr.year_id || 1) + 1),
            destBranchId,
            destSectionId,
            newRoll,
            actor?.id || null,
            `Promoted under batch ${batchCode}`,
          ]
        );

        await client.query(
          `INSERT INTO student_progression_records (
             batch_id, student_id, source_year_id, target_year_id, source_section_id, target_section_id, status, new_roll_number, remarks
           ) VALUES ($1,$2,$3,$4,$5,$6,'promoted',$7,$8)`,
          [
            batch.id,
            dec.studentId,
            srcEnr.year_id || 1,
            payload.targetYearId || 2,
            srcEnr.section_id,
            destSectionId,
            newRoll,
            dec.remarks || 'Promoted cleanly',
          ]
        );

        await client.query(
          `INSERT INTO student_audit_logs (actor_id, actor_role, action, student_id, previous_value, new_value, reason)
           VALUES ($1,$2,'STUDENT_PROMOTED',$3,$4,$5,$6)`,
          [
            actor?.id || null,
            actor?.role || 'chairman',
            dec.studentId,
            JSON.stringify({ academicYearId: payload.sourceAcademicYearId, yearId: srcEnr.year_id }),
            JSON.stringify({ academicYearId: payload.targetAcademicYearId, yearId: payload.targetYearId, sectionId: destSectionId, newRoll }),
            `Batch ${batchCode}`,
          ]
        );

        promotedCount++;
      }

      await client.query(
        'UPDATE student_progression_batches SET promoted_count = $2, detained_count = $3, skipped_count = $4 WHERE id = $1',
        [batch.id, promotedCount, detainedCount, skippedCount]
      );

      invalidateStudentCaches();
      return { batchId: batch.id, batchCode, promotedCount, detainedCount, skippedCount };
    });
  },

  // ------------------ Student Transfers (Section / Branch / External) ------------------
  async listTransfers({ academicYearId = null, status = '' } = {}) {
    const params = [];
    const where = ['1=1'];
    if (academicYearId) {
      params.push(Number(academicYearId));
      where.push(`str.current_academic_year_id = $${params.length}`);
    }
    if (status && status !== 'ALL') {
      params.push(status.toLowerCase());
      where.push(`LOWER(str.status) = $${params.length}`);
    }
    const res = await query(
      `SELECT str.*, sp.admission_number, sp.first_name, sp.last_name,
              cb.code AS current_branch_code, cs.name AS current_section_name,
              tb.code AS target_branch_code, ts.name AS target_section_name
       FROM student_transfer_requests str
       JOIN student_profiles sp ON sp.id = str.student_id
       LEFT JOIN branches cb ON cb.id = str.current_branch_id
       LEFT JOIN sections cs ON cs.id = str.current_section_id
       LEFT JOIN branches tb ON tb.id = str.target_branch_id
       LEFT JOIN sections ts ON ts.id = str.target_section_id
       WHERE ${where.join(' AND ')}
       ORDER BY str.created_at DESC LIMIT 100`,
      params
    );
    return res.rows;
  },

  async createTransferRequest(payload, actor) {
    return withTransaction(async (client) => {
      const stu = (await client.query('SELECT * FROM student_profiles WHERE id = $1 AND is_deleted = FALSE', [payload.studentId])).rows[0];
      if (!stu) throw ApiError.notFound('Student not found');

      const curEnr = (
        await client.query(
          `SELECT * FROM student_enrollments
           WHERE student_id = $1 AND ($2::int IS NULL OR academic_year_id = $2)
             AND LOWER(COALESCE(status,'active')) = 'active'
           ORDER BY academic_year_id DESC LIMIT 1`,
          [stu.id, payload.academicYearId || null]
        )
      ).rows[0];
      if (!curEnr) throw ApiError.badRequest('Student has no active enrollment to transfer');

      if (payload.transferType !== 'EXTERNAL_INSTITUTION' && payload.targetSectionId) {
        const tSec = (
          await client.query(
            `SELECT s.*, COALESCE(sc.maximum_capacity, s.max_capacity, 60) AS maximum_capacity
             FROM sections s LEFT JOIN section_configurations sc ON sc.section_id = s.id
             WHERE s.id = $1 AND COALESCE(s.is_deleted, FALSE) = FALSE`,
            [payload.targetSectionId]
          )
        ).rows[0];
        if (!tSec || !tSec.is_active) throw ApiError.badRequest('Target section is inactive or invalid');
        const cnt = (
          await client.query("SELECT COUNT(*)::int AS cnt FROM student_enrollments WHERE section_id = $1 AND LOWER(COALESCE(status,'active')) = 'active'", [tSec.id])
        ).rows[0].cnt;
        if (cnt >= Number(tSec.maximum_capacity)) {
          throw ApiError.conflict(`Target section is already full (${cnt}/${tSec.maximum_capacity})`, 'TARGET_SECTION_FULL');
        }
      }

      const executeNow = Boolean(payload.autoApprove);
      const reqIns = await client.query(
        `INSERT INTO student_transfer_requests (
           student_id, transfer_type, current_academic_year_id,
           current_branch_id, current_year_id, current_section_id,
           target_branch_id, target_year_id, target_section_id, target_institution,
           previous_roll_number, reason, status, requested_by
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *`,
        [
          stu.id,
          payload.transferType,
          curEnr.academic_year_id,
          curEnr.branch_id,
          curEnr.year_id,
          curEnr.section_id,
          payload.targetBranchId || null,
          payload.targetYearId || curEnr.year_id,
          payload.targetSectionId || null,
          payload.targetInstitution || null,
          curEnr.roll_number || null,
          payload.reason,
          executeNow ? 'approved' : 'pending',
          actor?.id || null,
        ]
      );
      const request = reqIns.rows[0];

      if (executeNow) {
        return this._finalizeTransferTx(client, { request, curEnr, stu, actor, remarks: payload.remarks });
      }
      invalidateStudentCaches();
      return { request, executed: false };
    });
  },

  async reviewTransferRequest(requestId, action, { remarks = '' } = {}, actor) {
    return withTransaction(async (client) => {
      const reqRes = await client.query('SELECT * FROM student_transfer_requests WHERE id = $1 FOR UPDATE', [Number(requestId)]);
      if (!reqRes.rows.length) throw ApiError.notFound('Transfer request not found');
      const request = reqRes.rows[0];
      if (String(request.status).toLowerCase() !== 'pending') {
        throw ApiError.badRequest(`Transfer request already "${request.status}"`);
      }

      const cleanAction = String(action).toLowerCase() === 'approved' ? 'approved' : 'rejected';
      await client.query(
        'UPDATE student_transfer_requests SET status = $2, reviewed_by = $3, reviewed_at = CURRENT_TIMESTAMP, review_remarks = $4 WHERE id = $1',
        [request.id, cleanAction, actor?.id || null, remarks]
      );

      if (cleanAction === 'rejected') {
        invalidateStudentCaches();
        return { request: { ...request, status: 'rejected' }, executed: false };
      }

      const curEnr = (
        await client.query(
          "SELECT * FROM student_enrollments WHERE student_id = $1 AND academic_year_id = $2 AND LOWER(COALESCE(status,'active')) = 'active'",
          [request.student_id, request.current_academic_year_id]
        )
      ).rows[0];
      if (!curEnr) throw ApiError.conflict('Student active enrollment no longer present');

      const stu = (await client.query('SELECT * FROM student_profiles WHERE id = $1', [request.student_id])).rows[0];
      return this._finalizeTransferTx(client, { request, curEnr, stu, actor, remarks });
    });
  },

  async _finalizeTransferTx(client, { request, curEnr, stu, actor, remarks = '' }) {
    // Never delete historical enrollment/attendance/marks!
    await client.query(
      "UPDATE student_enrollments SET status = 'transferred', ended_at = CURRENT_TIMESTAMP WHERE id = $1",
      [curEnr.id]
    );

    let newRoll = null;
    if (request.transfer_type === 'EXTERNAL_INSTITUTION') {
      await client.query("UPDATE student_profiles SET status = 'Transferred', updated_by = $2 WHERE id = $1", [stu.id, actor?.id || null]);
      await client.query(
        "INSERT INTO student_status_history (student_id, previous_status, new_status, reason, changed_by, remarks) VALUES ($1,$2,'Transferred',$3,$4,$5)",
        [stu.id, stu.status, request.reason, actor?.id || null, request.target_institution || 'External transfer']
      );
    } else if (request.target_section_id) {
      const tSec = (
        await client.query('SELECT s.*, b.code AS branch_code FROM sections s JOIN branches b ON b.id = s.branch_id WHERE s.id = $1', [
          request.target_section_id,
        ])
      ).rows[0];
      if (tSec) {
        newRoll = await generateNextRollNumberTx(client, { section: tSec, academicYearId: curEnr.academic_year_id });
      }
      await client.query(
        `INSERT INTO student_enrollments (
           institution_id, student_id, academic_year_id, year_id, branch_id, section_id,
           roll_number, enrollment_date, status, allocated_by, remarks
         ) VALUES (1,$1,$2,$3,$4,$5,$6,CURRENT_DATE,'active',$7,$8)`,
        [
          stu.id,
          curEnr.academic_year_id,
          request.target_year_id || curEnr.year_id,
          request.target_branch_id || curEnr.branch_id,
          request.target_section_id,
          newRoll,
          actor?.id || null,
          `Transfer approved: ${request.reason}`,
        ]
      );
    }

    await client.query(
      `INSERT INTO student_transfer_history (
         transfer_request_id, student_id, transfer_type, from_branch_id, to_branch_id,
         from_section_id, to_section_id, effective_date, approved_by,
         academic_year_id, previous_roll_number, new_roll_number, transfer_reason, requested_by, approval_status
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,CURRENT_DATE,$8,$9,$10,$11,$12,$13,'APPROVED')`,
      [
        request.id,
        stu.id,
        request.transfer_type,
        curEnr.branch_id,
        request.target_branch_id || null,
        curEnr.section_id,
        request.target_section_id || null,
        actor?.id || null,
        curEnr.academic_year_id,
        curEnr.roll_number || null,
        newRoll,
        request.reason,
        request.requested_by || actor?.id || null,
      ]
    );

    await client.query(
      `INSERT INTO student_audit_logs (actor_id, actor_role, action, student_id, previous_value, new_value, reason)
       VALUES ($1,$2,'STUDENT_TRANSFERRED',$3,$4,$5,$6)`,
      [
        actor?.id || null,
        actor?.role || 'chairman',
        stu.id,
        JSON.stringify({ branchId: curEnr.branch_id, sectionId: curEnr.section_id }),
        JSON.stringify({ type: request.transfer_type, branchId: request.target_branch_id, sectionId: request.target_section_id, newRoll }),
        remarks || request.reason,
      ]
    );

    invalidateStudentCaches();
    return { request, newRoll, executed: true };
  },

  // ------------------ Status Management ------------------
  async updateStudentStatus(studentId, payload, actor) {
    const result = await withTransaction(async (client) => {
      const stu = (await client.query('SELECT * FROM student_profiles WHERE id = $1 AND is_deleted = FALSE FOR UPDATE', [studentId])).rows[0];
      if (!stu) throw ApiError.notFound('Student not found');

      const prevStatus = stu.status;
      await client.query('UPDATE student_profiles SET status = $2, updated_by = $3 WHERE id = $1', [
        studentId,
        payload.newStatus,
        actor?.id || null,
      ]);

      await client.query(
        `INSERT INTO student_status_history (student_id, previous_status, new_status, reason, changed_by, effective_date, remarks)
         VALUES ($1,$2,$3,$4,$5,COALESCE($6::date, CURRENT_DATE),$7)`,
        [studentId, prevStatus, payload.newStatus, payload.reason, actor?.id || null, payload.effectiveDate || null, payload.remarks || null]
      );

      // Policy sync: Restrict portal login when Suspended / Discontinued / Transferred
      const restrictLogin = ['Suspended', 'Discontinued', 'Transferred'].includes(payload.newStatus);
      const targetUserId =
        stu.user_id ||
        (await client.query('SELECT user_id FROM student_account_links WHERE student_id = $1 LIMIT 1', [studentId])).rows[0]?.user_id ||
        null;
      if (targetUserId) {
        const uUpd = await client.query('UPDATE users SET is_active = $2 WHERE id = $1 RETURNING id, is_active', [targetUserId, !restrictLogin]);
        await client.query(
          `UPDATE student_account_links SET portal_access_status = $2, suspended_reason = $3 WHERE student_id = $1`,
          [studentId, restrictLogin ? 'suspended' : 'active', restrictLogin ? payload.reason : null]
        );
        if (!uUpd.rows.length) {
          throw ApiError.internal(`Linked user account ${targetUserId} could not be updated`);
        }
      }

      await client.query(
        `INSERT INTO student_audit_logs (actor_id, actor_role, action, student_id, previous_value, new_value, reason)
         VALUES ($1,$2,'STUDENT_STATUS_CHANGED',$3,$4,$5,$6)`,
        [actor?.id || null, actor?.role || 'chairman', studentId, JSON.stringify({ status: prevStatus }), JSON.stringify({ status: payload.newStatus }), payload.reason]
      );

      invalidateStudentCaches();
      return { stu, studentId, previousStatus: prevStatus, newStatus: payload.newStatus };
    });

    if (result.stu.personal_email || result.stu.college_email) {
      const to = result.stu.personal_email || result.stu.college_email;
      const emailRes = await sendTransactionalEmail({
        to,
        subject: `Student Enrollment Status Updated: ${payload.newStatus}`,
        textContent: `Hello ${result.stu.first_name}, your enrollment status is now "${payload.newStatus}". Reason: ${payload.reason}`,
      });
      await query(
        `INSERT INTO email_dispatch_logs (recipient_group, recipient_count, recipients_list, subject, status, provider_message_id, error_message, sent_by)
         VALUES ('student_status', 1, $1, $2, $3, $4, $5, $6)`,
        [JSON.stringify([to]), `Student Enrollment Status Updated: ${payload.newStatus}`, emailRes.success ? 'sent' : 'failed', emailRes.messageId || null, emailRes.error || null, actor?.id || null]
      ).catch(() => {});
    }

    return { studentId: result.studentId, previousStatus: result.previousStatus, newStatus: result.newStatus };
  },

  // ------------------ Reports & Global Activity ------------------
  async generateReport(reportType = 'complete_list', { academicYearId = null, branchId = null, sectionId = null } = {}) {
    const params = [
      academicYearId ? Number(academicYearId) : null,
      branchId ? Number(branchId) : null,
      sectionId ? Number(sectionId) : null,
    ];

    const baseSelect = `
      SELECT sp.admission_number, sp.first_name, sp.last_name, sp.gender, sp.primary_phone,
             sp.personal_email, sp.college_email, sp.status, sp.admission_date,
             ay.name AS academic_year, b.code AS branch, s.name AS section,
             se.year_id AS study_year, se.roll_number,
             pp.guardian_name, pp.guardian_phone
      FROM student_profiles sp
      LEFT JOIN student_enrollments se ON se.student_id = sp.id AND LOWER(COALESCE(se.status,'active')) = 'active'
      LEFT JOIN academic_years ay ON ay.id = se.academic_year_id
      LEFT JOIN branches b ON b.id = se.branch_id
      LEFT JOIN sections s ON s.id = se.section_id
      LEFT JOIN LATERAL (
        SELECT pp2.guardian_name, pp2.guardian_phone FROM parent_student_links psl
        JOIN parent_profiles pp2 ON pp2.id = psl.parent_id WHERE psl.student_id = sp.id LIMIT 1
      ) pp ON TRUE
      WHERE sp.is_deleted = FALSE
        AND ($1::int IS NULL OR se.academic_year_id = $1)
        AND ($2::int IS NULL OR se.branch_id = $2)
        AND ($3::int IS NULL OR se.section_id = $3)
    `;

    switch (reportType) {
      case 'missing_documents': {
        const res = await query(
          `${baseSelect} AND NOT EXISTS (SELECT 1 FROM student_documents sd WHERE sd.student_id = sp.id AND LOWER(sd.verification_status) = 'verified') ORDER BY sp.admission_number`,
          params
        );
        return res.rows;
      }
      case 'without_login': {
        const res = await query(`${baseSelect} AND sp.user_id IS NULL ORDER BY sp.admission_number`, params);
        return res.rows;
      }
      case 'promotions': {
        const res = await query(
          `SELECT spr.*, spb.batch_code, sp.admission_number, sp.first_name, sp.last_name
           FROM student_progression_records spr
           JOIN student_progression_batches spb ON spb.id = spr.batch_id
           JOIN student_profiles sp ON sp.id = spr.student_id
           ORDER BY spr.created_at DESC LIMIT 250`
        );
        return res.rows;
      }
      case 'transfers': {
        const res = await query(
          `SELECT sth.*, sp.admission_number, sp.first_name, sp.last_name
           FROM student_transfer_history sth
           JOIN student_profiles sp ON sp.id = sth.student_id
           ORDER BY sth.created_at DESC LIMIT 250`
        );
        return res.rows;
      }
      case 'inactive_or_status': {
        const res = await query(`${baseSelect} AND LOWER(sp.status) <> 'active' ORDER BY sp.status, sp.first_name`, params);
        return res.rows;
      }
      default: {
        const res = await query(`${baseSelect} ORDER BY b.display_order ASC NULLS LAST, se.roll_number ASC NULLS LAST, sp.first_name ASC`, params);
        return res.rows;
      }
    }
  },

  async listGlobalActivity({ studentId = null, limit = 100 } = {}) {
    const res = await query(
      `SELECT sal.*, sp.admission_number, sp.first_name, sp.last_name
       FROM student_audit_logs sal
       LEFT JOIN student_profiles sp ON sp.id = sal.student_id
       WHERE ($1::uuid IS NULL OR sal.student_id = $1)
       ORDER BY sal.created_at DESC
       LIMIT $2`,
      [studentId || null, Math.min(250, Number(limit) || 100)]
    );
    return res.rows;
  },
};
