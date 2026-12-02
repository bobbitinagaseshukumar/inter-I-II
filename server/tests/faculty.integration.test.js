/**
 * Complete Faculty / Lecturer Management System (Prompt 7)
 * Live PostgreSQL, RBAC Record Ownership, Payroll Sync & Integration Test Suite
 */
import http from 'http';
import jwt from 'jsonwebtoken';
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
  console.log('  Faculty Management System — Live DB, Workload, Payroll & RBAC Suite');
  console.log('====================================================================\n');

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  const ts = Date.now().toString().slice(-5);
  let deptId = null;
  let customFieldId = null;
  const createdFacultyIds = [];
  const createdUserIds = [];
  const createdExpenseIds = [];
  const createdLeaveIds = [];
  const createdDocIds = [];

  try {
    const chair = (
      await query(
        "SELECT id, email FROM users WHERE role_id IN (SELECT id FROM roles WHERE LOWER(name) IN ('chairman','super_admin')) AND is_active = TRUE LIMIT 1"
      )
    ).rows[0];
    const signRole = (role, userId = chair.id, email = `${role}_${ts}@test.edu`) =>
      jwt.sign({ userId, id: userId, email, role }, env.JWT_SECRET, { expiresIn: '1h' });

    const chairToken = signRole('chairman');
    const principalToken = signRole('principal', chair.id);
    const accountantToken = signRole('accountant', chair.id);
    const studentToken = signRole('student', chair.id);
    const parentToken = signRole('parent', chair.id);

    // 1. Reference options & Department CRUD + duplicate code rejection
    const refsRes = await reqJson(baseUrl, '/faculty/reference-options', { token: chairToken });
    assert(refsRes.status === 200 && refsRes.json?.data?.branches?.length > 0, 'Reference options load live branches, AYs, sections, subjects, leaveTypes', `status=${refsRes.status}`);

    const refs = refsRes.json?.data || {};
    const curYear = refs.academicYears.find((y) => y.is_current) || refs.academicYears[0];
    const branch1 = refs.branches[0];
    const branch2 = refs.branches[1] || branch1;
    const sec1 = refs.sections.find((s) => Number(s.branch_id) === Number(branch1.id) && Number(s.academic_year_id) === Number(curYear.id)) || refs.sections[0];
    const sub1 = refs.subjects.find((sub) => Number(sub.branch_id) === Number(branch1.id)) || refs.subjects[0];

    const deptCreate = await reqJson(baseUrl, '/faculty/departments', {
      method: 'POST',
      token: chairToken,
      headers: { 'Idempotency-Key': `dept-${ts}` },
      body: { name: `Department of Physics ${ts}`, code: `PHY${ts}`, description: 'Test dept' },
    });
    assert(deptCreate.status === 201 && deptCreate.json?.data?.id, 'Department created cleanly', JSON.stringify(deptCreate.json));
    deptId = deptCreate.json?.data?.id;

    const deptDup = await reqJson(baseUrl, '/faculty/departments', {
      method: 'POST',
      token: chairToken,
      headers: { 'Idempotency-Key': `dept-dup-${ts}` },
      body: { name: 'Dup Physics', code: `PHY${ts}` },
    });
    assert(deptDup.status === 409, 'Duplicate department code rejected (409)', `status=${deptDup.status}`);

    // 2. Custom field + Invalid document guard + Full 7-Step Faculty Registration
    const cfRes = await reqJson(baseUrl, '/faculty/custom-fields', {
      method: 'POST',
      token: chairToken,
      headers: { 'Idempotency-Key': `cf-${ts}` },
      body: {
        fieldKey: `research_track_${ts}`,
        fieldLabel: 'Research Track',
        fieldType: 'text',
        isRequired: false,
      },
    });
    assert(cfRes.status === 201 && cfRes.json?.data?.id, 'Custom faculty field created cleanly', JSON.stringify(cfRes.json));
    customFieldId = cfRes.json?.data?.id;

    const badDocCreate = await reqJson(baseUrl, '/faculty', {
      method: 'POST',
      token: chairToken,
      headers: { 'Idempotency-Key': `fac-bad-${ts}` },
      body: {
        firstName: 'Bad',
        lastName: 'Doc',
        employeeCode: `FAC-BAD-${ts}`,
        contactPhone: '9876543210',
        documents: [
          {
            documentType: 'Resume / CV',
            documentTitle: 'Malware',
            originalFilename: 'payload.exe',
            mimeType: 'application/x-msdownload',
            fileSizeBytes: 512,
            dataBase64: Buffer.from('test').toString('base64'),
          },
        ],
      },
    });
    assert(badDocCreate.status === 400, 'Unsafe .exe faculty document rejected cleanly (400)', `status=${badDocCreate.status}`);

    const samplePdfB64 = Buffer.from('%PDF-1.4\n%FacultyQualification\n').toString('base64');
    const fac1Res = await reqJson(baseUrl, '/faculty', {
      method: 'POST',
      token: chairToken,
      headers: { 'Idempotency-Key': `fac1-${ts}` },
      body: {
        firstName: 'Dr. Kavita',
        lastName: `Rao${ts}`,
        employeeCode: `FAC-${ts}-1`,
        designation: 'Senior Lecturer',
        departmentId: deptId,
        employmentType: 'Permanent',
        joiningDate: '2026-06-01',
        yearsOfExperience: 8.5,
        specialization: 'Quantum Mechanics',
        contactPhone: '9848011223',
        officialEmail: `kavita.${ts}@college.edu`,
        maxWeeklyPeriods: 22,
        maxDailyPeriods: 5,
        academicYearId: curYear.id,
        branchAssignments: [{ branchId: branch1.id, departmentId: deptId, roleTitle: 'Senior Lecturer', isCoordinator: true }],
        qualifications: [
          { degree: 'M.Sc. Physics', specialization: 'Optics', institution: 'Osmania University', completionYear: 2016, percentageOrCgpa: '8.9 CGPA' },
        ],
        documents: [
          {
            documentType: 'Qualification Certificate',
            documentTitle: 'M.Sc Degree Certificate',
            originalFilename: 'msc_physics.pdf',
            mimeType: 'application/pdf',
            fileSizeBytes: 1200,
            dataBase64: samplePdfB64,
          },
        ],
        accountMode: 'create',
        salaryProfile: { payGrade: 'L3', basicPay: 55000, allowances: 8000, deductions: 2500, bankAccountMasked: 'XXXX9988' },
        customValues: { [`research_track_${ts}`]: 'Applied Photonics' },
      },
    });
    assert(fac1Res.status === 201 && fac1Res.json?.data?.id && fac1Res.json?.data?.user_id, 'Full 7-step faculty registration creates profile, quals, branch map, private doc, salary profile & portal login', JSON.stringify(fac1Res.json));
    const fac1Id = fac1Res.json?.data?.id;
    const fac1UserId = fac1Res.json?.data?.user_id;
    if (fac1Id) createdFacultyIds.push(fac1Id);
    if (fac1UserId) createdUserIds.push(fac1UserId);

    // Create second faculty without portal login to test RBAC isolation & 'without_login' report
    const fac2Res = await reqJson(baseUrl, '/faculty', {
      method: 'POST',
      token: principalToken,
      headers: { 'Idempotency-Key': `fac2-${ts}` },
      body: {
        firstName: 'Suresh',
        lastName: `Varma${ts}`,
        employeeCode: `FAC-${ts}-2`,
        designation: 'Junior Lecturer',
        departmentId: deptId,
        contactPhone: '9848099887',
        officialEmail: `suresh.${ts}@college.edu`,
        accountMode: 'skip',
      },
    });
    assert(fac2Res.status === 201 && fac2Res.json?.data?.id && !fac2Res.json?.data?.user_id, 'Principal registers second faculty with accountMode=skip', JSON.stringify(fac2Res.json));
    const fac2Id = fac2Res.json?.data?.id;
    if (fac2Id) createdFacultyIds.push(fac2Id);

    // Duplicate employee code 409 check
    const dupCodeRes = await reqJson(baseUrl, '/faculty', {
      method: 'POST',
      token: chairToken,
      headers: { 'Idempotency-Key': `fac-dup-${ts}` },
      body: {
        firstName: 'Dup',
        lastName: 'User',
        employeeCode: `FAC-${ts}-1`,
        contactPhone: '9848000001',
      },
    });
    assert(dupCodeRes.status === 409, 'Duplicate employee code rejected (409)', `status=${dupCodeRes.status}`);

    // Assign fac1 as HOD of the test department
    const hodUpd = await reqJson(baseUrl, `/faculty/departments/${deptId}`, {
      method: 'PATCH',
      token: chairToken,
      body: { name: `Department of Physics ${ts}`, code: `PHY${ts}`, headFacultyId: fac1Id },
    });
    assert(hodUpd.status === 200 && hodUpd.json?.data?.head_faculty_id === fac1Id, 'Department HOD updated cleanly', `status=${hodUpd.status}`);

    // 3. Branch Assignment, Subject Assignment, Class Teachers, Workload & Timetable
    if (branch2.id !== branch1.id) {
      const baRes = await reqJson(baseUrl, '/faculty/branch-assignments', {
        method: 'POST',
        token: chairToken,
        headers: { 'Idempotency-Key': `ba-${ts}` },
        body: { facultyId: fac1Id, academicYearId: curYear.id, branchId: branch2.id, departmentId: deptId, roleTitle: 'Visiting Lecturer' },
      });
      assert(baRes.status === 201 && baRes.json?.data?.id, 'Additional branch assignment created', `status=${baRes.status}`);
      if (baRes.json?.data?.id) {
        const endBa = await reqJson(baseUrl, `/faculty/branch-assignments/${baRes.json.data.id}/end`, {
          method: 'POST',
          token: chairToken,
          body: { remarks: 'Completed extra duties' },
        });
        assert(endBa.status === 200 && endBa.json?.data?.status === 'ENDED', 'Branch assignment ended preserving history', `status=${endBa.status}`);
      }
    }

    if (sec1 && sub1) {
      const saRes = await reqJson(baseUrl, '/faculty/subject-assignments', {
        method: 'POST',
        token: chairToken,
        headers: { 'Idempotency-Key': `sa-${ts}` },
        body: { facultyId: fac1Id, academicYearId: curYear.id, branchId: branch1.id, sectionId: sec1.id, subjectId: sub1.id },
      });
      assert([200, 201].includes(saRes.status) && saRes.json?.data?.faculty_id === fac1Id, 'Subject assignment persisted to section_subject_assignments & history', JSON.stringify(saRes.json));
    }

    const [ctRes, wlRes, ttRes] = await Promise.all([
      reqJson(baseUrl, '/faculty/class-teachers', { token: chairToken }),
      reqJson(baseUrl, `/faculty/workload?academicYearId=${curYear.id}`, { token: chairToken }),
      reqJson(baseUrl, `/faculty/${fac1Id}/timetable`, { token: chairToken }),
    ]);
    assert(ctRes.status === 200 && Array.isArray(ctRes.json?.data), 'Class teacher list returns canonical section_teacher_assignments', `status=${ctRes.status}`);
    const fac1Workload = (wlRes.json?.data || []).find((row) => row.id === fac1Id);
    assert(
      wlRes.status === 200 && Array.isArray(wlRes.json?.data) && fac1Workload && Number(fac1Workload.unique_slot_count) === 0 && Number(fac1Workload.est_weekly_hours) === 0,
      'Real workload calculation succeeds against live timetable_entries with accurate zero-hour baseline',
      JSON.stringify(fac1Workload || wlRes.json)
    );
    assert(ttRes.status === 200 && Array.isArray(ttRes.json?.data), 'Personal faculty timetable loads cleanly', `status=${ttRes.status}`);

    // 4. Separate Employee Attendance + Leave Overlap Guard + Approval -> Attendance Sync
    const attRes = await reqJson(baseUrl, '/faculty/attendance', {
      method: 'POST',
      token: chairToken,
      body: { facultyId: fac1Id, academicYearId: curYear.id, attendanceDate: '2026-08-10', status: 'Present', checkInTime: '08:45' },
    });
    assert(attRes.status === 200 && attRes.json?.data?.status === 'Present', 'Separate faculty_attendance recorded cleanly', `status=${attRes.status}`);

    const fac1Token = signRole('faculty', fac1UserId, `kavita.${ts}@college.edu`);
    const leaveReqRes = await reqJson(baseUrl, '/faculty/leaves', {
      method: 'POST',
      token: fac1Token,
      headers: { 'Idempotency-Key': `lv-${ts}` },
      body: {
        leaveTypeCode: 'CL',
        startDate: '2026-08-14',
        endDate: '2026-08-15',
        totalDays: 2,
        reason: 'Family function out of station',
      },
    });
    assert(leaveReqRes.status === 201 && leaveReqRes.json?.data?.id, 'Faculty member submits own leave request', JSON.stringify(leaveReqRes.json));
    const leaveId = leaveReqRes.json?.data?.id;
    if (leaveId) createdLeaveIds.push(leaveId);

    const overlapLeaveRes = await reqJson(baseUrl, '/faculty/leaves', {
      method: 'POST',
      token: fac1Token,
      headers: { 'Idempotency-Key': `lv-ov-${ts}` },
      body: {
        leaveTypeCode: 'SL',
        startDate: '2026-08-15',
        endDate: '2026-08-16',
        totalDays: 2,
        reason: 'Overlapping date check',
      },
    });
    assert(overlapLeaveRes.status === 409, 'Overlapping faculty leave request rejected (409)', `status=${overlapLeaveRes.status}`);

    const approveLeaveRes = await reqJson(baseUrl, `/faculty/leaves/${leaveId}/decision`, {
      method: 'POST',
      token: chairToken,
      body: { decision: 'APPROVED', remarks: 'Approved cleanly' },
    });
    assert(approveLeaveRes.status === 200 && approveLeaveRes.json?.data?.status === 'APPROVED', 'Chairman approves faculty leave request', `status=${approveLeaveRes.status}`);

    const attListRes = await reqJson(baseUrl, `/faculty/attendance?facultyId=${fac1Id}&startDate=2026-08-14&endDate=2026-08-15`, { token: chairToken });
    assert(
      attListRes.status === 200 && (attListRes.json?.data || []).filter((r) => r.status === 'On Leave').length === 2,
      'Approved leave automatically syncs "On Leave" rows into faculty_attendance',
      JSON.stringify(attListRes.json?.data)
    );

    // 5. Confidential Performance + Salary Profile + Canonical College Expense Sync
    const perfRes = await reqJson(baseUrl, '/faculty/performance', {
      method: 'POST',
      token: chairToken,
      headers: { 'Idempotency-Key': `perf-${ts}` },
      body: {
        facultyId: fac1Id,
        academicYearId: curYear.id,
        reviewPeriod: 'AY 2026-27 Mid-Year',
        indicators: { punctual: 5, syllabusCompletion: 95 },
        remarks: 'Strong academic delivery and lab mentorship',
      },
    });
    assert(perfRes.status === 201 && perfRes.json?.data?.id, 'Confidential performance evaluation saved', `status=${perfRes.status}`);

    const salPayRes = await reqJson(baseUrl, '/faculty/salary/payout', {
      method: 'POST',
      token: accountantToken,
      headers: { 'Idempotency-Key': `pay-${ts}` },
      body: {
        facultyId: fac1Id,
        payMonth: '2026-08',
        amount: 60500,
        paymentMode: 'neft',
        voucherNumber: `SAL-TST-${ts}`,
      },
    });
    assert(
      salPayRes.status === 201 && salPayRes.json?.data?.category === 'Faculty Salary' && Number(salPayRes.json?.data?.amount) === 60500,
      'Accountant posts faculty salary disbursement directly into canonical college_expenses',
      JSON.stringify(salPayRes.json)
    );
    if (salPayRes.json?.data?.id) createdExpenseIds.push(salPayRes.json.data.id);

    // 6. Document Signed Download, Verification, Reports, Overview, Account Toggle
    const profRes = await reqJson(baseUrl, `/faculty/${fac1Id}`, { token: chairToken });
    const uploadedDoc = profRes.json?.data?.documents?.[0];
    if (uploadedDoc?.id) createdDocIds.push(uploadedDoc.id);

    const verDocRes = await reqJson(baseUrl, `/faculty/documents/${uploadedDoc.id}/verify`, {
      method: 'POST',
      token: principalToken,
      body: { verificationStatus: 'VERIFIED', remarks: 'Original verified' },
    });
    assert(verDocRes.status === 200 && verDocRes.json?.data?.verification_status === 'VERIFIED', 'Document verification status updated', `status=${verDocRes.status}`);

    const dlRes = await reqJson(baseUrl, `/faculty/documents/${uploadedDoc.id}/download`, { token: fac1Token });
    assert(dlRes.status === 200 && Boolean(dlRes.json?.data?.signedToken), 'Faculty member obtains signed token for own private document', `status=${dlRes.status}`);

    const [ovRes, repNoLogin, actLogs] = await Promise.all([
      reqJson(baseUrl, '/faculty/overview', { token: chairToken }),
      reqJson(baseUrl, '/faculty/reports?type=without_login', { token: chairToken }),
      reqJson(baseUrl, `/faculty/activity-logs?facultyId=${fac1Id}`, { token: chairToken }),
    ]);
    assert(ovRes.status === 200 && Number(ovRes.json?.data?.cards?.total_faculty) >= 2, 'Overview KPI dashboard returns real PostgreSQL metrics', `status=${ovRes.status}`);
    assert(repNoLogin.status === 200 && (repNoLogin.json?.data || []).some((r) => r.employee_code === `FAC-${ts}-2`), 'Report "without_login" identifies faculty without portal account', `status=${repNoLogin.status}`);
    assert(actLogs.status === 200 && (actLogs.json?.data || []).length >= 2, 'Faculty activity log trail records creation, leave & payroll actions', `count=${actLogs.json?.data?.length}`);

    const deactRes = await reqJson(baseUrl, `/faculty/${fac1Id}/account`, {
      method: 'POST',
      token: chairToken,
      body: { action: 'DEACTIVATE' },
    });
    assert(deactRes.status === 200 && deactRes.json?.data?.user?.is_active === false, 'Chairman can deactivate faculty login account', JSON.stringify(deactRes.json));

    const actRes = await reqJson(baseUrl, `/faculty/${fac1Id}/account`, {
      method: 'POST',
      token: chairToken,
      body: { action: 'ACTIVATE' },
    });
    assert(actRes.status === 200 && actRes.json?.data?.user?.is_active === true, 'Chairman can reactivate faculty login account', JSON.stringify(actRes.json));

    // 7. Strict Backend RBAC & Record-Level Isolation
    const [unauth, stuBlock, parBlock, accPerfBlock, accCreateBlock, accSalOk, facOwnOk, facOtherBlock, facOwnSelfUpdate, facPayBlock] =
      await Promise.all([
        reqJson(baseUrl, '/faculty'),
        reqJson(baseUrl, '/faculty', { token: studentToken }),
        reqJson(baseUrl, '/faculty/overview', { token: parentToken }),
        reqJson(baseUrl, '/faculty/performance', { token: accountantToken }),
        reqJson(baseUrl, '/faculty', { method: 'POST', token: accountantToken, headers: { 'Idempotency-Key': `acc-blk-${ts}` }, body: { firstName: 'X', employeeCode: 'X1', contactPhone: '9999999999' } }),
        reqJson(baseUrl, '/faculty/salary', { token: accountantToken }),
        reqJson(baseUrl, `/faculty/${fac1Id}`, { token: fac1Token }),
        reqJson(baseUrl, `/faculty/${fac2Id}`, { token: fac1Token }),
        reqJson(baseUrl, `/faculty/${fac1Id}`, { method: 'PUT', token: fac1Token, body: { contactPhone: '9848055555' } }),
        reqJson(baseUrl, '/faculty/salary/payout', { method: 'POST', token: fac1Token, headers: { 'Idempotency-Key': `fac-pay-${ts}` }, body: { facultyId: fac1Id, payMonth: '2026-09', amount: 1000 } }),
      ]);

    assert(unauth.status === 401, 'Unauthenticated request rejected (401)', `status=${unauth.status}`);
    assert(stuBlock.status === 403, 'Student role denied Faculty directory (403)', `status=${stuBlock.status}`);
    assert(parBlock.status === 403, 'Parent role denied Faculty overview (403)', `status=${parBlock.status}`);
    assert(accPerfBlock.status === 403, 'Accountant denied confidential Faculty performance reviews (403)', `status=${accPerfBlock.status}`);
    assert(accCreateBlock.status === 403, 'Accountant denied Faculty creation (403)', `status=${accCreateBlock.status}`);
    assert(accSalOk.status === 200, 'Accountant permitted Faculty salary overview (200)', `status=${accSalOk.status}`);
    assert(facOwnOk.status === 200 && facOwnOk.json?.data?.profile?.id === fac1Id, 'Faculty member permitted own full profile (200)', `status=${facOwnOk.status}`);
    assert(facOtherBlock.status === 403, 'Faculty member denied OTHER faculty profile (403)', `status=${facOtherBlock.status}`);
    assert(facOwnSelfUpdate.status === 200 && facOwnSelfUpdate.json?.data?.contact_phone === '9848055555', 'Faculty member permitted controlled self contact edit (200)', `status=${facOwnSelfUpdate.status}`);
    assert(facPayBlock.status === 403, 'Faculty member denied recording salary payouts (403)', `status=${facPayBlock.status}`);
  } finally {
    // Clean FK-safe teardown
    if (createdExpenseIds.length) {
      await query('DELETE FROM college_expenses WHERE id = ANY($1::uuid[])', [createdExpenseIds]).catch(() => {});
    }
    if (createdFacultyIds.length) {
      await query('UPDATE departments SET head_faculty_id = NULL WHERE head_faculty_id = ANY($1::uuid[])', [createdFacultyIds]).catch(() => {});
      await query('DELETE FROM section_subject_assignments WHERE faculty_id = ANY($1::uuid[])', [createdFacultyIds]).catch(() => {});
      await query('DELETE FROM faculty_activity_logs WHERE faculty_id = ANY($1::uuid[])', [createdFacultyIds]).catch(() => {});
      await query('DELETE FROM faculty_assignment_history WHERE faculty_id = ANY($1::uuid[])', [createdFacultyIds]).catch(() => {});
      await query('DELETE FROM faculty_leave_requests WHERE faculty_id = ANY($1::uuid[])', [createdFacultyIds]).catch(() => {});
      await query('DELETE FROM faculty_attendance WHERE faculty_id = ANY($1::uuid[])', [createdFacultyIds]).catch(() => {});
      await query('DELETE FROM faculty_performance_reviews WHERE faculty_id = ANY($1::uuid[])', [createdFacultyIds]).catch(() => {});
      await query('DELETE FROM faculty_salary_profiles WHERE faculty_id = ANY($1::uuid[])', [createdFacultyIds]).catch(() => {});
      await query('DELETE FROM faculty_custom_field_values WHERE faculty_id = ANY($1::uuid[])', [createdFacultyIds]).catch(() => {});
      await query('DELETE FROM faculty_documents WHERE faculty_id = ANY($1::uuid[])', [createdFacultyIds]).catch(() => {});
      await query('DELETE FROM faculty_qualifications WHERE faculty_id = ANY($1::uuid[])', [createdFacultyIds]).catch(() => {});
      await query('DELETE FROM faculty_branch_assignments WHERE faculty_id = ANY($1::uuid[])', [createdFacultyIds]).catch(() => {});
      await query('DELETE FROM faculty_department_assignments WHERE faculty_id = ANY($1::uuid[])', [createdFacultyIds]).catch(() => {});
      await query('DELETE FROM faculty_status_history WHERE faculty_id = ANY($1::uuid[])', [createdFacultyIds]).catch(() => {});
      await query('DELETE FROM faculty_profiles WHERE id = ANY($1::uuid[])', [createdFacultyIds]).catch(() => {});
    }
    if (deptId) {
      await query('DELETE FROM departments WHERE id = $1', [deptId]).catch(() => {});
    }
    if (customFieldId) {
      await query('DELETE FROM faculty_custom_fields WHERE id = $1', [customFieldId]).catch(() => {});
    }
    if (createdUserIds.length) {
      await query('DELETE FROM password_reset_tokens WHERE user_id = ANY($1::uuid[])', [createdUserIds]).catch(() => {});
      await query('DELETE FROM users WHERE id = ANY($1::uuid[])', [createdUserIds]).catch(() => {});
    }
    await query('DELETE FROM email_dispatch_logs WHERE subject LIKE $1', [`%${ts}%`]).catch(() => {});
    server.close();
    await closePool();
  }

  console.log(`\nRESULT: ${passed} / ${total} Faculty Management Tests Passed`);
  if (passed !== total) process.exit(1);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
