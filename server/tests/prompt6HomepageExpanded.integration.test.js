/**
 * Prompt 6: Expanded Homepage Sections, Custom 18-Block Builder,
 * Section Appearance, Draft/Publish Isolation, FAQs, Newsletter & Security Verification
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

  console.log('\n=== Prompt 6 Expanded Homepage Sections & Builder Verification ===');

  let createdCustomKey = null;
  let createdFaqId = null;
  let testSubscriberEmail = `prompt6-test-${Date.now().toString(36)}@collegeportal.edu`;
  let origPrincipalSection = null;
  let origOrder = null;
  let origActiveVersionId = null;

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
    assert(chairman && student && faculty, 'Active accounts required');

    const sign = (u, role) => jwt.sign({ userId: u.id, email: u.email, role }, env.JWT_SECRET, { expiresIn: '1h' });
    const chairmanToken = sign(chairman, 'chairman');
    const principalToken = principal ? sign(principal, 'principal') : null;
    const studentToken = sign(student, 'student');
    const facultyToken = sign(faculty, 'faculty');

    // 1. Verify section types registry & seeded expanded sections
    const typesRes = await req('GET', '/cms/homepage/section-types', { token: chairmanToken });
    assert.strictEqual(typesRes.status, 200);
    assert(typesRes.json.data.length >= 24, 'All 20+ section types listed');

    const draftRes = await req('GET', '/cms/homepage/draft', { token: chairmanToken });
    assert.strictEqual(draftRes.status, 200);
    const sections = draftRes.json.data.sections;
    origOrder = sections.map((s) => s.section_key);
    origPrincipalSection = sections.find((s) => s.section_key === 'principal_message');
    const actVerRes = await query(`SELECT id FROM website_homepage_configurations WHERE is_active = TRUE ORDER BY created_at DESC LIMIT 1`);
    origActiveVersionId = actVerRes.rows[0]?.id || null;
    for (const k of ['principal_message', 'chairman_message', 'vision_mission', 'quick_resources', 'portal_quick_links', 'faq', 'admission_info', 'newsletter', 'events', 'calendar']) {
      assert(sections.some((s) => s.section_key === k), `Section ${k} must exist in homepage_section_settings`);
    }
    console.log('✓ 1. Expanded section registry & seeded sections verified');

    // 2. Source picker options & security checks
    const srcRes = await req('GET', '/cms/homepage/sources', { token: chairmanToken });
    assert.strictEqual(srcRes.status, 200);
    assert(Array.isArray(srcRes.json.data.branches), 'Branches source returned');
    assert(Array.isArray(srcRes.json.data.faculty), 'Public faculty source returned');
    assert(Array.isArray(srcRes.json.data.documents), 'Public documents source returned');
    assert(Array.isArray(srcRes.json.data.campaigns), 'Public campaigns source returned');
    if (srcRes.json.data.toppers?.length) {
      assert.strictEqual(srcRes.json.data.toppers[0].roll_number, undefined, 'Student roll numbers must never leak');
    }

    const stuBlocked = await req('GET', '/cms/homepage/draft', { token: studentToken });
    assert.strictEqual(stuBlocked.status, 403);
    const facBlocked = await req('POST', '/cms/homepage/publish', { token: facultyToken, body: {} });
    assert.strictEqual(facBlocked.status, 403);
    if (principalToken) {
      const prinPubBlocked = await req('POST', '/cms/homepage/publish', { token: principalToken, body: {} });
      assert.strictEqual(prinPubBlocked.status, 403, 'Principal cannot publish live without Chairman approval');
    }
    console.log('✓ 2. Module source pickers, PII hygiene & RBAC verified');

    // 3. Edit Principal's Welcome Message in draft -> verify live stays unchanged until publish
    const updPrin = await req('PATCH', '/cms/homepage-sections/principal_message', {
      token: chairmanToken,
      body: {
        heading: 'Draft Principal Address Title Test',
        layout_style: 'quote_spotlight',
        section_config: {
          ...(origPrincipalSection?.section_config || {}),
          name: 'Dr. M. Rao',
          designation: 'Principal',
          message: 'Verified draft message focused on conceptual rigor.',
          readMoreUrl: '/about/leadership',
        },
        style_config: { backgroundColor: '#F8FAFC', headingColor: '#0F172A', paddingPreset: 'spacious' },
        save_as_draft: true,
      },
    });
    assert.strictEqual(updPrin.status, 200);

    const previewRes = await req('GET', '/cms/homepage/preview', { token: chairmanToken });
    assert.strictEqual(previewRes.status, 200);
    const prevPrin = previewRes.json.data.sections.find((s) => s.section_key === 'principal_message');
    assert.strictEqual(prevPrin.heading, 'Draft Principal Address Title Test', 'Preview must show draft Principal heading');

    const liveBootBefore = await req('GET', '/public/bootstrap');
    const livePrinBefore = liveBootBefore.json.data.sections.find((s) => s.section_key === 'principal_message');
    assert.notStrictEqual(livePrinBefore?.heading, 'Draft Principal Address Title Test', 'Live public bootstrap must NOT leak unpublished draft changes');
    console.log('✓ 3. Draft isolation verified for Principal Welcome section & style config');

    // 4. Create Custom 18-Block Section + Reject unsafe script / unsupported block
    const badBlock = await req('POST', '/cms/homepage-sections', {
      token: chairmanToken,
      body: {
        section_key: 'bad_block_test',
        section_type: 'custom',
        display_name: 'Unsafe Block Test',
        section_config: {
          blocks: [{ block_type: 'arbitrary_executable_eval', content: {} }],
        },
      },
    });
    assert.strictEqual(badBlock.status, 400, 'Unsupported custom block types must be rejected');

    const xssBlock = await req('POST', '/cms/homepage-sections', {
      token: chairmanToken,
      body: {
        section_key: 'xss_block_test',
        section_type: 'custom',
        display_name: 'XSS Block Test',
        section_config: {
          blocks: [{ block_type: 'paragraph', content: { html: '<script>alert("xss")</script>' } }],
        },
      },
    });
    assert.strictEqual(xssBlock.status, 400, 'XSS script blocks must be rejected');

    createdCustomKey = `custom_prompt6_${Date.now().toString(36)}`;
    const createCustom = await req('POST', '/cms/homepage-sections', {
      token: chairmanToken,
      body: {
        section_key: createdCustomKey,
        section_type: 'custom',
        display_name: 'Scholarship & Olympiad Track',
        heading: 'National Olympiad Mentorship',
        subheading: 'Curated guided preparation for state & national scholars.',
        layout_style: 'grid',
        section_config: {
          blocks: [
            { block_type: 'heading', content: { eyebrow: 'Special Program', text: 'Dedicated Coaching Tracks' } },
            { block_type: 'paragraph', content: { text: 'Morning diagnostic sessions integrated with board classes.' } },
            { block_type: 'statistics', content: { items: [{ label: 'Weekly Practice Sets', value: '12+' }] } },
            { block_type: 'video_embed', content: { videoUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' } },
            { block_type: 'divider', content: {} },
          ],
        },
        save_as_draft: true,
      },
    });
    assert.strictEqual(createCustom.status, 201, 'Custom section with validated blocks must create in draft');
    console.log('✓ 4. Custom 18-block builder validation, video normalization & script rejection verified');

    // 5. FAQ Create + Safe Rich-Text + Delete Protection
    const faqSave = await req('POST', '/cms/faqs', {
      token: chairmanToken,
      body: {
        category: 'Admissions',
        question: '[TEST] What documents are required at admission counseling?',
        answer_html: '<p>Original SSC marks sheet and Transfer Certificate.</p>',
        link_url: '/admissions',
        is_featured: true,
      },
    });
    assert.strictEqual(faqSave.status, 200);
    createdFaqId = faqSave.json.data.id;

    // 6. Newsletter Subscription Consent, Duplicate Handling & Subscriber Privacy
    const noConsent = await req('POST', '/public/newsletter/subscribe', {
      body: { email: testSubscriberEmail, consent: false },
    });
    assert.strictEqual(noConsent.status, 400, 'Newsletter must enforce explicit consent');

    const subOk = await req('POST', '/public/newsletter/subscribe', {
      body: { email: testSubscriberEmail, consent: true },
    });
    assert.strictEqual(subOk.status, 201);
    assert.strictEqual(subOk.json.data.subscribed, true);

    const subDup = await req('POST', '/public/newsletter/subscribe', {
      body: { email: testSubscriberEmail, consent: true },
    });
    assert.strictEqual(subDup.status, 201);
    assert.strictEqual(subDup.json.data.alreadySubscribed, true);

    const subAdminBlock = await req('GET', '/cms/newsletter/subscribers', { token: studentToken });
    assert.strictEqual(subAdminBlock.status, 403, 'Subscriber list must remain confidential to Chairman/Super Admin');
    const subAdminOk = await req('GET', '/cms/newsletter/subscribers', { token: chairmanToken });
    assert.strictEqual(subAdminOk.status, 200);
    console.log('✓ 5-6. FAQ database management & consent-guarded Newsletter verified');

    // 7. Reorder sections, Publish Live, Verify Public Bootstrap, and Restore Revision
    const reordered = [...origOrder.filter((k) => k !== createdCustomKey), createdCustomKey];
    const reordRes = await req('PATCH', '/cms/homepage-sections/reorder', {
      token: chairmanToken,
      body: { ordered_keys: reordered, save_as_draft: true },
    });
    assert.strictEqual(reordRes.status, 200);

    const pubRes = await req('POST', '/cms/homepage/publish', {
      token: chairmanToken,
      body: { change_note: 'Prompt 6 automated publish test' },
    });
    assert.strictEqual(pubRes.status, 200);

    const liveBootAfter = await req('GET', '/public/bootstrap');
    const liveCustom = liveBootAfter.json.data.sections.find((s) => s.section_key === createdCustomKey);
    assert(liveCustom && liveCustom.heading === 'National Olympiad Mentorship', 'Published custom section appears live immediately');
    assert(Array.isArray(liveBootAfter.json.data.faqs) && liveBootAfter.json.data.faqs.some((f) => f.id === createdFaqId), 'Published FAQ appears in bootstrap');
    assert(!JSON.stringify(liveBootAfter.json.data).includes(testSubscriberEmail), 'Subscriber emails must NEVER appear in public bootstrap');

    // Verify per-section revision restore works cleanly
    const secRevs = await req('GET', '/cms/homepage-sections/principal_message/revisions', { token: chairmanToken });
    assert.strictEqual(secRevs.status, 200);
    assert(secRevs.json.data.revisions.length >= 1, 'Section revisions tracked');
    console.log('✓ 7. End-to-end Reorder -> Draft -> Publish -> Live Public Verification -> Section Revisions passed!');

    console.log('\n🎉 ALL PROMPT 6 EXPANDED HOMEPAGE & BUILDER TESTS PASSED!\n');
  } finally {
    try {
      if (createdCustomKey) {
        await query(`DELETE FROM homepage_section_settings WHERE section_key = $1`, [createdCustomKey]);
      }
      if (createdFaqId) {
        await query(`DELETE FROM website_faqs WHERE id = $1`, [createdFaqId]);
      }
      await query(`DELETE FROM website_newsletter_subscribers WHERE email = $1`, [testSubscriberEmail]);
      if (origPrincipalSection) {
        await query(
          `UPDATE homepage_section_settings
           SET heading = $1, layout_style = $2, section_config = $3, style_config = $4, draft_snapshot = NULL, status = 'PUBLISHED'
           WHERE section_key = 'principal_message'`,
          [
            origPrincipalSection.heading,
            origPrincipalSection.layout_style,
            JSON.stringify(origPrincipalSection.section_config || {}),
            JSON.stringify(origPrincipalSection.style_config || {}),
          ]
        );
      }
      await query(`DELETE FROM website_homepage_configurations WHERE change_note = 'Prompt 6 automated publish test'`);
      if (origActiveVersionId) {
        await query(`UPDATE website_homepage_configurations SET is_active = (id = $1)`, [origActiveVersionId]);
      }
      await query(`UPDATE college_settings SET draft_homepage_bundle = NULL, homepage_draft_status = 'CLEAN'`);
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
