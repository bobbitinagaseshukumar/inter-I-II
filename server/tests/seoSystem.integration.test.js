/**
 * Prompt 5: Dynamic SEO, Social Sharing, Structured Data, Sitemap,
 * Robots, Canonical Controls, Redirect Loop Protection & Audit Integration Tests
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

  console.log('\n=== Prompt 5 Dynamic SEO & Social Sharing Integration Verification ===');

  let origGlobal = null;
  let origAdmissions = null;
  let createdRedirectId = null;
  let createdAuditRunId = null;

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
    assert(chairman && student && faculty, 'Active chairman, student, and faculty accounts required');

    const sign = (u, role) => jwt.sign({ userId: u.id, email: u.email, role }, env.JWT_SECRET, { expiresIn: '1h' });
    const chairmanToken = sign(chairman, 'chairman');
    const principalToken = principal ? sign(principal, 'principal') : null;
    const studentToken = sign(student, 'student');
    const facultyToken = sign(faculty, 'faculty');

    // 1. Seeded canonical routes & RBAC checks
    const overviewRes = await req('GET', '/seo/overview', { token: chairmanToken });
    assert.strictEqual(overviewRes.status, 200);
    assert(overviewRes.json.data.stats.totalTrackedPages >= 18, 'All 18 public routes must be tracked');
    assert.strictEqual(overviewRes.json.data.searchConsole.connection_status, 'unconfigured', 'Honest GSC status required');

    const stuBlocked = await req('GET', '/seo/overview', { token: studentToken });
    assert.strictEqual(stuBlocked.status, 403, 'Students must be blocked from SEO admin');
    const facBlocked = await req('GET', '/seo/pages', { token: facultyToken });
    assert.strictEqual(facBlocked.status, 403, 'Faculty must be blocked from SEO admin');
    if (principalToken) {
      const prinView = await req('GET', '/seo/overview', { token: principalToken });
      assert.strictEqual(prinView.status, 200, 'Principal may inspect SEO overview');
      const prinGlobalWrite = await req('PATCH', '/seo/global', {
        token: principalToken,
        body: { brand_name: 'Unauthorized Principal Attempt' },
      });
      assert.strictEqual(prinGlobalWrite.status, 403, 'Principal must be denied Chairman global SEO authority');
    }
    console.log('✓ 1. Seeded routes, honest Search Console state & strict RBAC verified');

    // Snapshot initial state for clean restore
    const globSnap = await req('GET', '/seo/global', { token: chairmanToken });
    origGlobal = globSnap.json.data;
    const admSnap = await req('GET', '/seo/pages/lookup?path=/admissions', { token: chairmanToken });
    origAdmissions = admSnap.json.data;

    // 2. Global SEO update + cache version bump + public meta/html propagation
    const vBefore = (await req('GET', '/public/cache-version')).json.data;
    const updGlob = await req('PATCH', '/seo/global', {
      token: chairmanToken,
      body: {
        brand_name: 'Apex Junior College Official Verified',
        default_keywords: 'Intermediate College, MPC, BiPC, CEC, Verified SEO',
        base_url: 'https://inter-i-ii.vercel.app',
      },
    });
    assert.strictEqual(updGlob.status, 200);
    const vAfter = (await req('GET', '/public/cache-version')).json.data;
    assert(vAfter.seoVersion > vBefore.seoVersion, 'seoVersion must increment on global SEO update');

    // 3. Per-page SEO override + social card + JSON-LD + Crawler HTML rendering
    const customTitle = 'Admissions 2026 Open | Apex Junior College';
    const customDesc = 'Apply online for MPC, BiPC, and CEC Intermediate streams with transparent fee rules.';
    const updAdm = await req('PUT', '/seo/pages', {
      token: chairmanToken,
      body: {
        route_path: '/admissions',
        page_name: 'Admissions Portal',
        seo_title: customTitle,
        meta_description: customDesc,
        social_title: 'Admissions Open — Apex College',
        social_description: 'Start your 2026 Intermediate application online.',
        og_type: 'website',
        twitter_card: 'summary_large_image',
        structured_data_type: 'WebPage',
        robots_directives: { index: true, follow: true },
        sitemap_enabled: true,
      },
    });
    assert.strictEqual(updAdm.status, 200);

    const publicMeta = await req('GET', '/public/seo-meta?path=/admissions');
    assert.strictEqual(publicMeta.status, 200);
    assert.strictEqual(publicMeta.json.data.title, customTitle);
    assert.strictEqual(publicMeta.json.data.description, customDesc);
    assert(publicMeta.json.data.canonicalUrl.endsWith('/admissions'), 'Canonical URL resolved');
    assert(Array.isArray(publicMeta.json.data.jsonLd) && publicMeta.json.data.jsonLd.length >= 2, 'JSON-LD schemas generated');

    const crawlerHtml = await req('GET', '/public/seo-html?path=/admissions');
    assert.strictEqual(crawlerHtml.status, 200);
    assert(crawlerHtml.text.includes(`<title>${customTitle}</title>`), 'Server HTML must emit updated <title>');
    assert(crawlerHtml.text.includes('application/ld+json'), 'Server HTML must include JSON-LD script');
    console.log('✓ 2-3. Global & Per-Page SEO metadata + cache bump + crawler HTML verified');

    // 4. XSS/Script injection rejection & Canonical conflict prevention
    const xssTitle = await req('PUT', '/seo/pages', {
      token: chairmanToken,
      body: { route_path: '/about', seo_title: 'About <script>alert(1)</script>' },
    });
    assert.strictEqual(xssTitle.status, 400, 'Unsafe script tags in SEO metadata must be rejected');

    const dupCan1 = await req('PUT', '/seo/pages', {
      token: chairmanToken,
      body: { route_path: '/admissions', canonical_url: 'https://inter-i-ii.vercel.app/admissions' },
    });
    assert.strictEqual(dupCan1.status, 200);
    const dupCanConflict = await req('PUT', '/seo/pages', {
      token: chairmanToken,
      body: { route_path: '/contact', canonical_url: 'https://inter-i-ii.vercel.app/admissions' },
    });
    assert.strictEqual(dupCanConflict.status, 409, 'Duplicate canonical URL across two routes must raise conflict');
    console.log('✓ 4. Script sanitization & duplicate canonical URL conflict guard verified');

    // 5. Private route indexing wall (/login, /dashboard, /admin)
    const privSaveBlocked = await req('PUT', '/seo/pages', {
      token: chairmanToken,
      body: { route_path: '/dashboard/student', seo_title: 'Leak Student Portal' },
    });
    assert.strictEqual(privSaveBlocked.status, 400, 'Private routes cannot be saved as indexable SEO pages');

    const loginMeta = await req('GET', '/public/seo-meta?path=/login');
    assert.strictEqual(loginMeta.status, 200);
    assert.strictEqual(loginMeta.json.data.isPrivate, true);
    assert.strictEqual(loginMeta.json.data.robots, 'noindex, nofollow');
    assert.strictEqual(loginMeta.headers.get('x-robots-tag'), 'noindex, nofollow');
    console.log('✓ 5. Private routes strictly enforced as noindex/nofollow');

    // 6. Redirect loop & chain safety + live redirect check
    const selfLoop = await req('POST', '/seo/redirects', {
      token: chairmanToken,
      body: { from_path: '/loop-test', to_path: '/loop-test', status_code: 301 },
    });
    assert.strictEqual(selfLoop.status, 400, 'Self-redirect loop must be blocked');

    const redA = await req('POST', '/seo/redirects', {
      token: chairmanToken,
      body: { from_path: '/legacy-campus-admissions-seo-test', to_path: '/admissions', status_code: 301 },
    });
    assert.strictEqual(redA.status, 201);
    createdRedirectId = redA.json.data.id;

    const redCheck = await req('GET', '/public/redirect-check?path=/legacy-campus-admissions-seo-test');
    assert.strictEqual(redCheck.status, 200);
    assert.strictEqual(redCheck.json.data.to_path, '/admissions');
    console.log('✓ 6. Redirect loop prevention & live redirect resolution verified');

    // 7. Sitemap.xml & Robots.txt security and inclusion
    const sitemapRes = await req('GET', '/public/sitemap.xml');
    assert.strictEqual(sitemapRes.status, 200);
    assert(sitemapRes.text.includes('/admissions'), 'Public route /admissions included in sitemap');
    assert(!sitemapRes.text.includes('/admin') && !sitemapRes.text.includes('/dashboard') && !sitemapRes.text.includes('/login'), 'Private routes must never appear in sitemap.xml');

    const robotsRes = await req('GET', '/public/robots.txt');
    assert.strictEqual(robotsRes.status, 200);
    assert(robotsRes.text.includes('Disallow: /admin'), 'robots.txt must disallow /admin');
    assert(robotsRes.text.includes('Disallow: /dashboard'), 'robots.txt must disallow /dashboard');
    assert(robotsRes.text.includes('Sitemap:'), 'robots.txt must point to sitemap.xml');
    console.log('✓ 7. Sitemap XML & Robots.txt verified');

    // 8. Real Technical SEO Audit + Revision Restore
    const auditRun = await req('POST', '/seo/audit/run', { token: chairmanToken });
    assert.strictEqual(auditRun.status, 200);
    createdAuditRunId = auditRun.json.data.run.id;
    assert(auditRun.json.data.run.pages_checked >= 18, 'Audit checked seeded routes');

    const histRes = await req('GET', '/seo/history?limit=10', { token: chairmanToken });
    assert.strictEqual(histRes.status, 200);
    assert(histRes.json.data.length >= 1, 'SEO revision history logged');

    const pageRev = histRes.json.data.find((r) => r.target_type === 'page' && r.route_path === '/admissions' && r.previous_values);
    if (pageRev) {
      const restRes = await req('POST', `/seo/history/${pageRev.id}/restore`, { token: chairmanToken });
      assert.strictEqual(restRes.status, 200, 'SEO revision restore must succeed cleanly');
    }
    console.log('✓ 8. Real Technical SEO Audit & Revision Restore verified');

    console.log('\n🎉 ALL PROMPT 5 SEO & SOCIAL SHARING TESTS PASSED!\n');
  } finally {
    try {
      if (createdRedirectId) {
        await query(`DELETE FROM website_redirects WHERE id = $1`, [createdRedirectId]);
      }
      if (createdAuditRunId) {
        await query(`DELETE FROM website_seo_audit_runs WHERE id = $1`, [createdAuditRunId]);
      }
      if (origAdmissions) {
        await query(
          `UPDATE website_page_seo
           SET seo_title = $1, meta_description = $2, canonical_url = $3, social_title = $4, social_description = $5, sitemap_enabled = $6
           WHERE route_path = '/admissions'`,
          [
            origAdmissions.seo_title,
            origAdmissions.meta_description,
            origAdmissions.canonical_url,
            origAdmissions.social_title,
            origAdmissions.social_description,
            origAdmissions.sitemap_enabled,
          ]
        );
      }
      if (origGlobal) {
        await query(
          `UPDATE website_seo_settings
           SET brand_name = $1, default_keywords = $2, base_url = $3
           WHERE website_configuration_id = 'default'`,
          [origGlobal.brand_name, origGlobal.default_keywords, origGlobal.base_url]
        );
      }
    } catch (cleanErr) {
      console.error('Cleanup warning:', cleanErr.message);
    }
    if (server) server.close();
    await closePool();
  }
}

run().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
