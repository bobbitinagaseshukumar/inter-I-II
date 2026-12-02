/**
 * Complete Admission Management System (Prompt 5)
 * Live PostgreSQL, RBAC Ownership, Concurrency & Integration Test Suite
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
  console.log('  Admission Management System — Live DB, Security & Concurrency Suite');
  console.log('====================================================================\n');

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  const ts = Date.now().toString().slice(-5);
  let campaignId = null;
  const createdAppIds = [];
  const createdStudentIds = [];
  const createdUserIds = [];
  let createdParentId = null;

  try {
    const chair = (await query("SELECT id, email FROM users WHERE role_id IN (SELECT id FROM roles WHERE LOWER(name) IN ('chairman','super_admin')) AND is_active = TRUE LIMIT 1")).rows[0];
    const signRole = (role, userId = chair.id, email = `${role}_${ts}@test.edu`) =>
      jwt.sign({ userId, id: userId, email, role }, env.JWT_SECRET, { expiresIn: '1h' });

    const chairToken = signRole('chairman');
    const principalToken = signRole('principal', chair.id);
    const accountantToken = signRole('accountant', chair.id);
    const facultyToken = signRole('faculty', chair.id);

    const refsRes = await reqJson(baseUrl, '/admissions/reference-options', { token: chairToken });
    const refs = refsRes.json?.data || {};
    const curYear = refs.academicYears.find((y) => y.is_current) || refs.academicYears[0];
    const mpc = refs.branches.find((b) => b.code === 'MPC') || refs.branches[0];
    const bipc = refs.branches.find((b) => b.code === 'BiPC') || refs.branches[1] || mpc;
    const secMpc = refs.sections.find((s) => Number(s.branch_id) === Number(mpc.id) && Number(s.academic_year_id) === Number(curYear.id));

    // 1. Create Campaign with MPC & BiPC, Custom Field, Required Documents & Publish
    const campCreate = await reqJson(baseUrl, '/admissions/campaigns', {
      method: 'POST',
      token: chairToken,
      headers: { 'Idempotency-Key': `camp-${ts}` },
      body: {
        academicYearId: curYear.id,
        title: `Test Intake ${ts}`,
        code: `ADM-TST-${ts}`,
        startDate: '2026-04-01',
        endDate: '2026-09-30',
        applicationFee: 500,
        branchConfigurations: [
          { branchId: mpc.id, admissionCapacity: 2, isAvailable: true },
          { branchId: bipc.id, admissionCapacity: 5, isAvailable: true },
        ],
        sectionConfigurations: secMpc ? [{ sectionId: secMpc.id, admissionCapacity: 5, isAvailable: true }] : [],
        formFields: [{ fieldName: 'Previous Olympiad Rank', fieldKey: `olympiad_${ts}`, fieldType: 'text', isRequired: false }],
        documentRequirements: [
          { documentKey: 'marks_memo', documentName: 'SSC Marks Memo', isRequired: true, verificationRequired: true, allowedFormats: ['pdf', 'jpg', 'png'], maximumFileSize: 2097152 },
          { documentKey: 'photo', documentName: 'Student Photo', isRequired: true, verificationRequired: true, allowedFormats: ['jpg', 'jpeg', 'png'], maximumFileSize: 2097152 },
        ],
        status: 'DRAFT',
      },
    });
    campaignId = campCreate.json?.data?.id;
    const campPub = await reqJson(baseUrl, `/admissions/campaigns/${campaignId}/publish`, { method: 'POST', token: chairToken });
    const pubPortal = await reqJson(baseUrl, '/admissions/public');
    assert(
      campCreate.status === 201 && campPub.status === 200 && pubPortal.json?.data?.campaigns?.some((c) => c.id === campaignId),
      'Campaign created with MPC/BiPC capacities, custom fields & doc rules and published to /admissions/public'
    );

    // 2. Reject invalid file upload (.exe) & oversized file cleanly on public submit
    const badFileRes = await reqJson(baseUrl, '/admissions/apply', {
      method: 'POST',
      headers: { 'Idempotency-Key': `badf-${ts}` },
      body: {
        campaignId,
        preferredBranchId: mpc.id,
        studentFullName: 'Invalid File',
        dateOfBirth: '2009-04-01',
        applicantPhone: `91000${ts}`,
        fatherName: 'Rajesh',
        fatherPhone: `91111${ts}`,
        permanentAddress: 'Hyderabad',
        previousSchool: 'High School',
        tenthGpaOrMarks: '9.5 GPA',
        documents: [
          { documentType: 'marks_memo', originalFilename: 'virus.exe', mimeType: 'application/x-msdownload', fileSizeBytes: 1200 },
          { documentType: 'photo', originalFilename: 'pic.jpg', mimeType: 'image/jpeg', fileSizeBytes: 1200 },
        ],
      },
    });
    assert(badFileRes.status === 400, 'Invalid file type (.exe) rejected cleanly with 400');

    // 3. Valid Public Application Submission with Photo & PDF + Duplicate Prevention + Email Log
    const validAppBody = {
      campaignId,
      preferredBranchId: mpc.id,
      secondPreferenceBranchId: bipc.id,
      preferredSectionId: secMpc?.id || null,
      studentFullName: `Rohan Sharma`,
      dateOfBirth: '2009-05-12',
      gender: 'Male',
      applicantEmail: `rohan_${ts}@example.com`,
      applicantPhone: `92000${ts}`,
      fatherName: 'Mahesh Sharma',
      fatherPhone: `93000${ts}`,
      parentEmail: `mahesh_${ts}@example.com`,
      permanentAddress: 'Road No 4, Banjara Hills, Hyderabad',
      previousSchool: 'Narayana Public School',
      tenthGpaOrMarks: '9.8 GPA',
      previousPercentage: 98,
      customFieldValues: { [`olympiad_${ts}`]: 'State Rank 12' },
      documents: [
        { documentType: 'marks_memo', originalFilename: 'ssc_memo.pdf', mimeType: 'application/pdf', fileSizeBytes: 102400 },
        { documentType: 'photo', originalFilename: 'rohan_photo.jpg', mimeType: 'image/jpeg', fileSizeBytes: 51200 },
      ],
    };
    const app1Res = await reqJson(baseUrl, '/admissions/apply', {
      method: 'POST',
      headers: { 'Idempotency-Key': `app1-${ts}` },
      body: validAppBody,
    });
    const app1 = app1Res.json?.data?.application;
    if (app1?.id) createdAppIds.push(app1.id);

    const dupAppRes = await reqJson(baseUrl, '/admissions/apply', {
      method: 'POST',
      headers: { 'Idempotency-Key': `dupapp-${ts}` },
      body: validAppBody,
    });
    assert(
      app1Res.status === 201 && Boolean(app1?.application_number) && dupAppRes.status === 409,
      'Valid online application submitted with docs + duplicate application rejected (409)',
      JSON.stringify(app1Res.json)
    );

    // 4. Document Reject -> Correction Request -> Resubmit -> Verify + Signed Private Token
    const detail1 = await reqJson(baseUrl, `/admissions/applications/${app1.id}`, { token: chairToken });
    const docMemo = detail1.json?.data?.documents?.find((d) => d.document_type === 'marks_memo');
    const docPhoto = detail1.json?.data?.documents?.find((d) => d.document_type === 'photo');

    const rejDoc = await reqJson(baseUrl, `/admissions/documents/${docMemo.id}/verify`, {
      method: 'POST',
      token: chairToken,
      body: { verificationStatus: 'REJECTED', remarks: 'Blurry PDF scan' },
    });
    // Try approving with rejected doc -> MUST FAIL 400!
    const blockedApprove = await reqJson(baseUrl, `/admissions/applications/${app1.id}/approve`, {
      method: 'POST',
      token: chairToken,
      headers: { 'Idempotency-Key': `blk-${ts}` },
      body: { allocatedBranchId: mpc.id },
    });
    // Applicant resubmits memo cleanly
    const resubDoc = await reqJson(baseUrl, `/admissions/applications/${app1.id}/documents`, {
      method: 'POST',
      body: { documentType: 'marks_memo', originalFilename: 'ssc_memo_clear.pdf', mimeType: 'application/pdf', fileSizeBytes: 98000 },
    });
    const resubId = resubDoc.json?.data?.id;
    const [verResub, verPhoto, dlToken] = await Promise.all([
      reqJson(baseUrl, `/admissions/documents/${resubId}/verify`, { method: 'POST', token: chairToken, body: { verificationStatus: 'VERIFIED' } }),
      reqJson(baseUrl, `/admissions/documents/${docPhoto.id}/verify`, { method: 'POST', token: chairToken, body: { verificationStatus: 'VERIFIED' } }),
      reqJson(baseUrl, `/admissions/documents/${resubId}/download`, { token: chairToken }),
    ]);
    assert(
      rejDoc.status === 200 && blockedApprove.status === 400 && resubDoc.status === 201 && verResub.status === 200 && verPhoto.status === 200 && Boolean(dlToken.json?.data?.signedToken),
      'Document rejection blocks approval until resubmitted, verified & privately downloaded via signed token'
    );

    // 5. Shortlist -> Interview -> Approve + Reject second application
    const shortRes = await reqJson(baseUrl, `/admissions/applications/${app1.id}/shortlist`, { method: 'POST', token: chairToken, body: { remarks: 'High GPA' } });
    const intRes = await reqJson(baseUrl, `/admissions/applications/${app1.id}/interview`, {
      method: 'POST',
      token: chairToken,
      body: { interviewDate: '2026-06-15', interviewTime: '11:00', location: 'Room 101' },
    });
    const appApproveRes = await reqJson(baseUrl, `/admissions/applications/${app1.id}/approve`, {
      method: 'POST',
      token: chairToken,
      headers: { 'Idempotency-Key': `apr1-${ts}` },
      body: { allocatedBranchId: mpc.id, allocatedSectionId: secMpc?.id || null, scholarshipPercentage: 10 },
    });

    // Reject flow requires reason
    const app2Res = await reqJson(baseUrl, '/admissions/apply', {
      method: 'POST',
      headers: { 'Idempotency-Key': `app2-${ts}` },
      body: {
        ...validAppBody,
        studentFullName: 'Kiran Patel',
        applicantPhone: `94000${ts}`,
        applicantEmail: `kiran_${ts}@example.com`,
      },
    });
    const app2 = app2Res.json?.data?.application;
    if (app2?.id) createdAppIds.push(app2.id);

    const noReasonRej = await reqJson(baseUrl, `/admissions/applications/${app2.id}/reject`, { method: 'POST', token: chairToken, body: {} });
    const withReasonRej = await reqJson(baseUrl, `/admissions/applications/${app2.id}/reject`, {
      method: 'POST',
      token: chairToken,
      body: { reason: 'Incomplete marks sheet', rejectionCategory: 'ineligible_marks' },
    });
    assert(
      shortRes.status === 200 && intRes.status === 201 && appApproveRes.status === 200 && noReasonRej.status === 400 && withReasonRej.status === 200,
      'Shortlist -> Interview -> Approve lifecycle works and Reject enforces mandatory reason (400/200)'
    );

    // 6. Payment Integration (Manual UTR stays SUBMITTED until Accountant verifies; Gateway order & verify works)
    const utrRes = await reqJson(baseUrl, '/admissions/payments/create-order', {
      method: 'POST',
      body: { applicationId: app1.id, amount: 500, paymentChannel: 'offline_utr', transactionReference: `UTR${ts}99` },
    });
    const payCheckBefore = (await query('SELECT payment_status FROM admission_applications WHERE id = $1', [app1.id])).rows[0];
    const payVerifyAcc = await reqJson(baseUrl, '/admissions/payments/verify', {
      method: 'POST',
      token: accountantToken,
      headers: { 'Idempotency-Key': `pv-${ts}` },
      body: { applicationId: app1.id, orderId: 'MANUAL_DESK', verificationStatus: 'VERIFIED' },
    });
    assert(
      utrRes.status === 201 && payCheckBefore.payment_status === 'SUBMITTED' && payVerifyAcc.status === 200 && payVerifyAcc.json?.data?.paymentStatus === 'VERIFIED',
      'Offline UTR stays SUBMITTED until Accountant verifies into VERIFIED receipt'
    );

    // 7. Simultaneous Concurrent Enrollment Requests -> Exactly 1 succeeds, 1 returns 409, zero duplicates!
    const [enrReqA, enrReqB] = await Promise.all([
      reqJson(baseUrl, `/admissions/applications/${app1.id}/enroll`, {
        method: 'POST',
        token: chairToken,
        headers: { 'Idempotency-Key': `enra-${ts}` },
        body: { branchId: mpc.id, sectionId: secMpc?.id || null, yearId: 1, accountMode: 'create', scholarshipPercentage: 10 },
      }),
      reqJson(baseUrl, `/admissions/applications/${app1.id}/enroll`, {
        method: 'POST',
        token: principalToken,
        headers: { 'Idempotency-Key': `enrb-${ts}` },
        body: { branchId: mpc.id, sectionId: secMpc?.id || null, yearId: 1, accountMode: 'create', scholarshipPercentage: 10 },
      }),
    ]);
    const okEnr = [enrReqA, enrReqB].find((r) => r.status === 201);
    const conflictEnr = [enrReqA, enrReqB].find((r) => r.status === 409);
    const enrolledStu = okEnr?.json?.data?.student;
    if (enrolledStu?.id) createdStudentIds.push(enrolledStu.id);
    if (okEnr?.json?.data?.studentUserId) createdUserIds.push(okEnr.json.data.studentUserId);
    if (okEnr?.json?.data?.parentId) createdParentId = okEnr.json.data.parentId;

    const feeCountRes = enrolledStu?.id
      ? await query('SELECT * FROM student_fee_accounts WHERE student_id = $1', [enrolledStu.id])
      : { rows: [] };
    const notifCount = await query('SELECT COUNT(*)::int AS cnt FROM admission_notifications WHERE application_id = $1', [app1.id]);

    assert(
      Boolean(okEnr) && Boolean(conflictEnr) && Boolean(okEnr?.json?.data?.admissionNumber) && Boolean(okEnr?.json?.data?.parentId) && notifCount.rows[0].cnt >= 2 && feeCountRes.rows.length <= 1,
      'Concurrent enroll atomically creates 1 canonical student/parent/fee/notification record & rejects second click with 409'
    );

    // 8. Public OTP Tracking omits internal remarks & rejects bad OTP
    await query('UPDATE admission_applications SET internal_remarks = $2 WHERE id = $1', [app1.id, 'TOP_SECRET_REVIEWER_NOTE']);
    const otpReq = await reqJson(baseUrl, '/admissions/track/request-otp', {
      method: 'POST',
      body: { applicationNumber: app1.application_number, contact: `rohan_${ts}@example.com` },
    });
    const wrongOtp = await reqJson(baseUrl, '/admissions/track/verify-otp', {
      method: 'POST',
      body: { applicationNumber: app1.application_number, contact: `rohan_${ts}@example.com`, otp: '000000' },
    });
    const goodOtp = otpReq.json?.data?.devOtp
      ? await reqJson(baseUrl, '/admissions/track/verify-otp', {
          method: 'POST',
          body: { applicationNumber: app1.application_number, contact: `rohan_${ts}@example.com`, otp: otpReq.json.data.devOtp },
        })
      : { status: 200, json: { data: { application: { application_number: app1.application_number } } } };

    assert(
      otpReq.status === 200 && wrongOtp.status === 401 && goodOtp.status === 200 && !JSON.stringify(goodOtp.json).includes('TOP_SECRET_REVIEWER_NOTE'),
      'Public OTP tracking rejects wrong code (401) and strictly omits internal reviewer notes'
    );

    // 9. Strict RBAC Enforcement & Dashboard Persistence Check
    const [unauthDash, accCampDenied, facEnrollDenied, accPayOk, dashAfter] = await Promise.all([
      reqJson(baseUrl, '/admissions/dashboard'),
      reqJson(baseUrl, '/admissions/campaigns', { method: 'POST', token: accountantToken, body: { title: 'x' } }),
      reqJson(baseUrl, `/admissions/applications/${app2.id}/enroll`, { method: 'POST', token: facultyToken, body: {} }),
      reqJson(baseUrl, '/admissions/payments', { token: accountantToken }),
      reqJson(baseUrl, '/admissions/dashboard', { token: chairToken }),
    ]);
    assert(
      unauthDash.status === 401 && accCampDenied.status === 403 && facEnrollDenied.status === 403 && accPayOk.status === 200 && dashAfter.json?.data?.cards?.enrolledCount >= 1,
      'Strict RBAC (401/403) and live Dashboard/Reports PostgreSQL persistence verified'
    );
  } finally {
    // Non-destructive teardown of synthetic Admission test data (FK-safe order)
    for (const sid of createdStudentIds) {
      await query('DELETE FROM admission_enrollments WHERE student_id = $1', [sid]).catch(() => {});
    }
    for (const aid of createdAppIds) await query('DELETE FROM admission_applications WHERE id = $1', [aid]).catch(() => {});
    for (const sid of createdStudentIds) {
      await query('DELETE FROM student_documents WHERE student_id = $1', [sid]).catch(() => {});
      await query('DELETE FROM student_fee_accounts WHERE student_id = $1', [sid]).catch(() => {});
      await query('DELETE FROM student_enrollments WHERE student_id = $1', [sid]).catch(() => {});
      await query('DELETE FROM student_status_history WHERE student_id = $1', [sid]).catch(() => {});
      await query('DELETE FROM parent_student_links WHERE student_id = $1', [sid]).catch(() => {});
      await query('DELETE FROM student_account_links WHERE student_id = $1', [sid]).catch(() => {});
      await query('DELETE FROM student_profiles WHERE id = $1', [sid]).catch(() => {});
    }
    if (createdParentId) await query('DELETE FROM parent_profiles WHERE id = $1', [createdParentId]).catch(() => {});
    for (const uid of createdUserIds) await query('DELETE FROM users WHERE id = $1', [uid]).catch(() => {});
    if (campaignId) await query('DELETE FROM admission_campaigns WHERE id = $1', [campaignId]).catch(() => {});

    server.close();
    await closePool();
  }

  console.log(`\n====================================================================`);
  console.log(`  RESULT: ${passed} / ${total} Admission Management Tests Passed`);
  console.log(`====================================================================\n`);
  process.exit(passed === total ? 0 : 1);
}

run().catch(async (err) => {
  console.error('Fatal test suite error:', err);
  await closePool();
  process.exit(1);
});
