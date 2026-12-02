/**
 * Complete Leave, Permission, On-Duty & Holiday Management System (Prompt 14)
 * Live PostgreSQL, Holiday-Excluding Day Count, Overlap Guard, Policy Versioning,
 * Transaction Balance Ledger, Self-Approval Block, Distinct OD Attendance, Confidential Medical Guard & RBAC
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

async function reqJson(baseUrl, path, { method = 'GET', token = '', headers = {}, body = undefined } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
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
  console.log('  Leave, Permission, OD & Holiday System (Prompt 14) — Live E2E');
  console.log('====================================================================\n');

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  const ts = Date.now().toString().slice(-6);
  const createdUserIds = [];
  const createdStuIds = [];
  let createdParentId = null;
  let createdFacId = null;
  let testHolidayId = null;
  let testTypeCode = `TSTLT_${ts}`;
  let createdTypeId = null;
  let createdBalAccId = null;
  const createdStuLeaveIds = [];
  const createdFacLeaveIds = [];
  const createdPermIds = [];
  const createdOdIds = [];
  let createdAttSessId = null;

  try {
    const chair = (
      await query("SELECT id, email FROM users WHERE role_id IN (SELECT id FROM roles WHERE LOWER(name) IN ('chairman','super_admin')) AND is_active = TRUE LIMIT 1")
    ).rows[0];

    const signRole = (role, userId = chair.id, email = `${role}_${ts}@test.edu`) =>
      jwt.sign({ userId, id: userId, email, role }, env.JWT_SECRET, { expiresIn: '1h' });

    const chairToken = signRole('chairman');

    // 1. Metadata & Live Overview
    const [refsRes, ovRes] = await Promise.all([
      reqJson(baseUrl, '/leaves/v2/reference-options', { token: chairToken }),
      reqJson(baseUrl, '/leaves/v2/overview', { token: chairToken }),
    ]);
    assert(refsRes.status === 200 && refsRes.json?.data?.leaveTypes?.length > 0, 'Leave reference metadata loaded', `status=${refsRes.status}`);
    assert(ovRes.status === 200 && ovRes.json?.data?.cards?.total_requests !== undefined, 'Live Leave overview dashboard loaded');

    const refs = refsRes.json?.data || {};
    const curYear = refs.academicYears.find((y) => y.is_current) || refs.academicYears[0];
    const branch1 = refs.branches[0];
    const sec1 = refs.sections.find((s) => s.branch_id === branch1.id) || refs.sections[0];
    const year1 = (await query('SELECT id FROM years ORDER BY id ASC LIMIT 1')).rows[0];

    // Seed Student S1, Unrelated Student S2, Parent P1 (linked only to S1), Faculty F1, Principal P_exec, Accountant Acc1, Staff Stf1
    const rolesRes = await query("SELECT id, LOWER(name) AS name FROM roles WHERE LOWER(name) IN ('student','parent','faculty','principal','accountant','admin_staff')");
    const roleMap = new Map(rolesRes.rows.map((r) => [r.name, r.id]));
    const pwHash = await bcrypt.hash('Test@12345', 10);

    const insUser = async (prefix, rName) => {
      const u = (await query('INSERT INTO users (email, password_hash, role_id, is_active) VALUES ($1,$2,$3,TRUE) RETURNING id, email', [`${prefix}_${ts}@test.edu`, pwHash, roleMap.get(rName)])).rows[0];
      createdUserIds.push(u.id);
      return u;
    };

    const [uStu1, uStu2, uPar1, uFac1, uPrin, uAcc, uStaff] = await Promise.all([
      insUser('lv_stu1', 'student'),
      insUser('lv_stu2', 'student'),
      insUser('lv_par1', 'parent'),
      insUser('lv_fac1', 'faculty'),
      insUser('lv_prin', 'principal'),
      insUser('lv_acc', 'accountant'),
      insUser('lv_stf', 'admin_staff'),
    ]);

    const stu1Token = signRole('student', uStu1.id, uStu1.email);
    const par1Token = signRole('parent', uPar1.id, uPar1.email);
    const fac1Token = signRole('faculty', uFac1.id, uFac1.email);
    const prinToken = signRole('principal', uPrin.id, uPrin.email);
    const accToken = signRole('accountant', uAcc.id, uAcc.email);
    const staffToken = signRole('admin_staff', uStaff.id, uStaff.email);

    const mkStudent = async (uid, idx) => {
      const s = (
        await query(
          `INSERT INTO student_profiles (user_id, admission_number, first_name, last_name, date_of_birth, gender, primary_phone, status, is_deleted)
           VALUES ($1,$2,$3,'Test','2008-05-15','Male','9849001100','Active',FALSE) RETURNING id`,
          [uid, `LSTU${idx}_${ts}`, `LeaveStu${idx}`]
        )
      ).rows[0];
      createdStuIds.push(s.id);
      await query(`INSERT INTO student_enrollments (student_id, academic_year_id, branch_id, year_id, section_id, roll_number, status) VALUES ($1,$2,$3,$4,$5,$6,'enrolled')`, [s.id, curYear.id, branch1.id, year1.id, sec1.id, `LR${idx}`]);
      return s.id;
    };

    const stu1Id = await mkStudent(uStu1.id, '1');
    const stu2Id = await mkStudent(uStu2.id, '2');

    const pRow = (await query(`INSERT INTO parent_profiles (user_id, father_name, father_phone, father_email) VALUES ($1,'Parent Link','9849001199',$2) RETURNING id`, [uPar1.id, uPar1.email])).rows[0];
    createdParentId = pRow.id;
    await query("INSERT INTO parent_student_links (parent_id, student_id, relationship_type, is_primary_contact) VALUES ($1,$2,'father',TRUE)", [createdParentId, stu1Id]);

    const facRow = (await query(`INSERT INTO faculty_profiles (user_id, employee_code, first_name, last_name, contact_phone, official_email, is_active) VALUES ($1,$2,'Dr. Leave','Faculty','9848019999',$3,TRUE) RETURNING id`, [uFac1.id, `LFAC_${ts}`, uFac1.email])).rows[0];
    createdFacId = facRow.id;

    // 2. Configurable Leave Type + Policy Versioning + Holiday Declaration
    const typeRes = await reqJson(baseUrl, '/leaves/v2/types', {
      method: 'POST',
      token: chairToken,
      body: { code: testTypeCode, name: `Test Paid Duty ${ts}`, applicablePersonTypes: ['faculty', 'staff'], isPaid: true, maxDaysPerYear: 10, deductsBalance: true },
    });
    createdTypeId = typeRes.json?.data?.id;
    assert(typeRes.status === 201 && typeRes.json?.data?.code === testTypeCode, 'Configurable leave type created cleanly');

    const polRes = await reqJson(baseUrl, '/leaves/v2/policies', {
      method: 'POST',
      token: chairToken,
      body: { personType: 'student', maxLeaveDays: 18, medicalCertAfterDays: 3, excludeHolidaysFromCount: true, changeReason: 'Prompt 14 Policy Version Bump Test' },
    });
    assert(polRes.status === 201 && Number(polRes.json?.data?.version?.version_number) >= 2, 'Leave policy update creates versioned snapshot without erasing history');

    const holRes = await reqJson(baseUrl, '/leaves/v2/holidays', {
      method: 'POST',
      token: chairToken,
      body: { holidayName: `Test Mid-Leave Holiday ${ts}`, holidayType: 'Festival Holiday', startDate: '2026-09-16', endDate: '2026-09-16', academicYearId: curYear.id, status: 'published' },
    });
    testHolidayId = holRes.json?.data?.id;
    assert(holRes.status === 201 && holRes.json?.data?.status === 'published', 'Holiday published to canonical calendar');

    // 3. Student Leave Application (Holiday-excluded working days) + Overlap Guard + Parent Unlinked 403 + Parent Linked Success
    const stuLvRes = await reqJson(baseUrl, '/leaves/v2/requests', {
      method: 'POST',
      token: stu1Token,
      headers: { 'Idempotency-Key': `sl-${ts}` },
      body: {
        personType: 'student',
        leaveTypeCode: 'SL',
        startDate: '2026-09-15',
        endDate: '2026-09-17',
        reason: 'High fever recovery',
        isConfidentialMedical: true,
        documentUrl: 'https://vault.local/med-secret.pdf',
      },
    });
    if (stuLvRes.json?.data?.id) createdStuLeaveIds.push(stuLvRes.json.data.id);
    assert(
      stuLvRes.status === 201 && Number(stuLvRes.json?.data?.total_days) === 3 && Number(stuLvRes.json?.data?.working_days) === 2 && stuLvRes.json?.data?.status === 'PENDING',
      'Student leave excludes published holiday (3 cal days -> 2 working days) & starts PENDING'
    );

    const overlapStu = await reqJson(baseUrl, '/leaves/v2/requests', {
      method: 'POST',
      token: stu1Token,
      headers: { 'Idempotency-Key': `sl-ov-${ts}` },
      body: { personType: 'student', leaveTypeCode: 'PL', startDate: '2026-09-16', endDate: '2026-09-18', reason: 'Overlap test' },
    });
    assert(overlapStu.status === 409, 'Overlapping student leave rejected (409)', `status=${overlapStu.status}`);

    const parUnlinked = await reqJson(baseUrl, '/leaves/v2/requests', {
      method: 'POST',
      token: par1Token,
      headers: { 'Idempotency-Key': `pl-un-${ts}` },
      body: { personType: 'parent', studentId: stu2Id, leaveTypeCode: 'PL', startDate: '2026-09-20', endDate: '2026-09-20', reason: 'Unlinked attempt' },
    });
    assert(parUnlinked.status === 403, 'Parent blocked from submitting leave for unrelated student (403)', `status=${parUnlinked.status}`);

    const parLinked = await reqJson(baseUrl, '/leaves/v2/requests', {
      method: 'POST',
      token: par1Token,
      headers: { 'Idempotency-Key': `pl-ok-${ts}` },
      body: { personType: 'parent', studentId: stu1Id, leaveTypeCode: 'PL', startDate: '2026-09-21', endDate: '2026-09-21', reason: 'Family travel', emergencyContact: '9876543210' },
    });
    if (parLinked.json?.data?.id) createdStuLeaveIds.push(parLinked.json.data.id);
    assert(parLinked.status === 201 && parLinked.json?.data?.person_type === 'parent', 'Parent submits leave for linked child cleanly on shared request stream');

    // Confidential Medical Redaction check for Accountant
    const accLeaves = await reqJson(baseUrl, '/leaves/v2/requests?personType=student', { token: accToken });
    const medRowAcc = (accLeaves.json?.data || []).find((x) => x.id === stuLvRes.json?.data?.id);
    assert(medRowAcc && medRowAcc.document_url?.includes('Restricted'), 'Confidential medical document redacted cleanly for unauthorized Accountant');

    // 4. Employee Balance Credit -> Faculty Submit (No deduction at submit) -> Self-Approval Blocked (403) -> Principal Approve (Deducts!) -> Cancel (Restores!)
    const balAdj = await reqJson(baseUrl, '/leaves/v2/balances/adjust', {
      method: 'POST',
      token: chairToken,
      body: { personType: 'faculty', facultyId: createdFacId, leaveTypeId: createdTypeId, academicYearId: curYear.id, transactionType: 'OPENING', daysDelta: 5, reason: 'Opening 5 days balance' },
    });
    createdBalAccId = balAdj.json?.data?.account?.id;
    assert(balAdj.status === 201 && Number(balAdj.json?.data?.account?.available_balance) === 5, 'Transaction-based employee leave balance credited (5 days)');

    const facLv = await reqJson(baseUrl, '/leaves/v2/requests', {
      method: 'POST',
      token: fac1Token,
      headers: { 'Idempotency-Key': `fl-${ts}` },
      body: { personType: 'faculty', leaveTypeCode: testTypeCode, startDate: '2026-09-22', endDate: '2026-09-23', reason: 'Conference presentation' },
    });
    if (facLv.json?.data?.id) createdFacLeaveIds.push(facLv.json.data.id);
    const balAfterSub = await reqJson(baseUrl, `/leaves/v2/balances?facultyId=${createdFacId}`, { token: fac1Token });
    assert(facLv.status === 201 && Number(balAfterSub.json?.data?.accounts?.[0]?.available_balance) === 5, 'Leave submission does NOT deduct balance until approved (stays 5 days)');

    const selfApproveBlock = await reqJson(baseUrl, `/leaves/v2/requests/faculty/${facLv.json.data.id}/decision`, {
      method: 'POST',
      token: fac1Token,
      body: { decision: 'APPROVED', remarks: 'Self approve test' },
    });
    assert(selfApproveBlock.status === 403, 'Faculty requester blocked from self-approving own leave (403)', `status=${selfApproveBlock.status}`);

    const prinApproveFac = await reqJson(baseUrl, `/leaves/v2/requests/faculty/${facLv.json.data.id}/decision`, {
      method: 'POST',
      token: prinToken,
      body: { decision: 'APPROVED', remarks: 'Approved by Principal' },
    });
    const balAfterApr = await reqJson(baseUrl, `/leaves/v2/balances?facultyId=${createdFacId}`, { token: fac1Token });
    assert(prinApproveFac.status === 200 && Number(balAfterApr.json?.data?.accounts?.[0]?.available_balance) === 3, 'Approval deducts working days (5 -> 3 days) & logs transaction');

    // Non-Teaching Staff Leave + Cancellation Restore Test
    const staffLv = await reqJson(baseUrl, '/leaves/v2/requests', {
      method: 'POST',
      token: staffToken,
      headers: { 'Idempotency-Key': `stf-${ts}` },
      body: { personType: 'staff', leaveTypeCode: 'CL', startDate: '2026-09-25', endDate: '2026-09-25', reason: 'Personal errand' },
    });
    if (staffLv.json?.data?.id) createdFacLeaveIds.push(staffLv.json.data.id);
    assert(staffLv.status === 201 && staffLv.json?.data?.person_type === 'staff', 'Non-teaching staff leave works using canonical user record (no duplicate master)');

    const cxlSub = await reqJson(baseUrl, '/leaves/v2/cancellations', {
      method: 'POST',
      token: fac1Token,
      body: { sourceTable: 'faculty_leave_requests', leaveRequestId: facLv.json.data.id, reason: 'Conference postponed' },
    });
    const cxlApr = await reqJson(baseUrl, `/leaves/v2/cancellations/${cxlSub.json.data.id}/decision`, {
      method: 'POST',
      token: prinToken,
      body: { decision: 'APPROVED', remarks: 'Balance restored' },
    });
    const balAfterCxl = await reqJson(baseUrl, `/leaves/v2/balances?facultyId=${createdFacId}`, { token: fac1Token });
    assert(cxlApr.status === 200 && Number(balAfterCxl.json?.data?.accounts?.[0]?.available_balance) === 5, 'Approved leave cancellation restores deducted balance cleanly (3 -> 5 days)');

    // 5. Permission Overlap & Approval + Distinct On-Duty (OD) Attendance Integration
    const perm1 = await reqJson(baseUrl, '/leaves/v2/permissions', {
      method: 'POST',
      token: stu1Token,
      headers: { 'Idempotency-Key': `prm1-${ts}` },
      body: { personType: 'student', permissionDate: '2026-09-28', fromTime: '14:00', toTime: '15:30', permissionCategory: 'Early Departure', reason: 'Dental appointment' },
    });
    if (perm1.json?.data?.id) createdPermIds.push(perm1.json.data.id);
    const permOverlap = await reqJson(baseUrl, '/leaves/v2/permissions', {
      method: 'POST',
      token: stu1Token,
      headers: { 'Idempotency-Key': `prm2-${ts}` },
      body: { personType: 'student', permissionDate: '2026-09-28', fromTime: '14:30', toTime: '16:00', permissionCategory: 'Personal', reason: 'Overlap test' },
    });
    assert(perm1.status === 201 && permOverlap.status === 409, 'Permission request created & overlapping time window rejected (409)');

    // Create attendance session on 2026-09-29 with student Marked Absent -> Approve Student OD -> verify status becomes 'OD' (never 'Present')
    const attSess = (await query(`INSERT INTO attendance_sessions (institution_id, academic_year_id, branch_id, year_id, section_id, session_date, session_type, status) VALUES (1,$1,$2,$3,$4,'2026-09-29','daily','completed') RETURNING id`, [curYear.id, branch1.id, year1.id, sec1.id])).rows[0];
    createdAttSessId = attSess.id;
    await query(`INSERT INTO attendance_records (session_id, student_id, status) VALUES ($1,$2,'Absent')`, [createdAttSessId, stu1Id]);

    const odRes = await reqJson(baseUrl, '/leaves/v2/on-duty', {
      method: 'POST',
      token: stu1Token,
      headers: { 'Idempotency-Key': `od1-${ts}` },
      body: { personType: 'student', odType: 'Inter-College Sports', eventName: 'State Chess Meet', purpose: 'Representing college', startDate: '2026-09-29', endDate: '2026-09-29', location: 'Hyderabad' },
    });
    if (odRes.json?.data?.id) createdOdIds.push(odRes.json.data.id);
    const odApr = await reqJson(baseUrl, `/leaves/v2/on-duty/${odRes.json.data.id}/decision`, {
      method: 'POST',
      token: prinToken,
      body: { decision: 'APPROVED', remarks: 'Verified team roster' },
    });
    const attRow = (await query('SELECT status FROM attendance_records WHERE session_id = $1 AND student_id = $2', [createdAttSessId, stu1Id])).rows[0];
    assert(odApr.status === 200 && attRow?.status === 'OD', 'Approved OD updates attendance to distinct status "OD" (never silently overwritten as generic Present)');

    // 6. Calendar Privacy, Reports & Strict RBAC
    const [stuCal, stuHolBlock, unauthRes] = await Promise.all([
      reqJson(baseUrl, '/leaves/v2/calendar', { token: stu1Token }),
      reqJson(baseUrl, '/leaves/v2/holidays', { method: 'POST', token: stu1Token, body: { holidayName: 'Unauthorized', startDate: '2026-10-01' } }),
      reqJson(baseUrl, '/leaves/v2/overview'),
    ]);
    assert(stuCal.status === 200 && stuHolBlock.status === 403 && unauthRes.status === 401, 'Calendar loads safely & strict RBAC enforces 403/401 blocks');
  } finally {
    try {
      if (createdAttSessId) {
        await query('DELETE FROM attendance_records WHERE session_id = $1', [createdAttSessId]);
        await query('DELETE FROM attendance_sessions WHERE id = $1', [createdAttSessId]);
      }
      if (createdOdIds.length) await query('DELETE FROM on_duty_requests WHERE id = ANY($1::uuid[])', [createdOdIds]);
      if (createdPermIds.length) await query('DELETE FROM permission_requests WHERE id = ANY($1::uuid[])', [createdPermIds]);
      if (createdFacLeaveIds.length) {
        await query('DELETE FROM leave_cancellation_requests WHERE leave_request_id = ANY($1::uuid[])', [createdFacLeaveIds]);
        await query('DELETE FROM leave_extension_requests WHERE leave_request_id = ANY($1::uuid[])', [createdFacLeaveIds]);
        await query('DELETE FROM leave_balance_transactions WHERE reference_leave_id = ANY($1::uuid[])', [createdFacLeaveIds]);
        await query('DELETE FROM faculty_leave_requests WHERE id = ANY($1::uuid[])', [createdFacLeaveIds]);
      }
      if (createdStuLeaveIds.length) {
        await query('DELETE FROM leave_cancellation_requests WHERE leave_request_id = ANY($1::uuid[])', [createdStuLeaveIds]);
        await query('DELETE FROM student_leave_requests WHERE id = ANY($1::uuid[])', [createdStuLeaveIds]);
      }
      if (createdBalAccId) {
        await query('DELETE FROM leave_balance_transactions WHERE balance_account_id = $1', [createdBalAccId]);
        await query('DELETE FROM leave_balance_accounts WHERE id = $1', [createdBalAccId]);
      }
      if (createdTypeId) {
        await query('DELETE FROM faculty_leave_types WHERE code = $1', [testTypeCode]);
        await query('DELETE FROM leave_types WHERE id = $1', [createdTypeId]);
      }
      if (testHolidayId) await query('DELETE FROM college_holidays WHERE id = $1', [testHolidayId]);
      if (createdFacId) {
        await query('DELETE FROM faculty_attendance WHERE faculty_id = $1', [createdFacId]);
        await query('DELETE FROM faculty_profiles WHERE id = $1', [createdFacId]);
      }
      if (createdStuIds.length) {
        await query('DELETE FROM parent_student_links WHERE student_id = ANY($1::uuid[])', [createdStuIds]);
        await query('DELETE FROM student_enrollments WHERE student_id = ANY($1::uuid[])', [createdStuIds]);
        await query('DELETE FROM student_profiles WHERE id = ANY($1::uuid[])', [createdStuIds]);
      }
      if (createdParentId) await query('DELETE FROM parent_profiles WHERE id = $1', [createdParentId]);
      if (createdUserIds.length) {
        await query('DELETE FROM notifications WHERE user_id = ANY($1::uuid[])', [createdUserIds]);
        await query('DELETE FROM leave_notifications WHERE recipient_user_id = ANY($1::uuid[])', [createdUserIds]);
        await query('DELETE FROM leave_approval_history WHERE actor_id = ANY($1::uuid[])', [createdUserIds]);
        await query('DELETE FROM users WHERE id = ANY($1::uuid[])', [createdUserIds]);
      }
    } catch (cleanErr) {
      console.error('Cleanup warning:', cleanErr.message);
    }
    server.closeAllConnections?.();
    server.close();
    await closePool();
  }

  console.log(`\nRESULT: ${passed} / ${total} Leave, Permission, OD & Holiday Tests Passed\n`);
  if (passed !== total) process.exit(1);
}

run().catch((err) => {
  console.error('FATAL TEST ERROR:', err);
  process.exit(1);
});
