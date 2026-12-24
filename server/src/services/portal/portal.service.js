import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { AuditRepository } from '../../repositories/index.js';
import { ROLES } from '../../config/roles.js';
import {
  assertActiveUserAccount,
  assertActorCanAccessStudentPortal,
  getVerifiedLinkedChildren,
  resolveStudentForUser,
} from '../../middleware/portalAccess.middleware.js';
import { EDITABLE_STUDENT_FIELDS } from '../../validators/portal.schemas.js';
import { AttendanceWorkflowService } from '../attendance/attendanceWorkflow.service.js';
import { TimetableWorkflowService } from '../timetable/timetableWorkflow.service.js';
import { PaymentLedgerService } from '../fee/paymentLedger.service.js';

export const PortalService = {
  async logPortalActivity({ userId, userRole, studentId = null, action, module = 'PORTAL', metadata = {}, req = null }) {
    await query(
      `INSERT INTO portal_activity_logs (user_id, user_role, student_id, action, module, metadata, ip_address, user_agent)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [
        userId,
        userRole || 'student',
        studentId || null,
        action,
        module,
        JSON.stringify(metadata || {}),
        req?.ip || null,
        req?.get?.('user-agent') || null,
      ]
    ).catch(() => {});
  },

  /**
   * Builds strictly database-derived real-time dashboard metrics for a validated studentId.
   * Returns explicit unavailable/empty states instead of fabricated numbers.
   */
  async buildStudentDashboardMetrics(studentId, viewerUserId) {
    const profileRes = await query(
      `SELECT sp.*, u.email AS account_email, u.is_active AS portal_user_active,
              CASE WHEN u.is_active = TRUE AND COALESCE(u.is_deleted, FALSE) = FALSE THEN 'active' ELSE 'disabled' END AS account_status,
              se.id AS enrollment_id, se.academic_year_id, se.branch_id, se.year_id, se.section_id, se.roll_number AS enrollment_roll_number,
              ay.name AS academic_year_name, b.code AS branch_code, b.name AS branch_name,
              y.name AS year_name, sec.code AS section_code, sec.name AS section_name
       FROM student_profiles sp
       LEFT JOIN users u ON u.id = sp.user_id
       LEFT JOIN student_enrollments se ON se.student_id = sp.id AND LOWER(COALESCE(se.status,'active')) IN ('active','enrolled')
       LEFT JOIN academic_years ay ON ay.id = se.academic_year_id
       LEFT JOIN branches b ON b.id = se.branch_id
       LEFT JOIN years y ON y.id = se.year_id
       LEFT JOIN sections sec ON sec.id = se.section_id
       WHERE sp.id = $1 AND sp.is_deleted = FALSE
       ORDER BY se.created_at DESC NULLS LAST LIMIT 1`,
      [studentId]
    );
    const student = profileRes.rows[0];
    if (!student) throw ApiError.notFound('Student record not found');

    const secId = student.section_id || null;
    const brId = student.branch_id || null;
    const ayId = student.academic_year_id || null;
    const todayIso = new Date().toISOString().slice(0, 10);

    // Execute canonical cross-module queries in parallel
    const [
      classTeacherRes,
      attSummaryRes,
      timetableRes,
      examsRes,
      resultsRes,
      homeworkRes,
      feesRes,
      notifRes,
      eventsRes,
      libraryRes,
      transportRes,
      docsCountRes,
    ] = await Promise.all([
      secId
        ? query(
            `SELECT TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS full_name, fp.employee_code, fp.official_email
             FROM section_teacher_assignments sta
             JOIN faculty_profiles fp ON fp.id = sta.faculty_id
             WHERE sta.section_id = $1 AND UPPER(COALESCE(sta.status,'ACTIVE')) = 'ACTIVE'
             ORDER BY sta.created_at DESC LIMIT 1`,
            [secId]
          ).catch(() => ({ rows: [] }))
        : Promise.resolve({ rows: [] }),
      AttendanceWorkflowService.getStudentFullHistory(student.id, { id: viewerUserId, role: 'chairman' }).catch(() => null),
      secId && ayId
        ? TimetableWorkflowService.queryScheduleEntries({
            academicYearId: ayId,
            sectionId: secId,
            publishedOnly: true,
            effectiveDate: todayIso,
          }).catch(() => [])
        : Promise.resolve([]),
      query(
        `SELECT DISTINCT e.id, e.title, e.exam_type, e.start_date, e.end_date, e.schedule_published
         FROM examinations e
         WHERE COALESCE(e.is_archived, FALSE) = FALSE
           AND (e.schedule_published = TRUE OR UPPER(COALESCE(e.status,'')) IN ('SCHEDULED','PUBLISHED','ONGOING'))
           AND (e.end_date >= CURRENT_DATE OR e.start_date >= CURRENT_DATE)
         ORDER BY e.start_date ASC LIMIT 5`
      ).catch(() => ({ rows: [] })),
      query(
        `SELECT ser.id, ser.examination_id, e.title AS examination_title, ser.percentage, ser.grade,
                ser.result_status, ser.total_marks_obtained, ser.total_max_marks, e.published_at
         FROM student_exam_results ser
         JOIN examinations e ON e.id = ser.examination_id
         WHERE ser.student_id = $1
           AND (e.results_published = TRUE OR e.is_published = TRUE)
         ORDER BY COALESCE(e.published_at, ser.created_at) DESC LIMIT 5`,
        [student.id]
      ).catch(() => ({ rows: [] })),
      secId
        ? query(
            `SELECT fh.id, fh.title, fh.item_kind, fh.due_at, fh.max_marks, sub.name AS subject_name,
                    shs.id AS submission_id, COALESCE(shs.submission_status, 'NOT_STARTED') AS submission_status,
                    shs.marks_obtained, shs.evaluated_at
             FROM faculty_homework fh
             LEFT JOIN subjects sub ON sub.id = fh.subject_id
             LEFT JOIN student_homework_submissions shs ON shs.homework_id = fh.id AND shs.student_id = $1
             WHERE fh.status = 'published'
               AND (fh.scheduled_publish_at IS NULL OR fh.scheduled_publish_at <= CURRENT_TIMESTAMP)
               AND (fh.section_id = $2 OR EXISTS (SELECT 1 FROM homework_targets ht WHERE ht.homework_id = fh.id AND (ht.section_id = $2 OR ht.student_id = $1)))
             ORDER BY fh.due_at ASC NULLS LAST LIMIT 15`,
            [student.id, secId]
          ).catch(() => ({ rows: [] }))
        : Promise.resolve({ rows: [] }),
      PaymentLedgerService.getStudentFinancialPortal({ id: viewerUserId, role: 'chairman' }, student.id).catch(() => null),
      query(
        `SELECT id, title, message, notification_type, action_url, is_read, created_at
         FROM notifications WHERE user_id = $1
         ORDER BY created_at DESC LIMIT 8`,
        [viewerUserId]
      ).catch(() => ({ rows: [] })),
      query(
        `SELECT id, title, category, venue, start_date, end_date
         FROM events
         WHERE COALESCE(is_public, TRUE) = TRUE AND end_date >= CURRENT_DATE
         ORDER BY start_date ASC LIMIT 5`
      ).catch(() => ({ rows: [] })),
      query(
        `SELECT lm.id AS membership_id, lm.status AS membership_status,
                COUNT(ll.id) FILTER (WHERE ll.status IN ('issued','overdue'))::int AS active_issued_count,
                COUNT(ll.id) FILTER (WHERE ll.status = 'overdue' OR (ll.status = 'issued' AND ll.due_date < CURRENT_DATE))::int AS overdue_count,
                COALESCE((SELECT SUM(lf.balance_due) FROM library_fines lf WHERE lf.membership_id = lm.id AND lf.status IN ('unpaid','partial')), 0)::numeric(10,2) AS unpaid_fines
         FROM library_memberships lm
         LEFT JOIN library_loans ll ON ll.membership_id = lm.id
         WHERE lm.student_id = $1
         GROUP BY lm.id LIMIT 1`,
        [student.id]
      ).catch(() => ({ rows: [] })),
      query(
        `SELECT tsa.id, tsa.status, tr.route_name, tr.route_code, trs.stop_name, tv.vehicle_number
         FROM transport_student_assignments tsa
         LEFT JOIN transport_routes tr ON tr.id = tsa.route_id
         LEFT JOIN transport_route_stops trs ON trs.id = tsa.stop_id
         LEFT JOIN transport_vehicles tv ON tv.id = tsa.vehicle_id
         WHERE tsa.student_id = $1 AND LOWER(COALESCE(tsa.status,'active')) = 'active'
         LIMIT 1`,
        [student.id]
      ).catch(() => ({ rows: [] })),
      query('SELECT COUNT(*)::int AS cnt FROM student_documents WHERE student_id = $1', [student.id]).catch(() => ({ rows: [{ cnt: 0 }] })),
    ]);

    // Compute Today's ISO day (1=Mon..7=Sun) and filter published weekly slots for today
    const jsDay = new Date().getDay();
    const isoDay = jsDay === 0 ? 7 : jsDay;
    const todayClasses = (timetableRes || []).filter((e) => Number(e.day_of_week) === isoDay);
    const nowTime = new Date().toTimeString().slice(0, 8);
    const currentOrNextClass =
      todayClasses.find((c) => String(c.end_time || '00:00:00') >= nowTime) || todayClasses[0] || null;

    const hwRows = homeworkRes.rows || [];
    const pendingAssignments = hwRows.filter((h) => !h.submission_id || h.submission_status === 'NOT_STARTED' || h.submission_status === 'DRAFT' || h.submission_status === 'RESUBMIT');
    const upcomingDeadlines = pendingAssignments.slice(0, 5);

    const acc = feesRes?.account || null;
    const upcomingInstallments = (feesRes?.installments || []).filter((i) => Number(i.balance_amount || 0) > 0).slice(0, 4);

    return {
      student: {
        id: student.id,
        admissionNumber: student.admission_number,
        rollNumber: student.enrollment_roll_number || student.roll_number || null,
        fullName: `${student.first_name || ''} ${student.last_name || ''}`.trim(),
        firstName: student.first_name,
        lastName: student.last_name,
        photoUrl: student.profile_photo_url || null,
        academicYearId: ayId,
        academicYearName: student.academic_year_name || null,
        branchId: brId,
        branchCode: student.branch_code || null,
        branchName: student.branch_name || null,
        yearId: student.year_id || null,
        yearName: student.year_name || null,
        sectionId: secId,
        sectionCode: student.section_code || null,
        sectionName: student.section_name || null,
        status: student.status,
      },
      todayDate: todayIso,
      classTeacher: classTeacherRes.rows[0] || null,
      timetable: {
        todayClasses,
        currentOrNextClass,
        weeklySlotCount: (timetableRes || []).length,
      },
      attendance: attSummaryRes
        ? {
            percentage: attSummaryRes.overallMetrics?.percentage ?? null,
            presentCount: attSummaryRes.overallMetrics?.presentCount ?? 0,
            absentCount: attSummaryRes.overallMetrics?.absentCount ?? 0,
            lateCount: attSummaryRes.overallMetrics?.lateCount ?? 0,
            totalConducted: attSummaryRes.overallMetrics?.totalSessions ?? 0,
            approvedLeavesCount: (attSummaryRes.leaves || []).filter((l) => String(l.status).toUpperCase() === 'APPROVED').length,
            isBelowThreshold:
              attSummaryRes.overallMetrics?.percentage != null &&
              Number(attSummaryRes.overallMetrics.percentage) < 75,
            subjectBreakdown: attSummaryRes.subjectWise || [],
            formulaDescription: '(Present + Late Sessions / Total Conducted Academic Sessions) × 100 — Pending leaves do not credit attendance.',
          }
        : { percentage: null, presentCount: 0, absentCount: 0, lateCount: 0, totalConducted: 0, approvedLeavesCount: 0, isBelowThreshold: false, subjectBreakdown: [], unavailable: true },
      examinations: {
        upcoming: examsRes.rows || [],
        recentPublishedResults: resultsRes.rows || [],
      },
      assignments: {
        totalCount: hwRows.length,
        pendingCount: pendingAssignments.length,
        pendingItems: pendingAssignments.slice(0, 8),
        upcomingDeadlines,
      },
      fees: acc
        ? {
            netPayable: Number(acc.net_payable || 0),
            totalPaid: Number(acc.total_paid || 0),
            balanceDue: Number(acc.balance_due || 0),
            paymentStatus: acc.payment_status || acc.status,
            upcomingInstallments,
          }
        : { configured: false, balanceDue: null, upcomingInstallments: [] },
      notifications: {
        unreadCount: (notifRes.rows || []).filter((n) => !n.is_read).length,
        recent: notifRes.rows || [],
      },
      upcomingEvents: eventsRes.rows || [],
      library: libraryRes.rows[0] || { available: true, hasMembership: false, active_issued_count: 0, overdue_count: 0, unpaid_fines: 0 },
      documentsCount: docsCountRes.rows[0]?.cnt ?? 0,
      transport: transportRes.rows[0]
        ? { configured: true, assigned: true, ...transportRes.rows[0], liveTrackingAvailable: false }
        : { configured: true, assigned: false, liveTrackingAvailable: false },
    };
  },

  async getStudentPortalDashboard(actor) {
    await assertActiveUserAccount(actor?.id);
    const own = await resolveStudentForUser(actor.id);
    if (!own) throw ApiError.notFound('Student profile not found for this user');
    return this.buildStudentDashboardMetrics(own.id, actor.id);
  },

  async getParentPortalDashboard(actor, requestedStudentId = null) {
    await assertActiveUserAccount(actor?.id);
    const parentProfile = (await query('SELECT id, father_name, mother_name, guardian_name, guardian_phone, address FROM parent_profiles WHERE user_id = $1 LIMIT 1', [actor.id])).rows[0] || null;
    const children = await getVerifiedLinkedChildren(actor.id);
    if (!children.length) {
      throw ApiError.forbidden('No verified linked children are assigned to your parent account', 'NO_VERIFIED_CHILDREN');
    }

    const targetId = requestedStudentId ? await assertActorCanAccessStudentPortal(actor, requestedStudentId) : children[0].id;
    const [activeDashboard, notifRes] = await Promise.all([
      this.buildStudentDashboardMetrics(targetId, actor.id),
      query('SELECT id, title, message, notification_type, action_url, is_read, created_at FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 10', [actor.id]).catch(() => ({ rows: [] })),
    ]);

    const alerts = [];
    if (activeDashboard.attendance?.isBelowThreshold) {
      alerts.push({
        type: 'ATTENDANCE_SHORTAGE',
        severity: Number(activeDashboard.attendance.percentage) < 65 ? 'CRITICAL' : 'WARNING',
        message: `${activeDashboard.student.fullName}'s attendance is ${activeDashboard.attendance.percentage}% (below 75%).`,
        actionUrl: '/dashboard/parent/attendance',
      });
    }
    if (Number(activeDashboard.fees?.balanceDue || 0) > 0) {
      alerts.push({
        type: 'FEE_DUE',
        severity: 'WARNING',
        message: `Outstanding fee balance of ₹${Number(activeDashboard.fees.balanceDue).toLocaleString('en-IN')}.`,
        actionUrl: '/dashboard/parent/fees',
      });
    }
    if (Number(activeDashboard.library?.overdue_count || 0) > 0) {
      alerts.push({
        type: 'LIBRARY_OVERDUE',
        severity: 'WARNING',
        message: `${activeDashboard.library.overdue_count} overdue library book(s) require return.`,
        actionUrl: '/dashboard/parent/library',
      });
    }

    return {
      parentProfile,
      children: children.map((c) => ({
        id: c.id,
        fullName: `${c.first_name || ''} ${c.last_name || ''}`.trim(),
        admissionNumber: c.admission_number,
        rollNumber: c.roll_number || null,
        branchCode: c.branch_code || null,
        branchName: c.branch_name || null,
        yearName: c.year_name || null,
        sectionCode: c.section_code || null,
        relationshipType: c.relationship_type,
        isPrimaryContact: Boolean(c.is_primary_contact),
      })),
      activeStudentId: targetId,
      activeDashboard,
      parentAlerts: alerts,
      parentNotifications: notifRes.rows || [],
    };
  },

  async getStudentAcademicOverview(actor, requestedStudentId = null) {
    const studentId = await assertActorCanAccessStudentPortal(actor, requestedStudentId);
    const dash = await this.buildStudentDashboardMetrics(studentId, actor.id);
    const { branchId, sectionId, academicYearId } = dash.student;

    const [subjectsRes, calendarRes] = await Promise.all([
      query(
        `SELECT sub.id, sub.code, sub.name, sub.weekly_hours, sub.is_practical,
                COALESCE(
                  (SELECT STRING_AGG(DISTINCT TRIM(CONCAT(fp.first_name,' ',fp.last_name)), ', ')
                   FROM timetable_schedule_entries tse
                   JOIN faculty_profiles fp ON fp.id = tse.faculty_id
                   WHERE tse.section_id = $2 AND tse.subject_id = sub.id AND UPPER(COALESCE(tse.status,'ACTIVE')) IN ('SCHEDULED','ACTIVE','PUBLISHED')),
                  'Assigned via Timetable'
                ) AS assigned_teachers
         FROM subjects sub
         WHERE sub.is_active = TRUE AND ($1::int IS NULL OR sub.branch_id = $1)
         ORDER BY sub.name ASC`,
        [branchId, sectionId]
      ).catch(() => ({ rows: [] })),
      query(
        `SELECT id, holiday_name, start_date, end_date, day_category, suspend_normal_timetable
         FROM college_holidays
         WHERE COALESCE(is_active, TRUE) = TRUE AND ($1::int IS NULL OR academic_year_id IS NULL OR academic_year_id = $1)
         ORDER BY start_date ASC LIMIT 30`,
        [academicYearId]
      ).catch(() => ({ rows: [] })),
    ]);

    return {
      student: dash.student,
      classTeacher: dash.classTeacher,
      subjects: subjectsRes.rows,
      calendarEvents: calendarRes.rows,
      recentPublishedResults: dash.examinations.recentPublishedResults,
      attendance: dash.attendance,
    };
  },

  async getPortalProfileWorkspace(actor, requestedStudentId = null) {
    const studentId = await assertActorCanAccessStudentPortal(actor, requestedStudentId);
    const [stuRes, guardsRes, docsRes, reqsRes, histRes] = await Promise.all([
      query(
        `SELECT sp.*, se.roll_number AS enrollment_roll_number, se.academic_year_id, se.branch_id, se.year_id, se.section_id,
                ay.name AS academic_year_name, b.code AS branch_code, b.name AS branch_name,
                y.name AS year_name, sec.code AS section_code, sec.name AS section_name
         FROM student_profiles sp
         LEFT JOIN student_enrollments se ON se.student_id = sp.id AND LOWER(COALESCE(se.status,'active')) IN ('active','enrolled')
         LEFT JOIN academic_years ay ON ay.id = se.academic_year_id
         LEFT JOIN branches b ON b.id = se.branch_id
         LEFT JOIN years y ON y.id = se.year_id
         LEFT JOIN sections sec ON sec.id = se.section_id
         WHERE sp.id = $1 LIMIT 1`,
        [studentId]
      ),
      query(
        `SELECT psl.relationship_type, psl.is_primary_contact, COALESCE(psl.verification_status,'verified') AS verification_status,
                pp.father_name, pp.father_phone, pp.mother_name, pp.mother_phone, pp.guardian_name, pp.guardian_phone, pp.address
         FROM parent_student_links psl
         JOIN parent_profiles pp ON pp.id = psl.parent_id
         WHERE psl.student_id = $1`,
        [studentId]
      ).catch(() => ({ rows: [] })),
      query('SELECT * FROM student_documents WHERE student_id = $1 ORDER BY uploaded_at DESC', [studentId]).catch(() => ({ rows: [] })),
      query(
        `SELECT spcr.*, COALESCE(u.email,'Portal User') AS requester_email, COALESCE(ru.email,'') AS reviewer_email
         FROM student_profile_change_requests spcr
         LEFT JOIN users u ON u.id = spcr.requested_by_user_id
         LEFT JOIN users ru ON ru.id = spcr.reviewed_by
         WHERE spcr.student_id = $1 ORDER BY spcr.created_at DESC LIMIT 50`,
        [studentId]
      ),
      query(
        `SELECT * FROM student_profile_change_history WHERE student_id = $1 ORDER BY created_at DESC LIMIT 50`,
        [studentId]
      ),
    ]);

    return {
      student: stuRes.rows[0] || null,
      guardians: guardsRes.rows || [],
      documents: docsRes.rows || [],
      editableFields: EDITABLE_STUDENT_FIELDS,
      lockedOfficialFields: ['admission_number', 'roll_number', 'first_name', 'last_name', 'date_of_birth', 'branch_id', 'year_id', 'section_id', 'status'],
      changeRequests: reqsRes.rows || [],
      changeHistory: histRes.rows || [],
    };
  },

  async submitProfileChangeRequest(actor, payload) {
    const studentId = await assertActorCanAccessStudentPortal(actor, payload.studentId || null);
    const current = (await query('SELECT * FROM student_profiles WHERE id = $1 AND is_deleted = FALSE', [studentId])).rows[0];
    if (!current) throw ApiError.notFound('Student record not found');

    const prevVals = {};
    for (const key of Object.keys(payload.proposedChanges)) {
      prevVals[key] = current[key] ?? null;
    }

    return withTransaction(async (client) => {
      const ins = (
        await client.query(
          `INSERT INTO student_profile_change_requests (
             student_id, requested_by_user_id, requested_by_role, field_category,
             proposed_changes, previous_values, reason, status
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,'SUBMITTED') RETURNING *`,
          [
            studentId,
            actor.id,
            actor.role || 'student',
            payload.fieldCategory,
            JSON.stringify(payload.proposedChanges),
            JSON.stringify(prevVals),
            payload.reason,
          ]
        )
      ).rows[0];

      await client.query(
        `INSERT INTO student_profile_change_history (
           change_request_id, student_id, action, actor_id, actor_role, previous_values, new_values, comments
         ) VALUES ($1,$2,'SUBMITTED',$3,$4,$5,$6,$7)`,
        [ins.id, studentId, actor.id, actor.role || 'student', JSON.stringify(prevVals), JSON.stringify(payload.proposedChanges), payload.reason]
      );
      return ins;
    });
  },

  async listAllProfileChangeRequests({ status = null } = {}) {
    return (
      await query(
        `SELECT spcr.*, sp.admission_number, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS student_name,
                COALESCE(u.email,'Portal User') AS requester_email
         FROM student_profile_change_requests spcr
         JOIN student_profiles sp ON sp.id = spcr.student_id
         LEFT JOIN users u ON u.id = spcr.requested_by_user_id
         WHERE ($1::text IS NULL OR UPPER(spcr.status) = UPPER($1))
         ORDER BY spcr.created_at DESC LIMIT 100`,
        [status || null]
      )
    ).rows;
  },

  async reviewProfileChangeRequest(actor, requestId, { action, comments = '' }) {
    const role = String(actor?.role || '').toLowerCase();
    if (![ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL].includes(role)) {
      throw ApiError.forbidden('Only Principal or Chairman may approve/reject canonical student profile updates');
    }

    return withTransaction(async (client) => {
      const reqRow = (await client.query('SELECT * FROM student_profile_change_requests WHERE id = $1 FOR UPDATE', [requestId])).rows[0];
      if (!reqRow) throw ApiError.notFound('Profile change request not found');
      if (['APPROVED', 'REJECTED'].includes(reqRow.status)) {
        throw ApiError.conflict(`Request is already finalized (${reqRow.status})`);
      }

      if (action === 'APPROVED') {
        const changes = reqRow.proposed_changes || {};
        const updates = [];
        const vals = [reqRow.student_id];
        for (const [k, v] of Object.entries(changes)) {
          if (EDITABLE_STUDENT_FIELDS.includes(k)) {
            vals.push(v === undefined || v === null ? null : String(v));
            updates.push(`${k} = $${vals.length}`);
          }
        }
        if (updates.length) {
          updates.push('updated_at = CURRENT_TIMESTAMP');
          await client.query(`UPDATE student_profiles SET ${updates.join(', ')} WHERE id = $1`, vals);
        }
      }

      const upd = (
        await client.query(
          `UPDATE student_profile_change_requests
           SET status = $2, reviewed_by = $3, reviewed_at = CURRENT_TIMESTAMP, review_remarks = $4, updated_at = CURRENT_TIMESTAMP
           WHERE id = $1 RETURNING *`,
          [requestId, action, actor.id, comments || action]
        )
      ).rows[0];

      await client.query(
        `INSERT INTO student_profile_change_history (
           change_request_id, student_id, action, actor_id, actor_role, previous_values, new_values, comments
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [requestId, reqRow.student_id, action, actor.id, actor.role, JSON.stringify(reqRow.previous_values || {}), JSON.stringify(reqRow.proposed_changes || {}), comments || action]
      );

      await client.query(
        `INSERT INTO notifications (user_id, title, message, notification_type, action_url)
         VALUES ($1, $2, $3, 'PROFILE_CHANGE', '/dashboard/student/profile')`,
        [
          reqRow.requested_by_user_id,
          `Profile Correction ${action}`,
          `Your profile update request was marked ${action}${comments ? `: ${comments}` : '.'}`,
        ]
      ).catch(() => {});

      await AuditRepository.record({
        actorId: actor.id,
        actorRole: actor.role,
        module: 'PORTAL',
        action: `PROFILE_CHANGE_${action}`,
        entityType: 'student_profile_change_requests',
        entityId: requestId,
      }).catch(() => {});

      return upd;
    });
  },

  async getPortalSecurityAndActivity(actor) {
    await assertActiveUserAccount(actor.id);
    const [userRes, sessionsRes, auditRes, portalLogRes, prefsRes] = await Promise.all([
      query("SELECT id, email, is_active, CASE WHEN is_active = TRUE AND COALESCE(is_deleted, FALSE) = FALSE THEN 'active' ELSE 'disabled' END AS account_status, last_login_at, created_at FROM users WHERE id = $1", [actor.id]),
      query('SELECT COUNT(*)::int AS active_sessions FROM user_tokens WHERE user_id = $1 AND is_revoked = FALSE', [actor.id]).catch(() => ({ rows: [{ active_sessions: 1 }] })),
      query(
        `SELECT action, module, ip_address, user_agent, created_at
         FROM audit_logs WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20`,
        [actor.id]
      ).catch(() => ({ rows: [] })),
      query('SELECT * FROM portal_activity_logs WHERE user_id = $1 ORDER BY created_at DESC LIMIT 30', [actor.id]).catch(() => ({ rows: [] })),
      query('SELECT * FROM portal_notification_preferences WHERE user_id = $1 LIMIT 1', [actor.id]).catch(() => ({ rows: [] })),
    ]);

    return {
      account: userRes.rows[0] || null,
      activeSessionsCount: sessionsRes.rows[0]?.active_sessions ?? 1,
      loginAndAuditHistory: auditRes.rows || [],
      portalActivityLogs: portalLogRes.rows || [],
      preferences: prefsRes.rows[0] || {
        email_alerts: true,
        sms_alerts: true,
        attendance_alerts: true,
        fee_reminders: true,
        exam_alerts: true,
        assignment_alerts: true,
        circular_alerts: true,
        event_alerts: true,
        preferred_language: 'en',
      },
    };
  },

  async updatePortalPreferences(actor, payload) {
    await assertActiveUserAccount(actor.id);
    const res = await query(
      `INSERT INTO portal_notification_preferences (
         user_id, email_alerts, sms_alerts, attendance_alerts, fee_reminders,
         exam_alerts, assignment_alerts, circular_alerts, event_alerts, preferred_language, updated_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,CURRENT_TIMESTAMP)
       ON CONFLICT (user_id) DO UPDATE SET
         email_alerts = EXCLUDED.email_alerts,
         sms_alerts = EXCLUDED.sms_alerts,
         attendance_alerts = EXCLUDED.attendance_alerts,
         fee_reminders = EXCLUDED.fee_reminders,
         exam_alerts = EXCLUDED.exam_alerts,
         assignment_alerts = EXCLUDED.assignment_alerts,
         circular_alerts = EXCLUDED.circular_alerts,
         event_alerts = EXCLUDED.event_alerts,
         preferred_language = EXCLUDED.preferred_language,
         updated_at = CURRENT_TIMESTAMP
       RETURNING *`,
      [
        actor.id,
        payload.emailAlerts ?? true,
        payload.smsAlerts ?? true,
        payload.attendanceAlerts ?? true,
        payload.feeReminders ?? true,
        payload.examAlerts ?? true,
        payload.assignmentAlerts ?? true,
        payload.circularAlerts ?? true,
        payload.eventAlerts ?? true,
        payload.preferredLanguage || 'en',
      ]
    );
    return res.rows[0];
  },

  async revokeAllSessions(actor) {
    await assertActiveUserAccount(actor.id);
    await query('UPDATE user_tokens SET is_revoked = TRUE WHERE user_id = $1', [actor.id]).catch(() => {});
    await this.logPortalActivity({ userId: actor.id, userRole: actor.role, action: 'REVOKE_ALL_SESSIONS', module: 'SECURITY' });
    return { revoked: true };
  },

  async listPortalNotifications(actor, { category = '', unreadOnly = false } = {}) {
    await assertActiveUserAccount(actor.id);
    return (
      await query(
        `SELECT * FROM notifications
         WHERE user_id = $1
           AND ($2::text = '' OR LOWER(COALESCE(notification_type,'')) = LOWER($2))
           AND ($3::boolean = FALSE OR is_read = FALSE)
         ORDER BY created_at DESC LIMIT 100`,
        [actor.id, category || '', Boolean(unreadOnly)]
      )
    ).rows;
  },

  async markAllNotificationsRead(actor) {
    await assertActiveUserAccount(actor.id);
    await query('UPDATE notifications SET is_read = TRUE, read_at = CURRENT_TIMESTAMP WHERE user_id = $1 AND is_read = FALSE', [actor.id]);
    return { markedAllRead: true };
  },
};
