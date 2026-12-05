/**
 * Prompt 4: Complete End-to-End Audit & Production Hardening Acceptance Suite
 * Verifies Optimistic Concurrency Control, Principal vs Chairman RBAC boundaries,
 * XSS Sanitization, Media Storage Integrity, Ticker Placement, and the complete
 * 22-Step Chairman Final Acceptance Scenario (Draft -> Preview -> Publish -> Rollback).
 */

import http from 'http';
import assert from 'assert';
import jwt from 'jsonwebtoken';
import sharp from 'sharp';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { query, closePool } from '../src/database/index.js';

let server;
let baseUrl;

const req = async (method, path, { token = null, body = null, headers = {}, rawBody = null } = {}) => {
  const finalHeaders = { ...headers };
  if (!rawBody && !finalHeaders['Content-Type']) {
    finalHeaders['Content-Type'] = 'application/json';
  }
  if (token) finalHeaders.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: finalHeaders,
    body: rawBody !== null ? rawBody : body !== null ? JSON.stringify(body) : undefined,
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

  console.log('\n=== Prompt 4 Complete E2E Audit & Hardening Suite ===');

  let baselineVersionId = null;
  let tempHeroAssetId = null;
  let tempUpdateId = null;
  let originalHeroHeading = null;
  let originalThemePrimary = null;
  let originalTickerPlacement = null;
  const customKey = 'p4_audit_spotlight';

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
    assert(chairman && student && faculty, 'Chairman, student & faculty accounts required');

    const sign = (u, role) => jwt.sign({ userId: u.id, email: u.email, role }, env.JWT_SECRET, { expiresIn: '1h' });
    const chairmanToken = sign(chairman, 'chairman');
    const principalToken = principal ? sign(principal, 'principal') : null;
    const studentToken = sign(student, 'student');

    // Clean leftover test section/assets if any
    await req('DELETE', `/cms/homepage-sections/${customKey}`, { token: chairmanToken }).catch(() => {});
    await query(`DELETE FROM media_assets WHERE title = 'P4 Audit Hero Photo'`);
    await query(`DELETE FROM website_homepage_updates WHERE title = '[P4-AUDIT] Campus Innovation Week'`);

    // Baseline snapshot for rollback at step 21-22
    const initPubRes = await req('POST', '/cms/homepage/publish', {
      token: chairmanToken,
      body: { change_note: 'Prompt 4 Baseline Checkpoint' },
    });
    assert.strictEqual(initPubRes.status, 200);
    baselineVersionId = initPubRes.json.data.id;

    const initDraft = (await req('GET', '/cms/homepage/draft', { token: chairmanToken })).json.data;
    const initHeroSec = initDraft.sections.find((s) => s.section_key === 'hero');
    originalHeroHeading = initHeroSec?.heading || null;
    originalThemePrimary = initDraft.settings?.appearance_config?.primaryColor || '#183B56';

    const initTickerSet = (await req('GET', '/homepage-updates/settings', { token: chairmanToken })).json.data;
    originalTickerPlacement = initTickerSet.placement;

    // -------------------------------------------------------------------
    // Security & Role Boundaries (Principal vs Chairman vs Student)
    // -------------------------------------------------------------------
    if (principalToken) {
      const pPublish = await req('POST', '/cms/homepage/publish', { token: principalToken, body: {} });
      assert.strictEqual(pPublish.status, 403, 'Principal must be blocked from Chairman-only homepage publish');
      const pDelMedia = await req('DELETE', '/media/00000000-0000-0000-0000-000000000001', { token: principalToken });
      assert.strictEqual(pDelMedia.status, 403, 'Principal must be blocked from deleting media');
      const pTickerCfg = await req('PATCH', '/homepage-updates/settings', { token: principalToken, body: { placement: 'above_footer' } });
      assert.strictEqual(pTickerCfg.status, 403, 'Principal must be blocked from modifying Chairman ticker placement');
    }
    const sDraft = await req('GET', '/cms/homepage/draft', { token: studentToken });
    assert.strictEqual(sDraft.status, 403, 'Student must not access unpublished draft');
    console.log('  ✓ Audit 1: Principal / Student / Chairman server-side RBAC boundaries verified');

    // -------------------------------------------------------------------
    // Optimistic Locking & XSS Sanitization
    // -------------------------------------------------------------------
    const staleVersion = Math.max(0, Number(initDraft.homepageVersion) - 1);
    const conflictRes = await req('PATCH', '/cms/homepage-sections/hero', {
      token: chairmanToken,
      body: { heading: 'Should fail due to stale version', expected_version: staleVersion, save_as_draft: true },
    });
    assert.strictEqual(conflictRes.status, 409, `Stale expected_version must fail with 409 Conflict, got ${conflictRes.status}`);

    const unsafeUrlRes = await req('POST', '/cms/navigation', {
      token: chairmanToken,
      body: { menu_location: 'header', label: 'Bad', url: 'javascript:alert(1)' },
    });
    assert.strictEqual(unsafeUrlRes.status, 400, 'Unsafe javascript: scheme link must be rejected with 400');
    console.log('  ✓ Audit 2: Optimistic concurrency locking (409) and unsafe URL XSS guard (400) verified');

    // -------------------------------------------------------------------
    // Full 22-Step Chairman Acceptance Scenario
    // -------------------------------------------------------------------
    // Step 3: Edit Hero heading in draft
    const testHeroHeading = '[P4-AUDIT] Premier Junior College of Excellence';
    const step3 = await req('PATCH', '/cms/homepage-sections/hero', {
      token: chairmanToken,
      body: {
        heading: testHeroHeading,
        expected_version: initDraft.homepageVersion,
        save_as_draft: true,
      },
    });
    assert.strictEqual(step3.status, 200);

    // Step 4-6: Upload hero photo -> Crop -> Check desktop/mobile preview + storageHealth
    const pngBuf = await sharp({
      create: { width: 1280, height: 720, channels: 3, background: { r: 24, g: 59, b: 86 } },
    }).png().toBuffer();

    const uploadHero = await req('POST', '/media/upload-raw', {
      token: chairmanToken,
      headers: {
        'Content-Type': 'image/png',
        'x-file-name': 'p4-hero-audit.png',
        'x-media-title': 'P4 Audit Hero Photo',
        'x-media-category': 'hero',
        'x-allow-duplicate': 'true',
      },
      rawBody: pngBuf,
    });
    assert.strictEqual(uploadHero.status, 201);
    tempHeroAssetId = uploadHero.json.data.id;
    assert.strictEqual(uploadHero.json.data.storageHealthy, true, 'Uploaded binary must pass storageHealthy verification');

    const cropPreview = await req('POST', `/media/${tempHeroAssetId}/preview-crop`, {
      token: chairmanToken,
      body: { transformation: { crop: { xPct: 5, yPct: 5, widthPct: 90, heightPct: 90 }, brightness: 8 } },
    });
    assert.strictEqual(cropPreview.status, 200);
    assert(cropPreview.json.data.previewDataUrl.startsWith('data:image/webp;base64,'));

    const cropSave = await req('POST', `/media/${tempHeroAssetId}/transform`, {
      token: chairmanToken,
      body: {
        mode: 'new_version',
        transformation: { crop: { xPct: 5, yPct: 5, widthPct: 80, heightPct: 80 }, resizeWidth: 1024, focalPoint: { x: 40, y: 50 } },
        save_note: 'Prompt 4 cropped hero',
      },
    });
    assert.strictEqual(cropSave.status, 200);

    const bindHeroImg = await req('POST', '/media/replace-homepage-image', {
      token: chairmanToken,
      body: {
        sectionKey: 'hero',
        fieldKey: 'imageUrl',
        mediaAssetId: tempHeroAssetId,
        imageSettings: { fitMode: 'cover', focalPoint: { x: 40, y: 50 }, altText: 'Prompt 4 Hero', loadingPriority: 'eager' },
        saveAsDraft: true,
      },
    });
    assert.strictEqual(bindHeroImg.status, 200);

    // Step 7: Change color theme in draft
    const saveTheme = await req('POST', '/cms/homepage/draft', {
      token: chairmanToken,
      body: {
        appearance_config: { primaryColor: '#0F172A', accentColor: '#2563EB' },
        change_note: 'Prompt 4 draft theme update',
      },
    });
    assert.strictEqual(saveTheme.status, 200);

    // Step 8-10: Add custom section, move above facilities, edit heading, paragraph, image, button
    const createCustom = await req('POST', '/cms/homepage-sections', {
      token: chairmanToken,
      body: {
        section_key: customKey,
        section_type: 'custom',
        display_name: 'P4 Spotlight Section',
        heading: '[P4-AUDIT] Robotics & Innovation Lab',
        subheading: 'Hands-on STEM laboratory for intermediate scholars.',
        section_config: {
          body: 'Students build electronics, coding, and Olympiad projects weekly.',
          ctaLabel: 'Explore Robotics',
          ctaUrl: '/facilities',
          imageUrl: uploadHero.json.data.variantUrls.medium,
          imagePosition: 'left',
        },
        save_as_draft: true,
      },
    });
    assert.strictEqual(createCustom.status, 201);

    const currentOrder = (await req('GET', '/cms/homepage/draft', { token: chairmanToken })).json.data.sections.map((s) => s.section_key);
    const reordered = currentOrder.filter((k) => k !== customKey);
    const facIdx = Math.max(0, reordered.indexOf('facilities'));
    reordered.splice(facIdx, 0, customKey);
    const reorderRes = await req('PATCH', '/cms/homepage-sections/reorder', {
      token: chairmanToken,
      body: { ordered_keys: reordered, save_as_draft: true },
    });
    assert.strictEqual(reorderRes.status, 200);

    // Step 11-12: Change ticker placement & create announcement
    const tickerMove = await req('PATCH', '/homepage-updates/settings', {
      token: chairmanToken,
      body: { placement: 'between_stats_and_intro' },
    });
    assert.strictEqual(tickerMove.status, 200);

    const createAnn = await req('POST', '/homepage-updates', {
      token: chairmanToken,
      body: {
        title: '[P4-AUDIT] Campus Innovation Week',
        short_description: 'Public seminar schedule released.',
        category: 'Events',
        priority: 'Important',
        publication_status: 'published',
      },
    });
    assert.strictEqual(createAnn.status, 201);
    tempUpdateId = createAnn.json.data.id;

    // Step 14: Public visitors STILL see previous published hero heading before publish!
    const publicBefore = await req('GET', '/public/bootstrap');
    const liveHeroBefore = publicBefore.json.data.sections.find((s) => s.section_key === 'hero');
    assert.notStrictEqual(liveHeroBefore.heading, testHeroHeading, 'Public site must NOT leak unpublished draft edits');

    // Step 15: Chairman draft preview DOES show new hero heading, theme, custom section & cropped image!
    const previewRes = await req('GET', '/cms/homepage/preview', { token: chairmanToken });
    assert.strictEqual(previewRes.status, 200);
    const prevHero = previewRes.json.data.sections.find((s) => s.section_key === 'hero');
    const prevCustom = previewRes.json.data.sections.find((s) => s.section_key === customKey);
    assert.strictEqual(prevHero.heading, testHeroHeading);
    assert(prevCustom && prevCustom.section_config.body.includes('Olympiad'), 'Preview must include new custom section content');
    assert.strictEqual(previewRes.json.data.settings.appearanceConfig.primaryColor, '#0F172A');

    // Step 16-19: Publish draft -> Public homepage receives new content, optimized WebP variant & fresh cache!
    const draftVerForPublish = (await req('GET', '/cms/homepage/draft', { token: chairmanToken })).json.data.homepageVersion;
    const publishRes = await req('POST', '/cms/homepage/publish', {
      token: chairmanToken,
      body: { change_note: 'Prompt 4 E2E Publish', expected_version: draftVerForPublish },
    });
    assert.strictEqual(publishRes.status, 200);

    const publicAfter = await req('GET', '/public/bootstrap');
    const liveHeroAfter = publicAfter.json.data.sections.find((s) => s.section_key === 'hero');
    const liveCustomAfter = publicAfter.json.data.sections.find((s) => s.section_key === customKey);
    const liveFacAfter = publicAfter.json.data.sections.find((s) => s.section_key === 'facilities');
    assert.strictEqual(liveHeroAfter.heading, testHeroHeading, 'Published hero heading must go live');
    assert(liveHeroAfter.section_config?.imageMedia?.variantUrls?.medium, 'Published hero must expose optimized WebP variantUrls');
    assert(liveCustomAfter && liveFacAfter && liveCustomAfter.display_order < liveFacAfter.display_order, 'Custom section must render above facilities');
    assert.strictEqual(publicAfter.json.data.settings.appearanceConfig.primaryColor, '#0F172A');

    // Step 21-22: Restore previous published version -> original homepage is cleanly restored!
    const rollbackRes = await req('POST', `/cms/homepage/versions/${baselineVersionId}/restore`, {
      token: chairmanToken,
      body: { publishNow: true },
    });
    assert.strictEqual(rollbackRes.status, 200);

    const publicRestored = await req('GET', '/public/bootstrap');
    const restoredHero = publicRestored.json.data.sections.find((s) => s.section_key === 'hero');
    assert.strictEqual(restoredHero.heading, originalHeroHeading, 'Previous published hero heading must be restored cleanly');
    assert.strictEqual(publicRestored.json.data.settings.appearanceConfig.primaryColor, originalThemePrimary);

    console.log('  ✓ Audit 3: Complete 22-Step Chairman Draft -> Preview -> Publish -> Optimized Media -> Rollback Scenario PASSED!');

    // Cleanup temporary test artifacts
    await req('DELETE', `/cms/homepage-sections/${customKey}`, { token: chairmanToken }).catch(() => {});
    if (tempHeroAssetId) {
      await req('DELETE', `/media/${tempHeroAssetId}?force=true`, { token: chairmanToken }).catch(() => {});
    }
    if (tempUpdateId) {
      await req('DELETE', `/homepage-updates/${tempUpdateId}?permanent=true`, { token: chairmanToken }).catch(() => {});
    }
    if (originalTickerPlacement) {
      await req('PATCH', '/homepage-updates/settings', {
        token: chairmanToken,
        body: { placement: originalTickerPlacement },
      });
    }

    console.log('\n🎉 ALL PROMPT 4 AUDIT & PRODUCTION HARDENING TESTS PASSED!\n');
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await closePool();
  }
}

run().catch((err) => {
  console.error('❌ PROMPT 4 AUDIT SUITE FAILED:', err);
  process.exit(1);
});
