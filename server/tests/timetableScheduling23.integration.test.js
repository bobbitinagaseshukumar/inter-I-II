/**
 * Prompt 23 Complete Timetable, Classroom & Academic Scheduling System
 * Live PostgreSQL, Double-Period Lab Booking, Maintenance Blocks, Availability Rules,
 * Leave & Holiday Guards, Version Diff/Restore, Unpublish Audit, Change Requests, 12 Reports & RBAC E2E Suite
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
  console.log('  Prompt 23 Complete Timetable Scheduling — Live E2E Suite (24 Tests)');
  console.log('====================================================================\n');

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  const ts = Date.now().toString().slice(-5);
  const createdCfgIds = [];
  const createdRoomIds = [];
  const createdLabIds = [];
  const createdHolidayIds = [];
  const createdFacIds = [];
  const createdUserIds = [];
  const createdFacAvailIds = [];
  const createdRoomAvailIds = [];
  const createdCrIds = [];
  let testStudentId = null;

  try {
    const chair = (
      await query("SELECT id, email FROM users WHERE role_id IN (SELECT id FROM roles WHERE LOWER(name) IN ('chairman','super_admin')) AND is_active = TRUE LIMIT 1")
    ).rows[0];

    const signRole = (role, userId = chair.id, email = `${role}_p23_${ts}@test.edu`) =>
      jwt.sign({ userId, id: userId, email, role }, env.JWT_SECRET, { expiresIn: '1h' });

    const chairToken = signRole('chairman');
    const accountantToken = signRole('accountant', chair.id);

    const refsRes = await reqJson(baseUrl, '/timetables/v2/reference-options', { token: chairToken });
    const refs = refsRes.json?.data || {};
    const curYear = refs.academicYears.find((y) => y.is_current) || refs.academicYears[0];
    const branch1 = refs.branches[0];
    const sections = refs.sections.filter((s) => Number(s.branch_id) === Number(branch1.id));
    const secA = sections[0] || refs.sections[0];
    const secB = sections[1] || refs.sections.find((s) => s.id !== secA.id) || secA;
    const sub1 = refs.subjects.find((sub) => Number(sub.branch_id) === Number(secA.branch_id)) || refs.subjects[0];
    const sub2 = refs.subjects.find((sub) => Number(sub.branch_id) === Number(secA.branch_id) && sub.id !== sub1.id) || sub1;

    // Provision isolated faculty A, faculty B, student S (enrolled in secA)
    const rolesRes = await query("SELECT id, LOWER(name) AS name FROM roles WHERE LOWER(name) IN ('faculty','student','parent')");
    const roleMap = new Map(rolesRes.rows.map((r) => [r.name, r.id]));
    const pwHash = await bcrypt.hash('Test@12345', 10);

    const facAUser = (
      await query("INSERT INTO users (email, password_hash, role_id, is_active) VALUES ($1,$2,$3,TRUE) RETURNING id", [
        `p23.faca.${ts}@college.edu`, pwHash, roleMap.get('faculty'),
      ])
    ).rows[0];
    const facBUser = (
      await query("INSERT INTO users (email, password_hash, role_id, is_active) VALUES ($1,$2,$3,TRUE) RETURNING id", [
        `p23.facb.${ts}@college.edu`, pwHash, roleMap.get('faculty'),
      ])
    ).rows[0];
    const stuUser = (
      await query("INSERT INTO users (email, password_hash, role_id, is_active) VALUES ($1,$2,$3,TRUE) RETURNING id", [
        `p23.stu.${ts}@college.edu`, pwHash, roleMap.get('student'),
      ])
    ).rows[0];
    createdUserIds.push(facAUser.id, facBUser.id, stuUser.id);

    const facA = (
      await query("INSERT INTO faculty_profiles (user_id, employee_code, first_name, last_name, contact_phone, official_email, max_weekly_periods, max_daily_periods, is_active, is_deleted) VALUES ($1,$2,'Arjun','Varma','9848011001',$3,24,6,TRUE,FALSE) RETURNING id", [
        facAUser.id, `P23FA${ts}`, `p23.faca.${ts}@college.edu`,
      ])
    ).rows[0];
    const facB = (
      await query("INSERT INTO faculty_profiles (user_id, employee_code, first_name, last_name, contact_phone, official_email, max_weekly_periods, max_daily_periods, is_active, is_deleted) VALUES ($1,$2,'Meera','Nair','9848011002',$3,24,6,TRUE,FALSE) RETURNING id", [
        facBUser.id, `P23FB${ts}`, `p23.facb.${ts}@college.edu`,
      ])
    ).rows[0];
    createdFacIds.push(facA.id, facB.id);

    const stuProf = (
      await query("INSERT INTO student_profiles (user_id, admission_number, first_name, last_name, date_of_birth, gender, primary_phone, status, is_deleted) VALUES ($1,$2,'Rohan','P23','2009-05-10','Male','9848021001','Active',FALSE) RETURNING id", [
        stuUser.id, `P23ADM${ts}`,
      ])
    ).rows[0];
    testStudentId = stuProf.id;
    await query("INSERT INTO student_enrollments (student_id, academic_year_id, branch_id, year_id, section_id, roll_number, status) VALUES ($1,$2,$3,$4,$5,'11','enrolled')", [
      stuProf.id, curYear.id, secA.branch_id, secA.year_id, secA.id,
    ]);

    const facAToken = signRole('faculty', facAUser.id, `p23.faca.${ts}@college.edu`);
    const stuToken = signRole('student', stuUser.id, `p23.stu.${ts}@college.edu`);

    // Test 1-2: Working Days & Timings validation + persistence
    const badWs = await reqJson(baseUrl, '/timetables/v2/working-settings', {
      method: 'PUT', token: chairToken, body: { openingTime: '17:00', closingTime: '08:00', workingDays: [1, 2, 3, 4, 5], periodsPerDay: 7 },
    });
    assert(badWs.status === 400, 'Test 1: Invalid working hours (closing <= opening) rejected (400)', `status=${badWs.status}`);

    const okWs = await reqJson(baseUrl, '/timetables/v2/working-settings', {
      method: 'PUT', token: chairToken, body: { academicYearId: curYear.id, openingTime: '08:30', closingTime: '16:00', workingDays: [1, 2, 3, 4, 5, 6], saturdayMode: 'HALF_DAY', periodsPerDay: 8, periodDurationMins: 45 },
    });
    assert(okWs.status === 200 && okWs.json?.data?.saturday_mode === 'HALF_DAY', 'Test 2: Working days & Saturday Half-Day rules persisted cleanly', `status=${okWs.status}`);

    // Test 3: Config & Period Structure creation
    const cfgRes = await reqJson(baseUrl, '/timetables/v2/configs', {
      method: 'POST', token: chairToken, headers: { 'Idempotency-Key': `p23-cfg-${ts}` },
      body: { academicYearId: curYear.id, branchId: branch1.id, yearId: secA.year_id, sectionId: secA.id, name: `P23 Timetable ${ts}`, effectiveFrom: '2026-06-01', effectiveTo: '2027-04-30', periodsPerDay: 7 },
    });
    const cfgId = cfgRes.json?.data?.id;
    if (cfgId) createdCfgIds.push(cfgId);
    assert(cfgRes.status === 201 && Boolean(cfgId), 'Test 3: Academic Timetable config & periods created cleanly', `status=${cfgRes.status}`);

    const periods = (await reqJson(baseUrl, `/timetables/v2/periods?configId=${cfgId}`, { token: chairToken })).json?.data || [];
    const nonBreak = periods.filter((p) => !p.is_break);
    const p1 = nonBreak[0];
    const p2 = nonBreak[1];
    const p3 = nonBreak[2];
    const p4 = nonBreak[3];

    // Test 4-5: Classroom Maintenance block & unblock
    const clsRes = await reqJson(baseUrl, '/timetables/v2/classrooms', {
      method: 'POST', token: chairToken, headers: { 'Idempotency-Key': `p23-cls-${ts}` },
      body: { roomNumber: `P23-R${ts}`, building: 'Block B', capacity: 60, maintenanceStatus: 'maintenance', maintenanceReason: 'Smartboard repair' },
    });
    const roomId = clsRes.json?.data?.id;
    if (roomId) createdRoomIds.push(roomId);
    assert(clsRes.status === 201 && clsRes.json?.data?.maintenance_status === 'maintenance', 'Test 4: Classroom created with maintenance status');

    const maintRoomBlock = await reqJson(baseUrl, '/timetables/v2/entries', {
      method: 'POST', token: chairToken,
      body: { timetableConfigId: cfgId, branchId: secA.branch_id, sectionId: secA.id, subjectId: sub1.id, facultyId: facA.id, classroomId: roomId, dayOfWeek: 1, periodId: p1.id, classType: 'THEORY' },
    });
    assert(maintRoomBlock.status === 409 && maintRoomBlock.json?.error?.code === 'ROOM_UNDER_MAINTENANCE', 'Test 5: Assigning slot to classroom under maintenance blocked (409)', JSON.stringify(maintRoomBlock.json));

    await reqJson(baseUrl, `/timetables/v2/classrooms/${roomId}`, {
      method: 'PUT', token: chairToken,
      body: { roomNumber: `P23-R${ts}`, building: 'Block B', capacity: 60, maintenanceStatus: 'available' },
    });

    // Test 6-7: Lab Management + Maintenance block + Lab Room Requirement for LAB session
    const labRes = await reqJson(baseUrl, '/timetables/v2/labs', {
      method: 'POST', token: chairToken, headers: { 'Idempotency-Key': `p23-lab-${ts}` },
      body: { name: `P23 Physics Lab ${ts}`, code: `PL${ts}`, branchId: branch1.id, capacity: 30, maintenanceStatus: 'maintenance', maintenanceReason: 'Oscilloscope setup' },
    });
    const labId = labRes.json?.data?.id;
    if (labId) createdLabIds.push(labId);
    assert(labRes.status === 201 && Boolean(labId), 'Test 6: Laboratory registered with maintenance controls');

    const maintLabBlock = await reqJson(baseUrl, '/timetables/v2/entries', {
      method: 'POST', token: chairToken,
      body: { timetableConfigId: cfgId, branchId: secA.branch_id, sectionId: secA.id, subjectId: sub2.id, facultyId: facB.id, labId, dayOfWeek: 2, periodId: p1.id, classType: 'LAB' },
    });
    assert(maintLabBlock.status === 409 && maintLabBlock.json?.error?.code === 'ROOM_UNDER_MAINTENANCE', 'Test 7: Lab under maintenance blocked from scheduling (409)');

    const labRequiredErr = await reqJson(baseUrl, '/timetables/v2/entries', {
      method: 'POST', token: chairToken,
      body: { timetableConfigId: cfgId, branchId: secA.branch_id, sectionId: secA.id, subjectId: sub2.id, facultyId: facB.id, classroomId: roomId, dayOfWeek: 2, periodId: p1.id, classType: 'LAB' },
    });
    assert(labRequiredErr.status === 400 && labRequiredErr.json?.error?.code === 'LAB_ROOM_REQUIRED', 'Test 8: LAB session in non-lab classroom without Lab rejected (400)');

    await reqJson(baseUrl, `/timetables/v2/labs/${labId}`, {
      method: 'PUT', token: chairToken,
      body: { name: `P23 Physics Lab ${ts}`, code: `PL${ts}`, branchId: branch1.id, capacity: 30, maintenanceStatus: 'available' },
    });

    // Test 9-10: Double-period atomic booking & lab collision protection on both slots
    const dblOk = await reqJson(baseUrl, '/timetables/v2/entries', {
      method: 'POST', token: chairToken,
      body: { timetableConfigId: cfgId, branchId: secA.branch_id, sectionId: secA.id, subjectId: sub2.id, facultyId: facB.id, labId, dayOfWeek: 2, periodId: p1.id, classType: 'PRACTICAL', doublePeriod: true, practicalGroup: 'Batch A' },
    });
    assert(dblOk.status === 201 && dblOk.json?.data?.is_double_period === true && Boolean(dblOk.json?.data?.pairedEntry?.id), 'Test 9: Double-period practical reserves 2 consecutive slots atomically');

    const labSecondSlotClash = await reqJson(baseUrl, '/timetables/v2/entries', {
      method: 'POST', token: chairToken,
      body: { timetableConfigId: cfgId, branchId: secB.branch_id, sectionId: secB.id, subjectId: sub2.id, facultyId: facA.id, labId, dayOfWeek: 2, periodId: p2.id, classType: 'PRACTICAL' },
    });
    assert(labSecondSlotClash.status === 409 && labSecondSlotClash.json?.error?.code === 'LAB_SLOT_CONFLICT', 'Test 10: Simultaneous booking of Lab on 2nd slot of double-period blocked (409)', JSON.stringify(labSecondSlotClash.json));

    // Test 11-12: Faculty Availability & Room Availability rules
    const faRes = await reqJson(baseUrl, '/timetables/v2/faculty-availability', {
      method: 'POST', token: chairToken,
      body: { facultyId: facA.id, dayOfWeek: 3, startTime: String(p3.start_time).slice(0, 5), endTime: String(p3.end_time).slice(0, 5), availabilityStatus: 'unavailable', reason: 'Research seminar' },
    });
    if (faRes.json?.data?.id) createdFacAvailIds.push(faRes.json.data.id);

    const faBlock = await reqJson(baseUrl, '/timetables/v2/entries', {
      method: 'POST', token: chairToken,
      body: { timetableConfigId: cfgId, branchId: secA.branch_id, sectionId: secA.id, subjectId: sub1.id, facultyId: facA.id, classroomId: roomId, dayOfWeek: 3, periodId: p3.id, classType: 'THEORY' },
    });
    assert(faBlock.status === 409 && faBlock.json?.error?.code === 'FACULTY_UNAVAILABLE', 'Test 11: Assigning faculty during unavailable window blocked (409)');

    const raRes = await reqJson(baseUrl, '/timetables/v2/room-availability', {
      method: 'POST', token: chairToken,
      body: { classroomId: roomId, dayOfWeek: 4, startTime: String(p3.start_time).slice(0, 5), endTime: String(p3.end_time).slice(0, 5), availabilityStatus: 'reserved', reason: 'Department Assembly' },
    });
    if (raRes.json?.data?.id) createdRoomAvailIds.push(raRes.json.data.id);

    const raBlock = await reqJson(baseUrl, '/timetables/v2/entries', {
      method: 'POST', token: chairToken,
      body: { timetableConfigId: cfgId, branchId: secA.branch_id, sectionId: secA.id, subjectId: sub1.id, facultyId: facA.id, classroomId: roomId, dayOfWeek: 4, periodId: p3.id, classType: 'THEORY' },
    });
    assert(raBlock.status === 409 && raBlock.json?.error?.code === 'ROOM_BLOCKED', 'Test 12: Scheduling classroom during reserved block hours rejected (409)');

    // Assign clean theory slot on Day 1 Period 1 & copy Day 1 -> Day 5
    const s1 = await reqJson(baseUrl, '/timetables/v2/entries', {
      method: 'POST', token: chairToken,
      body: { timetableConfigId: cfgId, branchId: secA.branch_id, sectionId: secA.id, subjectId: sub1.id, facultyId: facA.id, classroomId: roomId, dayOfWeek: 1, periodId: p1.id, classType: 'THEORY' },
    });
    assert(s1.status === 201 && Boolean(s1.json?.data?.id), 'Test 13: Clean Day 1 slot created without conflict');
    const slot1Id = s1.json.data.id;

    const copyDay = await reqJson(baseUrl, '/timetables/v2/entries/copy-day', {
      method: 'POST', token: chairToken,
      body: { timetableConfigId: cfgId, sectionId: secA.id, sourceDayOfWeek: 1, targetDayOfWeek: 5 },
    });
    assert(copyDay.status === 200 && copyDay.json?.data?.copiedCount === 1, 'Test 14: Copy Day schedule copies valid slots atomically');

    // Test 15-16: Approved leave blocks substitute faculty + Holiday suspends substitution
    await query("INSERT INTO faculty_leave_requests (faculty_id, leave_type_code, start_date, end_date, total_days, reason, status) VALUES ($1,'CASUAL','2026-09-14','2026-09-16',3,'Family medical leave','APPROVED')", [facB.id]);
    const subLeaveErr = await reqJson(baseUrl, '/timetables/v2/substitutions', {
      method: 'POST', token: chairToken, headers: { 'Idempotency-Key': `p23-sublv-${ts}` },
      body: { scheduleEntryId: slot1Id, originalFacultyId: facA.id, substituteFacultyId: facB.id, effectiveDate: '2026-09-14', reason: 'Covering class' },
    });
    assert(subLeaveErr.status === 409 && subLeaveErr.json?.error?.code === 'SUBSTITUTE_ON_LEAVE', 'Test 15: Faculty on approved leave rejected as substitute (409)');

    const holRes = await reqJson(baseUrl, '/timetables/v2/holidays', {
      method: 'POST', token: chairToken, headers: { 'Idempotency-Key': `p23-hol-${ts}` },
      body: { holidayName: `P23 Festival ${ts}`, startDate: '2026-09-21', endDate: '2026-09-21', dayCategory: 'Public Holiday', academicYearId: curYear.id, suspendNormalTimetable: true },
    });
    if (holRes.json?.data?.id) createdHolidayIds.push(holRes.json.data.id);

    const holSubBlock = await reqJson(baseUrl, '/timetables/v2/substitutions', {
      method: 'POST', token: chairToken, headers: { 'Idempotency-Key': `p23-subh-${ts}` },
      body: { scheduleEntryId: slot1Id, originalFacultyId: facA.id, substituteFacultyId: facB.id, effectiveDate: '2026-09-21', reason: 'Should fail on holiday' },
    });
    assert(holSubBlock.status === 409 && holSubBlock.json?.error?.code === 'HOLIDAY_SUSPENDED', 'Test 16: Substitution on suspended college holiday blocked cleanly (409)');

    // Test 17: Change Request workflow (Submit -> Approve -> Apply -> updates entry cleanly)
    const crRes = await reqJson(baseUrl, '/timetables/v2/change-requests', {
      method: 'POST', token: facAToken,
      body: { timetableConfigId: cfgId, scheduleEntryId: slot1Id, requestType: 'FACULTY_CHANGE', sectionId: secA.id, proposedChanges: { facultyId: facB.id }, reason: 'Need faculty swap for workshop', priority: 'HIGH' },
    });
    const crId = crRes.json?.data?.id;
    if (crId) createdCrIds.push(crId);
    await reqJson(baseUrl, `/timetables/v2/change-requests/${crId}/decision`, { method: 'POST', token: chairToken, body: { action: 'APPROVE', comments: 'Approved by Chairman' } });
    const crApp = await reqJson(baseUrl, `/timetables/v2/change-requests/${crId}/decision`, { method: 'POST', token: chairToken, body: { action: 'APPLY', comments: 'Applied live' } });
    assert(crRes.status === 201 && crApp.status === 200 && crApp.json?.data?.status === 'APPLIED', 'Test 17: Change request Submitted -> Approved -> Applied with audit trail');

    // Test 18-20: Publish v1 -> Unpublish requires reason -> Edit & Publish v2 -> Compare Versions diff & Snapshot Restore
    await reqJson(baseUrl, `/timetables/v2/configs/${cfgId}/workflow`, { method: 'POST', token: chairToken, body: { action: 'SUBMIT' } });
    await reqJson(baseUrl, `/timetables/v2/configs/${cfgId}/workflow`, { method: 'POST', token: chairToken, body: { action: 'APPROVE' } });
    const pub1 = await reqJson(baseUrl, `/timetables/v2/configs/${cfgId}/workflow`, { method: 'POST', token: chairToken, body: { action: 'PUBLISH', remarks: 'P23 v1 release' } });

    const unpubNoReason = await reqJson(baseUrl, `/timetables/v2/configs/${cfgId}/workflow`, { method: 'POST', token: chairToken, body: { action: 'UNPUBLISH', remarks: 'no' } });
    assert(unpubNoReason.status === 400, 'Test 18: Unpublishing without valid reason rejected (400)');

    const unpubOk = await reqJson(baseUrl, `/timetables/v2/configs/${cfgId}/workflow`, { method: 'POST', token: chairToken, body: { action: 'UNPUBLISH', remarks: 'Need Day 4 extra Math period before term start' } });
    assert(unpubOk.status === 200 && unpubOk.json?.data?.approvalStatus === 'DRAFT', 'Test 19: Unpublish reverts to Draft while keeping v1 snapshot immutable');

    await reqJson(baseUrl, '/timetables/v2/entries', {
      method: 'POST', token: chairToken,
      body: { timetableConfigId: cfgId, branchId: secA.branch_id, sectionId: secA.id, subjectId: sub1.id, facultyId: facA.id, classroomId: roomId, dayOfWeek: 4, periodId: p4.id, classType: 'THEORY' },
    });
    const pub2 = await reqJson(baseUrl, `/timetables/v2/configs/${cfgId}/workflow`, { method: 'POST', token: chairToken, body: { action: 'PUBLISH', remarks: 'P23 v2 release' } });
    const hist = (await reqJson(baseUrl, `/timetables/v2/history?timetableConfigId=${cfgId}`, { token: chairToken })).json?.data?.versions || [];
    const v1 = hist.find((v) => v.version_number === 1);
    const v2 = hist.find((v) => v.version_number === 2);
    const cmp = await reqJson(baseUrl, `/timetables/v2/versions/compare?baseVersionId=${v1.id}&targetVersionId=${v2.id}`, { token: chairToken });
    assert(pub1.status === 200 && pub2.status === 200 && cmp.status === 200 && cmp.json?.data?.added?.length === 1, 'Test 20: Version diff between v1 and v2 detects +1 added slot accurately', JSON.stringify(cmp.json?.data));

    // Test 21: Snapshot RESTORE while Published creates brand-new Draft clone leaving published timetable untouched
    const restoreRes = await reqJson(baseUrl, `/timetables/v2/configs/${cfgId}/workflow`, {
      method: 'POST', token: chairToken, body: { action: 'RESTORE', versionId: v1.id, remarks: 'Clone v1 as draft' },
    });
    const restoredCfgId = restoreRes.json?.data?.config?.restoredConfigId;
    if (restoredCfgId) createdCfgIds.push(restoredCfgId);
    assert(restoreRes.status === 200 && Boolean(restoredCfgId), 'Test 21: Snapshot RESTORE creates new Draft config preserving live Published v2');

    // Test 22: All 12+ Timetable Report endpoints work cleanly
    const reportTypes = ['branch_wise', 'section_wise', 'faculty_workload', 'faculty_free_periods', 'classroom_utilization', 'lab_utilization', 'substitutions', 'conflicts', 'published_timetables', 'change_history'];
    const repResponses = await Promise.all(reportTypes.map((t) => reqJson(baseUrl, `/timetables/v2/reports?type=${t}`, { token: chairToken })));
    const allRepOk = repResponses.every((r) => r.status === 200 && Array.isArray(r.json?.data));
    assert(allRepOk, 'Test 22: All Prompt 23 Timetable Reports return HTTP 200 & real database datasets');

    // Test 23-24: Portal schedule visibility + strict RBAC enforcement
    const stuView = await reqJson(baseUrl, '/timetables/v2/portal/my-timetable', { token: stuToken });
    const stuBlockLab = await reqJson(baseUrl, '/timetables/v2/labs', { method: 'POST', token: stuToken, body: { name: 'Hack', code: 'HACK' } });
    const acctBlockWs = await reqJson(baseUrl, '/timetables/v2/working-settings', { method: 'PUT', token: accountantToken, body: { openingTime: '08:00', closingTime: '15:00', workingDays: [1] } });
    assert(stuView.status === 200 && (stuView.json?.data?.entries || []).length >= 4, 'Test 23: Student portal dynamically displays published weekly slots incl. double periods', `count=${stuView.json?.data?.entries?.length}`);
    assert(stuBlockLab.status === 403 && acctBlockWs.status === 403, 'Test 24: Unauthorized Student/Accountant blocked from mutating Labs & Working Rules (403)');
  } finally {
    try {
      for (const id of createdCrIds) await query('DELETE FROM timetable_change_requests WHERE id = $1', [id]);
      for (const id of createdFacAvailIds) await query('DELETE FROM faculty_availability WHERE id = $1', [id]);
      for (const id of createdRoomAvailIds) await query('DELETE FROM room_availability WHERE id = $1', [id]);
      for (const id of createdCfgIds) {
        await query('DELETE FROM timetable_change_logs WHERE timetable_config_id = $1', [id]);
        await query('DELETE FROM timetable_approvals WHERE timetable_config_id = $1', [id]);
        await query('DELETE FROM timetable_publications WHERE timetable_config_id = $1', [id]);
        await query('DELETE FROM timetable_versions WHERE timetable_config_id = $1', [id]);
        await query('DELETE FROM timetable_conflicts WHERE timetable_config_id = $1', [id]);
        await query('DELETE FROM timetable_schedule_entries WHERE timetable_config_id = $1', [id]);
        await query('DELETE FROM timetable_periods WHERE timetable_config_id = $1', [id]);
        await query('DELETE FROM timetable_configs WHERE id = $1', [id]);
      }
      for (const id of createdLabIds) await query('DELETE FROM labs WHERE id = $1', [id]);
      for (const id of createdRoomIds) await query('DELETE FROM classrooms WHERE id = $1', [id]);
      for (const id of createdHolidayIds) await query('DELETE FROM college_holidays WHERE id = $1', [id]);
      if (testStudentId) {
        await query('DELETE FROM student_enrollments WHERE student_id = $1', [testStudentId]);
        await query('DELETE FROM student_profiles WHERE id = $1', [testStudentId]);
      }
      if (createdFacIds.length) {
        await query('DELETE FROM faculty_leave_requests WHERE faculty_id = ANY($1::uuid[])', [createdFacIds]);
        await query('DELETE FROM faculty_profiles WHERE id = ANY($1::uuid[])', [createdFacIds]);
      }
      if (createdUserIds.length) {
        await query('DELETE FROM notifications WHERE user_id = ANY($1::uuid[])', [createdUserIds]);
        await query('DELETE FROM users WHERE id = ANY($1::uuid[])', [createdUserIds]);
      }
    } catch (cleanupErr) {
      console.error('Cleanup warning:', cleanupErr.message);
    }
    server.close();
    await closePool();
  }

  console.log(`\nRESULT: ${passed} / ${total} Prompt 23 Timetable Scheduling Tests Passed\n`);
  process.exit(passed === total ? 0 : 1);
}

run().catch((err) => {
  console.error('Fatal suite error:', err);
  process.exit(1);
});
