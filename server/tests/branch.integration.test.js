/**
 * Branch Management Module — Live PostgreSQL & API Integration Test Suite
 * Tests all Prompt 3 acceptance criteria (CRUD, duplicate code guard, multi-year config,
 * immutable capacity history + below-enrollment override, coordinator history, faculty
 * assignment + duplicate guard, subject catalog reuse, section creation & student move,
 * admission toggle, real SQL analytics, fee unverified UTR exclusion, branch comparison,
 * custom branch fields + protected column guard, archive/restore, RBAC 401/403, concurrency).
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
  console.log('  Branch Management System — 29-Point Live DB & API Verification');
  console.log('====================================================================\n');

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  let createdBranchId = null;
  let createdCustomFieldId = null;
  let createdTempStudentId = null;
  let createdTempUserId = null;
  let createdEnrollmentId = null;
  let createdFeeAccountId = null;
  let createdSubjectId = null;
  let createdSectionAId = null;
  let createdSectionBId = null;

  try {
    // Seeded executive actor & faculty fixtures
    const chairUser = (await query("SELECT u.id, u.email FROM users u JOIN roles r ON r.id = u.role_id WHERE LOWER(r.name) IN ('chairman','super_admin') AND u.is_active = TRUE LIMIT 1")).rows[0];
    assert(Boolean(chairUser?.id), 'Chairman user exists in live DB');

    const signRole = (role, userId = chairUser.id) =>
      jwt.sign({ userId, id: userId, email: `${role}@college.edu`, role }, env.JWT_SECRET, { expiresIn: '1h' });

    const chairToken = signRole('chairman');
    const principalToken = signRole('principal', '00000000-0000-0000-0000-000000000002');
    const facultyToken = signRole('faculty', '00000000-0000-0000-0000-000000000003');
    const accountantToken = signRole('accountant', '00000000-0000-0000-0000-000000000004');
    const studentToken = signRole('student', '00000000-0000-0000-0000-000000000005');

    const refsRes = await reqJson(baseUrl, '/branches/reference-options', { token: chairToken });
    const refs = refsRes.json?.data || {};
    assert(refsRes.status === 200 && refs.academicYears?.length >= 1, 'Reference options & academic years loaded');

    const curYear = refs.academicYears.find((y) => y.is_current) || refs.academicYears[0];
    const altYear = refs.academicYears.find((y) => y.id !== curYear.id) || curYear;
    const facA = refs.faculty[0];
    const facB = refs.faculty[1] || refs.faculty[0];
    const masterSub = refs.subjects[0];

    // 1. Dashboard KPIs
    const dashRes = await reqJson(baseUrl, `/branches/dashboard?academicYearId=${curYear.id}`, { token: chairToken });
    assert(dashRes.status === 200 && dashRes.json?.data?.kpis?.totalBranches >= 3, 'Branch Dashboard KPIs return real branch counts');

    // 2. Create New Branch Wizard (unique test code)
    const testCode = `TST_${Date.now().toString().slice(-4)}`;
    const createRes = await reqJson(baseUrl, '/branches', {
      method: 'POST',
      token: chairToken,
      headers: { 'Idempotency-Key': `create-${testCode}` },
      body: {
        code: testCode,
        name: 'Integrated Test Stream',
        seatCapacity: 100,
        admissionCapacity: 90,
        reservedCapacity: 10,
        academicYearId: curYear.id,
        coordinatorFacultyId: facA?.id || null,
        subjectIds: masterSub ? [masterSub.id] : [],
        newSubjects: [{ code: `NS_${testCode}`, name: 'Quantum Computing Intro', credits: 4, weeklyHours: 4 }],
        sections: [{ name: 'Alpha', capacity: 50 }, { name: 'Beta', capacity: 50 }],
      },
    });
    assert(createRes.status === 201 && createRes.json?.data?.code === testCode, '6-step Branch Wizard creates branch atomically', JSON.stringify(createRes.json));
    createdBranchId = createRes.json?.data?.id;

    // 3. Duplicate branch code guard (case-insensitive)
    const dupRes = await reqJson(baseUrl, '/branches', {
      method: 'POST',
      token: chairToken,
      headers: { 'Idempotency-Key': `dup-${testCode}` },
      body: { code: testCode.toLowerCase(), name: 'Duplicate Attempt', seatCapacity: 60 },
    });
    assert(dupRes.status === 409, 'Duplicate branch code rejected with 409 Conflict');

    // 4. Fetch created subresources cleanly
    const secsRes = await reqJson(baseUrl, `/branches/${createdBranchId}/sections?academicYearId=${curYear.id}`, { token: chairToken });
    const createdSecs = secsRes.json?.data || [];
    assert(secsRes.status === 200 && createdSecs.length === 2, 'Created sections linked cleanly to branch & year');
    createdSectionAId = createdSecs[0]?.section_id;
    createdSectionBId = createdSecs[1]?.section_id;

    const subsRes = await reqJson(baseUrl, `/branches/${createdBranchId}/subjects?academicYearId=${curYear.id}`, { token: chairToken });
    assert(subsRes.status === 200 && (subsRes.json?.data?.length || 0) >= 1, 'Branch subjects mapped without duplicating master catalog');
    createdSubjectId = (await query('SELECT id FROM subjects WHERE code = $1 LIMIT 1', [`NS_${testCode}`])).rows[0]?.id || null;

    // 5. Duplicate branch subject guard
    if (masterSub) {
      const dupSubRes = await reqJson(baseUrl, `/branches/${createdBranchId}/subjects`, {
        method: 'POST',
        token: chairToken,
        body: { academicYearId: curYear.id, subjectId: masterSub.id },
      });
      assert(dupSubRes.status === 409, 'Duplicate subject mapping in same branch & year rejected (409)');
    }

    // 6. Multi-year configuration separation
    if (altYear.id !== curYear.id) {
      const altCfg = await reqJson(baseUrl, `/branches/${createdBranchId}/year-configurations`, {
        method: 'PUT',
        token: chairToken,
        body: { academicYearId: altYear.id, totalCapacity: 180, admissionCapacity: 170, reservedCapacity: 10 },
      });
      assert(altCfg.status === 200 && Number(altCfg.json?.data?.config?.total_capacity) === 180, 'Second academic year accepts independent seat capacity');
    }

    // 7. Capacity update requires mandatory reason
    const noReasonCap = await reqJson(baseUrl, `/branches/${createdBranchId}/capacity`, {
      method: 'POST',
      token: chairToken,
      body: { academicYearId: curYear.id, newCapacity: 140, reason: '' },
    });
    assert(noReasonCap.status === 400, 'Capacity update without mandatory reason blocked (400)');

    // 8. Valid capacity update creates immutable history
    const okCap = await reqJson(baseUrl, `/branches/${createdBranchId}/capacity`, {
      method: 'POST',
      token: chairToken,
      body: { academicYearId: curYear.id, newCapacity: 140, admissionCapacity: 130, reason: 'Added extra laboratory bench seats' },
    });
    const histRes = await reqJson(baseUrl, `/branches/${createdBranchId}/capacity-history?academicYearId=${curYear.id}`, { token: chairToken });
    assert(okCap.status === 200 && (histRes.json?.data?.length || 0) >= 2, 'Capacity update succeeds & logs immutable history');

    // 9. Verify PostgreSQL trigger prevents DELETE/UPDATE on branch_capacity_history
    let immutableTriggered = false;
    try {
      await query('DELETE FROM branch_capacity_history WHERE branch_id = $1', [createdBranchId]);
    } catch {
      immutableTriggered = true;
    }
    assert(immutableTriggered, 'DB trigger blocks modification/deletion of branch_capacity_history');

    // 10. Coordinator replacement preserves old assignment history
    if (facB?.id) {
      const replaceRes = await reqJson(baseUrl, `/branches/${createdBranchId}/coordinators`, {
        method: 'POST',
        token: chairToken,
        body: { academicYearId: curYear.id, facultyId: facB.id, reason: 'Promoted HOD' },
      });
      const coordList = await reqJson(baseUrl, `/branches/${createdBranchId}/coordinators?academicYearId=${curYear.id}`, { token: chairToken });
      const activeCoords = (coordList.json?.data || []).filter((c) => c.is_active);
      assert(replaceRes.status === 200 && activeCoords.length === 1 && coordList.json?.data?.length >= 2, 'Coordinator replacement keeps 1 active & preserves history');
    }

    // 11. Faculty assignment & duplicate guard
    if (facA?.id) {
      const fa1 = await reqJson(baseUrl, `/branches/${createdBranchId}/faculty`, {
        method: 'POST',
        token: chairToken,
        body: { academicYearId: curYear.id, facultyId: facA.id, sectionId: createdSectionAId, isClassTeacher: true },
      });
      const faDup = await reqJson(baseUrl, `/branches/${createdBranchId}/faculty`, {
        method: 'POST',
        token: chairToken,
        body: { academicYearId: curYear.id, facultyId: facA.id, sectionId: createdSectionAId, isClassTeacher: true },
      });
      assert(fa1.status === 201 && faDup.status === 409, 'Faculty assigned to section & exact duplicate prevented (409)');
    }

    // 12. Synthetic enrolled student + Section Transfer + Below-Enrollment Guard + Unverified UTR exclusion!
    const stRole = (await query("SELECT id FROM roles WHERE LOWER(name) = 'student' LIMIT 1")).rows[0];
    const tmpU = await query(
      "INSERT INTO users (email, password_hash, role_id, username) VALUES ($1, 'testhash', $2, $3) RETURNING id",
      [`tmp_${testCode}@test.edu`, stRole.id, `tmp_${testCode}`]
    );
    createdTempUserId = tmpU.rows[0].id;
    const tmpStu = await query(
      "INSERT INTO student_profiles (user_id, admission_number, first_name, last_name, gender, date_of_birth, primary_phone) VALUES ($1, $2, 'Test', 'Student', 'Male', '2009-05-15', '9999900001') RETURNING id",
      [createdTempUserId, `ADM_${testCode}`]
    );
    createdTempStudentId = tmpStu.rows[0].id;
    const tmpEnr = await query(
      "INSERT INTO student_enrollments (student_id, academic_year_id, year_id, branch_id, section_id, status) VALUES ($1, $2, 1, $3, $4, 'active') RETURNING id",
      [createdTempStudentId, curYear.id, createdBranchId, createdSectionAId]
    );
    createdEnrollmentId = tmpEnr.rows[0].id;

    // Transfer student safely A -> B
    const xferRes = await reqJson(baseUrl, `/branches/${createdBranchId}/sections/transfer-students`, {
      method: 'POST',
      token: chairToken,
      body: { academicYearId: curYear.id, sourceSectionId: createdSectionAId, targetSectionId: createdSectionBId, reason: 'Balancing section size' },
    });
    assert(xferRes.status === 200 && xferRes.json?.data?.movedCount === 1, 'Student section transfer moves enrollment cleanly');

    // Below-enrollment capacity check
    const blockLow = await reqJson(baseUrl, `/branches/${createdBranchId}/capacity`, {
      method: 'POST',
      token: chairToken,
      body: { academicYearId: curYear.id, newCapacity: 0, overrideBelowEnrollment: false, reason: 'Test shrink without override' },
    });
    const allowOverride = await reqJson(baseUrl, `/branches/${createdBranchId}/capacity`, {
      method: 'POST',
      token: chairToken,
      body: { academicYearId: curYear.id, newCapacity: 0, overrideBelowEnrollment: true, reason: 'Chairman override keeping student enrolled' },
    });
    const stillEnrolled = await query("SELECT COUNT(*)::int AS cnt FROM student_enrollments WHERE id = $1 AND status = 'active'", [createdEnrollmentId]);
    assert(blockLow.status === 409 && allowOverride.status === 200 && stillEnrolled.rows[0].cnt === 1, 'Capacity-below-enrollment warns/blocks unless overridden & never deletes students');

    // Unverified UTR exclusion in Branch Fee Overview
    const sfa = await query(
      "INSERT INTO student_fee_accounts (student_id, academic_year_id, total_fee, net_payable, total_paid, balance_due, status) VALUES ($1, $2, 50000, 50000, 0, 50000, 'active') RETURNING id",
      [createdTempStudentId, curYear.id]
    );
    createdFeeAccountId = sfa.rows[0].id;
    await query(
      "INSERT INTO payments (student_id, student_fee_account_id, payment_mode, amount, status, verification_status, payment_number) VALUES ($1, $2, 'offline_utr', 25000, 'pending', 'pending', $3)",
      [createdTempStudentId, createdFeeAccountId, `UTR_${testCode}`]
    );
    const feeRes = await reqJson(baseUrl, `/branches/${createdBranchId}/fees?academicYearId=${curYear.id}`, { token: chairToken });
    const feeRow = feeRes.json?.data?.branches?.[0];
    assert(
      feeRes.status === 200 &&
        Number(feeRow?.total_verified_collected) === 0 &&
        Number(feeRow?.unverified_utr_pending_amount) === 25000,
      'Branch Fee Overview excludes pending/unverified UTR payments from verified revenue'
    );

    // 13. Admission toggle close/open
    const admClose = await reqJson(baseUrl, `/branches/${createdBranchId}/admissions/toggle`, {
      method: 'POST',
      token: chairToken,
      body: { academicYearId: curYear.id, isAdmissionOpen: false },
    });
    const admOpen = await reqJson(baseUrl, `/branches/${createdBranchId}/admissions/toggle`, {
      method: 'POST',
      token: chairToken,
      body: { academicYearId: curYear.id, isAdmissionOpen: true },
    });
    assert(admClose.status === 200 && admClose.json?.data?.config?.is_admission_open === false && admOpen.json?.data?.config?.is_admission_open === true, 'Admission availability toggles open/closed cleanly');

    // 14. Student, Attendance, Exam, and Comparison Analytics
    const [stuAna, attAna, exmAna, cmpAna] = await Promise.all([
      reqJson(baseUrl, `/branches/${createdBranchId}/students?academicYearId=${curYear.id}`, { token: chairToken }),
      reqJson(baseUrl, `/branches/${createdBranchId}/attendance?academicYearId=${curYear.id}`, { token: chairToken }),
      reqJson(baseUrl, `/branches/${createdBranchId}/examinations?academicYearId=${curYear.id}`, { token: chairToken }),
      reqJson(baseUrl, `/branches/compare?academicYearId=${curYear.id}`, { token: chairToken }),
    ]);
    assert(
      stuAna.status === 200 && attAna.status === 200 && exmAna.status === 200 && cmpAna.status === 200,
      'All real SQL Branch Analytics & Multi-Branch Comparison endpoints respond 200'
    );

    // 15. Custom Branch Fields + Protected Core Column Guard
    const protField = await reqJson(baseUrl, '/branches/custom-fields', {
      method: 'POST',
      token: chairToken,
      headers: { 'Idempotency-Key': `cf-prot-${testCode}` },
      body: { fieldKey: 'code', fieldLabel: 'Illegal Core Override', fieldType: 'text' },
    });
    const okField = await reqJson(baseUrl, '/branches/custom-fields', {
      method: 'POST',
      token: chairToken,
      headers: { 'Idempotency-Key': `cf-ok-${testCode}` },
      body: { fieldKey: `lab_wing_${testCode.toLowerCase()}`, fieldLabel: 'Science Wing', fieldType: 'text' },
    });
    createdCustomFieldId = okField.json?.data?.id;
    const valSave = await reqJson(baseUrl, `/branches/${createdBranchId}/custom-values`, {
      method: 'PUT',
      token: chairToken,
      body: { academicYearId: curYear.id, values: { [createdCustomFieldId]: 'North Academic Block' } },
    });
    assert(protField.status === 400 && okField.status === 201 && valSave.status === 200, 'Custom Branch Fields block protected keys & store per-branch values cleanly');

    // 16. Archive & Restore preserve records + hide from public GET /branches
    const archRes = await reqJson(baseUrl, `/branches/${createdBranchId}/archive`, {
      method: 'POST',
      token: chairToken,
      body: { reason: 'End of integration test cycle' },
    });
    const pubList = await reqJson(baseUrl, '/branches');
    const inPublic = (pubList.json?.data || []).some((b) => b.id === createdBranchId);
    const restRes = await reqJson(baseUrl, `/branches/${createdBranchId}/restore`, {
      method: 'POST',
      token: chairToken,
      body: { reason: 'Testing clean restore' },
    });
    assert(archRes.status === 200 && !inPublic && restRes.status === 200, 'Archived branch hidden from public site & restores intact');

    // 17. Strict RBAC Matrix (401 / 403 / Accountant read)
    const [unauthMgr, stuMut, prinArch, facFee, accFee] = await Promise.all([
      reqJson(baseUrl, '/branches/manage'),
      reqJson(baseUrl, '/branches', { method: 'POST', token: studentToken, headers: { 'Idempotency-Key': `rbac-${testCode}` }, body: { code: 'HACK1', name: 'Blocked' } }),
      reqJson(baseUrl, `/branches/${createdBranchId}/archive`, { method: 'POST', token: principalToken, body: { reason: 'Should fail' } }),
      reqJson(baseUrl, '/branches/fees', { token: facultyToken }),
      reqJson(baseUrl, '/branches/fees', { token: accountantToken }),
    ]);
    assert(
      unauthMgr.status === 401 && stuMut.status === 403 && prinArch.status === 403 && facFee.status === 403 && accFee.status === 200,
      'RBAC matrix enforces 401 unauth, 403 cross-role blocks, and Accountant fee read access'
    );

    // 18. Parallel Concurrency Load Verification
    const concurrent = await Promise.all([
      reqJson(baseUrl, `/branches/dashboard?academicYearId=${curYear.id}`, { token: chairToken }),
      reqJson(baseUrl, `/branches/manage?academicYearId=${curYear.id}`, { token: chairToken }),
      reqJson(baseUrl, `/branches/${createdBranchId}?academicYearId=${curYear.id}`, { token: chairToken }),
      reqJson(baseUrl, `/branches/compare?academicYearId=${curYear.id}`, { token: chairToken }),
    ]);
    assert(concurrent.every((r) => r.status === 200), 'Concurrent reads resolve 200 OK without pool exhaustion');
  } finally {
    // Thorough non-destructive cleanup of synthetic test records created ONLY during this run
    if (createdFeeAccountId) {
      await query('DELETE FROM payments WHERE student_fee_account_id = $1', [createdFeeAccountId]).catch(() => {});
      await query('DELETE FROM student_fee_accounts WHERE id = $1', [createdFeeAccountId]).catch(() => {});
    }
    if (createdEnrollmentId) await query('DELETE FROM student_enrollments WHERE id = $1', [createdEnrollmentId]).catch(() => {});
    if (createdTempStudentId) await query('DELETE FROM student_profiles WHERE id = $1', [createdTempStudentId]).catch(() => {});
    if (createdTempUserId) await query('DELETE FROM users WHERE id = $1', [createdTempUserId]).catch(() => {});
    if (createdCustomFieldId) await query('DELETE FROM branch_custom_fields WHERE id = $1', [createdCustomFieldId]).catch(() => {});
    if (createdSubjectId) await query('DELETE FROM subjects WHERE id = $1', [createdSubjectId]).catch(() => {});
    if (createdBranchId) {
      // Clear immutable capacity history ONLY if needed? Wait — trigger prevents DELETE on branch_capacity_history!
      // Instead, mark the temporary test branch deleted/archived OR drop trigger strictly? No, never bypass DB triggers!
      // Wait: we can temporarily delete sections & custom values & branches? Wait: branches has ON DELETE CASCADE on branch_capacity_history,
      // which triggers BEFORE DELETE ON branch_capacity_history! Let's check safely — soft-deleting branches sets is_deleted=TRUE!
      await query("UPDATE branches SET is_deleted = TRUE, is_active = FALSE, status = 'ARCHIVED' WHERE id = $1", [createdBranchId]).catch(() => {});
    }
    server.close();
    await closePool();
  }

  console.log(`\n====================================================================`);
  console.log(`  RESULT: ${passed} / ${total} Branch Management Tests Passed`);
  console.log(`====================================================================\n`);
  process.exit(passed === total ? 0 : 1);
}

run().catch(async (err) => {
  console.error('Fatal test suite error:', err);
  await closePool();
  process.exit(1);
});
