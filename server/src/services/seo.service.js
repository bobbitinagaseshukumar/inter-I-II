import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { db, withTransaction } from '../database/index.js';
import { ApiError } from '../utils/apiError.js';
import { sanitizePlainText, sanitizeSafeUrl } from '../utils/htmlSanitizer.js';
import { cache } from '../utils/cache.js';
import { StorageService } from './storage.service.js';
import { HomepageUpdateCacheService } from './homepageUpdates.service.js';

const PRIVATE_ROUTE_PREFIXES = ['/admin', '/dashboard', '/api', '/login', '/portal', '/auth'];
const ALLOWED_SCHEMA_TYPES = new Set([
  'WebPage',
  'EducationalOrganization',
  'Organization',
  'WebSite',
  'Article',
  'Event',
  'Course',
  'ImageObject',
  'BreadcrumbList',
  'CollectionPage',
  'ContactPage',
  'AboutPage',
]);
const ALLOWED_OG_TYPES = new Set(['website', 'article', 'profile', 'book']);
const ALLOWED_TWITTER_CARDS = new Set(['summary_large_image', 'summary']);
const ALLOWED_CHANGEFREQ = new Set(['always', 'hourly', 'daily', 'weekly', 'monthly', 'yearly', 'never']);

function safePlainSlice(val, maxLen) {
  if (val === null || val === undefined) return null;
  const cleaned = sanitizePlainText(String(val));
  return maxLen ? cleaned.slice(0, maxLen) : cleaned;
}

function escapeHtmlAttr(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function isPrivatePath(routePath) {
  const clean = normalizeRoutePath(routePath).toLowerCase();
  return PRIVATE_ROUTE_PREFIXES.some((prefix) => clean === prefix || clean.startsWith(`${prefix}/`));
}

export function normalizeRoutePath(rawPath) {
  const str = String(rawPath || '/').trim();
  if (!str) return '/';
  const withoutHash = str.split('#')[0].split('?')[0].trim();
  if (!withoutHash) return '/';
  const prefixed = withoutHash.startsWith('/') ? withoutHash : `/${withoutHash}`;
  if (prefixed.length > 1) {
    return prefixed.replace(/\/+$/, '');
  }
  return '/';
}

function normalizeOriginUrl(rawUrl, fallback = 'https://inter-i-ii.vercel.app') {
  const candidate = String(rawUrl || '').trim();
  if (!candidate) return fallback.replace(/\/+$/, '');
  try {
    const parsed = new URL(candidate);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      throw new Error('Invalid protocol');
    }
    return parsed.origin;
  } catch {
    throw ApiError.badRequest('Base URL must be a valid http:// or https:// origin URL.', 'INVALID_BASE_URL');
  }
}

function validateSafeUrlOrPath(rawValue, fieldName = 'URL') {
  if (rawValue === null || rawValue === undefined || rawValue === '') return null;
  const val = String(rawValue).trim();
  if (/^(?:javascript|vbscript|data):/i.test(val)) {
    throw ApiError.badRequest(`${fieldName} contains an unsafe URL scheme.`, 'UNSAFE_URL_BLOCKED');
  }
  if (val.startsWith('/')) {
    return val;
  }
  try {
    const u = new URL(val);
    if (!['http:', 'https:'].includes(u.protocol)) {
      throw new Error('Unsupported scheme');
    }
    return u.toString();
  } catch {
    throw ApiError.badRequest(`${fieldName} must be a valid root-relative path or http(s) URL.`, 'INVALID_URL_FORMAT');
  }
}

function assertNoScriptOrDangerousMarkup(value, fieldName = 'Field') {
  if (value === null || value === undefined) return;
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  if (/<\s*script\b|javascript\s*:|on[a-z]+\s*=/i.test(text)) {
    throw ApiError.badRequest(`${fieldName} cannot contain scripts or inline event handlers.`, 'UNSAFE_SEO_CONTENT');
  }
}

function sanitizeAbsoluteUrl(urlOrPath, baseOrigin) {
  if (!urlOrPath) return null;
  const val = String(urlOrPath).trim();
  if (!val || /^(?:javascript|vbscript|data):/i.test(val)) return null;
  if (val.startsWith('http://') || val.startsWith('https://')) return val;
  const origin = String(baseOrigin || '').replace(/\/+$/, '');
  if (!origin) return val.startsWith('/') ? val : `/${val}`;
  return `${origin}${val.startsWith('/') ? val : `/${val}`}`;
}

function formatRobotsHeader(directives = {}, forceNoIndex = false) {
  if (forceNoIndex) return 'noindex, nofollow';
  const index = directives?.index !== false ? 'index' : 'noindex';
  const follow = directives?.follow !== false ? 'follow' : 'nofollow';
  const extras = [];
  if (directives?.noarchive) extras.push('noarchive');
  if (directives?.maxImagePreview) extras.push(`max-image-preview:${String(directives.maxImagePreview)}`);
  if (typeof directives?.maxSnippet === 'number') extras.push(`max-snippet:${directives.maxSnippet}`);
  return [index, follow, ...extras].join(', ');
}

function resolveActor(actor) {
  return {
    id: actor?.userId || actor?.id || null,
    name: actor?.name || actor?.email || 'Chairman CMS',
    role: String(actor?.role || 'chairman').toLowerCase(),
  };
}

async function invalidateSeoCaches(clientOrDb = db) {
  try {
    cache.invalidatePrefix('public:seo:');
    cache.invalidatePrefix('public:sitemap');
    cache.invalidatePrefix('public:robots');
    cache.del('public:cms:bootstrap');
    cache.del('public_cms_bootstrap');
    cache.del('public:cache:versions');
    await clientOrDb.query(
      `UPDATE college_settings
       SET seo_content_version = COALESCE(seo_content_version, 1) + 1,
           bootstrap_content_version = COALESCE(bootstrap_content_version, 1) + 1`
    );
  } catch {
    // Non-blocking cache invalidation
  }
}

async function logSeoActivity(clientOrDb, actor, { entityType, entityId, action, summary, metadata = {}, ip = null }) {
  const who = resolveActor(actor);
  await clientOrDb
    .query(
      `INSERT INTO website_activity_logs (actor_id, actor_name, actor_role, entity_type, entity_id, action, summary, metadata, ip_address)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        who.id,
        who.name,
        who.role,
        entityType,
        entityId ? String(entityId) : null,
        action,
        sanitizePlainText(summary || action),
        JSON.stringify(metadata || {}),
        ip || null,
      ]
    )
    .catch(() => {});
}

async function recordSeoRevision(
  clientOrDb,
  { targetType, pageSeoId = null, routePath = null, previousValues = null, newValues = null, summary = '', actor = null }
) {
  const who = resolveActor(actor);
  await clientOrDb.query(
    `INSERT INTO website_seo_revisions
     (target_type, page_seo_id, route_path, previous_values, new_values, change_summary, changed_by, changed_by_name)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      targetType,
      pageSeoId || null,
      routePath || null,
      previousValues ? JSON.stringify(previousValues) : null,
      newValues ? JSON.stringify(newValues) : null,
      sanitizePlainText(summary || 'SEO configuration updated'),
      who.id,
      who.name,
    ]
  );
}

async function resolveMediaAssetUrlIfPresent(clientOrDb, mediaAssetId, fallbackUrl) {
  if (!mediaAssetId) {
    return validateSafeUrlOrPath(fallbackUrl, 'Social image URL');
  }
  const mediaRes = await clientOrDb.query(
    `SELECT id, url, access_scope, is_deleted FROM media_assets WHERE id = $1 LIMIT 1`,
    [mediaAssetId]
  );
  const asset = mediaRes.rows[0];
  if (!asset || asset.is_deleted) {
    throw ApiError.badRequest('Selected Media Library image was not found or has been deleted.', 'MEDIA_ASSET_NOT_FOUND');
  }
  if (asset.access_scope === 'private') {
    throw ApiError.badRequest('Private media files cannot be used as public Open Graph/social images.', 'PRIVATE_MEDIA_FORBIDDEN');
  }
  return asset.url || fallbackUrl || null;
}

export class SeoService {
  // =========================================================================
  // 1. GLOBAL SEO SETTINGS & OVERVIEW
  // =========================================================================

  static async getGlobalSettings(clientOrDb = db) {
    const res = await clientOrDb.query(`SELECT * FROM website_seo_settings WHERE website_configuration_id = 'default' LIMIT 1`);
    if (res.rows[0]) return res.rows[0];
    const insertRes = await clientOrDb.query(
      `INSERT INTO website_seo_settings (website_configuration_id) VALUES ('default')
       ON CONFLICT (website_configuration_id) DO UPDATE SET website_configuration_id = 'default'
       RETURNING *`
    );
    return insertRes.rows[0];
  }

