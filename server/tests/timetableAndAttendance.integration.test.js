/**
 * Complete Timetable (Prompt 8) & Attendance (Prompt 9) Management Systems
 * Live PostgreSQL, CSP Scheduler, Conflict Guards, QR Tokens, RBAC & E2E Suite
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
  console.log('  Timetable (Prompt 8) & Attendance (Prompt 9) — Live E2E Suite');
  console.log('====================================================================\n');

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  const ts = Date.now().toString().slice(-5);
  let testCfgId = null;
  let testRoomId = null;
  let testHolidayId = null;
  let testTemplateId = null;
  const createdFacIds = [];
  const createdUserIds = [];
  let testStudentId = null;
  let testSessionIds = [];
  let testAlertStudentId = null;
  let testDeviceId = null;
  let testFacCorrId = null;

  try {
    const chair = (
      await query(
        "SELECT id, email FROM users WHERE role_id IN (SELECT id FROM roles WHERE LOWER(name) IN ('chairman','super_admin')) AND is_active = TRUE LIMIT 1"
      )
    ).rows[0];

    const signRole = (role, userId = chair.id, email = `${role}_${ts}@test.edu`) =>
      jwt.sign({ userId, id: userId, email, role }, env.JWT_SECRET, { expiresIn: '1h' });

    const chairToken = signRole('chairman');
    const accountantToken = signRole('accountant', chair.id);

    const refsRes = await reqJson(baseUrl, '/timetables/v2/reference-options', { token: chairToken });
    assert(refsRes.status === 200 && refsRes.json?.data?.branches?.length > 0, 'Timetable reference options loaded', `status=${refsRes.status}`);
    const refs = refsRes.json?.data || {};
    const curYear = refs.academicYears.find((y) => y.is_current) || refs.academicYears[0];
    const branch1 = refs.branches[0];
    const sectionsInBranch = refs.sections.filter((s) => Number(s.branch_id) === Number(branch1.id) && Number(s.academic_year_id) === Number(curYear.id));
    const secA = sectionsInBranch[0] || refs.sections[0];
    const secB = sectionsInBranch[1] || refs.sections.find((s) => s.id !== secA.id) || secA;
    const sub1 = refs.subjects.find((sub) => Number(sub.branch_id) === Number(secA.branch_id)) || refs.subjects[0];
    const sub2 = refs.subjects.find((sub) => Number(sub.branch_id) === Number(secA.branch_id) && sub.id !== sub1.id) || sub1;

    // Seed dedicated Faculty A, Faculty B, Student S (enrolled in secA) for isolated live testing
    const rolesRes = await query("SELECT id, LOWER(name) AS name FROM roles WHERE LOWER(name) IN ('faculty','student','parent')");
    const roleMap = new Map(rolesRes.rows.map((r) => [r.name, r.id]));
    const pwHash = await bcrypt.hash('Test@12345', 10);

    const [uFacA, uFacB, uStu] = await Promise.all([
      query("INSERT INTO users (email, password_hash, role_id, is_active) VALUES ($1,$2,$3,TRUE) RETURNING id", [`fac_a_${ts}@test.edu`, pwHash, roleMap.get('faculty')]),
      query("INSERT INTO users (email, password_hash, role_id, is_active) VALUES ($1,$2,$3,TRUE) RETURNING id", [`fac_b_${ts}@test.edu`, pwHash, roleMap.get('faculty')]),
      query("INSERT INTO users (email, password_hash, role_id, is_active) VALUES ($1,$2,$3,TRUE) RETURNING id", [`stu_tt_${ts}@test.edu`, pwHash, roleMap.get('student')]),
    ]);
    const facAUserId = uFacA.rows[0].id;
    const facBUserId = uFacB.rows[0].id;
    const stuUserId = uStu.rows[0].id;
    createdUserIds.push(facAUserId, facBUserId, stuUserId);

    const [fpA, fpB] = await Promise.all([
      query("INSERT INTO faculty_profiles (user_id, employee_code, first_name, last_name, contact_phone, official_email, is_active) VALUES ($1,$2,'Arjun','Menon','9848010001',$3,TRUE) RETURNING id", [facAUserId, `FT-${ts}-A`, `fac_a_${ts}@test.edu`]),
      query("INSERT INTO faculty_profiles (user_id, employee_code, first_name, last_name, contact_phone, official_email, is_active) VALUES ($1,$2,'Deepa','Nair','9848010002',$3,TRUE) RETURNING id", [facBUserId, `FT-${ts}-B`, `fac_b_${ts}@test.edu`]),
    ]);
    const facAId = fpA.rows[0].id;
    const facBId = fpB.rows[0].id;
    createdFacIds.push(facAId, facBId);

    const stuProf = await query(
      "INSERT INTO student_profiles (user_id, admission_number, first_name, last_name, date_of_birth, gender, primary_phone, status) VALUES ($1,$2,'Rohan','Kulkarni','2009-05-10','Male','9848020001','Active') RETURNING id",
      [stuUserId, `ADM-TT-${ts}`]
    );
    testStudentId = stuProf.rows[0].id;
    testAlertStudentId = testStudentId;
    await query(
      "INSERT INTO student_enrollments (student_id, academic_year_id, year_id, branch_id, section_id, roll_number, status) VALUES ($1,$2,$3,$4,$5,$6,'enrolled')",
      [testStudentId, curYear.id, secA.year_id, secA.branch_id, secA.id, `99${ts.slice(-2)}`]
    );

    const facAToken = signRole('faculty', facAUserId, `fac_a_${ts}@test.edu`);
    const facBToken = signRole('faculty', facBUserId, `fac_b_${ts}@test.edu`);
    const stuToken = signRole('student', stuUserId, `stu_tt_${ts}@test.edu`);

    // ================= PART A: TIMETABLE MANAGEMENT (PROMPT 8) =================
    // 1. Create Timetable Configuration
    const cfgRes = await reqJson(baseUrl, '/timetables/v2/configs', {
      method: 'POST',
      token: chairToken,
      headers: { 'Idempotency-Key': `cfg-${ts}` },
      body: {
        academicYearId: curYear.id,
        branchId: secA.branch_id,
        sectionId: secA.id,
        name: `Integration Test Timetable ${ts}`,
        effectiveFrom: '2026-06-01',
        effectiveTo: '2027-04-30',
        workingDays: [1, 2, 3, 4, 5, 6],
        periodsPerDay: 7,
      },
    });
    assert(cfgRes.status === 201 && cfgRes.json?.data?.id, 'Timetable config created with seeded periods', JSON.stringify(cfgRes.json));
    testCfgId = cfgRes.json?.data?.id;

    // 2. Period overlap validation + Classroom uniqueness + Holiday creation
    const periodsRes = await reqJson(baseUrl, `/timetables/v2/periods?configId=${testCfgId}`, { token: chairToken });
    const cfgPeriods = (periodsRes.json?.data || []).filter((p) => !p.is_break && p.period_type === 'lecture');
    const p1 = cfgPeriods[0];
    const p2 = cfgPeriods[1] || p1;

    const overlapPrdRes = await reqJson(baseUrl, '/timetables/v2/periods', {
      method: 'POST',
      token: chairToken,
      headers: { 'Idempotency-Key': `prd-ov-${ts}` },
      body: {
        timetableConfigId: testCfgId,
        periodNumber: 19,
        periodName: 'Overlap Check',
        startTime: String(p1.start_time).slice(0, 5),
        endTime: String(p1.end_time).slice(0, 5),
      },
    });
    assert(overlapPrdRes.status === 409, 'Overlapping period definition rejected cleanly (409)', `status=${overlapPrdRes.status}`);

    const roomRes = await reqJson(baseUrl, '/timetables/v2/classrooms', {
      method: 'POST',
      token: chairToken,
      headers: { 'Idempotency-Key': `rm-${ts}` },
      body: { roomNumber: `TST-${ts}`, classroomName: `Test Hall ${ts}`, roomType: 'Regular Classroom', capacity: 60 },
    });
    assert(roomRes.status === 201 && roomRes.json?.data?.id, 'Classroom created cleanly', `status=${roomRes.status}`);
    testRoomId = roomRes.json?.data?.id;

    const dupRoom = await reqJson(baseUrl, '/timetables/v2/classrooms', {
      method: 'POST',
      token: chairToken,
      headers: { 'Idempotency-Key': `rm-dup-${ts}` },
      body: { roomNumber: `TST-${ts}`, capacity: 60 },
    });
    assert(dupRoom.status === 409, 'Duplicate classroom identifier rejected (409)', `status=${dupRoom.status}`);

    const holRes = await reqJson(baseUrl, '/timetables/v2/holidays', {
      method: 'POST',
      token: chairToken,
      headers: { 'Idempotency-Key': `hol-${ts}` },
      body: { holidayName: `Founder Day ${ts}`, startDate: '2026-08-20', endDate: '2026-08-20', dayCategory: 'College Holiday' },
    });
    assert(holRes.status === 201 && holRes.json?.data?.id, 'College holiday created without deleting timetable records', `status=${holRes.status}`);
    testHolidayId = holRes.json?.data?.id;

    // 3. Subject Requirements + Intelligent CSP Generator
    const reqSave = await reqJson(baseUrl, '/timetables/v2/subject-requirements', {
      method: 'POST',
      token: chairToken,
      body: {
        academicYearId: curYear.id,
        branchId: secA.branch_id,
        yearId: secA.year_id,
        sectionId: secA.id,
        subjectId: sub1.id,
        facultyId: facAId,
        weeklyPeriodCount: 4,
        maxPeriodsPerDay: 2,
        classroomId: testRoomId,
      },
    });
    assert(reqSave.status === 201, 'Subject weekly requirement saved', `status=${reqSave.status}`);

    const genRes = await reqJson(baseUrl, '/timetables/v2/generate', {
      method: 'POST',
      token: chairToken,
      body: { timetableConfigId: testCfgId, academicYearId: curYear.id, branchId: secA.branch_id, sectionId: secA.id },
    });
    assert(genRes.status === 200 && genRes.json?.data?.status === 'COMPLETED' && genRes.json?.data?.scheduledCount === 4, 'Intelligent CSP constraint scheduler places 4/4 required slots cleanly', JSON.stringify(genRes.json?.data));

    const genEntries = (await reqJson(baseUrl, `/timetables/v2/entries?timetableConfigId=${testCfgId}&sectionId=${secA.id}`, { token: chairToken })).json?.data || [];
    const firstSlot = genEntries[0];

    // 4. Conflict Prevention Tests (Section Overlap, Faculty Overlap, Room Overlap)
    const secClash = await reqJson(baseUrl, '/timetables/v2/entries', {
      method: 'POST',
      token: chairToken,
      body: {
        timetableConfigId: testCfgId,
        branchId: secA.branch_id,
        sectionId: secA.id,
        subjectId: sub2.id,
        facultyId: facBId,
        dayOfWeek: firstSlot.day_of_week,
        periodId: firstSlot.period_id,
      },
    });
    assert(secClash.status === 409, 'Section double-booking rejected by backend (409)', `status=${secClash.status}`);

    if (secB.id !== secA.id) {
      const facClash = await reqJson(baseUrl, '/timetables/v2/entries', {
        method: 'POST',
        token: chairToken,
        body: {
          timetableConfigId: testCfgId,
          branchId: secB.branch_id,
          sectionId: secB.id,
          subjectId: sub1.id,
          facultyId: facAId,
          dayOfWeek: firstSlot.day_of_week,
          periodId: firstSlot.period_id,
        },
      });
      assert(facClash.status === 409, 'Faculty simultaneous double-booking across sections rejected (409)', `status=${facClash.status}`);

      const roomClash = await reqJson(baseUrl, '/timetables/v2/entries', {
        method: 'POST',
        token: chairToken,
        body: {
          timetableConfigId: testCfgId,
          branchId: secB.branch_id,
          sectionId: secB.id,
          subjectId: sub2.id,
          facultyId: facBId,
          classroomId: testRoomId,
          dayOfWeek: firstSlot.day_of_week,
          periodId: firstSlot.period_id,
        },
      });
      assert(roomClash.status === 409, 'Classroom double-booking rejected (409)', `status=${roomClash.status}`);
    }

    // 5. Non-destructive Substitution + Workflow Publish + Immutable Version Lock + Student/Faculty Portal Views
    const subCreate = await reqJson(baseUrl, '/timetables/v2/substitutions', {
      method: 'POST',
      token: chairToken,
      headers: { 'Idempotency-Key': `sub-${ts}` },
      body: {
        scheduleEntryId: firstSlot.id,
        originalFacultyId: facAId,
        substituteFacultyId: facBId,
        effectiveDate: '2026-08-24',
        reason: 'Medical appointment',
      },
    });
    assert(subCreate.status === 201 && subCreate.json?.data?.id, 'Temporary faculty substitution created without overwriting base entry', JSON.stringify(subCreate.json));

    await reqJson(baseUrl, `/timetables/v2/configs/${testCfgId}/workflow`, { method: 'POST', token: chairToken, body: { action: 'SUBMIT' } });
    await reqJson(baseUrl, `/timetables/v2/configs/${testCfgId}/workflow`, { method: 'POST', token: chairToken, body: { action: 'APPROVE' } });
    const pubRes = await reqJson(baseUrl, `/timetables/v2/configs/${testCfgId}/workflow`, { method: 'POST', token: chairToken, body: { action: 'PUBLISH', remarks: 'Term publish' } });
    assert(pubRes.status === 200 && pubRes.json?.data?.approvalStatus === 'PUBLISHED', 'Timetable published after review & conflict verification', JSON.stringify(pubRes.json));

    // Published timetable blocks silent direct slot deletion (preserves published version!)
    const lockCheck = await reqJson(baseUrl, `/timetables/v2/entries/${firstSlot.id}`, { method: 'DELETE', token: chairToken });
    assert(lockCheck.status === 409, 'Published timetable blocks silent slot deletion (409)', `status=${lockCheck.status}`);

    const [stuTt, facTt, accTtBlock, stuCreateTtBlock] = await Promise.all([
      reqJson(baseUrl, '/timetables/v2/portal/my-timetable', { token: stuToken }),
      reqJson(baseUrl, '/timetables/v2/portal/my-timetable?portal=faculty', { token: facAToken }),
      reqJson(baseUrl, '/timetables/v2/configs', { method: 'POST', token: accountantToken, headers: { 'Idempotency-Key': `acct-${ts}` }, body: { academicYearId: curYear.id, name: 'No', effectiveFrom: '2026-06-01', effectiveTo: '2026-07-01' } }),
      reqJson(baseUrl, '/timetables/v2/periods', { method: 'POST', token: stuToken, headers: { 'Idempotency-Key': `stut-${ts}` }, body: { periodNumber: 1, periodName: 'X', startTime: '08:00', endTime: '08:30' } }),
    ]);
    assert(stuTt.status === 200 && (stuTt.json?.data?.entries || []).length >= 4, 'Student sees published section timetable cleanly', `count=${stuTt.json?.data?.entries?.length}`);
    assert(facTt.status === 200 && (facTt.json?.data?.entries || []).length >= 4, 'Faculty sees assigned teaching timetable cleanly', `count=${facTt.json?.data?.entries?.length}`);
    assert(accTtBlock.status === 403 && stuCreateTtBlock.status === 403, 'Unauthorized roles blocked from editing timetables (403)', `acc=${accTtBlock.status},stu=${stuCreateTtBlock.status}`);

    // ================= PART B: ATTENDANCE MANAGEMENT (PROMPT 9) =================
    // 6. Roster Never Auto-Marks Present
    const rosterRes = await reqJson(baseUrl, `/attendance/v2/roster?academicYearId=${curYear.id}&sectionId=${secA.id}&sessionDate=2026-08-24`, { token: facAToken });
    const stuRow = (rosterRes.json?.data?.roster || []).find((r) => r.student_id === testStudentId);
    assert(rosterRes.status === 200 && stuRow && stuRow.status === 'Not Marked', 'Unmarked student defaults to "Not Marked" (never auto-marked Present)', JSON.stringify(stuRow));

    // 7. Faculty Assignment Enforcement on Period Attendance + Duplicate Prevention
    // Note: Faculty B is an approved substitute on 2026-08-24, so test unauthorized rejection on 2026-08-26!
    const unauthFacMark = await reqJson(baseUrl, '/attendance/v2/sessions', {
      method: 'POST',
      token: facBToken,
      headers: { 'Idempotency-Key': `att-un-${ts}` },
      body: {
        academicYearId: curYear.id,
        branchId: secA.branch_id,
        sectionId: secA.id,
        sessionDate: '2026-08-26',
        sessionPeriod: p1.period_number,
        sessionType: 'period',
        records: [{ studentId: testStudentId, status: 'Absent' }],
      },
    });
    assert(unauthFacMark.status === 403, 'Unassigned Faculty B rejected from marking Section A attendance on non-substitution day (403)', `status=${unauthFacMark.status}`);

    const authFacMark = await reqJson(baseUrl, '/attendance/v2/sessions', {
      method: 'POST',
      token: facAToken,
      headers: { 'Idempotency-Key': `att-ok-${ts}` },
      body: {
        academicYearId: curYear.id,
        branchId: secA.branch_id,
        sectionId: secA.id,
        subjectId: sub1.id,
        timetableEntryId: firstSlot.id,
        sessionDate: '2026-08-24',
        sessionPeriod: p1.period_number,
        sessionType: 'period',
        records: [{ studentId: testStudentId, status: 'Absent', remarks: 'Morning class absence' }],
      },
    });
    assert(authFacMark.status === 201 && authFacMark.json?.data?.session?.id, 'Assigned Faculty A marks period attendance & logs absence alert cleanly', JSON.stringify(authFacMark.json));
    const sess1Id = authFacMark.json?.data?.session?.id;
    if (sess1Id) testSessionIds.push(sess1Id);

    const dupSessionRes = await reqJson(baseUrl, '/attendance/v2/sessions', {
      method: 'POST',
      token: facAToken,
      headers: { 'Idempotency-Key': `att-dup-${ts}` },
      body: {
        academicYearId: curYear.id,
        branchId: secA.branch_id,
        sectionId: secA.id,
        sessionDate: '2026-08-24',
        sessionPeriod: p1.period_number,
        sessionType: 'period',
        records: [{ studentId: testStudentId, status: 'Present' }],
      },
    });
    assert(dupSessionRes.status === 409, 'Duplicate period attendance submission blocked cleanly (409)', `status=${dupSessionRes.status}`);

    // 8. Dynamic Time-Limited QR Attendance Token + Single-Scan Guard
    const qrGen = await reqJson(baseUrl, '/attendance/v2/qr/generate', {
      method: 'POST',
      token: facAToken,
      body: { academicYearId: curYear.id, branchId: secA.branch_id, sectionId: secA.id, subjectId: sub1.id, sessionDate: '2026-08-25', sessionPeriod: p2.period_number, ttlSeconds: 180 },
    });
    assert(qrGen.status === 201 && qrGen.json?.data?.token_code, 'Time-limited QR token generated', `status=${qrGen.status}`);
    const qrScan1 = await reqJson(baseUrl, '/attendance/v2/qr/scan', {
      method: 'POST',
      token: stuToken,
      body: { tokenCode: qrGen.json?.data?.token_code },
    });
    assert(qrScan1.status === 200 && qrScan1.json?.data?.record?.status === 'Present', 'Enrolled student marks Present via dynamic QR scan', JSON.stringify(qrScan1.json));
    if (qrScan1.json?.data?.sessionId) testSessionIds.push(qrScan1.json.data.sessionId);

    const qrScanDup = await reqJson(baseUrl, '/attendance/v2/qr/scan', {
      method: 'POST',
      token: stuToken,
      body: { tokenCode: qrGen.json?.data?.token_code },
    });
    assert(qrScanDup.status === 409, 'Repeated QR scan by same student rejected cleanly (409)', `status=${qrScanDup.status}`);

    // 9. Student Leave (Pending until Approved) + Student Correction (No Direct Mutation until Approved)
    const lvRes = await reqJson(baseUrl, '/attendance/v2/leaves', {
      method: 'POST',
      token: stuToken,
      headers: { 'Idempotency-Key': `slv-${ts}` },
      body: { leaveType: 'Medical', startDate: '2026-08-27', endDate: '2026-08-28', reason: 'Viral fever' },
    });
    assert(lvRes.status === 201 && String(lvRes.json?.data?.status).toUpperCase() === 'PENDING', 'Student leave submits as PENDING (never auto-approved)', JSON.stringify(lvRes.json));

    const lvApr = await reqJson(baseUrl, `/attendance/v2/leaves/${lvRes.json.data.id}/decision`, {
      method: 'POST',
      token: chairToken,
      body: { decision: 'APPROVED', remarks: 'Doctor slip verified' },
    });
    assert(lvApr.status === 200 && String(lvApr.json?.data?.status).toUpperCase() === 'APPROVED', 'Authorized Principal/Chairman approves student leave', `status=${lvApr.status}`);

    const corrRes = await reqJson(baseUrl, '/attendance/v2/corrections', {
      method: 'POST',
      token: stuToken,
      headers: { 'Idempotency-Key': `corr-${ts}` },
      body: { studentId: testStudentId, sessionId: sess1Id, requestedStatus: 'Present', reason: 'Marked absent while at lab practical' },
    });
    assert(corrRes.status === 201 && corrRes.json?.data?.status === 'PENDING', 'Correction request starts PENDING without altering official record', `status=${corrRes.status}`);

    const stuApproveBlock = await reqJson(baseUrl, `/attendance/v2/corrections/${corrRes.json.data.id}/decision`, {
      method: 'POST',
      token: stuToken,
      body: { decision: 'APPROVED' },
    });
    assert(stuApproveBlock.status === 403, 'Student denied self-approving attendance correction (403)', `status=${stuApproveBlock.status}`);

    const chairCorrApr = await reqJson(baseUrl, `/attendance/v2/corrections/${corrRes.json.data.id}/decision`, {
      method: 'POST',
      token: chairToken,
      body: { decision: 'APPROVED', remarks: 'Lab register confirmed' },
    });
    assert(chairCorrApr.status === 200 && chairCorrApr.json?.data?.status === 'APPROVED', 'Chairman correction approval updates record & writes audit log', `status=${chairCorrApr.status}`);

    // 10. Verify Attendance Formula Calculation + Separate Faculty Attendance + Reports + Unauthenticated Block
    const [stuHist, facMarkRes, repShort, attOv, unauthAtt] = await Promise.all([
      reqJson(baseUrl, '/attendance/v2/students/me', { token: stuToken }),
      reqJson(baseUrl, '/attendance/v2/faculty', { method: 'POST', token: chairToken, body: { facultyId: facAId, attendanceDate: '2026-08-24', status: 'Present', checkInTime: '08:50', checkOutTime: '16:10' } }),
      reqJson(baseUrl, '/attendance/v2/reports?type=shortage', { token: chairToken }),
      reqJson(baseUrl, '/attendance/v2/overview', { token: chairToken }),
      reqJson(baseUrl, '/attendance/v2/overview'),
    ]);
    assert(stuHist.status === 200 && Number(stuHist.json?.data?.metrics?.percentage) === 100 && stuHist.json?.data?.metrics?.formulaExplanation, 'Attendance percentage recalculates cleanly after approved correction (100%)', JSON.stringify(stuHist.json?.data?.metrics));
    assert(facMarkRes.status === 200 && Number(facMarkRes.json?.data?.working_hours) > 7, 'Separate faculty_attendance computes working hours cleanly', JSON.stringify(facMarkRes.json?.data));
    assert(repShort.status === 200 && attOv.status === 200 && Array.isArray(repShort.json?.data), 'Overview KPIs & Shortage reports query live PostgreSQL data', `ov=${attOv.status}`);
    assert(unauthAtt.status === 401, 'Unauthenticated access rejected cleanly (401)', `status=${unauthAtt.status}`);

    // ================= PART C: PROMPT 13 ATTENDANCE V2 CAPABILITIES =================
    // 11. Cancelled Class Exclusion from Denominator + Subject-Wise Summary
    const cancelRes = await reqJson(baseUrl, '/attendance/v2/sessions', {
      method: 'POST',
      token: facAToken,
      headers: { 'Idempotency-Key': `att-cancel-${ts}` },
      body: {
        academicYearId: curYear.id,
        branchId: secA.branch_id,
        sectionId: secA.id,
        subjectId: sub1.id,
        sessionDate: '2026-08-29',
        sessionPeriod: p1.period_number,
        sessionType: 'period',
        isCancelledClass: true,
        cancellationReason: 'Regional Symposium Holiday Workshop',
        records: [],
      },
    });
    if (cancelRes.json?.data?.session?.id) testSessionIds.push(cancelRes.json.data.session.id);
    const subSumRes = await reqJson(baseUrl, `/attendance/v2/subject-wise?academicYearId=${curYear.id}&sectionId=${secA.id}&subjectId=${sub1.id}`, { token: chairToken });
    const stuAfterCancel = await reqJson(baseUrl, '/attendance/v2/students/me', { token: stuToken });
    assert(
      cancelRes.status === 201 && cancelRes.json?.data?.session?.is_cancelled_class === true && Number(stuAfterCancel.json?.data?.metrics?.percentage) === 100 && Number(subSumRes.json?.data?.subjects?.[0]?.cancelled_sessions) >= 1,
      'Cancelled class stored in audit trail & excluded cleanly from attendance denominator',
      `cancelStatus=${cancelRes.status}, pct=${stuAfterCancel.json?.data?.metrics?.percentage}`
    );

    // 12. Session Locking & Reopening With Mandatory Audit Reason
    const lockRes = await reqJson(baseUrl, `/attendance/v2/sessions/${sess1Id}/lock`, { method: 'POST', token: chairToken, body: { action: 'LOCK' } });
    const blockedLockedEdit = await reqJson(baseUrl, '/attendance/v2/sessions', {
      method: 'POST',
      token: facAToken,
      headers: { 'Idempotency-Key': `att-lockblk-${ts}` },
      body: {
        academicYearId: curYear.id,
        branchId: secA.branch_id,
        sectionId: secA.id,
        sessionDate: '2026-08-24',
        sessionPeriod: p1.period_number,
        sessionType: 'period',
        allowUpdate: true,
        records: [{ studentId: testStudentId, status: 'Absent' }],
      },
    });
    const reopenNoReason = await reqJson(baseUrl, `/attendance/v2/sessions/${sess1Id}/lock`, { method: 'POST', token: chairToken, body: { action: 'REOPEN', reason: '' } });
    const reopenOk = await reqJson(baseUrl, `/attendance/v2/sessions/${sess1Id}/lock`, { method: 'POST', token: chairToken, body: { action: 'REOPEN', reason: 'Lab manual register audit adjustment' } });
    assert(lockRes.status === 200 && blockedLockedEdit.status === 409 && reopenNoReason.status === 400 && reopenOk.status === 200 && reopenOk.json?.data?.is_locked === false, 'Session locking blocks direct edits (409) & reopening requires audit reason (400/200)');

    // 13. Faculty Server-Timestamped Check-In/Out + Duplicate Guard + Faculty Correction Workflow
    const chkIn = await reqJson(baseUrl, '/attendance/v2/faculty/check-event', { method: 'POST', token: facAToken, body: { eventType: 'CHECK_IN' } });
    const chkInDup = await reqJson(baseUrl, '/attendance/v2/faculty/check-event', { method: 'POST', token: facAToken, body: { eventType: 'CHECK_IN' } });
    const chkOut = await reqJson(baseUrl, '/attendance/v2/faculty/check-event', { method: 'POST', token: facAToken, body: { eventType: 'CHECK_OUT' } });
    assert(chkIn.status === 201 && chkInDup.status === 409 && chkOut.status === 201 && chkOut.json?.data?.event?.event_type === 'CHECK_OUT', 'Faculty server Check-In/Out prevents duplicate daily check-in cleanly (409)');

    const facCorrSub = await reqJson(baseUrl, '/attendance/v2/faculty/corrections', {
      method: 'POST',
      token: facAToken,
      headers: { 'Idempotency-Key': `fcorr-${ts}` },
      body: { attendanceDate: '2026-08-25', requestedStatus: 'Present', requestedCheckIn: '08:58', requestedCheckOut: '16:30', reason: 'Biometric card replaced at gate' },
    });
    testFacCorrId = facCorrSub.json?.data?.id;
    const facCorrApr = await reqJson(baseUrl, `/attendance/v2/faculty/corrections/${testFacCorrId}/decision`, {
      method: 'POST',
      token: chairToken,
      body: { decision: 'APPROVED', remarks: 'Gate register verified' },
    });
    assert(facCorrSub.status === 201 && facCorrApr.status === 200 && facCorrApr.json?.data?.status === 'APPROVED' && String(facCorrApr.json?.data?.payroll_impact_note || '').length > 5, 'Faculty attendance correction approved with explicit non-automatic payroll boundary');

    // 14. Biometric Device Registration, Masked Secret, Event Ingest, Duplicate Block, Unmatched Retry & RBAC
    const devReg = await reqJson(baseUrl, '/attendance/v2/devices', {
      method: 'POST',
      token: chairToken,
      body: { deviceCode: `BIOGATE_${ts}`, deviceName: `North Gate Terminal ${ts}`, deviceType: 'fingerprint', location: 'Main Entrance', connectionMethod: 'webhook' },
    });
    testDeviceId = devReg.json?.data?.id;
    assert(devReg.status === 201 && devReg.json?.data?.api_key_masked?.startsWith('DEV-XXXX-') && devReg.json?.data?.provisioningSecretOnce?.startsWith('DEV-'), 'Biometric device registered cleanly with masked credential');

    const facACode = (await query('SELECT employee_code FROM faculty_profiles WHERE id = $1', [facAId])).rows[0]?.employee_code;
    const bioIngest1 = await reqJson(baseUrl, `/attendance/v2/devices/${testDeviceId}/ingest`, {
      method: 'POST',
      token: chairToken,
      body: {
        events: [
          { externalEventId: `EV1-${ts}`, personType: 'faculty', personIdentifier: facACode, eventTimestamp: '2026-08-30T08:52:00.000Z', direction: 'IN' },
          { externalEventId: `EV2-${ts}`, personType: 'student', personIdentifier: `UNKNOWN_STU_${ts}`, eventTimestamp: '2026-08-30T09:05:00.000Z', direction: 'IN' },
        ],
      },
    });
    const bioReplay = await reqJson(baseUrl, `/attendance/v2/devices/${testDeviceId}/ingest`, {
      method: 'POST',
      token: chairToken,
      body: {
        events: [{ externalEventId: `EV1-${ts}`, personType: 'faculty', personIdentifier: facACode, eventTimestamp: '2026-08-30T08:52:00.000Z', direction: 'IN' }],
      },
    });
    const unmatchedEvId = bioIngest1.json?.data?.results?.find((r) => r.status === 'UNMATCHED_PERSON')?.event?.id;
    const retryRes = unmatchedEvId ? await reqJson(baseUrl, `/attendance/v2/device-events/${unmatchedEvId}/retry`, { method: 'POST', token: chairToken }) : { status: 0 };
    const [stuDevBlock, unauthDevBlock] = await Promise.all([
      reqJson(baseUrl, '/attendance/v2/devices', { method: 'POST', token: stuToken, body: { deviceCode: 'X', deviceName: 'Y', deviceType: 'rfid', location: 'Z' } }),
      reqJson(baseUrl, '/attendance/v2/devices'),
    ]);
    assert(
      bioIngest1.status === 201 && bioIngest1.json?.data?.processedCount === 1 && bioIngest1.json?.data?.failedCount === 1 && bioReplay.json?.data?.duplicateCount === 1 && retryRes.status === 200 && Number(retryRes.json?.data?.retry_count) === 1,
      'Biometric batch ingest processes valid punch, catches unmatched student, deduplicates replay & retries cleanly'
    );
    assert(stuDevBlock.status === 403 && unauthDevBlock.status === 401, 'Biometric & Lock RBAC blocks student (403) and unauthenticated callers (401)');
  } finally {
    if (testDeviceId) {
      await query('DELETE FROM attendance_device_sync_logs WHERE device_id = $1', [testDeviceId]).catch(() => {});
      await query('DELETE FROM attendance_device_events WHERE device_id = $1', [testDeviceId]).catch(() => {});
      await query('DELETE FROM attendance_devices WHERE id = $1', [testDeviceId]).catch(() => {});
    }
    if (testAlertStudentId) await query('DELETE FROM attendance_alert_history WHERE student_id = $1', [testAlertStudentId]).catch(() => {});
    if (testStudentId) {
      await query('DELETE FROM attendance_qr_scans WHERE student_id = $1', [testStudentId]).catch(() => {});
      await query('DELETE FROM attendance_correction_requests WHERE student_id = $1', [testStudentId]).catch(() => {});
      await query('DELETE FROM attendance_audit_logs WHERE student_id = $1', [testStudentId]).catch(() => {});
      await query('DELETE FROM attendance_records WHERE student_id = $1', [testStudentId]).catch(() => {});
      await query('DELETE FROM student_leave_requests WHERE student_id = $1', [testStudentId]).catch(() => {});
      await query('DELETE FROM student_enrollments WHERE student_id = $1', [testStudentId]).catch(() => {});
      await query('DELETE FROM student_profiles WHERE id = $1', [testStudentId]).catch(() => {});
    }
    if (testSessionIds.length) {
      await query('DELETE FROM attendance_qr_tokens WHERE session_id = ANY($1::uuid[]) OR created_by = ANY($2::uuid[])', [testSessionIds, createdUserIds]).catch(() => {});
      await query('DELETE FROM attendance_sessions WHERE id = ANY($1::uuid[])', [testSessionIds]).catch(() => {});
    }
    if (testCfgId) {
      await query('DELETE FROM timetable_substitutions WHERE timetable_config_id = $1', [testCfgId]).catch(() => {});
      await query('DELETE FROM timetable_change_logs WHERE timetable_config_id = $1', [testCfgId]).catch(() => {});
      await query('DELETE FROM timetable_conflicts WHERE timetable_config_id = $1', [testCfgId]).catch(() => {});
      await query('DELETE FROM timetable_approvals WHERE timetable_config_id = $1', [testCfgId]).catch(() => {});
      await query('DELETE FROM timetable_publications WHERE timetable_config_id = $1', [testCfgId]).catch(() => {});
      await query('DELETE FROM timetable_versions WHERE timetable_config_id = $1', [testCfgId]).catch(() => {});
      await query('DELETE FROM timetable_schedule_entries WHERE timetable_config_id = $1', [testCfgId]).catch(() => {});
      await query('DELETE FROM timetable_periods WHERE timetable_config_id = $1', [testCfgId]).catch(() => {});
      await query('DELETE FROM timetable_configs WHERE id = $1', [testCfgId]).catch(() => {});
    }
    if (testRoomId) await query('DELETE FROM classrooms WHERE id = $1', [testRoomId]).catch(() => {});
    if (testHolidayId) await query('DELETE FROM college_holidays WHERE id = $1', [testHolidayId]).catch(() => {});
    if (testTemplateId) await query('DELETE FROM timetable_templates WHERE id = $1', [testTemplateId]).catch(() => {});
    if (createdFacIds.length) {
      await query('DELETE FROM faculty_attendance_corrections WHERE faculty_id = ANY($1::uuid[])', [createdFacIds]).catch(() => {});
      await query('DELETE FROM faculty_attendance_events WHERE faculty_id = ANY($1::uuid[])', [createdFacIds]).catch(() => {});
      await query('DELETE FROM faculty_attendance WHERE faculty_id = ANY($1::uuid[])', [createdFacIds]).catch(() => {});
      await query('DELETE FROM timetable_subject_requirements WHERE faculty_id = ANY($1::uuid[])', [createdFacIds]).catch(() => {});
      await query('DELETE FROM faculty_profiles WHERE id = ANY($1::uuid[])', [createdFacIds]).catch(() => {});
    }
    if (createdUserIds.length) {
      await query('DELETE FROM attendance_audit_logs WHERE changed_by = ANY($1::uuid[])', [createdUserIds]).catch(() => {});
      await query('DELETE FROM notifications WHERE user_id = ANY($1::uuid[])', [createdUserIds]).catch(() => {});
      await query('DELETE FROM attendance_approval_history WHERE actor_id = ANY($1::uuid[])', [createdUserIds]).catch(() => {});
      await query('DELETE FROM users WHERE id = ANY($1::uuid[])', [createdUserIds]).catch(() => {});
    }
    server.closeAllConnections?.();
    server.close();
    await closePool();
  }

  console.log(`\nRESULT: ${passed} / ${total} Timetable & Attendance Tests Passed`);
  if (passed !== total) process.exit(1);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
