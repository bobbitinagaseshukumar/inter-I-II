import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { ROLES } from '../../config/roles.js';
import { dispatchHostelNotificationTx, logHostelAuditTx } from './hostelInfraAlloc.service.js';

export const HostelOpsMessSafetyService = {
  async listTransferRequests() {
    const res = await query(`
      SELECT tr.*, sp.admission_number, TRIM(CONCAT(sp.first_name, ' ', sp.last_name)) AS student_name,
             bd.bed_code AS target_bed_code
      FROM hostel_transfer_requests tr
      JOIN student_profiles sp ON sp.id = tr.student_id
      LEFT JOIN hostel_beds bd ON bd.id = tr.target_bed_id
      ORDER BY tr.created_at DESC
    `);
    return res.rows;
  },

  async createTransferRequest(payload, actor) {
    return withTransaction(async (client) => {
      let studentId = payload.student_id;
      if (actor.role === ROLES.STUDENT) {
        studentId = (await client.query(`SELECT id FROM student_profiles WHERE user_id = $1 LIMIT 1`, [actor.id])).rows[0]?.id;
      }
      const alloc = (await client.query(`SELECT * FROM hostel_allocations WHERE student_id = $1 AND status = 'active' LIMIT 1`, [studentId])).rows[0];
      if (!alloc) throw new ApiError(404, 'No active hostel allocation found for transfer.');
      const reqNo = `HST-TRF-${Date.now().toString(36).toUpperCase()}`;
      const ins = await client.query(
        `INSERT INTO hostel_transfer_requests (request_number, student_id, current_allocation_id, target_hostel_id, target_room_id, target_bed_id, reason, requested_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
        [reqNo, studentId, alloc.id, payload.target_hostel_id || alloc.hostel_id, payload.target_room_id || null, payload.target_bed_id || null, payload.reason, actor.id]
      );
      return ins.rows[0];
    });
  },

  async listVacatingRequests() {
    const res = await query(`
      SELECT vr.*, sp.admission_number, TRIM(CONCAT(sp.first_name, ' ', sp.last_name)) AS student_name,
             al.allocation_number, h.hostel_name
      FROM hostel_vacating_requests vr
      JOIN student_profiles sp ON sp.id = vr.student_id
      JOIN hostel_allocations al ON al.id = vr.allocation_id
      JOIN hostels h ON h.id = al.hostel_id
      ORDER BY vr.created_at DESC
    `);
    return res.rows;
  },

  async submitVacatingRequest(payload, actor) {
    return withTransaction(async (client) => {
      let alloc;
      if (payload.allocation_id) {
        alloc = (await client.query(`SELECT * FROM hostel_allocations WHERE id = $1 AND status = 'active'`, [payload.allocation_id])).rows[0];
      } else {
        const spId = (await client.query(`SELECT id FROM student_profiles WHERE user_id = $1 LIMIT 1`, [actor.id])).rows[0]?.id;
        alloc = (await client.query(`SELECT * FROM hostel_allocations WHERE student_id = $1 AND status = 'active' LIMIT 1`, [spId])).rows[0];
      }
      if (!alloc) throw new ApiError(404, 'Active hostel allocation not found.');
      const reqNo = `HST-VAC-${Date.now().toString(36).toUpperCase()}`;
      const ins = await client.query(
        `INSERT INTO hostel_vacating_requests (request_number, allocation_id, student_id, requested_vacate_date, reason, requested_by)
         VALUES ($1,$2,$3,COALESCE($4::date, CURRENT_DATE),$5,$6) RETURNING *`,
        [reqNo, alloc.id, alloc.student_id, payload.requested_vacate_date || null, payload.reason, actor.id]
      );
      return ins.rows[0];
    });
  },

  async listWardens() {
    const res = await query(`
      SELECT w.*, h.hostel_name, b.block_name
      FROM hostel_wardens w
      LEFT JOIN hostels h ON h.id = w.assigned_hostel_id
      LEFT JOIN hostel_blocks b ON b.id = w.assigned_block_id
      ORDER BY w.full_name ASC
    `);
    return res.rows;
  },

  async saveWarden(payload, actorId) {
    return withTransaction(async (client) => {
      const empCode = payload.employee_code || `WRD-${String(Date.now()).slice(-6)}`;
      const ins = await client.query(
        `INSERT INTO hostel_wardens (user_id, faculty_id, employee_code, full_name, warden_role, assigned_hostel_id, assigned_block_id, phone, email)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
        [payload.user_id || null, payload.faculty_id || null, empCode, payload.full_name, payload.warden_role, payload.assigned_hostel_id || null, payload.assigned_block_id || null, payload.phone, payload.email || null]
      );
      await logHostelAuditTx(client, actorId, 'SAVE_HOSTEL_WARDEN', 'hostel_warden', ins.rows[0].id, payload);
      return ins.rows[0];
    });
  },

  async listHostelStaff() {
    const res = await query(`
      SELECT s.*, h.hostel_name, b.block_name
      FROM hostel_staff_assignments s
      LEFT JOIN hostels h ON h.id = s.hostel_id
      LEFT JOIN hostel_blocks b ON b.id = s.block_id
      ORDER BY s.full_name ASC
    `);
    return res.rows;
  },

  async saveHostelStaff(payload, actorId) {
    return withTransaction(async (client) => {
      const ins = await client.query(
        `INSERT INTO hostel_staff_assignments (user_id, full_name, staff_role, hostel_id, block_id, phone, duty_schedule)
         VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
        [payload.user_id || null, payload.full_name, payload.staff_role, payload.hostel_id || null, payload.block_id || null, payload.phone, payload.duty_schedule]
      );
      return ins.rows[0];
    });
  },

  async listHostelAttendance(filters = {}) {
    const res = await query(`
      SELECT ar.*, s.attendance_date, s.session_name, h.hostel_name, r.room_number,
             sp.admission_number, TRIM(CONCAT(sp.first_name, ' ', sp.last_name)) AS student_name
      FROM hostel_attendance_records ar
      JOIN hostel_attendance_sessions s ON s.id = ar.session_id
      JOIN hostels h ON h.id = s.hostel_id
      JOIN student_profiles sp ON sp.id = ar.student_id
      LEFT JOIN hostel_rooms r ON r.id = ar.room_id
      ORDER BY s.attendance_date DESC, ar.marked_at DESC
      LIMIT 250
    `);
    return res.rows;
  },

  async markHostelAttendance(payload, actor) {
    return withTransaction(async (client) => {
      if (actor.role === ROLES.WARDEN) {
        const assigned = await client.query(
          `SELECT 1 FROM hostel_wardens WHERE user_id = $1 AND assigned_hostel_id = $2
           UNION SELECT 1 FROM hostels WHERE chief_warden_id = $1 AND id = $2 LIMIT 1`,
          [actor.id, payload.hostel_id]
        );
        if (!assigned.rows.length) {
          throw new ApiError(403, 'Warden scope restricted: you are not assigned to this hostel.');
        }
      }

      const attDate = payload.attendance_date || new Date().toISOString().slice(0, 10);
      let sess = (await client.query(
        `SELECT * FROM hostel_attendance_sessions WHERE hostel_id = $1 AND COALESCE(block_id, '00000000-0000-0000-0000-000000000000'::uuid) = COALESCE($2::uuid, '00000000-0000-0000-0000-000000000000'::uuid) AND attendance_date = $3::date AND session_name = $4`,
        [payload.hostel_id, payload.block_id || null, attDate, payload.session_name]
      )).rows[0];

      if (!sess) {
        sess = (await client.query(
          `INSERT INTO hostel_attendance_sessions (hostel_id, block_id, attendance_date, session_name, recorded_by)
           VALUES ($1,$2,$3::date,$4,$5) RETURNING *`,
          [payload.hostel_id, payload.block_id || null, attDate, payload.session_name, actor.id]
        )).rows[0];
      }

      const results = [];
      for (const rec of payload.records) {
        const ex = (await client.query(`SELECT id FROM hostel_attendance_records WHERE session_id = $1 AND student_id = $2`, [sess.id, rec.student_id])).rows[0];
        if (ex && !payload.is_correction) {
          throw new ApiError(409, 'Duplicate hostel roll-call entry detected for student/session. Use correction mode with audit reason.');
        }
        if (ex) {
          const upd = await client.query(
            `UPDATE hostel_attendance_records SET attendance_status = $2, is_corrected = TRUE, correction_reason = $3, corrected_by = $4, remarks = COALESCE($5, remarks) WHERE id = $1 RETURNING *`,
            [ex.id, rec.attendance_status, payload.correction_reason || 'Warden correction', actor.id, rec.remarks || null]
          );
          results.push(upd.rows[0]);
        } else {
          const ins = await client.query(
            `INSERT INTO hostel_attendance_records (session_id, student_id, room_id, attendance_status, recorded_by, remarks)
             VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
            [sess.id, rec.student_id, rec.room_id || null, rec.attendance_status, actor.id, rec.remarks || null]
          );
          results.push(ins.rows[0]);
        }
      }
      await logHostelAuditTx(client, actor.id, payload.is_correction ? 'CORRECT_HOSTEL_ATTENDANCE' : 'MARK_HOSTEL_ATTENDANCE', 'hostel_attendance_session', sess.id, { count: results.length });
      return { session: sess, records: results };
    });
  },

  async listOutpasses() {
    const res = await query(`
      SELECT o.*, sp.admission_number, TRIM(CONCAT(sp.first_name, ' ', sp.last_name)) AS student_name,
             h.hostel_name
      FROM hostel_outpass_records o
      JOIN student_profiles sp ON sp.id = o.student_id
      JOIN hostels h ON h.id = o.hostel_id
      ORDER BY o.created_at DESC
      LIMIT 200
    `);
    return res.rows;
  },

  async requestOutpass(payload, actor) {
    return withTransaction(async (client) => {
      let studentId = payload.student_id;
      if (actor.role === ROLES.STUDENT) {
        studentId = (await client.query(`SELECT id FROM student_profiles WHERE user_id = $1 LIMIT 1`, [actor.id])).rows[0]?.id;
      }
      const alloc = (await client.query(`SELECT * FROM hostel_allocations WHERE student_id = $1 AND status = 'active' LIMIT 1`, [studentId])).rows[0];
      if (!alloc) throw new ApiError(409, 'Only active hostel residents may apply for a hostel outpass.');

      const outNo = `OUT-${Date.now().toString(36).toUpperCase()}-${Math.floor(10 + Math.random() * 89)}`;
      const ins = await client.query(
        `INSERT INTO hostel_outpass_records (
           outpass_number, student_id, hostel_id, allocation_id, outpass_type,
           departure_at, expected_return_at, destination, reason, emergency_contact,
           parent_consent_status, status
         ) VALUES ($1,$2,$3,$4,$5,$6::timestamptz,$7::timestamptz,$8,$9,$10,'pending','pending') RETURNING *`,
        [
          outNo, studentId, alloc.hostel_id, alloc.id, payload.outpass_type,
          payload.departure_at, payload.expected_return_at, payload.destination, payload.reason,
          payload.emergency_contact || null,
        ]
      );
      await client.query(`INSERT INTO hostel_outpass_events (outpass_id, event_type, actor_id, notes) VALUES ($1,'submitted',$2,$3)`, [ins.rows[0].id, actor.id, payload.reason]);

      const parents = await client.query(`SELECT pp.user_id FROM parent_student_links psl JOIN parent_profiles pp ON pp.id = psl.parent_id WHERE psl.student_id = $1`, [studentId]);
      for (const p of parents.rows) {
        await dispatchHostelNotificationTx(client, p.user_id, 'Hostel Outpass Consent Needed', `Outpass ${outNo} requested for ${payload.destination}.`, '/dashboard/parent/hostel');
      }
      return ins.rows[0];
    });
  },

  async processOutpassDecision(outId, payload, actor) {
    return withTransaction(async (client) => {
      const oRes = await client.query(`SELECT * FROM hostel_outpass_records WHERE id = $1 FOR UPDATE`, [outId]);
      if (!oRes.rows.length) throw new ApiError(404, 'Outpass record not found.');
      const o = oRes.rows[0];

      if (actor.role === ROLES.STUDENT) {
        throw new ApiError(403, 'Students cannot approve or consent to their own hostel outpasses.');
      }

      if (['parent_approved', 'parent_rejected'].includes(payload.action)) {
        const lnk = await client.query(
          `SELECT psl.parent_id FROM parent_student_links psl JOIN parent_profiles pp ON pp.id = psl.parent_id WHERE pp.user_id = $1 AND psl.student_id = $2`,
          [actor.id, o.student_id]
        );
        if (!lnk.rows.length) throw new ApiError(403, 'Parents can only grant or decline consent for their own linked children.');
        const upd = await client.query(
          `UPDATE hostel_outpass_records SET parent_consent_status = $2, parent_consented_by = $3, parent_consented_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`,
          [outId, payload.action === 'parent_approved' ? 'approved' : 'rejected', actor.id]
        );
        await client.query(`INSERT INTO hostel_outpass_events (outpass_id, event_type, actor_id, notes) VALUES ($1,$2,$3,$4)`, [outId, payload.action, actor.id, payload.notes || null]);
        return upd.rows[0];
      }

      if (payload.action === 'gate_exit') {
        if (o.status !== 'approved') throw new ApiError(409, 'Gate exit denied: outpass is not approved.');
        if (new Date(o.expected_return_at) < new Date()) throw new ApiError(409, 'Outpass has already expired.');
        const upd = await client.query(`UPDATE hostel_outpass_records SET status = 'exited', actual_exit_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`, [outId]);
        await client.query(`INSERT INTO hostel_outpass_events (outpass_id, event_type, actor_id, notes) VALUES ($1,'gate_exit',$2,$3)`, [outId, actor.id, payload.notes || null]);
        return upd.rows[0];
      }

      if (payload.action === 'gate_return') {
        const upd = await client.query(`UPDATE hostel_outpass_records SET status = 'returned', actual_return_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`, [outId]);
        await client.query(`INSERT INTO hostel_outpass_events (outpass_id, event_type, actor_id, notes) VALUES ($1,'gate_return',$2,$3)`, [outId, actor.id, payload.notes || null]);
        return upd.rows[0];
      }

      if (payload.action === 'approved') {
        const settings = (await client.query(`SELECT require_parent_consent_for_outpass FROM hostel_settings WHERE id = 1`)).rows[0];
        if (settings?.require_parent_consent_for_outpass && o.parent_consent_status !== 'approved') {
          throw new ApiError(409, 'Parent consent is required before outpass final approval.');
        }
      }

      const upd = await client.query(
        `UPDATE hostel_outpass_records SET status = $2::varchar, approved_by = CASE WHEN $2::text IN ('approved','rejected') THEN $3::uuid ELSE approved_by END, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`,
        [outId, payload.action, actor.id]
      );
      await client.query(`INSERT INTO hostel_outpass_events (outpass_id, event_type, actor_id, notes) VALUES ($1,$2,$3,$4)`, [outId, payload.action, actor.id, payload.notes || null]);
      return upd.rows[0];
    });
  },

  async listVisitors(actor) {
    const res = await query(`
      SELECT v.*, sp.admission_number, TRIM(CONCAT(sp.first_name, ' ', sp.last_name)) AS student_name, h.hostel_name
      FROM hostel_visitor_records v
      JOIN student_profiles sp ON sp.id = v.student_id
      JOIN hostels h ON h.id = v.hostel_id
      ORDER BY v.created_at DESC
      LIMIT 150
    `);
    return res.rows;
  },

  async registerVisitor(payload, actorId) {
    return withTransaction(async (client) => {
      const passNo = `VIS-${Date.now().toString(36).toUpperCase()}-${Math.floor(10 + Math.random() * 89)}`;
      const ins = await client.query(
        `INSERT INTO hostel_visitor_records (
           visitor_pass_number, hostel_id, student_id, visitor_name, visitor_phone,
           visitor_category, id_type, id_verified, relationship, purpose, expected_exit_at, recorded_by
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::timestamptz,$12) RETURNING *`,
        [
          passNo, payload.hostel_id, payload.student_id, payload.visitor_name, payload.visitor_phone,
          payload.visitor_category, payload.id_type, payload.id_verified, payload.relationship || null,
          payload.purpose, payload.expected_exit_at || null, actorId || null,
        ]
      );
      return ins.rows[0];
    });
  },

  async processVisitorEvent(visitorId, action, actorId) {
    return withTransaction(async (client) => {
      const v = (await client.query(`SELECT * FROM hostel_visitor_records WHERE id = $1 FOR UPDATE`, [visitorId])).rows[0];
      if (!v) throw new ApiError(404, 'Visitor record not found.');
      if (action === 'entry' && v.status === 'inside') throw new ApiError(409, 'Visitor is already inside hostel premises.');
      const nextStatus = action === 'approve' ? 'approved' : action === 'reject' ? 'rejected' : action === 'entry' ? 'inside' : 'exited';
      const upd = await client.query(
        `UPDATE hostel_visitor_records
         SET status = $2::varchar,
             approved_by = CASE WHEN $2::text IN ('approved','rejected') THEN $3::uuid ELSE approved_by END,
             actual_entry_at = CASE WHEN $2::text = 'inside' THEN CURRENT_TIMESTAMP ELSE actual_entry_at END,
             actual_exit_at = CASE WHEN $2::text = 'exited' THEN CURRENT_TIMESTAMP ELSE actual_exit_at END,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1 RETURNING *`,
        [visitorId, nextStatus, actorId || null]
      );
      return upd.rows[0];
    });
  },

  async listMessData() {
    const [fac, menus, fb] = await Promise.all([
      query(`SELECT * FROM hostel_mess_facilities ORDER BY mess_code ASC`),
      query(`SELECT m.*, f.mess_name FROM hostel_mess_menus m JOIN hostel_mess_facilities f ON f.id = m.mess_id ORDER BY m.menu_date DESC, m.meal_type ASC LIMIT 80`),
      query(`SELECT fb.*, sp.admission_number, f.mess_name FROM hostel_mess_feedback fb JOIN hostel_mess_facilities f ON f.id = fb.mess_id JOIN student_profiles sp ON sp.id = fb.student_id ORDER BY fb.created_at DESC LIMIT 80`),
    ]);
    return { facilities: fac.rows, menus: menus.rows, feedback: fb.rows };
  },

  async saveMessFacility(payload) {
    const res = await query(
      `INSERT INTO hostel_mess_facilities (mess_code, mess_name, hostel_id, location, capacity)
       VALUES ($1,$2,$3,$4,$5) ON CONFLICT (mess_code) DO UPDATE SET mess_name = EXCLUDED.mess_name RETURNING *`,
      [payload.mess_code.toUpperCase(), payload.mess_name, payload.hostel_id || null, payload.location || null, payload.capacity]
    );
    return res.rows[0];
  },

  async publishMessMenu(payload, actorId) {
    const res = await query(
      `INSERT INTO hostel_mess_menus (mess_id, menu_date, meal_type, menu_items, dietary_tags, published_by)
       VALUES ($1, COALESCE($2::date, CURRENT_DATE), $3, $4, $5, $6) RETURNING *`,
      [payload.mess_id, payload.menu_date || null, payload.meal_type, payload.menu_items, payload.dietary_tags, actorId || null]
    );
    return res.rows[0];
  },

  async markMessAttendance(payload, actorId) {
    const res = await query(
      `INSERT INTO hostel_mess_attendance (mess_id, student_id, meal_date, meal_type, verification_mode, recorded_by)
       VALUES ($1,$2,COALESCE($3::date, CURRENT_DATE),$4,$5,$6) RETURNING *`,
      [payload.mess_id, payload.student_id, payload.meal_date || null, payload.meal_type, payload.verification_mode, actorId || null]
    );
    return res.rows[0];
  },

  async submitMessFeedback(payload, actor) {
    const sp = (await query(`SELECT id FROM student_profiles WHERE user_id = $1 LIMIT 1`, [actor.id])).rows[0];
    if (!sp) throw new ApiError(404, 'Student profile required.');
    const res = await query(
      `INSERT INTO hostel_mess_feedback (mess_id, student_id, category, rating, comments, is_sensitive)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [payload.mess_id, sp.id, payload.category, payload.rating, payload.comments, payload.is_sensitive]
    );
    return res.rows[0];
  },

  async listMaintenanceAndSafety(actor) {
    const isRestrictedAllowed = [ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.HOSTEL_ADMIN, ROLES.CHIEF_WARDEN, ROLES.WARDEN].includes(actor?.role);
    const [maint, cmp, inc, disc] = await Promise.all([
      query(`SELECT m.*, h.hostel_name, r.room_number, er.request_number AS expense_request_number FROM hostel_maintenance_requests m JOIN hostels h ON h.id = m.hostel_id LEFT JOIN hostel_rooms r ON r.id = m.room_id LEFT JOIN expense_requests er ON er.id = m.expense_request_id ORDER BY m.created_at DESC LIMIT 120`),
      query(`SELECT tcl.*, c.complaint_ticket, c.subject, c.status, c.created_at, h.hostel_name FROM hostel_complaint_links tcl JOIN complaints c ON c.id = tcl.complaint_id LEFT JOIN hostels h ON h.id = tcl.hostel_id ${isRestrictedAllowed ? '' : 'WHERE c.submitted_by = $1'} ORDER BY c.created_at DESC LIMIT 120`, isRestrictedAllowed ? [] : [actor.id]),
      query(`SELECT i.*, h.hostel_name FROM hostel_incidents i JOIN hostels h ON h.id = i.hostel_id ORDER BY i.created_at DESC LIMIT 100`),
      isRestrictedAllowed
        ? query(`SELECT d.*, h.hostel_name, sp.admission_number FROM hostel_discipline_records d JOIN hostels h ON h.id = d.hostel_id JOIN student_profiles sp ON sp.id = d.student_id ORDER BY d.created_at DESC LIMIT 100`)
        : Promise.resolve({ rows: [] }),
    ]);
    return { maintenance: maint.rows, complaints: cmp.rows, incidents: inc.rows, discipline: disc.rows };
  },

  async createMaintenance(payload, actorId) {
    return withTransaction(async (client) => {
      let expReqId = null;
      if (payload.create_expense_request && Number(payload.estimated_cost || 0) > 0) {
        const expCatId = (await client.query(`SELECT id FROM expense_categories WHERE code = 'HOSTEL-OPS' LIMIT 1`)).rows[0]?.id;
        if (expCatId) {
          const reqNo = `EXP-HSM-${Date.now().toString(36).toUpperCase()}`;
          const er = await client.query(
            `INSERT INTO expense_requests (request_number, title, description, expense_type, category_id, requested_by, estimated_amount, approval_status, payment_status)
             VALUES ($1,$2,$3,'maintenance',$4,$5,$6,'pending_principal','unpaid') RETURNING id`,
            [reqNo, `Hostel Maint: ${payload.issue_category}`, payload.description, expCatId, actorId, payload.estimated_cost]
          );
          expReqId = er.rows[0].id;
        }
      }
      const tkt = `HMNT-${Date.now().toString(36).toUpperCase()}-${Math.floor(10 + Math.random() * 89)}`;
      const ins = await client.query(
        `INSERT INTO hostel_maintenance_requests (ticket_number, hostel_id, block_id, room_id, issue_category, description, priority, estimated_cost, expense_request_id, reported_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
        [tkt, payload.hostel_id, payload.block_id || null, payload.room_id || null, payload.issue_category, payload.description, payload.priority, payload.estimated_cost, expReqId, actorId || null]
      );
      return ins.rows[0];
    });
  },

  async submitHostelComplaint(payload, actorId) {
    return withTransaction(async (client) => {
      const sp = (await client.query(`SELECT id FROM student_profiles WHERE user_id = $1 LIMIT 1`, [actorId])).rows[0];
      const ticket = `HST-CMP-${Date.now().toString(36).toUpperCase()}-${Math.floor(10 + Math.random() * 89)}`;
      const c = (await client.query(
        `INSERT INTO complaints (complaint_ticket, submitted_by, category, subject, description, is_confidential, status)
         VALUES ($1,$2,'Infrastructure',$3,$4,$5,'open') RETURNING *`,
        [ticket, actorId, `[Hostel: ${payload.hostel_category}] ${payload.subject}`, payload.description, payload.is_confidential]
      )).rows[0];
      await client.query(
        `INSERT INTO hostel_complaint_links (complaint_id, hostel_id, room_id, student_id, hostel_category, is_confidential)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [c.id, payload.hostel_id || null, payload.room_id || null, sp?.id || null, payload.hostel_category, payload.is_confidential]
      );
      return c;
    });
  },

  async createDisciplineRecord(payload, actorId) {
    const caseNo = `DSC-${Date.now().toString(36).toUpperCase()}`;
    const res = await query(
      `INSERT INTO hostel_discipline_records (case_number, student_id, hostel_id, incident_category, description, action_taken, reported_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [caseNo, payload.student_id, payload.hostel_id, payload.incident_category, payload.description, payload.action_taken || null, actorId || null]
    );
    return res.rows[0];
  },

  async createIncident(payload, actorId) {
    return withTransaction(async (client) => {
      const incNo = `HINC-${Date.now().toString(36).toUpperCase()}`;
      const ins = await client.query(
        `INSERT INTO hostel_incidents (incident_number, hostel_id, location_detail, incident_type, severity, description, immediate_action, notify_parents, reported_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
        [incNo, payload.hostel_id, payload.location_detail || null, payload.incident_type, payload.severity, payload.description, payload.immediate_action || null, payload.notify_parents, actorId || null]
      );
      return ins.rows[0];
    });
  },

  async updateSettings(payload, actorId) {
    const res = await query(
      `UPDATE hostel_settings
       SET is_hostel_module_enabled = COALESCE($1, is_hostel_module_enabled),
           enforce_gender_eligibility = COALESCE($2, enforce_gender_eligibility),
           require_parent_consent_for_outpass = COALESCE($3, require_parent_consent_for_outpass),
           auto_generate_hostel_fee = COALESCE($4, auto_generate_hostel_fee),
           allow_student_transfer_request = COALESCE($5, allow_student_transfer_request),
           privacy_hide_roommate_contact = COALESCE($6, privacy_hide_roommate_contact),
           updated_by = $7, updated_at = CURRENT_TIMESTAMP
       WHERE id = 1 RETURNING *`,
      [payload.is_hostel_module_enabled, payload.enforce_gender_eligibility, payload.require_parent_consent_for_outpass, payload.auto_generate_hostel_fee, payload.allow_student_transfer_request, payload.privacy_hide_roommate_contact, actorId || null]
    );
    return res.rows[0];
  },

  async getMyHostelOverview(actor) {
    if (actor.role === ROLES.PARENT) {
      const childrenRes = await query(
        `SELECT sp.id AS student_id, sp.admission_number, TRIM(CONCAT(sp.first_name, ' ', sp.last_name)) AS student_name
         FROM parent_student_links psl
         JOIN parent_profiles pp ON pp.id = psl.parent_id
         JOIN student_profiles sp ON sp.id = psl.student_id
         WHERE pp.user_id = $1`,
        [actor.id]
      );
      const children = [];
      for (const ch of childrenRes.rows) {
        const [al, outpasses, fees] = await Promise.all([
          query(`SELECT al.*, h.hostel_name, h.emergency_contact, b.block_name, r.room_number, bd.bed_number FROM hostel_allocations al JOIN hostels h ON h.id = al.hostel_id JOIN hostel_blocks b ON b.id = al.block_id JOIN hostel_rooms r ON r.id = al.room_id JOIN hostel_beds bd ON bd.id = al.bed_id WHERE al.student_id = $1 AND al.status = 'active' LIMIT 1`, [ch.student_id]),
          query(`SELECT * FROM hostel_outpass_records WHERE student_id = $1 ORDER BY created_at DESC LIMIT 10`, [ch.student_id]),
          query(`SELECT sfc.* FROM student_fee_charges sfc JOIN fee_heads fh ON fh.id = sfc.fee_head_id JOIN student_fee_accounts sfa ON sfa.id = sfc.student_fee_account_id WHERE sfa.student_id = $1 AND fh.code = 'HOSTEL'`, [ch.student_id]),
        ]);
        children.push({ ...ch, active_allocation: al.rows[0] || null, outpasses: outpasses.rows, fee_charges: fees.rows });
      }
      return { role: 'parent', children };
    }

    const sp = (await query(`SELECT id FROM student_profiles WHERE user_id = $1 LIMIT 1`, [actor.id])).rows[0];
    if (!sp) return { role: actor.role, active_allocation: null, applications: [], outpasses: [], menus: [] };
    const [al, apps, outpasses, fees, menus] = await Promise.all([
      query(`SELECT al.*, h.hostel_name, b.block_name, r.room_number, bd.bed_number FROM hostel_allocations al JOIN hostels h ON h.id = al.hostel_id JOIN hostel_blocks b ON b.id = al.block_id JOIN hostel_rooms r ON r.id = al.room_id JOIN hostel_beds bd ON bd.id = al.bed_id WHERE al.student_id = $1 AND al.status = 'active' LIMIT 1`, [sp.id]),
      query(`SELECT a.*, h.hostel_name FROM hostel_applications a LEFT JOIN hostels h ON h.id = a.preferred_hostel_id WHERE a.student_id = $1 ORDER BY a.created_at DESC LIMIT 10`, [sp.id]),
      query(`SELECT * FROM hostel_outpass_records WHERE student_id = $1 ORDER BY created_at DESC LIMIT 15`, [sp.id]),
      query(`SELECT sfc.* FROM student_fee_charges sfc JOIN fee_heads fh ON fh.id = sfc.fee_head_id JOIN student_fee_accounts sfa ON sfa.id = sfc.student_fee_account_id WHERE sfa.student_id = $1 AND fh.code = 'HOSTEL'`, [sp.id]),
      query(`SELECT m.*, f.mess_name FROM hostel_mess_menus m JOIN hostel_mess_facilities f ON f.id = m.mess_id WHERE m.is_published = TRUE ORDER BY m.menu_date DESC LIMIT 20`),
    ]);
    return { role: 'student', active_allocation: al.rows[0] || null, applications: apps.rows, outpasses: outpasses.rows, fee_charges: fees.rows, menus: menus.rows };
  },
};
