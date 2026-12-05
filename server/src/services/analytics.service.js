import crypto from 'crypto';
import { db, withTransaction } from '../database/index.js';
import { ApiError } from '../utils/apiError.js';
import { sanitizePlainText, sanitizeSafeUrl } from '../utils/htmlSanitizer.js';
import { cache } from '../utils/cache.js';

const ALLOWED_EVENT_TYPES = new Set([
  'page_view',
  'page_exit',
  'section_impression',
  'section_click',
  'nav_click',
  'form_view',
  'form_start',
  'form_submit',
  'form_validation_error',
  'download_click',
  'download_complete',
  'news_view',
  'news_share',
  'circular_view',
  'event_view',
  'event_register_click',
  'gallery_view',
  'gallery_photo_open',
  'web_vital',
  'resource_error',
]);

const NON_ESSENTIAL_EVENTS = new Set([
  'page_exit',
  'section_impression',
  'section_click',
  'nav_click',
  'news_share',
  'event_register_click',
  'gallery_view',
  'gallery_photo_open',
  'web_vital',
]);

const BANNED_PII_KEYS = new Set([
  'email',
  'phone',
  'mobile',
  'password',
  'passcode',
  'message',
  'full_name',
  'parent_name',
  'address',
  'dob',
  'ip',
  'ip_address',
  'token',
  'authorization',
]);

function resolveActor(actor) {
  return {
    id: actor?.id || actor?.userId || null,
    name: actor?.name || actor?.username || actor?.email || 'Chairman Admin',
    role: String(actor?.role || 'chairman').toLowerCase(),
  };
}

function assertNoDisallowedPii(obj, depth = 0) {
  if (!obj || typeof obj !== 'object' || depth > 4) return;
  if (Array.isArray(obj)) {
    obj.forEach((v) => assertNoDisallowedPii(v, depth + 1));
    return;
  }
  for (const [k, v] of Object.entries(obj)) {
    const cleanKey = String(k).toLowerCase();
    if (BANNED_PII_KEYS.has(cleanKey)) {
      throw ApiError.badRequest(`Disallowed PII field "${k}" rejected by analytics privacy policy.`, 'PII_REJECTED');
    }
    if (v && typeof v === 'object') {
      assertNoDisallowedPii(v, depth + 1);
    }
  }
}

function parseUserAgentCoarse(ua = '') {
  const s = String(ua || '');
  let device_category = 'desktop';
  if (/ipad|tablet|playbook|silk|(android(?!.*mobi))/i.test(s)) {
    device_category = 'tablet';
  } else if (/mobile|iphone|ipod|android.*mobi|windows phone|blackberry/i.test(s)) {
    device_category = 'mobile';
  }

  let browser_family = 'Other';
  if (/edg\//i.test(s)) browser_family = 'Edge';
  else if (/opr\//i.test(s) || /opera/i.test(s)) browser_family = 'Opera';
  else if (/chrome|crios/i.test(s)) browser_family = 'Chrome';
  else if (/firefox|fxios/i.test(s)) browser_family = 'Firefox';
  else if (/safari/i.test(s)) browser_family = 'Safari';
  else if (/bot|crawler|spider/i.test(s)) browser_family = 'Bot/Crawler';

  let os_family = 'Other';
  if (/windows/i.test(s)) os_family = 'Windows';
  else if (/iphone|ipad|ipod|ios/i.test(s)) os_family = 'iOS';
  else if (/android/i.test(s)) os_family = 'Android';
  else if (/mac os x|macintosh/i.test(s)) os_family = 'macOS';
  else if (/linux/i.test(s)) os_family = 'Linux';

  return { device_category, browser_family, os_family };
}

function classifyReferrer(rawReferrer = '', utm = {}) {
  if (utm?.utm_campaign || utm?.utm_source || utm?.utm_medium) {
    return { category: 'campaign', host: String(utm.utm_source || 'campaign').slice(0, 120) };
  }
  const ref = String(rawReferrer || '').trim();
  if (!ref) return { category: 'direct', host: null };
  try {
    const parsed = new URL(ref);
    const host = parsed.hostname.toLowerCase();
    if (/google\.|bing\.|duckduckgo\.|yahoo\.|ecosia\.|yandex\./i.test(host)) {
      return { category: 'search', host };
    }
    if (/facebook\.|instagram\.|linkedin\.|t\.co|twitter\.|x\.com|youtube\.|whatsapp\./i.test(host)) {
      return { category: 'social', host };
    }
    return { category: 'referral', host: host.slice(0, 180) };
  } catch {
    return { category: 'unknown', host: null };
  }
}

export function resolveDateRange({ preset = 'last_30_days', dateFrom = null, dateTo = null } = {}) {
  const now = new Date();
  const endOfToday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999));
  let start = new Date(endOfToday.getTime() - 29 * 86_400_000);
  start.setUTCHours(0, 0, 0, 0);
  let end = new Date(endOfToday);

  if (preset === 'today') {
    start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0));
  } else if (preset === 'yesterday') {
    start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 1, 0, 0, 0, 0));
    end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 1, 23, 59, 59, 999));
  } else if (preset === 'last_7_days') {
    start = new Date(endOfToday.getTime() - 6 * 86_400_000);
    start.setUTCHours(0, 0, 0, 0);
  } else if (preset === 'last_90_days') {
    start = new Date(endOfToday.getTime() - 89 * 86_400_000);
    start.setUTCHours(0, 0, 0, 0);
  } else if (preset === 'current_month') {
    start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0));
  } else if (preset === 'previous_month') {
    start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1, 0, 0, 0, 0));
    end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0, 23, 59, 59, 999));
  } else if (preset === 'custom' && dateFrom && dateTo) {
    const f = new Date(dateFrom);
    const t = new Date(dateTo);
    if (!Number.isNaN(f.getTime()) && !Number.isNaN(t.getTime())) {
      start = new Date(Date.UTC(f.getUTCFullYear(), f.getUTCMonth(), f.getUTCDate(), 0, 0, 0, 0));
      end = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate(), 23, 59, 59, 999));
    }
  }

  const spanMs = Math.max(86_400_000, end.getTime() - start.getTime() + 1);
  const prevEnd = new Date(start.getTime() - 1);
  const prevStart = new Date(prevEnd.getTime() - spanMs + 1);

  return {
    preset,
    startIso: start.toISOString(),
    endIso: end.toISOString(),
    prevStartIso: prevStart.toISOString(),
    prevEndIso: prevEnd.toISOString(),
  };
}

function pctChange(curr, prev) {
  const c = Number(curr) || 0;
  const p = Number(prev) || 0;
  if (p <= 0) return null;
  return Number((((c - p) / p) * 100).toFixed(1));
}

