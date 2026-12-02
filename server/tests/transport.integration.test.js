/**
 * Complete College Transport Management System (Prompt 19) — Live PostgreSQL E2E Suite
 * Tests duplicate vehicle/route guards, expired mandatory doc & unverified driver blocking,
 * document renewal remaining 'pending' until verified, parent-child ownership check,
 * concurrent capacity lock (1 seat left -> 1 approved, 1 rejected 409), canonical Fee integration,
 * isolated transport attendance + duplicate prevention, odometer anomaly flagging,
 * Expense & Complaint linking, and full FK teardown.
 */
import http from 'http';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { query, closePool } from '../src/database/index.js';

let passed = 0;
let total = 0;

function assert(cond, label, extra = '') {
  total++;
  if (cond) {
    console.log(`  ✓ PASS: ${label}`);
    passed++;
  } else {
    console.error(`  ✗ FAIL: ${label}${extra ? ` -> ${extra}` : ''}`);
  }
}

async function reqJson(baseUrl, path, { method = 'GET', token = '', body = undefined } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  return { status: res.status, json };
}

async function run() {
  console.log('\n====================================================================');
  console.log('  College Transport Management System (Prompt 19) — Live E2E');
  console.log('====================================================================\n');

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  const ts = Date.now().toString().slice(-6);
  const createdUserIds = [];
  const createdStuIds = [];
  const createdVehicleIds = [];
  const createdDriverIds = [];
  const createdRouteIds = [];
  const createdComplaintIds = [];
  const createdExpenseIds = [];
  let createdParentId = null;
  let createdFacultyId = null;
  let createdFeeAccountIds = [];

  try {
    const rolesRes = await query("SELECT id, LOWER(name) AS name FROM roles WHERE LOWER(name) IN ('chairman','transport_admin','driver','conductor','student','parent','accountant','faculty')");
    const roleMap = new Map(rolesRes.rows.map((r) => [r.name, r.id]));
    const pwHash = await bcrypt.hash('Test@12345', 6);

    const mkUser = async (prefix, rName) => {
      const email = `${prefix}_${ts}_${Math.floor(Math.random() * 999)}@transtest.edu`;
      const u = (await query(`INSERT INTO users (email, password_hash, role_id, is_active) VALUES ($1,$2,$3,TRUE) RETURNING id, email`, [email, pwHash, roleMap.get(rName)])).rows[0];
      createdUserIds.push(u.id);
      const token = jwt.sign({ userId: u.id, id: u.id, email: u.email, role: rName }, env.JWT_SECRET, { expiresIn: '1h' });
      return { id: u.id, email: u.email, token };
    };

    const chair = await mkUser('chr_trn', 'chairman');
    const tAdmin = await mkUser('adm_trn', 'transport_admin');
    const acc = await mkUser('acc_trn', 'accountant');
    const stu1 = await mkUser('stu1_trn', 'student');
    const stu2 = await mkUser('stu2_trn', 'student');
    const par1 = await mkUser('par1_trn', 'parent');
    const fac1 = await mkUser('fac1_trn', 'faculty');

    const curAy = (await query(`SELECT id FROM academic_years WHERE is_current = TRUE LIMIT 1`)).rows[0]?.id;
    const branchId = (await query(`SELECT id FROM branches WHERE is_deleted = FALSE LIMIT 1`)).rows[0]?.id;
    const yearId = (await query(`SELECT id FROM years ORDER BY id ASC LIMIT 1`)).rows[0]?.id;
    const fsId = (await query(`SELECT id FROM fee_structures LIMIT 1`)).rows[0]?.id;

    const mkStu = async (uid, idx) => {
      const s = (await query(
        `INSERT INTO student_profiles (user_id, admission_number, first_name, last_name, date_of_birth, gender, primary_phone, status, is_deleted)
         VALUES ($1,$2,$3,'Trans','2008-08-12','Male','9849007700','Active',FALSE) RETURNING id`,
        [uid, `TRN_STU_${idx}_${ts}`, `TransStu${idx}`]
      )).rows[0];
      createdStuIds.push(s.id);
      if (fsId && curAy) {
        const fa = (await query(
          `INSERT INTO student_fee_accounts (student_id, academic_year_id, fee_structure_id, total_fee, net_payable, total_paid, balance_due, status)
           VALUES ($1,$2,$3,10000,10000,0,10000,'unpaid') RETURNING id`,
          [s.id, curAy, fsId]
        )).rows[0];
        createdFeeAccountIds.push(fa.id);
      }
      return s.id;
    };

    const stu1Id = await mkStu(stu1.id, '1');
    const stu2Id = await mkStu(stu2.id, '2');

    createdFacultyId = (await query(
      `INSERT INTO faculty_profiles (user_id, employee_code, first_name, last_name, contact_phone, official_email, is_active)
       VALUES ($1,$2,'Trans','Faculty','9848047711',$3,TRUE) RETURNING id`,
      [fac1.id, `TRN_FAC_${ts}`, fac1.email]
    )).rows[0].id;

    createdParentId = (await query(
      `INSERT INTO parent_profiles (user_id, father_name, father_phone, father_email) VALUES ($1,'Trans Parent','9849007799',$2) RETURNING id`,
      [par1.id, par1.email]
    )).rows[0].id;
    await query(`INSERT INTO parent_student_links (parent_id, student_id, relationship_type, is_primary_contact) VALUES ($1,$2,'father',TRUE)`, [createdParentId, stu1Id]);

    // 1. Metadata & Dashboard
    const [refRes, ovRes] = await Promise.all([
      reqJson(baseUrl, '/transport/v2/reference-options', { token: chair.token }),
      reqJson(baseUrl, '/transport/v2/overview', { token: tAdmin.token }),
    ]);
    assert(refRes.status === 200 && ovRes.status === 200, 'Transport metadata & dashboard overview load live DB data');

    // 2. Vehicle registration + duplicate rejection
    const regNo = `TS09TR${ts}`;
    const vRes = await reqJson(baseUrl, '/transport/v2/vehicles', {
      method: 'POST',
      token: tAdmin.token,
      body: { registration_number: regNo, vehicle_name: `Test Shuttle ${ts}`, seating_capacity: 2, reserved_seats: 1, fuel_type: 'Diesel', status: 'available' },
    });
    assert(vRes.status === 201, 'Transport Admin registers fleet vehicle cleanly');
    const vehId = vRes.json.data.id;
    createdVehicleIds.push(vehId);

    const dupVeh = await reqJson(baseUrl, '/transport/v2/vehicles', {
      method: 'POST',
      token: tAdmin.token,
      body: { registration_number: regNo, vehicle_name: 'Dup', seating_capacity: 10 },
    });
    assert(dupVeh.status === 409, 'Duplicate vehicle registration number rejected with 409');

    // 3. Document upload stays 'pending' + blocks assignment while expired until verified
    const expDocRes = await reqJson(baseUrl, '/transport/v2/documents', {
      method: 'POST',
      token: tAdmin.token,
      body: { vehicle_id: vehId, document_type: 'Insurance', document_number: `INS-${ts}`, expiry_date: '2020-01-01', is_mandatory: true },
    });
    assert(expDocRes.status === 201 && expDocRes.json.data.verification_status === 'pending', 'Uploaded vehicle document defaults to pending verification');
    const docId = expDocRes.json.data.id;

    // Upload renewal date in future -> MUST remain pending until verified!
    const renDocRes = await reqJson(baseUrl, '/transport/v2/documents', {
      method: 'POST',
      token: tAdmin.token,
      body: { vehicle_id: vehId, document_type: 'Insurance', document_number: `INS-R-${ts}`, expiry_date: '2030-12-31', is_mandatory: true },
    });
    assert(renDocRes.status === 201 && renDocRes.json.data.verification_status === 'pending', 'Renewed document remains unverified until authorized verification');

    const verDocRes = await reqJson(baseUrl, `/transport/v2/documents/${docId}/verify`, {
      method: 'PATCH',
      token: chair.token,
      body: { verification_status: 'verified' },
    });
    assert(verDocRes.status === 200 && verDocRes.json.data.verification_status === 'verified', 'Chairman verifies renewed vehicle document cleanly');

    // Also test expired Insurance blocking route assignment using a second temporary vehicle
    const v2Res = await reqJson(baseUrl, '/transport/v2/vehicles', {
      method: 'POST',
      token: tAdmin.token,
      body: { registration_number: `TS09EX${ts}`, vehicle_name: 'Expired Doc Bus', seating_capacity: 20, status: 'available' },
    });
    const vehExpId = v2Res.json.data.id;
    createdVehicleIds.push(vehExpId);
    await reqJson(baseUrl, '/transport/v2/documents', {
      method: 'POST',
      token: tAdmin.token,
      body: { vehicle_id: vehExpId, document_type: 'Fitness Certificate', expiry_date: '2021-01-01', is_mandatory: true },
    });

    // 4. Driver verification gating
    const drvRes = await reqJson(baseUrl, '/transport/v2/drivers', {
      method: 'POST',
      token: tAdmin.token,
      body: { full_name: `Driver ${ts}`, phone: '9849011223', licence_number: `DL-TS-${ts}`, licence_expiry_date: '2030-01-01' },
    });
    assert(drvRes.status === 201, 'Driver registered cleanly');
    const drvId = drvRes.json.data.id;
    createdDriverIds.push(drvId);

    // 5. Route & Stops + Assignment eligibility checks
    const rtRes = await reqJson(baseUrl, '/transport/v2/routes', {
      method: 'POST',
      token: tAdmin.token,
      body: { route_code: `RT_${ts}`, route_name: `Campus Express ${ts}`, starting_point: 'Secunderabad', max_capacity: 20 },
    });
    assert(rtRes.status === 201, 'Route created cleanly');
    const routeId = rtRes.json.data.id;
    createdRouteIds.push(routeId);

    const stop1 = await reqJson(baseUrl, `/transport/v2/routes/${routeId}/stops`, {
      method: 'POST',
      token: tAdmin.token,
      body: { stop_order: 1, stop_code: `STP1_${ts}`, stop_name: 'Clock Tower', pickup_time: '07:20', pickup_zone: 'Zone A' },
    });
    assert(stop1.status === 201, 'Ordered pickup stop saved cleanly');
    const stop1Id = stop1.json.data.id;

    // Try assigning expired-doc vehicle OR unverified driver -> blocked (409)
    const blkExpVeh = await reqJson(baseUrl, '/transport/v2/route-assignments', {
      method: 'POST',
      token: tAdmin.token,
      body: { route_id: routeId, vehicle_id: vehExpId },
    });
    assert(blkExpVeh.status === 409, 'Vehicle with expired mandatory Fitness Certificate blocked from route assignment (409)');

    const blkUnvDrv = await reqJson(baseUrl, '/transport/v2/route-assignments', {
      method: 'POST',
      token: tAdmin.token,
      body: { route_id: routeId, vehicle_id: vehId, driver_id: drvId },
    });
    assert(blkUnvDrv.status === 409, 'Unverified driver blocked from route assignment (409)');

    await reqJson(baseUrl, `/transport/v2/drivers/${drvId}/verify`, { method: 'PATCH', token: chair.token, body: { verification_status: 'verified' } });
    const assignOk = await reqJson(baseUrl, '/transport/v2/route-assignments', {
      method: 'POST',
      token: tAdmin.token,
      body: { route_id: routeId, vehicle_id: vehId, driver_id: drvId },
    });
    assert(assignOk.status === 201, 'Verified vehicle & verified driver assigned cleanly to route');

    // Fee Config
    await reqJson(baseUrl, '/transport/v2/fee-configs', {
      method: 'POST',
      token: chair.token,
      body: { route_id: routeId, pickup_zone: 'Zone A', fee_amount: 14500, payment_frequency: 'annual' },
    });

    // 6. Parent Ownership Gate + Applications
    const parBad = await reqJson(baseUrl, '/transport/v2/applications', {
      method: 'POST',
      token: par1.token,
      body: { student_id: stu2Id, requested_route_id: routeId, requested_pickup_stop_id: stop1Id, contact_number: '9988776655' },
    });
    assert(parBad.status === 403, 'Parent blocked (403) from applying for unrelated student');

    const app1 = await reqJson(baseUrl, '/transport/v2/applications', {
      method: 'POST',
      token: par1.token,
      body: { student_id: stu1Id, requested_route_id: routeId, requested_pickup_stop_id: stop1Id, contact_number: '9988776655' },
    });
    assert(app1.status === 201, 'Parent applies cleanly for linked child');

    // Duplicate active app guard
    const dupApp1 = await reqJson(baseUrl, '/transport/v2/applications', {
      method: 'POST',
      token: stu1.token,
      body: { requested_route_id: routeId, requested_pickup_stop_id: stop1Id, contact_number: '9988776655' },
    });
    assert(dupApp1.status === 409, 'Duplicate active student transport application rejected (409)');

    const app2 = await reqJson(baseUrl, '/transport/v2/applications', {
      method: 'POST',
      token: stu2.token,
      body: { requested_route_id: routeId, requested_pickup_stop_id: stop1Id, contact_number: '9988776600' },
    });
    assert(app2.status === 201, 'Second student applies cleanly');

    // 7. Concurrent Seat Capacity Lock Test (usable capacity = 2 - 1 reserved = 1 seat!)
    const [revA, revB] = await Promise.all([
      reqJson(baseUrl, `/transport/v2/applications/${app1.json.data.id}/review`, {
        method: 'POST',
        token: tAdmin.token,
        body: { decision: 'approved' },
      }),
      reqJson(baseUrl, `/transport/v2/applications/${app2.json.data.id}/review`, {
        method: 'POST',
        token: chair.token,
        body: { decision: 'approved' },
      }),
    ]);
    const okRev = [revA, revB].filter((r) => r.status === 200);
    const fullRev = [revA, revB].filter((r) => r.status === 409);
    assert(okRev.length === 1 && fullRev.length === 1, 'Concurrent approval locks vehicle capacity (1 seat left -> 1 approved 200, 1 blocked 409)');

    // Check Fee Integration & Parent visibility
    const approvedStuId = okRev[0]?.json?.data?.assignment?.student_id;
    const feeRows = await query(
      `SELECT sfc.* FROM student_fee_charges sfc JOIN student_fee_accounts sfa ON sfa.id = sfc.student_fee_account_id JOIN fee_heads fh ON fh.id = sfc.fee_head_id
       WHERE sfa.student_id = $1 AND fh.code = 'TRANSPORT_FEE'`,
      [approvedStuId]
    );
    assert(feeRows.rows.length === 1 && Number(feeRows.rows[0].net_amount) === 14500, 'Approved transport application auto-links single TRANSPORT_FEE charge (no duplicates)');

    // 8. Daily Trip + Isolated Boarding Attendance + Odometer Anomaly + Expense + Complaint
    const tripRes = await reqJson(baseUrl, '/transport/v2/trips', {
      method: 'POST',
      token: tAdmin.token,
      body: { route_id: routeId, vehicle_id: vehId, driver_id: drvId, trip_type: 'morning_pickup', scheduled_departure: new Date().toISOString() },
    });
    assert(tripRes.status === 201, 'Daily trip scheduled with eligible vehicle & driver');
    const tripId = tripRes.json.data.id;

    const att1 = await reqJson(baseUrl, '/transport/v2/attendance', {
      method: 'POST',
      token: tAdmin.token,
      body: { trip_id: tripId, student_id: approvedStuId, boarding_stop_id: stop1Id, attendance_status: 'boarded', verification_mode: 'qr' },
    });
    const attDup = await reqJson(baseUrl, '/transport/v2/attendance', {
      method: 'POST',
      token: tAdmin.token,
      body: { trip_id: tripId, student_id: approvedStuId, boarding_stop_id: stop1Id, attendance_status: 'boarded' },
    });
    assert(att1.status === 201 && attDup.status === 409, 'Isolated transport attendance recorded once & duplicate boarding prevented (409)');

    // Fuel decreasing odometer anomaly
    await reqJson(baseUrl, '/transport/v2/fuel', {
      method: 'POST',
      token: tAdmin.token,
      body: { vehicle_id: vehId, quantity_liters: 40, rate_per_liter: 95, odometer_reading: 15000, create_expense_request: true },
    });
    const fuelAnom = await reqJson(baseUrl, '/transport/v2/fuel', {
      method: 'POST',
      token: tAdmin.token,
      body: { vehicle_id: vehId, quantity_liters: 20, rate_per_liter: 95, odometer_reading: 14200, create_expense_request: false },
    });
    assert(fuelAnom.status === 201 && fuelAnom.json.data.is_anomaly_flagged === true, 'Decreasing odometer fuel entry triggers anomaly flag cleanly');

    const expRows = await query(`SELECT expense_request_id FROM transport_expense_links WHERE vehicle_id = $1`, [vehId]);
    for (const row of expRows.rows) createdExpenseIds.push(row.expense_request_id);
    assert(expRows.rows.length >= 1, 'Fuel purchase integrated with canonical expense_requests ledger');

    // Complaint integration
    const cmpRes = await reqJson(baseUrl, '/transport/v2/complaints', {
      method: 'POST',
      token: par1.token,
      body: { student_id: stu1Id, route_id: routeId, vehicle_id: vehId, transport_category: 'Pickup timing', subject: `Late stop ${ts}`, description: 'Bus 10m late at Clock Tower' },
    });
    assert(cmpRes.status === 201, 'Transport complaint linked into canonical complaints table');
    if (cmpRes.json?.data?.complaint?.id) createdComplaintIds.push(cmpRes.json.data.complaint.id);

    console.log(`\n====================================================================`);
    console.log(`  RESULT: ${passed} / ${total} Transport Management Tests Passed`);
    console.log(`====================================================================\n`);
    if (passed !== total) process.exitCode = 1;
  } finally {
    try {
      if (createdRouteIds.length) {
        await query(`DELETE FROM transport_attendance_records WHERE trip_id IN (SELECT id FROM transport_trip_schedules WHERE route_id = ANY($1::uuid[]))`, [createdRouteIds]);
        await query(`DELETE FROM transport_trip_schedules WHERE route_id = ANY($1::uuid[])`, [createdRouteIds]);
        await query(`DELETE FROM transport_student_assignments WHERE route_id = ANY($1::uuid[])`, [createdRouteIds]);
        await query(`DELETE FROM transport_faculty_assignments WHERE route_id = ANY($1::uuid[])`, [createdRouteIds]);
        await query(`DELETE FROM transport_applications WHERE requested_route_id = ANY($1::uuid[])`, [createdRouteIds]);
        await query(`DELETE FROM transport_fee_configurations WHERE route_id = ANY($1::uuid[])`, [createdRouteIds]);
        await query(`DELETE FROM transport_route_vehicle_assignments WHERE route_id = ANY($1::uuid[])`, [createdRouteIds]);
        await query(`DELETE FROM transport_staff_assignments WHERE route_id = ANY($1::uuid[])`, [createdRouteIds]);
      }
      if (createdVehicleIds.length) {
        await query(`DELETE FROM transport_expense_links WHERE vehicle_id = ANY($1::uuid[])`, [createdVehicleIds]);
        await query(`DELETE FROM transport_fuel_records WHERE vehicle_id = ANY($1::uuid[])`, [createdVehicleIds]);
        await query(`DELETE FROM transport_maintenance_records WHERE vehicle_id = ANY($1::uuid[])`, [createdVehicleIds]);
        await query(`DELETE FROM transport_vehicle_documents WHERE vehicle_id = ANY($1::uuid[])`, [createdVehicleIds]);
        await query(`DELETE FROM transport_vehicles WHERE id = ANY($1::uuid[])`, [createdVehicleIds]);
      }
      if (createdDriverIds.length) await query(`DELETE FROM transport_drivers WHERE id = ANY($1::uuid[])`, [createdDriverIds]);
      if (createdRouteIds.length) await query(`DELETE FROM transport_routes WHERE id = ANY($1::uuid[])`, [createdRouteIds]);
      if (createdExpenseIds.length) await query(`DELETE FROM expense_requests WHERE id = ANY($1::uuid[])`, [createdExpenseIds]);
      if (createdComplaintIds.length) await query(`DELETE FROM complaints WHERE id = ANY($1::uuid[])`, [createdComplaintIds]);
      if (createdFeeAccountIds.length) {
        await query(`DELETE FROM student_fee_charges WHERE student_fee_account_id = ANY($1::uuid[])`, [createdFeeAccountIds]);
        await query(`DELETE FROM student_fee_accounts WHERE id = ANY($1::uuid[])`, [createdFeeAccountIds]);
      }
      if (createdFacultyId) await query(`DELETE FROM faculty_profiles WHERE id = $1`, [createdFacultyId]);
      if (createdStuIds.length) {
        await query(`DELETE FROM parent_student_links WHERE student_id = ANY($1::uuid[])`, [createdStuIds]);
        await query(`DELETE FROM student_profiles WHERE id = ANY($1::uuid[])`, [createdStuIds]);
      }
      if (createdParentId) await query(`DELETE FROM parent_profiles WHERE id = $1`, [createdParentId]);
      if (createdUserIds.length) {
        await query(`DELETE FROM notifications WHERE user_id = ANY($1::uuid[])`, [createdUserIds]);
        await query(`DELETE FROM transport_activity_logs WHERE actor_id = ANY($1::uuid[])`, [createdUserIds]);
        await query(`DELETE FROM users WHERE id = ANY($1::uuid[])`, [createdUserIds]);
      }
    } catch (cleanErr) {
      console.error('Teardown warning:', cleanErr.message);
    }
    server.close();
    await closePool();
  }
}

run();
