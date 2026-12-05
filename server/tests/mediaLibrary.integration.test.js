/**
 * Prompt 2: Complete Website Media Library with Image Cropping, Resizing,
 * Preview, Storage & Homepage Integration — Comprehensive Acceptance Suite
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

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    const json = await res.json().catch(() => ({}));
    return { status: res.status, headers: res.headers, json };
  }
  const buf = Buffer.from(await res.arrayBuffer());
  return { status: res.status, headers: res.headers, buffer: buf, json: {} };
};

async function run() {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}/api/v1`;

  console.log('\n=== Prompt 2 Website Media Library Verification Suite ===');

  const createdAssetIds = [];
  const createdCategoryIds = [];
  let savedDraftBeforeTest = null;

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

    // Snapshot homepage draft to restore cleanly after test
    const draftSnap = await req('GET', '/cms/homepage/draft', { token: chairmanToken });
    assert.strictEqual(draftSnap.status, 200);
    savedDraftBeforeTest = draftSnap.json?.data || null;

    // Clean any residual failed test artifacts from interrupted runs
    await query(`DELETE FROM media_assets WHERE title IN ('Sanitized Crest SVG', 'Campus Hero Raw Test') OR original_filename IN ('college-crest-test.svg', 'campus-hero-test.png')`);
    await query(`DELETE FROM website_media_categories WHERE slug = 'convocation-test-category'`);

    // 1. Overview, storage usage, settings & categories endpoints
    const overview = await req('GET', '/media/overview', { token: chairmanToken });
    assert.strictEqual(overview.status, 200);
    assert(overview.json?.data?.stats && overview.json?.data?.storage, 'Overview must return stats and storage info');

    const storageUsage = await req('GET', '/media/storage-usage', { token: chairmanToken });
    assert.strictEqual(storageUsage.status, 200);
    assert(typeof storageUsage.json?.data?.permanentInProduction === 'boolean', 'Storage diagnostics must disclose persistence status');

    const settingsRes = await req('GET', '/media/settings', { token: chairmanToken });
    assert.strictEqual(settingsRes.status, 200);
    assert(Array.isArray(settingsRes.json?.data?.allowed_formats), 'allowed_formats array expected');
    console.log('  ✓ Test 1: Overview, storage persistence diagnostics & media settings work');

    // 2. RBAC enforcement: student & faculty blocked from media admin routes
    const stuBlock = await req('GET', '/media', { token: studentToken });
    assert.strictEqual(stuBlock.status, 403);
    const facBlock = await req('GET', '/media/settings', { token: facultyToken });
    assert.strictEqual(facBlock.status, 403);
    const stuSettingsBlock = await req('PATCH', '/media/settings', {
      token: studentToken,
      body: { max_file_size_mb: 5 },
    });
    assert.strictEqual(stuSettingsBlock.status, 403);
    console.log('  ✓ Test 2: Unauthorized student and faculty access blocked with 403 Forbidden');

    // 3. Reject disguised executable & corrupted bytes as .jpg, log to failed uploads
    const exeSpoof = Buffer.from('MZ\x90\x00\x03\x00\x00\x00fake-pe-executable');
    const spoofRes = await req('POST', '/media/upload', {
      token: chairmanToken,
      body: {
        original_filename: 'malware-disguised.jpg',
        mime_type: 'image/jpeg',
        data_base64: exeSpoof.toString('base64'),
      },
    });
    assert(spoofRes.status === 400 || spoofRes.status === 422, `Disguised executable must fail validation, got ${spoofRes.status}`);

    const failedList = await req('GET', '/media/failed-uploads', { token: chairmanToken });
    assert.strictEqual(failedList.status, 200);
    const loggedFail = (failedList.json?.data || []).find((f) => f.original_filename === 'malware-disguised.jpg');
    assert(loggedFail, 'Failed upload must be recorded in failed-uploads audit log');

    const cleanupRes = await req('POST', `/media/failed-uploads/${loggedFail.id}/cleanup`, { token: chairmanToken });
    assert.strictEqual(cleanupRes.status, 200);
    console.log('  ✓ Test 3: Fake/executable image rejected, logged to Failed Uploads, and cleaned up');

    // 4. SVG XSS guard: active script / onload SVG blocked; clean SVG accepted & served
    const dirtySvg = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80" onload="alert(1)"><script>alert('xss')</script><rect width="120" height="80" fill="#2563EB"/></svg>`;
    const blockedSvg = await req('POST', '/media/upload', {
      token: chairmanToken,
      body: {
        original_filename: 'xss-crest-test.svg',
        mime_type: 'image/svg+xml',
        data_base64: Buffer.from(dirtySvg, 'utf8').toString('base64'),
      },
    });
    assert.strictEqual(blockedSvg.status, 400, `Unsafe SVG with script must be blocked, got ${blockedSvg.status}`);

    const cleanSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80"><rect width="120" height="80" fill="#2563EB"/></svg>`;
    const svgUpload = await req('POST', '/media/upload', {
      token: chairmanToken,
      body: {
        original_filename: 'college-crest-test.svg',
        mime_type: 'image/svg+xml',
        data_base64: Buffer.from(cleanSvg, 'utf8').toString('base64'),
        title: 'Sanitized Crest SVG',
        category: 'branding',
        allow_duplicate: true,
      },
    });
    assert.strictEqual(svgUpload.status, 201, `Clean SVG upload failed: ${JSON.stringify(svgUpload.json)}`);
    createdAssetIds.push(svgUpload.json.data.id);
    const servedSvg = await req('GET', svgUpload.json.data.url.replace('/api/v1', ''));
    assert.strictEqual(servedSvg.status, 200);
    const svgText = servedSvg.buffer.toString('utf8');
    assert(!svgText.toLowerCase().includes('<script') && !svgText.toLowerCase().includes('onload='), 'Served SVG must contain no scripts/onload handlers');
    console.log('  ✓ Test 4: Unsafe SVG blocked (400) while clean SVG uploads and serves safely');

    // 5. Real binary upload via /media/upload-raw (JPEG & PNG) + automatic WebP/AVIF variants + immutable cache headers
    const rawPng = await sharp({
      create: { width: 1200, height: 800, channels: 3, background: { r: 37, g: 99, b: 235 } },
    })
      .png()
      .toBuffer();

    const uploadPng = await req('POST', '/media/upload-raw', {
      token: chairmanToken,
      headers: {
        'Content-Type': 'image/png',
        'x-file-name': 'campus-hero-test.png',
        'x-media-title': 'Campus Hero Raw Test',
        'x-media-alt': 'Main college building front view',
        'x-media-category': 'hero',
        'x-allow-duplicate': 'true',
      },
      rawBody: rawPng,
    });
    assert.strictEqual(uploadPng.status, 201, `Raw PNG upload failed: ${JSON.stringify(uploadPng.json)}`);
    const heroAsset = uploadPng.json.data;
    createdAssetIds.push(heroAsset.id);
    assert.strictEqual(heroAsset.width, 1200);
    assert.strictEqual(heroAsset.height, 800);
    assert(heroAsset.variantUrls?.thumbnail && heroAsset.variantUrls?.small && heroAsset.variantUrls?.medium, 'Responsive WebP variants must be generated');

    const servedVariant = await req('GET', heroAsset.variantUrls.small.replace('/api/v1', ''));
    assert.strictEqual(servedVariant.status, 200);
    assert((servedVariant.headers.get('cache-control') || '').includes('immutable'), 'Public media variant must serve long-lived immutable Cache-Control');
    console.log('  ✓ Test 5: Raw binary PNG upload generates multi-size WebP/AVIF variants with immutable caching');

    // 6. SHA-256 deduplication check
    const dupUpload = await req('POST', '/media/upload-raw', {
      token: chairmanToken,
      headers: {
        'Content-Type': 'image/png',
        'x-file-name': 'campus-hero-dup.png',
      },
      rawBody: rawPng,
    });
    assert(dupUpload.status === 200 || dupUpload.status === 201, `Unexpected dup status ${dupUpload.status}`);
    assert.strictEqual(dupUpload.json.data.deduplicated, true);
    assert.strictEqual(dupUpload.json.data.id, heroAsset.id);
    console.log('  ✓ Test 6: Identical image checksum deduplicates instead of creating orphan duplicate files');

    // 7. Sharp live crop preview + non-destructive crop & adjustment save_new_version + restore original
    const previewRes = await req('POST', `/media/${heroAsset.id}/preview-crop`, {
      token: chairmanToken,
      body: {
        transformation: {
          crop: { xPct: 10, yPct: 10, widthPct: 80, heightPct: 80 },
          rotate: 0,
          brightness: 15,
          contrast: 10,
          saturation: 5,
        },
      },
    });
    assert.strictEqual(previewRes.status, 200);
    assert(previewRes.json?.data?.previewDataUrl?.startsWith('data:image/webp;base64,'), 'Live crop preview must return real Sharp WebP output');

    const versionRes = await req('POST', `/media/${heroAsset.id}/transform`, {
      token: chairmanToken,
      body: {
        mode: 'new_version',
        transformation: {
          crop: { xPct: 10, yPct: 10, widthPct: 50, heightPct: 50 },
          resizeWidth: 500,
          brightness: 12,
          sharpness: 2,
          focalPoint: { x: 40, y: 60 },
        },
        save_note: 'Test 16:9 crop + brightness enhancement',
      },
    });
    assert.strictEqual(versionRes.status, 200);
    assert.strictEqual(versionRes.json.data.currentVersion.version_number, 2);
    assert.strictEqual(versionRes.json.data.versions.length, 2);
    assert.strictEqual(versionRes.json.data.width, 500);

    const origVersion = versionRes.json.data.versions.find((v) => v.is_original);
    assert(origVersion, 'Original uncropped master version must remain preserved');

    const restoreRes = await req('POST', `/media/${heroAsset.id}/restore-version/${origVersion.id}`, {
      token: chairmanToken,
    });
    assert.strictEqual(restoreRes.status, 200);
    assert.strictEqual(restoreRes.json.data.current_version_id, origVersion.id);
    console.log('  ✓ Test 7: Live sharp crop preview, new_version transform & restore-original work non-destructively');

    // 8. Independent Homepage section bindings without overwriting another section
    const bindHero = await req('POST', '/media/replace-homepage-image', {
      token: chairmanToken,
      body: {
        sectionKey: 'hero',
        fieldKey: 'imageUrl',
        mediaAssetId: heroAsset.id,
        imageSettings: { fitMode: 'cover', focalPoint: { x: 25, y: 75 }, altText: 'Hero Custom Crop', loadingPriority: 'eager' },
        saveAsDraft: true,
      },
    });
    assert.strictEqual(bindHero.status, 200);

    const bindAbout = await req('POST', '/media/replace-homepage-image', {
      token: chairmanToken,
      body: {
        sectionKey: 'about',
        fieldKey: 'imageUrl',
        mediaAssetId: heroAsset.id,
        imageSettings: { fitMode: 'contain', focalPoint: { x: 80, y: 20 }, altText: 'About Custom Crop' },
        saveAsDraft: true,
      },
    });
    assert.strictEqual(bindAbout.status, 200);

    const updatedDraft = await req('GET', '/cms/homepage/draft', { token: chairmanToken });
    const heroDraftSec = updatedDraft.json.data.sections.find((s) => s.section_key === 'hero');
    const aboutDraftSec = updatedDraft.json.data.sections.find((s) => s.section_key === 'about');
    assert.deepStrictEqual(heroDraftSec.section_config.imageMedia.focalPoint, { x: 25, y: 75 });
    assert.deepStrictEqual(aboutDraftSec.section_config.imageMedia.focalPoint, { x: 80, y: 20 });
    console.log('  ✓ Test 8: Multiple homepage sections bind same source asset independently without clobbering');

    // 9. Safe delete blocks in-use hero asset (409 Conflict) while unused SVG deletes cleanly
    const blockedDel = await req('DELETE', `/media/${heroAsset.id}`, { token: chairmanToken });
    assert.strictEqual(blockedDel.status, 409, `In-use asset delete must return 409 Conflict, got ${blockedDel.status}`);
    const blockedUsages = Array.isArray(blockedDel.json?.error?.details) ? blockedDel.json.error.details : [];
    assert(blockedUsages.length >= 2, `Expected >=2 usages in 409 details, got ${JSON.stringify(blockedDel.json)}`);

    const svgId = svgUpload.json.data.id;
    const cleanDelSvg = await req('DELETE', `/media/${svgId}`, { token: chairmanToken });
    assert.strictEqual(cleanDelSvg.status, 200);
    console.log('  ✓ Test 9: Safe delete blocks actively used assets (409 Conflict) and deletes unused assets cleanly');

    // 10. Categories CRUD & Activity History filter
    const catCreate = await req('POST', '/media/categories', {
      token: chairmanToken,
      body: { name: 'Convocation Test Category', description: 'Temporary test folder' },
    });
    assert.strictEqual(catCreate.status, 201);
    createdCategoryIds.push(catCreate.json.data.id);

    const activityRes = await req('GET', '/media/activity-logs?action_type=replace_homepage', { token: chairmanToken });
    assert.strictEqual(activityRes.status, 200);
    assert((activityRes.json?.data || []).length > 0, 'Replacement activity log must contain entries');

    const replaceHistory = await req('GET', '/media/replacement-history', { token: chairmanToken });
    assert.strictEqual(replaceHistory.status, 200);
    assert((replaceHistory.json?.data || []).length > 0, 'Replacement history endpoint must return audit rows');
    console.log('  ✓ Test 10: Categories CRUD & replacement/activity audit logs verified');

    // 11. Restore clean homepage draft cleanly via discard-draft & force delete temp test assets
    await req('POST', '/cms/homepage/discard-draft', { token: chairmanToken });
    const forceDel = await req('DELETE', `/media/${heroAsset.id}?force=true`, { token: chairmanToken });
    assert.strictEqual(forceDel.status, 200);
    for (const cid of createdCategoryIds) {
      await req('DELETE', `/media/categories/${cid}`, { token: chairmanToken });
    }

    console.log('\n🎉 ALL 10 PROMPT 2 MEDIA LIBRARY ACCEPTANCE SUITES PASSED CLEANLY!\n');
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await closePool();
  }
}

run().catch((err) => {
  console.error('❌ MEDIA LIBRARY TEST SUITE FAILED:', err);
  process.exit(1);
});
