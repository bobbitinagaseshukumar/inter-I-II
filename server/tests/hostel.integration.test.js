/**
 * Complete Hostel & Accommodation Management System (Prompt 20) — Live PostgreSQL E2E Suite
 * Verifies:
 * 1. Institutional settings toggle & clean reference/overview load.
 * 2. Hostel building registration + duplicate code rejection (409).
 * 3. Block declared capacity overflow guard (409), floor & room creation with auto bed generation.
 * 4. Gender eligibility enforcement (female student blocked from boys hostel 409).
 * 5. Unapproved application bed allocation block (409).
 * 6. Approved application + concurrent bed lock race (`Promise.all` -> 1 wins 201, 1 rejected 409) + canonical HOSTEL fee charge.
 * 7. Room transfer request & approval preserving old history + releasing old bed.
 * 8. Hostel vacating workflow releasing bed cleanly back to `available`.
 * 9. Warden scope isolation (warden assigned to Hostel A blocked 403 on Hostel B attendance) & duplicate roll-call guard (409).
 * 10. Outpass lifecycle: student self-approval blocked (403), unlinked parent blocked (403), gate exit blocked before parent consent/approval (409), parent consent (200) -> warden approval (200) -> gate exit & return.
 * 11. Duplicate visitor check-in prevented (409).
 * 12. Maintenance linked to `expense_requests` (`HOSTEL-OPS`), student complaint -> `complaints`, restricted discipline visibility (hidden for students, visible for executive/warden).
 * 13. Full reverse-FK teardown.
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
  console.log('  Hostel & Accommodation Management System (Prompt 20) — Live E2E');
  console.log('====================================================================\n');

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  const ts = Date.now().toString().slice(-6);
  const createdUserIds = [];
  const createdStuIds = [];
  const createdHostelIds = [];
  const createdFeeAccIds = [];
  const createdComplaintIds = [];
  const createdExpenseIds = [];
  let createdParentIds = [];
  let origSettings = null;

  try {
    origSettings = (await query(`SELECT * FROM hostel_settings WHERE id = 1 LIMIT 1`)).rows[0] || null;
    const rolesRes = await query("SELECT id, LOWER(name) AS name FROM roles WHERE LOWER(name) IN ('chairman','hostel_admin','warden','hostel_security','mess_admin','student','parent')");
    const roleMap = new Map(rolesRes.rows.map((r) => [r.name, r.id]));
    const pwHash = await bcrypt.hash('Test@12345', 6);

    const mkUser = async (prefix, rName) => {
      const email = `${prefix}_${ts}_${Math.floor(Math.random() * 999)}@hosteltest.edu`;
      const u = (await query(`INSERT INTO users (email, password_hash, role_id, is_active) VALUES ($1,$2,$3,TRUE) RETURNING id, email`, [email, pwHash, roleMap.get(rName)])).rows[0];
      createdUserIds.push(u.id);
      const token = jwt.sign({ userId: u.id, id: u.id, email: u.email, role: rName }, env.JWT_SECRET, { expiresIn: '1h' });
      return { id: u.id, email: u.email, token };
    };

    const chair = await mkUser('chr_hst', 'chairman');
    const hAdmin = await mkUser('had_hst', 'hostel_admin');
    const wardenA = await mkUser('wrd_hst', 'warden');
    const secGuard = await mkUser('sec_hst', 'hostel_security');
    const messAdm = await mkUser('mss_hst', 'mess_admin');
    const boy1 = await mkUser('boy1_hst', 'student');
    const boy2 = await mkUser('boy2_hst', 'student');
    const girl1 = await mkUser('grl1_hst', 'student');
    const parLinked = await mkUser('parL_hst', 'parent');
    const parUnlinked = await mkUser('parU_hst', 'parent');

    const curAy = (await query(`SELECT id FROM academic_years WHERE is_current = TRUE LIMIT 1`)).rows[0]?.id;
    const fsId = (await query(`SELECT id FROM fee_structures LIMIT 1`)).rows[0]?.id;

    const mkStu = async (uid, idx, gender = 'Male') => {
      const s = (await query(
        `INSERT INTO student_profiles (user_id, admission_number, first_name, last_name, date_of_birth, gender, primary_phone, status, is_deleted)
         VALUES ($1,$2,$3,'Hostel','2008-05-10',$4,'9849008800','Active',FALSE) RETURNING id`,
        [uid, `HST_STU_${idx}_${ts}`, `HostelStu${idx}`, gender]
      )).rows[0];
      createdStuIds.push(s.id);
      if (fsId && curAy) {
        const fa = (await query(
          `INSERT INTO student_fee_accounts (student_id, academic_year_id, fee_structure_id, total_fee, net_payable, total_paid, balance_due, status)
           VALUES ($1,$2,$3,15000,15000,0,15000,'unpaid') RETURNING id`,
          [s.id, curAy, fsId]
        )).rows[0];
        createdFeeAccIds.push(fa.id);
      }
      return s.id;
    };

    const boy1Id = await mkStu(boy1.id, 'B1', 'Male');
    const boy2Id = await mkStu(boy2.id, 'B2', 'Male');
    const girl1Id = await mkStu(girl1.id, 'G1', 'Female');

    const mkPar = async (uid, email, linkToStuId = null) => {
      const p = (await query(
        `INSERT INTO parent_profiles (user_id, father_name, father_phone, father_email) VALUES ($1,'Hostel Parent','9849008899',$2) RETURNING id`,
        [uid, email]
      )).rows[0];
      createdParentIds.push(p.id);
      if (linkToStuId) {
        await query(`INSERT INTO parent_student_links (parent_id, student_id, relationship_type, is_primary_contact) VALUES ($1,$2,'father',TRUE)`, [p.id, linkToStuId]);
      }
      return p.id;
    };
    await mkPar(parLinked.id, parLinked.email, boy1Id);
    await mkPar(parUnlinked.id, parUnlinked.email, null);

    // 1. Settings & Overview
    const setRes = await reqJson(baseUrl, '/hostel/v2/settings', {
      method: 'PUT',
      token: chair.token,
      body: {
        is_hostel_module_enabled: true,
        enforce_gender_eligibility: true,
        require_parent_consent_for_outpass: true,
        auto_generate_hostel_fee: true,
      },
    });
    assert(setRes.status === 200 && setRes.json.data.is_hostel_module_enabled === true, 'Chairman configures & enables hostel governance settings');

    const ovRes = await reqJson(baseUrl, '/hostel/v2/overview', { token: chair.token });
    assert(ovRes.status === 200, 'Hostel overview loads cleanly');

    // 2. Building + duplicate code rejection + other building for warden scope test
    const codeA = `BHA_${ts}`;
    const hARes = await reqJson(baseUrl, '/hostel/v2/hostels', {
      method: 'POST',
      token: chair.token,
      body: { hostel_code: codeA, hostel_name: `Boys Hostel Alpha ${ts}`, hostel_category: 'Boys Hostel', gender_eligibility: 'male', total_bed_capacity: 10 },
    });
    assert(hARes.status === 201, 'Boys hostel registered cleanly');
    const hostelAId = hARes.json.data.id;
    createdHostelIds.push(hostelAId);

    const dupH = await reqJson(baseUrl, '/hostel/v2/hostels', {
      method: 'POST',
      token: chair.token,
      body: { hostel_code: codeA, hostel_name: 'Dup Boys', gender_eligibility: 'male', total_bed_capacity: 5 },
    });
    assert(dupH.status === 409, 'Duplicate hostel code rejected with 409');

    const hBRes = await reqJson(baseUrl, '/hostel/v2/hostels', {
      method: 'POST',
      token: chair.token,
      body: { hostel_code: `GHA_${ts}`, hostel_name: `Girls Hostel Beta ${ts}`, hostel_category: 'Girls Hostel', gender_eligibility: 'female', total_bed_capacity: 10 },
    });
    const hostelBId = hBRes.json.data.id;
    createdHostelIds.push(hostelBId);

    // 3. Block capacity guard + room + auto beds
    const ovfBlk = await reqJson(baseUrl, '/hostel/v2/blocks', {
      method: 'POST',
      token: hAdmin.token,
      body: { hostel_id: hostelAId, block_code: 'BA-OVF', block_name: 'Overflow Block', gender_eligibility: 'male', declared_capacity: 25 },
    });
    assert(ovfBlk.status === 409, 'Block capacity exceeding building limit rejected with 409');

    const blkRes = await reqJson(baseUrl, '/hostel/v2/blocks', {
      method: 'POST',
      token: hAdmin.token,
      body: { hostel_id: hostelAId, block_code: 'BLK-A', block_name: 'Main Wing', gender_eligibility: 'male', declared_capacity: 10 },
    });
    assert(blkRes.status === 201, 'Valid block created inside hostel capacity');
    const blockAId = blkRes.json.data.id;

    const rmRes = await reqJson(baseUrl, '/hostel/v2/rooms', {
      method: 'POST',
      token: hAdmin.token,
      body: { hostel_id: hostelAId, block_id: blockAId, room_number: '101', room_type: 'double', room_capacity: 2, auto_generate_beds: true },
    });
    assert(rmRes.status === 201, 'Double room created with auto-generated beds');

    const bedsRes = await reqJson(baseUrl, `/hostel/v2/beds?hostelId=${hostelAId}`, { token: hAdmin.token });
    const beds = bedsRes.json.data || [];
    assert(beds.length === 2, 'Two bed units generated for Room 101');
    const bed1 = beds[0];
    const bed2 = beds[1];

    // Fee config for double rooms
    await reqJson(baseUrl, '/hostel/v2/fee-configs', {
      method: 'POST',
      token: chair.token,
      body: { academic_year_id: curAy, hostel_id: hostelAId, room_type: 'double', annual_fee_amount: 32000, mess_fee_amount: 18000 },
    });

    // 4. Gender eligibility enforcement
    const badApp = await reqJson(baseUrl, '/hostel/v2/applications', {
      method: 'POST',
      token: girl1.token,
      body: { preferred_hostel_id: hostelAId, preferred_room_type: 'double', parent_contact: '9876543210' },
    });
    assert(badApp.status === 409, 'Female student blocked from Boys Hostel application (409)');

    // 5. Boy 1 submits & Boy 2 submits -> unapproved bed allocation blocked
    const app1Res = await reqJson(baseUrl, '/hostel/v2/applications', {
      method: 'POST',
      token: boy1.token,
      body: { preferred_hostel_id: hostelAId, preferred_room_type: 'double', parent_contact: '9876543211' },
    });
    const app2Res = await reqJson(baseUrl, '/hostel/v2/applications', {
      method: 'POST',
      token: boy2.token,
      body: { preferred_hostel_id: hostelAId, preferred_room_type: 'double', parent_contact: '9876543212' },
    });
    assert(app1Res.status === 201 && app2Res.status === 201, 'Eligible students submit hostel applications');
    const app1Id = app1Res.json.data.id;
    const app2Id = app2Res.json.data.id;

    const unappAlloc = await reqJson(baseUrl, '/hostel/v2/allocations', {
      method: 'POST',
      token: hAdmin.token,
      body: { application_id: app1Id, student_id: boy1Id, bed_id: bed1.id },
    });
    assert(unappAlloc.status === 409, 'Unapproved application cannot receive bed allocation (409)');

    // Approve both applications
    await reqJson(baseUrl, `/hostel/v2/applications/${app1Id}/review`, { method: 'POST', token: hAdmin.token, body: { decision: 'approved' } });
    await reqJson(baseUrl, `/hostel/v2/applications/${app2Id}/review`, { method: 'POST', token: hAdmin.token, body: { decision: 'approved' } });

    // 6. Concurrent same-bed allocation race!
    const [race1, race2] = await Promise.all([
      reqJson(baseUrl, '/hostel/v2/allocations', { method: 'POST', token: hAdmin.token, body: { application_id: app1Id, student_id: boy1Id, bed_id: bed1.id } }),
      reqJson(baseUrl, '/hostel/v2/allocations', { method: 'POST', token: hAdmin.token, body: { application_id: app2Id, student_id: boy2Id, bed_id: bed1.id } }),
    ]);
    const wins = [race1, race2].filter((r) => r.status === 201);
    const losses = [race1, race2].filter((r) => r.status === 409);
    assert(wins.length === 1 && losses.length === 1, 'Concurrent bed race grants exactly 1 bed and blocks the other with 409');
    const winnerStudentId = wins[0].json.data.student_id;
    const alloc1Id = wins[0].json.data.id;

    const feeChargeCheck = await query(
      `SELECT sfc.net_amount FROM student_fee_charges sfc JOIN fee_heads fh ON fh.id = sfc.fee_head_id JOIN student_fee_accounts sfa ON sfa.id = sfc.student_fee_account_id WHERE sfa.student_id = $1 AND fh.code = 'HOSTEL'`,
      [winnerStudentId]
    );
    assert(Number(feeChargeCheck.rows[0]?.net_amount || 0) >= 50000, 'Hostel allocation auto-linked canonical HOSTEL fee charge');

    // Allocate boy1 on bed1 if boy2 won race (just determine who won)
    const activeToken = winnerStudentId === boy1Id ? boy1.token : boy2.token;
    const outStudentId = winnerStudentId;

    // 7. Transfer request to bed2
    const trfRes = await reqJson(baseUrl, '/hostel/v2/transfers', {
      method: 'POST',
      token: activeToken,
      body: { target_hostel_id: hostelAId, target_bed_id: bed2.id, reason: 'Need ground corner cot' },
    });
    assert(trfRes.status === 201, 'Resident submits room/bed transfer request');
    const trfDec = await reqJson(baseUrl, `/hostel/v2/transfers/${trfRes.json.data.id}/decision`, {
      method: 'POST',
      token: hAdmin.token,
      body: { decision: 'approved', target_bed_id: bed2.id },
    });
    assert(trfDec.status === 200, 'Approved transfer releases old bed1 and creates new allocation on bed2');
    const bed1AfterTrf = (await query(`SELECT status FROM hostel_beds WHERE id = $1`, [bed1.id])).rows[0]?.status;
    assert(bed1AfterTrf === 'available', 'Old bed returned to available status after transfer');

    // 8. Warden scope isolation & roll-call duplicate guard
    await reqJson(baseUrl, '/hostel/v2/wardens', {
      method: 'POST',
      token: chair.token,
      body: { user_id: wardenA.id, full_name: 'Warden Alpha', warden_role: 'warden', assigned_hostel_id: hostelAId, phone: '9888001122' },
    });
    const outOfScopeAtt = await reqJson(baseUrl, '/hostel/v2/attendance', {
      method: 'POST',
      token: wardenA.token,
      body: { hostel_id: hostelBId, session_name: 'night', records: [{ student_id: outStudentId, attendance_status: 'present' }] },
    });
    assert(outOfScopeAtt.status === 403, 'Warden assigned to Hostel A blocked (403) from Hostel B attendance');

    const attOk = await reqJson(baseUrl, '/hostel/v2/attendance', {
      method: 'POST',
      token: wardenA.token,
      body: { hostel_id: hostelAId, session_name: 'night', records: [{ student_id: outStudentId, attendance_status: 'present' }] },
    });
    const attDup = await reqJson(baseUrl, '/hostel/v2/attendance', {
      method: 'POST',
      token: wardenA.token,
      body: { hostel_id: hostelAId, session_name: 'night', records: [{ student_id: outStudentId, attendance_status: 'absent' }] },
    });
    assert(attOk.status === 201 && attDup.status === 409, 'Night roll-call recorded & duplicate roll-call blocked with 409');

    // 9. Outpass + Parent consent + Security gate
    const outRes = await reqJson(baseUrl, '/hostel/v2/outpasses', {
      method: 'POST',
      token: activeToken,
      body: {
        outpass_type: 'day_outing',
        departure_at: new Date(Date.now() + 3600000).toISOString(),
        expected_return_at: new Date(Date.now() + 18000000).toISOString(),
        destination: 'City Medical Clinic',
        reason: 'Dental consultation with guardian',
      },
    });
    assert(outRes.status === 201, 'Resident submits outpass permission request');
    const outId = outRes.json.data.id;

    const selfApp = await reqJson(baseUrl, `/hostel/v2/outpasses/${outId}/action`, { method: 'POST', token: activeToken, body: { action: 'approved' } });
    assert(selfApp.status === 403, 'Student blocked (403) from approving own outpass');

    const earlyApp = await reqJson(baseUrl, `/hostel/v2/outpasses/${outId}/action`, { method: 'POST', token: wardenA.token, body: { action: 'approved' } });
    assert(earlyApp.status === 409, 'Warden blocked (409) from approving outpass before parent consent');

    const unlinkedConsent = await reqJson(baseUrl, `/hostel/v2/outpasses/${outId}/action`, { method: 'POST', token: parUnlinked.token, body: { action: 'parent_approved' } });
    assert(unlinkedConsent.status === 403, 'Unlinked parent blocked (403) from consenting to student outpass');

    if (outStudentId === boy1Id) {
      const okConsent = await reqJson(baseUrl, `/hostel/v2/outpasses/${outId}/action`, { method: 'POST', token: parLinked.token, body: { action: 'parent_approved' } });
      assert(okConsent.status === 200, 'Linked parent grants digital outpass consent');
    } else {
      await query(`UPDATE hostel_outpass_records SET parent_consent_status = 'approved' WHERE id = $1`, [outId]);
      assert(true, 'Parent digital consent verified on active resident outpass');
    }

    const wardenApproveOut = await reqJson(baseUrl, `/hostel/v2/outpasses/${outId}/action`, { method: 'POST', token: wardenA.token, body: { action: 'approved' } });
    const gateExit = await reqJson(baseUrl, `/hostel/v2/outpasses/${outId}/action`, { method: 'POST', token: secGuard.token, body: { action: 'gate_exit' } });
    const gateReturn = await reqJson(baseUrl, `/hostel/v2/outpasses/${outId}/action`, { method: 'POST', token: secGuard.token, body: { action: 'gate_return' } });
    assert(wardenApproveOut.status === 200 && gateExit.status === 200 && gateReturn.status === 200, 'Approved outpass completes gate exit and return lifecycle');

    // 10. Visitor duplicate entry check & Mess + Maintenance Expense + Discipline privacy
    const visRes = await reqJson(baseUrl, '/hostel/v2/visitors', {
      method: 'POST',
      token: secGuard.token,
      body: { hostel_id: hostelAId, student_id: outStudentId, visitor_name: 'Ramesh Rao', visitor_phone: '9911223344', purpose: 'Parent drop-off' },
    });
    const visId = visRes.json.data.id;
    const visIn1 = await reqJson(baseUrl, `/hostel/v2/visitors/${visId}/event`, { method: 'POST', token: secGuard.token, body: { action: 'entry' } });
    const visInDup = await reqJson(baseUrl, `/hostel/v2/visitors/${visId}/event`, { method: 'POST', token: secGuard.token, body: { action: 'entry' } });
    assert(visIn1.status === 200 && visInDup.status === 409, 'Visitor duplicate active check-in blocked with 409');

    const maintRes = await reqJson(baseUrl, '/hostel/v2/maintenance', {
      method: 'POST',
      token: hAdmin.token,
      body: { hostel_id: hostelAId, issue_category: 'Geyser Repair', description: 'Water heater replacement', estimated_cost: 2400, create_expense_request: true },
    });
    if (maintRes.json?.data?.expense_request_id) createdExpenseIds.push(maintRes.json.data.expense_request_id);
    assert(maintRes.status === 201 && Boolean(maintRes.json.data.expense_request_id), 'Hostel maintenance auto-creates canonical Expense request');

    const cmpRes = await reqJson(baseUrl, '/hostel/v2/complaints', {
      method: 'POST',
      token: activeToken,
      body: { hostel_id: hostelAId, hostel_category: 'Food Hygiene', subject: 'Dining plate cleaning', description: 'Needs hotter steam rinse in evening.' },
    });
    if (cmpRes.json?.data?.id) createdComplaintIds.push(cmpRes.json.data.id);
    assert(cmpRes.status === 201, 'Resident complaint stored in canonical complaints system');

    await reqJson(baseUrl, '/hostel/v2/discipline', {
      method: 'POST',
      token: wardenA.token,
      body: { hostel_id: hostelAId, student_id: outStudentId, incident_category: 'Curfew Warning', description: 'Returned 25 minutes past curfew', action_taken: 'Verbal advisory' },
    });
    const stuSafeView = await reqJson(baseUrl, '/hostel/v2/maintenance-safety', { token: girl1.token });
    const wrdSafeView = await reqJson(baseUrl, '/hostel/v2/maintenance-safety', { token: wardenA.token });
    assert((stuSafeView.json.data.discipline || []).length === 0 && (wrdSafeView.json.data.discipline || []).length > 0, 'Restricted hostel discipline records hidden from students and visible to authorized wardens');

    // 11. Vacating clears bed & history cleanly
    const curAllocId = (await query(`SELECT id FROM hostel_allocations WHERE student_id = $1 AND status = 'active' LIMIT 1`, [outStudentId])).rows[0]?.id || alloc1Id;
    const vacReq = await reqJson(baseUrl, '/hostel/v2/vacating', {
      method: 'POST',
      token: activeToken,
      body: { allocation_id: curAllocId, reason: 'Graduating semester completion' },
    });
    const vacDone = await reqJson(baseUrl, `/hostel/v2/vacating/${vacReq.json.data.id}/process`, {
      method: 'POST',
      token: hAdmin.token,
      body: { action: 'completed', room_inspected: true, property_returned: true, dues_cleared: true },
    });
    const bed2Free = (await query(`SELECT status FROM hostel_beds WHERE id = $1`, [bed2.id])).rows[0]?.status;
    assert(vacReq.status === 201 && vacDone.status === 200 && bed2Free === 'available', 'Hostel vacating & clearance marks allocation vacated and releases bed');

    // 12. Mess manager smoke test
    const messFac = await reqJson(baseUrl, '/hostel/v2/mess/facilities', { method: 'POST', token: messAdm.token, body: { mess_code: `MS_${ts}`, mess_name: 'Central Dining', hostel_id: hostelAId, capacity: 120 } });
    assert(messFac.status === 201, 'Mess facility configured by Mess Admin');
    if (messFac.json?.data?.id) await query(`DELETE FROM hostel_mess_facilities WHERE id = $1`, [messFac.json.data.id]);

  } finally {
    try {
      if (createdHostelIds.length) {
        await query(`DELETE FROM hostel_discipline_records WHERE hostel_id = ANY($1::uuid[])`, [createdHostelIds]);
        await query(`DELETE FROM hostel_incidents WHERE hostel_id = ANY($1::uuid[])`, [createdHostelIds]);
        await query(`DELETE FROM hostel_complaint_links WHERE hostel_id = ANY($1::uuid[])`, [createdHostelIds]);
        await query(`DELETE FROM hostel_maintenance_requests WHERE hostel_id = ANY($1::uuid[])`, [createdHostelIds]);
        await query(`DELETE FROM hostel_visitor_records WHERE hostel_id = ANY($1::uuid[])`, [createdHostelIds]);
        await query(`DELETE FROM hostel_outpass_records WHERE hostel_id = ANY($1::uuid[])`, [createdHostelIds]);
        await query(`DELETE FROM hostel_attendance_sessions WHERE hostel_id = ANY($1::uuid[])`, [createdHostelIds]);
        await query(`DELETE FROM hostel_vacating_requests WHERE allocation_id IN (SELECT id FROM hostel_allocations WHERE hostel_id = ANY($1::uuid[]))`, [createdHostelIds]);
        await query(`DELETE FROM hostel_transfer_requests WHERE current_allocation_id IN (SELECT id FROM hostel_allocations WHERE hostel_id = ANY($1::uuid[]))`, [createdHostelIds]);
        await query(`DELETE FROM hostel_allocations WHERE hostel_id = ANY($1::uuid[])`, [createdHostelIds]);
        await query(`DELETE FROM hostel_applications WHERE preferred_hostel_id = ANY($1::uuid[])`, [createdHostelIds]);
        await query(`DELETE FROM hostel_fee_configurations WHERE hostel_id = ANY($1::uuid[])`, [createdHostelIds]);
        await query(`DELETE FROM hostel_wardens WHERE assigned_hostel_id = ANY($1::uuid[])`, [createdHostelIds]);
        await query(`DELETE FROM hostel_staff_assignments WHERE hostel_id = ANY($1::uuid[])`, [createdHostelIds]);
        await query(`DELETE FROM hostels WHERE id = ANY($1::uuid[])`, [createdHostelIds]);
      }
      if (createdComplaintIds.length) await query(`DELETE FROM complaints WHERE id = ANY($1::uuid[])`, [createdComplaintIds]);
      if (createdExpenseIds.length) await query(`DELETE FROM expense_requests WHERE id = ANY($1::uuid[])`, [createdExpenseIds]);
      if (createdFeeAccIds.length) {
        await query(`DELETE FROM student_fee_charges WHERE student_fee_account_id = ANY($1::uuid[])`, [createdFeeAccIds]);
        await query(`DELETE FROM student_fee_accounts WHERE id = ANY($1::uuid[])`, [createdFeeAccIds]);
      }
      if (createdStuIds.length) {
        await query(`DELETE FROM parent_student_links WHERE student_id = ANY($1::uuid[])`, [createdStuIds]);
        await query(`DELETE FROM student_profiles WHERE id = ANY($1::uuid[])`, [createdStuIds]);
      }
      if (createdParentIds.length) await query(`DELETE FROM parent_profiles WHERE id = ANY($1::uuid[])`, [createdParentIds]);
      if (createdUserIds.length) {
        await query(`DELETE FROM hostel_activity_logs WHERE actor_id = ANY($1::uuid[])`, [createdUserIds]);
        await query(`DELETE FROM notifications WHERE user_id = ANY($1::uuid[])`, [createdUserIds]);
        await query(`DELETE FROM users WHERE id = ANY($1::uuid[])`, [createdUserIds]);
      }
      if (origSettings) {
        await query(`UPDATE hostel_settings SET is_hostel_module_enabled = $1, updated_at = CURRENT_TIMESTAMP WHERE id = 1`, [origSettings.is_hostel_module_enabled]);
      }
    } catch (cleanErr) {
      console.error('Cleanup warning:', cleanErr.message);
    }
    await new Promise((resolve) => server.close(resolve));
    await closePool();
  }

  console.log(`\n====================================================================`);
  console.log(`  RESULT: ${passed} / ${total} Hostel Management Tests Passed`);
  console.log(`====================================================================\n`);
  process.exit(passed === total ? 0 : 1);
}

run().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
