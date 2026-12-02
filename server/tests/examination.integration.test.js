/**
 * Complete Examination & Marks Management System (Prompt 10)
 * Live PostgreSQL, Overlap Guards, Attendance Eligibility, RBAC Marks Approval,
 * Result Calculation Engine, Portal Security & E2E Test Suite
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
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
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
  console.log('  Examination & Marks Management (Prompt 10) — Live E2E Suite');
  console.log('====================================================================\n');

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  const ts = Date.now().toString().slice(-6);
  const createdUserIds = [];
  const createdFacIds = [];
  const createdStuIds = [];
  let createdParentId = null;
  let testCatId = null;
  let testExamId = null;
  let testRoomId = null;
  let testSchemeId = null;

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

    // 1. Reference metadata & dashboard overview
    const refsRes = await reqJson(baseUrl, '/examinations/v2/reference-options', { token: chairToken });
    assert(refsRes.status === 200 && refsRes.json?.data?.branches?.length > 0, 'Reference metadata loaded', `status=${refsRes.status}`);
    const refs = refsRes.json?.data || {};
    const curYear = refs.academicYears.find((y) => y.is_current) || refs.academicYears[0];
    const branch1 = refs.branches[0];
    const secA = refs.sections.find((s) => Number(s.branch_id) === Number(branch1.id)) || refs.sections[0];
    const branchSubs = refs.subjects.filter((sub) => Number(sub.branch_id) === Number(secA.branch_id));
    const sub1 = branchSubs[0] || refs.subjects[0];
    const sub2 = branchSubs[1] || refs.subjects.find((s) => s.id !== sub1.id) || sub1;

    const ovRes = await reqJson(baseUrl, '/examinations/v2/overview', { token: chairToken });
    assert(ovRes.status === 200 && ovRes.json?.data?.cards !== undefined, 'Overview KPI & chart dashboard loaded', `status=${ovRes.status}`);

    // 2. Seed isolated Faculty A (assigned), Faculty B (unassigned), Student S1 (>=80% attendance), Student S2 (0% attendance), Parent P1
    const rolesRes = await query("SELECT id, LOWER(name) AS name FROM roles WHERE LOWER(name) IN ('faculty','student','parent')");
    const roleMap = new Map(rolesRes.rows.map((r) => [r.name, r.id]));
    const pwHash = await bcrypt.hash('Test@12345', 10);

    const insertUser = async (prefix, roleName) => {
      const u = (
        await query(
          `INSERT INTO users (email, password_hash, role_id, is_active)
           VALUES ($1,$2,$3,TRUE) RETURNING id, email`,
          [`${prefix}_${ts}@test.edu`, pwHash, roleMap.get(roleName)]
        )
      ).rows[0];
      createdUserIds.push(u.id);
      return u;
    };

    const [uFacA, uFacB, uStu1, uStu2, uPar] = await Promise.all([
      insertUser('ex_faca', 'faculty'),
      insertUser('ex_facb', 'faculty'),
      insertUser('ex_stu1', 'student'),
      insertUser('ex_stu2', 'student'),
      insertUser('ex_par1', 'parent'),
    ]);

    const [facA, facB] = await Promise.all([
      query(`INSERT INTO faculty_profiles (user_id, employee_code, first_name, last_name, contact_phone, official_email, is_active, is_deleted) VALUES ($1,$2,'Exam','FacA','9848091001',$3,TRUE,FALSE) RETURNING id`, [uFacA.id, `EFAC_A_${ts}`, uFacA.email]),
      query(`INSERT INTO faculty_profiles (user_id, employee_code, first_name, last_name, contact_phone, official_email, is_active, is_deleted) VALUES ($1,$2,'Exam','FacB','9848091002',$3,TRUE,FALSE) RETURNING id`, [uFacB.id, `EFAC_B_${ts}`, uFacB.email]),
    ]);
    createdFacIds.push(facA.rows[0].id, facB.rows[0].id);

    const stu1 = (
      await query(
        `INSERT INTO student_profiles (user_id, admission_number, first_name, last_name, date_of_birth, gender, primary_phone, status, is_deleted)
         VALUES ($1,$2,'Eligible','Scholar','2008-05-15','Male','9848092001','Active',FALSE) RETURNING id`,
        [uStu1.id, `ESTU1_${ts}`]
      )
    ).rows[0];
    const stu2 = (
      await query(
        `INSERT INTO student_profiles (user_id, admission_number, first_name, last_name, date_of_birth, gender, primary_phone, status, is_deleted)
         VALUES ($1,$2,'Shortage','Student','2008-06-20','Female','9848092002','Active',FALSE) RETURNING id`,
        [uStu2.id, `ESTU2_${ts}`]
      )
    ).rows[0];
    createdStuIds.push(stu1.id, stu2.id);

    const parentRow = (
      await query(
        `INSERT INTO parent_profiles (user_id, father_name, father_phone) VALUES ($1,'Exam Parent','9876543210') RETURNING id`,
        [uPar.id]
      )
    ).rows[0];
    createdParentId = parentRow.id;
    await query('INSERT INTO parent_student_links (parent_id, student_id, relationship_type, is_primary_contact) VALUES ($1,$2,\'father\',TRUE)', [createdParentId, stu1.id]);

    const yId = secA.year_id || 1;
    const [enr1, enr2] = await Promise.all([
      query(
        `INSERT INTO student_enrollments (student_id, academic_year_id, branch_id, year_id, section_id, roll_number, status)
         VALUES ($1,$2,$3,$4,$5,$6,'enrolled') RETURNING id`,
        [stu1.id, curYear.id, secA.branch_id, yId, secA.id, `R1_${ts}`]
      ),
      query(
        `INSERT INTO student_enrollments (student_id, academic_year_id, branch_id, year_id, section_id, roll_number, status)
         VALUES ($1,$2,$3,$4,$5,$6,'enrolled') RETURNING id`,
        [stu2.id, curYear.id, secA.branch_id, yId, secA.id, `R2_${ts}`]
      ),
    ]);

    // Attendance records: stu1 = 4/4 Present (100%), stu2 = 4/4 Absent (0%) to verify real attendance threshold gating
    const attSessions = [];
    const dayOffsetBase = 120 + (Number(ts.slice(-3)) % 180);
    for (let d = 1; d <= 4; d++) {
      const ses = (
        await query(
          `INSERT INTO attendance_sessions (academic_year_id, branch_id, year_id, section_id, session_date, session_period, session_type, approval_status)
           VALUES ($1,$2,$3,$4,CURRENT_DATE - $5::int,$6,'daily','APPROVED') RETURNING id`,
          [curYear.id, secA.branch_id, yId, secA.id, dayOffsetBase + d, d]
        )
      ).rows[0];
      attSessions.push(ses.id);
      await query(
        "INSERT INTO attendance_records (session_id, student_id, enrollment_id, status) VALUES ($1,$2,$4,'Present'), ($1,$3,$5,'Absent')",
        [ses.id, stu1.id, stu2.id, enr1.rows[0].id, enr2.rows[0].id]
      );
    }

    const facAToken = signRole('faculty', uFacA.id, uFacA.email);
    const facBToken = signRole('faculty', uFacB.id, uFacB.email);
    const stu1Token = signRole('student', uStu1.id, uStu1.email);
    const stu2Token = signRole('student', uStu2.id, uStu2.email);
    const parToken = signRole('parent', uPar.id, uPar.email);

    // 3. Test Category + Duplicate Prevention
    const catCreate = await reqJson(baseUrl, '/examinations/v2/categories', {
      method: 'POST',
      token: chairToken,
      body: { name: `Test MidTerm ${ts}`, code: `TMT_${ts}`, defaultMaxMarks: 100, defaultPassingMarks: 35, categoryType: 'theory' },
    });
    assert(catCreate.status === 201 && catCreate.json?.data?.id, 'Exam category created', `status=${catCreate.status}`);
    testCatId = catCreate.json?.data?.id;

    const catDup = await reqJson(baseUrl, '/examinations/v2/categories', {
      method: 'POST',
      token: chairToken,
      body: { name: `Test MidTerm ${ts}`, code: `TMT_${ts}`, defaultMaxMarks: 100, defaultPassingMarks: 35, categoryType: 'theory' },
    });
    assert(catDup.status === 409, 'Duplicate exam category code rejected (409)', `status=${catDup.status}`);

    // 4. Create Examination + Invalid Dates Guard
    const badDatesExam = await reqJson(baseUrl, '/examinations/v2/exams', {
      method: 'POST',
      token: chairToken,
      body: { title: `Bad Dates ${ts}`, academicYearId: curYear.id, startDate: '2026-10-20', endDate: '2026-10-10' },
    });
    assert(badDatesExam.status === 400, 'Examination with endDate < startDate rejected (400)', `status=${badDatesExam.status}`);

    const exCreate = await reqJson(baseUrl, '/examinations/v2/exams', {
      method: 'POST',
      token: chairToken,
      body: {
        title: `Pre-Final Live Exam ${ts}`,
        academicYearId: curYear.id,
        branchId: secA.branch_id,
        categoryId: testCatId,
        examType: 'midterm',
        startDate: '2026-11-10',
        endDate: '2026-11-20',
        maxMarks: 100,
        passingMarks: 35,
        requireAttendanceEligibility: true,
        minAttendancePercentage: 75,
        status: 'Scheduled',
      },
    });
    assert(exCreate.status === 201 && exCreate.json?.data?.id, 'Examination created cleanly', `status=${exCreate.status}`);
    testExamId = exCreate.json?.data?.id;

    // 5. Classroom + Schedule Management + Conflict Detection
    const rmRes = await query(
      `INSERT INTO classrooms (room_number, classroom_name, building, room_type, capacity, is_active)
       VALUES ($1,$2,'Exam Block','classroom',60,TRUE) RETURNING id`,
      [`EXR-${ts}`, `Exam Hall ${ts}`]
    );
    testRoomId = rmRes.rows[0].id;

    const sch1 = await reqJson(baseUrl, '/examinations/v2/schedule', {
      method: 'POST',
      token: chairToken,
      body: {
        examinationId: testExamId,
        subjectId: sub1.id,
        branchId: secA.branch_id,
        yearId: yId,
        sectionId: secA.id,
        facultyId: facA.rows[0].id,
        examinerId: facA.rows[0].id,
        classroomId: testRoomId,
        examDate: '2026-11-12',
        startTime: '09:30',
        endTime: '12:30',
        maximumMarks: 100,
        passingMarks: 35,
        examinationMode: 'theory',
      },
    });
    assert(sch1.status === 201 && sch1.json?.data?.id, 'Exam schedule entry 1 created cleanly', `status=${sch1.status}`);
    const sched1Id = sch1.json?.data?.id;

    // Duplicate subject in same branch/section guard
    const schDupSub = await reqJson(baseUrl, '/examinations/v2/schedule', {
      method: 'POST',
      token: chairToken,
      body: {
        examinationId: testExamId,
        subjectId: sub1.id,
        branchId: secA.branch_id,
        yearId: yId,
        sectionId: secA.id,
        examDate: '2026-11-13',
        startTime: '09:30',
        endTime: '12:30',
        maximumMarks: 100,
        passingMarks: 35,
      },
    });
    assert(schDupSub.status === 409, 'Duplicate subject in same exam/branch/section rejected (409)', `status=${schDupSub.status}`);

    // Section overlapping time slot on same date guard
    const schOverlap = await reqJson(baseUrl, '/examinations/v2/schedule', {
      method: 'POST',
      token: chairToken,
      body: {
        examinationId: testExamId,
        subjectId: sub2.id,
        branchId: secA.branch_id,
        yearId: yId,
        sectionId: secA.id,
        facultyId: facA.rows[0].id,
        classroomId: testRoomId,
        examDate: '2026-11-12',
        startTime: '11:00',
        endTime: '13:30',
        maximumMarks: 100,
        passingMarks: 35,
      },
    });
    assert(schOverlap.status === 409, 'Overlapping exam slot for same section rejected (409)', `status=${schOverlap.status}`);

    // Valid non-overlapping schedule 2
    const sch2 = await reqJson(baseUrl, '/examinations/v2/schedule', {
      method: 'POST',
      token: chairToken,
      body: {
        examinationId: testExamId,
        subjectId: sub2.id,
        branchId: secA.branch_id,
        yearId: yId,
        sectionId: secA.id,
        facultyId: facA.rows[0].id,
        examinerId: facA.rows[0].id,
        classroomId: testRoomId,
        examDate: '2026-11-15',
        startTime: '09:30',
        endTime: '12:30',
        maximumMarks: 100,
        passingMarks: 35,
        examinationMode: 'theory',
      },
    });
    assert(sch2.status === 201 && sch2.json?.data?.id, 'Exam schedule entry 2 created cleanly', `status=${sch2.status}`);
    const sched2Id = sch2.json?.data?.id;

    // Publish schedule
    const pubSch = await reqJson(baseUrl, `/examinations/v2/exams/${testExamId}/publish-schedule`, { method: 'POST', token: chairToken });
    assert(pubSch.status === 200 && pubSch.json?.data?.schedule_published === true, 'Exam timetable published', `status=${pubSch.status}`);

    // 6. Attendance-Gated Registration & Hall Ticket Issuance
    const regAuto = await reqJson(baseUrl, '/examinations/v2/registrations', {
      method: 'POST',
      token: chairToken,
      body: { examinationId: testExamId, mode: 'AUTO_ELIGIBLE', branchId: secA.branch_id, sectionId: secA.id },
    });
    assert(regAuto.status === 201 && regAuto.json?.data?.registeredCount >= 1, 'Attendance-linked auto registration executed', `status=${regAuto.status}`);

    const regListRes = await reqJson(baseUrl, `/examinations/v2/registrations?examinationId=${testExamId}`, { token: chairToken });
    const regRows = regListRes.json?.data || [];
    const s1Reg = regRows.find((r) => r.student_id === stu1.id);
    const s2Reg = regRows.find((r) => r.student_id === stu2.id);
    assert(s1Reg?.eligibility_status === 'eligible' && s1Reg?.registration_status === 'registered', 'High-attendance student automatically marked eligible', `elig=${s1Reg?.eligibility_status}`);
    assert(s2Reg?.eligibility_status === 'ineligible' && s2Reg?.registration_status === 'pending', 'Low-attendance student blocked from auto eligibility', `elig=${s2Reg?.eligibility_status}`);

    const htBlocked = await reqJson(baseUrl, `/examinations/v2/exams/${testExamId}/hall-tickets`, {
      method: 'POST',
      token: chairToken,
      body: { studentId: stu2.id },
    });
    assert(htBlocked.status === 400, 'Hall ticket denied for ineligible student (400)', `status=${htBlocked.status}`);

    const htOk = await reqJson(baseUrl, `/examinations/v2/exams/${testExamId}/hall-tickets`, {
      method: 'POST',
      token: chairToken,
      body: {},
    });
    assert(htOk.status === 201 && Array.isArray(htOk.json?.data) && htOk.json.data.length >= 1, 'Hall tickets generated cleanly for eligible students', `status=${htOk.status}`);

    const stuHt = await reqJson(baseUrl, `/examinations/v2/my/hall-ticket/${testExamId}`, { token: stu1Token });
    assert(stuHt.status === 200 && stuHt.json?.data?.hall_ticket_number?.startsWith('HT-'), 'Student retrieves own verified hall ticket', `num=${stuHt.json?.data?.hall_ticket_number}`);

    // 7. Separate Exam Attendance
    const exAttRes = await reqJson(baseUrl, '/examinations/v2/exam-attendance', {
      method: 'POST',
      token: facAToken,
      body: {
        examinationSubjectId: sched1Id,
        records: [{ studentId: stu1.id, attendanceStatus: 'present', answerSheetStatus: 'collected' }],
      },
    });
    assert(exAttRes.status === 201 && exAttRes.json?.data?.records?.length === 1, 'Distinct exam-day attendance saved cleanly', `status=${exAttRes.status}`);

    // 8. Faculty Assignment Enforcement & Marks Validation
    const unauthMarks = await reqJson(baseUrl, '/examinations/v2/marks', {
      method: 'POST',
      token: facBToken,
      body: { examinationId: testExamId, examinationSubjectId: sched1Id, entries: [{ studentId: stu1.id, marksStatus: 'present', marksObtained: 80 }] },
    });
    assert(unauthMarks.status === 403, 'Unassigned faculty rejected from entering marks (403)', `status=${unauthMarks.status}`);

    const overMaxMarks = await reqJson(baseUrl, '/examinations/v2/marks', {
      method: 'POST',
      token: facAToken,
      body: { examinationId: testExamId, examinationSubjectId: sched1Id, entries: [{ studentId: stu1.id, marksStatus: 'present', marksObtained: 150 }] },
    });
    assert(overMaxMarks.status === 400, 'Marks exceeding subject max rejected (400)', `status=${overMaxMarks.status}`);

    const unregStuMarks = await reqJson(baseUrl, '/examinations/v2/marks', {
      method: 'POST',
      token: facAToken,
      body: { examinationId: testExamId, examinationSubjectId: sched1Id, entries: [{ studentId: stu2.id, marksStatus: 'present', marksObtained: 50 }] },
    });
    assert(unregStuMarks.status === 400, 'Marks for unregistered student rejected (400)', `status=${unregStuMarks.status}`);

    const impVal = await reqJson(baseUrl, '/examinations/v2/marks/validate-import', {
      method: 'POST',
      token: facAToken,
      body: { examinationId: testExamId, examinationSubjectId: sched1Id, rows: [{ admissionNumber: `ESTU1_${ts}`, marksObtained: 92 }, { admissionNumber: `ESTU2_${ts}`, marksObtained: 140 }] },
    });
    assert(impVal.status === 200 && impVal.json?.data?.validCount === 1 && impVal.json?.data?.invalidCount === 1, 'Bulk marks import dry-run validation distinguishes valid vs invalid rows', JSON.stringify(impVal.json));

    // Assigned Faculty A submits Subject 1 marks (92/100)
    const saveSub1 = await reqJson(baseUrl, '/examinations/v2/marks', {
      method: 'POST',
      token: facAToken,
      body: {
        examinationId: testExamId,
        examinationSubjectId: sched1Id,
        submitForVerification: true,
        entries: [{ studentId: stu1.id, marksStatus: 'present', marksObtained: 92 }],
      },
    });
    assert(saveSub1.status === 201 && saveSub1.json?.data?.session?.status === 'submitted', 'Assigned faculty saves and submits Subject 1 marks', `status=${saveSub1.status}`);
    const ses1Id = saveSub1.json?.data?.session?.id;

    // Verify & Approve Session 1
    const ver1 = await reqJson(baseUrl, `/examinations/v2/marks-sessions/${ses1Id}/verify`, { method: 'POST', token: chairToken, body: { decision: 'VERIFY' } });
    assert(ver1.status === 200 && ver1.json?.data?.status === 'verified', 'Marks verification transitions session to verified', `status=${ver1.status}`);

    const app1 = await reqJson(baseUrl, `/examinations/v2/marks-sessions/${ses1Id}/approve`, { method: 'POST', token: chairToken, body: {} });
    assert(app1.status === 200 && app1.json?.data?.status === 'approved', 'Marks approval locks session (status = approved)', `status=${app1.status}`);

    const lockedEditBlocked = await reqJson(baseUrl, '/examinations/v2/marks', {
      method: 'POST',
      token: facAToken,
      body: { examinationId: testExamId, examinationSubjectId: sched1Id, entries: [{ studentId: stu1.id, marksStatus: 'present', marksObtained: 99 }] },
    });
    assert(lockedEditBlocked.status === 409, 'Direct edit blocked once marks session is approved & locked (409)', `status=${lockedEditBlocked.status}`);

    // 9. Calculation Gate: INCOMPLETE while Subject 2 lacks approved marks -> Publication Blocked (409)
    const calcInc = await reqJson(baseUrl, `/examinations/v2/exams/${testExamId}/calculate-results`, { method: 'POST', token: chairToken });
    assert(calcInc.status === 200 && calcInc.json?.data?.incompleteCount >= 1, 'Incomplete marks across subjects produce INCOMPLETE result');

    const pubBlocked = await reqJson(baseUrl, `/examinations/v2/exams/${testExamId}/publish-results`, { method: 'POST', token: chairToken, body: {} });
    assert(pubBlocked.status === 409, 'Result publication blocked while INCOMPLETE student results exist (409)', `status=${pubBlocked.status}`);

    // 10. Save & approve Subject 2 with FAIL score (20/100 -> overall 56% >= 35%, yet single subject failed => FAIL!)
    const saveSub2 = await reqJson(baseUrl, '/examinations/v2/marks', {
      method: 'POST',
      token: facAToken,
      body: {
        examinationId: testExamId,
        examinationSubjectId: sched2Id,
        submitForVerification: true,
        entries: [{ studentId: stu1.id, marksStatus: 'present', marksObtained: 20 }],
      },
    });
    const ses2Id = saveSub2.json?.data?.session?.id;
    await reqJson(baseUrl, `/examinations/v2/marks-sessions/${ses2Id}/verify`, { method: 'POST', token: chairToken, body: { decision: 'VERIFY' } });
    await reqJson(baseUrl, `/examinations/v2/marks-sessions/${ses2Id}/approve`, { method: 'POST', token: chairToken, body: {} });

    const calcFail = await reqJson(baseUrl, `/examinations/v2/exams/${testExamId}/calculate-results`, { method: 'POST', token: chairToken });
    const resAfterFail = (await reqJson(baseUrl, `/examinations/v2/results?examinationId=${testExamId}`, { token: chairToken })).json?.data || [];
    const s1FailRow = resAfterFail.find((r) => r.student_id === stu1.id);
    assert(calcFail.status === 200 && s1FailRow?.result_status === 'FAIL', 'Student failing 1 subject marked FAIL despite passing overall %', `status=${s1FailRow?.result_status}`);

    // 11. Authorized Chairman Post-Approval Correction on Subject 2 mark -> PASS (88/100 => 90%)
    const mark2Row = (await query('SELECT id FROM student_marks WHERE assessment_session_id = $1 AND student_id = $2 LIMIT 1', [ses2Id, stu1.id])).rows[0];
    const corrRes = await reqJson(baseUrl, '/examinations/v2/marks/correct-approved', {
      method: 'POST',
      token: chairToken,
      body: { studentMarksId: mark2Row.id, revisedMarks: 88, reason: 'Moderation committee approved correction' },
    });
    assert(corrRes.status === 200 && Number(corrRes.json?.data?.marks_obtained) === 88, 'Authorized post-approval correction audited cleanly', `status=${corrRes.status}`);

    const calcPass = await reqJson(baseUrl, `/examinations/v2/exams/${testExamId}/calculate-results`, { method: 'POST', token: chairToken });
    const resAfterPass = (await reqJson(baseUrl, `/examinations/v2/results?examinationId=${testExamId}`, { token: chairToken })).json?.data || [];
    const s1PassRow = resAfterPass.find((r) => r.student_id === stu1.id);
    assert(calcPass.status === 200 && s1PassRow?.result_status === 'PASS' && Number(s1PassRow?.percentage) === 90 && Number(s1PassRow?.rank_college) === 1, 'Canonical recalculation produces PASS (90%) & College Rank #1', `pct=${s1PassRow?.percentage}`);

    // 12. Grading Scheme Overlap Guard
    const badScheme = await reqJson(baseUrl, '/examinations/v2/grading-schemes', {
      method: 'POST',
      token: chairToken,
      body: {
        schemeName: `Overlapping Scheme ${ts}`,
        ranges: [
          { letterGrade: 'A', minPct: 70, maxPct: 100, gradePoints: 9, isPass: true },
          { letterGrade: 'B', minPct: 50, maxPct: 75, gradePoints: 7, isPass: true },
        ],
      },
    });
    assert(badScheme.status === 409, 'Overlapping grade range boundaries rejected (409)', `status=${badScheme.status}`);

    // Student Portal BEFORE Publication -> must NOT reveal unpublished results!
    const prePubPortal = await reqJson(baseUrl, `/examinations/v2/portal/my-results?examinationId=${testExamId}`, { token: stu1Token });
    assert(prePubPortal.status === 200 && (prePubPortal.json?.data || []).length === 0, 'Student portal hides results strictly before official publication');

    // 13. Publish Results -> Student & Parent Portals + Revaluation + Security
    const pubOk = await reqJson(baseUrl, `/examinations/v2/exams/${testExamId}/publish-results`, {
      method: 'POST',
      token: chairToken,
      body: { publicationTitle: `Official Publication ${ts}` },
    });
    assert(pubOk.status === 200 && pubOk.json?.data?.publishedCount >= 1, 'Official exam results published cleanly', `status=${pubOk.status}`);

    const [stuPortal, parPortal, crossStuBlocked] = await Promise.all([
      reqJson(baseUrl, `/examinations/v2/portal/my-results?examinationId=${testExamId}`, { token: stu1Token }),
      reqJson(baseUrl, `/examinations/v2/portal/my-results?examinationId=${testExamId}`, { token: parToken }),
      reqJson(baseUrl, `/examinations/v2/portal/my-results?studentId=${stu2.id}`, { token: stu1Token }),
    ]);
    assert(stuPortal.status === 200 && stuPortal.json?.data?.[0]?.report_card_number, 'Student views published result & generated report card', `status=${stuPortal.status}`);
    assert(parPortal.status === 200 && parPortal.json?.data?.length === 1, 'Parent views linked ward published results', `status=${parPortal.status}`);
    assert(crossStuBlocked.status === 403, 'Student blocked from viewing another student result (403)', `status=${crossStuBlocked.status}`);

    // Revaluation request & approval with revised marks
    const revSub = await reqJson(baseUrl, '/examinations/v2/revaluations', {
      method: 'POST',
      token: stu1Token,
      body: { examinationId: testExamId, examinationSubjectId: sched2Id, studentMarksId: mark2Row.id, requestType: 'revaluation', reason: 'Question 4 addition check requested' },
    });
    assert(revSub.status === 201 && revSub.json?.data?.id, 'Student submits revaluation request after publication', `status=${revSub.status}`);

    const revApp = await reqJson(baseUrl, `/examinations/v2/revaluations/${revSub.json?.data?.id}/decision`, {
      method: 'POST',
      token: chairToken,
      body: { decision: 'APPROVED', revisedMarks: 94, remarks: 'Totalling verified +6 marks' },
    });
    assert(revApp.status === 200 && revApp.json?.data?.status === 'APPROVED', 'Chairman approves revaluation & triggers result recalculation', `status=${revApp.status}`);

    // 14. RBAC & Official Report Check
    const [noAuth, accForbidden, repRes] = await Promise.all([
      reqJson(baseUrl, '/examinations/v2/overview'),
      reqJson(baseUrl, '/examinations/v2/exams', { method: 'POST', token: accountantToken, body: { title: 'Blocked', academicYearId: curYear.id, startDate: '2026-12-01', endDate: '2026-12-05' } }),
      reqJson(baseUrl, `/examinations/v2/reports?type=pass_fail&examinationId=${testExamId}`, { token: chairToken }),
    ]);
    assert(noAuth.status === 401, 'Unauthenticated request rejected (401)', `status=${noAuth.status}`);
    assert(accForbidden.status === 403, 'Accountant blocked from creating examinations (403)', `status=${accForbidden.status}`);
    assert(repRes.status === 200 && repRes.json?.data?.length >= 1, 'Official Pass/Fail examination report returns live results', `status=${repRes.status}`);

    // Clean up temporary attendance sessions inside try before generic cleanup
    if (attSessions.length) {
      await query('DELETE FROM attendance_records WHERE session_id = ANY($1::uuid[])', [attSessions]);
      await query('DELETE FROM attendance_sessions WHERE id = ANY($1::uuid[])', [attSessions]);
    }
  } finally {
    try {
      if (testExamId) {
        await query('DELETE FROM report_card_records WHERE examination_id = $1', [testExamId]);
        await query('DELETE FROM revaluation_requests WHERE examination_id = $1', [testExamId]);
        await query('DELETE FROM student_exam_results WHERE examination_id = $1', [testExamId]);
        await query('DELETE FROM examination_schedule_versions WHERE examination_id = $1', [testExamId]);
        await query('DELETE FROM examination_attendance_records WHERE attendance_session_id IN (SELECT id FROM examination_attendance_sessions WHERE examination_subject_id IN (SELECT id FROM examination_subjects WHERE examination_id = $1))', [testExamId]);
        await query('DELETE FROM examination_attendance_sessions WHERE examination_subject_id IN (SELECT id FROM examination_subjects WHERE examination_id = $1)', [testExamId]);
        await query('DELETE FROM examination_hall_allocations WHERE examination_subject_id IN (SELECT id FROM examination_subjects WHERE examination_id = $1)', [testExamId]);
        await query('DELETE FROM marks_audit_logs WHERE assessment_session_id IN (SELECT id FROM assessment_sessions WHERE examination_id = $1)', [testExamId]);
        await query('DELETE FROM marks_submissions WHERE assessment_session_id IN (SELECT id FROM assessment_sessions WHERE examination_id = $1)', [testExamId]);
        await query('DELETE FROM marks_correction_requests WHERE student_marks_id IN (SELECT id FROM student_marks WHERE examination_id = $1)', [testExamId]);
        await query('DELETE FROM student_marks WHERE examination_id = $1', [testExamId]);
        await query('DELETE FROM assessment_sessions WHERE examination_id = $1', [testExamId]);
        await query('DELETE FROM hall_tickets WHERE examination_id = $1', [testExamId]);
        await query('DELETE FROM examination_eligibility_checks WHERE examination_id = $1', [testExamId]);
        await query('DELETE FROM examination_registrations WHERE examination_id = $1', [testExamId]);
        await query('DELETE FROM examination_subjects WHERE examination_id = $1', [testExamId]);
        await query('DELETE FROM examination_audit_logs WHERE entity_id = $1', [String(testExamId)]);
        await query('DELETE FROM examinations WHERE id = $1', [testExamId]);
      }
      if (testCatId) await query('DELETE FROM examination_categories WHERE id = $1', [testCatId]);
      if (testRoomId) await query('DELETE FROM classrooms WHERE id = $1', [testRoomId]);
      if (testSchemeId) await query('DELETE FROM grading_schemes WHERE id = $1', [testSchemeId]);
      if (createdStuIds.length) {
        await query('DELETE FROM parent_student_links WHERE student_id = ANY($1::uuid[])', [createdStuIds]);
        await query('DELETE FROM student_enrollments WHERE student_id = ANY($1::uuid[])', [createdStuIds]);
        await query('DELETE FROM student_profiles WHERE id = ANY($1::uuid[])', [createdStuIds]);
      }
      if (createdParentId) await query('DELETE FROM parent_profiles WHERE id = $1', [createdParentId]);
      if (createdFacIds.length) await query('DELETE FROM faculty_profiles WHERE id = ANY($1::uuid[])', [createdFacIds]);
      if (createdUserIds.length) {
        await query('DELETE FROM notifications WHERE user_id = ANY($1::uuid[])', [createdUserIds]);
        await query('DELETE FROM users WHERE id = ANY($1::uuid[])', [createdUserIds]);
      }
    } catch (cleanErr) {
      console.error('Cleanup warning:', cleanErr.message);
    }

    server.close();
    await closePool();
  }

  console.log(`\nRESULT: ${passed} / ${total} Examination & Marks Tests Passed\n`);
  if (passed !== total) process.exit(1);
}

run().catch((err) => {
  console.error('FATAL TEST ERROR:', err);
  process.exit(1);
});
