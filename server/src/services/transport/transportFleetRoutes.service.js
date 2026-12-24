import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';

export async function logTransportAuditTx(client, actorId, action, entityType, entityId, details = {}) {
  await client.query(
    `INSERT INTO transport_activity_logs (actor_id, action, entity_type, entity_id, details)
     VALUES ($1, $2, $3, $4, $5::jsonb)`,
    [actorId || null, action, entityType, String(entityId || ''), JSON.stringify(details)]
  );
}

export async function dispatchTransportNotificationTx(client, userId, title, message, actionUrl = '/dashboard/student/transport') {
  if (!userId) return;
  await client.query(
    `INSERT INTO notifications (user_id, title, message, notification_type, action_url)
     VALUES ($1, $2, $3, 'transport', $4)`,
    [userId, title, message, actionUrl]
  );
}

export async function assertVehicleAndDriverEligibleTx(client, vehicleId, driverId) {
  const settingsRes = await client.query(`SELECT * FROM transport_settings WHERE id = 1 LIMIT 1`);
  const settings = settingsRes.rows[0] || { enforce_valid_vehicle_docs: true, enforce_valid_driver_licence: true };

  if (vehicleId) {
    const vRes = await client.query(`SELECT * FROM transport_vehicles WHERE id = $1 FOR UPDATE`, [vehicleId]);
    if (!vRes.rows.length) throw new ApiError(404, 'Vehicle not found.');
    const v = vRes.rows[0];
    if (['under_maintenance', 'out_of_service', 'retired'].includes(v.status)) {
      throw new ApiError(409, `Vehicle ${v.registration_number} is currently "${v.status}" and ineligible for trips or assignments.`);
    }
    if (settings.enforce_valid_vehicle_docs) {
      const expDocs = await client.query(
        `SELECT document_type, expiry_date, verification_status
         FROM transport_vehicle_documents
         WHERE vehicle_id = $1 AND is_mandatory = TRUE
           AND (expiry_date < CURRENT_DATE OR verification_status IN ('expired', 'rejected'))
         LIMIT 1`,
        [vehicleId]
      );
      if (expDocs.rows.length) {
        throw new ApiError(
          409,
          `Vehicle ${v.registration_number} has expired/rejected mandatory document (${expDocs.rows[0].document_type}). Upload and verify renewal first.`
        );
      }
    }
  }

  if (driverId) {
    const dRes = await client.query(`SELECT * FROM transport_drivers WHERE id = $1`, [driverId]);
    if (!dRes.rows.length) throw new ApiError(404, 'Driver not found.');
    const d = dRes.rows[0];
    if (d.employment_status !== 'active') {
      throw new ApiError(409, `Driver ${d.full_name} employment status is "${d.employment_status}" and ineligible.`);
    }
    if (settings.enforce_valid_driver_licence) {
      if (d.verification_status !== 'verified') {
        throw new ApiError(409, `Driver ${d.full_name} is "${d.verification_status}" and must be verified before assignment.`);
      }
      if (new Date(d.licence_expiry_date) < new Date(new Date().toISOString().slice(0, 10))) {
        throw new ApiError(409, `Driver ${d.full_name} driving licence expired on ${String(d.licence_expiry_date).slice(0, 10)}.`);
      }
    }
  }
}

