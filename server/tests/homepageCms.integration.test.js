/**
 * Prompt 1: Complete Dynamic Homepage CMS & Total Chairman Control
 * Comprehensive Acceptance & Integration Verification Suite
 */

import http from 'http';
import assert from 'assert';
import jwt from 'jsonwebtoken';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { query, closePool } from '../src/database/index.js';

let server;
let baseUrl;

const req = async (method, path, { token = null, body = null } = {}) => {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== null ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
};

async function run() {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}/api/v1`;

  console.log('\n=== Prompt 1 Dynamic Homepage CMS Verification Suite ===');

  try {
    const usersRes = await query(`
      SELECT u.id, u.email, LOWER(r.name) AS role_name
      FROM users u
      JOIN roles r ON r.id = u.role_id
      WHERE u.is_active = TRUE AND COALESCE(u.is_deleted, FALSE) = FALSE
        AND LOWER(r.name) IN ('chairman', 'principal', 'student', 'faculty')
    `);
    const chairman = usersRes.rows.find((u) => u.role_name === 'chairman');
    const principal = usersRes.rows.find((u) => u.role_name === 'principal');
    const student = usersRes.rows.find((u) => u.role_name === 'student');
    const faculty = usersRes.rows.find((u) => u.role_name === 'faculty');
    assert(chairman && student && faculty, 'Active chairman, student, and faculty accounts must exist');

    const sign = (u, role) => jwt.sign({ userId: u.id, email: u.email, role }, env.JWT_SECRET, { expiresIn: '1h' });
    const chairmanToken = sign(chairman, 'chairman');
    const principalToken = principal ? sign(principal, 'principal') : null;
    const studentToken = sign(student, 'student');
    const facultyToken = sign(faculty, 'faculty');

    // 1. Public bootstrap shape, appearance tokens & privacy guards
    const boot1 = await req('GET', '/public/bootstrap');
    assert.strictEqual(boot1.status, 200);
    assert(boot1.json?.data?.settings?.appearanceConfig, 'appearanceConfig missing in bootstrap');
    assert(boot1.json?.data?.settings?.footerConfig, 'footerConfig missing in bootstrap');
    assert(Array.isArray(boot1.json?.data?.sections) && boot1.json.data.sections.length > 0, 'sections missing');
    for (const f of boot1.json.data.featuredFaculty || []) {
      assert(!('salary' in f) && !('contact_phone' in f) && !('personal_email' in f), 'Privacy leak in featuredFaculty');
    }
    console.log('  ✓ Test 1: Public /public/bootstrap includes sections, appearance tokens, footer config & privacy guards');

    // 2. Role & Auth Isolation
    assert.strictEqual((await req('GET', '/cms/homepage/draft')).status, 401);
    assert.strictEqual((await req('GET', '/cms/homepage/draft', { token: studentToken })).status, 403);
    assert.strictEqual((await req('PATCH', '/cms/homepage-sections/hero', { token: facultyToken, body: { heading: 'Hack' } })).status, 403);
    if (principalToken) {
      assert.strictEqual((await req('POST', '/cms/homepage/publish', { token: principalToken, body: {} })).status, 403, 'Principal cannot publish without Chairman authority');
      assert.strictEqual((await req('DELETE', '/cms/homepage-sections/about', { token: principalToken })).status, 403, 'Principal cannot delete sections');
    }
    console.log('  ✓ Test 2: Unauthorized & non-Chairman roles blocked from editing, deleting, or publishing');

    // Snapshot initial live state so we restore cleanly at the end
    const initVersions = await req('GET', '/cms/homepage/versions', { token: chairmanToken });
    assert.strictEqual(initVersions.status, 200);
    const baselineVersion = initVersions.json.data.find((v) => v.is_active) || initVersions.json.data[0];
    assert(baselineVersion, 'Baseline published version snapshot must exist');
    const origHeroHeading = boot1.json.data.sections.find((s) => s.section_key === 'hero')?.heading;
    const origAccent = boot1.json.data.settings.appearanceConfig?.accentColor || '#2563EB';

    // 3. Draft Isolation vs Preview vs Publish
    const draftHeading = `Draft Hero Title ${Date.now()}`;
    const draftHero = await req('PATCH', '/cms/homepage-sections/hero', {
      token: chairmanToken,
      body: {
        heading: draftHeading,
        section_config: { primaryCtaLabel: 'Apply Draft CTA' },
        save_as_draft: true,
      },
    });
    assert.strictEqual(draftHero.status, 200);

    const draftTheme = await req('PATCH', '/cms/settings', {
      token: chairmanToken,
      body: {
        save_as_draft: true,
        appearance_config: { accentColor: '#0F766E' },
        footer_config: { footerBg: '#F8FAFC' },
      },
    });
    assert.strictEqual(draftTheme.status, 200);

    // Public site MUST NOT show draft edits!
    const bootWhileDraft = await req('GET', '/public/bootstrap');
    assert.strictEqual(bootWhileDraft.json.data.sections.find((s) => s.section_key === 'hero')?.heading, origHeroHeading, 'Public site leaked draft hero heading');
    assert.strictEqual(bootWhileDraft.json.data.settings.appearanceConfig?.accentColor, origAccent, 'Public site leaked draft color');

    // Preview endpoint MUST show draft edits!
    const previewRes = await req('GET', '/cms/homepage/preview', { token: chairmanToken });
    assert.strictEqual(previewRes.status, 200);
    assert.strictEqual(previewRes.json.data.sections.find((s) => s.section_key === 'hero')?.heading, draftHeading, 'Preview did not show draft hero heading');
    assert.strictEqual(previewRes.json.data.settings.appearanceConfig?.accentColor, '#0F766E', 'Preview did not show draft accent color');
    console.log('  ✓ Test 3: Draft isolation verified (live unaffected while /cms/homepage/preview shows full draft)');

    // 4. Publish Draft -> Public Site Updates Immediately + Version & Audit Created
    const pubRes = await req('POST', '/cms/homepage/publish', {
      token: chairmanToken,
      body: { change_note: 'Test publish vNext' },
    });
    assert.strictEqual(pubRes.status, 200);

    const bootAfterPub = await req('GET', '/public/bootstrap');
    assert.strictEqual(bootAfterPub.json.data.sections.find((s) => s.section_key === 'hero')?.heading, draftHeading, 'Published heading did not go live');
    assert.strictEqual(bootAfterPub.json.data.settings.appearanceConfig?.accentColor, '#0F766E', 'Published design token did not go live');

    const revRes = await req('GET', '/cms/homepage/revisions', { token: chairmanToken });
    assert.strictEqual(revRes.status, 200);
    assert(Array.isArray(revRes.json.data) && revRes.json.data.length > 0, 'Revision history not recorded');
    console.log('  ✓ Test 4: Publish updates live /public/bootstrap instantaneously & records version/revision audit');

    // 5. Section Create, Duplicate, Reorder, and Delete
    const customKey = `custom_test_${Date.now().toString(36)}`;
    const createSec = await req('POST', '/cms/homepage-sections', {
      token: chairmanToken,
      body: {
        section_key: customKey,
        section_type: 'custom',
        display_name: 'Custom Promo Block',
        heading: 'Admissions Open Webinar',
        subheading: 'Join our orientation seminar.',
        save_as_draft: true,
      },
    });
    assert.strictEqual(createSec.status, 201);

    const dupSec = await req('POST', `/cms/homepage-sections/${customKey}/duplicate`, { token: chairmanToken });
    assert.strictEqual(dupSec.status, 201);
    const dupKey = dupSec.json.data.section_key;

    assert.strictEqual((await req('DELETE', `/cms/homepage-sections/${dupKey}`, { token: chairmanToken })).status, 200);
    assert.strictEqual((await req('DELETE', `/cms/homepage-sections/${customKey}`, { token: chairmanToken })).status, 200);
    assert.strictEqual((await req('DELETE', '/cms/homepage-sections/hero', { token: chairmanToken })).status, 400, 'Deleting hero should be guarded cleanly');
    console.log('  ✓ Test 5: Section Create, Duplicate, Delete & Core Hero Guard verified');

    // 6. Navigation Validation (Reject Unsafe Schemes) + Reorder
    const badNav = await req('POST', '/cms/navigation', {
      token: chairmanToken,
      body: { label: 'XSS', url: 'javascript:alert(1)', menu_location: 'header' },
    });
    assert.strictEqual(badNav.status, 400, 'Unsafe javascript: URL must be rejected cleanly');

    const navList = await req('GET', '/cms/navigation', { token: chairmanToken });
    assert.strictEqual(navList.status, 200);
    if (navList.json.data.length > 1) {
      const reordNav = await req('PATCH', '/cms/navigation/reorder', {
        token: chairmanToken,
        body: { ordered_ids: navList.json.data.map((n) => n.id) },
      });
      assert.strictEqual(reordNav.status, 200);
    }
    console.log('  ✓ Test 6: Navigation URL safety validation & reorder verified');

    // 7. Restore Baseline Version & Publish Cleanly
    const restoreRes = await req('POST', `/cms/homepage/versions/${baselineVersion.id}/restore`, {
      token: chairmanToken,
      body: { publishNow: true },
    });
    assert.strictEqual(restoreRes.status, 200);

    const bootRestored = await req('GET', '/public/bootstrap');
    assert.strictEqual(bootRestored.json.data.sections.find((s) => s.section_key === 'hero')?.heading, origHeroHeading, 'Restored baseline heading mismatch');
    assert.strictEqual(bootRestored.json.data.settings.appearanceConfig?.accentColor, origAccent, 'Restored baseline color mismatch');
    console.log('  ✓ Test 7: Version restore + live rollback to baseline verified');

    console.log('\nResult: 7 / 7 Prompt 1 Homepage CMS verification groups passed.\n');
  } finally {
    await new Promise((resolve) => server?.close(resolve));
    await closePool();
  }
}

run().catch((err) => {
  console.error('HOMEPAGE CMS ACCEPTANCE FAILED:', err);
  process.exit(1);
});