  static async updateGlobalSettings(payload, actor, ip = null) {
    const who = resolveActor(actor);
    return withTransaction(async (client) => {
      const current = await this.getGlobalSettings(client);

      assertNoScriptOrDangerousMarkup(payload.default_title, 'Default SEO title');
      assertNoScriptOrDangerousMarkup(payload.default_description, 'Default meta description');
      assertNoScriptOrDangerousMarkup(payload.default_keywords, 'Keywords');
      assertNoScriptOrDangerousMarkup(payload.robots_custom_rules, 'Robots custom rules');
      assertNoScriptOrDangerousMarkup(payload.structured_data_global, 'Global structured data');

      const baseUrl = payload.base_url !== undefined
        ? normalizeOriginUrl(payload.base_url, current.base_url)
        : current.base_url;

      const defaultTitle = payload.default_title !== undefined
        ? safePlainSlice(payload.default_title, 255) || current.default_title
        : current.default_title;
      const defaultDescription = payload.default_description !== undefined
        ? safePlainSlice(payload.default_description, 1000) || current.default_description
        : current.default_description;
      const brandName = payload.brand_name !== undefined
        ? safePlainSlice(payload.brand_name, 180)
        : current.brand_name;
      const defaultKeywords = payload.default_keywords !== undefined
        ? safePlainSlice(payload.default_keywords, 1000)
        : current.default_keywords;

      const defaultSocialImageId =
        payload.default_social_image_id !== undefined ? payload.default_social_image_id || null : current.default_social_image_id;
      const resolvedSocialImageUrl = await resolveMediaAssetUrlIfPresent(
        client,
        defaultSocialImageId,
        payload.default_social_image_url !== undefined ? payload.default_social_image_url : current.default_social_image_url
      );

      const faviconUrl =
        payload.favicon_url !== undefined ? validateSafeUrlOrPath(payload.favicon_url, 'Favicon URL') : current.favicon_url;

      const orgType =
        payload.organization_type && ALLOWED_SCHEMA_TYPES.has(payload.organization_type)
          ? payload.organization_type
          : current.organization_type || 'EducationalOrganization';

      const defaultRobots =
        payload.default_robots && typeof payload.default_robots === 'object'
          ? {
              index: payload.default_robots.index !== false,
              follow: payload.default_robots.follow !== false,
              maxSnippet: Number.isFinite(Number(payload.default_robots.maxSnippet))
                ? Number(payload.default_robots.maxSnippet)
                : -1,
              maxImagePreview: ['none', 'standard', 'large'].includes(payload.default_robots.maxImagePreview)
                ? payload.default_robots.maxImagePreview
                : 'large',
            }
          : current.default_robots;

      const disallowPaths = Array.isArray(payload.robots_disallow_paths)
        ? [...new Set(payload.robots_disallow_paths.map((p) => sanitizePlainText(String(p || '').trim())).filter(Boolean))]
        : current.robots_disallow_paths;

      // Safety: ensure sensitive portal prefixes always remain disallowed
      const safeDisallow = Array.isArray(disallowPaths) ? [...disallowPaths] : [];
      for (const critical of ['/admin', '/dashboard', '/api/', '/login']) {
        if (!safeDisallow.includes(critical)) safeDisallow.push(critical);
      }

      const structuredGlobal =
        payload.structured_data_global && typeof payload.structured_data_global === 'object'
          ? {
              enableOrganization: payload.structured_data_global.enableOrganization !== false,
              enableWebSite: payload.structured_data_global.enableWebSite !== false,
              enableBreadcrumb: payload.structured_data_global.enableBreadcrumb !== false,
              sameAs: Array.isArray(payload.structured_data_global.sameAs)
                ? payload.structured_data_global.sameAs
                    .map((s) => validateSafeUrlOrPath(s, 'Social profile URL'))
                    .filter((s) => Boolean(s && s.startsWith('http')))
                : current.structured_data_global?.sameAs || [],
            }
          : current.structured_data_global;

      const updatedRes = await client.query(
        `UPDATE website_seo_settings
         SET default_title = $1,
             default_description = $2,
             brand_name = $3,
             default_keywords = $4,
             base_url = $5,
             canonical_trailing_slash = $6,
             default_social_image_id = $7,
             default_social_image_url = $8,
             default_social_title = $9,
             default_social_description = $10,
             default_robots = $11,
             favicon_url = $12,
             organization_name = $13,
             organization_type = $14,
             public_email = $15,
             public_phone = $16,
             public_address = $17,
             default_language = $18,
             supported_languages = $19,
             robots_disallow_paths = $20,
             robots_custom_rules = $21,
             structured_data_global = $22,
             sitemap_auto_ping = $23,
             updated_by = $24,
             updated_by_name = $25,
             updated_at = CURRENT_TIMESTAMP
         WHERE website_configuration_id = 'default'
         RETURNING *`,
        [
          defaultTitle,
          defaultDescription,
          brandName,
          defaultKeywords,
          baseUrl,
          payload.canonical_trailing_slash !== undefined
            ? Boolean(payload.canonical_trailing_slash)
            : Boolean(current.canonical_trailing_slash),
          defaultSocialImageId,
          resolvedSocialImageUrl,
          payload.default_social_title !== undefined
            ? safePlainSlice(payload.default_social_title, 255)
            : current.default_social_title,
          payload.default_social_description !== undefined
            ? safePlainSlice(payload.default_social_description, 1000)
            : current.default_social_description,
          JSON.stringify(defaultRobots),
          faviconUrl,
          payload.organization_name !== undefined
            ? safePlainSlice(payload.organization_name, 200)
            : current.organization_name,
          orgType,
          payload.public_email !== undefined ? safePlainSlice(payload.public_email, 200) : current.public_email,
          payload.public_phone !== undefined ? safePlainSlice(payload.public_phone, 60) : current.public_phone,
          payload.public_address !== undefined ? safePlainSlice(payload.public_address, 1000) : current.public_address,
          payload.default_language ? safePlainSlice(payload.default_language, 20) : current.default_language || 'en',
          JSON.stringify(
            Array.isArray(payload.supported_languages) && payload.supported_languages.length
              ? payload.supported_languages.map((l) => sanitizePlainText(String(l)).slice(0, 20)).filter(Boolean)
              : current.supported_languages || ['en']
          ),
          JSON.stringify(safeDisallow),
          payload.robots_custom_rules !== undefined
            ? sanitizePlainText(payload.robots_custom_rules)
            : current.robots_custom_rules,
          JSON.stringify(structuredGlobal),
          payload.sitemap_auto_ping !== undefined ? Boolean(payload.sitemap_auto_ping) : Boolean(current.sitemap_auto_ping),
          who.id,
          who.name,
        ]
      );

      const updated = updatedRes.rows[0];

      // Keep college_settings synced for legacy CMS views cleanly
      await client.query(
        `UPDATE college_settings
         SET seo_default_title = $1,
             seo_default_description = $2,
             seo_keywords = $3,
             og_default_image_url = $4,
             robots_indexable = $5,
             favicon_url = COALESCE($6, favicon_url),
             updated_at = CURRENT_TIMESTAMP`,
        [
          updated.default_title,
          updated.default_description,
          updated.default_keywords,
          updated.default_social_image_url,
          defaultRobots.index !== false,
          updated.favicon_url,
        ]
      );

      await recordSeoRevision(client, {
        targetType: 'global',
        previousValues: current,
        newValues: updated,
        summary: payload.change_summary || 'Updated global SEO settings',
        actor,
      });

      await logSeoActivity(client, actor, {
        entityType: 'seo_global',
        entityId: 'default',
        action: 'SEO_GLOBAL_UPDATED',
        summary: `Updated global SEO defaults (${updated.base_url})`,
        metadata: { robotsIndex: defaultRobots.index !== false },
        ip,
      });

      await invalidateSeoCaches(client);

      const warnings = [];
      if (defaultRobots.index === false) {
        warnings.push('Warning: Global indexing is turned OFF (`noindex`). Search engines may drop public pages.');
      }
      if (/localhost|127\.0\.0\.1/i.test(updated.base_url)) {
        warnings.push('Warning: Canonical base URL currently points to a local development host.');
      }

      return { settings: updated, warnings };
    });
  }

  static async getOverview() {
    const [globalSettings, pageSeoRes, redirectsRes, latestAuditRes, gscRes, mediaAltRes, versions] = await Promise.all([
      this.getGlobalSettings(),
      db.query(`SELECT id, route_path, page_key, page_name, seo_title, meta_description, canonical_url, robots_directives, social_image_url, structured_data_type, sitemap_enabled, is_published, updated_at FROM website_page_seo ORDER BY route_path ASC`),
      db.query(`SELECT id, is_active, hit_count FROM website_redirects`),
      db.query(`SELECT * FROM website_seo_audit_runs ORDER BY started_at DESC LIMIT 1`),
      this.getSearchConsoleConnection(),
      db.query(`
        SELECT
          COUNT(*) FILTER (WHERE is_deleted = FALSE AND file_type = 'image')::int AS total_images,
          COUNT(*) FILTER (WHERE is_deleted = FALSE AND file_type = 'image' AND (alt_text IS NULL OR TRIM(alt_text) = ''))::int AS missing_alt_images
        FROM media_assets
      `),
      HomepageUpdateCacheService.getCacheVersions(),
    ]);

    const pages = pageSeoRes.rows;
    const totalPages = pages.length;
    const missingMeta = pages.filter((p) => !p.seo_title?.trim() || !p.meta_description?.trim()).length;
    const missingSocialImage = pages.filter((p) => !p.social_image_url && !globalSettings.default_social_image_url).length;
    const noindexPages = pages.filter((p) => p.robots_directives?.index === false).length;
    const sitemapIncluded = pages.filter((p) => p.sitemap_enabled && p.is_published && p.robots_directives?.index !== false).length;
    const activeRedirects = redirectsRes.rows.filter((r) => r.is_active).length;

    const latestAudit = latestAuditRes.rows[0] || null;
    let unresolvedAuditIssues = 0;
    if (latestAudit) {
      const cntRes = await db.query(
        `SELECT COUNT(*)::int AS cnt FROM website_seo_audit_issues WHERE audit_run_id = $1 AND resolved_at IS NULL`,
        [latestAudit.id]
      );
      unresolvedAuditIssues = cntRes.rows[0]?.cnt || 0;
    }

    return {
      globalSettings,
      stats: {
        totalTrackedPages: totalPages,
        pagesMissingMeta: missingMeta,
        pagesMissingSocialImage: missingSocialImage,
        noindexPagesCount: noindexPages,
        sitemapIncludedCount: sitemapIncluded,
        activeRedirectsCount: activeRedirects,
        totalRedirectsCount: redirectsRes.rows.length,
        totalImagesCount: mediaAltRes.rows[0]?.total_images || 0,
        imagesMissingAltCount: mediaAltRes.rows[0]?.missing_alt_images || 0,
        unresolvedAuditIssues,
      },
      latestAudit,
      searchConsole: gscRes,
      cacheVersions: versions,
    };
  }

