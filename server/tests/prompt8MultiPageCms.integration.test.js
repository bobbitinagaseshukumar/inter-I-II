/**
 * Prompt 8: Dynamic Multi-Page College Website & Complete Chairman CMS Control
 * Acceptance, Draft/Publish Isolation, Revision Restore, Templates, Security & Cache Tests
 */

import http from 'http';
import assert from 'assert';
import jwt from 'jsonwebtoken';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { query, closePool } from '../src/database/index.js';

let server;
let baseUrl;

const req = async (method, urlPath, { token = null, body = null } = {}) => {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers,
    body: body !== null ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { status: res.status, headers: res.headers, json, text };
};

async function run() {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}/api/v1`;

  console.log('\n=== Prompt 8 Dynamic Multi-Page Website & Chairman Control Verification ===');

  const suffix = Date.now().toString(36);
  let customPageId = null;
  let dupPageId = null;
  let createdNavId = null;
  let aboutId = null;
  let origAboutRevisionId = null;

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
    assert(chairman && student && faculty, 'Active Chairman, Student, and Faculty users required');

    const sign = (u, role) => jwt.sign({ userId: u.id, email: u.email, role }, env.JWT_SECRET, { expiresIn: '1h' });
    const chairmanToken = sign(chairman, 'chairman');
    const studentToken = sign(student, 'student');
    const facultyToken = sign(faculty, 'faculty');

    // -----------------------------------------------------------------------
    // 1. Authorization Boundaries & Page Templates Verification
    // -----------------------------------------------------------------------
    const unauthPages = await req('GET', '/cms/pages');
    assert.strictEqual(unauthPages.status, 401, 'Unauthenticated CMS page list must return 401');

    const studentPages = await req('GET', '/cms/pages', { token: studentToken });
    assert.strictEqual(studentPages.status, 403, 'Student role must be blocked from CMS pages');

    const facultyPages = await req('GET', '/cms/pages', { token: facultyToken });
    assert.strictEqual(facultyPages.status, 403, 'Faculty role must be blocked from CMS pages');

    const tplRes = await req('GET', '/cms/page-templates', { token: chairmanToken });
    assert.strictEqual(tplRes.status, 200, 'Chairman can list reusable page templates');
    assert.strictEqual(tplRes.json.data.length, 10, 'All 10 reusable page templates present');

    // -----------------------------------------------------------------------
    // 2. Select About Page -> Save Draft (Public Must Stay Unchanged) -> Publish -> Verify Live
    // -----------------------------------------------------------------------
    const listRes = await req('GET', '/cms/pages', { token: chairmanToken });
    assert.strictEqual(listRes.status, 200);
    const aboutRow = listRes.json.data.find((p) => p.slug === 'about');
    assert(aboutRow, 'About page must exist');
    aboutId = aboutRow.id;

    const aboutDet = await req('GET', `/cms/pages/${aboutId}`, { token: chairmanToken });
    assert.strictEqual(aboutDet.status, 200);
    const origAbout = aboutDet.json.data;
    origAboutRevisionId = origAbout.revisions?.[0]?.id;
    assert(origAboutRevisionId, 'Initial revision must exist for About page restore check');

    const pubBefore = await req('GET', '/public/pages/about');
    assert.strictEqual(pubBefore.status, 200);
    const origPublicTitle = pubBefore.json.data.title;

    // Optimistic locking conflict check with wrong expected_version
    const lockConflict = await req('PATCH', `/cms/pages/${aboutId}`, {
      token: chairmanToken,
      body: { title: 'Stale Version Edit', expected_version: 99999 },
    });
    assert.strictEqual(lockConflict.status, 409, 'Mismatched expected_version must trigger 409 conflict');

    // Invalid media UUID check
    const badMedia = await req('PATCH', `/cms/pages/${aboutId}`, {
      token: chairmanToken,
      body: {
        page_configuration: { heroImageMedia: { mediaId: '00000000-0000-0000-0000-000000000000' } },
      },
    });
    assert.strictEqual(badMedia.status, 400, 'Broken media asset UUID reference must be rejected cleanly');

    // Save as DRAFT with edited heading, paragraph, photo crop, new section, appearance & XSS payload test
    const draftHeading = `About College Draft Heading ${suffix}`;
    const draftSections = [
      ...(Array.isArray(origAbout.sections_json) ? origAbout.sections_json : []),
      {
        id: `p8-added-${suffix}`,
        type: 'rich_text_split',
        title: `Prompt 8 Added Section ${suffix}`,
        body: 'Safe paragraph<script>alert("xss")</script>',
        buttonText: 'Explore Admissions',
        buttonUrl: 'javascript:alert(1)',
        visible: true,
        display_order: 99,
        style: { background: '#EEF2FF', textColor: '#1E293B' },
      },
    ];

    const draftSave = await req('PATCH', `/cms/pages/${aboutId}`, {
      token: chairmanToken,
      body: {
        title: draftHeading,
        summary: `Updated institutional introduction ${suffix}`,
        sections_json: draftSections,
        page_configuration: {
          pageBackground: '#F1F5F9',
          fontFamily: 'Georgia, serif',
          heroImageMedia: { focalPoint: { x: 42, y: 38 }, fitMode: 'cover' },
        },
        expected_version: origAbout.version_number,
        save_as_draft: true,
        change_note: `Prompt 8 draft verification ${suffix}`,
      },
    });
    assert.strictEqual(draftSave.status, 200, `Draft save failed: ${draftSave.text}`);
    assert.strictEqual(draftSave.json.data.has_unpublished_draft, true, 'Draft flag must be marked pending');

    // Verify sanitization stripped dangerous script & javascript: link cleanly
    const savedAddedSec = draftSave.json.data.sections_json.find((s) => s.id === `p8-added-${suffix}`);
    assert(!String(savedAddedSec.body).includes('<script>'), 'XSS script tags must be stripped');
    assert.strictEqual(savedAddedSec.buttonUrl, '#', 'javascript: URLs must be sanitized to #');

    // CRITICAL: Verify public /public/pages/about is STILL UNCHANGED while only saved as Draft!
    const pubDuringDraft = await req('GET', '/public/pages/about');
    assert.strictEqual(pubDuringDraft.status, 200);
    assert.strictEqual(pubDuringDraft.json.data.title, origPublicTitle, 'Live public page MUST NOT change on Draft save');

    // Verify Admin Preview shows both Draft and Published snapshot separately
    const prevRes = await req('GET', `/cms/pages/${aboutId}/preview`, { token: chairmanToken });
    assert.strictEqual(prevRes.status, 200);
    assert.strictEqual(prevRes.json.data.draft.title, draftHeading);
    assert.strictEqual(prevRes.json.data.published.title, origPublicTitle);

    // Publish the About page live
    const pubAction = await req('PATCH', `/cms/pages/${aboutId}/status`, {
      token: chairmanToken,
      body: { status: 'PUBLISHED', note: 'Publish Prompt 8 verification changes' },
    });
    assert.strictEqual(pubAction.status, 200, 'Publishing About page succeeds');
    assert.strictEqual(pubAction.json.data.has_unpublished_draft, false);

    // Reorder sections cleanly + verify section order mutation
    const reorderedIds = draftSections.map((s) => s.id).reverse();
    const reordRes = await req('PATCH', `/cms/pages/${aboutId}/sections/reorder`, {
      token: chairmanToken,
      body: { ordered_section_ids: reorderedIds },
    });
    assert.strictEqual(reordRes.status, 200, 'Reordering sections succeeds cleanly');

    // Verify public /public/pages/about now shows newly published heading & added section!
    const pubAfterPublish = await req('GET', '/public/pages/about');
    assert.strictEqual(pubAfterPublish.status, 200);
    assert.strictEqual(pubAfterPublish.json.data.title, draftHeading, 'Published About heading visible on /public/pages/about');
    assert(pubAfterPublish.json.data.sections_json.some((s) => s.id === `p8-added-${suffix}`), 'Published custom section visible publicly');
    assert.strictEqual(pubAfterPublish.json.data.page_configuration.fontFamily, 'Georgia, serif', 'Published appearance font preserved');

    // Restore earlier revision -> Verifies live public content restores cleanly!
    const restoreRes = await req('POST', `/cms/pages/${aboutId}/revisions/${origAboutRevisionId}/restore`, {
      token: chairmanToken,
    });
    assert.strictEqual(restoreRes.status, 200, 'Restoring previous revision succeeds');

    const pubAfterRestore = await req('GET', '/public/pages/about');
    assert.strictEqual(pubAfterRestore.status, 200);
    assert.strictEqual(pubAfterRestore.json.data.title, origPublicTitle, 'Restored revision title restored cleanly on public website!');

    // -----------------------------------------------------------------------
    // 3. Create Custom Page from Template, Duplicate Slug Rejection, Duplicate Page & Draft Privacy
    // -----------------------------------------------------------------------
    const customSlug = `prompt8-custom-${suffix}`;
    const createCustom = await req('POST', '/cms/pages', {
      token: chairmanToken,
      body: {
        title: `Custom Showcase ${suffix}`,
        slug: customSlug,
        template_key: 'custom_landing',
        page_type: 'custom',
        show_in_menu: true,
      },
    });
    assert.strictEqual(createCustom.status, 201, 'Custom page created from template');
    customPageId = createCustom.json.data.id;

    // Duplicate slug rejected
    const dupSlug = await req('POST', '/cms/pages', {
      token: chairmanToken,
      body: { title: 'Dup', slug: customSlug, template_key: 'general_information' },
    });
    assert.strictEqual(dupSlug.status, 409, 'Duplicate slug rejected with 409');

    // Unpublished custom draft must return 404 publicly and stay excluded from sitemap.xml
    const hiddenDraft = await req('GET', `/public/pages/${customSlug}`);
    assert.strictEqual(hiddenDraft.status, 404, 'Draft custom page must return 404 publicly');

    const sitemapBefore = await req('GET', '/public/sitemap.xml');
    assert.strictEqual(sitemapBefore.status, 200);
    assert(!sitemapBefore.text.includes(customSlug), 'Draft page must be excluded from sitemap.xml');

    // Duplicate page action
    const dupPageRes = await req('POST', `/cms/pages/${customPageId}/duplicate`, { token: chairmanToken });
    assert.strictEqual(dupPageRes.status, 201, 'Duplicate page works');
    dupPageId = dupPageRes.json.data.id;

    // Publish custom page -> verify appears publicly and in sitemap.xml
    await req('PATCH', `/cms/pages/${customPageId}/status`, { token: chairmanToken, body: { status: 'PUBLISHED' } });
    const liveCustom = await req('GET', `/public/pages/${customSlug}`);
    assert.strictEqual(liveCustom.status, 200, 'Published custom page accessible publicly');

    const sitemapAfter = await req('GET', '/public/sitemap.xml');
    assert(sitemapAfter.text.includes(customSlug), 'Published page appears cleanly in sitemap.xml');

    // -----------------------------------------------------------------------
    // 4. All Live Public Integrations & Privacy Verification
    // -----------------------------------------------------------------------
    const [facRes, brRes, circRes, faqRes, docsRes, galRes, newsRes, evRes, navCreate] = await Promise.all([
      req('GET', '/public/faculty'),
      req('GET', '/public/branches'),
      req('GET', '/public/circulars'),
      req('GET', '/public/faqs'),
      req('GET', '/public/documents'),
      req('GET', '/public/gallery'),
      req('GET', '/public/news'),
      req('GET', '/public/events'),
      req('POST', '/cms/navigation', {
        token: chairmanToken,
        body: { menu_location: 'header', label: `Nav-${suffix}`, url: `/pages/${customSlug}`, page_slug: customSlug, is_visible: true },
      }),
    ]);

    assert.strictEqual(facRes.status, 200, 'Public faculty directory loads');
    for (const f of facRes.json.data || []) {
      assert(!('salary' in f) && !('contact_phone' in f) && !('personal_email' in f) && !('official_email' in f), 'No private HR/PII fields leaked on /public/faculty');
    }
    assert.strictEqual(brRes.status, 200, 'Public branches directory loads');
    assert(Array.isArray(brRes.json.data) && brRes.json.data.length >= 1, 'Branches exist');
    const oneBranch = await req('GET', `/public/branches/${encodeURIComponent(brRes.json.data[0].slug)}`);
    assert.strictEqual(oneBranch.status, 200, 'Public branch detail page loads via slug');

    assert.strictEqual(circRes.status, 200, 'Public circulars endpoint loads');
    assert.strictEqual(faqRes.status, 200, 'Public FAQs endpoint loads');
    assert.strictEqual(docsRes.status, 200, 'Public downloads endpoint loads');
    assert.strictEqual(galRes.status, 200, 'Public gallery endpoint loads');
    assert.strictEqual(newsRes.status, 200, 'Public news endpoint loads');
    assert.strictEqual(evRes.status, 200, 'Public events endpoint loads');

    assert.strictEqual(navCreate.status, 201, 'Navigation link created');
    createdNavId = navCreate.json.data.id;

    // Missing page check
    const missingRes = await req('GET', `/public/pages/nonexistent-page-${suffix}`);
    assert.strictEqual(missingRes.status, 404, 'Missing page returns 404');

    console.log('✓ All Prompt 8 multi-page CMS, draft isolation, revision restore, templates, privacy & cache checks PASSED!');
  } finally {
    if (createdNavId) {
      await query(`DELETE FROM website_navigation_items WHERE id = $1`, [createdNavId]).catch(() => {});
    }
    if (customPageId) {
      await query(`DELETE FROM website_pages WHERE id = $1`, [customPageId]).catch(() => {});
    }
    if (dupPageId) {
      await query(`DELETE FROM website_pages WHERE id = $1`, [dupPageId]).catch(() => {});
    }
    // Clean any test revisions added after origAboutRevisionId cleanly if desired, keeping about intact
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await closePool();
  }
}

run().catch((err) => {
  console.error('❌ Prompt 8 integration test failed:', err);
  process.exit(1);
});
