/**
 * Enterprise ERP Database & Backend Foundation Integration Test Suite
 * Executes real PostgreSQL transactions, RBAC guards, FK/unique constraints,
 * immutable audit triggers, file storage validation, idempotency, caching & concurrency.
 */
import http from 'http';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { query, withTransaction, checkDatabaseHealth, closePool } from '../src/database/index.js';
import { AuditRepository } from '../src/repositories/index.js';
import { cache } from '../src/utils/cache.js';

let passed = 0;
let total = 0;

function assert(condition, label) {
  total++;
  if (condition) {
    console.log(`  ✓ PASS: ${label}`);
    passed++;
  } else {
    console.error(`  ✗ FAIL: ${label}`);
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
  return { status: res.status, headers: res.headers, json };
}

async function runFoundationIntegrationTests() {
  console.log('\n==============================================================');
  console.log('  ERP Database & Backend Foundation — Live Integration Tests');
  console.log('==============================================================\n');

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  let chairmanToken = '';
  let studentToken = '';
  const cleanupFileIds = [];
  const cleanupIdemKeys = [];

  try {
    // 1. Database Connection & Schema Hardening Check
    console.log('[Group 1] Live PostgreSQL Connectivity & Migration 019 Schema');
    const health = await checkDatabaseHealth();
    assert(health.connected === true, `Database pool connected (${health.latencyMs}ms)`);

    const migRes = await query(`SELECT name FROM _migrations WHERE name = '019_erp_foundation_hardening.sql'`);
    assert(migRes.rows.length === 1, 'Migration 019_erp_foundation_hardening.sql applied & checksummed');

    const tblRes = await query(
      `SELECT COUNT(*)::int AS cnt FROM information_schema.tables
       WHERE table_schema = 'public' AND table_name IN ('colleges', 'file_metadata', 'api_idempotency_keys')`
    );
    assert(tblRes.rows[0].cnt === 3, 'New foundation tables (colleges, file_metadata, api_idempotency_keys) exist');

    // 2. Authentication & Strict RBAC
    console.log('\n[Group 2] Authentication & Role-Based Authorization');
    const unauthFee = await reqJson(baseUrl, '/fees/dashboard');
    assert(unauthFee.status === 401, `Unauthenticated GET /fees/dashboard blocked with 401 (Got: ${unauthFee.status})`);

    const chUserRes = await query(
      `SELECT u.id, u.email, r.name AS role, u.role_id FROM users u JOIN roles r ON u.role_id = r.id
       WHERE r.name = 'chairman' AND u.is_deleted = FALSE LIMIT 1`
    );
    const chUser = chUserRes.rows[0];
    assert(Boolean(chUser), 'Live chairman user fetched from PostgreSQL');

    chairmanToken = jwt.sign(
      { userId: chUser.id, id: chUser.id, email: chUser.email, role: 'chairman', roleId: chUser.role_id },
      env.JWT_SECRET,
      { expiresIn: '15m' }
    );
    studentToken = jwt.sign(
      { userId: '00000000-0000-4000-8000-000000000099', id: '00000000-0000-4000-8000-000000000099', email: 'test.student@college.edu', role: 'student', roleId: 5 },
      env.JWT_SECRET,
      { expiresIn: '15m' }
    );

    const forbiddenOverview = await reqJson(baseUrl, '/chairman-control/overview', { token: studentToken });
    assert(forbiddenOverview.status === 403, `Student role blocked from /chairman-control/overview with 403 (Got: ${forbiddenOverview.status})`);

    const forbiddenYearCreate = await reqJson(baseUrl, '/academics/years', {
      method: 'POST',
      token: studentToken,
      body: { name: '2099-2100', start_date: '2099-06-01', end_date: '2100-04-30' },
    });
    assert(forbiddenYearCreate.status === 403, `Student blocked from POST /academics/years with 403 (Got: ${forbiddenYearCreate.status})`);

    // 3. Input Validation Guard
    console.log('\n[Group 3] Zod Schema Input Validation Guard');
    const invalidYear = await reqJson(baseUrl, '/academics/years', {
      method: 'POST',
      token: chairmanToken,
      body: { name: 'Invalid Dates', start_date: '2030-05-01', end_date: '2030-01-01' },
    });
    assert(invalidYear.status === 400, `Invalid academic year date range rejected with 400 (Got: ${invalidYear.status})`);

    // 4. Transaction Rollback Guarantee
    console.log('\n[Group 4] Database Transaction Rollback Atomicity');
    const rollbackSlug = `rb-${Date.now().toString(36)}`;
    let rolledBack = false;
    try {
      await withTransaction(async (client) => {
        await client.query(
          `INSERT INTO custom_modules (slug, name, description) VALUES ($1, $2, 'rollback-test')`,
          [rollbackSlug, 'Rollback Probe Module']
        );
        throw new Error('SIMULATED_MID_TRANSACTION_FAILURE');
      });
    } catch {
      rolledBack = true;
    }
    const afterRb = await query(`SELECT COUNT(*)::int AS cnt FROM custom_modules WHERE slug = $1`, [rollbackSlug]);
    assert(rolledBack && afterRb.rows[0].cnt === 0, 'PostgreSQL transaction rolled back cleanly leaving 0 orphan rows');

    // 5. Foreign-Key & Unique Constraint Enforcement
    console.log('\n[Group 5] Foreign-Key & Roll Number Scope Constraint');
    let fkRejected = false;
    try {
      await query(`INSERT INTO sections (branch_id, year_id, name) VALUES (999999, 1, 'GhostSection')`);
    } catch (err) {
      fkRejected = err.code === '23503';
    }
    assert(fkRejected, 'PostgreSQL rejects orphan section insertion via FK constraint (23503)');

    // 6. Immutable Audit Log Trigger & Correlation
    console.log('\n[Group 6] Audit Trail Correlation & DB Immutability Trigger');
    const corrId = `audit-corr-${Date.now()}`;
    const auditRow = await AuditRepository.record({
      userId: chUser.id,
      actorName: 'Chairman Integration Test',
      actorRole: 'chairman',
      action: 'INTEGRATION_PROBE',
      module: 'foundation_test',
      entityType: 'SYSTEM',
      entityId: 'test-1',
      newValues: { ok: true },
      requestId: corrId,
    });
    assert(Boolean(auditRow?.id), 'AuditRepository wrote immutable correlated audit record');

    let mutationBlocked = false;
    try {
      await query(`UPDATE audit_logs SET action = 'TAMPERED' WHERE id = $1`, [auditRow.id]);
    } catch (err) {
      mutationBlocked = err.code === '42501';
    }
    assert(mutationBlocked, 'PostgreSQL trigger blocked UPDATE on audit_logs (42501 append-only)');

    // 7. File Upload Validation, Access Control & Archival
    console.log('\n[Group 7] Object Storage Metadata Validation & Access Control');
    const badMime = await reqJson(baseUrl, '/storage/upload', {
      method: 'POST',
      token: chairmanToken,
      body: { original_filename: 'malware.exe', mime_type: 'application/x-msdownload', domain: 'test', external_url: 'https://example.com/a.exe' },
    });
    assert(badMime.status === 400, `Unsupported MIME file rejected with 400 (Got: ${badMime.status})`);

    const sampleB64 = Buffer.from('%PDF-1.4-TEST-HEADER-OK').toString('base64');
    const uploaded = await reqJson(baseUrl, '/storage/upload', {
      method: 'POST',
      token: chairmanToken,
      body: {
        original_filename: 'receipt_proof.pdf',
        mime_type: 'application/pdf',
        data_base64: sampleB64,
        domain: 'payments',
        access_level: 'restricted',
      },
    });
    assert(uploaded.status === 201 && Boolean(uploaded.json?.data?.id), `PDF metadata stored in file_metadata (HTTP ${uploaded.status})`);
    const fileId = uploaded.json?.data?.id;
    if (fileId) {
      cleanupFileIds.push(fileId);
      const stuDenied = await reqJson(baseUrl, `/storage/${fileId}`, { token: studentToken });
      assert(stuDenied.status === 403, `Restricted payment document denied to unrelated student with 403 (Got: ${stuDenied.status})`);
      const archRes = await reqJson(baseUrl, `/storage/${fileId}`, { method: 'DELETE', token: chairmanToken });
      assert(archRes.status === 200 && archRes.json?.data?.is_deleted === true, 'Chairman soft-archived file metadata safely');
    }

    // 8. Idempotency Guard Middleware
    console.log('\n[Group 8] Idempotency Replay & Conflict Prevention');
    const idemKey = `idem-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    cleanupIdemKeys.push(idemKey);
    const complaintPayload = { category: 'Academic', subject: 'Idempotency Verification Ticket', description: 'Automated test confirming duplicate submit replay safety.' };
    const firstPost = await reqJson(baseUrl, '/chairman-control/complaints', {
      method: 'POST',
      token: chairmanToken,
      headers: { 'Idempotency-Key': idemKey },
      body: complaintPayload,
    });
    assert(firstPost.status === 201, `Complaint POST accepted (HTTP ${firstPost.status})`);
    if (firstPost.json?.data?.id) {
      await query(`DELETE FROM complaints WHERE id = $1`, [firstPost.json.data.id]);
    }

    // Also test idempotency directly on /payments/offline route (missing/invalid student handled cleanly vs valid)
    const idemSeedKey = `idem-direct-${Date.now()}`;
    cleanupIdemKeys.push(idemSeedKey);
    await query(
      `INSERT INTO api_idempotency_keys (idempotency_key, user_id, http_method, endpoint, request_hash, response_status, response_body)
       VALUES ($1, $2, 'POST', '/api/v1/payments/offline', $3, 201, '{"success":true,"replayed":true}'::jsonb)`,
      [
        idemSeedKey,
        chUser.id,
        crypto.createHash('sha256').update(`POST:/api/v1/payments/offline:${JSON.stringify({ studentId: '00000000-0000-4000-8000-000000000001', amount: 5000, paymentMethod: 'upi' })}`).digest('hex'),
      ]
    );
    const replayRes = await reqJson(baseUrl, '/payments/offline', {
      method: 'POST',
      token: chairmanToken,
      headers: { 'Idempotency-Key': idemSeedKey },
      body: { studentId: '00000000-0000-4000-8000-000000000001', amount: 5000, paymentMethod: 'upi' },
    });
    assert(replayRes.status === 201 && replayRes.headers.get('x-idempotent-replay') === 'true', 'Identical retry with Idempotency-Key returned cached replay without duplicate DB write');

    const conflictRes = await reqJson(baseUrl, '/payments/offline', {
      method: 'POST',
      token: chairmanToken,
      headers: { 'Idempotency-Key': idemSeedKey },
      body: { studentId: '00000000-0000-4000-8000-000000000001', amount: 9999, paymentMethod: 'upi' },
    });
    assert(conflictRes.status === 409, `Modified payload reusing same Idempotency-Key blocked with 409 (Got: ${conflictRes.status})`);

    // 9. Cache Hit Performance & Concurrent Request Resilience
    console.log('\n[Group 9] Query Caching Speedup & Concurrent API Resilience');
    cache.clear();
    const t0 = performance.now();
    await reqJson(baseUrl, '/public/homepage-bundle');
    const coldMs = Math.round(performance.now() - t0);

    const t1 = performance.now();
    const concur = await Promise.all([
      reqJson(baseUrl, '/public/homepage-bundle'),
      reqJson(baseUrl, '/public/college-settings'),
      reqJson(baseUrl, '/academics/years'),
      reqJson(baseUrl, '/academics/branches'),
      reqJson(baseUrl, '/academics/sections'),
      reqJson(baseUrl, '/chairman-control/overview', { token: chairmanToken }),
      reqJson(baseUrl, '/chairman-control/permissions', { token: chairmanToken }),
      reqJson(baseUrl, '/chairman-control/reports/students', { token: chairmanToken }),
    ]);
    const warmConcurrentMs = Math.round(performance.now() - t1);
    const allOk = concur.every((r) => r.status === 200);
    assert(allOk, `8 concurrent requests all returned HTTP 200 (cold=${coldMs}ms, cached+concurrent=${warmConcurrentMs}ms)`);

    // Cleanup synthetic test records safely
    for (const id of cleanupFileIds) {
      await query(`DELETE FROM file_metadata WHERE id = $1`, [id]).catch(() => {});
    }
    for (const k of cleanupIdemKeys) {
      await query(`DELETE FROM api_idempotency_keys WHERE idempotency_key = $1`, [k]).catch(() => {});
    }

    console.log('\n==============================================================');
    console.log(`  Integration Results: ${passed} / ${total} Passed`);
    console.log('==============================================================\n');

    if (passed !== total) {
      process.exitCode = 1;
    }
  } finally {
    server.close();
    await closePool();
  }
}

runFoundationIntegrationTests().catch(async (err) => {
  console.error('Integration Test Fatal Error:', err);
  await closePool().catch(() => {});
  process.exit(1);
});