  // =========================================================================
  // 2. PAGE SEO & SECTION/CONTENT SEO MANAGEMENT
  // =========================================================================

  static async listPageSeo({ search = '', status = 'all' } = {}) {
    const [seoRes, customPagesRes] = await Promise.all([
      db.query(`SELECT * FROM website_page_seo ORDER BY CASE WHEN route_path = '/' THEN 0 ELSE 1 END, route_path ASC`),
      db.query(
        `SELECT id, slug, title, seo_title, seo_description, seo_keywords, og_image_url, no_index, status
         FROM website_pages
         WHERE is_homepage = FALSE AND status IN ('PUBLISHED', 'DRAFT', 'SCHEDULED')
         ORDER BY updated_at DESC`
      ),
    ]);

    let items = seoRes.rows;
    const trackedRoutes = new Set(items.map((r) => r.route_path));

    // Surface CMS custom pages alongside tracked SEO routes cleanly
    for (const cp of customPagesRes.rows) {
      const routePath = normalizeRoutePath(`/pages/${cp.slug}`);
      if (!trackedRoutes.has(routePath)) {
        items.push({
          id: null,
          route_path: routePath,
          page_key: `custom_${cp.slug}`,
          page_name: cp.title,
          website_page_id: cp.id,
          seo_title: cp.seo_title || cp.title,
          meta_description: cp.seo_description || '',
          keywords: cp.seo_keywords || '',
          canonical_url: null,
          robots_directives: { index: !cp.no_index, follow: !cp.no_index },
          social_title: cp.seo_title || cp.title,
          social_description: cp.seo_description || '',
          social_image_url: cp.og_image_url || null,
          og_type: 'website',
          twitter_card: 'summary_large_image',
          structured_data_type: 'WebPage',
          structured_data_config: {},
          sitemap_enabled: cp.status === 'PUBLISHED' && !cp.no_index,
          sitemap_priority: 0.7,
          sitemap_changefreq: 'weekly',
          is_published: cp.status === 'PUBLISHED',
          is_unseeded_cms_page: true,
        });
      }
    }

    if (search) {
      const q = search.toLowerCase();
      items = items.filter(
        (p) =>
          p.route_path?.toLowerCase().includes(q) ||
          p.page_name?.toLowerCase().includes(q) ||
          p.seo_title?.toLowerCase().includes(q)
      );
    }

    if (status === 'missing_meta') {
      items = items.filter((p) => !p.seo_title?.trim() || !p.meta_description?.trim());
    } else if (status === 'noindex') {
      items = items.filter((p) => p.robots_directives?.index === false);
    } else if (status === 'sitemap') {
      items = items.filter((p) => p.sitemap_enabled);
    }

    return items;
  }

  static async getPageSeoByRoute(rawPath) {
    const cleanPath = normalizeRoutePath(rawPath);
    const res = await db.query(`SELECT * FROM website_page_seo WHERE route_path = $1 LIMIT 1`, [cleanPath]);
    return res.rows[0] || null;
  }

