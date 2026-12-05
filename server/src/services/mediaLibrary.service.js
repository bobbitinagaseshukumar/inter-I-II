import crypto from 'crypto';
import path from 'path';
import sharp from 'sharp';
import { db, withTransaction } from '../database/index.js';
import { ApiError } from '../utils/apiError.js';
import { cache } from '../utils/cache.js';
import { sanitizePlainText } from '../utils/htmlSanitizer.js';
import { StorageService } from './storage.service.js';
import { env } from '../config/env.js';

const SUPPORTED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/svg+xml',
]);

const MIME_EXT = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/svg+xml': 'svg',
};

function buildServeUrl(storageKey, accessScope = 'public') {
  if (accessScope === 'private') {
    return StorageService.signPrivateMediaUrl(storageKey, 600);
  }
  return `/api/v1/media/serve/${encodeURIComponent(storageKey)}`;
}

async function logMediaActivity(clientOrDb, { mediaAssetId = null, actor = null, action, metadata = {} }) {
  await clientOrDb
    .query(
      `INSERT INTO website_media_activity_logs (media_asset_id, actor_id, actor_name, action, metadata)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        mediaAssetId || null,
        actor?.userId || actor?.id || null,
        actor?.name || actor?.email || 'Chairman CMS',
        action,
        JSON.stringify(metadata || {}),
      ]
    )
    .catch(() => {});
}

export class MediaLibraryService {
  static async getSettings() {
    const res = await db.query(`SELECT * FROM website_media_settings ORDER BY id ASC LIMIT 1`);
    return (
      res.rows[0] || {
        max_file_size_mb: 15,
        allowed_formats: ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/svg+xml'],
        default_webp_quality: 82,
        default_avif_quality: 68,
        enable_avif: true,
        enable_svg: true,
        variant_widths: { thumbnail: 320, small: 640, medium: 1024, large: 1600 },
        immutable_cache_seconds: 31536000,
      }
    );
  }

  static async updateSettings(payload, actor) {
    const cur = await this.getSettings();
    const res = await db.query(
      `UPDATE website_media_settings
       SET max_file_size_mb = COALESCE($1, max_file_size_mb),
           default_webp_quality = COALESCE($2, default_webp_quality),
           default_avif_quality = COALESCE($3, default_avif_quality),
           enable_avif = COALESCE($4, enable_avif),
           enable_svg = COALESCE($5, enable_svg),
           immutable_cache_seconds = COALESCE($6, immutable_cache_seconds),
           updated_by = $7,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $8
       RETURNING *`,
      [
        payload.max_file_size_mb !== undefined ? Number(payload.max_file_size_mb) : null,
        payload.default_webp_quality !== undefined ? Number(payload.default_webp_quality) : null,
        payload.default_avif_quality !== undefined ? Number(payload.default_avif_quality) : null,
        payload.enable_avif !== undefined ? Boolean(payload.enable_avif) : null,
        payload.enable_svg !== undefined ? Boolean(payload.enable_svg) : null,
        payload.immutable_cache_seconds !== undefined ? Number(payload.immutable_cache_seconds) : null,
        actor?.userId || actor?.id || null,
        cur.id || 1,
      ]
    );
    await logMediaActivity(db, { actor, action: 'UPDATE_MEDIA_SETTINGS', metadata: payload });
    return res.rows[0];
  }

  static async getOverview() {
    const [assetsRes, variantsRes, usageRes, jobsRes, logsRes] = await Promise.all([
      db.query(`
        SELECT COUNT(*)::int AS total_assets,
               COUNT(*) FILTER (WHERE upload_status = 'ready')::int AS ready_assets,
               COUNT(*) FILTER (WHERE access_scope = 'public')::int AS public_assets,
               COALESCE(SUM(file_size_bytes), 0)::bigint AS original_bytes
        FROM media_assets WHERE COALESCE(is_deleted, FALSE) = FALSE
      `),
      db.query(`SELECT COUNT(*)::int AS total_variants, COALESCE(SUM(file_size_bytes), 0)::bigint AS variant_bytes FROM website_media_variants`),
      db.query(`SELECT COUNT(DISTINCT media_asset_id)::int AS used_assets, COUNT(*)::int AS total_bindings FROM website_media_usage`),
      db.query(`SELECT COUNT(*) FILTER (WHERE job_status = 'failed')::int AS failed_jobs, COUNT(*) FILTER (WHERE job_status = 'completed')::int AS completed_jobs FROM website_media_processing_jobs`),
      db.query(`SELECT * FROM website_media_activity_logs ORDER BY created_at DESC LIMIT 12`),
    ]);

    const a = assetsRes.rows[0] || {};
    const v = variantsRes.rows[0] || {};
    const u = usageRes.rows[0] || {};
    const j = jobsRes.rows[0] || {};

    return {
      stats: {
        totalAssets: a.total_assets || 0,
        readyAssets: a.ready_assets || 0,
        publicAssets: a.public_assets || 0,
        usedAssets: u.used_assets || 0,
        unusedAssets: Math.max(0, (a.total_assets || 0) - (u.used_assets || 0)),
        totalBindings: u.total_bindings || 0,
        totalVariants: v.total_variants || 0,
        totalBytes: Number(a.original_bytes || 0) + Number(v.variant_bytes || 0),
        failedJobs: j.failed_jobs || 0,
        completedJobs: j.completed_jobs || 0,
      },
      storage: StorageService.getStorageEnvironmentInfo(),
      recentActivity: logsRes.rows || [],
    };
  }

  static async getStorageUsage() {
    const [byType, byCat, versionTotals] = await Promise.all([
      db.query(`
        SELECT mime_type, COUNT(*)::int AS count, COALESCE(SUM(file_size_bytes), 0)::bigint AS bytes
        FROM media_assets WHERE COALESCE(is_deleted, FALSE) = FALSE
        GROUP BY mime_type ORDER BY bytes DESC
      `),
      db.query(`
        SELECT category, COUNT(*)::int AS count, COALESCE(SUM(file_size_bytes), 0)::bigint AS bytes
        FROM media_assets WHERE COALESCE(is_deleted, FALSE) = FALSE
        GROUP BY category ORDER BY bytes DESC
      `),
      db.query(`
        SELECT COUNT(*)::int AS version_count, COALESCE(SUM(file_size_bytes), 0)::bigint AS version_bytes
        FROM website_media_versions
      `),
    ]);

    const overview = await this.getOverview();
    return {
      ...overview.storage,
      summary: overview.stats,
      versions: versionTotals.rows[0] || { version_count: 0, version_bytes: 0 },
      byMimeType: byType.rows,
      byCategory: byCat.rows,
    };
  }

  static async listCategories() {
    const res = await db.query(`
      SELECT c.*, COUNT(a.media_asset_id)::int AS asset_count
      FROM website_media_categories c
      LEFT JOIN website_media_category_assignments a ON a.category_id = c.id
      GROUP BY c.id
      ORDER BY c.name ASC
    `);
    return res.rows;
  }

  static async createCategory(payload, actor) {
    const name = sanitizePlainText(payload.name);
    const slug = String(payload.slug || name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    if (!name || !slug) throw ApiError.badRequest('Category name is required');
    const res = await db.query(
      `INSERT INTO website_media_categories (name, slug, description, created_by)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [name, slug, sanitizePlainText(payload.description || ''), actor?.userId || actor?.id || null]
    );
    await logMediaActivity(db, { actor, action: 'CREATE_CATEGORY', metadata: { name, slug } });
    return res.rows[0];
  }

  static async deleteCategory(id, actor) {
    const res = await db.query(`DELETE FROM website_media_categories WHERE id = $1 RETURNING name`, [id]);
    if (res.rows.length === 0) throw ApiError.notFound('Category not found');
    await logMediaActivity(db, { actor, action: 'DELETE_CATEGORY', metadata: { id, name: res.rows[0].name } });
    return { deleted: true };
  }

  static async createUploadRequest({ original_filename, mime_type, file_size_bytes, checksum }, actor) {
    const settings = await this.getSettings();
    if (!SUPPORTED_IMAGE_MIMES.has(mime_type)) {
      throw ApiError.badRequest(`Unsupported image MIME type "${mime_type}".`, 'INVALID_IMAGE_TYPE');
    }
    if (mime_type === 'image/svg+xml' && settings.enable_svg === false) {
      throw ApiError.badRequest('SVG uploads are disabled in Media Settings.', 'SVG_DISABLED');
    }
    const maxBytes = (settings.max_file_size_mb || 15) * 1024 * 1024;
    if (Number(file_size_bytes) > maxBytes) {
      throw ApiError.badRequest(`Image exceeds maximum limit of ${settings.max_file_size_mb} MB.`, 'FILE_TOO_LARGE');
    }

    let duplicateAsset = null;
    if (checksum) {
      const dupRes = await db.query(
        `SELECT id, title, url, width, height FROM media_assets WHERE checksum = $1 AND COALESCE(is_deleted, FALSE) = FALSE LIMIT 1`,
        [checksum]
      );
      duplicateAsset = dupRes.rows[0] || null;
    }

    const ticketId = crypto.randomUUID();
    const safeName = String(original_filename || 'image').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 100);
    return {
      ticketId,
      duplicateAsset,
      suggestedKey: `website-media/${new Date().getFullYear()}/${crypto.randomBytes(6).toString('hex')}-${safeName}`,
      uploadEndpoint: '/api/v1/media/upload',
      maxBytes,
    };
  }

  static async generateVariantsForBuffer({ buffer, mimeType, assetId, versionId, versionNumber, accessScope, settings }) {
    const widths = settings.variant_widths || { thumbnail: 320, small: 640, medium: 1024, large: 1600 };
    const webpQuality = Number(settings.default_webp_quality) || 82;
    const avifQuality = Number(settings.default_avif_quality) || 68;
    const enableAvif = settings.enable_avif !== false;
    const generated = [];

    if (mimeType === 'image/svg+xml') {
      const ext = 'svg';
      const svgKey = `website-media/${assetId}/v${versionNumber}/original.${ext}`;
      await StorageService.writeMediaObject(svgKey, buffer);
      const url = buildServeUrl(svgKey, accessScope);
      generated.push({ variant_name: 'original', format: 'svg', storage_key: svgKey, url, width: null, height: null, file_size_bytes: buffer.length });
      return generated;
    }

    const meta = await sharp(buffer).metadata();
    const origW = meta.width || null;
    const origH = meta.height || null;
    const origExt = MIME_EXT[mimeType] || 'png';
    const origKey = `website-media/${assetId}/v${versionNumber}/original.${origExt}`;
    await StorageService.writeMediaObject(origKey, buffer);
    generated.push({
      variant_name: 'original',
      format: origExt,
      storage_key: origKey,
      url: buildServeUrl(origKey, accessScope),
      width: origW,
      height: origH,
      file_size_bytes: buffer.length,
    });

    for (const [variantName, targetWidth] of Object.entries(widths)) {
      const w = Number(targetWidth);
      if (!w) continue;
      // Avoid generating larger variants unnecessarily if source is smaller (except thumbnail which ensures preview)
      if (origW && w > origW && variantName !== 'thumbnail') continue;

      const webpBuf = await sharp(buffer).resize({ width: w, withoutEnlargement: true }).webp({ quality: webpQuality }).toBuffer();
      const webpMeta = await sharp(webpBuf).metadata();
      const webpKey = `website-media/${assetId}/v${versionNumber}/${variantName}.webp`;
      await StorageService.writeMediaObject(webpKey, webpBuf);
      generated.push({
        variant_name: variantName,
        format: 'webp',
        storage_key: webpKey,
        url: buildServeUrl(webpKey, accessScope),
        width: webpMeta.width || w,
        height: webpMeta.height || null,
        file_size_bytes: webpBuf.length,
      });

      if (enableAvif && (variantName === 'medium' || variantName === 'large')) {
        try {
          const avifBuf = await sharp(buffer).resize({ width: w, withoutEnlargement: true }).avif({ quality: avifQuality }).toBuffer();
          const avifKey = `website-media/${assetId}/v${versionNumber}/${variantName}.avif`;
          await StorageService.writeMediaObject(avifKey, avifBuf);
          generated.push({
            variant_name: variantName,
            format: 'avif',
            storage_key: avifKey,
            url: buildServeUrl(avifKey, accessScope),
            width: webpMeta.width || w,
            height: webpMeta.height || null,
            file_size_bytes: avifBuf.length,
          });
        } catch {
          // Graceful skip if AVIF encoder unavailable
        }
      }
    }

    return generated;
  }

  static async recordFailedJob({ originalFilename, mimeType, fileSize, jobType, errorMessage, actor }) {
    await db
      .query(
        `INSERT INTO website_media_processing_jobs (original_filename, mime_type, file_size_bytes, job_type, job_status, error_message, created_by)
         VALUES ($1, $2, $3, $4, 'failed', $5, $6)`,
        [originalFilename || 'unknown', mimeType || 'unknown', Number(fileSize || 0), jobType, String(errorMessage).slice(0, 500), actor?.userId || actor?.id || null]
      )
      .catch(() => {});
  }

  static async uploadMedia(payload, actor) {
    const {
      original_filename = 'uploaded-image.png',
      mime_type,
      data_base64,
      buffer: rawBuffer,
      title,
      alt_text = '',
      caption = '',
      category = 'Hero & Banners',
      category_ids = [],
      gallery_group = 'general',
      access_scope = 'public',
      allow_duplicate = false,
      focal_point = { x: 50, y: 50 },
    } = payload;

    const settings = await this.getSettings();
    let buffer = rawBuffer || null;
    if (!buffer && data_base64) {
      const stripped = data_base64.includes(',') ? data_base64.split(',')[1] : data_base64;
      buffer = Buffer.from(stripped, 'base64');
    }

    if (!buffer || buffer.length === 0) {
      await this.recordFailedJob({ originalFilename: original_filename, mimeType: mime_type, fileSize: 0, jobType: 'validation', errorMessage: 'Empty file payload', actor });
      throw ApiError.badRequest('Image binary data is required.', 'EMPTY_UPLOAD');
    }

    if (!SUPPORTED_IMAGE_MIMES.has(mime_type)) {
      await this.recordFailedJob({ originalFilename: original_filename, mimeType: mime_type, fileSize: buffer.length, jobType: 'validation', errorMessage: `Unsupported MIME ${mime_type}`, actor });
      throw ApiError.badRequest(`Unsupported image MIME type "${mime_type}".`, 'INVALID_IMAGE_TYPE');
    }

    const maxBytes = (settings.max_file_size_mb || 15) * 1024 * 1024;
    if (buffer.length > maxBytes) {
      await this.recordFailedJob({ originalFilename: original_filename, mimeType: mime_type, fileSize: buffer.length, jobType: 'validation', errorMessage: 'File exceeded max size limit', actor });
      throw ApiError.badRequest(`Image exceeds maximum permitted size (${settings.max_file_size_mb} MB).`, 'FILE_TOO_LARGE');
    }

    // Validate binary signature & decode actual image via sharp (or strict SVG sanitizer)
    let width = null;
    let height = null;
    if (mime_type === 'image/svg+xml') {
      if (settings.enable_svg === false) {
        throw ApiError.badRequest('SVG uploads are currently disabled.', 'SVG_DISABLED');
      }
      try {
        buffer = StorageService.sanitizeSvgBuffer(buffer);
      } catch (err) {
        await this.recordFailedJob({ originalFilename: original_filename, mimeType: mime_type, fileSize: buffer.length, jobType: 'validation', errorMessage: err.message, actor });
        throw err;
      }
    } else {
      if (!StorageService.verifyImageMagicBytes(buffer, mime_type)) {
        await this.recordFailedJob({ originalFilename: original_filename, mimeType: mime_type, fileSize: buffer.length, jobType: 'validation', errorMessage: 'Magic byte mismatch', actor });
        throw ApiError.badRequest('File binary signature does not match declared image format.', 'FILE_SIGNATURE_MISMATCH');
      }
      try {
        const meta = await sharp(buffer).metadata();
        width = meta.width || null;
        height = meta.height || null;
        if (!width || !height) throw new Error('Invalid image dimensions');
      } catch (err) {
        await this.recordFailedJob({ originalFilename: original_filename, mimeType: mime_type, fileSize: buffer.length, jobType: 'validation', errorMessage: err.message, actor });
        throw ApiError.badRequest('Unable to decode image content. File may be corrupted.', 'INVALID_IMAGE_DECODE');
      }
    }

    const checksum = crypto.createHash('sha256').update(buffer).digest('hex');
    if (!allow_duplicate) {
      const dup = await db.query(
        `SELECT id FROM media_assets WHERE checksum = $1 AND COALESCE(is_deleted, FALSE) = FALSE LIMIT 1`,
        [checksum]
      );
      if (dup.rows.length > 0) {
        const existing = await this.getMediaDetails(dup.rows[0].id);
        return { ...existing, deduplicated: true };
      }
    }

    const assetId = crypto.randomUUID();
    const versionId = crypto.randomUUID();
    const cleanFilename = String(original_filename).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
    const displayTitle = sanitizePlainText(title || path.basename(cleanFilename, path.extname(cleanFilename)));
    const scope = access_scope === 'private' ? 'private' : 'public';
    const storageInfo = StorageService.getStorageEnvironmentInfo();

    const variants = await this.generateVariantsForBuffer({
      buffer,
      mimeType: mime_type,
      assetId,
      versionId,
      versionNumber: 1,
      accessScope: scope,
      settings,
    });

    const primaryVariant =
      variants.find((v) => v.variant_name === 'large' && v.format === 'webp') ||
      variants.find((v) => v.variant_name === 'medium' && v.format === 'webp') ||
      variants.find((v) => v.variant_name === 'original') ||
      variants[0];
    const origVariant = variants.find((v) => v.variant_name === 'original') || variants[0];

    await withTransaction(async (client) => {
      await client.query(
        `INSERT INTO media_assets (
           id, title, original_filename, category, file_type, mime_type, file_size_bytes,
           storage_provider, storage_bucket, storage_key, url, alt_text, caption, gallery_group,
           width, height, checksum, upload_status, access_scope, is_published,
           uploaded_by, uploaded_by_name, current_version_id, default_focal_point
         ) VALUES ($1,$2,$3,$4,'image',$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,'ready',$17,$18,$19,$20,$21,$22)`,
        [
          assetId,
          displayTitle,
          cleanFilename,
          sanitizePlainText(category),
          mime_type,
          buffer.length,
          storageInfo.provider,
          storageInfo.bucket,
          origVariant.storage_key,
          primaryVariant.url,
          sanitizePlainText(alt_text || displayTitle),
          sanitizePlainText(caption || ''),
          sanitizePlainText(gallery_group || 'general'),
          width,
          height,
          checksum,
          scope,
          scope === 'public',
          actor?.userId || actor?.id || null,
          actor?.name || actor?.email || 'Chairman CMS',
          versionId,
          JSON.stringify(focal_point || { x: 50, y: 50 }),
        ]
      );

      await client.query(
        `INSERT INTO website_media_versions (
           id, media_asset_id, version_number, storage_key, url, mime_type, file_size_bytes,
           width, height, is_original, transformation_metadata, created_by, created_by_name
         ) VALUES ($1,$2,1,$3,$4,$5,$6,$7,$8,TRUE,$9,$10,$11)`,
        [
          versionId,
          assetId,
          origVariant.storage_key,
          primaryVariant.url,
          mime_type,
          buffer.length,
          width,
          height,
          JSON.stringify({ focalPoint: focal_point || { x: 50, y: 50 } }),
          actor?.userId || actor?.id || null,
          actor?.name || actor?.email || 'Chairman CMS',
        ]
      );

      for (const v of variants) {
        await client.query(
          `INSERT INTO website_media_variants (media_version_id, variant_name, format, storage_key, url, width, height, file_size_bytes, processing_status)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'ready')`,
          [versionId, v.variant_name, v.format, v.storage_key, v.url, v.width, v.height, v.file_size_bytes]
        );
      }

      if (Array.isArray(category_ids) && category_ids.length > 0) {
        for (const catId of category_ids) {
          await client.query(
            `INSERT INTO website_media_category_assignments (media_asset_id, category_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
            [assetId, catId]
          );
        }
      }

      await client.query(
        `INSERT INTO website_media_processing_jobs (media_asset_id, original_filename, mime_type, file_size_bytes, job_type, job_status, completed_at, created_by, metadata)
         VALUES ($1,$2,$3,$4,'upload_variants','completed',CURRENT_TIMESTAMP,$5,$6)`,
        [assetId, cleanFilename, mime_type, buffer.length, actor?.userId || actor?.id || null, JSON.stringify({ variantsGenerated: variants.length })]
      );

      await logMediaActivity(client, {
        mediaAssetId: assetId,
        actor,
        action: 'UPLOAD_IMAGE',
        metadata: { filename: cleanFilename, width, height, variants: variants.length, scope },
      });
    });

    return this.getMediaDetails(assetId);
  }

  static async buildSharpBufferFromOriginal(originalBuffer, transformation = {}, outputFormat = 'webp') {
    const rotateDeg = Number(transformation.rotate) || 0;
    let img = sharp(originalBuffer);
    if (rotateDeg !== 0) {
      img = img.rotate(rotateDeg);
    }

    // Materialize rotation before pixel crop so coordinates match rotated preview
    const rotatedBuffer = rotateDeg !== 0 ? await img.toBuffer() : originalBuffer;
    const rotatedMeta = await sharp(rotatedBuffer).metadata();
    const imgW = rotatedMeta.width || 1;
    const imgH = rotatedMeta.height || 1;

    let pipe = sharp(rotatedBuffer);

    // Non-destructive fractional/percentage crop extract
    const crop = transformation.crop;
    if (crop && Number(crop.widthPct) > 0 && Number(crop.heightPct) > 0) {
      const left = Math.max(0, Math.min(imgW - 1, Math.round((Number(crop.xPct || 0) / 100) * imgW)));
      const top = Math.max(0, Math.min(imgH - 1, Math.round((Number(crop.yPct || 0) / 100) * imgH)));
      const width = Math.max(10, Math.min(imgW - left, Math.round((Number(crop.widthPct) / 100) * imgW)));
      const height = Math.max(10, Math.min(imgH - top, Math.round((Number(crop.heightPct) / 100) * imgH)));
      pipe = pipe.extract({ left, top, width, height });
    }

    // Target explicit resize if specified
    if (Number(transformation.resizeWidth) > 0 || Number(transformation.resizeHeight) > 0) {
      pipe = pipe.resize({
        width: Number(transformation.resizeWidth) > 0 ? Number(transformation.resizeWidth) : null,
        height: Number(transformation.resizeHeight) > 0 ? Number(transformation.resizeHeight) : null,
        fit: transformation.fitMode === 'contain' ? 'contain' : 'cover',
        withoutEnlargement: true,
      });
    }

    const brightness = transformation.brightness !== undefined ? Number(transformation.brightness) : 1;
    const saturation = transformation.saturation !== undefined ? Number(transformation.saturation) : 1;
    const exposure = transformation.exposure !== undefined ? Number(transformation.exposure) : 1;
    const effectiveBrightness = Math.max(0.2, Math.min(2.5, brightness * exposure));
    if (effectiveBrightness !== 1 || saturation !== 1) {
      pipe = pipe.modulate({ brightness: effectiveBrightness, saturation: Math.max(0, Math.min(3, saturation)) });
    }

    const contrast = transformation.contrast !== undefined ? Number(transformation.contrast) : 1;
    if (contrast !== 1) {
      const c = Math.max(0.3, Math.min(2.5, contrast));
      pipe = pipe.linear(c, -(128 * (c - 1)));
    }

    const sharpness = transformation.sharpness !== undefined ? Number(transformation.sharpness) : 0;
    if (sharpness > 0) {
      pipe = pipe.sharpen({ sigma: Math.min(5, 0.5 + sharpness) });
    }

    const blur = transformation.blur !== undefined ? Number(transformation.blur) : 0;
    if (blur >= 0.3) {
      pipe = pipe.blur(Math.min(20, blur));
    }

    if (outputFormat === 'jpeg' || outputFormat === 'jpg') pipe = pipe.jpeg({ quality: 88 });
    else if (outputFormat === 'png') pipe = pipe.png();
    else if (outputFormat === 'avif') pipe = pipe.avif({ quality: 72 });
    else pipe = pipe.webp({ quality: 86 });

    return pipe.toBuffer();
  }

  static async generateCropPreview(mediaId, transformation = {}) {
    const asset = await this.getMediaDetails(mediaId);
    const origVer = (asset.versions || []).find((v) => v.is_original) || asset.versions?.[asset.versions.length - 1];
    if (!origVer) throw ApiError.notFound('Original media version not found');
    if (asset.mime_type === 'image/svg+xml') {
      return { previewUrl: origVer.url, width: asset.width, height: asset.height, format: 'svg' };
    }
    const origBuf = await StorageService.readMediaObject(origVer.storage_key);
    if (!origBuf) throw ApiError.notFound('Original image bytes missing in object storage');

    const previewBuf = await this.buildSharpBufferFromOriginal(origBuf, { ...transformation, resizeWidth: transformation.resizeWidth || 1200 }, 'webp');
    const meta = await sharp(previewBuf).metadata();
    return {
      previewDataUrl: `data:image/webp;base64,${previewBuf.toString('base64')}`,
      width: meta.width,
      height: meta.height,
      byteSize: previewBuf.length,
    };
  }

  static async transformMediaAsset(mediaId, { transformation = {}, mode = 'new_version', save_note = '' }, actor) {
    const asset = await this.getMediaDetails(mediaId);
    const origVer = (asset.versions || []).find((v) => v.is_original) || asset.versions?.[asset.versions.length - 1];
    if (!origVer) throw ApiError.notFound('Original image version missing');
    if (asset.mime_type === 'image/svg+xml') {
      throw ApiError.badRequest('Vector SVG assets do not use pixel crop transformations.', 'SVG_NO_PIXEL_TRANSFORM');
    }

    const origBuf = await StorageService.readMediaObject(origVer.storage_key);
    if (!origBuf) throw ApiError.notFound('Original image file missing from storage');

    const settings = await this.getSettings();
    const outFormat = MIME_EXT[asset.mime_type] || 'webp';
    const processedBuf = await this.buildSharpBufferFromOriginal(origBuf, transformation, outFormat);
    const meta = await sharp(processedBuf).metadata();

    const maxVerRes = await db.query(`SELECT COALESCE(MAX(version_number), 1)::int AS max_v FROM website_media_versions WHERE media_asset_id = $1`, [mediaId]);
    const nextVersionNumber = (maxVerRes.rows[0]?.max_v || 1) + 1;
    const newVersionId = crypto.randomUUID();
    const scope = asset.access_scope || 'public';

    const variants = await this.generateVariantsForBuffer({
      buffer: processedBuf,
      mimeType: asset.mime_type,
      assetId: mediaId,
      versionId: newVersionId,
      versionNumber: nextVersionNumber,
      accessScope: scope,
      settings,
    });

    const primaryVariant =
      variants.find((v) => v.variant_name === 'large' && v.format === 'webp') ||
      variants.find((v) => v.variant_name === 'medium' && v.format === 'webp') ||
      variants[0];
    const origVariant = variants.find((v) => v.variant_name === 'original') || variants[0];

    await withTransaction(async (client) => {
      await client.query(
        `INSERT INTO website_media_versions (
           id, media_asset_id, version_number, storage_key, url, mime_type, file_size_bytes,
           width, height, is_original, transformation_metadata, created_by, created_by_name
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,FALSE,$10,$11,$12)`,
        [
          newVersionId,
          mediaId,
          nextVersionNumber,
          origVariant.storage_key,
          primaryVariant.url,
          asset.mime_type,
          processedBuf.length,
          meta.width || null,
          meta.height || null,
          JSON.stringify({ ...transformation, mode, save_note }),
          actor?.userId || actor?.id || null,
          actor?.name || actor?.email || 'Chairman CMS',
        ]
      );

      for (const v of variants) {
        await client.query(
          `INSERT INTO website_media_variants (media_version_id, variant_name, format, storage_key, url, width, height, file_size_bytes, processing_status)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'ready')`,
          [newVersionId, v.variant_name, v.format, v.storage_key, v.url, v.width, v.height, v.file_size_bytes]
        );
      }

      if (mode === 'replace_current' || mode === 'save_crop' || mode === 'new_version') {
        await client.query(
          `UPDATE media_assets
           SET current_version_id = $1, url = $2, width = $3, height = $4,
               default_focal_point = COALESCE($5, default_focal_point), updated_at = CURRENT_TIMESTAMP
           WHERE id = $6`,
          [
            newVersionId,
            primaryVariant.url,
            meta.width || asset.width,
            meta.height || asset.height,
            transformation.focalPoint ? JSON.stringify(transformation.focalPoint) : null,
            mediaId,
          ]
        );
      }

      await client.query(
        `INSERT INTO website_media_processing_jobs (media_asset_id, original_filename, mime_type, file_size_bytes, job_type, job_status, completed_at, created_by, metadata)
         VALUES ($1,$2,$3,$4,'crop_transform','completed',CURRENT_TIMESTAMP,$5,$6)`,
        [mediaId, asset.original_filename, asset.mime_type, processedBuf.length, actor?.userId || actor?.id || null, JSON.stringify({ versionNumber: nextVersionNumber, mode })]
      );

      await logMediaActivity(client, {
        mediaAssetId: mediaId,
        actor,
        action: 'TRANSFORM_MEDIA_VERSION',
        metadata: { versionNumber: nextVersionNumber, mode, save_note, width: meta.width, height: meta.height },
      });
    });

    cache.invalidatePrefix('public:');
    return this.getMediaDetails(mediaId);
  }

  static async restoreVersion(mediaId, versionId, actor) {
    const verRes = await db.query(`SELECT * FROM website_media_versions WHERE id = $1 AND media_asset_id = $2`, [versionId, mediaId]);
    if (verRes.rows.length === 0) throw ApiError.notFound('Target media version not found');
    const ver = verRes.rows[0];

    await db.query(
      `UPDATE media_assets SET current_version_id = $1, url = $2, width = $3, height = $4, updated_at = CURRENT_TIMESTAMP WHERE id = $5`,
      [ver.id, ver.url, ver.width, ver.height, mediaId]
    );
    await logMediaActivity(db, {
      mediaAssetId: mediaId,
      actor,
      action: 'RESTORE_MEDIA_VERSION',
      metadata: { restoredVersionId: ver.id, versionNumber: ver.version_number },
    });
    cache.invalidatePrefix('public:');
    return this.getMediaDetails(mediaId);
  }

  static buildVariantMap(variants = []) {
    const map = {};
    for (const v of variants) {
      if (!map[v.variant_name] || v.format === 'webp') {
        map[v.variant_name] = v.url;
      }
      if (v.format === 'avif') {
        map[`${v.variant_name}_avif`] = v.url;
      }
    }
    return map;
  }

  static async listMedia({
    search = '',
    category = 'all',
    file_type = 'all',
    usage_filter = 'all',
    date_from = '',
    date_to = '',
    min_width = 0,
    page = 1,
    limit = 24,
  } = {}) {
    const params = [];
    const conds = [`COALESCE(m.is_deleted, FALSE) = FALSE`];

    if (search) {
      params.push(`%${String(search).trim()}%`);
      conds.push(`(m.title ILIKE $${params.length} OR COALESCE(m.original_filename,'') ILIKE $${params.length} OR COALESCE(m.alt_text,'') ILIKE $${params.length})`);
    }
    if (category && category !== 'all') {
      params.push(category);
      conds.push(`(m.category = $${params.length} OR EXISTS (SELECT 1 FROM website_media_category_assignments ca JOIN website_media_categories c ON c.id = ca.category_id WHERE ca.media_asset_id = m.id AND (c.slug = $${params.length} OR c.name = $${params.length})))`);
    }
    if (file_type && file_type !== 'all') {
      params.push(file_type);
      conds.push(`m.mime_type = $${params.length}`);
    }
    if (date_from) {
      params.push(date_from);
      conds.push(`m.created_at >= $${params.length}::timestamptz`);
    }
    if (date_to) {
      params.push(date_to);
      conds.push(`m.created_at <= $${params.length}::timestamptz`);
    }
    if (Number(min_width) > 0) {
      params.push(Number(min_width));
      conds.push(`COALESCE(m.width, 0) >= $${params.length}`);
    }
    if (usage_filter === 'unused') {
      conds.push(`NOT EXISTS (SELECT 1 FROM website_media_usage u WHERE u.media_asset_id = m.id)`);
    } else if (usage_filter === 'used') {
      conds.push(`EXISTS (SELECT 1 FROM website_media_usage u WHERE u.media_asset_id = m.id)`);
    } else if (usage_filter === 'homepage') {
      conds.push(`EXISTS (SELECT 1 FROM website_media_usage u WHERE u.media_asset_id = m.id AND u.entity_type IN ('homepage_section','homepage_draft','footer','college_settings'))`);
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 24));
    const offset = (pageNum - 1) * limitNum;

    const whereSql = conds.join(' AND ');
    const [countRes, rowsRes] = await Promise.all([
      db.query(`SELECT COUNT(*)::int AS total FROM media_assets m WHERE ${whereSql}`, params),
      db.query(
        `SELECT m.*,
                (SELECT COUNT(*)::int FROM website_media_usage u WHERE u.media_asset_id = m.id) AS usage_count,
                (SELECT COUNT(*)::int FROM website_media_versions v WHERE v.media_asset_id = m.id) AS version_count
         FROM media_assets m
         WHERE ${whereSql}
         ORDER BY m.created_at DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limitNum, offset]
      ),
    ]);

    const ids = rowsRes.rows.map((r) => r.id);
    const verIds = rowsRes.rows.map((r) => r.current_version_id).filter(Boolean);
    let variantsByVer = new Map();
    let usagesByAsset = new Map();

    if (verIds.length > 0) {
      const varRes = await db.query(`SELECT * FROM website_media_variants WHERE media_version_id = ANY($1::uuid[])`, [verIds]);
      for (const v of varRes.rows) {
        if (!variantsByVer.has(v.media_version_id)) variantsByVer.set(v.media_version_id, []);
        variantsByVer.get(v.media_version_id).push(v);
      }
    }
    if (ids.length > 0) {
      const uRes = await db.query(`SELECT * FROM website_media_usage WHERE media_asset_id = ANY($1::uuid[])`, [ids]);
      for (const u of uRes.rows) {
        if (!usagesByAsset.has(u.media_asset_id)) usagesByAsset.set(u.media_asset_id, []);
        usagesByAsset.get(u.media_asset_id).push(u);
      }
    }

    const items = rowsRes.rows.map((m) => {
      const variants = variantsByVer.get(m.current_version_id) || [];
      return {
        ...m,
        media_url: m.url,
        variantUrls: this.buildVariantMap(variants),
        variants,
        usages: usagesByAsset.get(m.id) || [],
      };
    });

    return {
      items,
      pagination: {
        total: countRes.rows[0]?.total || 0,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.max(1, Math.ceil((countRes.rows[0]?.total || 0) / limitNum)),
      },
    };
  }

  static async getMediaDetails(id) {
    const assetRes = await db.query(`SELECT * FROM media_assets WHERE id = $1 AND COALESCE(is_deleted, FALSE) = FALSE`, [id]);
    if (assetRes.rows.length === 0) throw ApiError.notFound('Media asset not found');
    const asset = assetRes.rows[0];

    const [versRes, usagesRes, logsRes, catsRes] = await Promise.all([
      db.query(`SELECT * FROM website_media_versions WHERE media_asset_id = $1 ORDER BY version_number DESC`, [id]),
      db.query(`SELECT * FROM website_media_usage WHERE media_asset_id = $1 ORDER BY updated_at DESC`, [id]),
      db.query(`SELECT * FROM website_media_activity_logs WHERE media_asset_id = $1 ORDER BY created_at DESC LIMIT 30`, [id]),
      db.query(
        `SELECT c.* FROM website_media_categories c
         JOIN website_media_category_assignments a ON a.category_id = c.id
         WHERE a.media_asset_id = $1`,
        [id]
      ),
    ]);

    const verIds = versRes.rows.map((v) => v.id);
    let variantsByVer = new Map();
    if (verIds.length > 0) {
      const varRes = await db.query(`SELECT * FROM website_media_variants WHERE media_version_id = ANY($1::uuid[])`, [verIds]);
      for (const v of varRes.rows) {
        if (!variantsByVer.has(v.media_version_id)) variantsByVer.set(v.media_version_id, []);
        variantsByVer.get(v.media_version_id).push(v);
      }
    }

    const versions = versRes.rows.map((v) => {
      const vars = variantsByVer.get(v.id) || [];
      return { ...v, variants: vars, variantUrls: this.buildVariantMap(vars) };
    });
    const currentVersion = versions.find((v) => v.id === asset.current_version_id) || versions[0] || null;
    const primaryStorageKey = currentVersion?.storage_key || asset.storage_key;
    const storageHealthy = primaryStorageKey
      ? await StorageService.mediaObjectExists(primaryStorageKey)
      : Boolean(asset.url);

    return {
      ...asset,
      media_url: asset.url,
      storageHealthy,
      currentVersion,
      variantUrls: currentVersion?.variantUrls || {},
      versions,
      usages: usagesRes.rows,
      activityLogs: logsRes.rows,
      categories: catsRes.rows,
    };
  }

  static async updateMediaMetadata(id, payload, actor) {
    const asset = await this.getMediaDetails(id);
    const res = await db.query(
      `UPDATE media_assets
       SET title = COALESCE($1, title),
           alt_text = COALESCE($2, alt_text),
           caption = COALESCE($3, caption),
           category = COALESCE($4, category),
           is_published = COALESCE($5, is_published),
           default_focal_point = COALESCE($6, default_focal_point),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $7
       RETURNING *`,
      [
        payload.title !== undefined ? sanitizePlainText(payload.title) : null,
        payload.alt_text !== undefined ? sanitizePlainText(payload.alt_text) : null,
        payload.caption !== undefined ? sanitizePlainText(payload.caption) : null,
        payload.category !== undefined ? sanitizePlainText(payload.category) : null,
        payload.is_published !== undefined ? Boolean(payload.is_published) : null,
        payload.default_focal_point ? JSON.stringify(payload.default_focal_point) : null,
        id,
      ]
    );
    await logMediaActivity(db, { mediaAssetId: id, actor, action: 'UPDATE_METADATA', metadata: payload });
    cache.invalidatePrefix('public:');
    return { ...asset, ...res.rows[0] };
  }

  static async safeDeleteMedia(id, { force = false, replacementMediaId = null } = {}, actor) {
    const asset = await this.getMediaDetails(id);
    const usages = asset.usages || [];

    if (usages.length > 0 && !force) {
      throw ApiError.conflict(
        `Cannot delete "${asset.title}": currently referenced by ${usages.length} homepage/website placement(s). Replace or unlink first.`,
        'MEDIA_IN_USE',
        usages
      );
    }

    // Delete stored binary files from object storage cleanly
    const keysToDelete = new Set();
    if (asset.storage_key) keysToDelete.add(asset.storage_key);
    for (const v of asset.versions || []) {
      if (v.storage_key) keysToDelete.add(v.storage_key);
      for (const vr of v.variants || []) {
        if (vr.storage_key) keysToDelete.add(vr.storage_key);
      }
    }
    for (const k of keysToDelete) {
      await StorageService.deleteMediaObject(k);
    }

    await db.query(`DELETE FROM website_media_usage WHERE media_asset_id = $1`, [id]);
    await db.query(`DELETE FROM media_assets WHERE id = $1`, [id]);
    await logMediaActivity(db, {
      mediaAssetId: null,
      actor,
      action: force ? 'FORCE_DELETE_MEDIA' : 'DELETE_UNUSED_MEDIA',
      metadata: { deletedId: id, title: asset.title, replacementMediaId },
    });
    cache.invalidatePrefix('public:');
    return { deleted: true, id };
  }

  static async replaceHomepageMedia({
    sectionKey,
    entityId = null,
    fieldKey = 'imageUrl',
    mediaAssetId,
    mediaVersionId = null,
    imageSettings = {},
    saveAsDraft = true,
  }, actor) {
    const asset = await this.getMediaDetails(mediaAssetId);
    const ver = mediaVersionId
      ? asset.versions.find((v) => v.id === mediaVersionId) || asset.currentVersion
      : asset.currentVersion;
    const variantUrls = ver?.variantUrls || asset.variantUrls || {};
    const finalUrl = variantUrls.large || variantUrls.medium || ver?.url || asset.url;

    const sectionImagePayload = {
      mediaAssetId: asset.id,
      mediaVersionId: ver?.id || null,
      url: finalUrl,
      variantUrls,
      width: ver?.width || asset.width || null,
      height: ver?.height || asset.height || null,
      fitMode: imageSettings.fitMode || 'cover',
      focalPoint: imageSettings.focalPoint || asset.default_focal_point || { x: 50, y: 50 },
      aspectRatio: imageSettings.aspectRatio || 'auto',
      altText: sanitizePlainText(imageSettings.altText || asset.alt_text || asset.title),
      caption: sanitizePlainText(imageSettings.caption || asset.caption || ''),
      loadingPriority: imageSettings.loadingPriority || (sectionKey === 'hero' ? 'eager' : 'lazy'),
    };

    const resolvedEntityId = String(entityId || sectionKey);

    await withTransaction(async (client) => {
      // Update Homepage Section or College Settings target cleanly (Draft or Live)
      if (sectionKey === 'footer_logo') {
        const setRes = await client.query(`SELECT id, footer_config, draft_homepage_bundle FROM college_settings ORDER BY id ASC LIMIT 1`);
        const s = setRes.rows[0];
        if (saveAsDraft) {
          const prevBundle = s.draft_homepage_bundle || {};
          const nextBundle = {
            ...prevBundle,
            footer_config: { ...(prevBundle.footer_config || s.footer_config || {}), footerLogoUrl: finalUrl, footerLogoMedia: sectionImagePayload },
          };
          await client.query(`UPDATE college_settings SET draft_homepage_bundle = $1, homepage_draft_status = 'DRAFT' WHERE id = $2`, [JSON.stringify(nextBundle), s.id]);
        } else {
          const nextFoot = { ...(s.footer_config || {}), footerLogoUrl: finalUrl, footerLogoMedia: sectionImagePayload };
          await client.query(`UPDATE college_settings SET footer_config = $1, logo_url = $2 WHERE id = $3`, [JSON.stringify(nextFoot), finalUrl, s.id]);
        }
      } else {
        const secRes = await client.query(`SELECT * FROM homepage_section_settings WHERE section_key = $1`, [sectionKey]);
        if (secRes.rows.length === 0) throw ApiError.notFound(`Homepage section "${sectionKey}" not found`);
        const sec = secRes.rows[0];

        const baseCfg = { ...(sec.section_config || {}), ...(sec.draft_snapshot?.section_config || {}) };
        if (fieldKey === 'featuredImageUrl') {
          baseCfg.featuredImageUrl = finalUrl;
          baseCfg.featuredImageMedia = sectionImagePayload;
        } else if (fieldKey.startsWith('facility:')) {
          const idx = Number(fieldKey.split(':')[1] || 0);
          const setRow = (await client.query(`SELECT id, facilities_showcase, draft_homepage_bundle FROM college_settings ORDER BY id ASC LIMIT 1`)).rows[0];
          const facList = [...(setRow.draft_homepage_bundle?.settings?.facilities_showcase || setRow.facilities_showcase || [])];
          if (facList[idx]) {
            facList[idx] = { ...facList[idx], imageUrl: finalUrl, imageMedia: sectionImagePayload };
            if (saveAsDraft) {
              const prevBundle = setRow.draft_homepage_bundle || {};
              await client.query(
                `UPDATE college_settings SET draft_homepage_bundle = $1, homepage_draft_status = 'DRAFT' WHERE id = $2`,
                [JSON.stringify({ ...prevBundle, settings: { ...(prevBundle.settings || {}), facilities_showcase: facList } }), setRow.id]
              );
            } else {
              await client.query(`UPDATE college_settings SET facilities_showcase = $1 WHERE id = $2`, [JSON.stringify(facList), setRow.id]);
            }
          }
        } else {
          baseCfg.imageUrl = finalUrl;
          baseCfg.imageMedia = sectionImagePayload;
        }

        if (saveAsDraft) {
          const nextDraft = { ...(sec.draft_snapshot || {}), section_config: baseCfg };
          await client.query(`UPDATE homepage_section_settings SET draft_snapshot = $1, updated_by = $2, updated_by_name = $3, updated_at = CURRENT_TIMESTAMP WHERE section_key = $4`, [
            JSON.stringify(nextDraft),
            actor?.userId || actor?.id || null,
            actor?.name || actor?.email || 'Chairman CMS',
            sectionKey,
          ]);
          await client.query(`UPDATE college_settings SET homepage_draft_status = 'DRAFT' WHERE id = (SELECT id FROM college_settings ORDER BY id ASC LIMIT 1)`);
        } else {
          await client.query(`UPDATE homepage_section_settings SET section_config = $1, updated_by = $2, updated_by_name = $3, updated_at = CURRENT_TIMESTAMP WHERE section_key = $4`, [
            JSON.stringify(baseCfg),
            actor?.userId || actor?.id || null,
            actor?.name || actor?.email || 'Chairman CMS',
            sectionKey,
          ]);
        }
      }

      // Track usage record (never overwriting different section/field keys)
      const entityType = sectionKey === 'footer_logo' ? 'footer' : saveAsDraft ? 'homepage_draft' : 'homepage_section';
      await client.query(
        `INSERT INTO website_media_usage (media_asset_id, media_version_id, entity_type, entity_id, field_key, is_published, section_image_settings, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         ON CONFLICT (entity_type, entity_id, field_key, is_published)
         DO UPDATE SET media_asset_id = EXCLUDED.media_asset_id,
                       media_version_id = EXCLUDED.media_version_id,
                       section_image_settings = EXCLUDED.section_image_settings,
                       updated_at = CURRENT_TIMESTAMP`,
        [
          asset.id,
          ver?.id || null,
          entityType,
          resolvedEntityId,
          fieldKey,
          !saveAsDraft,
          JSON.stringify(sectionImagePayload),
          actor?.userId || actor?.id || null,
        ]
      );

      await logMediaActivity(client, {
        mediaAssetId: asset.id,
        actor,
        action: 'REPLACE_HOMEPAGE_IMAGE',
        metadata: { sectionKey, entityId: resolvedEntityId, fieldKey, versionId: ver?.id, saveAsDraft, url: finalUrl },
      });
    });

    if (!saveAsDraft) {
      cache.invalidatePrefix('public:');
    }

    return { replaced: true, saveAsDraft, sectionKey, fieldKey, media: sectionImagePayload };
  }

  static async listFailedUploads() {
    const res = await db.query(
      `SELECT * FROM website_media_processing_jobs WHERE job_status = 'failed' ORDER BY created_at DESC LIMIT 100`
    );
    return res.rows;
  }

  static async cleanupFailedUpload(jobId, actor) {
    const res = await db.query(
      `UPDATE website_media_processing_jobs SET job_status = 'cleaned', completed_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`,
      [jobId]
    );
    if (res.rows.length === 0) throw ApiError.notFound('Failed upload job not found');
    await logMediaActivity(db, { actor, action: 'CLEANUP_FAILED_UPLOAD', metadata: { jobId } });
    return res.rows[0];
  }

  static async listActivityLogs(limit = 100) {
    const res = await db.query(`SELECT * FROM website_media_activity_logs ORDER BY created_at DESC LIMIT $1`, [Math.min(200, Number(limit) || 100)]);
    return res.rows;
  }

  static async listReplacementHistory(limit = 100) {
    const res = await db.query(
      `SELECT l.*, m.title AS media_title, m.url AS current_url
       FROM website_media_activity_logs l
       LEFT JOIN media_assets m ON m.id = l.media_asset_id
       WHERE l.action IN ('REPLACE_HOMEPAGE_IMAGE', 'TRANSFORM_MEDIA_VERSION', 'RESTORE_MEDIA_VERSION')
       ORDER BY l.created_at DESC LIMIT $1`,
      [Math.min(200, Number(limit) || 100)]
    );
    return res.rows;
  }

  static async serveMediaObject(rawStorageKey, { exp, sig, user } = {}) {
    const storageKey = decodeURIComponent(String(rawStorageKey || '')).replace(/^\/+/, '');
    const buffer = await StorageService.readMediaObject(storageKey);
    if (!buffer) throw ApiError.notFound('Media file not found');

    // Check whether file belongs to private asset
    const assetRes = await db.query(
      `SELECT m.access_scope, m.mime_type
       FROM media_assets m
       LEFT JOIN website_media_versions v ON v.media_asset_id = m.id
       LEFT JOIN website_media_variants vr ON vr.media_version_id = v.id
       WHERE m.storage_key = $1 OR v.storage_key = $1 OR vr.storage_key = $1
       LIMIT 1`,
      [storageKey]
    );
    const scope = assetRes.rows[0]?.access_scope || 'public';
    if (scope === 'private') {
      const signedOk = StorageService.verifySignedMediaUrl(storageKey, exp, sig);
      const role = String(user?.role || '').toLowerCase();
      const adminOk = ['chairman', 'super_admin', 'principal'].includes(role);
      if (!signedOk && !adminOk) {
        throw ApiError.forbidden('Signed URL or administrative authorization required for private media.', 'PRIVATE_MEDIA_FORBIDDEN');
      }
    }

    const ext = path.extname(storageKey).toLowerCase();
    const mimeMap = {
      '.webp': 'image/webp',
      '.avif': 'image/avif',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.svg': 'image/svg+xml',
    };
    const contentType = mimeMap[ext] || assetRes.rows[0]?.mime_type || 'application/octet-stream';
    return { buffer, contentType, isPublic: scope === 'public' };
  }
}

export default MediaLibraryService;