function escapeCsv(v) {
  const s = String(v ?? '').replace(/"/g, '""');
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return `"${safe}"`;
}

async function logAudit(actor, action, metadata = {}) {
  const who = resolveActor(actor);
  await db
    .query(
      `INSERT INTO website_analytics_audit_logs (actor_id, actor_name, actor_role, action, metadata)
       VALUES ($1,$2,$3,$4,$5)`,
      [who.id, who.name, who.role, action, JSON.stringify(metadata || {})]
    )
    .catch(() => {});
}

export class AnalyticsService {
  // =========================================================================
  // 1. PRIVACY SETTINGS & PUBLIC TELEMETRY INGESTION
  // =========================================================================

  static async getPrivacySettings() {
    const res = await db.query(`SELECT * FROM website_analytics_privacy_settings WHERE website_configuration_id = 'default' LIMIT 1`);
    if (res.rows[0]) return res.rows[0];
    const ins = await db.query(
      `INSERT INTO website_analytics_privacy_settings (website_configuration_id) VALUES ('default') ON CONFLICT (website_configuration_id) DO NOTHING RETURNING *`
    );
    return ins.rows[0] || { tracking_mode: 'consent_required', retention_days: 365 };
  }

  static async getPublicPrivacyConfig() {
    return cache.wrap('public:analytics:privacy', 30_000, async () => {
      const s = await this.getPrivacySettings();
      return {
        trackingMode: s.tracking_mode || 'consent_required',
        requireConsentForNonEssential: s.require_consent_for_non_essential !== false,
        collectWebVitals: s.collect_web_vitals !== false,
        respectDnt: s.respect_dnt !== false,
        banner: s.consent_banner_config || {},
      };
    });
  }

  static async updatePrivacySettings(payload, actor) {
    const allowedModes = new Set(['consent_required', 'privacy_first', 'essential_only', 'disabled']);
    const trackingMode = allowedModes.has(payload.tracking_mode) ? payload.tracking_mode : 'consent_required';
    const retentionDays = Math.max(30, Math.min(1825, parseInt(payload.retention_days || 365, 10) || 365));
    const who = resolveActor(actor);

    const res = await db.query(
      `UPDATE website_analytics_privacy_settings
       SET tracking_mode = $1,
           retention_days = $2,
           require_consent_for_non_essential = COALESCE($3, require_consent_for_non_essential),
           collect_web_vitals = COALESCE($4, collect_web_vitals),
           collect_geo_coarse = COALESCE($5, collect_geo_coarse),
           respect_dnt = COALESCE($6, respect_dnt),
           consent_banner_config = COALESCE($7, consent_banner_config),
           updated_by = $8,
           updated_at = CURRENT_TIMESTAMP
       WHERE website_configuration_id = 'default'
       RETURNING *`,
      [
        trackingMode,
        retentionDays,
        payload.require_consent_for_non_essential ?? null,
        payload.collect_web_vitals ?? null,
        payload.collect_geo_coarse ?? null,
        payload.respect_dnt ?? null,
        payload.consent_banner_config ? JSON.stringify(payload.consent_banner_config) : null,
        who.id,
      ]
    );
    await logAudit(actor, 'PRIVACY_SETTINGS_UPDATED', { trackingMode, retentionDays });
    cache.del('public:analytics:privacy');
    return res.rows[0];
  }

  static async ingestPublicEvents(payload, reqMeta = {}) {
    const eventsInput = Array.isArray(payload?.events) ? payload.events : payload?.event_type ? [payload] : [];
    if (eventsInput.length === 0) return { accepted: 0, skipped: 0 };
    if (eventsInput.length > 25) {
      throw ApiError.badRequest('Analytics batch cannot exceed 25 events per request.', 'BATCH_LIMIT_EXCEEDED');
    }

    assertNoDisallowedPii(eventsInput);

    const privacy = await this.getPrivacySettings();
    if (privacy.tracking_mode === 'disabled') {
      return { accepted: 0, skipped: eventsInput.length, mode: 'disabled' };
    }
    if (privacy.respect_dnt && String(reqMeta.dnt || '') === '1') {
      return { accepted: 0, skipped: eventsInput.length, mode: 'dnt_respected' };
    }

    const uaParsed = parseUserAgentCoarse(reqMeta.userAgent);
    const coarseGeo = privacy.collect_geo_coarse !== false
      ? {
          country: sanitizePlainText(reqMeta.headers?.['x-vercel-ip-country'] || reqMeta.headers?.['cf-ipcountry'] || 'Unknown').slice(0, 80) || 'Unknown',
          state: sanitizePlainText(reqMeta.headers?.['x-vercel-ip-country-region'] || 'Unknown').slice(0, 80) || 'Unknown',
          city: sanitizePlainText(reqMeta.headers?.['x-vercel-ip-city'] || 'Unknown').slice(0, 80) || 'Unknown',
        }
      : { country: 'Disabled', state: 'Disabled', city: 'Disabled' };
    const regionLabel = coarseGeo.city !== 'Unknown' ? `${coarseGeo.city}, ${coarseGeo.country}` : coarseGeo.country;

    // Fetch enabled event definitions & pages map lightly from cache
    const [enabledMap, pagesSlugMap, sectionsKeyMap] = await Promise.all([
      cache.wrap('analytics:event-defs:map', 60_000, async () => {
        const r = await db.query(`SELECT event_name, is_enabled FROM website_analytics_event_definitions`);
        return Object.fromEntries(r.rows.map((x) => [x.event_name, x.is_enabled]));
      }),
      cache.wrap('analytics:pages-slug:map', 60_000, async () => {
        const r = await db.query(`SELECT id, LOWER(slug) AS slug FROM website_pages`);
        return Object.fromEntries(r.rows.map((x) => [x.slug, x.id]));
      }),
      cache.wrap('analytics:sec-key:map', 60_000, async () => {
        const r = await db.query(`SELECT id, section_key FROM homepage_section_settings`);
        return Object.fromEntries(r.rows.map((x) => [x.section_key, x.id]));
      }),
    ]);

    let accepted = 0;
    let skipped = 0;

    for (const ev of eventsInput) {
      const eventType = String(ev?.event_type || '').trim();
      if (!ALLOWED_EVENT_TYPES.has(eventType)) {
        skipped += 1;
        continue;
      }
      if (enabledMap[eventType] === false) {
        skipped += 1;
        continue;
      }

      const consentState = ['accepted', 'declined', 'essential_only'].includes(ev.consent_state) ? ev.consent_state : 'essential_only';
      if (privacy.tracking_mode === 'essential_only' && NON_ESSENTIAL_EVENTS.has(eventType)) {
        skipped += 1;
        continue;
      }
      if (privacy.tracking_mode === 'consent_required' && NON_ESSENTIAL_EVENTS.has(eventType) && consentState !== 'accepted') {
        skipped += 1;
        continue;
      }
      if (eventType === 'web_vital' && privacy.collect_web_vitals === false) {
        skipped += 1;
        continue;
      }

      const sessionId = sanitizePlainText(ev.anonymous_session_id || '').slice(0, 120);
      if (!sessionId) {
        skipped += 1;
        continue;
      }

      const routePath = sanitizePlainText(ev.route_path || '/').slice(0, 255) || '/';
      const cleanSlug = routePath.replace(/^\/pages\//, '').replace(/^\//, '').toLowerCase();
      const pageId = ev.page_id || pagesSlugMap[cleanSlug] || null;
      const sectionKey = ev.section_key ? sanitizePlainText(ev.section_key).slice(0, 120) : null;
      const homepageSectionId = ev.homepage_section_id || (sectionKey ? sectionsKeyMap[sectionKey] : null) || null;
      const campaignMeta = ev.campaign_metadata && typeof ev.campaign_metadata === 'object'
        ? {
            utm_source: sanitizePlainText(ev.campaign_metadata.utm_source || '').slice(0, 120) || null,
            utm_medium: sanitizePlainText(ev.campaign_metadata.utm_medium || '').slice(0, 120) || null,
            utm_campaign: sanitizePlainText(ev.campaign_metadata.utm_campaign || '').slice(0, 120) || null,
          }
        : {};
      const refInfo = classifyReferrer(ev.referrer || '', campaignMeta);
      const clientEventId = ev.client_event_id ? sanitizePlainText(ev.client_event_id).slice(0, 100) : null;
      const visitorHash = consentState === 'accepted' && ev.visitor_hash ? sanitizePlainText(ev.visitor_hash).slice(0, 64) : null;
      const engagementMs = ev.engagement_duration_ms ? Math.max(0, Math.min(3_600_000, parseInt(ev.engagement_duration_ms, 10) || 0)) : null;

      // Insert event idempotently
      const ins = await db.query(
        `INSERT INTO website_analytics_events
          (client_event_id, event_type, event_name, anonymous_session_id, route_path, prev_route_path,
           page_id, homepage_section_id, section_key, source_module, source_record_id, engagement_duration_ms,
           referrer_category, campaign_metadata, device_category, browser_family, os_family, screen_tier,
           region_category, telemetry_data, consent_state)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21)
         ON CONFLICT (client_event_id) DO NOTHING
         RETURNING id`,
        [
          clientEventId,
          eventType,
          sanitizePlainText(ev.event_name || eventType).slice(0, 120),
          sessionId,
          routePath,
          ev.prev_route_path ? sanitizePlainText(ev.prev_route_path).slice(0, 255) : null,
          pageId,
          homepageSectionId,
          sectionKey,
          ev.source_module ? sanitizePlainText(ev.source_module).slice(0, 80) : null,
          ev.source_record_id ? sanitizePlainText(ev.source_record_id).slice(0, 120) : null,
          engagementMs,
          refInfo.category,
          JSON.stringify(campaignMeta),
          ev.device_category || uaParsed.device_category,
          uaParsed.browser_family,
          uaParsed.os_family,
          sanitizePlainText(ev.screen_tier || uaParsed.device_category).slice(0, 30),
          regionLabel,
          JSON.stringify(ev.telemetry_data && typeof ev.telemetry_data === 'object' ? ev.telemetry_data : {}),
          consentState,
        ]
      );

      if (ins.rows[0]) {
        accepted += 1;
        // Update pseudonymous session aggregate cleanly
        const isPageView = eventType === 'page_view';
        const isReturning = Boolean(visitorHash && ev.is_returning);
        await db.query(
          `INSERT INTO website_analytics_sessions
            (anonymous_session_id, visitor_hash, is_returning, landing_path, exit_path, page_id, page_view_count,
             engagement_seconds, referrer_category, referrer_host, utm_source, utm_medium, utm_campaign,
             device_category, browser_family, os_family, screen_tier, region_country, region_state, region_city, consent_state)
           VALUES ($1,$2,$3,$4::varchar,$4::varchar,$5,$6::int,$7::int,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20::varchar)
           ON CONFLICT (anonymous_session_id) DO UPDATE SET
             last_activity_at = CURRENT_TIMESTAMP,
             exit_path = CASE WHEN $6::int > 0 OR $21::text = 'page_exit' THEN COALESCE($4::varchar, website_analytics_sessions.exit_path) ELSE website_analytics_sessions.exit_path END,
             page_view_count = website_analytics_sessions.page_view_count + $6::int,
             engagement_seconds = website_analytics_sessions.engagement_seconds + $7::int,
             consent_state = $20::varchar`,
          [
            sessionId,
            visitorHash,
            isReturning,
            routePath,
            pageId,
            isPageView ? 1 : 0,
            engagementMs ? Math.round(engagementMs / 1000) : 0,
            refInfo.category,
            refInfo.host,
            campaignMeta.utm_source || null,
            campaignMeta.utm_medium || null,
            campaignMeta.utm_campaign || null,
            ev.device_category || uaParsed.device_category,
            uaParsed.browser_family,
            uaParsed.os_family,
            sanitizePlainText(ev.screen_tier || uaParsed.device_category).slice(0, 30),
            coarseGeo.country,
            coarseGeo.state,
            coarseGeo.city,
            consentState,
            eventType,
          ]
        );
      } else {
        skipped += 1;
      }
    }

    return { accepted, skipped };
  }

  // =========================================================================
  // 2. OVERVIEW & REAL-TIME VISITOR INSIGHTS
  // =========================================================================

  static async getOverview(dateFilters = {}) {
    const r = resolveDateRange(dateFilters);
    return cache.wrap(`analytics:overview:${r.startIso}:${r.endIso}`, 20_000, async () => {
      const [evCurr, evPrev, sessRes, engRes, enqRes, dlRes, newsRes, eventRes, trendRes, topPagesRes, landingRes, exitRes] = await Promise.all([
        db.query(
          `SELECT
             COUNT(*) FILTER (WHERE event_type = 'page_view')::int AS page_views,
             COUNT(*) FILTER (WHERE event_type = 'page_view' AND route_path IN ('/', '/home'))::int AS homepage_views,
             COUNT(*) FILTER (WHERE event_type = 'news_view')::int AS news_views,
             COUNT(*) FILTER (WHERE event_type = 'event_view')::int AS event_views,
             COUNT(*) FILTER (WHERE event_type = 'download_click')::int AS download_clicks,
             COUNT(*) FILTER (WHERE event_type = 'download_complete')::int AS download_completes
           FROM website_analytics_events
           WHERE event_timestamp BETWEEN $1 AND $2`,
          [r.startIso, r.endIso]
        ),
        db.query(
          `SELECT
             COUNT(*) FILTER (WHERE event_type = 'page_view')::int AS page_views,
             COUNT(*) FILTER (WHERE event_type = 'page_view' AND route_path IN ('/', '/home'))::int AS homepage_views
           FROM website_analytics_events
           WHERE event_timestamp BETWEEN $1 AND $2`,
          [r.prevStartIso, r.prevEndIso]
        ),
        db.query(
          `SELECT
             COUNT(*)::int AS sessions,
             COUNT(DISTINCT COALESCE(visitor_hash, anonymous_session_id))::int AS unique_visitors,
             COUNT(*) FILTER (WHERE is_returning = FALSE)::int AS new_visitors,
             COUNT(*) FILTER (WHERE is_returning = TRUE)::int AS returning_visitors,
             ROUND(AVG(NULLIF(engagement_seconds, 0))::numeric, 1) AS avg_engagement_seconds
           FROM website_analytics_sessions
           WHERE started_at BETWEEN $1 AND $2`,
          [r.startIso, r.endIso]
        ),
        db.query(
          `SELECT
             COUNT(*)::int AS prev_sessions,
             COUNT(DISTINCT COALESCE(visitor_hash, anonymous_session_id))::int AS prev_unique_visitors
           FROM website_analytics_sessions
           WHERE started_at BETWEEN $1 AND $2`,
          [r.prevStartIso, r.prevEndIso]
        ),
        db.query(
          `SELECT
             COUNT(*)::int AS total_enquiries,
             COUNT(*) FILTER (WHERE enquiry_type IN ('general', 'contact', 'academic', 'parent', 'fee', 'facilities'))::int AS contact_submissions,
             COUNT(*) FILTER (WHERE enquiry_type = 'admission')::int AS admission_enquiries,
             COUNT(*) FILTER (WHERE enquiry_type = 'visit')::int AS visit_requests,
             COUNT(*) FILTER (WHERE enquiry_type = 'callback')::int AS callback_requests,
             COUNT(*) FILTER (WHERE converted_application_id IS NOT NULL)::int AS converted_applications
           FROM website_contact_enquiries
           WHERE created_at BETWEEN $1 AND $2`,
          [r.startIso, r.endIso]
        ),
        db.query(`SELECT COALESCE(SUM(download_count), 0)::int AS total_doc_downloads FROM website_public_documents`),
        db.query(`SELECT COUNT(*)::int AS update_impressions FROM website_homepage_update_impressions WHERE viewed_at BETWEEN $1 AND $2`, [r.startIso, r.endIso]),
        db.query(`SELECT COUNT(*)::int AS update_clicks FROM website_homepage_update_clicks WHERE clicked_at BETWEEN $1 AND $2`, [r.startIso, r.endIso]),
        db.query(
          `SELECT DATE_TRUNC('day', event_timestamp)::date AS day,
                  COUNT(*) FILTER (WHERE event_type = 'page_view')::int AS page_views,
                  COUNT(DISTINCT anonymous_session_id)::int AS sessions
           FROM website_analytics_events
           WHERE event_timestamp BETWEEN $1 AND $2
           GROUP BY 1 ORDER BY 1 ASC`,
          [r.startIso, r.endIso]
        ),
        db.query(
          `SELECT route_path, COUNT(*)::int AS views, COUNT(DISTINCT anonymous_session_id)::int AS unique_sessions
           FROM website_analytics_events
           WHERE event_type = 'page_view' AND event_timestamp BETWEEN $1 AND $2
           GROUP BY 1 ORDER BY views DESC LIMIT 10`,
          [r.startIso, r.endIso]
        ),
        db.query(
          `SELECT landing_path AS route_path, COUNT(*)::int AS sessions
           FROM website_analytics_sessions
           WHERE started_at BETWEEN $1 AND $2 AND landing_path IS NOT NULL
           GROUP BY 1 ORDER BY sessions DESC LIMIT 8`,
          [r.startIso, r.endIso]
        ),
        db.query(
          `SELECT exit_path AS route_path, COUNT(*)::int AS exits
           FROM website_analytics_sessions
           WHERE started_at BETWEEN $1 AND $2 AND exit_path IS NOT NULL
           GROUP BY 1 ORDER BY exits DESC LIMIT 8`,
          [r.startIso, r.endIso]
        ),
      ]);

      const c = evCurr.rows[0] || {};
      const p = evPrev.rows[0] || {};
      const s = sessRes.rows[0] || {};
      const ps = engRes.rows[0] || {};
      const q = enqRes.rows[0] || {};

      return {
        range: r,
        kpis: {
          pageViews: c.page_views || 0,
          pageViewsChangePct: pctChange(c.page_views, p.page_views),
          uniqueVisitors: s.unique_visitors || 0,
          uniqueVisitorsChangePct: pctChange(s.unique_visitors, ps.prev_unique_visitors),
          sessions: s.sessions || 0,
          sessionsChangePct: pctChange(s.sessions, ps.prev_sessions),
          newVisitors: s.new_visitors || 0,
          returningVisitors: s.returning_visitors || 0,
          homepageViews: c.homepage_views || 0,
          homepageViewsChangePct: pctChange(c.homepage_views, p.homepage_views),
          avgEngagementSeconds: s.avg_engagement_seconds !== null ? Number(s.avg_engagement_seconds) : null,
          totalEnquiries: q.total_enquiries || 0,
          contactSubmissions: q.contact_submissions || 0,
          admissionEnquiries: q.admission_enquiries || 0,
          visitRequests: q.visit_requests || 0,
          callbackRequests: q.callback_requests || 0,
          convertedApplications: q.converted_applications || 0,
          downloadClicks: c.download_clicks || 0,
          downloadCompletes: c.download_completes || 0,
          cumulativeDocumentDownloads: dlRes.rows[0]?.total_doc_downloads || 0,
          newsViews: (c.news_views || 0) + (newsRes.rows[0]?.update_impressions || 0),
          newsTickerClicks: eventRes.rows[0]?.update_clicks || 0,
          eventViews: c.event_views || 0,
        },
        trend: trendRes.rows,
        topPages: topPagesRes.rows,
        topLandingPages: landingRes.rows,
        topExitPages: exitRes.rows,
      };
    });
  }

  static async getRealtimeActivity() {
    const [activeSessRes, activePagesRes, transitionsRes, recentEnqAgg, recentDlRes] = await Promise.all([
      db.query(
        `SELECT COUNT(*)::int AS active_sessions
         FROM website_analytics_sessions
         WHERE last_activity_at >= NOW() - INTERVAL '30 minutes'`
      ),
      db.query(
        `SELECT route_path, COUNT(*)::int AS active_views, COUNT(DISTINCT anonymous_session_id)::int AS sessions
         FROM website_analytics_events
         WHERE event_type = 'page_view' AND event_timestamp >= NOW() - INTERVAL '30 minutes'
         GROUP BY 1 ORDER BY active_views DESC LIMIT 12`
      ),
      db.query(
        `SELECT COALESCE(prev_route_path, '(entry)') AS from_path, route_path AS to_path, device_category, region_category, event_timestamp
         FROM website_analytics_events
         WHERE event_type = 'page_view' AND event_timestamp >= NOW() - INTERVAL '30 minutes'
         ORDER BY event_timestamp DESC LIMIT 20`
      ),
      db.query(
        `SELECT enquiry_type, COUNT(*)::int AS count, MAX(created_at) AS latest_at
         FROM website_contact_enquiries
         WHERE created_at >= NOW() - INTERVAL '24 hours'
         GROUP BY 1 ORDER BY count DESC`
      ),
      db.query(
        `SELECT route_path, source_record_id, event_type, event_timestamp
         FROM website_analytics_events
         WHERE event_type IN ('download_click', 'download_complete') AND event_timestamp >= NOW() - INTERVAL '24 hours'
         ORDER BY event_timestamp DESC LIMIT 15`
      ),
    ]);

    return {
      updateMechanism: 'periodic_polling',
      pollIntervalSeconds: 15,
      windowMinutes: 30,
      activeSessions: activeSessRes.rows[0]?.active_sessions || 0,
      currentPopularPages: activePagesRes.rows,
      recentTransitions: transitionsRes.rows,
      recentEnquiriesSummary: recentEnqAgg.rows,
      recentDownloads: recentDlRes.rows,
      refreshedAt: new Date().toISOString(),
    };
  }

  // =========================================================================
  // 3. INDIVIDUAL PAGE, HOMEPAGE SECTION & NAVIGATION ANALYTICS
  // =========================================================================

  static async getPageAnalytics(dateFilters = {}) {
    const r = resolveDateRange(dateFilters);
    return cache.wrap(`analytics:pages:${r.startIso}:${r.endIso}`, 20_000, async () => {
      const [cmsPages, viewsCurr, viewsPrev, enqByPage, exitRes] = await Promise.all([
        db.query(`SELECT id, title, slug, status, page_type FROM website_pages ORDER BY is_system DESC, display_order ASC, title ASC`),
        db.query(
          `SELECT route_path,
                  COUNT(*) FILTER (WHERE event_type = 'page_view')::int AS views,
                  COUNT(DISTINCT anonymous_session_id) FILTER (WHERE event_type = 'page_view')::int AS unique_views,
                  ROUND(AVG(NULLIF(engagement_duration_ms, 0)) / 1000.0, 1) AS avg_engagement_sec
           FROM website_analytics_events
           WHERE event_timestamp BETWEEN $1 AND $2
           GROUP BY 1`,
          [r.startIso, r.endIso]
        ),
        db.query(
          `SELECT route_path, COUNT(*)::int AS prev_views
           FROM website_analytics_events
           WHERE event_type = 'page_view' AND event_timestamp BETWEEN $1 AND $2
           GROUP BY 1`,
          [r.prevStartIso, r.prevEndIso]
        ),
        db.query(
          `SELECT COALESCE(source_page, '/contact') AS route_path, COUNT(*)::int AS enquiries
           FROM website_contact_enquiries
           WHERE created_at BETWEEN $1 AND $2
           GROUP BY 1`,
          [r.startIso, r.endIso]
        ),
        db.query(
          `SELECT
             COUNT(*) FILTER (WHERE landing_path = r.p)::int AS entries,
             COUNT(*) FILTER (WHERE exit_path = r.p)::int AS exits,
             r.p AS route_path
           FROM (SELECT DISTINCT route_path AS p FROM website_analytics_events WHERE event_timestamp BETWEEN $1 AND $2) r
           LEFT JOIN website_analytics_sessions s ON s.started_at BETWEEN $1 AND $2 AND (s.landing_path = r.p OR s.exit_path = r.p)
           GROUP BY r.p`,
          [r.startIso, r.endIso]
        ),
      ]);

      const currMap = new Map(viewsCurr.rows.map((x) => [x.route_path, x]));
      const prevMap = new Map(viewsPrev.rows.map((x) => [x.route_path, x.prev_views]));
      const enqMap = new Map(enqByPage.rows.map((x) => [x.route_path, x.enquiries]));
      const eeMap = new Map(exitRes.rows.map((x) => [x.route_path, x]));

      // Merge core app routes + all dynamic CMS pages so new pages appear automatically
      const CORE_ROUTES = [
        { route_path: '/', title: 'Homepage', page_type: 'homepage', status: 'PUBLISHED' },
        { route_path: '/branches', title: 'Academic Branches & Programs', page_type: 'branches', status: 'PUBLISHED' },
        { route_path: '/faculty', title: 'Faculty Directory', page_type: 'faculty', status: 'PUBLISHED' },
        { route_path: '/admissions', title: 'Admissions Portal', page_type: 'admissions', status: 'PUBLISHED' },
        { route_path: '/events', title: 'Events & Calendar', page_type: 'events', status: 'PUBLISHED' },
        { route_path: '/news', title: 'News & Announcements', page_type: 'news', status: 'PUBLISHED' },
        { route_path: '/circulars', title: 'Public Circulars & Notices', page_type: 'circulars', status: 'PUBLISHED' },
        { route_path: '/gallery', title: 'Campus Gallery', page_type: 'gallery', status: 'PUBLISHED' },
        { route_path: '/downloads', title: 'Downloads & Resources', page_type: 'downloads', status: 'PUBLISHED' },
        { route_path: '/faq', title: 'Frequently Asked Questions', page_type: 'faq', status: 'PUBLISHED' },
        { route_path: '/contact', title: 'Contact Us', page_type: 'contact', status: 'PUBLISHED' },
      ];

      const allRouteDefs = new Map(CORE_ROUTES.map((c) => [c.route_path, c]));
      for (const cp of cmsPages.rows) {
        const directSlug = ['about', 'academics', 'privacy-policy', 'terms-and-conditions'].includes(cp.slug)
          ? `/${cp.slug}`
          : cp.slug === 'about-vision-mission'
          ? '/vision-mission'
          : cp.slug === 'about-leadership'
          ? '/leadership'
          : cp.slug === 'about-facilities'
          ? '/facilities'
          : cp.slug === 'student-life'
          ? '/campus-life'
          : `/pages/${cp.slug}`;
        allRouteDefs.set(directSlug, {
          route_path: directSlug,
          page_id: cp.id,
          title: cp.title,
          page_type: cp.page_type,
          status: cp.status,
        });
      }
      for (const vr of viewsCurr.rows) {
        if (!allRouteDefs.has(vr.route_path)) {
          allRouteDefs.set(vr.route_path, { route_path: vr.route_path, title: vr.route_path, page_type: 'public_route', status: 'PUBLISHED' });
        }
      }

      const pages = Array.from(allRouteDefs.values())
        .map((def) => {
          const v = currMap.get(def.route_path) || {};
          const prev = prevMap.get(def.route_path) || 0;
          const ee = eeMap.get(def.route_path) || {};
          const enqs = enqMap.get(def.route_path) || 0;
          const views = v.views || 0;
          return {
            ...def,
            views,
            prevViews: prev,
            viewsChangePct: pctChange(views, prev),
            uniqueViews: v.unique_views || 0,
            entries: ee.entries || 0,
            exits: ee.exits || 0,
            avgEngagementSec: v.avg_engagement_sec !== undefined && v.avg_engagement_sec !== null ? Number(v.avg_engagement_sec) : null,
            enquiriesAttributed: enqs,
            conversionRatePct: views > 0 ? Number(((enqs / views) * 100).toFixed(2)) : null,
          };
        })
        .sort((a, b) => b.views - a.views || a.title.localeCompare(b.title));

      return { range: r, pages };
    });
  }

  static async getHomepageSectionAnalytics(dateFilters = {}) {
    const r = resolveDateRange(dateFilters);
    return cache.wrap(`analytics:sections:${r.startIso}:${r.endIso}`, 20_000, async () => {
      const [sectionsRes, metricsRes] = await Promise.all([
        db.query(`SELECT id, section_key, COALESCE(section_type, section_key) AS section_type, display_name, heading, display_order, status, is_visible FROM homepage_section_settings ORDER BY display_order ASC`),
        db.query(
          `SELECT COALESCE(section_key, homepage_section_id::text, 'unknown') AS skey,
                  homepage_section_id,
                  COUNT(*) FILTER (WHERE event_type = 'section_impression')::int AS impressions,
                  COUNT(*) FILTER (WHERE event_type = 'section_click')::int AS clicks,
                  COUNT(*) FILTER (WHERE event_type IN ('download_click','event_register_click','gallery_photo_open'))::int AS secondary_interactions
           FROM website_analytics_events
           WHERE event_timestamp BETWEEN $1 AND $2
             AND (section_key IS NOT NULL OR homepage_section_id IS NOT NULL)
           GROUP BY 1, 2`,
          [r.startIso, r.endIso]
        ),
      ]);

      const byId = new Map();
      const byKey = new Map();
      for (const m of metricsRes.rows) {
        if (m.homepage_section_id) byId.set(m.homepage_section_id, m);
        byKey.set(m.skey, m);
      }

      const items = sectionsRes.rows.map((sec) => {
        const m = byId.get(sec.id) || byKey.get(sec.section_key) || {};
        const impressions = m.impressions || 0;
        const clicks = m.clicks || 0;
        return {
          id: sec.id,
          section_key: sec.section_key,
          section_type: sec.section_type,
          display_name: sec.display_name || sec.heading || sec.section_key,
          display_order: sec.display_order,
          status: sec.status,
          is_visible: sec.is_visible,
          impressions,
          clicks,
          secondaryInteractions: m.secondary_interactions || 0,
          ctrPct: impressions > 0 ? Number(((clicks / impressions) * 100).toFixed(2)) : null,
        };
      });

      // Preserve historical metrics for archived/removed sections if events exist without active section row
      const activeKeys = new Set(sectionsRes.rows.map((s) => s.section_key));
      for (const m of metricsRes.rows) {
        if (m.skey && !activeKeys.has(m.skey) && !sectionsRes.rows.some((s) => s.id === m.homepage_section_id)) {
          items.push({
            id: m.homepage_section_id || null,
            section_key: m.skey,
            section_type: 'archived',
            display_name: `${m.skey} (Historical/Removed)`,
            display_order: 999,
            status: 'ARCHIVED',
            is_visible: false,
            impressions: m.impressions || 0,
            clicks: m.clicks || 0,
            secondaryInteractions: m.secondary_interactions || 0,
            ctrPct: m.impressions > 0 ? Number(((m.clicks / m.impressions) * 100).toFixed(2)) : null,
          });
        }
      }

      return { range: r, sections: items };
    });
  }

  static async getNavigationAnalytics(dateFilters = {}) {
    const r = resolveDateRange(dateFilters);
    return cache.wrap(`analytics:nav:${r.startIso}:${r.endIso}`, 20_000, async () => {
      const [navItems, navClicks] = await Promise.all([
        db.query(`SELECT id, label, url, menu_location, is_visible FROM website_navigation_items ORDER BY display_order ASC`),
        db.query(
          `SELECT COALESCE(telemetry_data->>'label', route_path) AS label,
                  route_path AS destination,
                  COUNT(*)::int AS clicks
           FROM website_analytics_events
           WHERE event_type = 'nav_click' AND event_timestamp BETWEEN $1 AND $2
           GROUP BY 1, 2 ORDER BY clicks DESC LIMIT 40`,
          [r.startIso, r.endIso]
        ),
      ]);
      return { range: r, navItems: navItems.rows, navClicks: navClicks.rows };
    });
  }

  // =========================================================================
  // 4. CONTENT ANALYTICS (NEWS, CIRCULARS, EVENTS, GALLERY, DOWNLOADS)
  // =========================================================================

  static async getContentAnalytics(dateFilters = {}) {
    const r = resolveDateRange(dateFilters);
    return cache.wrap(`analytics:content:${r.startIso}:${r.endIso}`, 20_000, async () => {
      const [newsEvRes, updStatsRes, circularStatsRes, eventsEvRes, galleryRes, dlEventsRes, docsRes] = await Promise.all([
        db.query(
          `SELECT COALESCE(source_record_id, route_path) AS record_id,
                  route_path,
                  COUNT(*) FILTER (WHERE event_type = 'news_view')::int AS views,
                  COUNT(DISTINCT anonymous_session_id) FILTER (WHERE event_type = 'news_view')::int AS unique_views,
                  COUNT(*) FILTER (WHERE event_type = 'news_share')::int AS shares
           FROM website_analytics_events
           WHERE event_type IN ('news_view', 'news_share') AND event_timestamp BETWEEN $1 AND $2
           GROUP BY 1, 2 ORDER BY views DESC LIMIT 30`,
          [r.startIso, r.endIso]
        ),
        db.query(
          `SELECT u.id, u.title, u.category, u.slug,
                  COUNT(DISTINCT i.id)::int AS impressions,
                  COUNT(DISTINCT c.id)::int AS clicks
           FROM website_homepage_updates u
           LEFT JOIN website_homepage_update_impressions i ON i.update_id = u.id AND i.viewed_at BETWEEN $1 AND $2
           LEFT JOIN website_homepage_update_clicks c ON c.update_id = u.id AND c.clicked_at BETWEEN $1 AND $2
           WHERE COALESCE(LOWER(u.audience_type), 'public') = 'public'
           GROUP BY u.id ORDER BY impressions DESC, clicks DESC LIMIT 30`,
          [r.startIso, r.endIso]
        ),
        db.query(
          `SELECT COALESCE(telemetry_data->>'category', 'all') AS category,
                  COUNT(*) FILTER (WHERE event_type = 'circular_view')::int AS views,
                  COUNT(*) FILTER (WHERE event_type IN ('download_click','download_complete') AND route_path LIKE '/circulars%')::int AS attachment_clicks
           FROM website_analytics_events
           WHERE event_timestamp BETWEEN $1 AND $2 AND (event_type = 'circular_view' OR route_path LIKE '/circulars%')
           GROUP BY 1 ORDER BY views DESC`,
          [r.startIso, r.endIso]
        ),
        db.query(
          `SELECT COALESCE(source_record_id, route_path) AS event_ref,
                  route_path,
                  COUNT(*) FILTER (WHERE event_type = 'event_view')::int AS views,
                  COUNT(*) FILTER (WHERE event_type = 'event_register_click')::int AS register_clicks
           FROM website_analytics_events
           WHERE event_type IN ('event_view', 'event_register_click') AND event_timestamp BETWEEN $1 AND $2
           GROUP BY 1, 2 ORDER BY views DESC LIMIT 30`,
          [r.startIso, r.endIso]
        ),
        db.query(
          `SELECT COALESCE(source_record_id, route_path) AS target_id,
                  COUNT(*) FILTER (WHERE event_type = 'gallery_view')::int AS album_views,
                  COUNT(*) FILTER (WHERE event_type = 'gallery_photo_open')::int AS photo_opens
           FROM website_analytics_events
           WHERE event_type IN ('gallery_view', 'gallery_photo_open') AND event_timestamp BETWEEN $1 AND $2
           GROUP BY 1 ORDER BY album_views DESC, photo_opens DESC LIMIT 30`,
          [r.startIso, r.endIso]
        ),
        db.query(
          `SELECT DATE_TRUNC('day', event_timestamp)::date AS day,
                  COUNT(*) FILTER (WHERE event_type = 'download_click')::int AS button_clicks,
                  COUNT(*) FILTER (WHERE event_type = 'download_complete')::int AS verified_downloads
           FROM website_analytics_events
           WHERE event_type IN ('download_click', 'download_complete') AND event_timestamp BETWEEN $1 AND $2
           GROUP BY 1 ORDER BY 1 ASC`,
          [r.startIso, r.endIso]
        ),
        db.query(
          `SELECT id, title, slug, category, file_size_label, download_count, status
           FROM website_public_documents WHERE status = 'published' ORDER BY download_count DESC LIMIT 40`
        ),
      ]);

      return {
        range: r,
        newsArticles: newsEvRes.rows,
        publicUpdatesEngagement: updStatsRes.rows,
        circularsByCategory: circularStatsRes.rows,
        eventsEngagement: eventsEvRes.rows,
        galleryEngagement: galleryRes.rows,
        downloadTrend: dlEventsRes.rows,
        publicDocuments: docsRes.rows,
      };
    });
  }

  // =========================================================================
  // 5. ENQUIRY & ADMISSION CONVERSION FUNNEL ANALYTICS
  // =========================================================================

  static async getEnquiryConversionAnalytics(dateFilters = {}) {
    const r = resolveDateRange(dateFilters);
    return cache.wrap(`analytics:conversions:${r.startIso}:${r.endIso}`, 20_000, async () => {
      const [evFunnelRes, enqStagesRes, byCategoryRes, bySourcePageRes, formBreakdownRes] = await Promise.all([
        db.query(
          `SELECT
             COUNT(DISTINCT anonymous_session_id) FILTER (WHERE event_type = 'page_view')::int AS public_page_sessions,
             COUNT(*) FILTER (WHERE event_type = 'form_view')::int AS form_views,
             COUNT(*) FILTER (WHERE event_type = 'form_start')::int AS form_starts,
             COUNT(*) FILTER (WHERE event_type = 'form_submit')::int AS tracked_submits,
             COUNT(*) FILTER (WHERE event_type = 'form_validation_error')::int AS validation_failures
           FROM website_analytics_events
           WHERE event_timestamp BETWEEN $1 AND $2`,
          [r.startIso, r.endIso]
        ),
        db.query(
          `SELECT
             COUNT(*)::int AS enquiries_received,
             COUNT(*) FILTER (WHERE assigned_to IS NOT NULL OR status IN ('assigned','in_progress','waiting_for_response','resolved','responded','closed'))::int AS enquiries_assigned,
             COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM website_enquiry_followups f WHERE f.enquiry_id = website_contact_enquiries.id AND f.completed_at IS NOT NULL))::int AS followups_completed,
             COUNT(*) FILTER (WHERE converted_application_id IS NOT NULL)::int AS draft_applications_created,
             COUNT(*) FILTER (WHERE enquiry_type = 'admission')::int AS admission_enquiries,
             COUNT(*) FILTER (WHERE enquiry_type = 'visit')::int AS visit_requests,
             COUNT(*) FILTER (WHERE enquiry_type = 'callback')::int AS callback_requests,
             COUNT(*) FILTER (WHERE enquiry_type NOT IN ('admission','visit','callback'))::int AS contact_other_enquiries
           FROM website_contact_enquiries
           WHERE created_at BETWEEN $1 AND $2`,
          [r.startIso, r.endIso]
        ),
        db.query(
          `SELECT COALESCE(enquiry_type, 'general') AS category, COUNT(*)::int AS count
           FROM website_contact_enquiries WHERE created_at BETWEEN $1 AND $2 GROUP BY 1 ORDER BY count DESC`,
          [r.startIso, r.endIso]
        ),
        db.query(
          `SELECT COALESCE(source_page, '/contact') AS source_page, COUNT(*)::int AS count
           FROM website_contact_enquiries WHERE created_at BETWEEN $1 AND $2 GROUP BY 1 ORDER BY count DESC LIMIT 15`,
          [r.startIso, r.endIso]
        ),
        db.query(
          `SELECT COALESCE(telemetry_data->>'form_key', source_record_id, 'contact_form') AS form_key,
                  COUNT(*) FILTER (WHERE event_type = 'form_view')::int AS views,
                  COUNT(*) FILTER (WHERE event_type = 'form_start')::int AS starts,
                  COUNT(*) FILTER (WHERE event_type = 'form_submit')::int AS submits,
                  COUNT(*) FILTER (WHERE event_type = 'form_validation_error')::int AS validation_errors
           FROM website_analytics_events
           WHERE event_type IN ('form_view','form_start','form_submit','form_validation_error')
             AND event_timestamp BETWEEN $1 AND $2
           GROUP BY 1 ORDER BY views DESC`,
          [r.startIso, r.endIso]
        ),
      ]);

      const f = evFunnelRes.rows[0] || {};
      const e = enqStagesRes.rows[0] || {};
      const pageSessions = f.public_page_sessions || 0;

      const funnel = [
        { stage: '1. Public Page Visits (Sessions)', count: pageSessions },
        { stage: '2. Enquiry Form Viewed', count: f.form_views || 0 },
        { stage: '3. Form Started', count: f.form_starts || 0 },
        { stage: '4. Form Submitted (Event)', count: f.tracked_submits || 0 },
        { stage: '5. Enquiry Stored in DB', count: e.enquiries_received || 0 },
        { stage: '6. Enquiry Assigned / Actioned', count: e.enquiries_assigned || 0 },
        { stage: '7. Follow-up Completed', count: e.followups_completed || 0 },
        { stage: '8. Eligible Application Draft Created', count: e.draft_applications_created || 0 },
      ];

      return {
        range: r,
        summary: {
          ...f,
          ...e,
          conversionRatePct: pageSessions > 0 ? Number(((e.enquiries_received / pageSessions) * 100).toFixed(2)) : null,
          abandonmentRatePct: f.form_starts > 0 ? Number((((Math.max(0, f.form_starts - (f.tracked_submits || 0))) / f.form_starts) * 100).toFixed(1)) : null,
        },
        funnel,
        byCategory: byCategoryRes.rows,
        bySourcePage: bySourcePageRes.rows,
        forms: formBreakdownRes.rows,
      };
    });
  }

  // =========================================================================
  // 6. TRAFFIC SOURCES, DEVICES, GEOGRAPHY, JOURNEYS & PERFORMANCE + SEO
  // =========================================================================

  static async getAcquisitionAndTechAnalytics(dateFilters = {}) {
    const r = resolveDateRange(dateFilters);
    return cache.wrap(`analytics:acq:${r.startIso}:${r.endIso}`, 20_000, async () => {
      const [sourcesRes, devicesRes, browsersRes, osRes, screenRes, geoRes, journeyRes, visitorTypeRes] = await Promise.all([
        db.query(
          `SELECT referrer_category AS source,
                  COUNT(*)::int AS sessions,
                  COALESCE(SUM(page_view_count), 0)::int AS page_views
           FROM website_analytics_sessions WHERE started_at BETWEEN $1 AND $2 GROUP BY 1 ORDER BY sessions DESC`,
          [r.startIso, r.endIso]
        ),
        db.query(`SELECT device_category AS label, COUNT(*)::int AS count FROM website_analytics_sessions WHERE started_at BETWEEN $1 AND $2 GROUP BY 1 ORDER BY count DESC`, [r.startIso, r.endIso]),
        db.query(`SELECT browser_family AS label, COUNT(*)::int AS count FROM website_analytics_sessions WHERE started_at BETWEEN $1 AND $2 GROUP BY 1 ORDER BY count DESC`, [r.startIso, r.endIso]),
        db.query(`SELECT os_family AS label, COUNT(*)::int AS count FROM website_analytics_sessions WHERE started_at BETWEEN $1 AND $2 GROUP BY 1 ORDER BY count DESC`, [r.startIso, r.endIso]),
        db.query(`SELECT screen_tier AS label, COUNT(*)::int AS count FROM website_analytics_sessions WHERE started_at BETWEEN $1 AND $2 GROUP BY 1 ORDER BY count DESC`, [r.startIso, r.endIso]),
        db.query(
          `SELECT region_country AS country, region_state AS state, region_city AS city, COUNT(*)::int AS sessions
           FROM website_analytics_sessions WHERE started_at BETWEEN $1 AND $2
           GROUP BY 1, 2, 3 ORDER BY sessions DESC LIMIT 40`,
          [r.startIso, r.endIso]
        ),
        db.query(
          `SELECT COALESCE(prev_route_path, '(entry)') AS from_path, route_path AS to_path, COUNT(*)::int AS transitions
           FROM website_analytics_events
           WHERE event_type = 'page_view' AND event_timestamp BETWEEN $1 AND $2
           GROUP BY 1, 2 ORDER BY transitions DESC LIMIT 25`,
          [r.startIso, r.endIso]
        ),
        db.query(
          `SELECT is_returning, COUNT(*)::int AS sessions, ROUND(AVG(page_view_count)::numeric, 1) AS avg_pages_per_session, ROUND(AVG(engagement_seconds)::numeric, 1) AS avg_engagement_sec
           FROM website_analytics_sessions WHERE started_at BETWEEN $1 AND $2 GROUP BY 1`,
          [r.startIso, r.endIso]
        ),
      ]);

      return {
        range: r,
        sources: sourcesRes.rows,
        devices: devicesRes.rows,
        browsers: browsersRes.rows,
        operatingSystems: osRes.rows,
        screenTiers: screenRes.rows,
        geography: geoRes.rows,
        journeys: journeyRes.rows,
        returningBreakdown: visitorTypeRes.rows,
      };
    });
  }

  static async getPerformanceAndSeoAnalytics(dateFilters = {}) {
    const r = resolveDateRange(dateFilters);
    return cache.wrap(`analytics:perf:${r.startIso}:${r.endIso}`, 20_000, async () => {
      const [rumByPageRes, rumByDeviceRes, errRes, gscRes, seoAuditRes] = await Promise.all([
        db.query(
          `SELECT route_path,
                  COUNT(*)::int AS samples,
                  ROUND(AVG(NULLIF((telemetry_data->>'lcp_ms')::numeric, 0)), 0) AS avg_lcp_ms,
                  ROUND(AVG(NULLIF((telemetry_data->>'inp_ms')::numeric, 0)), 0) AS avg_inp_ms,
                  ROUND(AVG(NULLIF((telemetry_data->>'cls')::numeric, -1)), 3) AS avg_cls,
                  ROUND(AVG(NULLIF((telemetry_data->>'load_ms')::numeric, 0)), 0) AS avg_load_ms
           FROM website_analytics_events
           WHERE event_type = 'web_vital' AND event_timestamp BETWEEN $1 AND $2
           GROUP BY 1 ORDER BY samples DESC LIMIT 20`,
          [r.startIso, r.endIso]
        ),
        db.query(
          `SELECT device_category,
                  COUNT(*)::int AS samples,
                  ROUND(AVG(NULLIF((telemetry_data->>'lcp_ms')::numeric, 0)), 0) AS avg_lcp_ms,
                  ROUND(AVG(NULLIF((telemetry_data->>'load_ms')::numeric, 0)), 0) AS avg_load_ms
           FROM website_analytics_events
           WHERE event_type = 'web_vital' AND event_timestamp BETWEEN $1 AND $2
           GROUP BY 1`,
          [r.startIso, r.endIso]
        ),
        db.query(
          `SELECT route_path, COALESCE(telemetry_data->>'error_type', 'resource') AS error_type, COUNT(*)::int AS count
           FROM website_analytics_events
           WHERE event_type = 'resource_error' AND event_timestamp BETWEEN $1 AND $2
           GROUP BY 1, 2 ORDER BY count DESC LIMIT 20`,
          [r.startIso, r.endIso]
        ),
        db.query(`SELECT provider, property_identifier, connection_status, last_successful_sync, cached_metrics FROM website_search_console_connections ORDER BY id ASC LIMIT 1`).catch(() => ({ rows: [] })),
        db.query(`SELECT id, status, pages_checked, issues_found, checks_passed, summary_stats, started_at, completed_at FROM website_seo_audit_runs ORDER BY started_at DESC LIMIT 5`).catch(() => ({ rows: [] })),
      ]);

      return {
        range: r,
        realUserMeasurements: {
          byPage: rumByPageRes.rows,
          byDevice: rumByDeviceRes.rows,
          resourceErrors: errRes.rows,
        },
        searchConsole: gscRes.rows[0] || { connection_status: 'disconnected', note: 'Configure authorized Google Search Console integration in Website Management -> SEO to inspect real impressions and clicks.' },
        laboratoryAudits: seoAuditRes.rows,
      };
    });
  }

  // =========================================================================
  // 7. CAMPAIGNS, WIDGET CUSTOMIZATION, SAVED REPORTS, EXPORTS & RETENTION
  // =========================================================================

  static async listCampaignAnalytics(dateFilters = {}) {
    const r = resolveDateRange(dateFilters);
    const [campRes, sessUtmRes, enqUtmRes] = await Promise.all([
      db.query(
        `SELECT c.*, ac.title AS linked_admission_title
         FROM website_analytics_campaigns c
         LEFT JOIN admission_campaigns ac ON ac.id = c.linked_admission_campaign_id
         ORDER BY c.created_at DESC`
      ),
      db.query(
        `SELECT utm_campaign, COUNT(*)::int AS sessions, COALESCE(SUM(page_view_count), 0)::int AS page_views
         FROM website_analytics_sessions
         WHERE started_at BETWEEN $1 AND $2 AND utm_campaign IS NOT NULL
         GROUP BY 1`,
        [r.startIso, r.endIso]
      ),
      db.query(
        `SELECT custom_fields_json->'_attribution'->>'utm_campaign' AS utm_campaign, COUNT(*)::int AS enquiries
         FROM website_contact_enquiries
         WHERE created_at BETWEEN $1 AND $2 AND custom_fields_json->'_attribution'->>'utm_campaign' IS NOT NULL
         GROUP BY 1`,
        [r.startIso, r.endIso]
      ),
    ]);

    const sessMap = new Map(sessUtmRes.rows.map((x) => [x.utm_campaign, x]));
    const enqMap = new Map(enqUtmRes.rows.map((x) => [x.utm_campaign, x.enquiries]));
    return campRes.rows.map((c) => {
      const s = sessMap.get(c.campaign_identifier) || {};
      return {
        ...c,
        sessions: s.sessions || 0,
        pageViews: s.page_views || 0,
        enquiryConversions: enqMap.get(c.campaign_identifier) || 0,
      };
    });
  }

  static async upsertCampaign(payload, actor) {
    const who = resolveActor(actor);
    const name = sanitizePlainText(payload.campaign_name || '').slice(0, 180);
    const identifier = sanitizePlainText(payload.campaign_identifier || name).toLowerCase().replace(/[^a-z0-9_-]+/g, '_').slice(0, 120);
    if (!name || !identifier) throw ApiError.badRequest('Campaign name and identifier are required.');

    const res = await db.query(
      `INSERT INTO website_analytics_campaigns
        (campaign_name, campaign_source, campaign_medium, campaign_identifier, campaign_category, linked_admission_campaign_id, destination_url, start_date, end_date, status, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       ON CONFLICT (campaign_identifier) DO UPDATE SET
         campaign_name = EXCLUDED.campaign_name,
         campaign_source = EXCLUDED.campaign_source,
         campaign_medium = EXCLUDED.campaign_medium,
         campaign_category = EXCLUDED.campaign_category,
         linked_admission_campaign_id = EXCLUDED.linked_admission_campaign_id,
         destination_url = EXCLUDED.destination_url,
         start_date = EXCLUDED.start_date,
         end_date = EXCLUDED.end_date,
         status = EXCLUDED.status,
         updated_at = CURRENT_TIMESTAMP
       RETURNING *`,
      [
        name,
        sanitizePlainText(payload.campaign_source || 'website').slice(0, 100),
        sanitizePlainText(payload.campaign_medium || 'banner').slice(0, 100),
        identifier,
        sanitizePlainText(payload.campaign_category || 'admission').slice(0, 60),
        payload.linked_admission_campaign_id || null,
        sanitizeSafeUrl(payload.destination_url || '/admissions'),
        payload.start_date || null,
        payload.end_date || null,
        sanitizePlainText(payload.status || 'active').slice(0, 30),
        who.id,
      ]
    );
    await logAudit(actor, 'CAMPAIGN_SAVED', { campaignIdentifier: identifier });
    return res.rows[0];
  }

  static async deleteCampaign(id, actor) {
    const res = await db.query(`DELETE FROM website_analytics_campaigns WHERE id = $1 RETURNING id, campaign_identifier`, [id]);
    if (!res.rows[0]) throw ApiError.notFound('Campaign not found.');
    await logAudit(actor, 'CAMPAIGN_DELETED', { campaignId: id });
    return { deleted: true, id };
  }

  static async getDashboardPreferences(userId) {
    const [cfgRes, prefRes] = await Promise.all([
      db.query(`SELECT * FROM dashboard_configurations WHERE dashboard_key = 'website_analytics' LIMIT 1`),
      userId
        ? db.query(`SELECT * FROM dashboard_widget_preferences WHERE user_id = $1 AND dashboard_key = 'website_analytics' LIMIT 1`, [userId])
        : Promise.resolve({ rows: [] }),
    ]);
    return {
      configuration: cfgRes.rows[0] || {},
      userPreferences: prefRes.rows[0] || null,
    };
  }

  static async saveDashboardPreferences(userId, payload, actor) {
    const res = await db.query(
      `INSERT INTO dashboard_widget_preferences (user_id, dashboard_key, widgets_layout, saved_filters, default_date_preset)
       VALUES ($1, 'website_analytics', $2, $3, $4)
       ON CONFLICT DO NOTHING
       RETURNING *`,
      [
        userId,
        JSON.stringify(Array.isArray(payload.widgets_layout) ? payload.widgets_layout : []),
        JSON.stringify(payload.saved_filters || {}),
        sanitizePlainText(payload.default_date_preset || 'last_30_days').slice(0, 40),
      ]
    );
    let row = res.rows[0];
    if (!row) {
      const upd = await db.query(
        `UPDATE dashboard_widget_preferences
         SET widgets_layout = $1, saved_filters = $2, default_date_preset = $3, updated_at = CURRENT_TIMESTAMP
         WHERE user_id = $4 AND dashboard_key = 'website_analytics'
         RETURNING *`,
        [
          JSON.stringify(Array.isArray(payload.widgets_layout) ? payload.widgets_layout : []),
          JSON.stringify(payload.saved_filters || {}),
          sanitizePlainText(payload.default_date_preset || 'last_30_days').slice(0, 40),
          userId,
        ]
      );
      row = upd.rows[0];
    }
    await logAudit(actor, 'ANALYTICS_DASHBOARD_CUSTOMIZED', { defaultDatePreset: payload.default_date_preset });
    return row;
  }

  static async listSavedReports() {
    const res = await db.query(
      `SELECT * FROM dashboard_saved_reports WHERE category IN ('website_analytics', 'website_scheduled_analytics') ORDER BY created_at DESC`
    );
    return res.rows;
  }

  static async saveReport(payload, actor) {
    const who = resolveActor(actor);
    const title = sanitizePlainText(payload.title || '').slice(0, 180);
    if (!title) throw ApiError.badRequest('Report title is required.');
    const res = await db.query(
      `INSERT INTO dashboard_saved_reports (title, category, filters_json, created_by, created_by_role, is_shared, schedule_cron)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [
        title,
        payload.schedule_cron ? 'website_scheduled_analytics' : 'website_analytics',
        JSON.stringify(payload.filters_json || {}),
        who.id,
        who.role,
        payload.is_shared !== false,
        payload.schedule_cron ? sanitizePlainText(payload.schedule_cron).slice(0, 60) : null,
      ]
    );
    await logAudit(actor, 'ANALYTICS_REPORT_SAVED', { title, scheduled: Boolean(payload.schedule_cron) });
    return res.rows[0];
  }

  static async deleteSavedReport(id, actor) {
    const res = await db.query(`DELETE FROM dashboard_saved_reports WHERE id = $1 RETURNING id`, [id]);
    if (!res.rows[0]) throw ApiError.notFound('Saved report not found.');
    await logAudit(actor, 'ANALYTICS_REPORT_DELETED', { id });
    return { deleted: true, id };
  }

  static async listEventDefinitions() {
    const res = await db.query(`SELECT * FROM website_analytics_event_definitions ORDER BY event_category ASC, event_name ASC`);
    return res.rows;
  }

  static async toggleEventDefinition(id, isEnabled, actor) {
    const res = await db.query(
      `UPDATE website_analytics_event_definitions SET is_enabled = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 RETURNING *`,
      [Boolean(isEnabled), id]
    );
    if (!res.rows[0]) throw ApiError.notFound('Event definition not found.');
    cache.del('analytics:event-defs:map');
    await logAudit(actor, 'EVENT_DEFINITION_TOGGLED', { eventName: res.rows[0].event_name, isEnabled: Boolean(isEnabled) });
    return res.rows[0];
  }

  static async runDailyRollup(actor = null) {
    const res = await db.query(
      `INSERT INTO website_analytics_daily_aggregates (aggregation_date, metric_type, entity_type, entity_id, metric_value)
       SELECT DATE_TRUNC('day', event_timestamp)::date AS aggregation_date,
              event_type AS metric_type,
              'route' AS entity_type,
              route_path AS entity_id,
              COUNT(*)::bigint AS metric_value
       FROM website_analytics_events
       WHERE event_timestamp >= NOW() - INTERVAL '7 days'
       GROUP BY 1, 2, 4
       ON CONFLICT (aggregation_date, metric_type, entity_type, entity_id)
       DO UPDATE SET metric_value = EXCLUDED.metric_value, updated_at = CURRENT_TIMESTAMP
       RETURNING id`
    );
    await logAudit(actor, 'DAILY_AGGREGATION_EXECUTED', { rowsUpdated: res.rows.length });
    return { aggregatedRows: res.rows.length };
  }

  static async runRetentionPurge(actor) {
    const p = await this.getPrivacySettings();
    const days = Math.max(30, Number(p.retention_days) || 365);
    const [evDel, sessDel] = await Promise.all([
      db.query(`DELETE FROM website_analytics_events WHERE created_at < NOW() - ($1 || ' days')::interval RETURNING id`, [days]),
      db.query(`DELETE FROM website_analytics_sessions WHERE last_activity_at < NOW() - ($1 || ' days')::interval RETURNING id`, [days]),
    ]);
    await logAudit(actor, 'RETENTION_PURGE_EXECUTED', { retentionDays: days, eventsDeleted: evDel.rows.length, sessionsDeleted: sessDel.rows.length });
    cache.invalidatePrefix('analytics:');
    return { retentionDays: days, eventsDeleted: evDel.rows.length, sessionsDeleted: sessDel.rows.length };
  }

  static async listAuditLogs(limit = 80) {
    const safeLimit = Math.min(200, Math.max(10, parseInt(limit, 10) || 80));
    const res = await db.query(`SELECT * FROM website_analytics_audit_logs ORDER BY created_at DESC LIMIT $1`, [safeLimit]);
    return res.rows;
  }

  static async exportCsvReport(dateFilters = {}, reportScope = 'pages', actor = null) {
    await logAudit(actor, 'ANALYTICS_CSV_EXPORTED', { reportScope, ...dateFilters });
    if (reportScope === 'sections') {
      const data = await this.getHomepageSectionAnalytics(dateFilters);
      const header = ['Section Key', 'Section Type', 'Display Name', 'Order', 'Status', 'Impressions', 'Clicks', 'CTR %'];
      return [
        header.map(escapeCsv).join(','),
        ...data.sections.map((s) =>
          [s.section_key, s.section_type, s.display_name, s.display_order, s.status, s.impressions, s.clicks, s.ctrPct ?? 'N/A'].map(escapeCsv).join(',')
        ),
      ].join('\n');
    }
    const data = await this.getPageAnalytics(dateFilters);
    const header = ['Page Title', 'Route Path', 'Type', 'Status', 'Views', 'Unique Views', 'Entries', 'Exits', 'Avg Engagement (s)', 'Enquiries', 'Conversion %'];
    return [
      header.map(escapeCsv).join(','),
      ...data.pages.map((p) =>
        [p.title, p.route_path, p.page_type, p.status, p.views, p.uniqueViews, p.entries, p.exits, p.avgEngagementSec ?? 'N/A', p.enquiriesAttributed, p.conversionRatePct ?? 'N/A'].map(escapeCsv).join(',')
      ),
    ].join('\n');
  }
}

export default AnalyticsService;
