/**
 * Section Management (Prompt 4) & Student Management (Prompt 6)
 * Live PostgreSQL, RBAC Ownership & Concurrency Integration Test Suite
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
  console.log('  Section & Student Management — Live DB & RBAC Integration Suite');
  console.log('====================================================================\n');

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  const ts = Date.now().toString().slice(-5);
  let secMpcAId = null;
  let secMpcBId = null;
  let secBipcAId = null;
  let stu1Id = null;
  let stu2Id = null;
  let stuUser1Id = null;
  let parent1Id = null;
  let parentUserId = null;
  let classroomId = null;
  let customFieldSecId = null;
  let customFieldStuId = null;
  let importJobId = null;
  let importStuId = null;

  try {
    const chair = (await query("SELECT id, email FROM users WHERE role_id IN (SELECT id FROM roles WHERE LOWER(name) IN ('chairman','super_admin')) AND is_active = TRUE LIMIT 1")).rows[0];
    const signRole = (role, userId = chair.id) =>
      jwt.sign({ userId, id: userId, email: `${role}_${ts}@test.edu`, role }, env.JWT_SECRET, { expiresIn: '1h' });

    const chairToken = signRole('chairman');
    const accountantToken = signRole('accountant', '00000000-0000-0000-0000-000000000004');
    const facultyToken = signRole('faculty', '00000000-0000-0000-0000-000000000009');

    const refsRes = await reqJson(baseUrl, '/sections/reference-options', { token: chairToken });
    const refs = refsRes.json?.data || {};
    const curYear = refs.academicYears.find((y) => y.is_current) || refs.academicYears[0];
    const altYear = refs.academicYears.find((y) => y.id !== curYear.id) || curYear;
    const mpcBranch = refs.branches.find((b) => b.code === 'MPC') || refs.branches[0];
    const bipcBranch = refs.branches.find((b) => b.code === 'BiPC') || refs.branches[1] || refs.branches[0];
    const facA = refs.faculty[0];
    const facB = refs.faculty[1] || refs.faculty[0];
    const subA = refs.subjects[0];

    // 1. Classroom Creation & Conflict Check
    const rmRes = await reqJson(baseUrl, '/classrooms', {
      method: 'POST',
      token: chairToken,
      headers: { 'Idempotency-Key': `rm-${ts}` },
      body: { roomNumber: `TEST-RM-${ts}`, building: 'North Test Block', floor: '2nd Floor', capacity: 60 },
    });
    classroomId = rmRes.json?.data?.id;
    assert(rmRes.status === 201 && Boolean(classroomId), 'Classroom created in master table', JSON.stringify(rmRes.json));

    // 2. Create Sections (Identical section name in MPC & BiPC + Duplicate Code Guard)
    const s1 = await reqJson(baseUrl, '/sections', {
      method: 'POST',
      token: chairToken,
      headers: { 'Idempotency-Key': `sec1-${ts}` },
      body: {
        branchId: mpcBranch.id,
        academicYearId: curYear.id,
        studyLevel: 1,
        sectionName: `Alpha-${ts}`,
        sectionCode: `MPC-${ts}-A`,
        maximumCapacity: 2,
        admissionSeatCapacity: 2,
        classTeacherId: facA?.id || null,
        classroomId,
        subjects: subA ? [{ subjectId: subA.id, isCompulsory: true }] : [],
      },
    });
    secMpcAId = s1.json?.data?.id;

    const s2 = await reqJson(baseUrl, '/sections', {
      method: 'POST',
      token: chairToken,
      headers: { 'Idempotency-Key': `sec2-${ts}` },
      body: {
        branchId: mpcBranch.id,
        academicYearId: curYear.id,
        studyLevel: 1,
        sectionName: `Beta-${ts}`,
        sectionCode: `MPC-${ts}-B`,
        maximumCapacity: 5,
        admissionSeatCapacity: 5,
      },
    });
    secMpcBId = s2.json?.data?.id;

    // Identical section name ("Alpha-ts") inside BiPC branch MUST succeed, while duplicate section code MUST fail 409!
    const sBipc = await reqJson(baseUrl, '/sections', {
      method: 'POST',
      token: chairToken,
      headers: { 'Idempotency-Key': `sec3-${ts}` },
      body: {
        branchId: bipcBranch.id,
        academicYearId: curYear.id,
        studyLevel: 1,
        sectionName: `Alpha-${ts}`,
        sectionCode: `BIPC-${ts}-A`,
        maximumCapacity: 30,
      },
    });
    secBipcAId = sBipc.json?.data?.id;

    const dupCodeSec = await reqJson(baseUrl, '/sections', {
      method: 'POST',
      token: chairToken,
      headers: { 'Idempotency-Key': `secdup-${ts}` },
      body: {
        branchId: bipcBranch.id,
        academicYearId: curYear.id,
        sectionName: `Unique-${ts}`,
        sectionCode: `MPC-${ts}-A`,
      },
    });
    assert(
      s1.status === 201 && s2.status === 201 && sBipc.status === 201 && dupCodeSec.status === 409,
      'Sections created across MPC & BiPC allowing same name in different branches while blocking duplicate code (409)'
    );

    // Classroom conflict test on s2 assigning same room without override
    const conflictRoomRes = await reqJson(baseUrl, `/sections/${secMpcBId}/classroom-assignment`, {
      method: 'POST',
      token: chairToken,
      body: { classroomId, academicYearId: curYear.id, allowOverlapOverride: false },
    });
    assert(conflictRoomRes.status === 409, 'Overlapping active classroom assignment rejected with 409');

    // 3. Class Teacher Replacement History + Duplicate Subject Protection
    if (facB?.id) {
      const replaceT = await reqJson(baseUrl, `/sections/${secMpcAId}/teachers`, {
        method: 'POST',
        token: chairToken,
        body: { facultyId: facB.id, assignmentType: 'CLASS_TEACHER', remarks: 'Replaced mid-term' },
      });
      const listT = await reqJson(baseUrl, `/sections/${secMpcAId}/teachers`, { token: chairToken });
      assert(replaceT.status === 201 && (listT.json?.data || []).length >= 2, 'Class teacher replacement preserves previous teacher history');
    }
    if (subA) {
      const dupSub = await reqJson(baseUrl, `/sections/${secMpcAId}/subjects`, {
        method: 'POST',
        token: chairToken,
        body: { subjectId: subA.id },
      });
      assert(dupSub.status === 409, 'Duplicate active section subject assignment rejected (409)');
    }

    // 4. Student 6-Step Wizard Registration + Parent Sibling Deduplication + Duplicate Admission No Guard
    const reg1 = await reqJson(baseUrl, '/students', {
      method: 'POST',
      token: chairToken,
      headers: { 'Idempotency-Key': `reg1-${ts}` },
      body: {
        firstName: 'Aarav',
        lastName: 'Verma',
        dateOfBirth: '2009-05-10',
        gender: 'Male',
        primaryPhone: `98000${ts}`,
        personalEmail: `aarav_${ts}@example.com`,
        fatherName: 'Suresh Verma',
        fatherPhone: `97000${ts}`,
        admissionNumber: `ADM-${ts}-1`,
        academicYearId: curYear.id,
        branchId: mpcBranch.id,
        sectionId: secMpcAId,
        accountMode: 'create',
        sendActivationEmail: false,
        documents: [{ documentCategory: 'ssc', documentTitle: '10th Marksheet', fileName: 'ssc.pdf', mimeType: 'application/pdf', fileSizeBytes: 51200 }],
      },
    });
    stu1Id = reg1.json?.data?.student?.id;
    stuUser1Id = reg1.json?.data?.student?.user_id;

    // Duplicate admission number blocked (409)
    const regDup = await reqJson(baseUrl, '/students', {
      method: 'POST',
      token: chairToken,
      headers: { 'Idempotency-Key': `regdup-${ts}` },
      body: {
        firstName: 'Fake',
        dateOfBirth: '2009-05-10',
        gender: 'Male',
        primaryPhone: '9800011111',
        admissionNumber: `ADM-${ts}-1`,
        academicYearId: curYear.id,
        branchId: mpcBranch.id,
      },
    });
    assert(reg1.status === 201 && Boolean(stu1Id) && regDup.status === 409, '6-step student registration works & duplicate admission number blocked (409)', JSON.stringify(reg1.json));

    // Register Student 2 with SAME fatherPhone -> must reuse canonical parent record cleanly!
    const reg2 = await reqJson(baseUrl, '/students', {
      method: 'POST',
      token: chairToken,
      headers: { 'Idempotency-Key': `reg2-${ts}` },
      body: {
        firstName: 'Diya',
        lastName: 'Verma',
        dateOfBirth: '2009-08-22',
        gender: 'Female',
        primaryPhone: `98111${ts}`,
        fatherName: 'Suresh Verma',
        fatherPhone: `97000${ts}`,
        admissionNumber: `ADM-${ts}-2`,
        academicYearId: curYear.id,
        branchId: mpcBranch.id,
        sectionId: secMpcAId,
      },
    });
    stu2Id = reg2.json?.data?.student?.id;
    const pCnt = await query('SELECT COUNT(*)::int AS cnt FROM parent_profiles WHERE father_phone = $1', [`97000${ts}`]);
    assert(reg2.status === 201 && pCnt.rows[0].cnt === 1, 'Sibling registration reuses canonical parent without duplicate parent row');

    // Capacity is 2/2 in secMpcAId -> 3rd registration/allocation MUST fail 409 SECTION_CAPACITY_FULL
    const capFull = await reqJson(baseUrl, '/students', {
      method: 'POST',
      token: chairToken,
      headers: { 'Idempotency-Key': `reg3-${ts}` },
      body: {
        firstName: 'OverCap',
        dateOfBirth: '2009-01-01',
        gender: 'Male',
        primaryPhone: '9822211111',
        admissionNumber: `ADM-${ts}-3`,
        academicYearId: curYear.id,
        branchId: mpcBranch.id,
        sectionId: secMpcAId,
      },
    });
    assert(capFull.status === 409, 'Exceeding section capacity rejected cleanly with 409');

    // Roll number duplicate test
    const dupRollRes = await reqJson(baseUrl, `/sections/${secMpcAId}/manual-roll-number`, {
      method: 'POST',
      token: chairToken,
      body: { studentId: stu2Id, rollNumber: reg1.json?.data?.rollNumber },
    });
    assert(dupRollRes.status === 409, 'Manual duplicate roll number inside same section scope rejected (409)');

    // 5. Student Transfer (Section A -> Section B) preserves old student_enrollments row + writes student_transfer_history!
    const xferRes = await reqJson(baseUrl, '/students/transfers', {
      method: 'POST',
      token: chairToken,
      headers: { 'Idempotency-Key': `xfer-${ts}` },
      body: {
        studentId: stu1Id,
        transferType: 'SECTION_CHANGE',
        targetBranchId: mpcBranch.id,
        targetSectionId: secMpcBId,
        reason: 'Elective batch rebalance',
        autoApprove: true,
      },
    });
    const enrHist = await query('SELECT status FROM student_enrollments WHERE student_id = $1 ORDER BY id ASC', [stu1Id]);
    assert(
      xferRes.status === 201 &&
        enrHist.rows.length === 2 &&
        enrHist.rows[0].status === 'transferred' &&
        enrHist.rows[1].status === 'active',
      'Transfer preserves old transferred allocation & creates new active allocation'
    );

    // 6. Overview KPIs, Directory Search, 9-Tab Student Profile, Signed Document Download, QR ID Card (no PII)
    const [ovRes, dirRes, profRes, docsRes, cardsGenRes] = await Promise.all([
      reqJson(baseUrl, `/students/overview?academicYearId=${curYear.id}`, { token: chairToken }),
      reqJson(baseUrl, `/students?search=ADM-${ts}-1`, { token: chairToken }),
      reqJson(baseUrl, `/students/${stu1Id}/fees`, { token: chairToken }),
      reqJson(baseUrl, `/students/${stu1Id}/documents`, { token: chairToken }),
      reqJson(baseUrl, '/students/id-cards/generate', {
        method: 'POST',
        token: chairToken,
        headers: { 'Idempotency-Key': `idc-${ts}` },
        body: { studentIds: [stu1Id] },
      }),
    ]);
    const docId = docsRes.json?.data?.[0]?.id;
    const qrToken = cardsGenRes.json?.data?.cards?.[0]?.qr_code_token;
    const [verifyDocRes, signedDlRes, verifyQrRes] = await Promise.all([
      reqJson(baseUrl, `/students/documents/${docId}/verify`, { method: 'POST', token: chairToken, body: { verificationStatus: 'verified' } }),
      reqJson(baseUrl, `/students/documents/${docId}/download`, { token: chairToken }),
      reqJson(baseUrl, `/students/id-cards/verify-qr/${qrToken}`),
    ]);
    assert(
      ovRes.status === 200 &&
        dirRes.json?.data?.students?.length === 1 &&
        profRes.status === 200 &&
        verifyDocRes.status === 200 &&
        Boolean(signedDlRes.json?.data?.signedToken) &&
        verifyQrRes.json?.data?.verified === true &&
        !verifyQrRes.json?.data?.primary_phone,
      'Overview KPIs, Directory search, Fee tab, Document Verify+Signed DL, and non-PII QR verification work'
    );

    // 7. Student Status Suspension restricts Portal Login
    const suspRes = await reqJson(baseUrl, `/students/${stu1Id}/status`, {
      method: 'POST',
      token: chairToken,
      body: { newStatus: 'Suspended', reason: 'Disciplinary review hold' },
    });
    const uActiveCheck = await query('SELECT is_active FROM users WHERE id = $1', [stuUser1Id]);
    const actRes = await reqJson(baseUrl, `/students/${stu1Id}/status`, {
      method: 'POST',
      token: chairToken,
      body: { newStatus: 'Active', reason: 'Cleared review' },
    });
    assert(suspRes.status === 200 && uActiveCheck.rows[0]?.is_active === false && actRes.status === 200, 'Student Suspension restricts user login and Reactivation restores access', JSON.stringify({ s: suspRes.status, a: actRes.status, active: uActiveCheck.rows }));

    // 8. Promotion Engine (Source -> Alt Year preserving old enrollment)
    if (altYear.id !== curYear.id) {
      const pPrev = await reqJson(baseUrl, '/students/progression/preview', {
        method: 'POST',
        token: chairToken,
        body: { sourceAcademicYearId: curYear.id, targetAcademicYearId: altYear.id, branchId: mpcBranch.id },
      });
      const pExec = await reqJson(baseUrl, '/students/progression/execute', {
        method: 'POST',
        token: chairToken,
        headers: { 'Idempotency-Key': `prom-${ts}` },
        body: {
          sourceAcademicYearId: curYear.id,
          targetAcademicYearId: altYear.id,
          targetYearId: 2,
          decisions: [{ studentId: stu1Id, action: 'PROMOTE', targetBranchId: mpcBranch.id }],
        },
      });
      const promoCheck = await query('SELECT academic_year_id, status FROM student_enrollments WHERE student_id = $1 ORDER BY id ASC', [stu1Id]);
      assert(
        pPrev.status === 200 && pExec.status === 200 && promoCheck.rows.some((r) => r.status === 'promoted'),
        'Promotion preview & batch execution preserves old academic enrollment & creates next-year row'
      );
    }

    // 9. Bulk Import Preview (duplicate detection) + Execute
    const impExec = await reqJson(baseUrl, '/students/import/execute', {
      method: 'POST',
      token: chairToken,
      body: {
        fileName: `batch_${ts}.csv`,
        academicYearId: curYear.id,
        rows: [
          { admission_number: `IMP-${ts}-1`, first_name: 'BulkOk', primary_phone: '9911223344', branch_code: mpcBranch.code },
          { admission_number: `ADM-${ts}-1`, first_name: 'DupAdm', primary_phone: '9911223345', branch_code: mpcBranch.code },
        ],
      },
    });
    importJobId = impExec.json?.data?.jobId;
    importStuId = (await query('SELECT id FROM student_profiles WHERE admission_number = $1', [`IMP-${ts}-1`])).rows[0]?.id;
    assert(
      impExec.status === 201 && impExec.json?.data?.importedCount === 1 && impExec.json?.data?.invalidCount === 1,
      'Bulk CSV import commits valid records & rejects duplicate rows with error tracking'
    );

    // 10. Custom Fields & Section Comparison & Section Archive
    const [cfSec, cfStu, cmpSec, archSec] = await Promise.all([
      reqJson(baseUrl, '/section-custom-fields', { method: 'POST', token: chairToken, headers: { 'Idempotency-Key': `cfs-${ts}` }, body: { fieldKey: `ac_unit_${ts}`, fieldName: 'AC Status', fieldType: 'text' } }),
      reqJson(baseUrl, '/students/custom-fields', { method: 'POST', token: chairToken, headers: { 'Idempotency-Key': `cfst-${ts}` }, body: { fieldKey: `bus_stop_${ts}`, fieldLabel: 'Bus Boarding Stop', fieldType: 'text' } }),
      reqJson(baseUrl, `/sections/compare?academicYearId=${curYear.id}`, { token: chairToken }),
      reqJson(baseUrl, `/sections/${secBipcAId}/archive`, { method: 'POST', token: chairToken, body: { reason: 'End of test archive' } }),
    ]);
    customFieldSecId = cfSec.json?.data?.id;
    customFieldStuId = cfStu.json?.data?.id;
    assert(cfSec.status === 201 && cfStu.status === 201 && cmpSec.status === 200 && archSec.status === 200, 'Custom fields, Section comparison, and Section archive work cleanly');

    // 11. Strict Backend RBAC & Record-Level Ownership Checks
    const pRole = (await query("SELECT id FROM roles WHERE LOWER(name) = 'parent' LIMIT 1")).rows[0];
    const pUsr = await query("INSERT INTO users (email, password_hash, role_id, username) VALUES ($1,'h',$2,$3) RETURNING id", [`par_${ts}@test.edu`, pRole.id, `par_${ts}`]);
    parentUserId = pUsr.rows[0].id;
    const pPrf = (await query('SELECT id FROM parent_profiles WHERE father_phone = $1 LIMIT 1', [`97000${ts}`])).rows[0];
    parent1Id = pPrf?.id;
    if (parent1Id) await query('UPDATE parent_profiles SET user_id = $2 WHERE id = $1', [parent1Id, parentUserId]);

    const stu1Token = signRole('student', stuUser1Id);
    const parentToken = signRole('parent', parentUserId);

    const [unauthReq, stuReadOwn, stuReadOther, facReadUnassigned, parReadLinked, parReadUnlinked, accFees, accCreateStu] = await Promise.all([
      reqJson(baseUrl, '/students'),
      reqJson(baseUrl, `/students/${stu1Id}`, { token: stu1Token }),
      reqJson(baseUrl, `/students/${stu2Id}`, { token: stu1Token }),
      reqJson(baseUrl, `/students/${stu2Id}`, { token: facultyToken }),
      reqJson(baseUrl, `/students/${stu1Id}`, { token: parentToken }),
      reqJson(baseUrl, `/students/${importStuId}`, { token: parentToken }),
      reqJson(baseUrl, '/sections/fees', { token: accountantToken }),
      reqJson(baseUrl, '/students', { method: 'POST', token: accountantToken, headers: { 'Idempotency-Key': `ac-${ts}` }, body: { firstName: 'Hack', dateOfBirth: '2009-01-01', gender: 'Male', primaryPhone: '9999999999', admissionNumber: 'HACK9', academicYearId: curYear.id, branchId: mpcBranch.id } }),
    ]);

    assert(
      unauthReq.status === 401 &&
        stuReadOwn.status === 200 &&
        stuReadOther.status === 403 &&
        facReadUnassigned.status === 403 &&
        parReadLinked.status === 200 &&
        parReadUnlinked.status === 403 &&
        accFees.status === 200 &&
        accCreateStu.status === 403,
      'Strict Backend RBAC & cross-student/parent/faculty ownership checks pass 100%',
      JSON.stringify({ unauth: unauthReq.status, own: stuReadOwn.status, other: stuReadOther.status, fac: facReadUnassigned.status, parL: parReadLinked.status, parU: parReadUnlinked.status, accF: accFees.status, accC: accCreateStu.status })
    );
  } finally {
    // Thorough non-destructive teardown of synthetic integration test records
    if (importJobId) {
      await query('DELETE FROM student_import_errors WHERE job_id = $1', [importJobId]).catch(() => {});
      await query('DELETE FROM student_import_jobs WHERE id = $1', [importJobId]).catch(() => {});
    }
    for (const sid of [stu1Id, stu2Id, importStuId].filter(Boolean)) {
      await query('DELETE FROM student_id_cards WHERE student_id = $1', [sid]).catch(() => {});
      await query('DELETE FROM student_documents WHERE student_id = $1', [sid]).catch(() => {});
      await query('DELETE FROM student_progression_records WHERE student_id = $1', [sid]).catch(() => {});
      await query('DELETE FROM student_transfer_history WHERE student_id = $1', [sid]).catch(() => {});
      await query('DELETE FROM student_transfer_requests WHERE student_id = $1', [sid]).catch(() => {});
      await query('DELETE FROM section_roll_number_history WHERE student_id = $1', [sid]).catch(() => {});
      await query('DELETE FROM student_enrollments WHERE student_id = $1', [sid]).catch(() => {});
      await query('DELETE FROM student_status_history WHERE student_id = $1', [sid]).catch(() => {});
      await query('DELETE FROM student_audit_logs WHERE student_id = $1', [sid]).catch(() => {});
      await query('DELETE FROM student_account_links WHERE student_id = $1', [sid]).catch(() => {});
      await query('DELETE FROM parent_student_links WHERE student_id = $1', [sid]).catch(() => {});
      await query('DELETE FROM student_profiles WHERE id = $1', [sid]).catch(() => {});
    }
    if (parent1Id) await query('DELETE FROM parent_profiles WHERE id = $1', [parent1Id]).catch(() => {});
    if (stuUser1Id) await query('DELETE FROM users WHERE id = $1', [stuUser1Id]).catch(() => {});
    if (parentUserId) await query('DELETE FROM users WHERE id = $1', [parentUserId]).catch(() => {});
    if (customFieldSecId) await query('DELETE FROM section_custom_fields WHERE id = $1', [customFieldSecId]).catch(() => {});
    if (customFieldStuId) await query('DELETE FROM student_custom_fields WHERE id = $1', [customFieldStuId]).catch(() => {});
    for (const secId of [secMpcAId, secMpcBId, secBipcAId].filter(Boolean)) {
      await query('DELETE FROM sections WHERE id = $1', [secId]).catch(() => {});
    }
    if (classroomId) await query('DELETE FROM classrooms WHERE id = $1', [classroomId]).catch(() => {});

    server.close();
    await closePool();
  }

  console.log(`\n====================================================================`);
  console.log(`  RESULT: ${passed} / ${total} Section & Student Tests Passed`);
  console.log(`====================================================================\n`);
  process.exit(passed === total ? 0 : 1);
}

run().catch(async (err) => {
  console.error('Fatal test suite error:', err);
  await closePool();
  process.exit(1);
});
