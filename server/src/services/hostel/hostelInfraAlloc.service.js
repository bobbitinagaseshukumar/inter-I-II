import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';
import { ROLES } from '../../config/roles.js';

export async function logHostelAuditTx(client, actorId, action, entityType, entityId, details = {}) {
  await client.query(
    `INSERT INTO hostel_activity_logs (actor_id, action, entity_type, entity_id, details)
     VALUES ($1, $2, $3, $4, $5::jsonb)`,
    [actorId || null, action, entityType, String(entityId || ''), JSON.stringify(details)]
  );
}

export async function dispatchHostelNotificationTx(client, userId, title, message, actionUrl = '/dashboard/student/hostel') {
  if (!userId) return;
  await client.query(
    `INSERT INTO notifications (user_id, title, message, notification_type, action_url)
     VALUES ($1, $2, $3, 'hostel', $4)`,
    [userId, title, message, actionUrl]
  );
}

export async function syncRoomOccupancyStatusTx(client, roomId) {
  const res = await client.query(
    `SELECT r.room_capacity,
            COUNT(b.id) FILTER (WHERE b.status = 'occupied')::int AS occupied_beds,
            COUNT(b.id) FILTER (WHERE b.status = 'available')::int AS available_beds
     FROM hostel_rooms r
     LEFT JOIN hostel_beds b ON b.room_id = r.id
     WHERE r.id = $1
     GROUP BY r.id, r.room_capacity`,
    [roomId]
  );
  if (!res.rows.length) return;
  const row = res.rows[0];
  let status = 'available';
  if (row.occupied_beds >= row.room_capacity) status = 'fully_occupied';
  else if (row.occupied_beds > 0) status = 'partially_occupied';
  await client.query(`UPDATE hostel_rooms SET status = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND status NOT IN ('under_maintenance', 'inactive')`, [roomId, status]);
}

async function getWardenScopeHostelIds(actor) {
  if (![ROLES.WARDEN, ROLES.CHIEF_WARDEN].includes(actor?.role)) return null;
  const res = await query(
    `SELECT DISTINCT assigned_hostel_id AS hostel_id FROM hostel_wardens WHERE user_id = $1 AND assigned_hostel_id IS NOT NULL
     UNION
     SELECT id AS hostel_id FROM hostels WHERE chief_warden_id = $1
     UNION
     SELECT DISTINCT hostel_id FROM hostel_blocks WHERE warden_user_id = $1`,
    [actor.id]
  );
  return res.rows.map((r) => r.hostel_id);
}

