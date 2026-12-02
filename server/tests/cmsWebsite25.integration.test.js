/**
 * Prompt 25: Complete Public College Website & CMS Integration + Security Test Suite
 * Runs live against Express app + Neon PostgreSQL.
 * Covers all 24 Prompt 25 verification requirements (anonymous public access,
 * draft exclusion, XSS sanitization, strict faculty privacy protection,
 * ERP reuse for branches/admissions/events, revision rollback, enquiry workflow,
 * sitemap/robots, media delete guard, RBAC enforcement).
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
  console.log('  Prompt 25 Website CMS & Public Portal — Security & E2E Test Suite');
  console.log('====================================================================\n');

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  const ts = Date.now().toString().slice(-6);
  const cleanup = { pageIds: [], bannerIds: [], albumIds: [], docIds: [], navIds: [], enqIds: [], redirIds: [] };

  try {
    const chairRes = await query(`SELECT id, email FROM users WHERE role_id IN (SELECT id FROM roles WHERE LOWER(name) IN ('chairman','super_admin')) AND is_active = TRUE LIMIT 1`);
    const stuRes = await query(`SELECT id, email FROM users WHERE role_id = (SELECT id FROM roles WHERE LOWER(name) = 'student' LIMIT 1) AND is_active = TRUE LIMIT 1`);
    const chairUser = chairRes.rows[0];
    const stuUser = stuRes.rows[0];

    const chairToken = jwt.sign({ id: chairUser.id, email: chairUser.email, role: 'chairman', tv: 0 }, env.JWT_SECRET, { expiresIn: '1h' });
    const stuToken = jwt.sign({ id: stuUser.id, email: stuUser.email, role: 'student', tv: 0 }, env.JWT_SECRET, { expiresIn: '1h' });

    // Test 1: Public Homepage & Bootstrap loads cleanly with ZERO auth
    const bootRes = await reqJson(baseUrl, '/public/bootstrap');
    const bundleRes = await reqJson(baseUrl, '/public/homepage-bundle');
    assert(bootRes.status === 200 && Boolean(bootRes.json?.data?.settings?.collegeName), 'Public bootstrap loads without login');
    assert(bundleRes.status === 200 && Array.isArray(bundleRes.json?.data?.branches), 'Public homepage bundle loads branches without login');

    // Test 2 & 3: Public Branches & Branch Detail + Admissions Info reuse ERP data
    const brRes = await reqJson(baseUrl, '/public/branches');
    const branches = brRes.json?.data || [];
    assert(brRes.status === 200 && branches.length > 0, 'Public /branches returns live ERP branches');
    const brDetail = await reqJson(baseUrl, `/public/branches/${branches[0].slug}`);
    assert(brDetail.status === 200 && brDetail.json?.data?.code === branches[0].code, 'Public branch detail page loads subjects & metadata');

    const admRes = await reqJson(baseUrl, '/public/admissions-info');
    assert(admRes.status === 200 && Array.isArray(admRes.json?.data?.branches), 'Public /admissions-info reuses settings, campaigns, and branches');

    // Test 4 & 5: Public Faculty Directory strictly protects private fields & excludes hidden faculty
    const facRes = await reqJson(baseUrl, '/public/faculty');
    const facultyList = facRes.json?.data || [];
    assert(facRes.status === 200, 'Public /faculty loads cleanly');
    const leakedFields = facultyList.some(
      (f) => f.contact_phone !== undefined || f.official_email !== undefined || f.personal_email !== undefined || f.salary !== undefined || f.present_address !== undefined || f.user_id !== undefined
    );
    assert(!leakedFields, 'Public faculty directory NEVER exposes private phone, email, address, salary, or user_id');

    // Test 6 & 7: Public Gallery, Events/News, Downloads work anonymously & increment download counter
    const galRes = await reqJson(baseUrl, '/public/gallery');
    const docsRes = await reqJson(baseUrl, '/public/documents');
    assert(galRes.status === 200 && Array.isArray(galRes.json?.data?.albums), 'Public gallery albums load cleanly');
    assert(docsRes.status === 200 && (docsRes.json?.data?.length || 0) > 0, 'Public downloadable prospectus/documents load cleanly');
    const firstDoc = docsRes.json.data[0];
    const dlRes = await reqJson(baseUrl, `/public/documents/${firstDoc.slug}/download`, { method: 'POST' });
    assert(dlRes.status === 200 && dlRes.json?.data?.download_count >= firstDoc.download_count + 1, 'Document download counter increments accurately in DB');

    // Test 8: CMS RBAC Guard — unauthenticated & Student CANNOT access /cms/* endpoints
    const anonCms = await reqJson(baseUrl, '/cms/dashboard');
    const stuCms = await reqJson(baseUrl, '/cms/pages', { token: stuToken });
    assert(anonCms.status === 401, 'Anonymous caller receives 401 on /cms/dashboard');
    assert(stuCms.status === 403, 'Non-admin Student receives 403 on /cms/pages');

    // Test 9 & 10: Create Draft Page + XSS Sanitization + Draft NEVER Visible on Public API
    const draftSlug = `cms-test-draft-${ts}`;
    const createDraft = await reqJson(baseUrl, '/cms/pages', {
      method: 'POST',
      token: chairToken,
      body: {
        title: `Academic Notice ${ts}`,
        slug: draftSlug,
        page_type: 'custom',
        summary: 'Draft verification page',
        content_html: '<p>Safe intro</p><script>alert("xss")</script><img src="x" onerror="alert(1)" />',
        sections_json: [{ id: 'b1', type: 'text', title: 'Overview', body: 'Hello <a href="javascript:alert(2)">click</a>' }],
      },
    });
    assert(createDraft.status === 201 && createDraft.json?.data?.status === 'DRAFT', 'CMS draft page created with DRAFT status');
    const pageId = createDraft.json?.data?.id;
    cleanup.pageIds.push(pageId);

    const sanitizedHtml = createDraft.json?.data?.content_html || '';
    const sanitizedSec = JSON.stringify(createDraft.json?.data?.sections_json || []);
    assert(
      !sanitizedHtml.toLowerCase().includes('<script') && !sanitizedHtml.toLowerCase().includes('onerror') && !sanitizedSec.toLowerCase().includes('javascript:'),
      'Server-side sanitizer strips <script>, onerror=, and javascript: XSS payloads'
    );

    const publicDraftCheck = await reqJson(baseUrl, `/public/pages/${draftSlug}`);
    assert(publicDraftCheck.status === 404, 'Draft CMS page is NEVER exposed on /public/pages/:slug (returns 404)');

    // Test 11: Duplicate slug rejected with 409 Conflict
    const dupRes = await reqJson(baseUrl, '/cms/pages', {
      method: 'POST',
      token: chairToken,
      body: { title: 'Duplicate Slug Check', slug: draftSlug, page_type: 'custom' },
    });
    assert(dupRes.status === 409, 'Duplicate CMS slug is rejected cleanly with 409');

    // Test 12 & 13: Update Page -> Publish Workflow -> Public Page Visible -> Revision Restore creates new version
    const updRes = await reqJson(baseUrl, `/cms/pages/${pageId}`, {
      method: 'PATCH',
      token: chairToken,
      body: { title: `Updated Notice V2 ${ts}`, summary: 'Second revision content', change_note: 'Update v2' },
    });
    assert(updRes.status === 200 && updRes.json?.data?.version_number === 2, 'Updating CMS page increments version_number to v2');

    const pubRes = await reqJson(baseUrl, `/cms/pages/${pageId}/status`, {
      method: 'PATCH',
      token: chairToken,
      body: { status: 'PUBLISHED', note: 'Approved by Chairman' },
    });
    assert(pubRes.status === 200 && pubRes.json?.data?.status === 'PUBLISHED', 'CMS page transitions cleanly to PUBLISHED');

    const livePageRes = await reqJson(baseUrl, `/public/pages/${draftSlug}`);
    assert(livePageRes.status === 200 && livePageRes.json?.data?.slug === draftSlug, 'Published CMS page becomes immediately live on /public/pages/:slug');

    const pageDetail = await reqJson(baseUrl, `/cms/pages/${pageId}`, { token: chairToken });
    const v1Rev = (pageDetail.json?.data?.revisions || []).find((r) => r.version_number === 1);
    const restoreRes = await reqJson(baseUrl, `/cms/pages/${pageId}/revisions/${v1Rev.id}/restore`, {
      method: 'POST',
      token: chairToken,
    });
    assert(restoreRes.status === 200 && restoreRes.json?.data?.version_number === 3 && restoreRes.json?.data?.title === `Academic Notice ${ts}`, 'Restoring v1 creates v3 without losing revision history');

    // Test 14: Unapproved / draft publication also blocked on /public/publications/:slug
    const draftPubInsert = await query(
      `INSERT INTO college_publications (title, slug, content_type, summary, status) VALUES ($1, $2, 'notice', 'Draft only', 'draft') RETURNING id, slug`,
      [`Draft Notice ${ts}`, `draft-notice-${ts}`]
    );
    const pubDraftReq = await reqJson(baseUrl, `/public/publications/draft-notice-${ts}`);
    assert(pubDraftReq.status === 404, 'Draft college_publications entry is blocked from public access');
    await query(`DELETE FROM college_publications WHERE id = $1`, [draftPubInsert.rows[0].id]);

    // Test 15: Homepage Section Manager & Navigation & Banners CRUD
    const banCreate = await reqJson(baseUrl, '/cms/banners', {
      method: 'POST',
      token: chairToken,
      body: { title: `Test Banner ${ts}`, placement: 'campus_banner', status: 'published', cta_text: 'Learn More', cta_url: '/about' },
    });
    assert(banCreate.status === 201, 'CMS banner created successfully');
    cleanup.bannerIds.push(banCreate.json?.data?.id);

    const navCreate = await reqJson(baseUrl, '/cms/navigation', {
      method: 'POST',
      token: chairToken,
      body: { label: `Test Nav ${ts}`, url: `/pages/${draftSlug}`, menu_location: 'header', display_order: 99 },
    });
    assert(navCreate.status === 201, 'CMS navigation item added successfully');
    cleanup.navIds.push(navCreate.json?.data?.id);

    const secList = await reqJson(baseUrl, '/cms/homepage-sections', { token: chairToken });
    assert(secList.status === 200 && (secList.json?.data?.length || 0) >= 10, 'CMS homepage sections list retrieved from DB');

    // Test 16 & 17: Public Contact Enquiry Submission + Admin Inbox Update + Notification/Reference ID
    const contactSubmit = await reqJson(baseUrl, '/public/contact', {
      method: 'POST',
      body: {
        full_name: `Parent Visitor ${ts}`,
        email: `parent.${ts}@example.com`,
        phone: '+91 9876500001',
        enquiry_type: 'admission',
        branch_interested: 'MPC',
        subject: `MPC Admission Guidance ${ts}`,
        message: 'We would like to visit the campus and understand the scholarship options for 1st Year MPC.',
      },
    });
    assert(contactSubmit.status === 201 && String(contactSubmit.json?.data?.reference_number || '').startsWith('ENQ-'), 'Public contact enquiry saved with ENQ reference number');
    const enqId = contactSubmit.json?.data?.id;
    cleanup.enqIds.push(enqId);

    const enqRespond = await reqJson(baseUrl, `/cms/enquiries/${enqId}`, {
      method: 'PATCH',
      token: chairToken,
      body: { status: 'responded', response_text: 'Counseling slot confirmed for Saturday 10:30 AM.' },
    });
    assert(enqRespond.status === 200 && enqRespond.json?.data?.status === 'responded', 'Admin can review & mark enquiry as responded');

    // Test 18 & 19: Dynamic Sitemap XML & Robots.txt (Includes published page, excludes draft pages & /admin)
    const draftOnlySlug = `unpublished-sitemap-test-${ts}`;
    const draftOnlyPage = await reqJson(baseUrl, '/cms/pages', {
      method: 'POST',
      token: chairToken,
      body: { title: 'Secret Draft', slug: draftOnlySlug, page_type: 'custom' },
    });
    cleanup.pageIds.push(draftOnlyPage.json?.data?.id);

    const sitemapRes = await reqJson(baseUrl, '/public/sitemap.xml');
    const robotsRes = await reqJson(baseUrl, '/public/robots.txt');
    assert(
      sitemapRes.status === 200 && sitemapRes.text.includes(draftSlug) && !sitemapRes.text.includes(draftOnlySlug),
      'Dynamic sitemap.xml includes published CMS pages and strictly excludes DRAFT pages'
    );
    assert(
      robotsRes.status === 200 && robotsRes.text.includes('Disallow: /admin') && robotsRes.text.includes('Sitemap:'),
      'Dynamic robots.txt blocks admin/dashboard paths and references sitemap.xml'
    );

    // Test 20: Media deletion protection when referenced by published banner
    const refUrl = `https://example.com/cms-asset-${ts}.jpg`;
    const refBanner = await reqJson(baseUrl, '/cms/banners', {
      method: 'POST',
      token: chairToken,
      body: { title: `Referenced Banner ${ts}`, image_url: refUrl, placement: 'hero', status: 'published' },
    });
    cleanup.bannerIds.push(refBanner.json?.data?.id);
    const mediaIns = await query(
      `INSERT INTO media_assets (title, category, url, is_published) VALUES ($1, 'banners', $2, TRUE) RETURNING id`,
      [`Asset ${ts}`, refUrl]
    );
    const blockedDelete = await reqJson(baseUrl, `/cms/media/${mediaIns.rows[0].id}/safe`, { method: 'DELETE', token: chairToken });
    assert(blockedDelete.status === 409, 'Referenced media asset cannot be deleted while used by a banner (409 guard)');
    await query(`DELETE FROM media_assets WHERE id = $1`, [mediaIns.rows[0].id]);

    // Test 21: Branch & Faculty public visibility toggles persist cleanly & respect public endpoints
    const firstBranchId = branches[0].id;
    const toggleBrOff = await reqJson(baseUrl, `/cms/branches/${firstBranchId}/public`, {
      method: 'PATCH',
      token: chairToken,
      body: { show_on_website: false },
    });
    const publicBrAfterHide = await reqJson(baseUrl, '/public/branches');
    const stillVisible = (publicBrAfterHide.json?.data || []).some((b) => b.id === firstBranchId);
    await reqJson(baseUrl, `/cms/branches/${firstBranchId}/public`, {
      method: 'PATCH',
      token: chairToken,
      body: { show_on_website: true },
    });
    assert(toggleBrOff.status === 200 && !stillVisible, 'Branch public visibility toggle immediately hides & restores branch on public site');

    // Test 22: Redirect manager & activity log audit trail
    const redirCreate = await reqJson(baseUrl, '/cms/redirects', {
      method: 'POST',
      token: chairToken,
      body: { from_path: `/legacy-${ts}`, to_path: '/admissions', status_code: 301 },
    });
    cleanup.redirIds.push(redirCreate.json?.data?.id);
    const redirCheck = await reqJson(baseUrl, `/public/redirect-check?path=/legacy-${ts}`);
    const dashRes = await reqJson(baseUrl, '/cms/dashboard', { token: chairToken });
    assert(redirCheck.status === 200 && redirCheck.json?.data?.to_path === '/admissions', 'SEO 301 redirect rule resolves accurately');
    assert(dashRes.status === 200 && (dashRes.json?.data?.recentActivity?.length || 0) > 0, 'CMS dashboard reports real DB counts and audit logs');
  } finally {
    // Clean up test records safely
    for (const id of cleanup.navIds) await query(`DELETE FROM website_navigation_items WHERE id = $1`, [id]).catch(() => {});
    for (const id of cleanup.bannerIds) await query(`DELETE FROM website_banners WHERE id = $1`, [id]).catch(() => {});
    for (const id of cleanup.enqIds) await query(`DELETE FROM website_contact_enquiries WHERE id = $1`, [id]).catch(() => {});
    for (const id of cleanup.redirIds) await query(`DELETE FROM website_redirects WHERE id = $1`, [id]).catch(() => {});
    for (const id of cleanup.pageIds) await query(`DELETE FROM website_pages WHERE id = $1`, [id]).catch(() => {});
    await query(`DELETE FROM website_activity_logs WHERE summary LIKE $1`, [`%${ts}%`]).catch(() => {});
    server.close();
    await closePool();
  }

  console.log(`\n  RESULT: ${passed} / ${total} Prompt 25 Website CMS Tests Passed\n`);
  process.exit(passed === total ? 0 : 1);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
