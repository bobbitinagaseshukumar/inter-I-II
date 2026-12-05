/**
 * Prompt 3: Centralized Homepage Updates, News Ticker, Marks & Circular
 * Integrations, Scheduling, Selective Cache Invalidation & Security Tests
 */

import http from 'http';
import assert from 'assert';
import jwt from 'jsonwebtoken';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { query, closePool } from '../src/database/index.js';
import { HomepageSourceEventListener } from '../src/services/homepageUpdates.service.js';

let server;
let baseUrl;

const req = async (method, path, { token = null, body = null, headers = {} } = {}) => {
  const finalHeaders = { 'Content-Type': 'application/json', ...headers };
  if (token) finalHeaders.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: finalHeaders,
    body: body !== null ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = {};
  }
  return { status: res.status, headers: res.headers, json };
};

async function run() {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}/api/v1`;

  console.log('\n=== Prompt 3 Homepage Updates, Ticker & Smart Caching Verification ===');

  const cleanupUpdateIds = [];
  let initialSettings = null;

  try {
    const usersRes = await query(`
      SELECT u.id, u.email, LOWER(r.name) AS role_name
      FROM users u
      JOIN roles r ON r.id = u.role_id
      WHERE u.is_active = TRUE AND COALESCE(u.is_deleted, FALSE) = FALSE
        AND LOWER(r.name) IN ('chairman', 'student', 'faculty')
    `);
    const chairman = usersRes.rows.find((u) => u.role_name === 'chairman');
    const student = usersRes.rows.find((u) => u.role_name === 'student');
    const faculty = usersRes.rows.find((u) => u.role_name === 'faculty');
    assert(chairman && student && faculty, 'Active chairman, student, and faculty accounts required');

    const sign = (u, role) => jwt.sign({ userId: u.id, email: u.email, role }, env.JWT_SECRET, { expiresIn: '1h' });
    const chairmanToken = sign(chairman, 'chairman');
    const studentToken = sign(student, 'student');
    const facultyToken = sign(faculty, 'faculty');

    const settingsSnap = await req('GET', '/homepage-updates/settings', { token: chairmanToken });
    assert.strictEqual(settingsSnap.status, 200);
    initialSettings = settingsSnap.json?.data || null;

    // Cleanup any residual test rows from prior interrupted runs
    await query(`DELETE FROM website_homepage_updates WHERE title LIKE '[TEST-P3]%' OR source_entity_id LIKE 'test-p3-%'`);

    // 1. RBAC & Private No-Store Cache Headers Check
    const stuDenied = await req('GET', '/homepage-updates', { token: studentToken });
    assert.strictEqual(stuDenied.status, 403);
    assert((stuDenied.headers.get('cache-control') || '').includes('no-store'), 'Private admin APIs must emit no-store');

    const facDenied = await req('PATCH', '/homepage-updates/settings', { token: facultyToken, body: { display_type: 'static_bar' } });
    assert.strictEqual(facDenied.status, 403);
    console.log('  ✓ Test 1: RBAC enforced (403) and private admin routes emit Cache-Control: no-store');

    // 2. Private marks / roll-number leak guard in public updates
    const piiBlocked = await req('POST', '/homepage-updates', {
      token: chairmanToken,
      body: {
        title: '[TEST-P3] Student Score Alert Roll No: 24A9991',
        short_description: 'Private hall ticket details',
        category: 'Results',
      },
    });
    assert.strictEqual(piiBlocked.status, 400);
    console.log('  ✓ Test 2: Updates containing roll numbers / private student identifiers blocked');

    // 3. Create Draft -> Edit -> Publish -> Public API + ETag 304 Conditional Revalidation
    const createDraft = await req('POST', '/homepage-updates', {
      token: chairmanToken,
      body: {
        title: '[TEST-P3] Annual Science Expo Notice',
        short_description: 'Registration open for first and second year students.',
        category: 'Events',
        priority: 'Important',
        publication_status: 'draft',
        destination_type: 'internal',
        destination: '/events',
      },
    });
    assert.strictEqual(createDraft.status, 201);
    const updateId = createDraft.json.data.id;
    cleanupUpdateIds.push(updateId);

    // Ensure draft is NOT visible publicly
    const pubBefore = await req('GET', '/public/homepage-updates');
    assert.strictEqual(pubBefore.status, 200);
    assert(!(pubBefore.json.data.items || []).some((i) => i.id === updateId), 'Draft update must not appear publicly');

    // Edit & Publish
    const editRes = await req('PATCH', `/homepage-updates/${updateId}`, {
      token: chairmanToken,
      body: { title: '[TEST-P3] Annual Science Expo 2026 Live', is_featured: true, is_pinned: true },
    });
    assert.strictEqual(editRes.status, 200);

    const pubRes = await req('POST', `/homepage-updates/${updateId}/publish`, { token: chairmanToken });
    assert.strictEqual(pubRes.status, 200);
    assert.strictEqual(pubRes.json.data.publication_status, 'published');

    const pubAfter = await req('GET', '/public/homepage-updates');
    assert.strictEqual(pubAfter.status, 200);
    assert((pubAfter.json.data.items || []).some((i) => i.id === updateId), 'Published update must appear in public feed');
    const etag = pubAfter.headers.get('etag');
    assert(etag, 'Public updates endpoint must send ETag header');
    assert((pubAfter.headers.get('cache-control') || '').includes('public'), 'Public updates must include public Cache-Control');

    const reval304 = await req('GET', '/public/homepage-updates', { headers: { 'If-None-Match': etag } });
    assert.strictEqual(reval304.status, 304, 'Matching If-None-Match ETag must return 304 Not Modified');
    console.log('  ✓ Test 3: Draft hidden -> Publish visible -> ETag 304 conditional caching verified');

    // 4. Scheduling & Auto-Expiry lifecycle + Archive & Restore + History preserved
    const pastSched = new Date(Date.now() - 60_000).toISOString();
    const schedCreate = await req('POST', '/homepage-updates', {
      token: chairmanToken,
      body: {
        title: '[TEST-P3] Scheduled Timetable Alert',
        category: 'Academic',
        publication_status: 'scheduled',
        scheduled_at: pastSched,
      },
    });
    assert.strictEqual(schedCreate.status, 201);
    const schedId = schedCreate.json.data.id;
    cleanupUpdateIds.push(schedId);

    const sweep1 = await req('POST', '/homepage-updates/process-scheduled', { token: chairmanToken });
    assert.strictEqual(sweep1.status, 200);
    assert(sweep1.json.data.promoted >= 1, 'Past scheduled update should auto-promote to published');

    // Set expires_at in the past and run sweep -> expires automatically
    await req('PATCH', `/homepage-updates/${schedId}`, {
      token: chairmanToken,
      body: { expires_at: new Date(Date.now() - 30_000).toISOString() },
    });
    const sweep2 = await req('POST', '/homepage-updates/process-scheduled', { token: chairmanToken });
    assert(sweep2.json.data.expired >= 1, 'Past-expiry published update should auto-transition to expired');

    const archRes = await req('DELETE', `/homepage-updates/${schedId}`, { token: chairmanToken });
    assert.strictEqual(archRes.status, 200);
    assert.strictEqual(archRes.json.data.publication_status, 'archived');

    const restRes = await req('POST', `/homepage-updates/${schedId}/restore`, { token: chairmanToken });
    assert.strictEqual(restRes.status, 200);
    assert.strictEqual(restRes.json.data.publication_status, 'draft');

    const histRes = await req('GET', `/homepage-updates/history?updateId=${updateId}`, { token: chairmanToken });
    assert.strictEqual(histRes.status, 200);
    assert(histRes.json.data.length >= 2, 'Immutable update revision history must be preserved');
    console.log('  ✓ Test 4: Scheduled auto-publish, expiry, archive/restore & revision history verified');

    // 5. Ticker Display Type, Colors & Placement Customization + Selective Version Bump
    const verBefore = (await req('GET', '/public/cache-version')).json.data.updatesVersion;
    const updSettings = await req('PATCH', '/homepage-updates/settings', {
      token: chairmanToken,
      body: {
        display_type: 'breaking_banner',
        placement: 'above_navigation',
        background_color: '#7F1D1D',
        scrolling_speed: 18,
      },
    });
    assert.strictEqual(updSettings.status, 200);
    assert.strictEqual(updSettings.json.data.placement, 'above_navigation');
    assert.strictEqual(updSettings.json.data.display_type, 'breaking_banner');

    const verAfter = (await req('GET', '/public/cache-version')).json.data.updatesVersion;
    assert(verAfter > verBefore, 'Updating ticker config must bump updatesVersion');
    console.log('  ✓ Test 5: Ticker placement, appearance & selective cache version invalidation verified');

    // 6. Examination Results Source Event Integration + Idempotency + No Marks Leak
    const fakeExam = {
      id: 999991,
      title: '[TEST-P3] Second-Year Final Board Model',
      results_published: true,
      is_published: true,
      published_at: new Date(),
    };
    await req('PATCH', '/homepage-updates/settings', {
      token: chairmanToken,
      body: { auto_publish_marks_updates: true },
    });
    const exEv1 = await HomepageSourceEventListener.onExaminationResultsPublished(fakeExam, chairman);
    const exEv2 = await HomepageSourceEventListener.onExaminationResultsPublished(fakeExam, chairman);
    assert(exEv1 && exEv2, 'Exam publication event must generate homepage update');
    assert.strictEqual(exEv1.id, exEv2.id, 'Duplicate exam result event must remain 100% idempotent');
    cleanupUpdateIds.push(exEv1.id);
    assert.strictEqual(exEv1.destination_type, 'login');
    assert(exEv1.destination.includes('/login'), 'Results update must route to authenticated student login');
    assert(!String(exEv1.short_description).match(/\d{2,3}\/\d{2,3}/), 'Must never include individual student marks');
    console.log('  ✓ Test 6: Exam results event creates single idempotent announcement without marks leakage');

    // 7. Confidential Circular Privacy Enforcement vs Public Circular Visibility
    const confidentialCir = {
      id: 'test-p3-conf-cir-1',
      circular_number: 'CIR-CONF-999',
      title: '[TEST-P3] Internal Payroll Memo',
      description: 'Strictly confidential staff-only memorandum',
      target_audience: 'staff',
      status: 'published',
    };
    const blockedCir = await HomepageSourceEventListener.onCircularPublished(confidentialCir, chairman);
    assert.strictEqual(blockedCir, null, 'Confidential staff-only circular must never become public homepage update');

    const publicCir = {
      id: 'test-p3-pub-cir-2',
      circular_number: 'CIR-PUB-888',
      title: '[TEST-P3] Winter Vacation Academic Notice',
      description: 'College reopens January 5 for practical sessions.',
      target_audience: 'all',
      status: 'published',
    };
    const allowedCir = await HomepageSourceEventListener.onCircularPublished(publicCir, chairman);
    assert(allowedCir && allowedCir.publication_status === 'published', 'Public approved circular must appear cleanly');
    cleanupUpdateIds.push(allowedCir.id);
    console.log('  ✓ Test 7: Public circulars surface cleanly while confidential staff circulars stay excluded');

    // 8. Anonymous Privacy-Preserving Impressions & Click Analytics
    const imp = await req('POST', `/public/homepage-updates/${updateId}/impression`, {
      body: { anonymousSessionId: 'browser-sess-abc' },
    });
    const clk = await req('POST', `/public/homepage-updates/${updateId}/click`, {
      body: { anonymousSessionId: 'browser-sess-abc' },
    });
    assert.strictEqual(imp.status, 200);
    assert.strictEqual(clk.status, 200);

    const ana = await req('GET', '/homepage-updates/analytics', { token: chairmanToken });
    assert.strictEqual(ana.status, 200);
    assert(ana.json.data.totals.impressions_30d >= 1 && ana.json.data.totals.clicks_30d >= 1);
    console.log('  ✓ Test 8: Privacy-preserving anonymous impressions, clicks & analytics verified');

    // 9. Clean Teardown
    if (initialSettings) {
      await req('PATCH', '/homepage-updates/settings', {
        token: chairmanToken,
        body: {
          display_type: initialSettings.display_type,
          placement: initialSettings.placement,
          background_color: initialSettings.background_color,
          scrolling_speed: initialSettings.scrolling_speed,
          auto_publish_marks_updates: initialSettings.auto_publish_marks_updates,
        },
      });
    }
    for (const id of cleanupUpdateIds) {
      await req('DELETE', `/homepage-updates/${id}?permanent=true`, { token: chairmanToken });
    }

    console.log('\n🎉 ALL PROMPT 3 HOMEPAGE UPDATES, TICKER & CACHING SUITES PASSED CLEANLY!\n');
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await closePool();
  }
}

run().catch((err) => {
  console.error('❌ PROMPT 3 SUITE FAILED:', err);
  process.exit(1);
});