export const HostelInfraAllocService = {
  async getReferenceOptions(actor) {
    const scopeIds = await getWardenScopeHostelIds(actor);
    const hostelQuery = scopeIds
      ? query(`SELECT * FROM hostels WHERE id = ANY($1::uuid[]) ORDER BY hostel_code ASC`, [scopeIds])
      : query(`SELECT * FROM hostels ORDER BY hostel_code ASC`);
    const [hRes, bRes, fRes, rRes, bedRes, mRes, ayRes, setRes] = await Promise.all([
      hostelQuery,
      query(`SELECT * FROM hostel_blocks ORDER BY block_code ASC`),
      query(`SELECT * FROM hostel_floors ORDER BY floor_number ASC`),
      query(`SELECT * FROM hostel_rooms ORDER BY room_number ASC`),
      query(`SELECT * FROM hostel_beds ORDER BY bed_code ASC`),
      query(`SELECT * FROM hostel_mess_facilities ORDER BY mess_code ASC`),
      query(`SELECT id, name, is_current FROM academic_years ORDER BY start_date DESC`),
      query(`SELECT * FROM hostel_settings WHERE id = 1 LIMIT 1`),
    ]);

    return {
      hostels: hRes.rows,
      blocks: scopeIds ? bRes.rows.filter((x) => scopeIds.includes(x.hostel_id)) : bRes.rows,
      floors: scopeIds ? fRes.rows.filter((x) => scopeIds.includes(x.hostel_id)) : fRes.rows,
      rooms: scopeIds ? rRes.rows.filter((x) => scopeIds.includes(x.hostel_id)) : rRes.rows,
      beds: scopeIds ? bedRes.rows.filter((x) => scopeIds.includes(x.hostel_id)) : bedRes.rows,
      mess_facilities: scopeIds ? mRes.rows.filter((x) => !x.hostel_id || scopeIds.includes(x.hostel_id)) : mRes.rows,
      academic_years: ayRes.rows,
      settings: setRes.rows[0] || null,
    };
  },

  async getOverview(actor) {
    const scopeIds = await getWardenScopeHostelIds(actor);
    const scopeClause = scopeIds ? `AND hostel_id = ANY($1::uuid[])` : '';
    const params = scopeIds ? [scopeIds] : [];

    const kpiRes = await query(
      `SELECT
         (SELECT COUNT(*)::int FROM hostels WHERE operating_status = 'active' ${scopeIds ? 'AND id = ANY($1::uuid[])' : ''}) AS total_hostels,
         (SELECT COUNT(*)::int FROM hostel_blocks WHERE status = 'active' ${scopeClause}) AS total_blocks,
         (SELECT COUNT(*)::int FROM hostel_rooms WHERE status <> 'inactive' ${scopeClause}) AS total_rooms,
         (SELECT COUNT(*)::int FROM hostel_beds WHERE status <> 'inactive' ${scopeClause}) AS total_beds,
         (SELECT COUNT(*)::int FROM hostel_beds WHERE status = 'occupied' ${scopeClause}) AS occupied_beds,
         (SELECT COUNT(*)::int FROM hostel_beds WHERE status = 'available' ${scopeClause}) AS available_beds,
         (SELECT COUNT(*)::int FROM hostel_beds WHERE status = 'under_maintenance' ${scopeClause}) AS maintenance_beds,
         (SELECT COUNT(*)::int FROM hostel_allocations WHERE status = 'active' ${scopeClause}) AS active_residents,
         (SELECT COUNT(*)::int FROM hostel_applications WHERE status IN ('pending', 'under_review', 'forwarded_to_principal') ${scopeIds ? 'AND preferred_hostel_id = ANY($1::uuid[])' : ''}) AS pending_applications,
         (SELECT COUNT(*)::int FROM hostel_wardens WHERE employment_status = 'active' ${scopeIds ? 'AND assigned_hostel_id = ANY($1::uuid[])' : ''}) AS active_wardens,
         (SELECT COUNT(*)::int FROM hostel_outpass_records WHERE status IN ('pending', 'warden_reviewed', 'approved', 'exited') ${scopeClause}) AS active_or_pending_outpasses,
         (SELECT COUNT(*)::int FROM hostel_visitor_records WHERE status = 'inside' ${scopeClause}) AS visitors_inside,
         (SELECT COUNT(*)::int FROM hostel_maintenance_requests WHERE status NOT IN ('completed', 'rejected') ${scopeClause}) AS open_maintenance,
         (SELECT COUNT(*)::int FROM hostel_incidents WHERE escalation_status <> 'resolved' ${scopeClause}) AS open_safety_incidents,
         (SELECT COALESCE(SUM(sfc.net_amount), 0)::numeric(12,2) FROM student_fee_charges sfc JOIN fee_heads fh ON fh.id = sfc.fee_head_id WHERE fh.code = 'HOSTEL') AS hostel_fee_billed,
         (SELECT COALESCE(SUM(sfc.paid_amount), 0)::numeric(12,2) FROM student_fee_charges sfc JOIN fee_heads fh ON fh.id = sfc.fee_head_id WHERE fh.code = 'HOSTEL') AS hostel_fee_collected,
         (SELECT COALESCE(SUM(sfc.balance_amount), 0)::numeric(12,2) FROM student_fee_charges sfc JOIN fee_heads fh ON fh.id = sfc.fee_head_id WHERE fh.code = 'HOSTEL') AS hostel_fee_pending`,
      params
    );

    const kpis = kpiRes.rows[0] || {};
    kpis.occupancy_pct = Number(kpis.total_beds) > 0
      ? Number(((Number(kpis.occupied_beds || 0) / Number(kpis.total_beds)) * 100).toFixed(1))
      : 0;

    const capacityRes = await query(
      `SELECT h.id, h.hostel_code, h.hostel_name, h.gender_eligibility, h.operating_status, h.total_bed_capacity,
              COUNT(DISTINCT b.id)::int AS blocks_count,
              COUNT(DISTINCT r.id)::int AS rooms_count,
              COUNT(DISTINCT bd.id)::int AS beds_count,
              COUNT(DISTINCT bd.id) FILTER (WHERE bd.status = 'occupied')::int AS occupied_beds,
              COUNT(DISTINCT bd.id) FILTER (WHERE bd.status = 'available')::int AS available_beds
       FROM hostels h
       LEFT JOIN hostel_blocks b ON b.hostel_id = h.id
       LEFT JOIN hostel_rooms r ON r.hostel_id = h.id
       LEFT JOIN hostel_beds bd ON bd.hostel_id = h.id
       ${scopeIds ? 'WHERE h.id = ANY($1::uuid[])' : ''}
       GROUP BY h.id
       ORDER BY h.hostel_code ASC`,
      params
    );

    return { kpis, building_summary: capacityRes.rows };
  },

  async saveHostel(payload, actorId) {
    return withTransaction(async (client) => {
      const codeNorm = payload.hostel_code.toUpperCase();
      if (!payload.id) {
        const dup = await client.query(`SELECT id FROM hostels WHERE UPPER(hostel_code) = $1 LIMIT 1`, [codeNorm]);
        if (dup.rows.length) throw new ApiError(409, `Duplicate hostel code "${codeNorm}" already exists.`);
        const res = await client.query(
          `INSERT INTO hostels (
             hostel_code, hostel_name, hostel_category, gender_eligibility, address,
             floors_count, total_rooms_declared, total_bed_capacity, chief_warden_id,
             contact_number, emergency_contact, description, operating_status, created_by
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *`,
          [
            codeNorm, payload.hostel_name, payload.hostel_category, payload.gender_eligibility, payload.address || null,
            payload.floors_count, payload.total_rooms_declared, payload.total_bed_capacity, payload.chief_warden_id || null,
            payload.contact_number || null, payload.emergency_contact || null, payload.description || null,
            payload.operating_status, actorId || null,
          ]
        );
        await logHostelAuditTx(client, actorId, 'CREATE_HOSTEL', 'hostel', res.rows[0].id, { hostel_code: codeNorm });
        return res.rows[0];
      }
      const upd = await client.query(
        `UPDATE hostels
         SET hostel_name = $2, hostel_category = $3, gender_eligibility = $4, address = $5,
             floors_count = $6, total_bed_capacity = $7, operating_status = $8,
             chief_warden_id = COALESCE($9, chief_warden_id), updated_at = CURRENT_TIMESTAMP
         WHERE id = $1 RETURNING *`,
        [payload.id, payload.hostel_name, payload.hostel_category, payload.gender_eligibility, payload.address || null, payload.floors_count, payload.total_bed_capacity, payload.operating_status, payload.chief_warden_id || null]
      );
      if (!upd.rows.length) throw new ApiError(404, 'Hostel building not found.');
      return upd.rows[0];
    });
  },

  async saveBlock(payload, actorId) {
    return withTransaction(async (client) => {
      const hRes = await client.query(`SELECT * FROM hostels WHERE id = $1 FOR UPDATE`, [payload.hostel_id]);
      if (!hRes.rows.length) throw new ApiError(404, 'Hostel building not found.');
      const hostel = hRes.rows[0];

      const curCapRes = await client.query(
        `SELECT COALESCE(SUM(declared_capacity), 0)::int AS cap FROM hostel_blocks WHERE hostel_id = $1 AND UPPER(block_code) <> UPPER($2)`,
        [payload.hostel_id, payload.block_code]
      );
      if (Number(hostel.total_bed_capacity) > 0 && (curCapRes.rows[0].cap + Number(payload.declared_capacity || 0)) > Number(hostel.total_bed_capacity)) {
        throw new ApiError(409, `Block declared capacity exceeds hostel building capacity (${hostel.total_bed_capacity}).`);
      }

      const ins = await client.query(
        `INSERT INTO hostel_blocks (hostel_id, block_code, block_name, gender_eligibility, floors_count, declared_capacity, warden_user_id, contact_number)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         ON CONFLICT (hostel_id, block_code) DO UPDATE SET
           block_name = EXCLUDED.block_name, declared_capacity = EXCLUDED.declared_capacity,
           warden_user_id = EXCLUDED.warden_user_id, updated_at = CURRENT_TIMESTAMP
         RETURNING *`,
        [payload.hostel_id, payload.block_code.toUpperCase(), payload.block_name, payload.gender_eligibility, payload.floors_count, payload.declared_capacity, payload.warden_user_id || null, payload.contact_number || null]
      );
      await logHostelAuditTx(client, actorId, 'SAVE_HOSTEL_BLOCK', 'hostel_block', ins.rows[0].id, payload);
      return ins.rows[0];
    });
  },

  async saveFloor(payload, actorId) {
    return withTransaction(async (client) => {
      const ins = await client.query(
        `INSERT INTO hostel_floors (hostel_id, block_id, floor_number, floor_name, floor_capacity)
         VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (block_id, floor_number) DO UPDATE SET floor_name = EXCLUDED.floor_name, floor_capacity = EXCLUDED.floor_capacity
         RETURNING *`,
        [payload.hostel_id, payload.block_id, payload.floor_number, payload.floor_name, payload.floor_capacity]
      );
      await logHostelAuditTx(client, actorId, 'SAVE_HOSTEL_FLOOR', 'hostel_floor', ins.rows[0].id, payload);
      return ins.rows[0];
    });
  },

  async listRooms(filters = {}, actor) {
    const scopeIds = await getWardenScopeHostelIds(actor);
    const params = [];
    const conds = ['1=1'];
    if (scopeIds) {
      params.push(scopeIds);
      conds.push(`r.hostel_id = ANY($${params.length}::uuid[])`);
    }
    if (filters.hostelId) {
      params.push(filters.hostelId);
      conds.push(`r.hostel_id = $${params.length}`);
    }
    const res = await query(
      `SELECT r.*, h.hostel_name, h.hostel_code, h.gender_eligibility,
              b.block_name, b.block_code, fl.floor_name,
              COUNT(bd.id)::int AS beds_total,
              COUNT(bd.id) FILTER (WHERE bd.status = 'available')::int AS beds_available,
              COUNT(bd.id) FILTER (WHERE bd.status = 'occupied')::int AS beds_occupied
       FROM hostel_rooms r
       JOIN hostels h ON h.id = r.hostel_id
       JOIN hostel_blocks b ON b.id = r.block_id
       LEFT JOIN hostel_floors fl ON fl.id = r.floor_id
       LEFT JOIN hostel_beds bd ON bd.room_id = r.id
       WHERE ${conds.join(' AND ')}
       GROUP BY r.id, h.hostel_name, h.hostel_code, h.gender_eligibility, b.block_name, b.block_code, fl.floor_name
       ORDER BY h.hostel_code ASC, b.block_code ASC, r.room_number ASC`,
      params
    );
    return res.rows;
  },

  async saveRoom(payload, actorId) {
    return withTransaction(async (client) => {
      const h = (await client.query(`SELECT hostel_code FROM hostels WHERE id = $1`, [payload.hostel_id])).rows[0];
      const b = (await client.query(`SELECT block_code FROM hostel_blocks WHERE id = $1 AND hostel_id = $2`, [payload.block_id, payload.hostel_id])).rows[0];
      if (!h || !b) throw new ApiError(400, 'Hostel and Block relationship invalid.');

      const existing = await client.query(`SELECT * FROM hostel_rooms WHERE block_id = $1 AND room_number = $2 FOR UPDATE`, [payload.block_id, payload.room_number]);
      if (existing.rows.length) {
        const occ = (await client.query(`SELECT COUNT(*)::int AS c FROM hostel_allocations WHERE room_id = $1 AND status = 'active'`, [existing.rows[0].id])).rows[0].c;
        if (Number(payload.room_capacity) < occ) {
          throw new ApiError(409, `Cannot reduce room capacity (${payload.room_capacity}) below active bed allocations (${occ}).`);
        }
      }

      const rmRes = await client.query(
        `INSERT INTO hostel_rooms (
           hostel_id, block_id, floor_id, room_number, room_type, room_capacity,
           has_attached_bathroom, has_study_table, has_fan, has_ac, furniture_details
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
         ON CONFLICT (block_id, room_number) DO UPDATE SET
           room_type = EXCLUDED.room_type, room_capacity = EXCLUDED.room_capacity,
           has_attached_bathroom = EXCLUDED.has_attached_bathroom, has_ac = EXCLUDED.has_ac, updated_at = CURRENT_TIMESTAMP
         RETURNING *`,
        [
          payload.hostel_id, payload.block_id, payload.floor_id || null, payload.room_number, payload.room_type,
          payload.room_capacity, payload.has_attached_bathroom, payload.has_study_table, payload.has_fan,
          payload.has_ac, payload.furniture_details || null,
        ]
      );
      const room = rmRes.rows[0];

      if (payload.auto_generate_beds && !existing.rows.length) {
        for (let i = 1; i <= Number(payload.room_capacity); i++) {
          const bedNo = `B${i}`;
          const bedCode = `${h.hostel_code}-${b.block_code}-${payload.room_number}-${bedNo}`;
          await client.query(
            `INSERT INTO hostel_beds (hostel_id, block_id, floor_id, room_id, bed_number, bed_code)
             VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING`,
            [payload.hostel_id, payload.block_id, payload.floor_id || null, room.id, bedNo, bedCode]
          );
        }
      }
      await logHostelAuditTx(client, actorId, 'SAVE_HOSTEL_ROOM', 'hostel_room', room.id, { room_number: payload.room_number, capacity: payload.room_capacity });
      return room;
    });
  },

  async listBeds(filters = {}) {
    const params = [];
    const conds = ['1=1'];
    if (filters.status) {
      params.push(filters.status);
      conds.push(`bd.status = $${params.length}`);
    }
    if (filters.hostelId) {
      params.push(filters.hostelId);
      conds.push(`bd.hostel_id = $${params.length}`);
    }
    const res = await query(
      `SELECT bd.*, r.room_number, r.room_type, h.hostel_code, h.hostel_name, b.block_name,
              al.id AS active_allocation_id, sp.admission_number, TRIM(CONCAT(sp.first_name, ' ', sp.last_name)) AS occupant_name
       FROM hostel_beds bd
       JOIN hostel_rooms r ON r.id = bd.room_id
       JOIN hostels h ON h.id = bd.hostel_id
       JOIN hostel_blocks b ON b.id = bd.block_id
       LEFT JOIN hostel_allocations al ON al.bed_id = bd.id AND al.status = 'active'
       LEFT JOIN student_profiles sp ON sp.id = al.student_id
       WHERE ${conds.join(' AND ')}
       ORDER BY bd.bed_code ASC
       LIMIT 300`,
      params
    );
    return res.rows;
  },

  async saveBed(payload, actorId) {
    return withTransaction(async (client) => {
      const code = payload.bed_code || `BED-${Date.now().toString(36).toUpperCase()}-${payload.bed_number}`;
      const ins = await client.query(
        `INSERT INTO hostel_beds (hostel_id, block_id, floor_id, room_id, bed_number, bed_code, bed_type, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         RETURNING *`,
        [payload.hostel_id, payload.block_id, payload.floor_id || null, payload.room_id, payload.bed_number, code, payload.bed_type, payload.status]
      );
      await syncRoomOccupancyStatusTx(client, payload.room_id);
      await logHostelAuditTx(client, actorId, 'CREATE_HOSTEL_BED', 'hostel_bed', ins.rows[0].id, { bed_code: code });
      return ins.rows[0];
    });
  },

  async listFeeConfigs() {
    const res = await query(`
      SELECT fc.*, h.hostel_name, h.hostel_code, ay.name AS academic_year_name
      FROM hostel_fee_configurations fc
      LEFT JOIN hostels h ON h.id = fc.hostel_id
      LEFT JOIN academic_years ay ON ay.id = fc.academic_year_id
      ORDER BY fc.created_at DESC
    `);
    return res.rows;
  },

  async saveFeeConfig(payload, actorId) {
    return withTransaction(async (client) => {
      const fhId = (await client.query(`SELECT id FROM fee_heads WHERE code = 'HOSTEL' LIMIT 1`)).rows[0]?.id || null;
      const ayId = payload.academic_year_id || (await client.query(`SELECT id FROM academic_years WHERE is_current = TRUE LIMIT 1`)).rows[0]?.id || null;
      const ins = await client.query(
        `INSERT INTO hostel_fee_configurations (academic_year_id, hostel_id, room_type, fee_head_id, annual_fee_amount, security_deposit, mess_fee_amount, payment_frequency)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
        [ayId, payload.hostel_id || null, payload.room_type, fhId, payload.annual_fee_amount, payload.security_deposit, payload.mess_fee_amount, payload.payment_frequency]
      );
      await logHostelAuditTx(client, actorId, 'SAVE_HOSTEL_FEE_CONFIG', 'hostel_fee_configuration', ins.rows[0].id, payload);
      return ins.rows[0];
    });
  },

  async listApplications(filters = {}, actor) {
    const scopeIds = await getWardenScopeHostelIds(actor);
    const params = [];
    const conds = ['1=1'];
    if (scopeIds) {
      params.push(scopeIds);
      conds.push(`a.preferred_hostel_id = ANY($${params.length}::uuid[])`);
    }
    if (filters.status) {
      params.push(filters.status);
      conds.push(`a.status = $${params.length}`);
    }
    const hideMedical = [ROLES.HOSTEL_SECURITY, ROLES.MESS_ADMIN].includes(actor?.role);
    const res = await query(
      `SELECT a.id, a.application_number, a.student_id, a.academic_year_id, a.preferred_hostel_id, a.preferred_room_type,
              a.parent_contact, a.emergency_contact, a.status, a.review_notes, a.created_at,
              ${hideMedical ? 'NULL::text AS medical_notes' : 'a.medical_notes'},
              sp.admission_number, TRIM(CONCAT(sp.first_name, ' ', sp.last_name)) AS student_name, sp.gender AS student_gender,
              h.hostel_name, h.hostel_code, h.gender_eligibility
       FROM hostel_applications a
       JOIN student_profiles sp ON sp.id = a.student_id
       LEFT JOIN hostels h ON h.id = a.preferred_hostel_id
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
        const sp = (await client.query(`SELECT id, gender FROM student_profiles WHERE user_id = $1 AND is_deleted = FALSE LIMIT 1`, [actor.id])).rows[0];
        if (!sp) throw new ApiError(404, 'Student profile not found.');
        studentId = sp.id;
      } else if (actor.role === ROLES.PARENT) {
        if (!studentId) throw new ApiError(400, 'student_id is required when a parent submits a hostel application.');
        const lnk = (await client.query(
          `SELECT psl.parent_id FROM parent_student_links psl JOIN parent_profiles pp ON pp.id = psl.parent_id WHERE pp.user_id = $1 AND psl.student_id = $2 LIMIT 1`,
          [actor.id, studentId]
        )).rows[0];
        if (!lnk) throw new ApiError(403, 'Parents may only submit hostel applications for their linked children.');
        parentId = lnk.parent_id;
      } else if (!studentId) {
        throw new ApiError(400, 'student_id is required.');
      }

      const stu = (await client.query(`SELECT id, gender FROM student_profiles WHERE id = $1`, [studentId])).rows[0];
      if (!stu) throw new ApiError(404, 'Student not found.');

      const hostel = (await client.query(`SELECT * FROM hostels WHERE id = $1`, [payload.preferred_hostel_id])).rows[0];
      if (!hostel || hostel.operating_status !== 'active') throw new ApiError(409, 'Selected hostel building is not active.');

      const settings = (await client.query(`SELECT * FROM hostel_settings WHERE id = 1`)).rows[0];
      if (!settings || settings.enforce_gender_eligibility !== false) {
        const gStu = String(stu.gender || '').toLowerCase();
        if (hostel.gender_eligibility === 'male' && gStu === 'female') {
          throw new ApiError(409, `Student gender (${stu.gender}) does not match hostel eligibility (${hostel.gender_eligibility}).`);
        }
        if (hostel.gender_eligibility === 'female' && gStu === 'male') {
          throw new ApiError(409, `Student gender (${stu.gender}) does not match hostel eligibility (${hostel.gender_eligibility}).`);
        }
      }

      const enr = (await client.query(`SELECT academic_year_id, branch_id, section_id FROM student_enrollments WHERE student_id = $1 ORDER BY created_at DESC LIMIT 1`, [studentId])).rows[0] || {};
      const ayId = enr.academic_year_id || (await client.query(`SELECT id FROM academic_years WHERE is_current = TRUE LIMIT 1`)).rows[0]?.id || null;

      const dupApp = await client.query(
        `SELECT application_number FROM hostel_applications
         WHERE student_id = $1 AND (academic_year_id = $2 OR $2 IS NULL)
           AND status IN ('pending', 'under_review', 'forwarded_to_principal', 'approved', 'waitlisted') LIMIT 1`,
        [studentId, ayId]
      );
      if (dupApp.rows.length) {
        throw new ApiError(409, `Student already has an active hostel application (${dupApp.rows[0].application_number}).`);
      }

      const appNo = `HST-APP-${Date.now().toString(36).toUpperCase()}-${Math.floor(10 + Math.random() * 89)}`;
      const ins = await client.query(
        `INSERT INTO hostel_applications (
           application_number, student_id, parent_id, academic_year_id, branch_id, section_id,
           preferred_hostel_id, preferred_room_type, residential_address, parent_contact,
           emergency_contact, medical_notes, special_requests, status, submitted_by
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'pending',$14) RETURNING *`,
        [
          appNo, studentId, parentId, ayId, enr.branch_id || null, enr.section_id || null,
          payload.preferred_hostel_id, payload.preferred_room_type, payload.residential_address || null,
          payload.parent_contact, payload.emergency_contact || null, payload.medical_notes || null,
          payload.special_requests || null, actor.id,
        ]
      );
      await client.query(
        `INSERT INTO hostel_application_history (application_id, previous_status, new_status, remarks, changed_by)
         VALUES ($1, 'NEW', 'pending', 'Submitted', $2)`,
        [ins.rows[0].id, actor.id]
      );
      await logHostelAuditTx(client, actor.id, 'SUBMIT_HOSTEL_APPLICATION', 'hostel_application', ins.rows[0].id, { appNo });
      return ins.rows[0];
    });
  },

  async reviewApplication(appId, payload, actorId) {
    return withTransaction(async (client) => {
      const appRes = await client.query(`SELECT * FROM hostel_applications WHERE id = $1 FOR UPDATE`, [appId]);
      if (!appRes.rows.length) throw new ApiError(404, 'Hostel application not found.');
      const app = appRes.rows[0];
      const upd = await client.query(
        `UPDATE hostel_applications
         SET status = $2, review_notes = COALESCE($3, review_notes), reviewed_by = $4, reviewed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
         WHERE id = $1 RETURNING *`,
        [appId, payload.decision, payload.review_notes || null, actorId || null]
      );
      await client.query(
        `INSERT INTO hostel_application_history (application_id, previous_status, new_status, remarks, changed_by)
         VALUES ($1, $2, $3, $4, $5)`,
        [appId, app.status, payload.decision, payload.review_notes || null, actorId || null]
      );
      const stuUser = (await client.query(`SELECT user_id FROM student_profiles WHERE id = $1`, [app.student_id])).rows[0]?.user_id;
      await dispatchHostelNotificationTx(client, stuUser, `Hostel Application ${payload.decision.toUpperCase()}`, `Application ${app.application_number} status is now ${payload.decision}.`);
      await logHostelAuditTx(client, actorId, 'REVIEW_HOSTEL_APPLICATION', 'hostel_application', appId, payload);
      return upd.rows[0];
    });
  },

  async allocateBed(payload, actorId) {
    return withTransaction(async (client) => {
      // 1. Lock physical bed row strictly FOR UPDATE to block concurrent double allocation!
      const bedRes = await client.query(`SELECT * FROM hostel_beds WHERE id = $1 FOR UPDATE`, [payload.bed_id]);
      if (!bedRes.rows.length) throw new ApiError(404, 'Hostel bed not found.');
      const bed = bedRes.rows[0];
      if (bed.status !== 'available') {
        throw new ApiError(409, `Bed ${bed.bed_code} is currently "${bed.status}" and cannot be double-allocated.`);
      }

      const hostel = (await client.query(`SELECT * FROM hostels WHERE id = $1`, [bed.hostel_id])).rows[0];
      if (!hostel || hostel.operating_status !== 'active') throw new ApiError(409, 'Hostel is not active.');

      const room = (await client.query(`SELECT * FROM hostel_rooms WHERE id = $1 FOR UPDATE`, [bed.room_id])).rows[0];
      if (!room || ['under_maintenance', 'inactive'].includes(room.status)) {
        throw new ApiError(409, `Room ${room?.room_number || ''} is unavailable.`);
      }

      const stu = (await client.query(`SELECT * FROM student_profiles WHERE id = $1`, [payload.student_id])).rows[0];
      if (!stu) throw new ApiError(404, 'Student profile not found.');

      const activeStu = await client.query(`SELECT allocation_number FROM hostel_allocations WHERE student_id = $1 AND status = 'active' LIMIT 1`, [payload.student_id]);
      if (activeStu.rows.length) {
        throw new ApiError(409, `Student already has an active bed allocation (${activeStu.rows[0].allocation_number}). Use transfer or vacating workflow.`);
      }

      // Check approved application
      let appRow = null;
      if (payload.application_id) {
        appRow = (await client.query(`SELECT * FROM hostel_applications WHERE id = $1`, [payload.application_id])).rows[0];
      } else {
        appRow = (await client.query(`SELECT * FROM hostel_applications WHERE student_id = $1 AND status = 'approved' ORDER BY created_at DESC LIMIT 1`, [payload.student_id])).rows[0];
      }
      if (!appRow || appRow.status !== 'approved') {
        throw new ApiError(409, 'Student must have an approved hostel application before room & bed allocation.');
      }

      // Gender eligibility re-check on target hostel
      const settings = (await client.query(`SELECT * FROM hostel_settings WHERE id = 1`)).rows[0];
      if (!settings || settings.enforce_gender_eligibility !== false) {
        const gStu = String(stu.gender || '').toLowerCase();
        if ((hostel.gender_eligibility === 'male' && gStu === 'female') || (hostel.gender_eligibility === 'female' && gStu === 'male')) {
          throw new ApiError(409, `Hostel ${hostel.hostel_name} is restricted to ${hostel.gender_eligibility} students.`);
        }
      }

      const ayId = appRow.academic_year_id || (await client.query(`SELECT id FROM academic_years WHERE is_current = TRUE LIMIT 1`)).rows[0]?.id || null;

      // Fee Integration via canonical HOSTEL fee head & student_fee_accounts
      let feeAccountId = null;
      let feeChargeId = null;
      let annualFeeAmount = 0;
      let securityDeposit = 0;

      if (!settings || settings.auto_generate_hostel_fee !== false) {
        const fh = (await client.query(`SELECT id, default_amount FROM fee_heads WHERE code = 'HOSTEL' LIMIT 1`)).rows[0];
        if (fh) {
          const cfg = (await client.query(
            `SELECT * FROM hostel_fee_configurations
             WHERE is_active = TRUE AND (hostel_id IS NULL OR hostel_id = $1) AND room_type = $2
             ORDER BY (CASE WHEN hostel_id IS NOT NULL THEN 1 ELSE 0 END) DESC LIMIT 1`,
            [hostel.id, room.room_type]
          )).rows[0];
          annualFeeAmount = Number(cfg?.annual_fee_amount ?? fh.default_amount ?? 0);
          securityDeposit = Number(cfg?.security_deposit ?? 0);
          const totalBill = annualFeeAmount + Number(cfg?.mess_fee_amount ?? 0);

          if (totalBill > 0) {
            let accRow = (await client.query(`SELECT * FROM student_fee_accounts WHERE student_id = $1 ORDER BY created_at DESC LIMIT 1 FOR UPDATE`, [stu.id])).rows[0];
            if (!accRow && ayId) {
              const fsRow = (await client.query(`SELECT id FROM fee_structures WHERE is_active = TRUE LIMIT 1`)).rows[0];
              if (fsRow) {
                accRow = (await client.query(
                  `INSERT INTO student_fee_accounts (student_id, academic_year_id, fee_structure_id, total_fee, net_payable, total_paid, balance_due, status)
                   VALUES ($1,$2,$3,0,0,0,0,'unpaid') RETURNING *`,
                  [stu.id, ayId, fsRow.id]
                )).rows[0];
              }
            }
            if (accRow) {
              feeAccountId = accRow.id;
              const existingCh = (await client.query(
                `SELECT id FROM student_fee_charges WHERE student_fee_account_id = $1 AND fee_head_id = $2 LIMIT 1`,
                [accRow.id, fh.id]
              )).rows[0];
              if (!existingCh) {
                const chIns = await client.query(
                  `INSERT INTO student_fee_charges (student_fee_account_id, fee_head_id, charge_amount, discount_amount, net_amount, paid_amount, balance_amount, is_optional, is_opted_in)
                   VALUES ($1,$2,$3,0,$3,0,$3,TRUE,TRUE) RETURNING id`,
                  [accRow.id, fh.id, totalBill]
                );
                feeChargeId = chIns.rows[0].id;
                await client.query(
                  `UPDATE student_fee_accounts SET total_fee = total_fee + $2, net_payable = net_payable + $2, balance_due = balance_due + $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
                  [accRow.id, totalBill]
                );
              } else {
                feeChargeId = existingCh.id;
              }
            }
          }
        }
      }

      const allocNo = `HST-ALC-${Date.now().toString(36).toUpperCase()}-${Math.floor(10 + Math.random() * 89)}`;
      const ins = await client.query(
        `INSERT INTO hostel_allocations (
           allocation_number, application_id, student_id, academic_year_id, hostel_id, block_id, floor_id,
           room_id, bed_id, expected_vacating_date, fee_account_id, fee_charge_id,
           annual_fee_amount, security_deposit, status, allocated_by
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::date,$11,$12,$13,$14,'active',$15)
         RETURNING *`,
        [
          allocNo, appRow.id, stu.id, ayId, bed.hostel_id, bed.block_id, bed.floor_id, bed.room_id, bed.id,
          payload.expected_vacating_date || null, feeAccountId, feeChargeId, annualFeeAmount, securityDeposit, actorId || null,
        ]
      );

      await client.query(`UPDATE hostel_beds SET status = 'occupied', updated_at = CURRENT_TIMESTAMP WHERE id = $1`, [bed.id]);
      await syncRoomOccupancyStatusTx(client, bed.room_id);

      await client.query(
        `INSERT INTO hostel_allocation_history (allocation_id, student_id, action_type, hostel_id, room_id, bed_id, notes, actor_id)
         VALUES ($1,$2,'allocated',$3,$4,$5,$6,$7)`,
        [ins.rows[0].id, stu.id, bed.hostel_id, bed.room_id, bed.id, `Allocated ${bed.bed_code}`, actorId || null]
      );

      await dispatchHostelNotificationTx(client, stu.user_id, 'Hostel Bed Allocated', `Allocated ${hostel.hostel_name} · Room ${room.room_number} · Bed ${bed.bed_number}.`);
      await logHostelAuditTx(client, actorId, 'ALLOCATE_HOSTEL_BED', 'hostel_allocation', ins.rows[0].id, { bed_code: bed.bed_code, student_id: stu.id });
      return ins.rows[0];
    });
  },

  async listAllocations(actor) {
    const scopeIds = await getWardenScopeHostelIds(actor);
    const params = scopeIds ? [scopeIds] : [];
    const res = await query(
      `SELECT al.*, sp.admission_number, TRIM(CONCAT(sp.first_name, ' ', sp.last_name)) AS student_name,
              h.hostel_name, h.hostel_code, b.block_name, r.room_number, bd.bed_number, bd.bed_code
       FROM hostel_allocations al
       JOIN student_profiles sp ON sp.id = al.student_id
       JOIN hostels h ON h.id = al.hostel_id
       JOIN hostel_blocks b ON b.id = al.block_id
       JOIN hostel_rooms r ON r.id = al.room_id
       JOIN hostel_beds bd ON bd.id = al.bed_id
       ${scopeIds ? 'WHERE al.hostel_id = ANY($1::uuid[])' : ''}
       ORDER BY CASE WHEN al.status = 'active' THEN 0 ELSE 1 END, al.created_at DESC
       LIMIT 250`,
      params
    );
    return res.rows;
  },

  async transferRoom(reqId, payload, actorId) {
    return withTransaction(async (client) => {
      const trRes = await client.query(`SELECT * FROM hostel_transfer_requests WHERE id = $1 FOR UPDATE`, [reqId]);
      if (!trRes.rows.length) throw new ApiError(404, 'Transfer request not found.');
      const tr = trRes.rows[0];
      if (payload.decision !== 'approved') {
        const upd = await client.query(`UPDATE hostel_transfer_requests SET status = $2, review_notes = $3, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`, [reqId, payload.decision, payload.review_notes || null]);
        return upd.rows[0];
      }

      const targetBedId = payload.target_bed_id || tr.target_bed_id;
      if (!targetBedId) throw new ApiError(400, 'target_bed_id is required to complete room transfer.');

      const newBed = (await client.query(`SELECT * FROM hostel_beds WHERE id = $1 FOR UPDATE`, [targetBedId])).rows[0];
      if (!newBed || newBed.status !== 'available') throw new ApiError(409, 'Target bed is not available for transfer.');

      const oldAlloc = (await client.query(`SELECT * FROM hostel_allocations WHERE id = $1 FOR UPDATE`, [tr.current_allocation_id])).rows[0];
      if (!oldAlloc || oldAlloc.status !== 'active') throw new ApiError(409, 'Original allocation is no longer active.');

      // 1. Preserve old allocation record cleanly & free old bed
      await client.query(`UPDATE hostel_allocations SET status = 'transferred', vacated_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = $1`, [oldAlloc.id]);
      await client.query(`UPDATE hostel_beds SET status = 'available', updated_at = CURRENT_TIMESTAMP WHERE id = $1`, [oldAlloc.bed_id]);
      await syncRoomOccupancyStatusTx(client, oldAlloc.room_id);

      // 2. Create new allocation record cleanly & lock new bed
      const allocNo = `HST-ALC-${Date.now().toString(36).toUpperCase()}-${Math.floor(10 + Math.random() * 89)}`;
      const newAlloc = (await client.query(
        `INSERT INTO hostel_allocations (
           allocation_number, application_id, student_id, academic_year_id, hostel_id, block_id, floor_id,
           room_id, bed_id, fee_account_id, fee_charge_id, status, allocated_by
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'active',$12) RETURNING *`,
        [allocNo, oldAlloc.application_id, oldAlloc.student_id, oldAlloc.academic_year_id, newBed.hostel_id, newBed.block_id, newBed.floor_id, newBed.room_id, newBed.id, oldAlloc.fee_account_id, oldAlloc.fee_charge_id, actorId || null]
      )).rows[0];

      await client.query(`UPDATE hostel_beds SET status = 'occupied', updated_at = CURRENT_TIMESTAMP WHERE id = $1`, [newBed.id]);
      await syncRoomOccupancyStatusTx(client, newBed.room_id);

      await client.query(
        `INSERT INTO hostel_allocation_history (allocation_id, student_id, action_type, hostel_id, room_id, bed_id, notes, actor_id)
         VALUES ($1,$2,'transferred',$3,$4,$5,$6,$7)`,
        [newAlloc.id, oldAlloc.student_id, newBed.hostel_id, newBed.room_id, newBed.id, `Transferred from bed ${oldAlloc.bed_id} -> ${newBed.bed_code}`, actorId || null]
      );

      await client.query(`UPDATE hostel_transfer_requests SET status = 'approved', target_bed_id = $2, approved_by = $3, updated_at = CURRENT_TIMESTAMP WHERE id = $1`, [reqId, newBed.id, actorId || null]);
      await logHostelAuditTx(client, actorId, 'APPROVE_ROOM_TRANSFER', 'hostel_allocation', newAlloc.id, { old_bed: oldAlloc.bed_id, new_bed: newBed.id });
      return newAlloc;
    });
  },

  async processVacating(vacId, payload, actorId) {
    return withTransaction(async (client) => {
      const vr = (await client.query(`SELECT * FROM hostel_vacating_requests WHERE id = $1 FOR UPDATE`, [vacId])).rows[0];
      if (!vr) throw new ApiError(404, 'Vacating request not found.');

      const upd = await client.query(
        `UPDATE hostel_vacating_requests
         SET status = $2::varchar,
             room_inspected = COALESCE($3::boolean, room_inspected),
             property_returned = COALESCE($4::boolean, property_returned),
             dues_cleared = COALESCE($5::boolean, dues_cleared),
             damage_cost = COALESCE($6::numeric, damage_cost),
             refund_amount = COALESCE($7::numeric, refund_amount),
             approved_by = CASE WHEN $2::text IN ('approved', 'completed') THEN $8::uuid ELSE approved_by END,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1 RETURNING *`,
        [
          vacId,
          payload.action,
          payload.room_inspected ?? null,
          payload.property_returned ?? null,
          payload.dues_cleared ?? null,
          payload.damage_cost ?? null,
          payload.refund_amount ?? null,
          actorId || null,
        ]
      );

      if (payload.action === 'completed') {
        const alloc = (await client.query(`SELECT * FROM hostel_allocations WHERE id = $1 FOR UPDATE`, [vr.allocation_id])).rows[0];
        if (alloc && alloc.status === 'active') {
          await client.query(`UPDATE hostel_allocations SET status = 'vacated', vacated_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = $1`, [alloc.id]);
          await client.query(`UPDATE hostel_beds SET status = 'available', updated_at = CURRENT_TIMESTAMP WHERE id = $1`, [alloc.bed_id]);
          await syncRoomOccupancyStatusTx(client, alloc.room_id);
          await client.query(
            `INSERT INTO hostel_allocation_history (allocation_id, student_id, action_type, hostel_id, room_id, bed_id, notes, actor_id)
             VALUES ($1,$2,'vacated',$3,$4,$5,'Bed released after vacating clearance',$6)`,
            [alloc.id, alloc.student_id, alloc.hostel_id, alloc.room_id, alloc.bed_id, actorId || null]
          );
        }
      }
      await logHostelAuditTx(client, actorId, 'PROCESS_HOSTEL_VACATING', 'hostel_vacating_request', vacId, payload);
      return upd.rows[0];
    });
  },
};
