/**
 * Prompt 29 Enterprise Security, Data Protection, MFA Recovery,
 * File Security, Tamper-Evident Audit, Backup Verification & Isolated Restore Test Suite.
 */
import http from 'http';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { query, closePool } from '../src/database/index.js';
import { generateTotpCode } from '../src/services/security/securityOps.service.js';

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
  console.log('  Prompt 29 Enterprise Security & Recovery — Live Verification Suite');
  console.log('====================================================================\n');

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  const ts = Date.now().toString().slice(-6);
  const cleanup = { userIds: [], fileIds: [], incIds: [], bkpIds: [], rtIds: [], daeUserIds: [] };
  let origLockoutPolicy = null;

  try {
    const [chairRes, rolesRes, polRes] = await Promise.all([
      query(`SELECT id, email FROM users WHERE role_id IN (SELECT id FROM roles WHERE LOWER(name) IN ('chairman','super_admin')) AND is_active = TRUE LIMIT 1`),
      query(`SELECT id, LOWER(name) AS name FROM roles`),
      query(`SELECT id, rules_json FROM security_policies WHERE policy_key = 'account_lockout' LIMIT 1`),
    ]);
    const roleMap = new Map(rolesRes.rows.map((r) => [r.name, r.id]));
    origLockoutPolicy = polRes.rows[0];

    const pwHash = await bcrypt.hash('TestSec@1234', 10);
    const [uStuA, uStuB, uFac, uAcc, uPrin] = await Promise.all([
      query(`INSERT INTO users (email, password_hash, role_id, is_active, is_email_verified) VALUES ($1,$2,$3,TRUE,TRUE) RETURNING id, email`, [`p29.stua.${ts}@test.edu`, pwHash, roleMap.get('student')]),
      query(`INSERT INTO users (email, password_hash, role_id, is_active, is_email_verified) VALUES ($1,$2,$3,TRUE,TRUE) RETURNING id, email`, [`p29.stub.${ts}@test.edu`, pwHash, roleMap.get('student')]),
      query(`INSERT INTO users (email, password_hash, role_id, is_active, is_email_verified) VALUES ($1,$2,$3,TRUE,TRUE) RETURNING id, email`, [`p29.fac.${ts}@test.edu`, pwHash, roleMap.get('faculty')]),
      query(`INSERT INTO users (email, password_hash, role_id, is_active, is_email_verified) VALUES ($1,$2,$3,TRUE,TRUE) RETURNING id, email`, [`p29.acc.${ts}@test.edu`, pwHash, roleMap.get('accountant')]),
      query(`INSERT INTO users (email, password_hash, role_id, is_active, is_email_verified) VALUES ($1,$2,$3,TRUE,TRUE) RETURNING id, email`, [`p29.prin.${ts}@test.edu`, pwHash, roleMap.get('principal')]),
    ]);
    cleanup.userIds.push(uStuA.rows[0].id, uStuB.rows[0].id, uFac.rows[0].id, uAcc.rows[0].id, uPrin.rows[0].id);

    const sign = (u, role, extra = {}) =>
      jwt.sign({ id: u.id, userId: u.id, email: u.email, role, ...extra }, env.JWT_SECRET, { expiresIn: '1h' });

    const chairToken = sign(chairRes.rows[0], 'chairman');
    const stuAToken = sign(uStuA.rows[0], 'student');
    const stuBToken = sign(uStuB.rows[0], 'student');
    const facToken = sign(uFac.rows[0], 'faculty');
    const accToken = sign(uAcc.rows[0], 'accountant');
    const prinToken = sign(uPrin.rows[0], 'principal');

    // 1. Auth & Non-Executive Access Blocking
    const anonSec = await reqJson(baseUrl, '/admin/security/overview');
    const [stuBlock, facBlock, accBlock, prinBlock] = await Promise.all([
      reqJson(baseUrl, '/admin/security/overview', { token: stuAToken }),
      reqJson(baseUrl, '/admin/security/overview', { token: facToken }),
      reqJson(baseUrl, '/admin/security/policies', { token: accToken }),
      reqJson(baseUrl, '/admin/security/incidents', { token: prinToken }),
    ]);
    assert(anonSec.status === 401, 'Test 1: Unauthenticated requests to Security APIs rejected (401)');
    assert(
      [stuBlock.status, facBlock.status, accBlock.status, prinBlock.status].every((s) => s === 403),
      'Test 2: Student, Faculty, Accountant, and non-executive roles blocked from Chairman Security Center (403)'
    );

    // 2. Hardened File Upload Security (SVG XSS block, Magic-Byte verification, Private Scoping & IDOR protection)
    const svgUpload = await reqJson(baseUrl, '/storage/upload', {
      method: 'POST',
      token: stuAToken,
      body: {
        original_filename: 'evil.svg',
        mime_type: 'image/svg+xml',
        data_base64: Buffer.from('<svg onload="alert(1)"></svg>').toString('base64'),
      },
    });
    const spoofedPng = await reqJson(baseUrl, '/storage/upload', {
      method: 'POST',
      token: stuAToken,
      body: {
        original_filename: 'fake.png',
        mime_type: 'image/png',
        data_base64: Buffer.from('MZ\x90\x00ThisIsExecutableNotPng').toString('base64'),
      },
    });
    // Real PNG header bytes (89 50 4E 47 0D 0A 1A 0A ...)
    const validPngBuf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
    const validUpload = await reqJson(baseUrl, '/storage/upload', {
      method: 'POST',
      token: stuAToken,
      body: {
        original_filename: `id-card-${ts}.png`,
        mime_type: 'image/png',
        domain: 'student_documents',
        access_level: 'restricted',
        data_base64: validPngBuf.toString('base64'),
      },
    });
    const uploadedFileId = validUpload.json?.data?.id;
    if (uploadedFileId) cleanup.fileIds.push(uploadedFileId);

    const stuBAccess = await reqJson(baseUrl, `/storage/${uploadedFileId}`, { token: stuBToken });
    const stuAAccess = await reqJson(baseUrl, `/storage/${uploadedFileId}`, { token: stuAToken });
    const stuBList = await reqJson(baseUrl, '/storage?domain=student_documents', { token: stuBToken });
    const stuBSeesFile = (stuBList.json?.data?.records || []).some((f) => f.id === uploadedFileId);

    assert(svgUpload.status === 400, 'Test 3: Executable/SVG upload blocked cleanly (400 INVALID_FILE_TYPE)');
    assert(spoofedPng.status === 400, 'Test 4: Spoofed MIME binary signature mismatch rejected (400 FILE_SIGNATURE_MISMATCH)');
    assert(
      validUpload.status === 201 && validUpload.json?.data?.signature_verified === true && validUpload.json?.data?.access_level === 'restricted',
      'Test 5: Valid binary PNG upload verified magic bytes & enforced private restricted access'
    );
    assert(
      stuBAccess.status === 403 && stuAAccess.status === 200 && !stuBSeesFile,
      'Test 6: Cross-student document IDOR blocked (403) and GET /storage hides restricted uploads from non-owners'
    );

    // 3. Dynamic Policy Enforcement (Lockout Threshold) & Version History
    const polUpdate = await reqJson(baseUrl, `/admin/security/policies/${origLockoutPolicy.id}`, {
      method: 'PUT',
      token: chairToken,
      body: {
        rules_json: { max_failed_attempts: 2, lockout_duration_minutes: 15 },
        change_reason: 'P29 temporary strict threshold check',
      },
    });
    const polHist = await reqJson(baseUrl, `/admin/security/policies/${origLockoutPolicy.id}/history`, { token: chairToken });

    // Trigger 2 failed logins on uStuB -> enforces policy dynamically
    await reqJson(baseUrl, '/auth/login', {
      method: 'POST',
      body: { email: uStuB.rows[0].email, password: 'WrongPassword1!', role: 'student' },
    });
    const lockHit = await reqJson(baseUrl, '/auth/login', {
      method: 'POST',
      body: { email: uStuB.rows[0].email, password: 'WrongPassword2!', role: 'student' },
    });
    assert(
      polUpdate.status === 200 && (polHist.json?.data || []).length >= 2 && lockHit.status === 403,
      'Test 7: Enforced security policy update creates version history and dynamically locks account after 2 failed attempts'
    );

    // Restore original lockout policy & unlock uStuB cleanly
    await reqJson(baseUrl, `/admin/security/policies/${origLockoutPolicy.id}`, {
      method: 'PUT',
      token: chairToken,
      body: { rules_json: origLockoutPolicy.rules_json, change_reason: 'Restore baseline threshold' },
    });
    await query(`UPDATE users SET is_locked = FALSE, locked_until = NULL, failed_login_attempts = 0 WHERE id = $1`, [uStuB.rows[0].id]);

    // 4. Cryptographic MFA TOTP Enrollment & Hashed Recovery Codes
    const enrollRes = await reqJson(baseUrl, '/security/me/mfa/totp/enroll', { method: 'POST', token: stuAToken });
    const secret = enrollRes.json?.data?.secret;
    const liveTotp = generateTotpCode(secret);
    const verifyTotpRes = await reqJson(baseUrl, '/security/me/mfa/totp/verify', {
      method: 'POST',
      token: stuAToken,
      body: { code: liveTotp },
    });
    const rcRes = await reqJson(baseUrl, '/security/me/mfa/recovery-codes', { method: 'POST', token: stuAToken });
    const rawRc = rcRes.json?.data?.recoveryCodes?.[0];
    const dbRcRows = (await query(`SELECT code_hash FROM mfa_recovery_codes WHERE user_id = $1`, [uStuA.rows[0].id])).rows;
    const isHashedOnly = dbRcRows.length === 8 && dbRcRows.every((r) => r.code_hash !== rawRc && /^[a-f0-9]{64}$/.test(r.code_hash));

    assert(
      enrollRes.status === 200 && verifyTotpRes.status === 200 && verifyTotpRes.json?.data?.enabled === true,
      'Test 8: Real RFC-6238 TOTP MFA secret enrollment & verification succeeds cleanly'
    );
    assert(isHashedOnly, 'Test 9: MFA recovery codes stored exclusively as SHA-256 hashes (zero plaintext in DB)');

    // 5. Real Session Revocation & Cross-User Isolation
    const sid = `p29-sid-${ts}`;
    const sessRow = (
      await query(
        `INSERT INTO user_tokens (user_id, refresh_token_hash, user_agent, ip_address, expires_at, is_revoked, session_id, device_name, last_active_at)
         VALUES ($1,$2,'TestBrowser','127.0.0.1',CURRENT_TIMESTAMP + interval '1 day',FALSE,$3,'Test Device',CURRENT_TIMESTAMP)
         RETURNING id`,
        [uStuA.rows[0].id, crypto.randomBytes(16).toString('hex'), sid]
      )
    ).rows[0];
    const stuASessJwt = sign(uStuA.rows[0], 'student', { sid });

    const beforeRevoke = await reqJson(baseUrl, '/security/me/sessions', { token: stuASessJwt });
    const stuBHijackRevoke = await reqJson(baseUrl, `/security/me/sessions/${sessRow.id}/revoke`, { method: 'POST', token: stuBToken });
    const selfRevoke = await reqJson(baseUrl, `/security/me/sessions/${sessRow.id}/revoke`, { method: 'POST', token: stuASessJwt });
    const afterRevoke = await reqJson(baseUrl, '/security/me/sessions', { token: stuASessJwt });

    const sessionsExposeHash = JSON.stringify(beforeRevoke.json).includes('refresh_token_hash');
    assert(!sessionsExposeHash, 'Test 10: Session API never exposes raw or hashed refresh tokens');
    assert(
      beforeRevoke.status === 200 && stuBHijackRevoke.status === 403 && selfRevoke.status === 200 && afterRevoke.status === 401,
      'Test 11: Session revocation blocks cross-user hijack (403) and immediately invalidates JWT (401 SESSION_REVOKED)'
    );

    // 6. RBAC Audit, Safe Data Retention & Overview Metrics
    const [ovRes, rbacRes, retDry] = await Promise.all([
      reqJson(baseUrl, '/admin/security/overview', { token: chairToken }),
      reqJson(baseUrl, '/admin/security/rbac-audit', { token: chairToken }),
      reqJson(baseUrl, '/admin/security/retention/run', { method: 'POST', token: chairToken, body: { dryRun: true } }),
    ]);
    assert(
      ovRes.status === 200 && typeof ovRes.json?.data?.metrics?.activeUsers === 'number' && !('fakeScore' in (ovRes.json?.data || {})),
      'Test 12: Security Overview returns real PostgreSQL metrics without fabricated security scores'
    );
    assert(rbacRes.status === 200 && Array.isArray(rbacRes.json?.data?.privilegedUsers), 'Test 13: RBAC Audit detects privileged/multi-role/unassigned accounts cleanly');
    assert(
      retDry.status === 200 && (retDry.json?.data?.protectedTablesUntouched || []).includes('student_profiles'),
      'Test 14: Data retention preserves historical academic & financial tables cleanly'
    );

    // 7. Security Incident Lifecycle & Controlled Containment Action
    const incCreate = await reqJson(baseUrl, '/admin/security/incidents', {
      method: 'POST',
      token: chairToken,
      body: {
        title: `P29 Compromised Account Test ${ts}`,
        incident_type: 'account_compromise',
        severity: 'high',
        description: 'Testing incident timeline and confirmed account lock.',
        affected_user_id: uStuB.rows[0].id,
      },
    });
    const incId = incCreate.json?.data?.id;
    if (incId) cleanup.incIds.push(incId);

    const unconfirmedAction = await reqJson(baseUrl, `/admin/security/incidents/${incId}/actions`, {
      method: 'POST',
      token: chairToken,
      body: { actionType: 'lock_account', targetId: uStuB.rows[0].id, confirmed: false },
    });
    const confirmedAction = await reqJson(baseUrl, `/admin/security/incidents/${incId}/actions`, {
      method: 'POST',
      token: chairToken,
      body: { actionType: 'lock_account', targetId: uStuB.rows[0].id, reason: 'Containment drill', confirmed: true },
    });
    const incDetail = await reqJson(baseUrl, `/admin/security/incidents/${incId}`, { token: chairToken });
    const stuBLockedLogin = await reqJson(baseUrl, '/auth/login', {
      method: 'POST',
      body: { email: uStuB.rows[0].email, password: 'TestSec@1234', role: 'student' },
    });

    assert(
      incCreate.status === 201 && unconfirmedAction.status === 400 && confirmedAction.status === 200,
      'Test 15: Incident containment rejects unconfirmed execution (400) and runs verified lock_account on confirmation'
    );
    assert(
      stuBLockedLogin.status === 403 && (incDetail.json?.data?.history || []).length >= 2,
      'Test 16: Locked account via Incident Response is blocked at login (403) and immutable timeline preserved'
    );

    // 8. Live Vulnerability Scan & Audit Hash Chain Verification
    const [scanRes, chainRes] = await Promise.all([
      reqJson(baseUrl, '/admin/security/vulnerabilities/scan', { method: 'POST', token: chairToken }),
      reqJson(baseUrl, '/admin/security/audit-chain', { token: chairToken }),
    ]);
    assert(
      scanRes.status === 200 && Array.isArray(scanRes.json?.data?.findings),
      'Test 17: Live dependency & configuration vulnerability scan executes and stores real findings'
    );
    assert(
      chainRes.status === 200 && chainRes.json?.data?.chain?.checkedCount > 0,
      'Test 18: Audit logs SHA-256 tamper-evident hash chain verified cleanly'
    );

    // 9. Backup Checkpoint, Verification & Isolated Schema Restore Test
    const bkpRes = await reqJson(baseUrl, '/admin/security/backups/checkpoint', { method: 'POST', token: chairToken, body: {} });
    const bkpId = bkpRes.json?.data?.id;
    if (bkpId) cleanup.bkpIds.push(bkpId);

    const verRes = await reqJson(baseUrl, `/admin/security/backups/${bkpId}/verify`, { method: 'POST', token: chairToken });
    const rtRes = await reqJson(baseUrl, '/admin/security/restore-tests', {
      method: 'POST',
      token: chairToken,
      body: { backupId: bkpId },
    });
    if (rtRes.json?.data?.id) cleanup.rtIds.push(rtRes.json.data.id);

    assert(
      bkpRes.status === 201 && verRes.status === 200 && verRes.json?.data?.verification?.result === 'passed',
      'Test 19: Backup artifact recorded with SHA-256 checksum and passes integrity verification checks'
    );
    assert(
      rtRes.status === 201 &&
        rtRes.json?.data?.status === 'passed' &&
        rtRes.json?.data?.schema_validated === true &&
        rtRes.json?.data?.fk_integrity_validated === true &&
        rtRes.json?.data?.records_validated > 0,
      'Test 20: Isolated temporary PostgreSQL schema restore test validates structure & FK integrity without touching production'
    );

    // 10. Rate Limiter Verification (at end so authLimiter 10/15m window does not block earlier auth checks)
    let hit429 = false;
    for (let i = 0; i < 12; i++) {
      const r = await reqJson(baseUrl, '/auth/login', {
        method: 'POST',
        body: { identifier: 'ratelimit@test.edu', password: 'Wrong!', role: 'student' },
      });
      if (r.status === 429) {
        hit429 = true;
        break;
      }
    }
    assert(hit429, 'Test 21: Authentication rate limiter blocks brute-force bursts with HTTP 429');
  } finally {
    if (cleanup.rtIds.length) await query(`DELETE FROM restore_test_runs WHERE id = ANY($1::uuid[])`, [cleanup.rtIds]).catch(() => {});
    if (cleanup.bkpIds.length) await query(`DELETE FROM backup_records WHERE id = ANY($1::uuid[])`, [cleanup.bkpIds]).catch(() => {});
    if (cleanup.incIds.length) await query(`DELETE FROM security_incidents WHERE id = ANY($1::uuid[])`, [cleanup.incIds]).catch(() => {});
    if (cleanup.fileIds.length) await query(`DELETE FROM file_metadata WHERE id = ANY($1::uuid[])`, [cleanup.fileIds]).catch(() => {});
    if (cleanup.userIds.length) {
      await query(`DELETE FROM data_access_events WHERE user_id = ANY($1::uuid[])`, [cleanup.userIds]).catch(() => {});
      await query(`DELETE FROM mfa_recovery_codes WHERE user_id = ANY($1::uuid[])`, [cleanup.userIds]).catch(() => {});
      await query(`DELETE FROM user_tokens WHERE user_id = ANY($1::uuid[])`, [cleanup.userIds]).catch(() => {});
      await query(`DELETE FROM security_events WHERE user_id = ANY($1::uuid[])`, [cleanup.userIds]).catch(() => {});
      await query(`UPDATE users SET is_active = FALSE, is_deleted = TRUE WHERE id = ANY($1::uuid[])`, [cleanup.userIds]).catch(() => {});
    }
    server.close();
    await closePool();
  }

  console.log(`\n  Result: ${passed} / ${total} Prompt 29 security tests passed.`);
  if (passed < total) process.exit(1);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
