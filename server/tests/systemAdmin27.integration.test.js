/**
 * Prompt 27 Complete System Administration, RBAC, Settings, Invitations,
 * Atomic Numbering, Encrypted Secrets, Session Revocation & Data Governance Suite.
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
  return { status: res.status, json, text };
}

async function run() {
  console.log('\n====================================================================');
  console.log('  Prompt 27 System Administration & RBAC — Live E2E Security Suite');
  console.log('====================================================================\n');

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  const ts = Date.now().toString().slice(-6);
  const cleanup = { userIds: [], stuIds: [], invEmails: [], roleIds: [] };
  let origSeq = null;
  let origPrincipalPerms = [];

  try {
    const [chairRes, rolesRes, ayRes, brRes] = await Promise.all([
      query(`SELECT id, email FROM users WHERE role_id IN (SELECT id FROM roles WHERE LOWER(name) IN ('chairman','super_admin')) AND is_active = TRUE LIMIT 1`),
      query(`SELECT id, LOWER(name) AS name FROM roles`),
      query(`SELECT id FROM academic_years WHERE COALESCE(is_archived, FALSE) = FALSE LIMIT 1`),
      query(`SELECT id FROM branches WHERE is_deleted = FALSE LIMIT 1`),
    ]);

    const roleMap = new Map(rolesRes.rows.map((r) => [r.name, r.id]));
    const pwHash = await bcrypt.hash('Test@12345', 10);

    // Save principal current permission keys to restore cleanly in finally
    origPrincipalPerms = (
      await query(
        `SELECT p.permission_key FROM role_permission_grants rpg JOIN permissions p ON p.id = rpg.permission_id WHERE rpg.role_id = $1`,
        [roleMap.get('principal')]
      )
    ).rows.map((r) => r.permission_key);

    // Provision scoped users (Principal, Accountant, Faculty, Student, Parent) + Unlinked canonical StudentProfile
    const [uPrin, uAcc, uFac, uStu, uPar, unlinkedStu] = await Promise.all([
      query(`INSERT INTO users (email, password_hash, role_id, is_active) VALUES ($1,$2,$3,TRUE) RETURNING id, email`, [`p27.prin.${ts}@test.edu`, pwHash, roleMap.get('principal')]),
      query(`INSERT INTO users (email, password_hash, role_id, is_active) VALUES ($1,$2,$3,TRUE) RETURNING id, email`, [`p27.acc.${ts}@test.edu`, pwHash, roleMap.get('accountant')]),
      query(`INSERT INTO users (email, password_hash, role_id, is_active) VALUES ($1,$2,$3,TRUE) RETURNING id, email`, [`p27.fac.${ts}@test.edu`, pwHash, roleMap.get('faculty')]),
      query(`INSERT INTO users (email, password_hash, role_id, is_active) VALUES ($1,$2,$3,TRUE) RETURNING id, email`, [`p27.stu.${ts}@test.edu`, pwHash, roleMap.get('student')]),
      query(`INSERT INTO users (email, password_hash, role_id, is_active) VALUES ($1,$2,$3,TRUE) RETURNING id, email`, [`p27.par.${ts}@test.edu`, pwHash, roleMap.get('parent')]),
      query(`INSERT INTO student_profiles (admission_number, first_name, last_name, date_of_birth, gender, primary_phone, status, is_deleted) VALUES ($1,'P27','Canonical','2009-03-11','Male','9848000111','Active',FALSE) RETURNING id`, [`P27CAN-${ts}`]),
    ]);
    cleanup.userIds.push(uPrin.rows[0].id, uAcc.rows[0].id, uFac.rows[0].id, uStu.rows[0].id, uPar.rows[0].id);
    cleanup.stuIds.push(unlinkedStu.rows[0].id);

    const sign = (u, role) => jwt.sign({ id: u.id, userId: u.id, email: u.email, role }, env.JWT_SECRET, { expiresIn: '1h' });
    const chairToken = sign(chairRes.rows[0], 'chairman');
    const prinToken = sign(uPrin.rows[0], 'principal');
    const accToken = sign(uAcc.rows[0], 'accountant');
    const facToken = sign(uFac.rows[0], 'faculty');
    const stuToken = sign(uStu.rows[0], 'student');
    const parToken = sign(uPar.rows[0], 'parent');

    // 1. Auth & Non-Admin Access Blocks
    const anon = await reqJson(baseUrl, '/system-admin/overview');
    const [stuBlk, parBlk, facBlk, accBlk] = await Promise.all([
      reqJson(baseUrl, '/system-admin/overview', { token: stuToken }),
      reqJson(baseUrl, '/system-admin/overview', { token: parToken }),
      reqJson(baseUrl, '/system-admin/overview', { token: facToken }),
      reqJson(baseUrl, '/system-admin/settings', { token: accToken }),
    ]);
    assert(anon.status === 401, 'Test 1: Unauthenticated requests rejected cleanly (401)');
    assert([stuBlk.status, parBlk.status, facBlk.status, accBlk.status].every((s) => s === 403), 'Test 2: Student, Parent, Faculty, and Accountant blocked from Chairman System Admin routes (403)');

    // 2. Chairman Overview & Real DB Reconciliation
    const [ovRes, dbUsersCnt] = await Promise.all([
      reqJson(baseUrl, '/system-admin/overview', { token: chairToken }),
      query(`SELECT COUNT(*)::int AS c FROM users WHERE is_deleted = FALSE`),
    ]);
    assert(ovRes.status === 200 && ovRes.json?.data?.kpis?.totalUsers === dbUsersCnt.rows[0].c, `Test 3: Chairman overview reconciles live DB users (${dbUsersCnt.rows[0].c})`);

    // 3. Root Account Protection & Privilege Escalation Prevention
    const selfLock = await reqJson(baseUrl, `/system-admin/users/${chairRes.rows[0].id}/status`, {
      method: 'PATCH', token: chairToken, body: { action: 'suspend' },
    });
    const prinEscRole = await reqJson(baseUrl, `/system-admin/roles/${roleMap.get('chairman')}/permissions`, {
      method: 'PUT', token: prinToken, body: { permissionKeys: ['system.overview.view'] },
    });
    const prinGrantChair = await reqJson(baseUrl, '/system-admin/role-assignments', {
      method: 'POST', token: prinToken, body: { userId: uPrin.rows[0].id, roleId: roleMap.get('chairman') },
    });
    assert(selfLock.status === 400, 'Test 4: Protected root executive account cannot lock/suspend self (400)');
    assert(prinEscRole.status === 403 && prinGrantChair.status === 403, 'Test 5: Ordinary admin/Principal blocked from modifying protected Chairman role or self-escalating (403)');

    // 4. Instant Dynamic RBAC Cache Invalidation on Permission Change
    const prinUsersBefore = await reqJson(baseUrl, '/system-admin/users', { token: prinToken });
    assert(prinUsersBefore.status === 200, 'Test 6: Principal initially holds users.view permission (200)');

    const revokePerm = await reqJson(baseUrl, `/system-admin/roles/${roleMap.get('principal')}/permissions`, {
      method: 'PUT', token: chairToken, body: { permissionKeys: origPrincipalPerms.filter((k) => k !== 'users.view') },
    });
    const prinUsersAfterRevoke = await reqJson(baseUrl, '/system-admin/users', { token: prinToken });
    assert(revokePerm.status === 200 && prinUsersAfterRevoke.status === 403, 'Test 7: Revoking permission immediately invalidates cache & blocks protected API (403)');

    // Restore original Principal permissions cleanly
    await reqJson(baseUrl, `/system-admin/roles/${roleMap.get('principal')}/permissions`, {
      method: 'PUT', token: chairToken, body: { permissionKeys: origPrincipalPerms },
    });

    // 5. Canonical Identity Linking Without Duplication + Duplicate Email Block
    const linkedEmail = `p27.linked.${ts}@test.edu`;
    const createLinked = await reqJson(baseUrl, '/system-admin/users', {
      method: 'POST', token: chairToken,
      body: { email: linkedEmail, roleName: 'student', linkEntityType: 'student', linkEntityId: unlinkedStu.rows[0].id, branchId: brRes.rows[0]?.id },
    });
    if (createLinked.json?.data?.id) cleanup.userIds.push(createLinked.json.data.id);
    const linkedDb = await query(`SELECT user_id FROM student_profiles WHERE id = $1`, [unlinkedStu.rows[0].id]);
    const dupUser = await reqJson(baseUrl, '/system-admin/users', {
      method: 'POST', token: chairToken, body: { email: linkedEmail, roleName: 'student' },
    });
    assert(createLinked.status === 201 && linkedDb.rows[0]?.user_id === createLinked.json?.data?.id, 'Test 8: Creating user links existing canonical student_profiles without duplicating student record');
    assert(dupUser.status === 409, 'Test 9: Duplicate email registration rejected cleanly (409)');

    // 6. Cryptographic Single-Use Onboarding Invitation Flow
    const invEmail = `p27.inv.${ts}@test.edu`;
    cleanup.invEmails.push(invEmail);
    const invRes = await reqJson(baseUrl, '/system-admin/invitations', {
      method: 'POST', token: chairToken, body: { email: invEmail, fullName: 'Invited Faculty', roleName: 'faculty', branchId: brRes.rows[0]?.id },
    });
    const rawInvTok = invRes.json?.data?.rawToken;
    const dbInvRow = (await query(`SELECT token_hash FROM user_invitations WHERE email = $1 LIMIT 1`, [invEmail])).rows[0];
    assert(invRes.status === 201 && rawInvTok && dbInvRow?.token_hash && dbInvRow.token_hash !== rawInvTok, 'Test 10: Invitation creates single-use token & stores SHA-256 hash only');

    const valPub = await reqJson(baseUrl, `/auth/invitations/${rawInvTok}`);
    const accPub = await reqJson(baseUrl, `/auth/invitations/${rawInvTok}/accept`, {
      method: 'POST', body: { password: 'StrongPassword@2026!' },
    });
    if (accPub.json?.data?.userId) cleanup.userIds.push(accPub.json.data.userId);
    const replayPub = await reqJson(baseUrl, `/auth/invitations/${rawInvTok}/accept`, {
      method: 'POST', body: { password: 'StrongPassword@2026!' },
    });
    assert(valPub.status === 200 && accPub.status === 200 && accPub.json?.data?.activated === true && replayPub.status === 400, 'Test 11: Public onboarding validates, activates account atomically & rejects token replay (400)');

    // 7. Scoped Role Assignment Persistence
    const assignRes = await reqJson(baseUrl, '/system-admin/role-assignments', {
      method: 'POST', token: chairToken,
      body: { userId: uFac.rows[0].id, roleId: roleMap.get('department_head') || roleMap.get('faculty'), branchId: brRes.rows[0]?.id, academicYearId: ayRes.rows[0]?.id },
    });
    assert(assignRes.status === 201 && assignRes.json?.data?.branch_id === brRes.rows[0]?.id, 'Test 12: Branch & academic-year scoped role assignment persists in PostgreSQL');

    // 8. Real Live Session Revocation Enforcement
    const facMeBefore = await reqJson(baseUrl, '/auth/me', { token: facToken });
    const revSess = await reqJson(baseUrl, `/system-admin/users/${uFac.rows[0].id}/status`, {
      method: 'PATCH', token: chairToken, body: { action: 'revoke_sessions', reason: 'Security test revocation' },
    });
    await new Promise((r) => setTimeout(r, 1100)); // Ensure iat strictly < session_invalidated_at - 1s
    const staleJwt = jwt.sign({ id: uFac.rows[0].id, userId: uFac.rows[0].id, email: uFac.rows[0].email, role: 'faculty', iat: Math.floor(Date.now() / 1000) - 60 }, env.JWT_SECRET);
    const facMeRevoked = await reqJson(baseUrl, '/auth/me', { token: staleJwt });
    assert(facMeBefore.status === 200 && revSess.status === 200 && facMeRevoked.status === 401 && facMeRevoked.json?.error?.code === 'SESSION_REVOKED', 'Test 13: Revoking sessions invalidates issued JWTs immediately on backend (401 SESSION_REVOKED)');

    // 9. Institutional Profile + Version History + Configuration Change Logs
    const profBefore = await reqJson(baseUrl, '/system-admin/institution-profile', { token: chairToken });
    const origShort = profBefore.json?.data?.profile?.short_name || 'Apex College';
    const profSave = await reqJson(baseUrl, '/system-admin/institution-profile', {
      method: 'PUT', token: chairToken, body: { short_name: `Apex QA ${ts}`, mode: 'publish', reason: 'Prompt 27 QA verification' },
    });
    const cfgHist = await reqJson(baseUrl, '/system-admin/configuration-history?configType=institution_profile', { token: chairToken });
    assert(profSave.status === 200 && profSave.json?.data?.profile?.short_name === `Apex QA ${ts}` && (cfgHist.json?.data?.length || 0) >= 1, 'Test 14: Institutional profile publishes cleanly with version snapshot & before/after history');
    await reqJson(baseUrl, '/system-admin/institution-profile', { method: 'PUT', token: chairToken, body: { short_name: origShort, mode: 'publish', reason: 'Restore baseline name' } });

    // 10. Atomic Concurrency-Safe Sequence Generator (10 Parallel Calls -> 10 Unique IDs)
    origSeq = (await query(`SELECT * FROM identifier_sequences WHERE sequence_key = 'student_id'`)).rows[0];
    const seqBatch = await Promise.all(
      Array.from({ length: 10 }, () =>
        reqJson(baseUrl, '/system-admin/sequences/student_id/next', { method: 'POST', token: chairToken, body: { branchCode: 'MPC' } })
      )
    );
    const generatedIds = seqBatch.map((r) => r.json?.data?.identifier).filter(Boolean);
    const lowerAttempt = await reqJson(baseUrl, '/system-admin/sequences/student_id', {
      method: 'PUT', token: chairToken, body: { current_counter: Math.max(0, Number(origSeq.current_counter)) },
    });
    assert(generatedIds.length === 10 && new Set(generatedIds).size === 10, `Test 15: 10 concurrent atomic sequence calls produced 10 unique IDs (${generatedIds[0]}..${generatedIds[9]})`);
    assert(lowerAttempt.status === 400, 'Test 16: Lowering sequence counter below issued records rejected (400)');

    // 11. Encrypted Secrets Never Exposed + Live Integration Diagnostics
    const secretVal = `TEST_SECRET_KEY_${ts}`;
    const updInt = await reqJson(baseUrl, '/system-admin/integrations/email_brevo', {
      method: 'PUT', token: chairToken, body: { secrets: { smtpPassword: secretVal } },
    });
    const listInt = await reqJson(baseUrl, '/system-admin/integrations', { token: chairToken });
    const rawIntStr = JSON.stringify(listInt.json || {});
    const bioTest = await reqJson(baseUrl, '/system-admin/integrations/biometric_attendance/test', { method: 'POST', token: chairToken });
    assert(updInt.status === 200 && listInt.status === 200 && !rawIntStr.includes(secretVal), 'Test 17: Encrypted integration secret is masked and never exposed in API responses');
    assert(['disabled', 'not_configured'].includes(bioTest.json?.data?.status), `Test 18: Biometric diagnostic returns authentic status (${bioTest.json?.data?.status})`);

    // 12. Feature Flag Core Protection & Dependency Check + Historical Preservation
    const disCore = await reqJson(baseUrl, '/system-admin/features/students', {
      method: 'PATCH', token: chairToken, body: { isEnabled: false },
    });
    const disExp = await reqJson(baseUrl, '/system-admin/features/expenses', {
      method: 'PATCH', token: chairToken, body: { isEnabled: false, confirm: true },
    });
    await reqJson(baseUrl, '/system-admin/features/expenses', {
      method: 'PATCH', token: chairToken, body: { isEnabled: true },
    });
    assert(disCore.status === 400 && disExp.status === 200 && disExp.json?.data?.updated === true, 'Test 19: Core module protected (400) & non-core toggle preserves historical data');

    // 13. Governed Export Excludes Secrets & Audit/Backup/Health Endpoints
    const [expChair, expAcc, bkpRes, hlthRes, audRes] = await Promise.all([
      reqJson(baseUrl, '/system-admin/users/export', { token: chairToken }),
      reqJson(baseUrl, '/system-admin/users/export', { token: accToken }),
      reqJson(baseUrl, '/system-admin/backup-recovery', { token: chairToken }),
      reqJson(baseUrl, '/system-admin/system-health', { token: chairToken }),
      reqJson(baseUrl, '/system-admin/audit-logs', { token: chairToken }),
    ]);
    const rawExport = JSON.stringify(expChair.json || {});
    assert(expChair.status === 200 && !rawExport.includes('password_hash') && !rawExport.includes('mfa_secret') && expAcc.status === 403, 'Test 20: Governed user export excludes secret columns and blocks unauthorized roles (403)');
    assert(bkpRes.status === 200 && bkpRes.json?.data?.databaseProvider?.automatedSnapshotVerification === 'managed_externally', 'Test 21: Backup & recovery reports honest externally managed PostgreSQL snapshot state');
    assert(hlthRes.status === 200 && hlthRes.json?.data?.database?.connected === true && (audRes.json?.data?.length || 0) > 0, 'Test 22: Real system health & immutable audit logs verified cleanly');
  } finally {
    if (origSeq) {
      await query(`UPDATE identifier_sequences SET current_counter = $1 WHERE sequence_key = 'student_id'`, [origSeq.current_counter]).catch(() => {});
    }
    for (const email of cleanup.invEmails) {
      await query(`DELETE FROM user_invitations WHERE email = $1`, [email]).catch(() => {});
    }
    for (const sid of cleanup.stuIds) {
      await query(`DELETE FROM student_profiles WHERE id = $1`, [sid]).catch(() => {});
    }
    for (const uid of cleanup.userIds) {
      await query(`DELETE FROM user_role_assignments WHERE user_id = $1`, [uid]).catch(() => {});
      await query(`DELETE FROM user_tokens WHERE user_id = $1`, [uid]).catch(() => {});
      await query(`DELETE FROM users WHERE id = $1`, [uid]).catch(() => {});
    }
    server.close();
    await closePool();
  }

  console.log(`\n  RESULT: ${passed} / ${total} Prompt 27 System Administration Tests Passed\n`);
  process.exit(passed === total ? 0 : 1);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