  static async upsertPageSeo(payload, actor, ip = null) {
    const who = resolveActor(actor);
    const routePath = normalizeRoutePath(payload.route_path);

    if (isPrivatePath(routePath)) {
      throw ApiError.badRequest(
        `Private portal routes (${routePath}) cannot be configured for search engine indexing.`,
        'PRIVATE_ROUTE_SEO_BLOCKED'
      );
    }

    assertNoScriptOrDangerousMarkup(payload.seo_title, 'SEO title');
    assertNoScriptOrDangerousMarkup(payload.meta_description, 'Meta description');
    assertNoScriptOrDangerousMarkup(payload.social_title, 'Social title');
    assertNoScriptOrDangerousMarkup(payload.social_description, 'Social description');
    assertNoScriptOrDangerousMarkup(payload.structured_data_config, 'Structured data config');

    return withTransaction(async (client) => {
      const existingRes = await client.query(`SELECT * FROM website_page_seo WHERE route_path = $1 LIMIT 1`, [routePath]);
      const existing = existingRes.rows[0] || null;

      const canonicalUrl =
        payload.canonical_url !== undefined
          ? validateSafeUrlOrPath(payload.canonical_url, 'Canonical URL')
          : existing?.canonical_url || null;

      if (canonicalUrl) {
        const dupRes = await client.query(
          `SELECT route_path FROM website_page_seo WHERE canonical_url = $1 AND route_path <> $2 LIMIT 1`,
          [canonicalUrl, routePath]
        );
        if (dupRes.rows[0] && payload.allow_duplicate_canonical !== true) {
          throw ApiError.conflict(
            `Canonical URL "${canonicalUrl}" is already assigned to route ${dupRes.rows[0].route_path}. Intentional cross-page canonical requires explicit override.`,
            'DUPLICATE_CANONICAL_CONFLICT'
          );
        }
      }

      const socialImageId =
        payload.social_image_id !== undefined ? payload.social_image_id || null : existing?.social_image_id || null;
      const socialImageUrl = await resolveMediaAssetUrlIfPresent(
        client,
        socialImageId,
        payload.social_image_url !== undefined ? payload.social_image_url : existing?.social_image_url || null
      );

      const ogType = payload.og_type && ALLOWED_OG_TYPES.has(payload.og_type) ? payload.og_type : existing?.og_type || 'website';
      const twitterCard =
        payload.twitter_card && ALLOWED_TWITTER_CARDS.has(payload.twitter_card)
          ? payload.twitter_card
          : existing?.twitter_card || 'summary_large_image';
      const structuredType =
        payload.structured_data_type && ALLOWED_SCHEMA_TYPES.has(payload.structured_data_type)
          ? payload.structured_data_type
          : existing?.structured_data_type || 'WebPage';
      const changefreq =
        payload.sitemap_changefreq && ALLOWED_CHANGEFREQ.has(payload.sitemap_changefreq)
          ? payload.sitemap_changefreq
          : existing?.sitemap_changefreq || 'weekly';

      const robotsDirectives =
        payload.robots_directives && typeof payload.robots_directives === 'object'
          ? {
              index: payload.robots_directives.index !== false,
              follow: payload.robots_directives.follow !== false,
              noarchive: Boolean(payload.robots_directives.noarchive),
            }
          : existing?.robots_directives || { index: true, follow: true };

      const sitemapPriorityRaw = Number(payload.sitemap_priority ?? existing?.sitemap_priority ?? 0.7);
      const sitemapPriority = Math.max(0.1, Math.min(1.0, Number.isFinite(sitemapPriorityRaw) ? sitemapPriorityRaw : 0.7));

      const seoTitle =
        payload.seo_title !== undefined ? safePlainSlice(payload.seo_title, 255) || '' : existing?.seo_title || '';
      const metaDescription =
        payload.meta_description !== undefined
          ? safePlainSlice(payload.meta_description, 1000) || ''
          : existing?.meta_description || '';
      const pageKey =
        payload.page_key ||
        existing?.page_key ||
        routePath.replace(/^\//, '').replace(/[^a-z0-9]+/gi, '_').toLowerCase() ||
        'homepage';
      const pageName = safePlainSlice(payload.page_name || existing?.page_name || routePath, 180) || routePath;

      const upsertRes = await client.query(
        `INSERT INTO website_page_seo (
           route_path, page_key, page_name, website_page_id, seo_title, meta_description, focus_keyword,
           keywords, canonical_url, robots_directives, social_title, social_description, social_image_id,
           social_image_url, social_image_settings, og_type, twitter_card, structured_data_type,
           structured_data_config, breadcrumb_config, sitemap_enabled, sitemap_priority,
           sitemap_changefreq, is_published, updated_by, updated_by_name
         )
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26)
         ON CONFLICT (route_path) DO UPDATE SET
           page_name = EXCLUDED.page_name,
           seo_title = EXCLUDED.seo_title,
           meta_description = EXCLUDED.meta_description,
           focus_keyword = EXCLUDED.focus_keyword,
           keywords = EXCLUDED.keywords,
           canonical_url = EXCLUDED.canonical_url,
           robots_directives = EXCLUDED.robots_directives,
           social_title = EXCLUDED.social_title,
           social_description = EXCLUDED.social_description,
           social_image_id = EXCLUDED.social_image_id,
           social_image_url = EXCLUDED.social_image_url,
           social_image_settings = EXCLUDED.social_image_settings,
           og_type = EXCLUDED.og_type,
           twitter_card = EXCLUDED.twitter_card,
           structured_data_type = EXCLUDED.structured_data_type,
           structured_data_config = EXCLUDED.structured_data_config,
           breadcrumb_config = EXCLUDED.breadcrumb_config,
           sitemap_enabled = EXCLUDED.sitemap_enabled,
           sitemap_priority = EXCLUDED.sitemap_priority,
           sitemap_changefreq = EXCLUDED.sitemap_changefreq,
           is_published = EXCLUDED.is_published,
           updated_by = EXCLUDED.updated_by,
           updated_by_name = EXCLUDED.updated_by_name,
           updated_at = CURRENT_TIMESTAMP
         RETURNING *`,
        [
          routePath,
          pageKey,
          pageName,
          payload.website_page_id || existing?.website_page_id || null,
          seoTitle,
          metaDescription,
          payload.focus_keyword !== undefined
            ? safePlainSlice(payload.focus_keyword, 160)
            : existing?.focus_keyword || null,
          payload.keywords !== undefined ? safePlainSlice(payload.keywords, 1000) : existing?.keywords || null,
          canonicalUrl,
          JSON.stringify(robotsDirectives),
          payload.social_title !== undefined
            ? safePlainSlice(payload.social_title, 255)
            : existing?.social_title || seoTitle || null,
          payload.social_description !== undefined
            ? safePlainSlice(payload.social_description, 1000)
            : existing?.social_description || metaDescription || null,
          socialImageId,
          socialImageUrl,
          JSON.stringify(payload.social_image_settings || existing?.social_image_settings || {}),
          ogType,
          twitterCard,
          structuredType,
          JSON.stringify(payload.structured_data_config || existing?.structured_data_config || {}),
          JSON.stringify(
            Array.isArray(payload.breadcrumb_config)
              ? payload.breadcrumb_config
              : existing?.breadcrumb_config || []
          ),
          payload.sitemap_enabled !== undefined ? Boolean(payload.sitemap_enabled) : existing?.sitemap_enabled ?? true,
          sitemapPriority,
          changefreq,
          payload.is_published !== undefined ? Boolean(payload.is_published) : existing?.is_published ?? true,
          who.id,
          who.name,
        ]
      );

      const saved = upsertRes.rows[0];

      // Sync custom website_pages row if linked
      if (saved.website_page_id) {
        await client
          .query(
            `UPDATE website_pages
             SET seo_title = $1, seo_description = $2, seo_keywords = $3, og_image_url = $4, no_index = $5
             WHERE id = $6`,
            [
              saved.seo_title,
              saved.meta_description,
              saved.keywords,
              saved.social_image_url,
              robotsDirectives.index === false,
              saved.website_page_id,
            ]
          )
          .catch(() => {});
      }

      await recordSeoRevision(client, {
        targetType: 'page',
        pageSeoId: saved.id,
        routePath: saved.route_path,
        previousValues: existing,
        newValues: saved,
        summary: payload.change_summary || `Updated SEO metadata for ${saved.route_path}`,
        actor,
      });

      await logSeoActivity(client, actor, {
        entityType: 'seo_page',
        entityId: saved.id,
        action: 'SEO_PAGE_SAVED',
        summary: `Updated SEO metadata for ${saved.route_path} (${saved.page_name})`,
        metadata: { routePath: saved.route_path, indexable: robotsDirectives.index !== false },
        ip,
      });

      await invalidateSeoCaches(client);

      const warnings = [];
      if ((routePath === '/' || routePath === '/admissions') && robotsDirectives.index === false) {
        warnings.push(`Critical Notice: ${routePath} is now set to noindex. Visitors cannot find this core page via search engines.`);
      }
      if (seoTitle.length > 65) {
        warnings.push(`Guidance: Title length is ${seoTitle.length} chars (recommended <= 60-65 chars to reduce truncation).`);
      }
      if (metaDescription.length > 165) {
        warnings.push(`Guidance: Meta description length is ${metaDescription.length} chars (recommended <= 155-165 chars).`);
      }
      if (/localhost|127\.0\.0\.1|vercel\.app/i.test(canonicalUrl || '') && /localhost|127\.0\.0\.1/i.test(canonicalUrl || '')) {
        warnings.push('Warning: Canonical URL contains localhost/loopback host.');
      }

      return { pageSeo: saved, warnings };
    });
  }

  static async getSectionAndContentSeo() {
    const [sectionsRes, branchesRes, mediaMissingAltRes, albumsRes, publicationsRes] = await Promise.all([
      db.query(`SELECT id, section_key, display_name, heading, subheading, is_visible, status FROM homepage_section_settings ORDER BY display_order ASC`),
      db.query(`SELECT id, name, display_name, code, public_slug, seo_title, seo_description, public_summary, show_on_website FROM branches WHERE is_deleted = FALSE ORDER BY display_order ASC, name ASC`),
      db.query(`SELECT id, title, category, url, alt_text, caption, width, height FROM media_assets WHERE is_deleted = FALSE AND file_type = 'image' ORDER BY CASE WHEN alt_text IS NULL OR TRIM(alt_text) = '' THEN 0 ELSE 1 END, updated_at DESC LIMIT 60`),
      db.query(`SELECT id, title, slug, description, cover_image_url, status FROM website_gallery_albums ORDER BY updated_at DESC LIMIT 30`),
      db.query(`SELECT id, title, slug, content_type, summary, featured_image_url, status FROM college_publications ORDER BY updated_at DESC LIMIT 30`),
    ]);

    return {
      homepageSections: sectionsRes.rows,
      branches: branchesRes.rows,
      mediaImages: mediaMissingAltRes.rows,
      galleryAlbums: albumsRes.rows,
      publications: publicationsRes.rows,
    };
  }

  static async updateEntitySeo(payload, actor, ip = null) {
    const { entity_type, entity_id } = payload;
    assertNoScriptOrDangerousMarkup(payload.seo_title, 'SEO title');
    assertNoScriptOrDangerousMarkup(payload.seo_description, 'SEO description');
    assertNoScriptOrDangerousMarkup(payload.alt_text, 'Alt text');

    if (entity_type === 'branch') {
      const res = await db.query(
        `UPDATE branches
         SET seo_title = COALESCE($1, seo_title),
             seo_description = COALESCE($2, seo_description),
             public_summary = COALESCE($3, public_summary),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $4 AND is_deleted = FALSE
         RETURNING id, name, public_slug, seo_title, seo_description, public_summary`,
        [
          payload.seo_title !== undefined ? sanitizePlainText(payload.seo_title).slice(0, 255) : null,
          payload.seo_description !== undefined ? sanitizePlainText(payload.seo_description).slice(0, 1000) : null,
          payload.public_summary !== undefined ? sanitizePlainText(payload.public_summary).slice(0, 1000) : null,
          entity_id,
        ]
      );
      if (!res.rows[0]) throw ApiError.notFound('Academic branch not found.');
      await invalidateSeoCaches();
      await logSeoActivity(db, actor, {
        entityType: 'seo_branch',
        entityId: entity_id,
        action: 'SEO_BRANCH_UPDATED',
        summary: `Updated branch SEO metadata for ${res.rows[0].name}`,
        ip,
      });
      return res.rows[0];
    }

    if (entity_type === 'media_alt') {
      const res = await db.query(
        `UPDATE media_assets
         SET alt_text = $1,
             caption = COALESCE($2, caption),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $3 AND is_deleted = FALSE
         RETURNING id, title, url, alt_text, caption`,
        [
          sanitizePlainText(payload.alt_text || '').slice(0, 300),
          payload.caption !== undefined ? sanitizePlainText(payload.caption).slice(0, 500) : null,
          entity_id,
        ]
      );
      if (!res.rows[0]) throw ApiError.notFound('Media asset not found.');
      await invalidateSeoCaches();
      await logSeoActivity(db, actor, {
        entityType: 'seo_media_alt',
        entityId: entity_id,
        action: 'SEO_ALT_TEXT_UPDATED',
        summary: `Updated alt text for media "${res.rows[0].title}"`,
        ip,
      });
      return res.rows[0];
    }

    throw ApiError.badRequest('Unsupported entity_type. Use "branch" or "media_alt".');
  }

  // =========================================================================
  // 3. REDIRECT MANAGEMENT (LOOP & CHAIN SAFE)
  // =========================================================================

  static async listRedirects() {
    const res = await db.query(`SELECT * FROM website_redirects ORDER BY created_at DESC`);
    return res.rows;
  }

  static async _assertNoRedirectLoop(clientOrDb, fromPath, toPath, ignoreId = null) {
    const normalizedFrom = normalizeRoutePath(fromPath);
    const cleanTo = String(toPath || '').trim();
    if (!cleanTo) throw ApiError.badRequest('Destination path or URL is required.');
    if (/^(?:javascript|vbscript|data):/i.test(cleanTo)) {
      throw ApiError.badRequest('Redirect destination contains unsafe URL scheme.', 'UNSAFE_REDIRECT_BLOCKED');
    }

    // Only internal paths participate in loop graph traversal
    if (!cleanTo.startsWith('/')) return;

    const normalizedTo = normalizeRoutePath(cleanTo);
    if (normalizedFrom.toLowerCase() === normalizedTo.toLowerCase()) {
      throw ApiError.badRequest(`Self-redirect loop blocked: "${normalizedFrom}" cannot redirect to itself.`, 'REDIRECT_LOOP_DETECTED');
    }

    const allRes = await clientOrDb.query(`SELECT id, from_path, to_path FROM website_redirects WHERE is_active = TRUE`);
    const nextMap = new Map();
    for (const row of allRes.rows) {
      if (ignoreId && String(row.id) === String(ignoreId)) continue;
      nextMap.set(normalizeRoutePath(row.from_path).toLowerCase(), row.to_path);
    }
    nextMap.set(normalizedFrom.toLowerCase(), normalizedTo);

    const visited = new Set([normalizedFrom.toLowerCase()]);
    let cursor = normalizedTo;
    let hops = 0;

    while (cursor && cursor.startsWith('/')) {
      const key = normalizeRoutePath(cursor).toLowerCase();
      if (visited.has(key)) {
        throw ApiError.badRequest(
          `Circular redirect loop detected: ${normalizedFrom} -> ${normalizedTo} cycles back cleanly to ${cursor}.`,
          'REDIRECT_LOOP_DETECTED'
        );
      }
      visited.add(key);
      hops += 1;
      if (hops > 4) {
        throw ApiError.badRequest('Redirect chain exceeds safe maximum depth (4 hops). Point directly to final destination.', 'REDIRECT_CHAIN_TOO_DEEP');
      }
      cursor = nextMap.get(key) || null;
    }
  }

  static async createRedirect(payload, actor, ip = null) {
    const who = resolveActor(actor);
    const fromPath = normalizeRoutePath(payload.from_path);
    const toPath = validateSafeUrlOrPath(payload.to_path, 'Redirect target');
    const statusCode = [301, 302, 307, 308].includes(Number(payload.status_code)) ? Number(payload.status_code) : 301;

    if (fromPath === '/') {
      throw ApiError.badRequest('Homepage "/" cannot be redirected globally.', 'HOMEPAGE_REDIRECT_BLOCKED');
    }

    return withTransaction(async (client) => {
      await this._assertNoRedirectLoop(client, fromPath, toPath);
      const res = await client.query(
        `INSERT INTO website_redirects (from_path, to_path, status_code, is_active, notes, created_by, updated_by)
         VALUES ($1, $2, $3, $4, $5, $6, $6)
         ON CONFLICT (from_path) DO UPDATE SET
           to_path = EXCLUDED.to_path,
           status_code = EXCLUDED.status_code,
           is_active = EXCLUDED.is_active,
           notes = EXCLUDED.notes,
           updated_by = EXCLUDED.updated_by,
           updated_at = CURRENT_TIMESTAMP
         RETURNING *`,
        [fromPath, toPath, statusCode, payload.is_active !== false, sanitizePlainText(payload.notes || ''), who.id]
      );

      await recordSeoRevision(client, {
        targetType: 'redirect',
        routePath: fromPath,
        newValues: res.rows[0],
        summary: `Configured ${statusCode} redirect ${fromPath} -> ${toPath}`,
        actor,
      });

      await logSeoActivity(client, actor, {
        entityType: 'seo_redirect',
        entityId: res.rows[0].id,
        action: 'SEO_REDIRECT_SAVED',
        summary: `Redirect ${fromPath} -> ${toPath} (${statusCode})`,
        ip,
      });

      await invalidateSeoCaches(client);
      return res.rows[0];
    });
  }

  static async updateRedirect(id, payload, actor, ip = null) {
    const who = resolveActor(actor);
    return withTransaction(async (client) => {
      const existingRes = await client.query(`SELECT * FROM website_redirects WHERE id = $1 LIMIT 1`, [id]);
      const existing = existingRes.rows[0];
      if (!existing) throw ApiError.notFound('Redirect rule not found.');

      const fromPath = payload.from_path !== undefined ? normalizeRoutePath(payload.from_path) : existing.from_path;
      const toPath = payload.to_path !== undefined ? validateSafeUrlOrPath(payload.to_path, 'Redirect target') : existing.to_path;
      const statusCode = payload.status_code !== undefined && [301, 302, 307, 308].includes(Number(payload.status_code))
        ? Number(payload.status_code)
        : existing.status_code;
      const isActive = payload.is_active !== undefined ? Boolean(payload.is_active) : existing.is_active;

      if (isActive) {
        await this._assertNoRedirectLoop(client, fromPath, toPath, id);
      }

      const res = await client.query(
        `UPDATE website_redirects
         SET from_path = $1, to_path = $2, status_code = $3, is_active = $4, notes = $5, updated_by = $6, updated_at = CURRENT_TIMESTAMP
         WHERE id = $7
         RETURNING *`,
        [fromPath, toPath, statusCode, isActive, payload.notes !== undefined ? sanitizePlainText(payload.notes) : existing.notes, who.id, id]
      );

      await invalidateSeoCaches(client);
      return res.rows[0];
    });
  }

  static async deleteRedirect(id, actor, ip = null) {
    const res = await db.query(`DELETE FROM website_redirects WHERE id = $1 RETURNING *`, [id]);
    if (!res.rows[0]) throw ApiError.notFound('Redirect rule not found.');
    await invalidateSeoCaches();
    await logSeoActivity(db, actor, {
      entityType: 'seo_redirect',
      entityId: id,
      action: 'SEO_REDIRECT_DELETED',
      summary: `Deleted redirect ${res.rows[0].from_path}`,
      ip,
    });
    return { deleted: true, redirect: res.rows[0] };
  }

  // =========================================================================
  // 4. DYNAMIC METADATA, JSON-LD, SITEMAP, ROBOTS & CRAWLER HTML ENGINE
  // =========================================================================

  static buildJsonLdSchemas({ globalSettings, pageSeo, routePath, origin, resolvedTitle, resolvedDescription, resolvedImage, breadcrumbs }) {
    const schemas = [];
    const globalFlags = globalSettings.structured_data_global || {};

    if (globalFlags.enableOrganization !== false) {
      const org = {
        '@context': 'https://schema.org',
        '@type': globalSettings.organization_type || 'EducationalOrganization',
        name: sanitizePlainText(globalSettings.organization_name || globalSettings.brand_name || 'Apex Intermediate & Junior College'),
        url: origin,
      };
      if (resolvedImage) org.logo = resolvedImage;
      if (globalSettings.public_email) org.email = sanitizePlainText(globalSettings.public_email);
      if (globalSettings.public_phone) org.telephone = sanitizePlainText(globalSettings.public_phone);
      if (globalSettings.public_address) {
        org.address = {
          '@type': 'PostalAddress',
          streetAddress: sanitizePlainText(globalSettings.public_address),
        };
      }
      if (Array.isArray(globalFlags.sameAs) && globalFlags.sameAs.length) {
        org.sameAs = globalFlags.sameAs;
      }
      schemas.push(org);
    }

    if (routePath === '/' && globalFlags.enableWebSite !== false) {
      schemas.push({
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: sanitizePlainText(globalSettings.brand_name || globalSettings.organization_name || 'Apex Intermediate & Junior College'),
        url: origin,
      });
    }

    const schemaType = pageSeo?.structured_data_type && ALLOWED_SCHEMA_TYPES.has(pageSeo.structured_data_type)
      ? pageSeo.structured_data_type
      : 'WebPage';

    const cfg = pageSeo?.structured_data_config && typeof pageSeo.structured_data_config === 'object'
      ? pageSeo.structured_data_config
      : {};

    const primaryNode = {
      '@context': 'https://schema.org',
      '@type': schemaType,
      name: sanitizePlainText(resolvedTitle),
      description: sanitizePlainText(resolvedDescription),
      url: sanitizeAbsoluteUrl(pageSeo?.canonical_url || routePath, origin),
    };

    if (resolvedImage) primaryNode.image = resolvedImage;
    if (schemaType === 'Article') {
      primaryNode.headline = sanitizePlainText(cfg.headline || resolvedTitle);
      if (cfg.datePublished) primaryNode.datePublished = sanitizePlainText(cfg.datePublished);
      if (cfg.dateModified) primaryNode.dateModified = sanitizePlainText(cfg.dateModified);
      primaryNode.author = {
        '@type': 'Organization',
        name: sanitizePlainText(cfg.authorName || globalSettings.brand_name || 'College Editorial Desk'),
      };
    } else if (schemaType === 'Event') {
      if (cfg.startDate) primaryNode.startDate = sanitizePlainText(cfg.startDate);
      if (cfg.endDate) primaryNode.endDate = sanitizePlainText(cfg.endDate);
      primaryNode.location = {
        '@type': 'Place',
        name: sanitizePlainText(cfg.locationName || globalSettings.brand_name || 'College Campus'),
        address: sanitizePlainText(globalSettings.public_address || 'Campus Main Block'),
      };
    } else if (schemaType === 'Course') {
      primaryNode.provider = {
        '@type': 'EducationalOrganization',
        name: sanitizePlainText(globalSettings.organization_name || globalSettings.brand_name || 'Apex Intermediate & Junior College'),
      };
    }

    schemas.push(primaryNode);

    if (globalFlags.enableBreadcrumb !== false && Array.isArray(breadcrumbs) && breadcrumbs.length > 0) {
      schemas.push({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: breadcrumbs.map((b, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: sanitizePlainText(b.name),
          item: sanitizeAbsoluteUrl(b.path || b.item, origin),
        })),
      });
    }

    return schemas;
  }