export const TransportFleetRoutesService = {
  async getReferenceOptions() {
    const [catRes, vehRes, drvRes, condRes, rteRes, ayRes, brRes, secRes, feeCfgRes, setRes] = await Promise.all([
      query(`SELECT * FROM transport_vehicle_categories WHERE is_active = TRUE ORDER BY name ASC`),
      query(`SELECT * FROM transport_vehicles ORDER BY registration_number ASC`),
      query(`SELECT * FROM transport_drivers ORDER BY full_name ASC`),
      query(`SELECT * FROM transport_conductors ORDER BY full_name ASC`),
      query(`SELECT id, route_code, route_name, route_type, starting_point, destination, max_capacity, status FROM transport_routes WHERE status <> 'archived' ORDER BY route_code ASC`),
      query(`SELECT id, name, is_current FROM academic_years ORDER BY start_date DESC`),
      query(`SELECT id, code, name FROM branches WHERE COALESCE(is_deleted, FALSE) = FALSE AND is_active = TRUE ORDER BY name ASC`),
      query(`SELECT id, code, name, branch_id FROM sections WHERE COALESCE(is_deleted, FALSE) = FALSE ORDER BY name ASC`),
      query(`SELECT * FROM transport_fee_configurations WHERE is_active = TRUE ORDER BY pickup_zone ASC`),
      query(`SELECT * FROM transport_settings WHERE id = 1 LIMIT 1`),
    ]);

    return {
      vehicle_categories: catRes.rows,
      vehicles: vehRes.rows,
      drivers: drvRes.rows,
      conductors: condRes.rows,
      routes: rteRes.rows,
      academic_years: ayRes.rows,
      branches: brRes.rows,
      sections: secRes.rows,
      fee_configs: feeCfgRes.rows,
      settings: setRes.rows[0] || null,
    };
  },

  async getOverview(filters = {}) {
    const rFilter = filters.routeId || null;
    const vFilter = filters.vehicleId || null;
    const sFilter = filters.status || null;

    const [kpiRes, docAlertRes, appRecentRes, tripTodayRes, routeChartRes, vehChartRes, setRes] = await Promise.all([
      query(
        `SELECT
          (SELECT COUNT(*)::int FROM transport_vehicles WHERE status <> 'retired' AND ($1::uuid IS NULL OR id = $1) AND ($2::text IS NULL OR status = $2)) AS total_vehicles,
          (SELECT COUNT(*)::int FROM transport_vehicles WHERE status IN ('active', 'available', 'assigned') AND ($1::uuid IS NULL OR id = $1)) AS active_vehicles,
          (SELECT COUNT(*)::int FROM transport_vehicles WHERE status = 'under_maintenance' AND ($1::uuid IS NULL OR id = $1)) AS maintenance_vehicles,
          (SELECT COALESCE(SUM(GREATEST(0, seating_capacity - reserved_seats)), 0)::int FROM transport_vehicles WHERE status IN ('active', 'available', 'assigned') AND ($1::uuid IS NULL OR id = $1)) AS total_usable_capacity,
          (SELECT COUNT(*)::int FROM transport_routes WHERE status = 'active' AND ($3::uuid IS NULL OR id = $3)) AS total_active_routes,
          (SELECT COUNT(*)::int FROM transport_route_stops WHERE status = 'active' AND ($3::uuid IS NULL OR route_id = $3)) AS total_active_stops,
          (SELECT COUNT(*)::int FROM transport_drivers WHERE employment_status = 'active') AS total_drivers,
          (SELECT COUNT(*)::int FROM transport_conductors WHERE employment_status = 'active') AS total_conductors,
          (SELECT COUNT(*)::int FROM transport_drivers WHERE employment_status = 'active' AND licence_expiry_date <= CURRENT_DATE + INTERVAL '30 days') AS expiring_driver_licences,
          (SELECT COUNT(*)::int FROM transport_student_assignments WHERE status = 'active' AND ($3::uuid IS NULL OR route_id = $3) AND ($1::uuid IS NULL OR vehicle_id = $1)) AS students_assigned,
          (SELECT COUNT(*)::int FROM transport_faculty_assignments WHERE status = 'active' AND ($3::uuid IS NULL OR route_id = $3) AND ($1::uuid IS NULL OR vehicle_id = $1)) AS faculty_assigned,
          (SELECT COUNT(*)::int FROM transport_applications WHERE status IN ('pending', 'under_review', 'info_requested') AND ($3::uuid IS NULL OR requested_route_id = $3)) AS pending_applications,
          (SELECT COUNT(*)::int FROM transport_applications WHERE status = 'waitlisted' AND ($3::uuid IS NULL OR requested_route_id = $3)) AS waitlisted_applications,
          (SELECT COUNT(*)::int FROM transport_trip_schedules WHERE trip_date = CURRENT_DATE AND ($3::uuid IS NULL OR route_id = $3) AND ($1::uuid IS NULL OR vehicle_id = $1)) AS trips_today,
          (SELECT COUNT(*)::int FROM transport_trip_schedules WHERE trip_date = CURRENT_DATE AND status = 'completed' AND ($3::uuid IS NULL OR route_id = $3)) AS completed_trips_today,
          (SELECT COUNT(*)::int FROM transport_trip_schedules WHERE trip_date = CURRENT_DATE AND status = 'delayed' AND ($3::uuid IS NULL OR route_id = $3)) AS delayed_trips_today,
          (SELECT COUNT(*)::int FROM transport_trip_schedules WHERE trip_date = CURRENT_DATE AND status = 'cancelled' AND ($3::uuid IS NULL OR route_id = $3)) AS cancelled_trips_today,
          (SELECT COUNT(*)::int FROM transport_attendance_records ar JOIN transport_trip_schedules t ON t.id = ar.trip_id WHERE t.trip_date = CURRENT_DATE AND ar.attendance_status IN ('boarded', 'dropped')) AS attendance_boardings_today,
          (SELECT COALESCE(SUM(sfc.net_amount), 0)::numeric(12,2) FROM student_fee_charges sfc JOIN fee_heads fh ON fh.id = sfc.fee_head_id WHERE fh.code = 'TRANSPORT_FEE') AS transport_fee_billed,
          (SELECT COALESCE(SUM(sfc.paid_amount), 0)::numeric(12,2) FROM student_fee_charges sfc JOIN fee_heads fh ON fh.id = sfc.fee_head_id WHERE fh.code = 'TRANSPORT_FEE') AS transport_fee_collected,
          (SELECT COALESCE(SUM(sfc.balance_amount), 0)::numeric(12,2) FROM student_fee_charges sfc JOIN fee_heads fh ON fh.id = sfc.fee_head_id WHERE fh.code = 'TRANSPORT_FEE') AS transport_fee_pending,
          (SELECT COALESCE(SUM(er.paid_amount), 0)::numeric(12,2) FROM transport_expense_links tel JOIN expense_requests er ON er.id = tel.expense_request_id) AS vehicle_expenses_paid,
          (SELECT COALESCE(SUM(actual_cost), 0)::numeric(12,2) FROM transport_maintenance_records WHERE status = 'completed') AS maintenance_cost_total,
          (SELECT COALESCE(SUM(total_amount), 0)::numeric(12,2) FROM transport_fuel_records) AS fuel_cost_total,
          (SELECT COUNT(*)::int FROM transport_vehicle_documents WHERE expiry_date <= CURRENT_DATE + INTERVAL '30 days') AS expiring_or_expired_docs,
          (SELECT COUNT(*)::int FROM transport_complaint_links tcl JOIN complaints c ON c.id = tcl.complaint_id WHERE c.status IN ('open', 'in_progress')) AS open_complaints`,
        [vFilter, sFilter, rFilter]
      ),
      query(`
        SELECT d.*, v.registration_number, v.vehicle_name,
               (d.expiry_date - CURRENT_DATE)::int AS days_to_expiry
        FROM transport_vehicle_documents d
        JOIN transport_vehicles v ON v.id = d.vehicle_id
        WHERE d.expiry_date <= CURRENT_DATE + INTERVAL '30 days' OR d.verification_status IN ('pending', 'expired')
        ORDER BY d.expiry_date ASC
        LIMIT 12
      `),
      query(`
        SELECT a.*, sp.admission_number, TRIM(CONCAT(sp.first_name, ' ', sp.last_name)) AS student_name,
               r.route_name, r.route_code, st.stop_name AS pickup_stop_name
        FROM transport_applications a
        JOIN student_profiles sp ON sp.id = a.student_id
        JOIN transport_routes r ON r.id = a.requested_route_id
        LEFT JOIN transport_route_stops st ON st.id = a.requested_pickup_stop_id
        ORDER BY a.created_at DESC
        LIMIT 12
      `),
      query(`
        SELECT t.*, r.route_name, r.route_code, v.registration_number, d.full_name AS driver_name
        FROM transport_trip_schedules t
        JOIN transport_routes r ON r.id = t.route_id
        JOIN transport_vehicles v ON v.id = t.vehicle_id
        LEFT JOIN transport_drivers d ON d.id = t.driver_id
        ORDER BY t.trip_date DESC, t.scheduled_departure DESC
        LIMIT 12
      `),
      query(`
        SELECT r.route_code AS label,
               (SELECT COUNT(*)::int FROM transport_student_assignments sa WHERE sa.route_id = r.id AND sa.status = 'active') AS value
        FROM transport_routes r
        WHERE r.status = 'active'
        ORDER BY value DESC, r.route_code ASC
        LIMIT 10
      `),
      query(`
        SELECT status AS label, COUNT(*)::int AS value
        FROM transport_vehicles
        WHERE status <> 'retired'
        GROUP BY status
        ORDER BY value DESC
      `),
      query(`SELECT gps_enabled, gps_provider FROM transport_settings WHERE id = 1 LIMIT 1`),
    ]);

    const kpis = kpiRes.rows[0] || {};
    kpis.available_capacity = Math.max(0, Number(kpis.total_usable_capacity || 0) - Number(kpis.students_assigned || 0) - Number(kpis.faculty_assigned || 0));
    kpis.gps_enabled = Boolean(setRes.rows[0]?.gps_enabled);
    kpis.gps_provider = setRes.rows[0]?.gps_provider || null;

    return {
      kpis,
      doc_alerts: docAlertRes.rows,
      recent_applications: appRecentRes.rows,
      recent_trips: tripTodayRes.rows,
      students_by_route: routeChartRes.rows,
      vehicle_status_breakdown: vehChartRes.rows,
    };
  },

  async saveVehicleCategory(payload, actorId) {
    return withTransaction(async (client) => {
      const res = await client.query(
        `INSERT INTO transport_vehicle_categories (code, name, default_capacity, description, is_active)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, default_capacity = EXCLUDED.default_capacity, description = EXCLUDED.description
         RETURNING *`,
        [payload.code, payload.name, payload.default_capacity, payload.description || null, payload.is_active]
      );
      await logTransportAuditTx(client, actorId, 'SAVE_VEHICLE_CATEGORY', 'transport_vehicle_category', res.rows[0].id, payload);
      return res.rows[0];
    });
  },

  async listVehicles(filters = {}) {
    const params = [];
    const conds = ['1=1'];
    if (filters.status) {
      params.push(filters.status);
      conds.push(`v.status = $${params.length}`);
    }
    if (filters.search) {
      params.push(`%${filters.search.trim()}%`);
      conds.push(`(v.registration_number ILIKE $${params.length} OR v.vehicle_name ILIKE $${params.length} OR COALESCE(v.model,'') ILIKE $${params.length})`);
    }
    const res = await query(
      `SELECT v.*, c.name AS category_name,
              (SELECT COUNT(*)::int FROM transport_student_assignments sa WHERE sa.vehicle_id = v.id AND sa.status = 'active') AS active_students_count,
              (SELECT COUNT(*)::int FROM transport_faculty_assignments fa WHERE fa.vehicle_id = v.id AND fa.status = 'active') AS active_faculty_count,
              (SELECT COUNT(*)::int FROM transport_vehicle_documents d WHERE d.vehicle_id = v.id AND d.expiry_date < CURRENT_DATE) AS expired_docs_count,
              rva.route_id AS assigned_route_id, rt.route_name AS assigned_route_name, rt.route_code AS assigned_route_code
       FROM transport_vehicles v
       LEFT JOIN transport_vehicle_categories c ON c.id = v.category_id
       LEFT JOIN transport_route_vehicle_assignments rva ON rva.vehicle_id = v.id AND rva.is_active = TRUE
       LEFT JOIN transport_routes rt ON rt.id = rva.route_id
       WHERE ${conds.join(' AND ')}
       ORDER BY v.registration_number ASC
       LIMIT 200`,
      params
    );
    return res.rows.map((v) => ({
      ...v,
      remaining_capacity: Math.max(0, Number(v.seating_capacity) - Number(v.reserved_seats || 0) - Number(v.active_students_count || 0) - Number(v.active_faculty_count || 0)),
    }));
  },

  async saveVehicle(payload, actorId) {
    return withTransaction(async (client) => {
      const regNorm = payload.registration_number.toUpperCase();
      if (!payload.id) {
        const dup = await client.query(`SELECT id FROM transport_vehicles WHERE UPPER(registration_number) = $1 LIMIT 1`, [regNorm]);
        if (dup.rows.length) throw new ApiError(409, `Duplicate vehicle registration number "${regNorm}" already exists.`);
        const res = await client.query(
          `INSERT INTO transport_vehicles (
             registration_number, vehicle_name, category_id, vehicle_type, manufacturer, model,
             manufacturing_year, seating_capacity, reserved_seats, fuel_type, engine_number, chassis_number,
             purchase_date, ownership_type, status, photo_url, notes, created_by
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::date,$14,$15,$16,$17,$18)
           RETURNING *`,
          [
            regNorm, payload.vehicle_name, payload.category_id || null, payload.vehicle_type,
            payload.manufacturer || null, payload.model || null, payload.manufacturing_year || null,
            payload.seating_capacity, payload.reserved_seats || 0, payload.fuel_type,
            payload.engine_number || null, payload.chassis_number || null, payload.purchase_date || null,
            payload.ownership_type, payload.status, payload.photo_url || null, payload.notes || null, actorId || null,
          ]
        );
        await logTransportAuditTx(client, actorId, 'CREATE_VEHICLE', 'transport_vehicle', res.rows[0].id, { registration_number: regNorm });
        return res.rows[0];
      }

      const upd = await client.query(
        `UPDATE transport_vehicles
         SET vehicle_name = $2, category_id = COALESCE($3, category_id), vehicle_type = $4, manufacturer = $5, model = $6,
             manufacturing_year = $7, seating_capacity = $8, reserved_seats = $9, fuel_type = $10, status = $11,
             photo_url = COALESCE($12, photo_url), notes = COALESCE($13, notes), updated_at = CURRENT_TIMESTAMP
         WHERE id = $1 RETURNING *`,
        [
          payload.id, payload.vehicle_name, payload.category_id || null, payload.vehicle_type, payload.manufacturer || null,
          payload.model || null, payload.manufacturing_year || null, payload.seating_capacity, payload.reserved_seats || 0,
          payload.fuel_type, payload.status, payload.photo_url || null, payload.notes || null,
        ]
      );
      if (!upd.rows.length) throw new ApiError(404, 'Vehicle not found.');
      await logTransportAuditTx(client, actorId, 'UPDATE_VEHICLE', 'transport_vehicle', payload.id, { status: payload.status });
      return upd.rows[0];
    });
  },

  async listVehicleDocuments(filters = {}) {
    const params = [];
    const conds = ['1=1'];
    if (filters.vehicleId) {
      params.push(filters.vehicleId);
      conds.push(`d.vehicle_id = $${params.length}`);
    }
    const res = await query(
      `SELECT d.*, v.registration_number, v.vehicle_name,
              (d.expiry_date - CURRENT_DATE)::int AS days_to_expiry
       FROM transport_vehicle_documents d
       JOIN transport_vehicles v ON v.id = d.vehicle_id
       WHERE ${conds.join(' AND ')}
       ORDER BY d.expiry_date ASC
       LIMIT 250`,
      params
    );
    return res.rows.map((d) => ({
      ...d,
      alert_tier: d.days_to_expiry < 0 ? 'EXPIRED'
        : d.days_to_expiry <= 7 ? 'CRITICAL_7D'
          : d.days_to_expiry <= 15 ? 'WARNING_15D'
            : d.days_to_expiry <= 30 ? 'NOTICE_30D' : 'VALID',
    }));
  },

  async uploadVehicleDocument(payload, actorId) {
    return withTransaction(async (client) => {
      const existing = await client.query(
        `SELECT * FROM transport_vehicle_documents WHERE vehicle_id = $1 AND document_type = $2 FOR UPDATE`,
        [payload.vehicle_id, payload.document_type]
      );
      let doc;
      if (existing.rows.length) {
        const prev = existing.rows[0];
        const nextVer = Number(prev.version_number || 1) + 1;
        // Archive prior version strictly before updating current document to pending
        await client.query(
          `INSERT INTO transport_vehicle_document_history (
             document_id, vehicle_id, version_number, document_type, document_number,
             issue_date, expiry_date, file_url, verification_status, uploaded_by
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
          [prev.id, prev.vehicle_id, prev.version_number, prev.document_type, prev.document_number, prev.issue_date, prev.expiry_date, prev.file_url, prev.verification_status, prev.uploaded_by]
        );
        // Never mark newly uploaded renewal valid without explicit verification
        const upd = await client.query(
          `UPDATE transport_vehicle_documents
           SET document_number = $2, issue_date = $3::date, expiry_date = $4::date, file_url = $5,
               is_mandatory = $6, verification_status = 'pending', verified_by = NULL, verified_at = NULL,
               version_number = $7, uploaded_by = $8, updated_at = CURRENT_TIMESTAMP
           WHERE id = $1 RETURNING *`,
          [prev.id, payload.document_number || null, payload.issue_date || null, payload.expiry_date, payload.file_url || null, payload.is_mandatory, nextVer, actorId || null]
        );
        doc = upd.rows[0];
      } else {
        const ins = await client.query(
          `INSERT INTO transport_vehicle_documents (
             vehicle_id, document_type, document_number, issue_date, expiry_date, file_url,
             is_mandatory, verification_status, version_number, uploaded_by
           ) VALUES ($1,$2,$3,$4::date,$5::date,$6,$7,'pending',1,$8)
           RETURNING *`,
          [payload.vehicle_id, payload.document_type, payload.document_number || null, payload.issue_date || null, payload.expiry_date, payload.file_url || null, payload.is_mandatory, actorId || null]
        );
        doc = ins.rows[0];
      }
      await logTransportAuditTx(client, actorId, 'UPLOAD_VEHICLE_DOCUMENT', 'transport_vehicle_document', doc.id, {
        vehicle_id: payload.vehicle_id,
        document_type: payload.document_type,
        verification_status: doc.verification_status,
      });
      return doc;
    });
  },

  async verifyVehicleDocument(docId, payload, actorId) {
    return withTransaction(async (client) => {
      const upd = await client.query(
        `UPDATE transport_vehicle_documents
         SET verification_status = $2, verification_notes = $3, verified_by = $4, verified_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
         WHERE id = $1 RETURNING *`,
        [docId, payload.verification_status, payload.verification_notes || null, actorId || null]
      );
      if (!upd.rows.length) throw new ApiError(404, 'Vehicle document not found.');
      await logTransportAuditTx(client, actorId, 'VERIFY_VEHICLE_DOCUMENT', 'transport_vehicle_document', docId, payload);
      return upd.rows[0];
    });
  },

  async listDrivers() {
    const res = await query(`
      SELECT d.*, (d.licence_expiry_date - CURRENT_DATE)::int AS licence_days_left,
             rva.route_id, rt.route_name, v.registration_number AS assigned_vehicle
      FROM transport_drivers d
      LEFT JOIN transport_route_vehicle_assignments rva ON rva.driver_id = d.id AND rva.is_active = TRUE
      LEFT JOIN transport_routes rt ON rt.id = rva.route_id
      LEFT JOIN transport_vehicles v ON v.id = rva.vehicle_id
      ORDER BY d.full_name ASC
    `);
    return res.rows;
  },

  async saveDriver(payload, actorId) {
    return withTransaction(async (client) => {
      if (!payload.id) {
        const dup = await client.query(`SELECT id FROM transport_drivers WHERE UPPER(licence_number) = UPPER($1) LIMIT 1`, [payload.licence_number]);
        if (dup.rows.length) throw new ApiError(409, `Duplicate driving licence number "${payload.licence_number}" already registered.`);
        const empCode = payload.employee_code || `DRV-${String(Date.now()).slice(-6)}`;
        const ins = await client.query(
          `INSERT INTO transport_drivers (
             user_id, employee_code, full_name, phone, address, joining_date, emergency_contact,
             licence_number, licence_category, licence_issue_date, licence_expiry_date,
             employment_status, verification_status, photo_url, document_url
           ) VALUES ($1,$2,$3,$4,$5,COALESCE($6::date, CURRENT_DATE),$7,$8,$9,$10::date,$11::date,$12,'pending',$13,$14)
           RETURNING *`,
          [
            payload.user_id || null, empCode, payload.full_name, payload.phone, payload.address || null,
            payload.joining_date || null, payload.emergency_contact || null, payload.licence_number.toUpperCase(),
            payload.licence_category, payload.licence_issue_date || null, payload.licence_expiry_date,
            payload.employment_status, payload.photo_url || null, payload.document_url || null,
          ]
        );
        await logTransportAuditTx(client, actorId, 'REGISTER_DRIVER', 'transport_driver', ins.rows[0].id, { full_name: payload.full_name });
        return ins.rows[0];
      }
      const upd = await client.query(
        `UPDATE transport_drivers
         SET full_name = $2, phone = $3, address = $4, emergency_contact = $5, licence_category = $6,
             licence_expiry_date = $7::date, employment_status = $8, updated_at = CURRENT_TIMESTAMP
         WHERE id = $1 RETURNING *`,
        [payload.id, payload.full_name, payload.phone, payload.address || null, payload.emergency_contact || null, payload.licence_category, payload.licence_expiry_date, payload.employment_status]
      );
      if (!upd.rows.length) throw new ApiError(404, 'Driver not found.');
      return upd.rows[0];
    });
  },

  async verifyDriver(driverId, payload, actorId) {
    return withTransaction(async (client) => {
      const upd = await client.query(
        `UPDATE transport_drivers
         SET verification_status = $2, verified_by = $3, verified_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
         WHERE id = $1 RETURNING *`,
        [driverId, payload.verification_status, actorId || null]
      );
      if (!upd.rows.length) throw new ApiError(404, 'Driver not found.');
      await logTransportAuditTx(client, actorId, 'VERIFY_DRIVER', 'transport_driver', driverId, payload);
      return upd.rows[0];
    });
  },

  async listConductors() {
    const res = await query(`
      SELECT c.*, rva.route_id, rt.route_name, v.registration_number AS assigned_vehicle
      FROM transport_conductors c
      LEFT JOIN transport_route_vehicle_assignments rva ON rva.conductor_id = c.id AND rva.is_active = TRUE
      LEFT JOIN transport_routes rt ON rt.id = rva.route_id
      LEFT JOIN transport_vehicles v ON v.id = rva.vehicle_id
      ORDER BY c.full_name ASC
    `);
    return res.rows;
  },

  async saveConductor(payload, actorId) {
    return withTransaction(async (client) => {
      const empCode = payload.employee_code || `CND-${String(Date.now()).slice(-6)}`;
      const ins = await client.query(
        `INSERT INTO transport_conductors (
           user_id, employee_code, full_name, role_type, phone, emergency_contact, address,
           joining_date, employment_status, document_url
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,COALESCE($8::date, CURRENT_DATE),$9,$10)
         RETURNING *`,
        [
          payload.user_id || null, empCode, payload.full_name, payload.role_type, payload.phone,
          payload.emergency_contact || null, payload.address || null, payload.joining_date || null,
          payload.employment_status, payload.document_url || null,
        ]
      );
      await logTransportAuditTx(client, actorId, 'REGISTER_TRANSPORT_STAFF', 'transport_conductor', ins.rows[0].id, payload);
      return ins.rows[0];
    });
  },

  async listRoutes() {
    const res = await query(`
      SELECT r.*,
             rva.vehicle_id AS assigned_vehicle_id, v.registration_number, v.vehicle_name, v.seating_capacity, v.reserved_seats,
             rva.driver_id AS assigned_driver_id, d.full_name AS driver_name,
             rva.conductor_id AS assigned_conductor_id, c.full_name AS conductor_name,
             (SELECT COUNT(*)::int FROM transport_student_assignments sa WHERE sa.route_id = r.id AND sa.status = 'active') AS active_students_count,
             (SELECT COUNT(*)::int FROM transport_faculty_assignments fa WHERE fa.route_id = r.id AND fa.status = 'active') AS active_faculty_count,
             COALESCE((
               SELECT json_agg(json_build_object(
                 'id', s.id, 'stop_order', s.stop_order, 'stop_name', s.stop_name, 'stop_code', s.stop_code,
                 'address', s.address, 'latitude', s.latitude, 'longitude', s.longitude,
                 'pickup_time', s.pickup_time, 'drop_time', s.drop_time, 'pickup_zone', s.pickup_zone, 'status', s.status
               ) ORDER BY s.stop_order ASC)
               FROM transport_route_stops s WHERE s.route_id = r.id
             ), '[]'::json) AS stops
      FROM transport_routes r
      LEFT JOIN transport_route_vehicle_assignments rva ON rva.route_id = r.id AND rva.is_active = TRUE
      LEFT JOIN transport_vehicles v ON v.id = rva.vehicle_id
      LEFT JOIN transport_drivers d ON d.id = rva.driver_id
      LEFT JOIN transport_conductors c ON c.id = rva.conductor_id
      WHERE r.status <> 'archived'
      ORDER BY r.route_code ASC
    `);
    return res.rows.map((r) => {
      const cap = r.seating_capacity ? Math.max(0, Number(r.seating_capacity) - Number(r.reserved_seats || 0)) : Number(r.max_capacity || 0);
      return {
        ...r,
        usable_capacity: cap,
        remaining_capacity: Math.max(0, cap - Number(r.active_students_count || 0) - Number(r.active_faculty_count || 0)),
      };
    });
  },

  async saveRoute(payload, actorId) {
    return withTransaction(async (client) => {
      if (!payload.id) {
        const dup = await client.query(`SELECT id FROM transport_routes WHERE UPPER(route_code) = UPPER($1) LIMIT 1`, [payload.route_code]);
        if (dup.rows.length) throw new ApiError(409, `Duplicate route code "${payload.route_code}" already exists.`);
        const ins = await client.query(
          `INSERT INTO transport_routes (
             route_code, route_name, route_type, starting_point, destination, description,
             operating_days, morning_departure_time, evening_return_time, estimated_duration_minutes,
             max_capacity, status, created_by
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8::time,$9::time,$10,$11,$12,$13)
           RETURNING *`,
          [
            payload.route_code.toUpperCase(), payload.route_name, payload.route_type, payload.starting_point,
            payload.destination, payload.description || null, payload.operating_days,
            payload.morning_departure_time, payload.evening_return_time, payload.estimated_duration_minutes,
            payload.max_capacity, payload.status, actorId || null,
          ]
        );
        await logTransportAuditTx(client, actorId, 'CREATE_ROUTE', 'transport_route', ins.rows[0].id, { route_code: ins.rows[0].route_code });
        return ins.rows[0];
      }

      const prev = await client.query(`SELECT * FROM transport_routes WHERE id = $1 FOR UPDATE`, [payload.id]);
      if (!prev.rows.length) throw new ApiError(404, 'Route not found.');
      await client.query(
        `INSERT INTO transport_route_versions (route_id, version_number, snapshot_json, changed_by, change_reason)
         VALUES ($1, $2, $3::jsonb, $4, $5)`,
        [payload.id, prev.rows[0].version_number, JSON.stringify(prev.rows[0]), actorId || null, payload.change_reason || 'Route updated']
      );

      const upd = await client.query(
        `UPDATE transport_routes
         SET route_name = $2, route_type = $3, starting_point = $4, destination = $5, description = $6,
             operating_days = $7, morning_departure_time = $8::time, evening_return_time = $9::time,
             estimated_duration_minutes = $10, max_capacity = $11, status = $12,
             version_number = version_number + 1, updated_at = CURRENT_TIMESTAMP
         WHERE id = $1 RETURNING *`,
        [
          payload.id, payload.route_name, payload.route_type, payload.starting_point, payload.destination,
          payload.description || null, payload.operating_days, payload.morning_departure_time, payload.evening_return_time,
          payload.estimated_duration_minutes, payload.max_capacity, payload.status,
        ]
      );
      await logTransportAuditTx(client, actorId, 'UPDATE_ROUTE', 'transport_route', payload.id, payload);
      return upd.rows[0];
    });
  },

  async saveRouteStop(routeId, payload, actorId) {
    return withTransaction(async (client) => {
      const ins = await client.query(
        `INSERT INTO transport_route_stops (
           route_id, stop_order, stop_name, stop_code, address, latitude, longitude,
           pickup_time, drop_time, pickup_zone, status
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8::time,$9::time,$10,$11)
         ON CONFLICT (route_id, stop_code) DO UPDATE SET
           stop_order = EXCLUDED.stop_order,
           stop_name = EXCLUDED.stop_name,
           address = EXCLUDED.address,
           pickup_time = EXCLUDED.pickup_time,
           drop_time = EXCLUDED.drop_time,
           pickup_zone = EXCLUDED.pickup_zone,
           status = EXCLUDED.status,
           updated_at = CURRENT_TIMESTAMP
         RETURNING *`,
        [
          routeId, payload.stop_order, payload.stop_name, payload.stop_code.toUpperCase(),
          payload.address || null, payload.latitude ?? null, payload.longitude ?? null,
          payload.pickup_time || null, payload.drop_time || null, payload.pickup_zone, payload.status,
        ]
      );
      await logTransportAuditTx(client, actorId, 'SAVE_ROUTE_STOP', 'transport_route_stop', ins.rows[0].id, {
        route_id: routeId,
        stop_name: payload.stop_name,
        stop_order: payload.stop_order,
      });
      return ins.rows[0];
    });
  },

  async assignVehicleAndStaffToRoute(payload, actorId) {
    return withTransaction(async (client) => {
      await assertVehicleAndDriverEligibleTx(client, payload.vehicle_id, payload.driver_id);

      // Deactivate any previous assignment for this route preserving history
      await client.query(
        `UPDATE transport_route_vehicle_assignments
         SET is_active = FALSE, effective_to = CURRENT_DATE, updated_at = CURRENT_TIMESTAMP
         WHERE route_id = $1 AND is_active = TRUE`,
        [payload.route_id]
      );

      const ins = await client.query(
        `INSERT INTO transport_route_vehicle_assignments (
           route_id, vehicle_id, driver_id, conductor_id, assigned_by, notes, is_active
         ) VALUES ($1,$2,$3,$4,$5,$6,TRUE)
         RETURNING *`,
        [payload.route_id, payload.vehicle_id, payload.driver_id || null, payload.conductor_id || null, actorId || null, payload.notes || null]
      );

      await client.query(`UPDATE transport_vehicles SET status = 'assigned', updated_at = CURRENT_TIMESTAMP WHERE id = $1`, [payload.vehicle_id]);

      if (payload.driver_id || payload.conductor_id) {
        await client.query(
          `INSERT INTO transport_staff_assignments (driver_id, conductor_id, route_id, vehicle_id, duty_role, notes, created_by)
           VALUES ($1,$2,$3,$4,'route_duty',$5,$6)`,
          [payload.driver_id || null, payload.conductor_id || null, payload.route_id, payload.vehicle_id, payload.notes || null, actorId || null]
        );
      }

      await logTransportAuditTx(client, actorId, 'ASSIGN_ROUTE_VEHICLE', 'transport_route_vehicle_assignment', ins.rows[0].id, payload);
      return ins.rows[0];
    });
  },

  async updateSettings(payload, actorId) {
    return withTransaction(async (client) => {
      const res = await client.query(
        `UPDATE transport_settings
         SET enforce_valid_vehicle_docs = COALESCE($1, enforce_valid_vehicle_docs),
             enforce_valid_driver_licence = COALESCE($2, enforce_valid_driver_licence),
             alert_days_tier_1 = COALESCE($3, alert_days_tier_1),
             alert_days_tier_2 = COALESCE($4, alert_days_tier_2),
             alert_days_tier_3 = COALESCE($5, alert_days_tier_3),
             allow_student_self_application = COALESCE($6, allow_student_self_application),
             allow_faculty_transport = COALESCE($7, allow_faculty_transport),
             auto_generate_transport_fee = COALESCE($8, auto_generate_transport_fee),
             gps_enabled = COALESCE($9, gps_enabled),
             gps_provider = COALESCE($10, gps_provider),
             gps_api_endpoint = COALESCE($11, gps_api_endpoint),
             updated_by = $12,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = 1 RETURNING *`,
        [
          payload.enforce_valid_vehicle_docs, payload.enforce_valid_driver_licence, payload.alert_days_tier_1,
          payload.alert_days_tier_2, payload.alert_days_tier_3, payload.allow_student_self_application,
          payload.allow_faculty_transport, payload.auto_generate_transport_fee,
          payload.gps_enabled ?? null, payload.gps_provider ?? null, payload.gps_api_endpoint ?? null,
          actorId || null,
        ]
      );
      await logTransportAuditTx(client, actorId, 'UPDATE_TRANSPORT_SETTINGS', 'transport_settings', '1', payload);
      return res.rows[0];
    });
  },

  async getGpsStatus() {
    const [setRes, devRes] = await Promise.all([
      query(`SELECT gps_enabled, gps_provider, gps_api_endpoint FROM transport_settings WHERE id = 1 LIMIT 1`),
      query(`
        SELECT d.*, v.registration_number, v.vehicle_name,
               lu.latitude, lu.longitude, lu.speed_kmh, lu.recorded_at AS latest_location_at
        FROM transport_gps_devices d
        JOIN transport_vehicles v ON v.id = d.vehicle_id
        LEFT JOIN LATERAL (
          SELECT latitude, longitude, speed_kmh, recorded_at
          FROM transport_location_updates
          WHERE vehicle_id = d.vehicle_id
          ORDER BY recorded_at DESC
          LIMIT 1
        ) lu ON TRUE
        ORDER BY v.registration_number ASC
      `),
    ]);
    const cfg = setRes.rows[0] || { gps_enabled: false, gps_provider: null, gps_api_endpoint: null };
    return {
      configured: Boolean(cfg.gps_enabled),
      gps_provider: cfg.gps_provider || null,
      gps_api_endpoint: cfg.gps_api_endpoint || null,
      devices: devRes.rows,
    };
  },

  async saveGpsDevice(payload, actorId) {
    return withTransaction(async (client) => {
      const ins = await client.query(
        `INSERT INTO transport_gps_devices (device_identifier, vehicle_id, provider_name, is_active, created_by)
         VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (vehicle_id) DO UPDATE SET
           device_identifier = EXCLUDED.device_identifier,
           provider_name = EXCLUDED.provider_name,
           is_active = EXCLUDED.is_active,
           updated_at = CURRENT_TIMESTAMP
         RETURNING *`,
        [payload.device_identifier, payload.vehicle_id, payload.provider_name, payload.is_active, actorId || null]
      );
      await logTransportAuditTx(client, actorId, 'REGISTER_GPS_DEVICE', 'transport_gps_device', ins.rows[0].id, payload);
      return ins.rows[0];
    });
  },

  async recordGpsLocation(payload, actorId) {
    return withTransaction(async (client) => {
      const set = (await client.query(`SELECT gps_enabled FROM transport_settings WHERE id = 1`)).rows[0];
      if (!set?.gps_enabled) {
        throw new ApiError(409, 'Live GPS integration is disabled in Transport Settings.');
      }
      const dev = (await client.query(
        `SELECT * FROM transport_gps_devices WHERE device_identifier = $1 AND is_active = TRUE LIMIT 1`,
        [payload.device_identifier]
      )).rows[0];
      if (!dev) throw new ApiError(404, `Active GPS device "${payload.device_identifier}" not registered.`);

      const ins = await client.query(
        `INSERT INTO transport_location_updates (device_id, vehicle_id, latitude, longitude, speed_kmh, heading_deg, recorded_at)
         VALUES ($1,$2,$3,$4,$5,$6,COALESCE($7::timestamptz, CURRENT_TIMESTAMP))
         RETURNING *`,
        [dev.id, dev.vehicle_id, payload.latitude, payload.longitude, payload.speed_kmh ?? null, payload.heading_deg ?? null, payload.recorded_at || null]
      );
      await client.query(`UPDATE transport_gps_devices SET last_ping_at = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1`, [dev.id, ins.rows[0].recorded_at]);
      return ins.rows[0];
    });
  },

  async listActivityLogs() {
    const res = await query(`
      SELECT al.*, u.email AS actor_email
      FROM transport_activity_logs al
      LEFT JOIN users u ON u.id = al.actor_id
      ORDER BY al.created_at DESC
      LIMIT 150
    `);
    return res.rows;
  },
};
