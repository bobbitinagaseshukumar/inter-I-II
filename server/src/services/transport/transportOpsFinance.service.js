import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { ROLES } from '../../config/roles.js';
import {
  assertVehicleAndDriverEligibleTx,
  dispatchTransportNotificationTx,
  logTransportAuditTx,
} from './transportFleetRoutes.service.js';

export const TransportOpsFinanceService = {
  async listFeeConfigs() {
    const res = await query(`
      SELECT c.*, r.route_name, r.route_code, ay.name AS academic_year_name, fh.name AS fee_head_name
      FROM transport_fee_configurations c
      LEFT JOIN transport_routes r ON r.id = c.route_id
      LEFT JOIN academic_years ay ON ay.id = c.academic_year_id
      LEFT JOIN fee_heads fh ON fh.id = c.fee_head_id
      ORDER BY c.created_at DESC
    `);
    return res.rows;
  },

  async saveFeeConfig(payload, actorId) {
    return withTransaction(async (client) => {
      const fhRes = await client.query(`SELECT id FROM fee_heads WHERE code = 'TRANSPORT_FEE' LIMIT 1`);
      const feeHeadId = fhRes.rows[0]?.id || null;
      const ayId = payload.academic_year_id || (await client.query(`SELECT id FROM academic_years WHERE is_current = TRUE LIMIT 1`)).rows[0]?.id || null;

      const ins = await client.query(
        `INSERT INTO transport_fee_configurations (
           academic_year_id, route_id, pickup_zone, fee_head_id, fee_amount,
           payment_frequency, installment_count, concession_eligible, is_active, created_by
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
         RETURNING *`,
        [
          ayId, payload.route_id || null, payload.pickup_zone, feeHeadId, payload.fee_amount,
          payload.payment_frequency, payload.installment_count, payload.concession_eligible,
          payload.is_active, actorId || null,
        ]
      );
      await logTransportAuditTx(client, actorId, 'SAVE_TRANSPORT_FEE_CONFIG', 'transport_fee_configuration', ins.rows[0].id, payload);
      return ins.rows[0];
    });
  },

  async listApplications(filters = {}) {
    const params = [];
    const conds = ['1=1'];
    if (filters.status) {
      params.push(filters.status);
      conds.push(`a.status = $${params.length}`);
    }
    if (filters.routeId) {
      params.push(filters.routeId);
      conds.push(`a.requested_route_id = $${params.length}`);
    }
    const res = await query(
      `SELECT a.*, sp.admission_number, TRIM(CONCAT(sp.first_name, ' ', sp.last_name)) AS student_name,
              b.name AS branch_name, s.name AS section_name, ay.name AS academic_year_name,
              r.route_name, r.route_code, st.stop_name AS pickup_stop_name, dst.stop_name AS drop_stop_name
       FROM transport_applications a
       JOIN student_profiles sp ON sp.id = a.student_id
       LEFT JOIN branches b ON b.id = a.branch_id
       LEFT JOIN sections s ON s.id = a.section_id
       LEFT JOIN academic_years ay ON ay.id = a.academic_year_id
       JOIN transport_routes r ON r.id = a.requested_route_id
       LEFT JOIN transport_route_stops st ON st.id = a.requested_pickup_stop_id
       LEFT JOIN transport_route_stops dst ON dst.id = a.requested_drop_stop_id
       WHERE ${conds.join(' AND ')}
       ORDER BY a.created_at DESC
       LIMIT 200`,
      params
    );
    return res.rows;
  },

  async submitApplication(payload, actor) {
    return withTransaction(async (client) => {
      let studentId = payload.student_id || null;
      let parentId = null;

      if (actor.role === ROLES.STUDENT) {
        const spRes = await client.query(`SELECT id FROM student_profiles WHERE user_id = $1 AND is_deleted = FALSE LIMIT 1`, [actor.id]);
        if (!spRes.rows.length) throw new ApiError(404, 'Student profile not found.');
        studentId = spRes.rows[0].id;
      } else if (actor.role === ROLES.PARENT) {
        if (!studentId) throw new ApiError(400, 'student_id is required when a parent submits a transport application.');
        const linkRes = await client.query(
          `SELECT psl.parent_id FROM parent_student_links psl
           JOIN parent_profiles pp ON pp.id = psl.parent_id
           WHERE pp.user_id = $1 AND psl.student_id = $2 LIMIT 1`,
          [actor.id, studentId]
        );
        if (!linkRes.rows.length) {
          throw new ApiError(403, 'Parents may only apply for college transport on behalf of their own linked children.');
        }
        parentId = linkRes.rows[0].parent_id;
      } else if (!studentId) {
        throw new ApiError(400, 'student_id is required.');
      }

      // Duplicate active application check
      const reqType = payload.request_type || 'new';
      const dupRes = await client.query(
        `SELECT id, application_number FROM transport_applications
         WHERE student_id = $1 AND status IN ('pending', 'under_review', 'waitlisted')
         LIMIT 1`,
        [studentId]
      );
      if (dupRes.rows.length) {
        throw new ApiError(409, `Student already has an open transport request (${dupRes.rows[0].application_number}).`);
      }

      const activeAsgn = await client.query(
        `SELECT id FROM transport_student_assignments WHERE student_id = $1 AND status = 'active' LIMIT 1`,
        [studentId]
      );
      if (reqType === 'new' && activeAsgn.rows.length) {
        throw new ApiError(409, 'Student already has an active transport route assignment. Submit a Route Change or Withdrawal request instead.');
      }
      if (['route_change', 'stop_change', 'withdrawal'].includes(reqType) && !activeAsgn.rows.length) {
        throw new ApiError(409, `Cannot submit "${reqType}" without an active transport assignment.`);
      }

      const routeRes = await client.query(`SELECT * FROM transport_routes WHERE id = $1 AND status = 'active'`, [payload.requested_route_id]);
      if (!routeRes.rows.length) throw new ApiError(404, 'Selected transport route is not active.');

      const enrRes = await client.query(
        `SELECT academic_year_id, branch_id, section_id FROM student_enrollments
         WHERE student_id = $1 ORDER BY created_at DESC LIMIT 1`,
        [studentId]
      );
      const enr = enrRes.rows[0] || {};
      const ayId = enr.academic_year_id || (await client.query(`SELECT id FROM academic_years WHERE is_current = TRUE LIMIT 1`)).rows[0]?.id || null;

      const appNumber = `TRN-APP-${Date.now().toString(36).toUpperCase()}-${Math.floor(10 + Math.random() * 89)}`;
      const ins = await client.query(
        `INSERT INTO transport_applications (
           application_number, student_id, parent_id, academic_year_id, branch_id, section_id,
           request_type, requested_route_id, requested_pickup_stop_id, requested_drop_stop_id,
           contact_number, emergency_contact, remarks, status, submitted_by
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'pending',$14)
         RETURNING *`,
        [
          appNumber, studentId, parentId, ayId, enr.branch_id || null, enr.section_id || null,
          reqType, payload.requested_route_id, payload.requested_pickup_stop_id || null, payload.requested_drop_stop_id || null,
          payload.contact_number, payload.emergency_contact || null, payload.remarks || null, actor.id,
        ]
      );

      await client.query(
        `INSERT INTO transport_application_history (application_id, previous_status, new_status, remarks, changed_by)
         VALUES ($1, 'NEW', 'pending', 'Application submitted', $2)`,
        [ins.rows[0].id, actor.id]
      );
      await logTransportAuditTx(client, actor.id, 'SUBMIT_TRANSPORT_APP', 'transport_application', ins.rows[0].id, { application_number: appNumber });
      return ins.rows[0];
    });
  },

  async reviewAndAssignApplication(appId, payload, actorId) {
    return withTransaction(async (client) => {
      const appRes = await client.query(`SELECT * FROM transport_applications WHERE id = $1 FOR UPDATE`, [appId]);
      if (!appRes.rows.length) throw new ApiError(404, 'Transport application not found.');
      const app = appRes.rows[0];
      if (!['pending', 'under_review', 'waitlisted', 'info_requested'].includes(app.status)) {
        throw new ApiError(409, `Application ${app.application_number} is already "${app.status}".`);
      }

      if (payload.decision !== 'approved') {
        const upd = await client.query(
          `UPDATE transport_applications
           SET status = $2, review_notes = $3, reviewed_by = $4, reviewed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
           WHERE id = $1 RETURNING *`,
          [appId, payload.decision, payload.review_notes || null, actorId || null]
        );
        await client.query(
          `INSERT INTO transport_application_history (application_id, previous_status, new_status, remarks, changed_by)
           VALUES ($1, $2, $3, $4, $5)`,
          [appId, app.status, payload.decision, payload.review_notes || null, actorId || null]
        );
        const stuUser = (await client.query(`SELECT user_id FROM student_profiles WHERE id = $1`, [app.student_id])).rows[0]?.user_id;
        await dispatchTransportNotificationTx(client, stuUser, `Transport Application ${payload.decision.toUpperCase()}`, `Application ${app.application_number} is now ${payload.decision}.`);
        return { application: upd.rows[0], assignment: null };
      }

      if (payload.decision === 'approved' && app.request_type === 'withdrawal') {
        await client.query(
          `UPDATE transport_student_assignments SET status = 'cancelled', effective_to = CURRENT_DATE, updated_at = CURRENT_TIMESTAMP
           WHERE student_id = $1 AND status = 'active'`,
          [app.student_id]
        );
        await client.query(
          `UPDATE transport_passes SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP
           WHERE student_id = $1 AND status = 'active'`,
          [app.student_id]
        );
        const updApp = await client.query(
          `UPDATE transport_applications
           SET status = 'approved', review_notes = $2, reviewed_by = $3, reviewed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
           WHERE id = $1 RETURNING *`,
          [appId, payload.review_notes || 'Transport withdrawal approved', actorId || null]
        );
        await client.query(
          `INSERT INTO transport_application_history (application_id, previous_status, new_status, remarks, changed_by)
           VALUES ($1, $2, 'approved', $3, $4)`,
          [appId, app.status, payload.review_notes || 'Withdrawal approved', actorId || null]
        );
        const stuUser = (await client.query(`SELECT user_id FROM student_profiles WHERE id = $1`, [app.student_id])).rows[0]?.user_id;
        await dispatchTransportNotificationTx(client, stuUser, 'Transport Withdrawal Approved', `Your transport withdrawal (${app.application_number}) has been processed.`);
        await logTransportAuditTx(client, actorId, 'APPROVE_TRANSPORT_WITHDRAWAL', 'transport_application', appId, { student_id: app.student_id });
        return { application: updApp.rows[0], assignment: null };
      }

      // 1. Resolve Vehicle (either explicitly provided or currently assigned to the route)
      let vehicleId = payload.vehicle_id || null;
      if (!vehicleId) {
        const rva = await client.query(
          `SELECT vehicle_id FROM transport_route_vehicle_assignments WHERE route_id = $1 AND is_active = TRUE LIMIT 1`,
          [app.requested_route_id]
        );
        vehicleId = rva.rows[0]?.vehicle_id || null;
      }
      if (!vehicleId) {
        throw new ApiError(409, 'Assign an active vehicle to this route before approving student applications.');
      }

      // 2. Lock Vehicle row FOR UPDATE to enforce capacity atomically under concurrency!
      const vRes = await client.query(`SELECT * FROM transport_vehicles WHERE id = $1 FOR UPDATE`, [vehicleId]);
      if (!vRes.rows.length) throw new ApiError(404, 'Assigned vehicle not found.');
      const vehicle = vRes.rows[0];
      if (['under_maintenance', 'out_of_service', 'retired'].includes(vehicle.status)) {
        throw new ApiError(409, `Vehicle ${vehicle.registration_number} is "${vehicle.status}" and cannot accept passengers.`);
      }

      const capRule = (await client.query(`SELECT * FROM transport_capacity_rules WHERE vehicle_id = $1`, [vehicleId])).rows[0];
      const reserved = Number(capRule?.reserved_seats_count ?? vehicle.reserved_seats ?? 0);
      const usableCapacity = Math.max(0, Number(vehicle.seating_capacity) - reserved);

      const occupiedRes = await client.query(
        `SELECT
           (SELECT COUNT(*)::int FROM transport_student_assignments WHERE vehicle_id = $1 AND status = 'active') +
           (SELECT COUNT(*)::int FROM transport_faculty_assignments WHERE vehicle_id = $1 AND status = 'active') AS occupied`,
        [vehicleId]
      );
      if (Number(occupiedRes.rows[0].occupied) >= usableCapacity) {
        throw new ApiError(409, `Vehicle ${vehicle.registration_number} is at full usable capacity (${occupiedRes.rows[0].occupied}/${usableCapacity}). Move to waitlist or assign larger vehicle.`);
      }

      const pickupStopId = payload.pickup_stop_id || app.requested_pickup_stop_id || null;
      const dropStopId = payload.drop_stop_id || app.requested_drop_stop_id || pickupStopId;

      let pickupSnapshot = 'Main Pickup';
      let pickupZone = 'Standard Zone';
      if (pickupStopId) {
        const stRow = (await client.query(`SELECT stop_name, pickup_zone FROM transport_route_stops WHERE id = $1`, [pickupStopId])).rows[0];
        if (stRow) {
          pickupSnapshot = stRow.stop_name;
          pickupZone = stRow.pickup_zone || 'Standard Zone';
        }
      }
      let dropSnapshot = pickupSnapshot;
      if (dropStopId) {
        const dtRow = (await client.query(`SELECT stop_name FROM transport_route_stops WHERE id = $1`, [dropStopId])).rows[0];
        if (dtRow) dropSnapshot = dtRow.stop_name;
      }

      // 3. Fee Integration via Existing student_fee_accounts + student_fee_charges (Zero duplicate transport fee)
      let feeAccountId = null;
      let feeChargeId = null;
      let feeAmount = 0;

      const settings = (await client.query(`SELECT auto_generate_transport_fee FROM transport_settings WHERE id = 1`)).rows[0];
      if (!settings || settings.auto_generate_transport_fee !== false) {
        const feeHead = (await client.query(`SELECT id, default_amount FROM fee_heads WHERE code = 'TRANSPORT_FEE' LIMIT 1`)).rows[0];
        if (feeHead) {
          const cfg = (await client.query(
            `SELECT * FROM transport_fee_configurations
             WHERE is_active = TRUE
               AND (route_id IS NULL OR route_id = $1)
               AND (academic_year_id IS NULL OR academic_year_id = $2)
             ORDER BY (CASE WHEN route_id IS NOT NULL THEN 2 ELSE 0 END + CASE WHEN LOWER(pickup_zone) = LOWER($3) THEN 1 ELSE 0 END) DESC
             LIMIT 1`,
            [app.requested_route_id, app.academic_year_id || null, pickupZone]
          )).rows[0];
          feeAmount = Number(cfg?.fee_amount ?? feeHead.default_amount ?? 0);

          if (feeAmount > 0) {
            let accRow = (await client.query(
              `SELECT * FROM student_fee_accounts WHERE student_id = $1 ORDER BY created_at DESC LIMIT 1 FOR UPDATE`,
              [app.student_id]
            )).rows[0];

            if (!accRow && app.academic_year_id) {
              const fsRow = (await client.query(`SELECT id FROM fee_structures WHERE is_active = TRUE LIMIT 1`)).rows[0];
              if (fsRow) {
                accRow = (await client.query(
                  `INSERT INTO student_fee_accounts (student_id, academic_year_id, fee_structure_id, total_fee, net_payable, total_paid, balance_due, status)
                   VALUES ($1,$2,$3,0,0,0,0,'unpaid') RETURNING *`,
                  [app.student_id, app.academic_year_id, fsRow.id]
                )).rows[0];
              }
            }

            if (accRow) {
              feeAccountId = accRow.id;
              const existingCharge = (await client.query(
                `SELECT id FROM student_fee_charges WHERE student_fee_account_id = $1 AND fee_head_id = $2 LIMIT 1`,
                [accRow.id, feeHead.id]
              )).rows[0];

              if (!existingCharge) {
                const chIns = await client.query(
                  `INSERT INTO student_fee_charges (
                     student_fee_account_id, fee_head_id, charge_amount, discount_amount, net_amount, paid_amount, balance_amount, is_optional, is_opted_in
                   ) VALUES ($1,$2,$3,0,$3,0,$3,TRUE,TRUE) RETURNING *`,
                  [accRow.id, feeHead.id, feeAmount]
                );
                feeChargeId = chIns.rows[0].id;
                await client.query(
                  `UPDATE student_fee_accounts
                   SET total_fee = total_fee + $2,
                       net_payable = net_payable + $2,
                       balance_due = balance_due + $2,
                       status = CASE WHEN balance_due + $2 > 0 AND total_paid > 0 THEN 'partially_paid' WHEN balance_due + $2 > 0 THEN 'unpaid' ELSE status END,
                       updated_at = CURRENT_TIMESTAMP
                   WHERE id = $1`,
                  [accRow.id, feeAmount]
                );
              } else {
                feeChargeId = existingCharge.id;
              }
            }
          }
        }
      }

      // Close any prior active assignment cleanly to preserve history
      await client.query(
        `UPDATE transport_student_assignments SET status = 'changed', effective_to = CURRENT_DATE, updated_at = CURRENT_TIMESTAMP
         WHERE student_id = $1 AND status = 'active'`,
        [app.student_id]
      );

      const asgnIns = await client.query(
        `INSERT INTO transport_student_assignments (
           application_id, student_id, academic_year_id, route_id, vehicle_id,
           pickup_stop_id, drop_stop_id, pickup_stop_name_snapshot, drop_stop_name_snapshot,
           fee_account_id, fee_charge_id, fee_amount, status, assigned_by
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'active',$13)
         RETURNING *`,
        [
          appId, app.student_id, app.academic_year_id, app.requested_route_id, vehicleId,
          pickupStopId, dropStopId, pickupSnapshot, dropSnapshot,
          feeAccountId, feeChargeId, feeAmount, actorId || null,
        ]
      );

      // Auto-issue Digital Bus Pass (cancelling any prior active pass)
      await client.query(
        `UPDATE transport_passes SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP WHERE student_id = $1 AND status = 'active'`,
        [app.student_id]
      );
      const passNo = `TRN-PASS-${Date.now().toString(36).toUpperCase()}-${Math.floor(10 + Math.random() * 89)}`;
      const qrToken = `TRNQR-${app.student_id.slice(0, 8).toUpperCase()}-${Date.now().toString(36).toUpperCase()}`;
      await client.query(
        `INSERT INTO transport_passes (
           pass_number, assignment_id, student_id, route_id, vehicle_id,
           pickup_stop_name, drop_stop_name, qr_token, status, issued_by
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'active',$9)`,
        [passNo, asgnIns.rows[0].id, app.student_id, app.requested_route_id, vehicleId, pickupSnapshot, dropSnapshot, qrToken, actorId || null]
      );

      const updApp = await client.query(
        `UPDATE transport_applications
         SET status = 'approved', review_notes = $2, reviewed_by = $3, reviewed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
         WHERE id = $1 RETURNING *`,
        [appId, payload.review_notes || 'Approved and assigned cleanly', actorId || null]
      );
      await client.query(
        `INSERT INTO transport_application_history (application_id, previous_status, new_status, remarks, changed_by)
         VALUES ($1, $2, 'approved', $3, $4)`,
        [appId, app.status, payload.review_notes || 'Approved', actorId || null]
      );

      // Notify student + linked parents
      const stuUser = (await client.query(`SELECT user_id FROM student_profiles WHERE id = $1`, [app.student_id])).rows[0]?.user_id;
      await dispatchTransportNotificationTx(
        client,
        stuUser,
        'College Transport Approved',
        `Assigned vehicle ${vehicle.registration_number} (${pickupSnapshot}). Transport fee linked: ₹${feeAmount.toFixed(2)}.`
      );
      const parents = await client.query(
        `SELECT pp.user_id FROM parent_student_links psl JOIN parent_profiles pp ON pp.id = psl.parent_id WHERE psl.student_id = $1`,
        [app.student_id]
      );
      for (const p of parents.rows) {
        await dispatchTransportNotificationTx(
          client,
          p.user_id,
          'Student Transport Route Assigned',
          `Vehicle ${vehicle.registration_number} approved for stop ${pickupSnapshot}.`,
          '/dashboard/parent/transport'
        );
      }

      await logTransportAuditTx(client, actorId, 'APPROVE_ASSIGN_TRANSPORT', 'transport_student_assignment', asgnIns.rows[0].id, {
        application_number: app.application_number,
        vehicle_id: vehicleId,
        fee_amount: feeAmount,
      });
      return { application: updApp.rows[0], assignment: asgnIns.rows[0] };
    });
  },

  async listStudentAssignments() {
    const res = await query(`
      SELECT sa.*, sp.admission_number, TRIM(CONCAT(sp.first_name, ' ', sp.last_name)) AS student_name,
             r.route_name, r.route_code, v.registration_number, v.vehicle_name
      FROM transport_student_assignments sa
      JOIN student_profiles sp ON sp.id = sa.student_id
      JOIN transport_routes r ON r.id = sa.route_id
      LEFT JOIN transport_vehicles v ON v.id = sa.vehicle_id
      ORDER BY CASE WHEN sa.status = 'active' THEN 0 ELSE 1 END, sa.created_at DESC
      LIMIT 250
    `);
    return res.rows;
  },

  async listFacultyAssignments() {
    const res = await query(`
      SELECT fa.*, fp.employee_code, TRIM(CONCAT(fp.first_name, ' ', fp.last_name)) AS faculty_name,
             r.route_name, r.route_code, v.registration_number
      FROM transport_faculty_assignments fa
      JOIN faculty_profiles fp ON fp.id = fa.faculty_id
      JOIN transport_routes r ON r.id = fa.route_id
      LEFT JOIN transport_vehicles v ON v.id = fa.vehicle_id
      ORDER BY CASE WHEN fa.status = 'active' THEN 0 ELSE 1 END, fa.created_at DESC
      LIMIT 200
    `);
    return res.rows;
  },

  async assignFacultyTransport(payload, actorId) {
    return withTransaction(async (client) => {
      const vRes = await client.query(`SELECT * FROM transport_vehicles WHERE id = $1 FOR UPDATE`, [payload.vehicle_id]);
      if (!vRes.rows.length) throw new ApiError(404, 'Vehicle not found.');
      const vehicle = vRes.rows[0];
      const usableCap = Math.max(0, Number(vehicle.seating_capacity) - Number(vehicle.reserved_seats || 0));
      const occRes = await client.query(
        `SELECT (SELECT COUNT(*)::int FROM transport_student_assignments WHERE vehicle_id = $1 AND status = 'active') +
                (SELECT COUNT(*)::int FROM transport_faculty_assignments WHERE vehicle_id = $1 AND status = 'active') AS occ`,
        [payload.vehicle_id]
      );
      if (Number(occRes.rows[0].occ) >= usableCap) {
        throw new ApiError(409, `Vehicle ${vehicle.registration_number} has zero remaining seats.`);
      }

      const fac = (await client.query(`SELECT user_id FROM faculty_profiles WHERE id = $1`, [payload.faculty_id])).rows[0];
      if (!fac) throw new ApiError(404, 'Faculty profile not found.');

      let stopName = null;
      if (payload.pickup_stop_id) {
        stopName = (await client.query(`SELECT stop_name FROM transport_route_stops WHERE id = $1`, [payload.pickup_stop_id])).rows[0]?.stop_name || null;
      }

      await client.query(
        `UPDATE transport_faculty_assignments SET status = 'changed', effective_to = CURRENT_DATE, updated_at = CURRENT_TIMESTAMP
         WHERE faculty_id = $1 AND status = 'active'`,
        [payload.faculty_id]
      );

      const ins = await client.query(
        `INSERT INTO transport_faculty_assignments (
           faculty_id, user_id, route_id, vehicle_id, pickup_stop_id, drop_stop_id, pickup_stop_name_snapshot, effective_from, status, assigned_by
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,COALESCE($8::date, CURRENT_DATE),'active',$9)
         RETURNING *`,
        [payload.faculty_id, fac.user_id, payload.route_id, payload.vehicle_id, payload.pickup_stop_id || null, payload.drop_stop_id || null, stopName, payload.effective_from || null, actorId || null]
      );
      await logTransportAuditTx(client, actorId, 'ASSIGN_FACULTY_TRANSPORT', 'transport_faculty_assignment', ins.rows[0].id, payload);
      return ins.rows[0];
    });
  },

  async getTransportFeeLedger() {
    const res = await query(`
      SELECT sfc.*, sfa.student_id, sfa.status AS account_status,
             sp.admission_number, TRIM(CONCAT(sp.first_name, ' ', sp.last_name)) AS student_name,
             r.route_name, r.route_code, sa.pickup_stop_name_snapshot
      FROM student_fee_charges sfc
      JOIN fee_heads fh ON fh.id = sfc.fee_head_id
      JOIN student_fee_accounts sfa ON sfa.id = sfc.student_fee_account_id
      JOIN student_profiles sp ON sp.id = sfa.student_id
      LEFT JOIN transport_student_assignments sa ON sa.fee_charge_id = sfc.id AND sa.status = 'active'
      LEFT JOIN transport_routes r ON r.id = sa.route_id
      WHERE fh.code = 'TRANSPORT_FEE'
      ORDER BY sfc.created_at DESC
      LIMIT 250
    `);
    return res.rows;
  },

  async listTrips(filters = {}) {
    const params = [];
    const conds = ['1=1'];
    if (filters.date) {
      params.push(filters.date);
      conds.push(`t.trip_date = $${params.length}::date`);
    }
    const res = await query(
      `SELECT t.*, r.route_name, r.route_code, v.registration_number, v.vehicle_name,
              d.full_name AS driver_name, c.full_name AS conductor_name
       FROM transport_trip_schedules t
       JOIN transport_routes r ON r.id = t.route_id
       JOIN transport_vehicles v ON v.id = t.vehicle_id
       LEFT JOIN transport_drivers d ON d.id = t.driver_id
       LEFT JOIN transport_conductors c ON c.id = t.conductor_id
       WHERE ${conds.join(' AND ')}
       ORDER BY t.trip_date DESC, t.scheduled_departure DESC
       LIMIT 200`,
      params
    );
    return res.rows;
  },

  async createTrip(payload, actorId) {
    return withTransaction(async (client) => {
      await assertVehicleAndDriverEligibleTx(client, payload.vehicle_id, payload.driver_id);

      const tripNo = `TRP-${Date.now().toString(36).toUpperCase()}-${Math.floor(10 + Math.random() * 89)}`;
      const ins = await client.query(
        `INSERT INTO transport_trip_schedules (
           trip_number, trip_date, route_id, vehicle_id, driver_id, conductor_id,
           trip_type, scheduled_departure, expected_arrival, status, notes, created_by
         ) VALUES ($1, COALESCE($2::date, CURRENT_DATE), $3, $4, $5, $6, $7, $8::timestamptz, $9::timestamptz, 'scheduled', $10, $11)
         RETURNING *`,
        [
          tripNo, payload.trip_date || null, payload.route_id, payload.vehicle_id,
          payload.driver_id || null, payload.conductor_id || null, payload.trip_type,
          payload.scheduled_departure, payload.expected_arrival || null, payload.notes || null, actorId || null,
        ]
      );
      await client.query(
        `INSERT INTO transport_trip_assignments (trip_id, vehicle_id, driver_id, conductor_id, is_original, assigned_by)
         VALUES ($1,$2,$3,$4,TRUE,$5)`,
        [ins.rows[0].id, payload.vehicle_id, payload.driver_id || null, payload.conductor_id || null, actorId || null]
      );
      await logTransportAuditTx(client, actorId, 'SCHEDULE_TRIP', 'transport_trip_schedule', ins.rows[0].id, { trip_number: tripNo });
      return ins.rows[0];
    });
  },

  async updateTripStatus(tripId, payload, actorId) {
    return withTransaction(async (client) => {
      const existing = await client.query(`SELECT * FROM transport_trip_schedules WHERE id = $1 FOR UPDATE`, [tripId]);
      if (!existing.rows.length) throw new ApiError(404, 'Trip not found.');
      const cur = existing.rows[0];

      if (payload.vehicle_id || payload.driver_id) {
        await assertVehicleAndDriverEligibleTx(client, payload.vehicle_id || cur.vehicle_id, payload.driver_id || cur.driver_id);
        await client.query(
          `INSERT INTO transport_trip_assignments (trip_id, vehicle_id, driver_id, conductor_id, is_original, change_reason, assigned_by)
           VALUES ($1,$2,$3,$4,FALSE,$5,$6)`,
          [
            tripId, payload.vehicle_id || cur.vehicle_id, payload.driver_id || cur.driver_id,
            payload.conductor_id || cur.conductor_id, payload.change_reason || 'Mid-schedule replacement', actorId || null,
          ]
        );
      }

      const upd = await client.query(
        `UPDATE transport_trip_schedules
         SET status = COALESCE($2, status),
             vehicle_id = COALESCE($3, vehicle_id),
             driver_id = COALESCE($4, driver_id),
             conductor_id = COALESCE($5, conductor_id),
             delay_reason = COALESCE($6, delay_reason),
             actual_departure = CASE WHEN $2 = 'started' AND actual_departure IS NULL THEN CURRENT_TIMESTAMP ELSE actual_departure END,
             actual_arrival = CASE WHEN $2 = 'completed' AND actual_arrival IS NULL THEN CURRENT_TIMESTAMP ELSE actual_arrival END,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1 RETURNING *`,
        [tripId, payload.status || null, payload.vehicle_id || null, payload.driver_id || null, payload.conductor_id || null, payload.delay_reason || null]
      );
      await logTransportAuditTx(client, actorId, 'UPDATE_TRIP', 'transport_trip_schedule', tripId, payload);
      return upd.rows[0];
    });
  },

  async listTransportAttendance(filters = {}) {
    const params = [];
    const conds = ['1=1'];
    if (filters.tripId) {
      params.push(filters.tripId);
      conds.push(`tar.trip_id = $${params.length}`);
    }
    const res = await query(
      `SELECT tar.*, t.trip_number, t.trip_date, t.trip_type, r.route_name, v.registration_number,
              sp.admission_number, TRIM(CONCAT(sp.first_name, ' ', sp.last_name)) AS student_name,
              bs.stop_name AS boarding_stop_name, ds.stop_name AS drop_stop_name
       FROM transport_attendance_records tar
       JOIN transport_trip_schedules t ON t.id = tar.trip_id
       JOIN transport_routes r ON r.id = t.route_id
       JOIN transport_vehicles v ON v.id = t.vehicle_id
       JOIN student_profiles sp ON sp.id = tar.student_id
       LEFT JOIN transport_route_stops bs ON bs.id = tar.boarding_stop_id
       LEFT JOIN transport_route_stops ds ON ds.id = tar.drop_stop_id
       WHERE ${conds.join(' AND ')}
       ORDER BY tar.created_at DESC
       LIMIT 250`,
      params
    );
    return res.rows;
  },

  async recordTransportAttendance(payload, actorId) {
    return withTransaction(async (client) => {
      if (!payload.is_corrected) {
        const dup = await client.query(
          `SELECT id FROM transport_attendance_records WHERE trip_id = $1 AND student_id = $2 LIMIT 1`,
          [payload.trip_id, payload.student_id]
        );
        if (dup.rows.length) {
          throw new ApiError(409, 'Boarding/attendance record already exists for this student on this trip. Use correction mode to amend.');
        }
        const ins = await client.query(
          `INSERT INTO transport_attendance_records (
             trip_id, student_id, boarding_stop_id, drop_stop_id, boarded_at, dropped_at,
             attendance_status, verification_mode, recorded_by
           ) VALUES (
             $1, $2, $3, $4,
             CASE WHEN $5 IN ('boarded','dropped') THEN CURRENT_TIMESTAMP ELSE NULL END,
             CASE WHEN $5 = 'dropped' THEN CURRENT_TIMESTAMP ELSE NULL END,
             $5, $6, $7
           ) RETURNING *`,
          [
            payload.trip_id, payload.student_id, payload.boarding_stop_id || null, payload.drop_stop_id || null,
            payload.attendance_status, payload.verification_mode, actorId || null,
          ]
        );
        await logTransportAuditTx(client, actorId, 'RECORD_TRANSPORT_ATTENDANCE', 'transport_attendance', ins.rows[0].id, payload);
        return ins.rows[0];
      }

      const upd = await client.query(
        `UPDATE transport_attendance_records
         SET attendance_status = $3,
             dropped_at = CASE WHEN $3 = 'dropped' THEN COALESCE(dropped_at, CURRENT_TIMESTAMP) ELSE dropped_at END,
             is_corrected = TRUE,
             correction_reason = COALESCE($4, 'Authorized transport correction'),
             updated_at = CURRENT_TIMESTAMP
         WHERE trip_id = $1 AND student_id = $2
         RETURNING *`,
        [payload.trip_id, payload.student_id, payload.attendance_status, payload.correction_reason || null]
      );
      if (!upd.rows.length) throw new ApiError(404, 'Existing boarding record not found for correction.');
      return upd.rows[0];
    });
  },

  async listMaintenance() {
    const res = await query(`
      SELECT m.*, v.registration_number, v.vehicle_name, er.request_number AS expense_request_number, er.payment_status AS expense_payment_status
      FROM transport_maintenance_records m
      JOIN transport_vehicles v ON v.id = m.vehicle_id
      LEFT JOIN expense_requests er ON er.id = m.expense_request_id
      ORDER BY m.created_at DESC
      LIMIT 150
    `);
    return res.rows;
  },

  async createMaintenance(payload, actorId) {
    return withTransaction(async (client) => {
      let expReqId = null;
      if (payload.create_expense_request && Number(payload.estimated_cost || 0) > 0) {
        const expCatId = (await client.query(`SELECT id FROM expense_categories WHERE code = 'TRANS-OPS' LIMIT 1`)).rows[0]?.id;
        const veh = (await client.query(`SELECT registration_number FROM transport_vehicles WHERE id = $1`, [payload.vehicle_id])).rows[0];
        if (expCatId && veh) {
          const reqNo = `EXP-TRM-${Date.now().toString(36).toUpperCase()}`;
          const er = await client.query(
            `INSERT INTO expense_requests (request_number, title, description, expense_type, category_id, requested_by, estimated_amount, approval_status, payment_status)
             VALUES ($1,$2,$3,'maintenance',$4,$5,$6,'pending_principal','unpaid') RETURNING id`,
            [reqNo, `Maintenance ${veh.registration_number}: ${payload.maintenance_type}`, payload.description, expCatId, actorId, payload.estimated_cost]
          );
          expReqId = er.rows[0].id;
        }
      }

      const mNo = `MNT-${Date.now().toString(36).toUpperCase()}-${Math.floor(10 + Math.random() * 89)}`;
      const ins = await client.query(
        `INSERT INTO transport_maintenance_records (
           maintenance_number, vehicle_id, maintenance_type, service_provider, description,
           estimated_cost, actual_cost, service_date, next_service_date, invoice_url,
           status, marks_vehicle_unsafe, expense_request_id, reported_by
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8::date,$9::date,$10,'reported',$11,$12,$13)
         RETURNING *`,
        [
          mNo, payload.vehicle_id, payload.maintenance_type, payload.service_provider || null, payload.description,
          payload.estimated_cost, payload.actual_cost || 0, payload.service_date || null, payload.next_service_date || null,
          payload.invoice_url || null, payload.marks_vehicle_unsafe, expReqId, actorId || null,
        ]
      );

      if (expReqId) {
        await client.query(
          `INSERT INTO transport_expense_links (expense_request_id, vehicle_id, maintenance_id, expense_category_label, notes)
           VALUES ($1,$2,$3,$4,'Auto-linked from vehicle maintenance')`,
          [expReqId, payload.vehicle_id, ins.rows[0].id, payload.maintenance_type]
        );
      }

      if (payload.marks_vehicle_unsafe) {
        await client.query(`UPDATE transport_vehicles SET status = 'under_maintenance', updated_at = CURRENT_TIMESTAMP WHERE id = $1`, [payload.vehicle_id]);
      }

      await logTransportAuditTx(client, actorId, 'CREATE_MAINTENANCE', 'transport_maintenance', ins.rows[0].id, {
        maintenance_number: mNo,
        unsafe: payload.marks_vehicle_unsafe,
      });
      return ins.rows[0];
    });
  },

  async decideMaintenance(id, payload, actorId) {
    return withTransaction(async (client) => {
      const upd = await client.query(
        `UPDATE transport_maintenance_records
         SET status = $2,
             approved_cost = COALESCE($3, approved_cost),
             actual_cost = COALESCE($4, actual_cost),
             approved_by = CASE WHEN $2 IN ('approved', 'completed') THEN $5 ELSE approved_by END,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1 RETURNING *`,
        [id, payload.status, payload.approved_cost ?? null, payload.actual_cost ?? null, actorId || null]
      );
      if (!upd.rows.length) throw new ApiError(404, 'Maintenance record not found.');
      if (payload.status === 'completed') {
        await client.query(
          `UPDATE transport_vehicles SET status = 'available', updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND status = 'under_maintenance'`,
          [upd.rows[0].vehicle_id]
        );
      }
      return upd.rows[0];
    });
  },

  async listFuelRecords() {
    const res = await query(`
      SELECT f.*, v.registration_number, v.vehicle_name
      FROM transport_fuel_records f
      JOIN transport_vehicles v ON v.id = f.vehicle_id
      ORDER BY f.fuel_date DESC, f.created_at DESC
      LIMIT 200
    `);
    return res.rows;
  },

  async recordFuelPurchase(payload, actorId) {
    return withTransaction(async (client) => {
      const prevRes = await client.query(
        `SELECT odometer_reading FROM transport_fuel_records WHERE vehicle_id = $1 ORDER BY fuel_date DESC, created_at DESC LIMIT 1`,
        [payload.vehicle_id]
      );
      const prevOdo = prevRes.rows.length ? Number(prevRes.rows[0].odometer_reading) : null;
      const curOdo = Number(payload.odometer_reading);
      let distanceKm = 0;
      let mileage = 0;
      let isAnomaly = false;
      let anomalyReason = null;

      if (prevOdo !== null) {
        if (curOdo < prevOdo) {
          isAnomaly = true;
          anomalyReason = `Decreasing odometer reading (${curOdo} < previous ${prevOdo})`;
        } else {
          distanceKm = Number((curOdo - prevOdo).toFixed(1));
          mileage = payload.quantity_liters > 0 ? Number((distanceKm / Number(payload.quantity_liters)).toFixed(2)) : 0;
        }
      }

      const totalAmount = Number((Number(payload.quantity_liters) * Number(payload.rate_per_liter)).toFixed(2));
      let expReqId = null;
      if (payload.create_expense_request && totalAmount > 0) {
        const expCatId = (await client.query(`SELECT id FROM expense_categories WHERE code = 'TRANS-OPS' LIMIT 1`)).rows[0]?.id;
        const veh = (await client.query(`SELECT registration_number FROM transport_vehicles WHERE id = $1`, [payload.vehicle_id])).rows[0];
        if (expCatId && veh) {
          const reqNo = `EXP-FUL-${Date.now().toString(36).toUpperCase()}`;
          const er = await client.query(
            `INSERT INTO expense_requests (request_number, title, description, expense_type, category_id, requested_by, estimated_amount, approval_status, payment_status)
             VALUES ($1,$2,$3,'one_time',$4,$5,$6,'pending_principal','unpaid') RETURNING id`,
            [reqNo, `Fuel ${veh.registration_number} (${payload.quantity_liters}L)`, `Fuel at ${payload.fuel_station || 'Station'} | Odometer: ${curOdo}`, expCatId, actorId, totalAmount]
          );
          expReqId = er.rows[0].id;
        }
      }

      const voucherNo = `FUL-${Date.now().toString(36).toUpperCase()}-${Math.floor(10 + Math.random() * 89)}`;
      const ins = await client.query(
        `INSERT INTO transport_fuel_records (
           fuel_voucher_no, vehicle_id, fuel_type, quantity_liters, rate_per_liter, total_amount,
           fuel_station, fuel_date, odometer_reading, previous_odometer, distance_km, mileage_kmpl,
           is_anomaly_flagged, anomaly_reason, receipt_url, expense_request_id, entered_by
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,COALESCE($8::date, CURRENT_DATE),$9,$10,$11,$12,$13,$14,$15,$16,$17)
         RETURNING *`,
        [
          voucherNo, payload.vehicle_id, payload.fuel_type, payload.quantity_liters, payload.rate_per_liter,
          totalAmount, payload.fuel_station || null, payload.fuel_date || null, curOdo, prevOdo, distanceKm,
          mileage, isAnomaly, anomalyReason, payload.receipt_url || null, expReqId, actorId || null,
        ]
      );

      if (expReqId) {
        await client.query(
          `INSERT INTO transport_expense_links (expense_request_id, vehicle_id, fuel_record_id, expense_category_label, notes)
           VALUES ($1,$2,$3,'Fuel', 'Linked fuel purchase')`,
          [expReqId, payload.vehicle_id, ins.rows[0].id]
        );
      }

      await logTransportAuditTx(client, actorId, 'RECORD_FUEL', 'transport_fuel', ins.rows[0].id, {
        voucher_no: voucherNo,
        is_anomaly_flagged: isAnomaly,
      });
      return ins.rows[0];
    });
  },

  async listVehicleExpenses() {
    const res = await query(`
      SELECT tel.*, v.registration_number, v.vehicle_name, r.route_name,
             er.request_number, er.title, er.estimated_amount, er.approved_amount, er.paid_amount,
             er.approval_status, er.payment_status, er.expense_date
      FROM transport_expense_links tel
      JOIN expense_requests er ON er.id = tel.expense_request_id
      LEFT JOIN transport_vehicles v ON v.id = tel.vehicle_id
      LEFT JOIN transport_routes r ON r.id = tel.route_id
      ORDER BY er.created_at DESC
      LIMIT 150
    `);
    return res.rows;
  },

  async createVehicleExpenseRequest(payload, actorId) {
    return withTransaction(async (client) => {
      const expCatId = (await client.query(`SELECT id FROM expense_categories WHERE code = 'TRANS-OPS' LIMIT 1`)).rows[0]?.id;
      if (!expCatId) throw new ApiError(500, 'Canonical TRANS-OPS expense category missing.');
      const reqNo = `EXP-TRV-${Date.now().toString(36).toUpperCase()}-${Math.floor(10 + Math.random() * 89)}`;
      const er = await client.query(
        `INSERT INTO expense_requests (request_number, title, description, expense_type, category_id, requested_by, estimated_amount, approval_status, payment_status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,'pending_principal','unpaid') RETURNING *`,
        [reqNo, payload.title, payload.description || null, payload.expense_type, expCatId, actorId, payload.estimated_amount]
      );
      await client.query(
        `INSERT INTO transport_expense_links (expense_request_id, vehicle_id, route_id, expense_category_label, notes)
         VALUES ($1,$2,$3,$4,$5)`,
        [er.rows[0].id, payload.vehicle_id, payload.route_id || null, payload.expense_category_label, payload.description || null]
      );
      await logTransportAuditTx(client, actorId, 'CREATE_VEHICLE_EXPENSE', 'expense_request', er.rows[0].id, {
        request_number: reqNo,
        estimated_amount: payload.estimated_amount,
      });
      return er.rows[0];
    });
  },

  async listComplaints(actor) {
    const isLeadership = [ROLES.CHAIRMAN, ROLES.SUPER_ADMIN, ROLES.PRINCIPAL, ROLES.TRANSPORT_ADMIN, ROLES.ADMIN_STAFF].includes(actor?.role);
    const params = [];
    const conds = ['1=1'];
    if (!isLeadership) {
      params.push(actor.id);
      conds.push(`c.submitted_by = $${params.length}`);
    }
    const res = await query(
      `SELECT tcl.*, c.complaint_ticket, c.subject, c.description, c.status, c.created_at,
              v.registration_number, r.route_name, sp.admission_number
       FROM transport_complaint_links tcl
       JOIN complaints c ON c.id = tcl.complaint_id
       LEFT JOIN transport_vehicles v ON v.id = tcl.vehicle_id
       LEFT JOIN transport_routes r ON r.id = tcl.route_id
       LEFT JOIN student_profiles sp ON sp.id = tcl.student_id
       WHERE ${conds.join(' AND ')}
       ORDER BY c.created_at DESC
       LIMIT 150`,
      params
    );
    return res.rows;
  },

  async submitComplaint(payload, actorId) {
    return withTransaction(async (client) => {
      const ticket = `TRN-CMP-${Date.now().toString(36).toUpperCase()}-${Math.floor(10 + Math.random() * 89)}`;
      const cIns = await client.query(
        `INSERT INTO complaints (complaint_ticket, submitted_by, category, subject, description, is_confidential, status)
         VALUES ($1,$2,'Infrastructure',$3,$4,$5,'open') RETURNING *`,
        [ticket, actorId, `[Transport: ${payload.transport_category}] ${payload.subject}`, payload.description, payload.is_sensitive]
      );
      const lIns = await client.query(
        `INSERT INTO transport_complaint_links (complaint_id, student_id, vehicle_id, route_id, trip_id, transport_category, severity, immediate_action, is_sensitive)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
        [cIns.rows[0].id, payload.student_id || null, payload.vehicle_id || null, payload.route_id || null, payload.trip_id || null, payload.transport_category, payload.severity || 'medium', payload.immediate_action || null, payload.is_sensitive]
      );
      await logTransportAuditTx(client, actorId, 'SUBMIT_TRANSPORT_COMPLAINT', 'complaint', cIns.rows[0].id, { ticket });
      return { complaint: cIns.rows[0], link: lIns.rows[0] };
    });
  },

  async resolveComplaint(complaintId, payload, actorId) {
    return withTransaction(async (client) => {
      const upd = await client.query(
        `UPDATE complaints SET status = $2, assigned_to = COALESCE(assigned_to, $3), updated_at = CURRENT_TIMESTAMP
         WHERE id = $1 RETURNING *`,
        [complaintId, payload.status, actorId || null]
      );
      if (!upd.rows.length) throw new ApiError(404, 'Complaint not found.');
      await logTransportAuditTx(client, actorId, 'RESOLVE_TRANSPORT_COMPLAINT', 'complaint', complaintId, payload);
      return upd.rows[0];
    });
  },

  async listPasses(filters = {}) {
    const params = [];
    const conds = ['1=1'];
    if (filters.status) {
      params.push(filters.status);
      conds.push(`p.status = $${params.length}`);
    }
    const res = await query(
      `SELECT p.*, sp.admission_number, TRIM(CONCAT(sp.first_name, ' ', sp.last_name)) AS student_name,
              r.route_code, r.route_name, v.registration_number
       FROM transport_passes p
       JOIN student_profiles sp ON sp.id = p.student_id
       JOIN transport_routes r ON r.id = p.route_id
       LEFT JOIN transport_vehicles v ON v.id = p.vehicle_id
       WHERE ${conds.join(' AND ')}
       ORDER BY p.created_at DESC
       LIMIT 200`,
      params
    );
    return res.rows;
  },

  async issuePass(payload, actorId) {
    return withTransaction(async (client) => {
      const asgn = (await client.query(
        `SELECT * FROM transport_student_assignments WHERE id = $1 AND status = 'active' LIMIT 1`,
        [payload.assignment_id]
      )).rows[0];
      if (!asgn) throw new ApiError(404, 'Active student transport assignment not found.');

      await client.query(
        `UPDATE transport_passes SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP WHERE student_id = $1 AND status = 'active'`,
        [asgn.student_id]
      );
      const passNo = `TRN-PASS-${Date.now().toString(36).toUpperCase()}-${Math.floor(10 + Math.random() * 89)}`;
      const qrToken = `TRNQR-${asgn.student_id.slice(0, 8).toUpperCase()}-${Date.now().toString(36).toUpperCase()}`;
      const ins = await client.query(
        `INSERT INTO transport_passes (
           pass_number, assignment_id, student_id, route_id, vehicle_id,
           pickup_stop_name, drop_stop_name, valid_until, qr_token, status, issued_by
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,COALESCE($8::date, (CURRENT_DATE + INTERVAL '1 year')::date),$9,'active',$10)
         RETURNING *`,
        [passNo, asgn.id, asgn.student_id, asgn.route_id, asgn.vehicle_id, asgn.pickup_stop_name_snapshot, asgn.drop_stop_name_snapshot, payload.valid_until || null, qrToken, actorId || null]
      );
      await logTransportAuditTx(client, actorId, 'ISSUE_BUS_PASS', 'transport_pass', ins.rows[0].id, { pass_number: passNo });
      return ins.rows[0];
    });
  },

  async updatePassStatus(passId, status, actorId) {
    return withTransaction(async (client) => {
      const upd = await client.query(
        `UPDATE transport_passes SET status = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`,
        [passId, status]
      );
      if (!upd.rows.length) throw new ApiError(404, 'Bus pass not found.');
      await logTransportAuditTx(client, actorId, 'UPDATE_BUS_PASS_STATUS', 'transport_pass', passId, { status });
      return upd.rows[0];
    });
  },

  async getMyTransportOverview(actor) {
    const gpsCfg = (await query(`SELECT gps_enabled, gps_provider FROM transport_settings WHERE id = 1 LIMIT 1`)).rows[0] || { gps_enabled: false };
    const fetchLatestGpsForVehicle = async (vehicleId) => {
      if (!gpsCfg.gps_enabled || !vehicleId) return { configured: false, gps_provider: gpsCfg.gps_provider || null, location: null };
      const loc = (await query(
        `SELECT latitude, longitude, speed_kmh, recorded_at FROM transport_location_updates WHERE vehicle_id = $1 ORDER BY recorded_at DESC LIMIT 1`,
        [vehicleId]
      )).rows[0] || null;
      return { configured: true, gps_provider: gpsCfg.gps_provider || null, location: loc };
    };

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
        const [asgn, apps, fees, passRes] = await Promise.all([
          query(`SELECT sa.*, r.route_name, r.route_code, r.morning_departure_time, r.evening_return_time, v.registration_number, v.vehicle_name
                 FROM transport_student_assignments sa
                 JOIN transport_routes r ON r.id = sa.route_id
                 LEFT JOIN transport_vehicles v ON v.id = sa.vehicle_id
                 WHERE sa.student_id = $1 AND sa.status = 'active' LIMIT 1`, [ch.student_id]),
          query(`SELECT a.*, r.route_name FROM transport_applications a JOIN transport_routes r ON r.id = a.requested_route_id WHERE a.student_id = $1 ORDER BY a.created_at DESC LIMIT 5`, [ch.student_id]),
          query(`SELECT sfc.* FROM student_fee_charges sfc JOIN fee_heads fh ON fh.id = sfc.fee_head_id JOIN student_fee_accounts sfa ON sfa.id = sfc.student_fee_account_id WHERE sfa.student_id = $1 AND fh.code = 'TRANSPORT_FEE'`, [ch.student_id]),
          query(`SELECT * FROM transport_passes WHERE student_id = $1 AND status = 'active' ORDER BY created_at DESC LIMIT 1`, [ch.student_id]),
        ]);
        const gps_status = await fetchLatestGpsForVehicle(asgn.rows[0]?.vehicle_id);
        children.push({ ...ch, active_assignment: asgn.rows[0] || null, bus_pass: passRes.rows[0] || null, gps_status, applications: apps.rows, fee_charges: fees.rows });
      }
      return { role: 'parent', children };
    }

    if (actor.role === ROLES.STUDENT) {
      const sp = (await query(`SELECT id FROM student_profiles WHERE user_id = $1 LIMIT 1`, [actor.id])).rows[0];
      if (!sp) return { role: 'student', active_assignment: null, bus_pass: null, gps_status: { configured: false, location: null }, applications: [], fee_charges: [], stops: [] };
      const [asgn, apps, fees, passRes] = await Promise.all([
        query(`SELECT sa.*, r.route_name, r.route_code, r.starting_point, r.destination, r.morning_departure_time, r.evening_return_time, v.registration_number, v.vehicle_name
               FROM transport_student_assignments sa
               JOIN transport_routes r ON r.id = sa.route_id
               LEFT JOIN transport_vehicles v ON v.id = sa.vehicle_id
               WHERE sa.student_id = $1 AND sa.status = 'active' LIMIT 1`, [sp.id]),
        query(`SELECT a.*, r.route_name FROM transport_applications a JOIN transport_routes r ON r.id = a.requested_route_id WHERE a.student_id = $1 ORDER BY a.created_at DESC LIMIT 10`, [sp.id]),
        query(`SELECT sfc.* FROM student_fee_charges sfc JOIN fee_heads fh ON fh.id = sfc.fee_head_id JOIN student_fee_accounts sfa ON sfa.id = sfc.student_fee_account_id WHERE sfa.student_id = $1 AND fh.code = 'TRANSPORT_FEE'`, [sp.id]),
        query(`SELECT * FROM transport_passes WHERE student_id = $1 AND status = 'active' ORDER BY created_at DESC LIMIT 1`, [sp.id]),
      ]);
      const stops = asgn.rows[0]?.route_id
        ? (await query(`SELECT * FROM transport_route_stops WHERE route_id = $1 ORDER BY stop_order ASC`, [asgn.rows[0].route_id])).rows
        : [];
      const gps_status = await fetchLatestGpsForVehicle(asgn.rows[0]?.vehicle_id);
      return { role: 'student', active_assignment: asgn.rows[0] || null, bus_pass: passRes.rows[0] || null, gps_status, applications: apps.rows, fee_charges: fees.rows, stops };
    }

    if (actor.role === ROLES.FACULTY) {
      const fp = (await query(`SELECT id FROM faculty_profiles WHERE user_id = $1 LIMIT 1`, [actor.id])).rows[0];
      const asgn = fp
        ? (await query(`SELECT fa.*, r.route_name, r.route_code, v.registration_number FROM transport_faculty_assignments fa JOIN transport_routes r ON r.id = fa.route_id LEFT JOIN transport_vehicles v ON v.id = fa.vehicle_id WHERE fa.faculty_id = $1 AND fa.status = 'active' LIMIT 1`, [fp.id])).rows[0] || null
        : null;
      return { role: 'faculty', active_assignment: asgn };
    }

    // Driver or Conductor assigned trips
    const tripsRes = await query(`
      SELECT t.*, r.route_name, r.route_code, v.registration_number, v.vehicle_name
      FROM transport_trip_schedules t
      JOIN transport_routes r ON r.id = t.route_id
      JOIN transport_vehicles v ON v.id = t.vehicle_id
      LEFT JOIN transport_drivers d ON d.id = t.driver_id
      LEFT JOIN transport_conductors c ON c.id = t.conductor_id
      WHERE d.user_id = $1 OR c.user_id = $1
      ORDER BY t.trip_date DESC, t.scheduled_departure DESC
      LIMIT 30
    `, [actor.id]);
    return { role: actor.role, assigned_trips: tripsRes.rows };
  },
};