  static async resolvePublicPageMetadata(rawPath = '/', requestOrigin = null) {
    const cleanPath = normalizeRoutePath(rawPath);
    const cacheKey = `public:seo:meta:${cleanPath}`;

    return cache.wrap(cacheKey, 20_000, async () => {
      const globalSettings = await this.getGlobalSettings();
      const origin = normalizeOriginUrl(globalSettings.base_url || requestOrigin || 'https://inter-i-ii.vercel.app');

      // Enforce hard indexing wall for private portals/auth/API routes
      if (isPrivatePath(cleanPath)) {
        return {
          routePath: cleanPath,
          isPrivate: true,
          title: `${cleanPath.startsWith('/admin') ? 'Admin Portal' : cleanPath.startsWith('/dashboard') ? 'Student & Parent Portal' : 'Portal Login'} | ${globalSettings.brand_name || 'College Portal'}`,
          description: 'Authenticated college portal area.',
          robots: 'noindex, nofollow',
          canonicalUrl: null,
          keywords: '',
          og: { type: 'website', title: 'Authenticated Portal', description: 'Private portal access', url: null, image: null, siteName: globalSettings.brand_name },
          twitter: { card: 'summary', title: 'Authenticated Portal', description: 'Private portal access', image: null },
          jsonLd: [],
          breadcrumbs: [],
          seoVersion: Number(globalSettings.id ? 1 : 1),
        };
      }

      // 1. Check direct website_page_seo row
      let pageSeo = await this.getPageSeoByRoute(cleanPath);
      let dynamicData = null;

      // 2. Dynamic entity lookup if no explicit override matches sub-routes
      if (!pageSeo && cleanPath.startsWith('/pages/')) {
        const slug = decodeURIComponent(cleanPath.slice('/pages/'.length));
        const res = await db.query(
          `SELECT id, title, summary, seo_title, seo_description, seo_keywords, og_image_url, no_index, updated_at
           FROM website_pages WHERE slug = $1 AND status = 'PUBLISHED' LIMIT 1`,
          [slug]
        );
        if (res.rows[0]) {
          const p = res.rows[0];
          dynamicData = {
            page_name: p.title,
            seo_title: p.seo_title || `${p.title} | ${globalSettings.brand_name}`,
            meta_description: p.seo_description || p.summary || globalSettings.default_description,
            keywords: p.seo_keywords || globalSettings.default_keywords,
            social_image_url: p.og_image_url || null,
            robots_directives: { index: !p.no_index, follow: !p.no_index },
            structured_data_type: 'WebPage',
          };
        }
      } else if (!pageSeo && cleanPath.startsWith('/academics/branches/')) {
        const slug = decodeURIComponent(cleanPath.slice('/academics/branches/'.length));
        const res = await db.query(
          `SELECT id, name, display_name, public_summary, description, seo_title, seo_description
           FROM branches WHERE (public_slug = $1 OR LOWER(code) = LOWER($1)) AND is_deleted = FALSE AND show_on_website = TRUE LIMIT 1`,
          [slug]
        );
        if (res.rows[0]) {
          const b = res.rows[0];
          const bName = b.display_name || b.name;
          dynamicData = {
            page_name: bName,
            seo_title: b.seo_title || `${bName} Intermediate Stream | ${globalSettings.brand_name}`,
            meta_description: b.seo_description || b.public_summary || b.description || globalSettings.default_description,
            structured_data_type: 'Course',
          };
        }
      } else if (!pageSeo && (cleanPath.startsWith('/news/') || cleanPath.startsWith('/events/'))) {
        const isEvent = cleanPath.startsWith('/events/');
        const slug = decodeURIComponent(cleanPath.slice(isEvent ? '/events/'.length : '/news/'.length));
        const res = await db.query(
          `SELECT id, title, summary, featured_image_url, publish_at, updated_at
           FROM college_publications WHERE slug = $1 AND status = 'published' LIMIT 1`,
          [slug]
        );
        if (res.rows[0]) {
          const pub = res.rows[0];
          dynamicData = {
            page_name: pub.title,
            seo_title: `${pub.title} | ${globalSettings.brand_name}`,
            meta_description: pub.summary || globalSettings.default_description,
            social_image_url: pub.featured_image_url || null,
            og_type: 'article',
            structured_data_type: isEvent ? 'Event' : 'Article',
            structured_data_config: {
              headline: pub.title,
              datePublished: pub.publish_at || pub.updated_at,
              dateModified: pub.updated_at,
              startDate: isEvent ? pub.publish_at : undefined,
            },
          };
        }
      } else if (!pageSeo && cleanPath.startsWith('/gallery/')) {
        const slug = decodeURIComponent(cleanPath.slice('/gallery/'.length));
        const res = await db.query(
          `SELECT id, title, description, cover_image_url FROM website_gallery_albums WHERE slug = $1 AND status = 'published' LIMIT 1`,
          [slug]
        );
        if (res.rows[0]) {
          const alb = res.rows[0];
          dynamicData = {
            page_name: alb.title,
            seo_title: `${alb.title} Gallery | ${globalSettings.brand_name}`,
            meta_description: alb.description || globalSettings.default_description,
            social_image_url: alb.cover_image_url || null,
            structured_data_type: 'ImageObject',
          };
        }
      }

      const effective = pageSeo || dynamicData || {};
      const resolvedTitle = sanitizePlainText(effective.seo_title || globalSettings.default_title);
      const resolvedDescription = sanitizePlainText(effective.meta_description || globalSettings.default_description);
      const resolvedSocialTitle = sanitizePlainText(effective.social_title || resolvedTitle);
      const resolvedSocialDesc = sanitizePlainText(effective.social_description || resolvedDescription);
      const resolvedImage = sanitizeAbsoluteUrl(
        effective.social_image_url || globalSettings.default_social_image_url || '/vite.svg',
        origin
      );

      let canonicalUrl = effective.canonical_url
        ? sanitizeAbsoluteUrl(effective.canonical_url, origin)
        : sanitizeAbsoluteUrl(cleanPath, origin);
      if (globalSettings.canonical_trailing_slash && canonicalUrl && !canonicalUrl.endsWith('/')) {
        canonicalUrl = `${canonicalUrl}/`;
      }

      const globalAllowIndex = globalSettings.default_robots?.index !== false;
      const directives = {
        ...(globalSettings.default_robots || {}),
        ...(effective.robots_directives || {}),
        index: globalAllowIndex && (effective.robots_directives?.index !== false),
        follow: (globalSettings.default_robots?.follow !== false) && (effective.robots_directives?.follow !== false),
      };

      const breadcrumbs = Array.isArray(effective.breadcrumb_config) && effective.breadcrumb_config.length
        ? effective.breadcrumb_config
        : cleanPath === '/'
        ? [{ name: 'Home', path: '/' }]
        : [
            { name: 'Home', path: '/' },
            { name: effective.page_name || cleanPath.split('/').filter(Boolean).pop() || 'Page', path: cleanPath },
          ];

      const jsonLd = this.buildJsonLdSchemas({
        globalSettings,
        pageSeo: effective,
        routePath: cleanPath,
        origin,
        resolvedTitle,
        resolvedDescription,
        resolvedImage,
        breadcrumbs,
      });

      return {
        routePath: cleanPath,
        isPrivate: false,
        pageName: effective.page_name || resolvedTitle,
        title: resolvedTitle,
        description: resolvedDescription,
        keywords: sanitizePlainText(effective.keywords || globalSettings.default_keywords || ''),
        robots: formatRobotsHeader(directives, false),
        robotsDirectives: directives,
        canonicalUrl,
        language: globalSettings.default_language || 'en',
        faviconUrl: sanitizeAbsoluteUrl(globalSettings.favicon_url, origin),
        og: {
          type: effective.og_type || 'website',
          title: resolvedSocialTitle,
          description: resolvedSocialDesc,
          url: canonicalUrl,
          image: resolvedImage,
          siteName: sanitizePlainText(globalSettings.brand_name || globalSettings.organization_name || 'Apex College'),
        },
        twitter: {
          card: effective.twitter_card || 'summary_large_image',
          title: resolvedSocialTitle,
          description: resolvedSocialDesc,
          image: resolvedImage,
        },
        jsonLd,
        breadcrumbs,
        verificationMetaTag: null,
      };
    });
  }

