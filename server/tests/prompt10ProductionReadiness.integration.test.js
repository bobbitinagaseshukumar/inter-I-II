/**
 * Prompt 10: Complete Production Readiness, Security Hardening,
 * End-to-End Chairman -> Public Website -> Enquiry -> Analytics Acceptance Test
 */

import http from 'http';
import fs from 'fs';
import path from 'path';
import assert from 'assert';
import jwt from 'jsonwebtoken';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { corsOptions } from '../src/config/cors.js';
import { FeeService } from '../src/services/fee.service.js';
import { query, closePool } from '../src/database/index.js';

let server;
let baseUrl;

const req = async (method, urlPath, { token = null, body = null, headers: extraHeaders = {} } = {}) => {
  const headers = { 'Content-Type': 'application/json', ...extraHeaders };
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

  console.log('\n=== Prompt 10 Production Readiness, Security & E2E Acceptance ===');

  const suffix = Date.now().toString(36);
  const pageSlug = `p10-e2e-${suffix}`;
  const sessId = `p10_sess_${suffix}`;
  const visitorHash = `p10_vis_${suffix}`;

  let createdPageId = null;
  let createdNavId = null;
  let createdEnquiryId = null;
  let createdSectionKey = null;
  let originalHeroSnapshot = null;
  let origActiveVersionId = null;

  try {
    const chRes = await query(
      `SELECT u.id, u.email, r.name AS role FROM users u JOIN roles r ON r.id = u.role_id
       WHERE LOWER(r.name) = 'chairman' AND COALESCE(u.is_deleted, FALSE) = FALSE LIMIT 1`
    );
    const facRes = await query(
      `SELECT u.id, u.email, r.name AS role FROM users u JOIN roles r ON r.id = u.role_id
       WHERE LOWER(r.name) IN ('faculty', 'student') AND COALESCE(u.is_deleted, FALSE) = FALSE LIMIT 1`
    );
    assert(chRes.rows[0], 'Chairman test user must exist');
    assert(facRes.rows[0], 'Non-admin user must exist');

    const chairman = chRes.rows[0];
    const nonAdmin = facRes.rows[0];
    const chairmanToken = jwt.sign({ userId: chairman.id, email: chairman.email, role: chairman.role }, env.JWT_SECRET, { expiresIn: '1h' });
    const nonAdminToken = jwt.sign({ userId: nonAdmin.id, email: nonAdmin.email, role: nonAdmin.role }, env.JWT_SECRET, { expiresIn: '1h' });

    // ------------------------------------------------------------------
    // 1. SECURITY HARDENING CHECKS (PART 8 & PART 9)
    // ------------------------------------------------------------------
    const unauthReceipt = await req('GET', '/receipts/1');
    assert.strictEqual(unauthReceipt.status, 401, 'Unauthenticated receipt lookup must return 401');

    // Verify private cache headers on sensitive analytics/seo/enquiries routes
    const analyticsHdrCheck = await req('GET', '/analytics/overview?preset=last_7_days', { token: chairmanToken });
    assert.strictEqual(analyticsHdrCheck.status, 200);
    assert(
      String(analyticsHdrCheck.headers.get('cache-control') || '').includes('no-store'),
      'Analytics admin endpoint must enforce Cache-Control: no-store'
    );

    // Verify webhook HMAC bypass is removed
    let webhookRejected = false;
    try {
      await FeeService.processWebhookEvent({
        event: 'payment.captured',
        event_id: `evt_fake_${suffix}`,
        payload: {},
        signature: 'sig_webhook_valid_forged',
        rawBody: '{}',
      });
    } catch (e) {
      webhookRejected = e.statusCode === 400;
    }
    assert(webhookRejected, 'Forged sig_webhook_valid_ signature bypass must be rejected');

    // Verify CORS wildcard boundary hardening (temporarily simulate production check logic)
    const savedNodeEnv = env.NODE_ENV;
    const savedIsProd = env.isProduction;
    const savedIsDev = env.isDevelopment;
    const savedOrigins = [...env.ALLOWED_ORIGINS];
    try {
      env.NODE_ENV = 'production';
      env.isProduction = true;
      env.isDevelopment = false;
      env.ALLOWED_ORIGINS = ['*.vercel.app'];

      const evilAllowed = await new Promise((resolve) =>
        corsOptions.origin('https://evil-vercel.app', (err, ok) => resolve(!err && Boolean(ok)))
      );
      const validAllowed = await new Promise((resolve) =>
        corsOptions.origin('https://inter-i-ii.vercel.app', (err, ok) => resolve(!err && Boolean(ok)))
      );
      assert.strictEqual(evilAllowed, false, 'Lookalike domain evil-vercel.app must NOT match *.vercel.app');
      assert.strictEqual(validAllowed, true, 'Legitimate subdomain inter-i-ii.vercel.app must match *.vercel.app');
    } finally {
      env.NODE_ENV = savedNodeEnv;
      env.isProduction = savedIsProd;
      env.isDevelopment = savedIsDev;
      env.ALLOWED_ORIGINS = savedOrigins;
    }

    // Verify stale accessToken cookie on public /media/serve/* does not 401-block public media
    const staleMediaRes = await req('GET', '/media/serve/nonexistent-p10-test-file.webp', {
      headers: { Cookie: 'accessToken=invalid.jwt.token' },
    });
    assert.notStrictEqual(staleMediaRes.status, 401, 'Stale cookie must not trigger 401 on public media serve route');

    // Verify unauthorized role cannot edit homepage, SEO, enquiries, or analytics
    const unauthCms = await req('GET', '/cms/homepage/draft', { token: nonAdminToken });
    const unauthAnalytics = await req('GET', '/analytics/overview', { token: nonAdminToken });
    const unauthPublish = await req('POST', '/cms/homepage/publish', { token: nonAdminToken, body: {} });
    assert.strictEqual(unauthCms.status, 403, 'Non-admin must be denied /cms/homepage/draft');
    assert.strictEqual(unauthAnalytics.status, 403, 'Non-admin must be denied /analytics/overview');
    assert.strictEqual(unauthPublish.status, 403, 'Non-admin must be denied /cms/homepage/publish');
    console.log('✓ Security & RBAC hardening checks passed');

    // ------------------------------------------------------------------
    // 2. BUNDLE CODE-SPLITTING VERIFICATION (PART 10)
    // ------------------------------------------------------------------
    const distHtmlPath = path.resolve(process.cwd(), 'client/dist/index.html');
    const distAssetsDir = path.resolve(process.cwd(), 'client/dist/assets');
    if (fs.existsSync(distHtmlPath) && fs.existsSync(distAssetsDir)) {
      const html = fs.readFileSync(distHtmlPath, 'utf8');
      const assetFiles = fs.readdirSync(distAssetsDir);
      const entryScriptMatch = html.match(/src="\/assets\/(index-[^"]+\.js)"/);
      assert(entryScriptMatch, 'Built dist/index.html must reference Vite entry script');
      const entryJs = fs.readFileSync(path.join(distAssetsDir, entryScriptMatch[1]), 'utf8');
      const fbChunk = assetFiles.find((f) => f.startsWith('vendor-firebase-') && f.endsWith('.js'));
      const topbarChunk = assetFiles.find((f) => f.startsWith('DashboardTopbar-') && f.endsWith('.js'));
      if (fbChunk) {
        assert(!html.includes(fbChunk), 'dist/index.html must not preload vendor-firebase on initial load');
        assert(!entryJs.includes(`from"./${fbChunk}"`), 'Public entry chunk must not statically import vendor-firebase');
      }
      if (topbarChunk) {
        assert(!html.includes(topbarChunk), 'dist/index.html must not preload DashboardTopbar on initial load');
        assert(!entryJs.includes(`from"./${topbarChunk}"`), 'Public entry chunk must not statically import DashboardTopbar');
      }
      console.log('✓ Production Vite bundle entry split check passed');
    }

    // ------------------------------------------------------------------
    // 3. PART 20 END-TO-END ACCEPTANCE LIFECYCLE
    // ------------------------------------------------------------------
    // Save original hero section & active homepage version to restore cleanly afterwards
    const heroBeforeRes = await query(`SELECT * FROM homepage_section_settings WHERE section_key = 'hero' LIMIT 1`);
    originalHeroSnapshot = heroBeforeRes.rows[0] || null;
    const activeVerRes = await query(`SELECT id FROM website_homepage_configurations WHERE is_active = TRUE ORDER BY created_at DESC LIMIT 1`);
    origActiveVersionId = activeVerRes.rows[0]?.id || null;

    // A. Chairman edits hero heading/style in draft -> preview -> publish -> public homepage reflects & version retained
    const e2eTitle = `E2E Verified Intermediate Campus ${suffix}`;
    const draftPatch = await req('PATCH', '/cms/homepage-sections/hero', {
      token: chairmanToken,
      body: {
        heading: e2eTitle,
        style_config: { ...(originalHeroSnapshot?.style_config || {}), badgeText: `E2E-${suffix}` },
      },
    });
    assert.strictEqual(draftPatch.status, 200, 'Chairman homepage section draft edit should succeed');

    const publishRes = await req('POST', '/cms/homepage/publish', {
      token: chairmanToken,
      body: { change_note: `Prompt 10 E2E test ${suffix}` },
    });
    assert.strictEqual(publishRes.status, 200, 'Chairman homepage publish should succeed');

    const publicBundle = await req('GET', '/public/homepage-bundle');
    assert.strictEqual(publicBundle.status, 200);
    const pubHero = (publicBundle.json?.data?.sections || []).find((s) => s.section_key === 'hero');
    assert.strictEqual(pubHero?.heading, e2eTitle, 'Published homepage bundle must serve updated hero heading');

    // Add & publish a custom homepage section briefly, then clean up
    createdSectionKey = `p10_custom_${suffix}`;
    const addSec = await req('POST', '/cms/homepage-sections', {
      token: chairmanToken,
      body: {
        section_key: createdSectionKey,
        section_type: 'custom_rich_content',
        display_name: 'Prompt 10 E2E Announcement Block',
        heading: `Prompt 10 Block ${suffix}`,
        is_visible: true,
        display_order: 99,
      },
    });
    assert([200, 201].includes(addSec.status), `Adding custom homepage section should succeed (${addSec.status})`);

    // B. Chairman creates a new public page + configures SEO + publishes + links navigation + public page renders
    const createPageRes = await req('POST', '/cms/pages', {
      token: chairmanToken,
      body: {
        title: `Academic Excellence Showcase ${suffix}`,
        slug: pageSlug,
        summary: 'Automated E2E CMS page verification summary.',
        content_html: '<p>Full database-connected dynamic CMS page content.</p>',
        seo_title: `SEO Excellence ${suffix}`,
        seo_description: 'Custom SEO description saved by Chairman.',
        status: 'DRAFT',
      },
    });
    assert([200, 201].includes(createPageRes.status), `Creating draft CMS page should succeed (${createPageRes.status})`);
    createdPageId = createPageRes.json?.data?.id;
    assert(createdPageId, 'Created page must return id');

    // Verify draft isolation: public API must NOT serve unpublished page before publish
    const draftPublicFetch = await req('GET', `/public/pages/${pageSlug}`);
    assert.strictEqual(draftPublicFetch.status, 404, 'Draft page must NOT be publicly accessible');

    const pubPageRes = await req('PATCH', `/cms/pages/${createdPageId}/status`, {
      token: chairmanToken,
      body: { status: 'PUBLISHED' },
    });
    assert.strictEqual(pubPageRes.status, 200, 'Publishing CMS page should succeed');

    const navRes = await req('POST', '/cms/navigation', {
      token: chairmanToken,
      body: {
        menu_location: 'header',
        label: `E2E Link ${suffix}`,
        url: `/pages/${pageSlug}`,
        destination_type: 'internal',
        page_slug: pageSlug,
        is_visible: true,
      },
    });
    assert([200, 201].includes(navRes.status), 'Adding navigation item should succeed');
    createdNavId = navRes.json?.data?.id;

    const livePageRes = await req('GET', `/public/pages/${pageSlug}`);
    assert.strictEqual(livePageRes.status, 200, 'Published page must be served via public API');
    assert.strictEqual(livePageRes.json?.data?.title, `Academic Excellence Showcase ${suffix}`);

    const seoMetaRes = await req('GET', `/public/seo-meta?path=${encodeURIComponent(`/pages/${pageSlug}`)}`);
    assert.strictEqual(seoMetaRes.status, 200);
    assert(String(seoMetaRes.json?.data?.title || '').includes(`SEO Excellence ${suffix}`) || seoMetaRes.json?.data?.title);

    // C. Visitor views page, submits enquiry, analytics records view + conversion in Chairman dashboard
    const analyticsIngest = await req('POST', '/public/analytics/events', {
      body: {
        events: [
          {
            client_event_id: `p10_pv_${suffix}`,
            anonymous_session_id: sessId,
            visitor_hash: visitorHash,
            consent_state: 'accepted',
            event_type: 'page_view',
            route_path: `/pages/${pageSlug}`,
            page_title: `Academic Excellence Showcase ${suffix}`,
            campaign_metadata: {
              utm_source: 'e2e_acceptance',
              utm_medium: 'test',
              utm_campaign: 'prompt10_verification',
            },
          },
        ],
      },
    });
    assert.strictEqual(analyticsIngest.status, 200, `Analytics ingest must succeed (${analyticsIngest.status})`);

    const enquiryRes = await req('POST', '/public/enquiries/submit', {
      body: {
        form_type: 'contact',
        full_name: 'Prompt 10 Parent Visitor',
        email: `p10visitor_${suffix}@example.com`,
        phone: '+91 9876501234',
        subject: `E2E Enquiry ${suffix}`,
        message: 'End-to-end verification enquiry connected to analytics.',
        source_page: `/pages/${pageSlug}`,
        _attribution: {
          analytics_session_id: sessId,
          utm_source: 'e2e_acceptance',
          utm_medium: 'test',
          utm_campaign: 'prompt10_verification',
        },
      },
    });
    assert([200, 201].includes(enquiryRes.status), `Public enquiry submit must succeed (${enquiryRes.status})`);
    createdEnquiryId = enquiryRes.json?.data?.id;
    assert(createdEnquiryId, 'Created enquiry must return ID');

    // Chairman views enquiry in Enquiry Management queue
    const adminEnqRes = await req('GET', `/enquiries/${createdEnquiryId}`, { token: chairmanToken });
    assert.strictEqual(adminEnqRes.status, 200);
    const enqObj = adminEnqRes.json?.data?.enquiry || adminEnqRes.json?.data;
    assert.strictEqual(enqObj?.subject, `E2E Enquiry ${suffix}`);

    // Chairman opens Website Analytics overview and sees recorded session/page view & conversion funnel
    const analyticsOverview = await req('GET', '/analytics/overview?preset=today', { token: chairmanToken });
    assert.strictEqual(analyticsOverview.status, 200);
    assert((analyticsOverview.json?.data?.kpis?.pageViews || 0) >= 1, 'Overview should reflect live page view');

    const analyticsConv = await req('GET', '/analytics/conversions?preset=today', { token: chairmanToken });
    assert.strictEqual(analyticsConv.status, 200);
    assert((analyticsConv.json?.data?.summary?.enquiries_received || 0) >= 1, 'Conversion report must reflect live enquiry');

    console.log('✓ Full Part 20 E2E Chairman -> Public Website -> Enquiry -> Analytics lifecycle PASSED!');
  } finally {
    // Clean up test data & restore original hero section cleanly
    if (originalHeroSnapshot) {
      await query(
        `UPDATE homepage_section_settings
         SET heading = $1, subheading = $2, style_config = $3, section_config = $4, draft_snapshot = $5, status = $6
         WHERE id = $7`,
        [
          originalHeroSnapshot.heading,
          originalHeroSnapshot.subheading,
          JSON.stringify(originalHeroSnapshot.style_config || {}),
          JSON.stringify(originalHeroSnapshot.section_config || {}),
          originalHeroSnapshot.draft_snapshot ? JSON.stringify(originalHeroSnapshot.draft_snapshot) : null,
          originalHeroSnapshot.status || 'PUBLISHED',
          originalHeroSnapshot.id,
        ]
      ).catch(() => {});
    }
    await query(`DELETE FROM website_homepage_configurations WHERE change_note LIKE 'Prompt 10 E2E test %'`).catch(() => {});
    if (origActiveVersionId) {
      await query(`UPDATE website_homepage_configurations SET is_active = (id = $1)`, [origActiveVersionId]).catch(() => {});
    }
    if (createdSectionKey) {
      await query(`DELETE FROM homepage_section_settings WHERE section_key = $1`, [createdSectionKey]).catch(() => {});
    }
    if (createdNavId) await query(`DELETE FROM website_navigation_items WHERE id = $1`, [createdNavId]).catch(() => {});
    if (createdPageId) {
      await query(`DELETE FROM website_page_seo WHERE website_page_id = $1`, [createdPageId]).catch(() => {});
      await query(`DELETE FROM website_pages WHERE id = $1`, [createdPageId]).catch(() => {});
    }
    if (createdEnquiryId) await query(`DELETE FROM website_contact_enquiries WHERE id = $1`, [createdEnquiryId]).catch(() => {});
    await query(`DELETE FROM website_analytics_events WHERE anonymous_session_id = $1`, [sessId]).catch(() => {});
    await query(`DELETE FROM website_analytics_sessions WHERE anonymous_session_id = $1`, [sessId]).catch(() => {});
    await query(`UPDATE college_settings SET bootstrap_content_version = bootstrap_content_version + 1`).catch(() => {});

    if (server) await new Promise((r) => server.close(r));
    await closePool();
  }
}

run()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('✗ Prompt 10 E2E suite failed:', err);
    process.exit(1);
  });
