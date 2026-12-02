import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { sendTransactionalEmail } from '../email.service.js';
import { invalidateAttendanceCaches } from './attendanceMaster.service.js';

export const AttendanceWorkflowService = {
  // Enforce Student / Parent ownership strictly on backend
  async resolveAuthorizedStudentId(actor, requestedStudentId) {
    const role = String(actor?.role || '').toLowerCase();
    if (['chairman', 'super_admin', 'principal', 'faculty', 'admin_staff'].includes(role)) {
      return requestedStudentId;
    }
    if (role === 'student') {
      const own = (await query('SELECT id FROM student_profiles WHERE user_id = $1 AND is_deleted = FALSE LIMIT 1', [actor.id])).rows[0];
      if (!own || (requestedStudentId && own.id !== requestedStudentId)) {
        throw ApiError.forbidden('Students may only access their own attendance records', 'STUDENT_OWN_ATTENDANCE_ONLY');
      }
      return own.id;
    }
    if (role === 'parent') {
      const linked = (
        await query(
          `SELECT psl.student_id FROM parent_student_links psl
           JOIN parent_profiles pp ON pp.id = psl.parent_id
           WHERE pp.user_id = $1 AND ($2::uuid IS NULL OR psl.student_id = $2)
           ORDER BY psl.is_primary_contact DESC LIMIT 1`,
          [actor.id, requestedStudentId || null]
        )
      ).rows[0];
      if (!linked) {
        throw ApiError.forbidden('Parents may only view attendance for linked children', 'PARENT_OWN_WARD_ONLY');
      }
      return linked.student_id;
    }
    throw ApiError.forbidden('Role is not authorized for student attendance access');
  },

  computeStudentPercentage(counts, policy) {
    const present = Number(counts.present_count || 0);
    const late = Number(counts.late_count || 0);
    const half = Number(counts.half_day_count || 0);
    const onLeave = Number(counts.leave_count || 0);
    const absent = Number(counts.absent_count || 0);

    const lateCredit = late * Number(policy.count_late_as_present_ratio ?? 1.0);
    const halfCredit = Number(policy.half_day_credit ?? 0.5);
    const leaveAsPresent = policy.count_approved_leaves_as_present ? onLeave : 0;
    const excludeLeave = Boolean(policy.exclude_approved_leave_from_denominator);

    const eligibleDenominator = excludeLeave ? present + late + half + absent : present + late + half + absent + onLeave;
    const attended = present + lateCredit + half * halfCredit + (excludeLeave ? 0 : leaveAsPresent);
    const pct = eligibleDenominator > 0 ? Number(((attended * 100) / eligibleDenominator).toFixed(2)) : 100;

    const minPct = Number(policy.minimum_percentage || 75);
    const subjectMinPct = Number(policy.subject_minimum_percentage || minPct);
    const warnPct = Number(policy.warning_percentage || 80);
    const critPct = Number(policy.critical_percentage || 65);

    let category = 'Safe';
    if (eligibleDenominator > 0) {
      if (pct < critPct) category = 'Critical';
      else if (pct < minPct) category = 'Below Requirement';
      else if (pct < warnPct) category = 'Warning';
    }

    let classesNeeded = 0;
    if (eligibleDenominator > 0 && pct < minPct && minPct < 100) {
      // Solve (attended + x) / (denom + x) >= minPct/100 -> x >= (minPct*denom - 100*attended) / (100 - minPct)
      classesNeeded = Math.max(0, Math.ceil((minPct * eligibleDenominator - 100 * attended) / (100 - minPct)));
    }

    return {
      totalEligibleClasses: eligibleDenominator,
      attendedClasses: Number(attended.toFixed(1)),
      presentDays: present,
      absentDays: absent,
      approvedLeaveDays: onLeave,
      lateArrivals: late,
      percentage: pct,
      requiredPercentage: minPct,
      subjectMinimumPercentage: subjectMinPct,
      shortagePercentage: Math.max(0, Number((minPct - pct).toFixed(2))),
      classesNeededForMinimum: classesNeeded,
      shortageCategory: category,
      formulaExplanation: `Attended (${attended.toFixed(1)}) / Eligible Classes (${eligibleDenominator}) × 100 = ${pct}% [Approved leave ${excludeLeave ? 'excluded from denominator' : policy.count_approved_leaves_as_present ? 'counted per policy' : 'treated as non-present'}]`,
    };
  },

  async listStudentAttendanceSummary({ academicYearId = null, branchId = null, sectionId = null, search = '', status = null } = {}) {
    const [polRes, rowsRes] = await Promise.all([
      query('SELECT * FROM attendance_policies WHERE is_active = TRUE ORDER BY created_at DESC LIMIT 1'),
      query(
        `SELECT sp.id AS student_id, sp.admission_number, se.roll_number, se.id AS enrollment_id,
                TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS full_name, sp.profile_photo_url,
                b.code AS branch_code, s.code AS section_code, y.name AS year_name,
                COUNT(ar.id) FILTER (WHERE ats.id IS NOT NULL AND ar.status = 'Present')::int AS present_count,
                COUNT(ar.id) FILTER (WHERE ats.id IS NOT NULL AND ar.status = 'Absent')::int AS absent_count,
                COUNT(ar.id) FILTER (WHERE ats.id IS NOT NULL AND ar.status = 'On Leave')::int AS leave_count,
                COUNT(ar.id) FILTER (WHERE ats.id IS NOT NULL AND (ar.status = 'Late' OR ar.is_late = TRUE))::int AS late_count,
                COUNT(ar.id) FILTER (WHERE ats.id IS NOT NULL AND ar.status = 'Half Day')::int AS half_day_count
         FROM student_enrollments se
         JOIN student_profiles sp ON sp.id = se.student_id AND sp.is_deleted = FALSE
         JOIN branches b ON b.id = se.branch_id
         JOIN sections s ON s.id = se.section_id
         LEFT JOIN years y ON y.id = se.year_id
         LEFT JOIN attendance_records ar ON (ar.enrollment_id = se.id OR (ar.enrollment_id IS NULL AND ar.student_id = se.student_id))
         LEFT JOIN attendance_sessions ats ON ats.id = ar.session_id AND COALESCE(ats.is_cancelled_class, FALSE) = FALSE
         WHERE se.status = 'enrolled'
           AND ($1::int IS NULL OR se.academic_year_id = $1)
           AND ($2::int IS NULL OR se.branch_id = $2)
           AND ($3::int IS NULL OR se.section_id = $3)
           AND ($4::text = '' OR LOWER(sp.first_name || ' ' || COALESCE(sp.last_name,'')) LIKE LOWER($5) OR LOWER(sp.admission_number) LIKE LOWER($5))
         GROUP BY sp.id, sp.admission_number, se.roll_number, se.id, b.code, s.code, y.name
         ORDER BY b.code, s.code, se.roll_number NULLS LAST, sp.first_name ASC
         LIMIT 250`,
        [academicYearId ? Number(academicYearId) : null, branchId ? Number(branchId) : null, sectionId ? Number(sectionId) : null, search.trim(), `%${search.trim()}%`]
      ),
    ]);

    const policy = polRes.rows[0] || {};
    const list = rowsRes.rows.map((r) => ({ ...r, ...this.computeStudentPercentage(r, policy) }));
    if (status) {
      return list.filter((x) => x.shortageCategory.toLowerCase() === status.toLowerCase());
    }
    return list;
  },

  async getStudentFullHistory(requestedId, actor) {
    const studentId = await this.resolveAuthorizedStudentId(actor, requestedId);
    const [stuRes, polRes, histRes, leaveRes, corrRes] = await Promise.all([
      query(
        `SELECT sp.*, se.id AS enrollment_id, se.roll_number, se.academic_year_id, b.code AS branch_code, s.code AS section_code
         FROM student_profiles sp
         LEFT JOIN student_enrollments se ON se.student_id = sp.id AND se.status = 'enrolled'
         LEFT JOIN branches b ON b.id = se.branch_id
         LEFT JOIN sections s ON s.id = se.section_id
         WHERE sp.id = $1 LIMIT 1`,
        [studentId]
      ),
      query('SELECT * FROM attendance_policies WHERE is_active = TRUE ORDER BY created_at DESC LIMIT 1'),
      query(
        `SELECT ar.*, ats.session_date, ats.session_period, ats.session_type, ats.attendance_mode, ats.is_cancelled_class,
                sub.name AS subject_name, sub.code AS subject_code, s.code AS section_code
         FROM attendance_records ar
         JOIN attendance_sessions ats ON ats.id = ar.session_id
         LEFT JOIN subjects sub ON sub.id = ats.subject_id
         LEFT JOIN sections s ON s.id = ats.section_id
         WHERE ar.student_id = $1
         ORDER BY ats.session_date DESC, ats.session_period ASC NULLS LAST LIMIT 180`,
        [studentId]
      ),
      query('SELECT * FROM student_leave_requests WHERE student_id = $1 ORDER BY created_at DESC LIMIT 50', [studentId]),
      query('SELECT * FROM attendance_correction_requests WHERE student_id = $1 ORDER BY created_at DESC LIMIT 50', [studentId]),
    ]);

    const policy = polRes.rows[0] || {};
    const recs = histRes.rows;
    const validRecs = recs.filter((r) => !r.is_cancelled_class);
    const counts = {
      present_count: validRecs.filter((r) => r.status === 'Present').length,
      absent_count: validRecs.filter((r) => r.status === 'Absent').length,
      leave_count: validRecs.filter((r) => r.status === 'On Leave').length,
      late_count: validRecs.filter((r) => r.status === 'Late' || r.is_late).length,
      half_day_count: validRecs.filter((r) => r.status === 'Half Day').length,
    };

    const subjectBreakdown = await this.getStudentSubjectBreakdown(studentId, policy);

    return {
      student: stuRes.rows[0] || null,
      metrics: this.computeStudentPercentage(counts, policy),
      subjectBreakdown,
      policy,
      history: recs,
      leaves: leaveRes.rows,
      corrections: corrRes.rows,
    };
  },

  // ------------------ Student Leave Applications (Always PENDING until reviewed) ------------------
  async listStudentLeaves({ studentId = null, status = null } = {}, actor) {
    const role = String(actor?.role || '').toLowerCase();
    let scopedIds = null;
    if (role === 'student') {
      const own = await this.resolveAuthorizedStudentId(actor, null);
      scopedIds = [own];
    } else if (role === 'parent') {
      const wards = await query(
        `SELECT psl.student_id FROM parent_student_links psl JOIN parent_profiles pp ON pp.id = psl.parent_id WHERE pp.user_id = $1`,
        [actor.id]
      );
      scopedIds = wards.rows.map((w) => w.student_id);
      if (!scopedIds.length) return [];
    }

    return (
      await query(
        `SELECT slr.*, sp.admission_number, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS student_name,
                b.code AS branch_code, s.code AS section_code
         FROM student_leave_requests slr
         JOIN student_profiles sp ON sp.id = slr.student_id
         LEFT JOIN student_enrollments se ON se.id = slr.enrollment_id
         LEFT JOIN branches b ON b.id = se.branch_id
         LEFT JOIN sections s ON s.id = se.section_id
         WHERE ($1::uuid IS NULL OR slr.student_id = $1)
           AND ($2::text IS NULL OR UPPER(slr.status) = UPPER($2))
           AND ($3::uuid[] IS NULL OR slr.student_id = ANY($3::uuid[]))
         ORDER BY slr.created_at DESC LIMIT 200`,
        [studentId || null, status || null, scopedIds]
      )
    ).rows;
  },

  async submitStudentLeave(payload, actor) {
    if (new Date(payload.endDate) < new Date(payload.startDate)) {
      throw ApiError.badRequest('Leave end date cannot precede start date', 'INVALID_LEAVE_DATES');
    }
    const targetStudentId = await this.resolveAuthorizedStudentId(actor, payload.studentId || null);
    const enr = (
      await query(
        "SELECT id, academic_year_id FROM student_enrollments WHERE student_id = $1 AND status = 'enrolled' ORDER BY id DESC LIMIT 1",
        [targetStudentId]
      )
    ).rows[0];

    const rawType = String(payload.leaveType || 'other').trim().toLowerCase().replace(/\s+/g, '_');
    const dbLeaveType = rawType === 'on_duty' ? 'official_duty' : ['medical', 'personal', 'family_emergency', 'official_duty', 'other'].includes(rawType) ? rawType : 'other';

    const overlap = await query(
      `SELECT id FROM student_leave_requests WHERE student_id = $1 AND LOWER(status) IN ('pending','approved')
         AND daterange(start_date, end_date, '[]') && daterange($2::date, $3::date, '[]') LIMIT 1`,
      [targetStudentId, payload.startDate, payload.endDate]
    );
    if (overlap.rows.length) throw ApiError.conflict('An active leave application already covers these dates', 'OVERLAPPING_STUDENT_LEAVE');

    const totalDays = Math.max(1, Math.round((new Date(payload.endDate) - new Date(payload.startDate)) / 86400000) + 1);
    const res = await query(
      `INSERT INTO student_leave_requests (
         student_id, enrollment_id, academic_year_id, leave_type, start_date, end_date, total_days,
         reason, description, document_url, emergency_contact, status, submitted_by
       ) VALUES ($1,$2,$3,$4,$5::date,$6::date,$7,$8,$9,$10,$11,'pending',$12) RETURNING *`,
      [
        targetStudentId,
        enr?.id || null,
        payload.academicYearId || enr?.academic_year_id || null,
        dbLeaveType,
        payload.startDate,
        payload.endDate,
        totalDays,
        payload.reason,
        payload.description || null,
        payload.documentUrl || null,
        payload.emergencyContact || null,
        actor?.id || null,
      ]
    );

    await query(
      `INSERT INTO attendance_approval_history (entity_type, entity_id, action, actor_id, actor_role, remarks)
       VALUES ('STUDENT_LEAVE', $1, 'SUBMITTED', $2, $3, $4)`,
      [res.rows[0].id, actor?.id || null, actor?.role || 'student', payload.reason]
    );
    invalidateAttendanceCaches();
    return res.rows[0];
  },

  async reviewStudentLeave(leaveId, { decision, remarks = '' }, actor) {
    const dbDecision = String(decision || '').trim().toLowerCase();
    const out = await withTransaction(async (client) => {
      const lr = (await client.query('SELECT * FROM student_leave_requests WHERE id = $1 FOR UPDATE', [leaveId])).rows[0];
      if (!lr) throw ApiError.notFound('Leave application not found');
      if (String(lr.status).toLowerCase() !== 'pending') throw ApiError.badRequest(`Leave application is already ${lr.status}`);

      const upd = (
        await client.query(
          `UPDATE student_leave_requests
           SET status = $2::varchar, reviewed_by = $3, reviewed_at = CURRENT_TIMESTAMP, review_remarks = $4, updated_at = CURRENT_TIMESTAMP
           WHERE id = $1 RETURNING *`,
          [leaveId, dbDecision, actor?.id || null, remarks || null]
        )
      ).rows[0];

      await client.query(
        `INSERT INTO attendance_approval_history (entity_type, entity_id, action, actor_id, actor_role, remarks)
         VALUES ('STUDENT_LEAVE', $1, $2, $3, $4, $5)`,
        [leaveId, decision, actor?.id || null, actor?.role || 'principal', remarks || decision]
      );

      const stu = (
        await client.query(
          `SELECT sp.first_name, sp.user_id, sp.college_email, pp.user_id AS parent_user_id, COALESCE(pp.email, pp.father_email) AS parent_email
           FROM student_profiles sp
           LEFT JOIN parent_student_links psl ON psl.student_id = sp.id AND psl.is_primary_contact = TRUE
           LEFT JOIN parent_profiles pp ON pp.id = psl.parent_id
           WHERE sp.id = $1 LIMIT 1`,
          [lr.student_id]
        )
      ).rows[0];

      if (stu?.user_id) {
        await client.query(
          `INSERT INTO notifications (user_id, title, message, notification_type, action_url)
           VALUES ($1, $2, $3, 'STUDENT_LEAVE_DECISION', '/dashboard/student/attendance')`,
          [stu.user_id, `Leave Application ${decision}`, `Your leave request (${String(lr.start_date).slice(0, 10)}) was ${decision}. ${remarks || ''}`]
        );
      }
      if (stu?.parent_user_id) {
        await client.query(
          `INSERT INTO notifications (user_id, title, message, notification_type, action_url)
           VALUES ($1, $2, $3, 'STUDENT_LEAVE_DECISION', '/dashboard/parent/attendance')`,
          [stu.parent_user_id, `Child Leave Application ${decision}`, `Leave request for ${stu.first_name} was ${decision}.`]
        );
      }

      invalidateAttendanceCaches();
      return { leave: upd, stu };
    });

    const emailTo = out.stu?.parent_email || out.stu?.college_email;
    if (emailTo) {
      await sendTransactionalEmail({
        to: emailTo,
        subject: `Student Leave ${decision} — ${out.stu?.first_name}`,
        textContent: `The leave application has been marked ${decision}. Remarks: ${remarks || 'None'}.`,
      }).catch(() => {});
    }
    return out.leave;
  },

  // ------------------ Attendance Correction Requests (Students/Parents never mutate official records directly) ------------------
  async listCorrections({ status = null, studentId = null } = {}, actor) {
    const role = String(actor?.role || '').toLowerCase();
    let scopedId = studentId;
    if (role === 'student') scopedId = await this.resolveAuthorizedStudentId(actor, null);
    else if (role === 'parent') scopedId = await this.resolveAuthorizedStudentId(actor, studentId || null);

    return (
      await query(
        `SELECT acr.*, sp.admission_number, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS student_name,
                ats.session_date, ats.session_period, s.code AS section_code
         FROM attendance_correction_requests acr
         JOIN student_profiles sp ON sp.id = acr.student_id
         JOIN attendance_sessions ats ON ats.id = acr.session_id
         LEFT JOIN sections s ON s.id = ats.section_id
         WHERE ($1::uuid IS NULL OR acr.student_id = $1)
           AND ($2::text IS NULL OR UPPER(acr.status) = UPPER($2))
         ORDER BY acr.created_at DESC LIMIT 200`,
        [scopedId || null, status || null]
      )
    ).rows;
  },

  async submitCorrection(payload, actor) {
    const authorizedStudentId = await this.resolveAuthorizedStudentId(actor, payload.studentId);
    const rec = (
      await query(
        `SELECT ar.*, ats.session_date, ats.session_period, ats.academic_year_id
         FROM attendance_records ar
         JOIN attendance_sessions ats ON ats.id = ar.session_id
         WHERE ar.session_id = $1 AND ar.student_id = $2 LIMIT 1`,
        [payload.sessionId, authorizedStudentId]
      )
    ).rows[0];
    if (!rec) throw ApiError.notFound('Original attendance record not found for this student/session');

    const res = await query(
      `INSERT INTO attendance_correction_requests (
         session_id, student_id, requested_by, requested_by_role, reason, proof_document_url,
         status, attendance_record_id, requested_status, previous_status, period, academic_year_id, attendance_date, enrollment_id
       ) VALUES ($1,$2,$3,$4,$5,$6,'PENDING',$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
      [
        payload.sessionId,
        authorizedStudentId,
        actor?.id,
        actor?.role || 'student',
        payload.reason,
        payload.proofDocumentUrl || null,
        rec.id,
        payload.requestedStatus,
        rec.status,
        rec.session_period || null,
        rec.academic_year_id || null,
        rec.session_date,
        rec.enrollment_id || null,
      ]
    );
    await query(
      `INSERT INTO attendance_approval_history (entity_type, entity_id, action, actor_id, actor_role, remarks)
       VALUES ('CORRECTION', $1, 'SUBMITTED', $2, $3, $4)`,
      [res.rows[0].id, actor?.id || null, actor?.role || 'student', payload.reason]
    );
    return res.rows[0];
  },

  async reviewCorrection(correctionId, { decision, remarks = '' }, actor) {
    const out = await withTransaction(async (client) => {
      const acr = (await client.query('SELECT * FROM attendance_correction_requests WHERE id = $1 FOR UPDATE', [correctionId])).rows[0];
      if (!acr) throw ApiError.notFound('Correction request not found');
      if (acr.status !== 'PENDING') throw ApiError.badRequest(`Correction request is already ${acr.status}`);

      const updReq = (
        await client.query(
          `UPDATE attendance_correction_requests
           SET status = $2, reviewer_id = $3, reviewer_remarks = $4, resolved_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
           WHERE id = $1 RETURNING *`,
          [correctionId, decision, actor?.id || null, remarks || null]
        )
      ).rows[0];

      if (decision === 'APPROVED') {
        const oldRec = (await client.query('SELECT * FROM attendance_records WHERE session_id = $1 AND student_id = $2', [acr.session_id, acr.student_id])).rows[0];
        const newRec = (
          await client.query(
            `UPDATE attendance_records
             SET status = $3, remarks = COALESCE($4, remarks), updated_by = $5, updated_at = CURRENT_TIMESTAMP
             WHERE session_id = $1 AND student_id = $2 RETURNING *`,
            [acr.session_id, acr.student_id, acr.requested_status, remarks || `Correction approved (${acr.reason})`, actor?.id || null]
          )
        ).rows[0];

        await client.query(
          `INSERT INTO attendance_audit_logs (
             attendance_record_id, session_id, student_id, action, previous_values, new_values, changed_by, reason
           ) VALUES ($1,$2,$3,'corrected',$4,$5,$6,$7)`,
          [newRec?.id || null, acr.session_id, acr.student_id, JSON.stringify(oldRec || { status: acr.previous_status }), JSON.stringify(newRec || { status: acr.requested_status }), actor?.id || null, remarks || acr.reason]
        );
      }

      await client.query(
        `INSERT INTO attendance_approval_history (entity_type, entity_id, action, actor_id, actor_role, remarks)
         VALUES ('CORRECTION', $1, $2, $3, $4, $5)`,
        [correctionId, decision, actor?.id || null, actor?.role || 'principal', remarks || decision]
      );

      if (acr.requested_by) {
        await client.query(
          `INSERT INTO notifications (user_id, title, message, notification_type)
           VALUES ($1, $2, $3, 'ATTENDANCE_CORRECTION_DECISION')`,
          [acr.requested_by, `Attendance Correction ${decision}`, `Your attendance correction (${acr.previous_status} → ${acr.requested_status}) was ${decision}.`]
        );
      }

      invalidateAttendanceCaches();
      return updReq;
    });
    return out;
  },

  // ------------------ Approval Queue, Locking Overview, Faculty Leave Timetable Integration ------------------
  async listApprovalQueue() {
    const [sessionsRes, recentSessionsRes, leavesRes, correctionsRes, facCorrRes] = await Promise.all([
      query(
        `SELECT ats.*, s.code AS section_code, b.code AS branch_code, sub.name AS subject_name
         FROM attendance_sessions ats
         LEFT JOIN sections s ON s.id = ats.section_id
         LEFT JOIN branches b ON b.id = ats.branch_id
         LEFT JOIN subjects sub ON sub.id = ats.subject_id
         WHERE ats.approval_status IN ('PENDING','RETURNED') ORDER BY ats.session_date DESC LIMIT 50`
      ),
      query(
        `SELECT ats.*, s.code AS section_code, b.code AS branch_code, sub.name AS subject_name,
                COUNT(ar.id)::int AS marked_count
         FROM attendance_sessions ats
         LEFT JOIN sections s ON s.id = ats.section_id
         LEFT JOIN branches b ON b.id = ats.branch_id
         LEFT JOIN subjects sub ON sub.id = ats.subject_id
         LEFT JOIN attendance_records ar ON ar.session_id = ats.id
         GROUP BY ats.id, s.code, b.code, sub.name
         ORDER BY ats.session_date DESC, ats.created_at DESC LIMIT 60`
      ),
      this.listStudentLeaves({ status: 'PENDING' }, { role: 'principal' }),
      this.listCorrections({ status: 'PENDING' }, { role: 'principal' }),
      this.listFacultyCorrections({ status: 'PENDING' }, { role: 'principal' }),
    ]);
    return {
      pendingSessions: sessionsRes.rows,
      recentSessions: recentSessionsRes.rows,
      pendingLeaves: leavesRes,
      pendingCorrections: correctionsRes,
      pendingFacultyCorrections: facCorrRes,
    };
  },

  async reviewSessionApproval(sessionId, { decision, remarks = '' }, actor) {
    const upd = (
      await query(
        `UPDATE attendance_sessions
         SET approval_status = $2, approved_by = $3, approved_at = CURRENT_TIMESTAMP, approval_remarks = $4, updated_at = CURRENT_TIMESTAMP
         WHERE id = $1 RETURNING *`,
        [sessionId, decision, actor?.id || null, remarks || null]
      )
    ).rows[0];
    if (!upd) throw ApiError.notFound('Attendance session not found');
    await query(
      `INSERT INTO attendance_approval_history (entity_type, entity_id, action, actor_id, actor_role, remarks)
       VALUES ('SESSION', $1, $2, $3, $4, $5)`,
      [sessionId, decision, actor?.id || null, actor?.role || 'principal', remarks || decision]
    );
    invalidateAttendanceCaches();
    return upd;
  },

  async getFacultyLeaveTimetableIntegration() {
    const leaves = (
      await query(
        `SELECT flr.*, TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS faculty_name, fp.employee_code
         FROM faculty_leave_requests flr
         JOIN faculty_profiles fp ON fp.id = flr.faculty_id
         WHERE flr.status IN ('PENDING','APPROVED')
         ORDER BY flr.start_date DESC LIMIT 50`
      )
    ).rows;

    const impacted = [];
    for (const l of leaves.slice(0, 15)) {
      const slots = (
        await query(
          `SELECT tse.id AS schedule_entry_id, tse.day_of_week, s.code AS section_code, sub.name AS subject_name, tp.period_name,
                  EXISTS (
                    SELECT 1 FROM timetable_substitutions ts
                    WHERE ts.schedule_entry_id = tse.id AND ts.effective_date BETWEEN $2::date AND $3::date AND UPPER(ts.status) = 'APPROVED'
                  ) AS has_substitution
           FROM timetable_schedule_entries tse
           LEFT JOIN sections s ON s.id = tse.section_id
           LEFT JOIN subjects sub ON sub.id = tse.subject_id
           LEFT JOIN timetable_periods tp ON tp.id = tse.period_id
           WHERE tse.faculty_id = $1 AND UPPER(COALESCE(tse.status,'ACTIVE')) IN ('ACTIVE','PUBLISHED')`,
          [l.faculty_id, l.start_date, l.end_date]
        )
      ).rows;
      impacted.push({ ...l, affectedPeriods: slots });
    }
    return impacted;
  },

  async retryAlert(alertId) {
    const al = (await query('SELECT * FROM attendance_alert_history WHERE id = $1', [alertId])).rows[0];
    if (!al) throw ApiError.notFound('Alert record not found');
    if (!al.recipient_email) throw ApiError.badRequest('No recipient email available for email retry');

    const mail = await sendTransactionalEmail({ to: al.recipient_email, subject: al.subject || 'Attendance Alert', textContent: al.message }).catch((e) => ({ ok: false, error: e.message }));
    const ok = Boolean(mail?.success || mail?.messageId);
    const upd = (
      await query(
        `UPDATE attendance_alert_history
         SET delivery_status = $2, retry_count = retry_count + 1, provider_message_id = COALESCE($3, provider_message_id),
             error_message = $4, sent_at = CASE WHEN $2 = 'SENT' THEN CURRENT_TIMESTAMP ELSE sent_at END
         WHERE id = $1 RETURNING *`,
        [alertId, ok ? 'SENT' : 'FAILED', mail?.messageId || null, mail?.error || null]
      )
    ).rows[0];
    return upd;
  },

  async getCalendar({ month = null, year = null, academicYearId = null, sectionId = null, studentId = null, facultyId = null }, actor) {
    const now = new Date();
    const yr = Number(year || now.getFullYear());
    const mo = Number(month || now.getMonth() + 1);
    const start = `${yr}-${String(mo).padStart(2, '0')}-01`;

    let scopedStudentId = studentId;
    if (['student', 'parent'].includes(String(actor?.role || '').toLowerCase())) {
      scopedStudentId = await this.resolveAuthorizedStudentId(actor, studentId || null);
    }

    const [holidaysRes, stuDaysRes, facDaysRes] = await Promise.all([
      query(
        `SELECT * FROM college_holidays
         WHERE COALESCE(is_active, TRUE) = TRUE
           AND daterange(start_date, end_date, '[]') && daterange($1::date, ($1::date + INTERVAL '1 month - 1 day')::date, '[]')
         ORDER BY start_date ASC`,
        [start]
      ),
      scopedStudentId
        ? query(
            `SELECT ats.session_date::text AS date, ar.status, ats.session_period, sub.name AS subject_name
             FROM attendance_records ar
             JOIN attendance_sessions ats ON ats.id = ar.session_id
             LEFT JOIN subjects sub ON sub.id = ats.subject_id
             WHERE ar.student_id = $1 AND DATE_TRUNC('month', ats.session_date) = DATE_TRUNC('month', $2::date)
             ORDER BY ats.session_date ASC`,
            [scopedStudentId, start]
          )
        : query(
            `SELECT ats.session_date::text AS date,
                    COUNT(*) FILTER (WHERE ar.status IN ('Present','Late'))::int AS present_count,
                    COUNT(*) FILTER (WHERE ar.status = 'Absent')::int AS absent_count
             FROM attendance_sessions ats
             JOIN attendance_records ar ON ar.session_id = ats.id
             WHERE DATE_TRUNC('month', ats.session_date) = DATE_TRUNC('month', $1::date)
               AND ($2::int IS NULL OR ats.academic_year_id = $2)
               AND ($3::int IS NULL OR ats.section_id = $3)
             GROUP BY ats.session_date ORDER BY ats.session_date ASC`,
            [start, academicYearId ? Number(academicYearId) : null, sectionId ? Number(sectionId) : null]
          ),
      facultyId
        ? query(
            `SELECT attendance_date::text AS date, status, check_in_time, check_out_time
             FROM faculty_attendance WHERE faculty_id = $1 AND DATE_TRUNC('month', attendance_date) = DATE_TRUNC('month', $2::date)`,
            [facultyId, start]
          )
        : Promise.resolve({ rows: [] }),
    ]);

    return { month: mo, year: yr, holidays: holidaysRes.rows, studentDays: stuDaysRes.rows, facultyDays: facDaysRes.rows };
  },

  async generateReport(reportType = 'daily_student', filters = {}) {
    const dt = filters.date || new Date().toISOString().slice(0, 10);
    const bId = filters.branchId ? Number(filters.branchId) : null;
    const sId = filters.sectionId ? Number(filters.sectionId) : null;

    switch (reportType) {
      case 'daily_faculty':
      case 'monthly_faculty':
        return (
          await query(
            `SELECT fp.employee_code, TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS faculty_name,
                    fa.attendance_date, fa.status, fa.check_in_time, fa.check_out_time, fa.working_hours, fa.late_minutes
             FROM faculty_attendance fa JOIN faculty_profiles fp ON fp.id = fa.faculty_id
             WHERE ($1::text = 'monthly_faculty' OR fa.attendance_date = $2::date)
             ORDER BY fa.attendance_date DESC, fp.first_name ASC LIMIT 250`,
            [reportType, dt]
          )
        ).rows;
      case 'branch_wise':
        return (
          await query(
            `SELECT b.code AS branch_code, b.name AS branch_name, COUNT(ar.id)::int AS total_marks,
                    COUNT(ar.id) FILTER (WHERE ar.status IN ('Present','Late'))::int AS present_marks,
                    ROUND(COALESCE(COUNT(ar.id) FILTER (WHERE ar.status IN ('Present','Late')) * 100.0 / NULLIF(COUNT(ar.id), 0), 0), 1) AS percentage
             FROM branches b
             LEFT JOIN attendance_sessions ats ON ats.branch_id = b.id AND COALESCE(ats.is_cancelled_class, FALSE) = FALSE
             LEFT JOIN attendance_records ar ON ar.session_id = ats.id
             WHERE b.is_deleted = FALSE GROUP BY b.id ORDER BY b.display_order ASC`
          )
        ).rows;
      case 'section_wise':
        return (
          await query(
            `SELECT b.code AS branch_code, s.code AS section_code, COUNT(ar.id)::int AS total_marks,
                    COUNT(ar.id) FILTER (WHERE ar.status IN ('Present','Late'))::int AS present_marks,
                    ROUND(COALESCE(COUNT(ar.id) FILTER (WHERE ar.status IN ('Present','Late')) * 100.0 / NULLIF(COUNT(ar.id), 0), 0), 1) AS percentage
             FROM sections s JOIN branches b ON b.id = s.branch_id
             LEFT JOIN attendance_sessions ats ON ats.section_id = s.id AND COALESCE(ats.is_cancelled_class, FALSE) = FALSE
             LEFT JOIN attendance_records ar ON ar.session_id = ats.id
             WHERE COALESCE(s.is_deleted, FALSE) = FALSE GROUP BY b.code, s.id, s.code ORDER BY b.code, s.code`
          )
        ).rows;
      case 'subject_wise':
      case 'period_wise':
        return (
          await query(
            `SELECT sub.code AS subject_code, sub.name AS subject_name, ats.session_period, COUNT(ar.id)::int AS total_marks,
                    ROUND(COALESCE(COUNT(ar.id) FILTER (WHERE ar.status IN ('Present','Late')) * 100.0 / NULLIF(COUNT(ar.id), 0), 0), 1) AS percentage
             FROM attendance_sessions ats
             LEFT JOIN subjects sub ON sub.id = ats.subject_id
             JOIN attendance_records ar ON ar.session_id = ats.id
             WHERE COALESCE(ats.is_cancelled_class, FALSE) = FALSE
             GROUP BY sub.code, sub.name, ats.session_period ORDER BY sub.name NULLS LAST`
          )
        ).rows;
      case 'shortage':
        return (await this.listStudentAttendanceSummary({ branchId: bId, sectionId: sId })).filter((x) => x.percentage < x.requiredPercentage);
      case 'consecutive_absence':
        return (
          await query(
            `SELECT sp.admission_number, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS student_name,
                    COUNT(*) AS recent_absences
             FROM attendance_records ar
             JOIN attendance_sessions ats ON ats.id = ar.session_id
             JOIN student_profiles sp ON sp.id = ar.student_id
             WHERE ar.status = 'Absent' AND ats.session_date >= CURRENT_DATE - INTERVAL '14 days'
             GROUP BY sp.id, sp.admission_number, sp.first_name, sp.last_name
             HAVING COUNT(*) >= 3 ORDER BY recent_absences DESC`
          )
        ).rows;
      case 'leaves':
        return this.listStudentLeaves({}, { role: 'principal' });
      case 'late_arrival':
        return (
          await query(
            `SELECT ats.session_date, sp.admission_number, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS student_name,
                    ar.arrival_time, ar.late_minutes, ar.remarks
             FROM attendance_records ar JOIN attendance_sessions ats ON ats.id = ar.session_id JOIN student_profiles sp ON sp.id = ar.student_id
             WHERE ar.is_late = TRUE OR ar.status = 'Late' ORDER BY ats.session_date DESC LIMIT 200`
          )
        ).rows;
      case 'early_departure':
        return (
          await query(
            `SELECT ats.session_date, sp.admission_number, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS student_name,
                    ar.departure_time, ar.early_departure_reason
             FROM attendance_records ar JOIN attendance_sessions ats ON ats.id = ar.session_id JOIN student_profiles sp ON sp.id = ar.student_id
             WHERE ar.departure_time IS NOT NULL OR ar.early_departure_reason IS NOT NULL ORDER BY ats.session_date DESC LIMIT 200`
          )
        ).rows;
      case 'correction_history':
        return this.listCorrections({}, { role: 'principal' });
      case 'not_marked':
        return (
          await query(
            `SELECT b.code AS branch_code, s.code AS section_code, s.name AS section_name, COUNT(se.student_id)::int AS enrolled_students
             FROM sections s
             JOIN branches b ON b.id = s.branch_id
             JOIN student_enrollments se ON se.section_id = s.id AND se.status = 'enrolled'
             WHERE NOT EXISTS (SELECT 1 FROM attendance_sessions ats WHERE ats.section_id = s.id AND ats.session_date = $1::date)
             GROUP BY b.code, s.id, s.code, s.name ORDER BY b.code, s.code`,
            [dt]
          )
        ).rows;
      case 'approval_report':
        return (
          await query(
            `SELECT aah.entity_type, aah.action, aah.actor_role, aah.remarks, aah.created_at, COALESCE(u.email,'System') AS actor_email
             FROM attendance_approval_history aah LEFT JOIN users u ON u.id = aah.actor_id
             ORDER BY aah.created_at DESC LIMIT 200`
          )
        ).rows;
      case 'biometric_sync':
        return (
          await query(
            `SELECT d.device_code, d.device_name, l.sync_type, l.total_received, l.processed_count, l.duplicate_count, l.failed_count, l.status, l.created_at
             FROM attendance_device_sync_logs l
             JOIN attendance_devices d ON d.id = l.device_id
             ORDER BY l.created_at DESC LIMIT 200`
          )
        ).rows;
      case 'faculty_late':
        return this.getFacultySummaryAndRecords({ lateOnly: true });
      default:
        return (
          await query(
            `SELECT ats.session_date, ats.session_period, ats.is_cancelled_class, s.code AS section_code, sp.admission_number,
                    TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS student_name, ar.status, ar.remarks
             FROM attendance_records ar
             JOIN attendance_sessions ats ON ats.id = ar.session_id
             JOIN student_profiles sp ON sp.id = ar.student_id
             LEFT JOIN sections s ON s.id = ats.section_id
             WHERE ($1::int IS NULL OR ats.branch_id = $1)
               AND ($2::int IS NULL OR ats.section_id = $2)
             ORDER BY ats.session_date DESC, sp.first_name ASC LIMIT 250`,
            [bId, sId]
          )
        ).rows;
    }
  },

  // ------------------ PROMPT 13 EXTENSIONS ------------------
  async getStudentSubjectBreakdown(studentId, preloadedPolicy = null) {
    const policy =
      preloadedPolicy ||
      (await query('SELECT * FROM attendance_policies WHERE is_active = TRUE ORDER BY created_at DESC LIMIT 1')).rows[0] ||
      {};
    const rows = (
      await query(
        `SELECT sub.id AS subject_id, COALESCE(sub.code, 'GEN') AS subject_code, COALESCE(sub.name, 'General / Daily Session') AS subject_name,
                COUNT(ar.id) FILTER (WHERE ar.status = 'Present')::int AS present_count,
                COUNT(ar.id) FILTER (WHERE ar.status = 'Absent')::int AS absent_count,
                COUNT(ar.id) FILTER (WHERE ar.status = 'On Leave')::int AS leave_count,
                COUNT(ar.id) FILTER (WHERE ar.status = 'Late' OR ar.is_late = TRUE)::int AS late_count,
                COUNT(ar.id) FILTER (WHERE ar.status = 'Half Day')::int AS half_day_count
         FROM attendance_records ar
         JOIN attendance_sessions ats ON ats.id = ar.session_id AND COALESCE(ats.is_cancelled_class, FALSE) = FALSE
         LEFT JOIN subjects sub ON sub.id = ats.subject_id
         WHERE ar.student_id = $1
         GROUP BY sub.id, sub.code, sub.name
         ORDER BY sub.name NULLS LAST`,
        [studentId]
      )
    ).rows;

    const subjectMin = Number(policy.subject_minimum_percentage || policy.minimum_percentage || 75);
    return rows.map((r) => {
      const m = this.computeStudentPercentage(r, { ...policy, minimum_percentage: subjectMin });
      return { ...r, ...m, requiredPercentage: subjectMin };
    });
  },

  async getSubjectWiseSummary({ academicYearId = null, branchId = null, sectionId = null, subjectId = null } = {}) {
    const ayId = academicYearId ? Number(academicYearId) : null;
    const bId = branchId ? Number(branchId) : null;
    const sId = sectionId ? Number(sectionId) : null;
    const subId = subjectId ? Number(subjectId) : null;

    const [polRes, rowsRes] = await Promise.all([
      query('SELECT minimum_percentage, subject_minimum_percentage FROM attendance_policies WHERE is_active = TRUE ORDER BY created_at DESC LIMIT 1'),
      query(
        `SELECT sub.id AS subject_id, sub.code AS subject_code, sub.name AS subject_name,
                COUNT(DISTINCT ats.id) FILTER (WHERE COALESCE(ats.is_cancelled_class, FALSE) = FALSE)::int AS sessions_held,
                COUNT(DISTINCT ats.id) FILTER (WHERE COALESCE(ats.is_cancelled_class, FALSE) = TRUE)::int AS cancelled_sessions,
                COUNT(ar.id) FILTER (WHERE COALESCE(ats.is_cancelled_class, FALSE) = FALSE)::int AS total_marks,
                COUNT(ar.id) FILTER (WHERE COALESCE(ats.is_cancelled_class, FALSE) = FALSE AND ar.status IN ('Present','Late'))::int AS present_marks,
                COUNT(ar.id) FILTER (WHERE COALESCE(ats.is_cancelled_class, FALSE) = FALSE AND ar.status = 'Absent')::int AS absent_marks,
                COUNT(ar.id) FILTER (WHERE COALESCE(ats.is_cancelled_class, FALSE) = FALSE AND ar.status = 'On Leave')::int AS leave_marks,
                ROUND(COALESCE(
                  COUNT(ar.id) FILTER (WHERE COALESCE(ats.is_cancelled_class, FALSE) = FALSE AND ar.status IN ('Present','Late')) * 100.0 /
                  NULLIF(COUNT(ar.id) FILTER (WHERE COALESCE(ats.is_cancelled_class, FALSE) = FALSE), 0),
                0), 2) AS percentage
         FROM subjects sub
         LEFT JOIN attendance_sessions ats ON ats.subject_id = sub.id
           AND ($1::int IS NULL OR ats.academic_year_id = $1)
           AND ($2::int IS NULL OR ats.branch_id = $2)
           AND ($3::int IS NULL OR ats.section_id = $3)
         LEFT JOIN attendance_records ar ON ar.session_id = ats.id
         WHERE sub.is_active = TRUE
           AND ($4::int IS NULL OR sub.id = $4)
         GROUP BY sub.id, sub.code, sub.name
         ORDER BY sub.name ASC`,
        [ayId, bId, sId, subId]
      ),
    ]);
    const reqPct = Number(polRes.rows[0]?.subject_minimum_percentage || polRes.rows[0]?.minimum_percentage || 75);
    return { requiredSubjectPercentage: reqPct, subjects: rowsRes.rows };
  },

  async getAllAttendanceRecords({ academicYearId = null, branchId = null, sectionId = null, subjectId = null, status = null, startDate = null, endDate = null, search = '' } = {}) {
    const q = search.trim();
    return (
      await query(
        `SELECT ar.id, ar.session_id, ar.student_id, ar.status, ar.arrival_time, ar.departure_time, ar.is_late, ar.late_minutes, ar.remarks,
                ats.session_date, ats.session_period, ats.session_type, ats.attendance_mode, ats.is_locked, ats.is_cancelled_class,
                sp.admission_number, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS student_name,
                b.code AS branch_code, s.code AS section_code, COALESCE(sub.name, 'Daily / All Subjects') AS subject_name
         FROM attendance_records ar
         JOIN attendance_sessions ats ON ats.id = ar.session_id
         JOIN student_profiles sp ON sp.id = ar.student_id AND sp.is_deleted = FALSE
         LEFT JOIN branches b ON b.id = ats.branch_id
         LEFT JOIN sections s ON s.id = ats.section_id
         LEFT JOIN subjects sub ON sub.id = ats.subject_id
         WHERE ($1::int IS NULL OR ats.academic_year_id = $1)
           AND ($2::int IS NULL OR ats.branch_id = $2)
           AND ($3::int IS NULL OR ats.section_id = $3)
           AND ($4::int IS NULL OR ats.subject_id = $4)
           AND ($5::text IS NULL OR ar.status = $5)
           AND ($6::date IS NULL OR ats.session_date >= $6::date)
           AND ($7::date IS NULL OR ats.session_date <= $7::date)
           AND ($8::text = '' OR LOWER(sp.first_name || ' ' || COALESCE(sp.last_name,'')) LIKE LOWER($9) OR LOWER(sp.admission_number) LIKE LOWER($9))
         ORDER BY ats.session_date DESC, ats.session_period ASC NULLS LAST, sp.first_name ASC
         LIMIT 300`,
        [
          academicYearId ? Number(academicYearId) : null,
          branchId ? Number(branchId) : null,
          sectionId ? Number(sectionId) : null,
          subjectId ? Number(subjectId) : null,
          status || null,
          startDate || null,
          endDate || null,
          q,
          `%${q}%`,
        ]
      )
    ).rows;
  },

  async getFacultySummaryAndRecords({ facultyId = null, branchId = null, startDate = null, endDate = null, lateOnly = false, search = '' } = {}) {
    const q = search.trim();
    const rows = (
      await query(
        `SELECT fa.*, fp.employee_code, TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS faculty_name, fp.designation,
                COALESCE(d.name, 'General') AS department_name, b.code AS branch_code
         FROM faculty_attendance fa
         JOIN faculty_profiles fp ON fp.id = fa.faculty_id AND fp.is_deleted = FALSE
         LEFT JOIN departments d ON d.id = fp.department_id
         LEFT JOIN branches b ON b.id = fa.branch_id
         WHERE ($1::uuid IS NULL OR fa.faculty_id = $1)
           AND ($2::int IS NULL OR fa.branch_id = $2)
           AND ($3::date IS NULL OR fa.attendance_date >= $3::date)
           AND ($4::date IS NULL OR fa.attendance_date <= $4::date)
           AND ($5::boolean = FALSE OR fa.is_late = TRUE OR fa.status = 'Late')
           AND ($6::text = '' OR LOWER(fp.first_name || ' ' || COALESCE(fp.last_name,'')) LIKE LOWER($7) OR LOWER(fp.employee_code) LIKE LOWER($7))
         ORDER BY fa.attendance_date DESC, fp.first_name ASC
         LIMIT 300`,
        [facultyId || null, branchId ? Number(branchId) : null, startDate || null, endDate || null, Boolean(lateOnly), q, `%${q}%`]
      )
    ).rows;

    const events = (
      await query(
        `SELECT e.*, fp.employee_code, TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS faculty_name
         FROM faculty_attendance_events e
         JOIN faculty_profiles fp ON fp.id = e.faculty_id
         WHERE ($1::uuid IS NULL OR e.faculty_id = $1)
         ORDER BY e.server_timestamp DESC LIMIT 120`,
        [facultyId || null]
      )
    ).rows;

    return { records: rows, checkEvents: events };
  },

  async listFacultyCorrections({ status = null, facultyId = null } = {}, actor) {
    const role = String(actor?.role || '').toLowerCase();
    let scopedFacId = facultyId || null;
    if (role === 'faculty') {
      const own = (await query('SELECT id FROM faculty_profiles WHERE user_id = $1 AND is_deleted = FALSE LIMIT 1', [actor.id])).rows[0];
      scopedFacId = own?.id || '00000000-0000-0000-0000-000000000000';
    }
    return (
      await query(
        `SELECT fc.*, fp.employee_code, TRIM(CONCAT(fp.first_name,' ',fp.last_name)) AS faculty_name
         FROM faculty_attendance_corrections fc
         JOIN faculty_profiles fp ON fp.id = fc.faculty_id
         WHERE ($1::text IS NULL OR UPPER(fc.status) = UPPER($1))
           AND ($2::uuid IS NULL OR fc.faculty_id = $2)
         ORDER BY fc.created_at DESC LIMIT 200`,
        [status || null, scopedFacId]
      )
    ).rows;
  },

  async submitFacultyCorrection(payload, actor) {
    const role = String(actor?.role || '').toLowerCase();
    let facId = payload.facultyId;
    if (role === 'faculty' || !facId) {
      const own = (await query('SELECT id FROM faculty_profiles WHERE user_id = $1 AND is_deleted = FALSE LIMIT 1', [actor.id])).rows[0];
      if (role === 'faculty' && own) facId = own.id;
    }
    if (!facId) throw ApiError.badRequest('Faculty profile is required', 'FACULTY_ID_REQUIRED');

    const existingAtt = (
      await query('SELECT id, status FROM faculty_attendance WHERE faculty_id = $1 AND attendance_date = $2::date LIMIT 1', [facId, payload.attendanceDate])
    ).rows[0];

    const row = (
      await query(
        `INSERT INTO faculty_attendance_corrections (
           faculty_attendance_id, faculty_id, attendance_date, current_status, requested_status,
           requested_check_in, requested_check_out, reason, status, requested_by
         ) VALUES ($1,$2,$3::date,$4,$5,$6,$7,$8,'PENDING',$9) RETURNING *`,
        [
          payload.facultyAttendanceId || existingAtt?.id || null,
          facId,
          payload.attendanceDate,
          existingAtt?.status || 'Unmarked',
          payload.requestedStatus,
          payload.requestedCheckIn || null,
          payload.requestedCheckOut || null,
          payload.reason,
          actor?.id || null,
        ]
      )
    ).rows[0];

    invalidateAttendanceCaches();
    return row;
  },

  async reviewFacultyCorrection(correctionId, { decision, remarks = '' }, actor) {
    const finalDecision = decision === 'APPROVED' ? 'APPROVED' : 'REJECTED';
    return withTransaction(async (client) => {
      const fc = (await client.query('SELECT * FROM faculty_attendance_corrections WHERE id = $1 LIMIT 1 FOR UPDATE', [correctionId])).rows[0];
      if (!fc) throw ApiError.notFound('Faculty correction request not found', 'CORRECTION_NOT_FOUND');
      if (fc.status !== 'PENDING') throw ApiError.badRequest(`Faculty correction is already ${fc.status}`);

      const upd = (
        await client.query(
          `UPDATE faculty_attendance_corrections
           SET status = $2, reviewed_by = $3, reviewed_at = CURRENT_TIMESTAMP, review_remarks = $4, updated_at = CURRENT_TIMESTAMP
           WHERE id = $1 RETURNING *`,
          [correctionId, finalDecision, actor?.id || null, remarks || null]
        )
      ).rows[0];

      if (finalDecision === 'APPROVED') {
        const facRec = (
          await client.query(
            `INSERT INTO faculty_attendance (
               institution_id, faculty_id, attendance_date, status, check_in_time, check_out_time, remarks, marked_by, updated_by
             ) VALUES (1,$1,$2::date,$3,$4,$5,$6,$7,$7)
             ON CONFLICT (faculty_id, attendance_date) DO UPDATE SET
               status = EXCLUDED.status,
               check_in_time = COALESCE(EXCLUDED.check_in_time, faculty_attendance.check_in_time),
               check_out_time = COALESCE(EXCLUDED.check_out_time, faculty_attendance.check_out_time),
               remarks = COALESCE(EXCLUDED.remarks, faculty_attendance.remarks),
               updated_by = EXCLUDED.updated_by, updated_at = CURRENT_TIMESTAMP
             RETURNING *`,
            [fc.faculty_id, fc.attendance_date, fc.requested_status, fc.requested_check_in, fc.requested_check_out, `Corrected: ${fc.reason}`, actor?.id || null]
          )
        ).rows[0];

        await client.query(
          `INSERT INTO attendance_audit_logs (action, previous_values, new_values, changed_by, reason)
           VALUES ('corrected', $1, $2, $3, $4)`,
          [
            JSON.stringify({ entity: 'faculty_attendance', facultyId: fc.faculty_id, previousStatus: fc.current_status }),
            JSON.stringify({ entity: 'faculty_attendance', facultyAttendanceId: facRec.id, status: fc.requested_status, payrollNote: fc.payroll_impact_note }),
            actor?.id || null,
            remarks || fc.reason,
          ]
        );
      }

      if (fc.requested_by) {
        await client.query(
          `INSERT INTO notifications (user_id, title, message, notification_type)
           VALUES ($1, $2, $3, 'FACULTY_ATTENDANCE_CORRECTION')`,
          [fc.requested_by, `Faculty Attendance Correction ${finalDecision}`, `Correction for ${String(fc.attendance_date).slice(0, 10)} (${fc.requested_status}) was ${finalDecision}.`]
        );
      }

      invalidateAttendanceCaches();
      return upd;
    });
  },

  async dispatchShortageAlerts(payload, actor) {
    const summary = await this.listStudentAttendanceSummary({
      academicYearId: payload.academicYearId,
      branchId: payload.branchId,
      sectionId: payload.sectionId,
    });
    const threshold = Number(payload.maxPercentage || summary[0]?.requiredPercentage || 75);
    const idSet = payload.studentIds?.length ? new Set(payload.studentIds) : null;
    const targets = summary.filter((s) => (idSet ? idSet.has(s.student_id) : s.percentage < threshold && s.totalEligibleClasses > 0));

    const today = new Date().toISOString().slice(0, 10);
    let sentCount = 0;
    let skippedCooldown = 0;

    for (const s of targets) {
      const eventKey = `SHORTAGE:${s.student_id}:${today}`;
      const dup = await query('SELECT 1 FROM attendance_alert_history WHERE event_key = $1', [eventKey]);
      if (dup.rows.length) {
        skippedCooldown++;
        continue;
      }

      const info = (
        await query(
          `SELECT sp.user_id AS student_user_id, sp.college_email, pp.user_id AS parent_user_id,
                  COALESCE(pp.email, pp.father_email, pp.mother_email) AS parent_email
           FROM student_profiles sp
           LEFT JOIN parent_student_links psl ON psl.student_id = sp.id AND psl.is_primary_contact = TRUE
           LEFT JOIN parent_profiles pp ON pp.id = psl.parent_id
           WHERE sp.id = $1 LIMIT 1`,
          [s.student_id]
        )
      ).rows[0];
      if (!info) continue;

      const msg =
        payload.messageOverride ||
        `Attendance Shortage Alert: ${s.full_name} (${s.admission_number}) currently has ${s.percentage}% attendance (minimum required: ${threshold}%). Need ${s.classesNeededForMinimum} consecutive present classes.`;
      const subj = `Attendance Shortage Warning — ${s.full_name} (${s.percentage}%)`;

      if (info.parent_user_id) {
        await query(`INSERT INTO notifications (user_id, title, message, notification_type, action_url) VALUES ($1,$2,$3,'ATTENDANCE_SHORTAGE','/dashboard/parent/attendance')`, [info.parent_user_id, subj, msg]).catch(() => {});
      }
      if (info.student_user_id) {
        await query(`INSERT INTO notifications (user_id, title, message, notification_type, action_url) VALUES ($1,$2,$3,'ATTENDANCE_SHORTAGE','/dashboard/student/attendance')`, [info.student_user_id, subj, msg]).catch(() => {});
      }

      const emailTo = info.parent_email || info.college_email || null;
      let delStatus = 'IN_APP_ONLY';
      let msgId = null;
      let errMsg = null;
      if (emailTo) {
        const mail = await sendTransactionalEmail({ to: emailTo, subject: subj, textContent: msg }).catch((e) => ({ ok: false, error: e.message }));
        delStatus = mail?.success || mail?.messageId ? 'SENT' : 'FAILED';
        msgId = mail?.messageId || null;
        errMsg = mail?.error || null;
      }

      await query(
        `INSERT INTO attendance_alert_history (
           institution_id, alert_type, recipient_user_id, recipient_email, recipient_role,
           student_id, event_key, subject, message, delivery_status, error_message, provider_message_id, sent_at
         ) VALUES (1,'SHORTAGE_WARNING',$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
         ON CONFLICT (event_key) DO NOTHING`,
        [info.parent_user_id || info.student_user_id || actor?.id || null, emailTo, info.parent_user_id ? 'parent' : 'student', s.student_id, eventKey, subj, msg, delStatus, errMsg, msgId, delStatus === 'SENT' ? new Date() : null]
      ).catch(() => {});
      sentCount++;
    }

    return { targetCount: targets.length, sentCount, skippedCooldown };
  },

  async listParentChildrenForUser(userId) {
    return (
      await query(
        `SELECT sp.id AS student_id, sp.admission_number, TRIM(CONCAT(sp.first_name,' ',sp.last_name)) AS full_name,
                b.code AS branch_code, s.code AS section_code, se.roll_number, psl.is_primary_contact
         FROM parent_profiles pp
         JOIN parent_student_links psl ON psl.parent_id = pp.id
         JOIN student_profiles sp ON sp.id = psl.student_id AND sp.is_deleted = FALSE
         LEFT JOIN student_enrollments se ON se.student_id = sp.id AND se.status = 'enrolled'
         LEFT JOIN branches b ON b.id = se.branch_id
         LEFT JOIN sections s ON s.id = se.section_id
         WHERE pp.user_id = $1
         ORDER BY psl.is_primary_contact DESC, sp.first_name ASC`,
        [userId]
      )
    ).rows;
  },
};