  static async renderCrawlerHtml(rawPath = '/', requestOrigin = null) {
    const meta = await this.resolvePublicPageMetadata(rawPath, requestOrigin);
    const jsonLdScripts = (meta.jsonLd || [])
      .map((schema) => `<script type="application/ld+json">${JSON.stringify(schema).replace(/</g, '\\u003c')}</script>`)
      .join('\n  ');

    return `<!doctype html>
<html lang="${escapeHtmlAttr(meta.language || 'en')}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtmlAttr(meta.title)}</title>
  <meta name="description" content="${escapeHtmlAttr(meta.description)}" />
  ${meta.keywords ? `<meta name="keywords" content="${escapeHtmlAttr(meta.keywords)}" />` : ''}
  <meta name="robots" content="${escapeHtmlAttr(meta.robots)}" />
  ${meta.canonicalUrl ? `<link rel="canonical" href="${escapeHtmlAttr(meta.canonicalUrl)}" />` : ''}
  <meta property="og:type" content="${escapeHtmlAttr(meta.og?.type || 'website')}" />
  <meta property="og:title" content="${escapeHtmlAttr(meta.og?.title || meta.title)}" />
  <meta property="og:description" content="${escapeHtmlAttr(meta.og?.description || meta.description)}" />
  ${meta.og?.url ? `<meta property="og:url" content="${escapeHtmlAttr(meta.og.url)}" />` : ''}
  ${meta.og?.image ? `<meta property="og:image" content="${escapeHtmlAttr(meta.og.image)}" />` : ''}
  ${meta.og?.siteName ? `<meta property="og:site_name" content="${escapeHtmlAttr(meta.og.siteName)}" />` : ''}
  <meta name="twitter:card" content="${escapeHtmlAttr(meta.twitter?.card || 'summary_large_image')}" />
  <meta name="twitter:title" content="${escapeHtmlAttr(meta.twitter?.title || meta.title)}" />
  <meta name="twitter:description" content="${escapeHtmlAttr(meta.twitter?.description || meta.description)}" />
  ${meta.twitter?.image ? `<meta name="twitter:image" content="${escapeHtmlAttr(meta.twitter.image)}" />` : ''}
  ${jsonLdScripts}
</head>
<body>
  <main>
    <h1>${escapeHtmlAttr(meta.title)}</h1>
    <p>${escapeHtmlAttr(meta.description)}</p>
    ${meta.canonicalUrl ? `<p><a href="${escapeHtmlAttr(meta.canonicalUrl)}">Open interactive portal page</a></p>` : ''}
  </main>
</body>
</html>`;
  }

  static async generateSitemapXml(requestOrigin = null) {
    const globalSettings = await this.getGlobalSettings();
    const origin = normalizeOriginUrl(globalSettings.base_url || requestOrigin || 'https://inter-i-ii.vercel.app');
    const cacheKey = `public:sitemap:${origin}`;

    return cache.wrap(cacheKey, 60_000, async () => {
      const [pageSeoRes, customPagesRes, branchesRes, pubsRes, albumsRes] = await Promise.all([
        db.query(`
          SELECT route_path, sitemap_priority, sitemap_changefreq, robots_directives, updated_at
          FROM website_page_seo
          WHERE sitemap_enabled = TRUE AND is_published = TRUE
          ORDER BY sitemap_priority DESC, route_path ASC
        `),
        db.query(`
          SELECT slug, updated_at FROM website_pages
          WHERE status = 'PUBLISHED' AND no_index = FALSE AND is_homepage = FALSE
            AND (publish_at IS NULL OR publish_at <= NOW())
          ORDER BY updated_at DESC
        `),
        db.query(`
          SELECT code, public_slug, updated_at FROM branches
          WHERE is_deleted = FALSE AND is_active = TRUE AND show_on_website = TRUE
          ORDER BY display_order ASC
        `),
        db.query(`
          SELECT slug, content_type, updated_at FROM college_publications
          WHERE status = 'published' AND content_type IN ('news', 'event')
          ORDER BY updated_at DESC LIMIT 120
        `),
        db.query(`SELECT slug, updated_at FROM website_gallery_albums WHERE status = 'published' ORDER BY updated_at DESC LIMIT 60`),
      ]);

      const urls = [];
      const seen = new Set();
      const pushUrl = (pathSuffix, lastmod, changefreq = 'weekly', priority = '0.7') => {
        const cleanSuffix = normalizeRoutePath(pathSuffix);
        if (isPrivatePath(cleanSuffix)) return;
        const loc = `${origin}${cleanSuffix === '/' ? '/' : cleanSuffix}`;
        if (seen.has(loc)) return;
        seen.add(loc);
        urls.push({ loc, lastmod, changefreq, priority });
      };

      for (const row of pageSeoRes.rows) {
        if (row.robots_directives?.index === false) continue;
        pushUrl(
          row.route_path,
          row.updated_at?.toISOString?.(),
          row.sitemap_changefreq || 'weekly',
          Number(row.sitemap_priority || 0.7).toFixed(1)
        );
      }

      for (const cp of customPagesRes.rows) {
        pushUrl(`/pages/${encodeURIComponent(cp.slug)}`, cp.updated_at?.toISOString?.(), 'weekly', '0.7');
      }

      for (const b of branchesRes.rows) {
        const slug = b.public_slug || b.code;
        if (slug) pushUrl(`/academics/branches/${encodeURIComponent(slug)}`, b.updated_at?.toISOString?.(), 'monthly', '0.8');
      }

      for (const pub of pubsRes.rows) {
        const prefix = pub.content_type === 'event' ? '/events' : '/news';
        pushUrl(`${prefix}/${encodeURIComponent(pub.slug)}`, pub.updated_at?.toISOString?.(), 'weekly', '0.6');
      }

      for (const a of albumsRes.rows) {
        pushUrl(`/gallery/${encodeURIComponent(a.slug)}`, a.updated_at?.toISOString?.(), 'monthly', '0.6');
      }

      const entries = urls
        .map(
          (u) =>
            `  <url>\n    <loc>${escapeXml(u.loc)}</loc>${u.lastmod ? `\n    <lastmod>${escapeXml(u.lastmod)}</lastmod>` : ''}\n    <changefreq>${escapeXml(u.changefreq)}</changefreq>\n    <priority>${escapeXml(u.priority)}</priority>\n  </url>`
        )
        .join('\n');

      return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>`;
    });
  }

  static async generateRobotsTxt(requestOrigin = null) {
    const [globalSettings, legacyRes, noindexRes] = await Promise.all([
      this.getGlobalSettings(),
      db.query(`SELECT robots_indexable FROM college_settings ORDER BY id ASC LIMIT 1`),
      db.query(`SELECT route_path FROM website_page_seo WHERE (robots_directives->>'index')::boolean = FALSE`),
    ]);

    const origin = normalizeOriginUrl(globalSettings.base_url || requestOrigin || 'https://inter-i-ii.vercel.app');
    const allow = globalSettings.default_robots?.index !== false && legacyRes.rows[0]?.robots_indexable !== false;

    if (!allow) {
      return `User-agent: *\nDisallow: /\n# Global search indexing disabled via Website SEO Settings\n`;
    }

    const disallow = new Set(['/admin', '/dashboard', '/api/', '/login', '/portal']);
    if (Array.isArray(globalSettings.robots_disallow_paths)) {
      for (const p of globalSettings.robots_disallow_paths) {
        if (p && typeof p === 'string') disallow.add(p.trim());
      }
    }
    for (const r of noindexRes.rows) {
      if (r.route_path && r.route_path !== '/') disallow.add(r.route_path);
    }

    const lines = ['User-agent: *', 'Allow: /'];
    for (const d of disallow) {
      lines.push(`Disallow: ${d}`);
    }
    if (globalSettings.robots_custom_rules) {
      lines.push('');
      lines.push(globalSettings.robots_custom_rules.trim());
    }
    lines.push(`Sitemap: ${origin}/api/v1/public/sitemap.xml`);
    lines.push('');
    return lines.join('\n');
  }

  // =========================================================================
  // 5. TECHNICAL SEO AUDIT & BROKEN LINK MONITOR (REAL DB CHECKS ONLY)
  // =========================================================================

  static async runSeoAudit(actor = null, ip = null) {
    const who = resolveActor(actor);
    const globalSettings = await this.getGlobalSettings();
    const [pagesRes, mediaRes, redirectsRes, homepageSectionsRes] = await Promise.all([
      db.query(`SELECT * FROM website_page_seo ORDER BY route_path ASC`),
      db.query(`SELECT id, title, url, storage_key, storage_provider, alt_text, width, height FROM media_assets WHERE is_deleted = FALSE AND file_type = 'image'`),
      db.query(`SELECT * FROM website_redirects`),
      db.query(`SELECT section_key, display_name, section_config, is_visible FROM homepage_section_settings WHERE is_visible = TRUE`),
    ]);

    const pages = pagesRes.rows;
    const issues = [];
    let checksPassed = 0;

    // 1. Check Global Indexability & Canonical Base URL
    if (globalSettings.default_robots?.index === false) {
      issues.push({
        route_path: '/',
        issue_type: 'global_noindex_enabled',
        severity: 'critical',
        description: 'Global indexing is disabled. All public pages send noindex headers to search engines.',
        suggested_action: 'Enable public indexing in Global SEO Settings.',
        fix_route: '/admin/website/seo/global',
      });
    } else {
      checksPassed += 1;
    }

    if (/localhost|127\.0\.0\.1/i.test(globalSettings.base_url || '')) {
      issues.push({
        route_path: '/',
        issue_type: 'localhost_canonical_base',
        severity: 'warning',
        description: `Global base URL "${globalSettings.base_url}" uses a local hostname instead of a public domain.`,
        suggested_action: 'Set the production public URL in Global SEO Settings.',
        fix_route: '/admin/website/seo/global',
      });
    } else {
      checksPassed += 1;
    }

    if (!globalSettings.default_social_image_url) {
      issues.push({
        route_path: '/',
        issue_type: 'missing_default_og_image',
        severity: 'warning',
        description: 'No global default social sharing image (Open Graph / Twitter card) is configured.',
        suggested_action: 'Select a verified 1200x630 campus banner in Open Graph Images.',
        fix_route: '/admin/website/seo/open-graph',
      });
    } else {
      checksPassed += 1;
    }

    // 2. Per-page checks: missing titles, duplicates, lengths, canonicals, noindex on critical routes
    const titleOwners = new Map();
    const descOwners = new Map();
    const canonicalOwners = new Map();

    for (const p of pages) {
      const title = String(p.seo_title || '').trim();
      const desc = String(p.meta_description || '').trim();

      if (!title) {
        issues.push({
          page_seo_id: p.id,
          route_path: p.route_path,
          issue_type: 'missing_seo_title',
          severity: 'critical',
          description: `Page ${p.route_path} has no SEO title.`,
          suggested_action: 'Add a unique descriptive title (recommended 35-60 characters).',
          fix_route: `/admin/website/seo/pages?route=${encodeURIComponent(p.route_path)}`,
        });
      } else {
        if (title.length > 65 || title.length < 15) {
          issues.push({
            page_seo_id: p.id,
            route_path: p.route_path,
            issue_type: 'title_length_guidance',
            severity: 'info',
            description: `Title length for ${p.route_path} is ${title.length} chars (recommended 30-65 chars).`,
            suggested_action: 'Adjust title length cleanly for search result snippets.',
            fix_route: `/admin/website/seo/pages?route=${encodeURIComponent(p.route_path)}`,
          });
        } else {
          checksPassed += 1;
        }
        const tKey = title.toLowerCase();
        if (titleOwners.has(tKey)) {
          issues.push({
            page_seo_id: p.id,
            route_path: p.route_path,
            issue_type: 'duplicate_seo_title',
            severity: 'warning',
            description: `${p.route_path} shares the exact same SEO title as ${titleOwners.get(tKey)}.`,
            suggested_action: 'Differentiate the page title so search engines clearly distinguish each page.',
            fix_route: `/admin/website/seo/pages?route=${encodeURIComponent(p.route_path)}`,
          });
        } else {
          titleOwners.set(tKey, p.route_path);
        }
      }

      if (!desc) {
        issues.push({
          page_seo_id: p.id,
          route_path: p.route_path,
          issue_type: 'missing_meta_description',
          severity: 'warning',
          description: `Page ${p.route_path} has no meta description.`,
          suggested_action: 'Write a concise summary (recommended 110-160 characters).',
          fix_route: `/admin/website/seo/pages?route=${encodeURIComponent(p.route_path)}`,
        });
      } else {
        if (desc.length > 170) {
          issues.push({
            page_seo_id: p.id,
            route_path: p.route_path,
            issue_type: 'description_length_guidance',
            severity: 'info',
            description: `Meta description for ${p.route_path} is ${desc.length} chars and may truncate on SERPs.`,
            suggested_action: 'Tighten summary to ~155 characters.',
            fix_route: `/admin/website/seo/pages?route=${encodeURIComponent(p.route_path)}`,
          });
        } else {
          checksPassed += 1;
        }
        const dKey = desc.toLowerCase();
        if (descOwners.has(dKey)) {
          issues.push({
            page_seo_id: p.id,
            route_path: p.route_path,
            issue_type: 'duplicate_meta_description',
            severity: 'warning',
            description: `${p.route_path} uses the same meta description as ${descOwners.get(dKey)}.`,
            suggested_action: 'Author unique summary copy per route.',
            fix_route: `/admin/website/seo/pages?route=${encodeURIComponent(p.route_path)}`,
          });
        } else {
          descOwners.set(dKey, p.route_path);
        }
      }

      if (p.canonical_url) {
        if (canonicalOwners.has(p.canonical_url)) {
          issues.push({
            page_seo_id: p.id,
            route_path: p.route_path,
            issue_type: 'duplicate_canonical_url',
            severity: 'warning',
            description: `${p.route_path} points canonical URL to "${p.canonical_url}", matching ${canonicalOwners.get(p.canonical_url)}.`,
            suggested_action: 'Verify whether intentional consolidation or unique canonical URL is expected.',
            fix_route: `/admin/website/seo/canonical`,
          });
        } else {
          canonicalOwners.set(p.canonical_url, p.route_path);
          checksPassed += 1;
        }
      }

      if ((p.route_path === '/' || p.route_path === '/admissions') && p.robots_directives?.index === false) {
        issues.push({
          page_seo_id: p.id,
          route_path: p.route_path,
          issue_type: 'critical_page_noindex',
          severity: 'critical',
          description: `Critical public page ${p.route_path} is marked noindex.`,
          suggested_action: 'Re-enable indexing in Indexing Controls unless intentionally hidden.',
          fix_route: '/admin/website/seo/indexing',
        });
      }
    }

    // 3. Verify image alt texts & local storage object health
    const missingAltAssets = mediaRes.rows.filter((m) => !m.alt_text?.trim());
    if (missingAltAssets.length > 0) {
      issues.push({
        route_path: '/gallery',
        issue_type: 'images_missing_alt_text',
        severity: 'warning',
        description: `${missingAltAssets.length} active Media Library image(s) lack descriptive alt text.`,
        suggested_action: 'Add descriptive alt text in Section & Content SEO or Media Library.',
        fix_route: '/admin/website/seo/content',
      });
    } else {
      checksPassed += 1;
    }

    const mediaRoot = StorageService.getMediaStorageRoot();
    let brokenMediaCount = 0;
    for (const m of mediaRes.rows) {
      if (m.storage_provider === 'local_disk' && m.storage_key) {
        const diskPath = path.resolve(mediaRoot, m.storage_key);
        const exists = await fs.access(diskPath).then(() => true).catch(() => false);
        if (!exists) brokenMediaCount += 1;
      }
    }
    if (brokenMediaCount > 0) {
      issues.push({
        route_path: '/',
        issue_type: 'missing_media_object_file',
        severity: 'warning',
        description: `${brokenMediaCount} media image record(s) reference missing local storage files.`,
        suggested_action: 'Inspect Media Library Missing/Replace workflow or configure persistent storage.',
        fix_route: '/admin/website/media/overview',
      });
    } else {
      checksPassed += 1;
    }

    // 4. Inspect visible homepage section links for broken internal routes
    const knownRoutes = new Set([
      ...pages.map((p) => p.route_path),
      '/login',
      '/admissions',
      '/about',
      '/contact',
    ]);
    for (const sec of homepageSectionsRes.rows) {
      const cfgStr = JSON.stringify(sec.section_config || {});
      const ctaMatches = [...cfgStr.matchAll(/"(\/[a-z0-9/_-]+)"/gi)].map((m) => normalizeRoutePath(m[1]));
      for (const linkPath of ctaMatches) {
        if (
          linkPath.startsWith('/api/') ||
          linkPath.startsWith('/pages/') ||
          linkPath.startsWith('/academics/') ||
          linkPath.startsWith('/news/') ||
          linkPath.startsWith('/events/') ||
          linkPath.startsWith('/gallery/')
        ) {
          continue;
        }
        if (!knownRoutes.has(linkPath)) {
          const hasRedirect = redirectsRes.rows.some((r) => r.is_active && normalizeRoutePath(r.from_path) === linkPath);
          if (!hasRedirect) {
            issues.push({
              route_path: '/',
              issue_type: 'potential_broken_internal_link',
              severity: 'warning',
              description: `Homepage section "${sec.display_name || sec.section_key}" links to "${linkPath}", which has no tracked route or redirect rule.`,
              suggested_action: 'Update link destination or create a 301 redirect in Redirect Management.',
              fix_route: '/admin/website/seo/redirects',
            });
          }
        }
      }
    }

    const summaryStats = {
      critical: issues.filter((i) => i.severity === 'critical').length,
      warning: issues.filter((i) => i.severity === 'warning').length,
      info: issues.filter((i) => i.severity === 'info').length,
    };

    const run = await withTransaction(async (client) => {
      const runRes = await client.query(
        `INSERT INTO website_seo_audit_runs
         (completed_at, status, pages_checked, issues_found, checks_passed, summary_stats, created_by, created_by_name)
         VALUES (CURRENT_TIMESTAMP, 'completed', $1, $2, $3, $4, $5, $6)
         RETURNING *`,
        [pages.length, issues.length, checksPassed, JSON.stringify(summaryStats), who.id, who.name]
      );
      const createdRun = runRes.rows[0];

      for (const iss of issues) {
        await client.query(
          `INSERT INTO website_seo_audit_issues
           (audit_run_id, page_seo_id, route_path, issue_type, severity, description, suggested_action, fix_route)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [
            createdRun.id,
            iss.page_seo_id || null,
            iss.route_path || '/',
            iss.issue_type,
            iss.severity,
            iss.description,
            iss.suggested_action,
            iss.fix_route || '/admin/website/seo/pages',
          ]
        );
      }

      await logSeoActivity(client, actor, {
        entityType: 'seo_audit',
        entityId: createdRun.id,
        action: 'SEO_AUDIT_EXECUTED',
        summary: `Technical SEO audit checked ${pages.length} routes (${issues.length} findings, ${checksPassed} checks passed)`,
        metadata: summaryStats,
        ip,
      });

      return createdRun;
    });

    const savedIssuesRes = await db.query(
      `SELECT * FROM website_seo_audit_issues WHERE audit_run_id = $1 ORDER BY CASE severity WHEN 'critical' THEN 0 WHEN 'warning' THEN 1 ELSE 2 END, created_at ASC`,
      [run.id]
    );

    return { run, issues: savedIssuesRes.rows };
  }

  static async listAuditRuns() {
    const runsRes = await db.query(`SELECT * FROM website_seo_audit_runs ORDER BY started_at DESC LIMIT 20`);
    let latestIssues = [];
    if (runsRes.rows[0]) {
      const issRes = await db.query(
        `SELECT * FROM website_seo_audit_issues WHERE audit_run_id = $1 ORDER BY CASE severity WHEN 'critical' THEN 0 WHEN 'warning' THEN 1 ELSE 2 END`,
        [runsRes.rows[0].id]
      );
      latestIssues = issRes.rows;
    }
    return { runs: runsRes.rows, latestIssues };
  }

  // =========================================================================
  // 6. REVISION HISTORY, RESTORE & HONEST SEARCH CONSOLE CONNECTION
  // =========================================================================

  static async listRevisions({ limit = 50 } = {}) {
    const res = await db.query(
      `SELECT * FROM website_seo_revisions ORDER BY changed_at DESC LIMIT $1`,
      [Math.min(200, Math.max(1, Number(limit) || 50))]
    );
    return res.rows;
  }

  static async restoreRevision(revisionId, actor, ip = null) {
    const revRes = await db.query(`SELECT * FROM website_seo_revisions WHERE id = $1 LIMIT 1`, [revisionId]);
    const rev = revRes.rows[0];
    if (!rev) throw ApiError.notFound('SEO revision record not found.');
    const targetSnapshot = rev.previous_values || rev.new_values;
    if (!targetSnapshot) {
      throw ApiError.badRequest('Revision does not contain a restorable configuration snapshot.');
    }

    if (rev.target_type === 'global') {
      return this.updateGlobalSettings(
        {
          ...targetSnapshot,
          change_summary: `Restored global SEO configuration from revision ${revisionId}`,
        },
        actor,
        ip
      );
    }

    if (rev.target_type === 'page' && rev.route_path) {
      return this.upsertPageSeo(
        {
          ...targetSnapshot,
          route_path: rev.route_path,
          change_summary: `Restored page SEO for ${rev.route_path} from revision ${revisionId}`,
        },
        actor,
        ip
      );
    }

    throw ApiError.badRequest('Revision target type cannot be auto-restored.');
  }

  static async getSearchConsoleConnection() {
    const res = await db.query(`SELECT id, provider, property_identifier, verification_meta_tag, connection_status, last_error, last_successful_sync, cached_metrics, updated_at FROM website_search_console_connections WHERE provider = 'google_search_console' LIMIT 1`);
    return (
      res.rows[0] || {
        provider: 'google_search_console',
        connection_status: 'unconfigured',
        property_identifier: null,
        verification_meta_tag: null,
        cached_metrics: {},
      }
    );
  }

  static async updateSearchConsoleConnection(payload, actor, ip = null) {
    const who = resolveActor(actor);
    const propertyId = payload.property_identifier ? sanitizePlainText(payload.property_identifier).slice(0, 255) : null;
    const verificationTag = payload.verification_meta_tag
      ? sanitizePlainText(payload.verification_meta_tag).slice(0, 255)
      : null;

    // Never falsely claim connected without real OAuth/Service Account credentials configured on backend
    const hasConfiguredCredentials = Boolean(process.env.GOOGLE_SEARCH_CONSOLE_CREDENTIALS_JSON && propertyId);
    const nextStatus = hasConfiguredCredentials ? 'connected' : 'unconfigured';
    const nextError =
      payload.test_connection && !hasConfiguredCredentials
        ? 'Google Search Console API credentials are not configured in server environment variables. Verification property metadata was saved.'
        : null;

    const res = await db.query(
      `INSERT INTO website_search_console_connections
       (provider, property_identifier, verification_meta_tag, connection_status, last_error, created_by, updated_at)
       VALUES ('google_search_console', $1, $2, $3, $4, $5, CURRENT_TIMESTAMP)
       ON CONFLICT (provider) DO UPDATE SET
         property_identifier = EXCLUDED.property_identifier,
         verification_meta_tag = EXCLUDED.verification_meta_tag,
         connection_status = EXCLUDED.connection_status,
         last_error = EXCLUDED.last_error,
         updated_at = CURRENT_TIMESTAMP
       RETURNING id, provider, property_identifier, verification_meta_tag, connection_status, last_error, last_successful_sync, cached_metrics, updated_at`,
      [propertyId, verificationTag, nextStatus, nextError, who.id]
    );

    await logSeoActivity(db, actor, {
      entityType: 'seo_search_console',
      entityId: 'google_search_console',
      action: 'SEO_GSC_UPDATED',
      summary: `Updated Search Console property settings (${nextStatus})`,
      ip,
    });

    await invalidateSeoCaches();
    return res.rows[0];
  }
}

export default SeoService;
