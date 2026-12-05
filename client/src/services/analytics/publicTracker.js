/**
 * Privacy-First Non-Blocking Public Website Analytics Tracker
 * - Batches up to 15 events per flush via fetch(..., { keepalive: true }) or sendBeacon
 * - Strictly excludes emails, phones, names, messages, passwords & raw IPs
 * - Enforces tracking_mode & consent choice seamlessly without blocking UI rendering
 */

import { fetchCachedPublic } from '../cache/publicDataCache';

const SESSION_KEY = 'cms_anon_session_v1';
const VISITOR_KEY = 'cms_anon_visitor_v1';
const CONSENT_KEY = 'cms_analytics_consent_v1';
const UTM_KEY = 'cms_analytics_utm_v1';

const NON_ESSENTIAL = new Set([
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

let privacyConfig = { trackingMode: 'consent_required', collectWebVitals: true, banner: {} };
let privacyLoaded = false;
let queue = [];
let flushTimer = null;
const sentKeys = new Set();
let lastRoute = null;
let routeEnteredAt = Date.now();
const consentListeners = new Set();

function randomId(prefix = 'id') {
  try {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) return `${prefix}_${crypto.randomUUID()}`;
  } catch {
    // fallback
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function getOrCreateSessionId() {
  try {
    let s = sessionStorage.getItem(SESSION_KEY);
    if (!s) {
      s = randomId('sess');
      sessionStorage.setItem(SESSION_KEY, s);
    }
    return s;
  } catch {
    return randomId('sess');
  }
}

export function getConsentState() {
  try {
    return localStorage.getItem(CONSENT_KEY) || '';
  } catch {
    return '';
  }
}

export function setConsentState(choice) {
  const val = choice === 'accepted' ? 'accepted' : 'declined';
  try {
    localStorage.setItem(CONSENT_KEY, val);
    if (val === 'accepted' && !localStorage.getItem(VISITOR_KEY)) {
      localStorage.setItem(VISITOR_KEY, randomId('vis'));
    } else if (val === 'declined') {
      localStorage.removeItem(VISITOR_KEY);
    }
  } catch {
    // ignore storage limits
  }
  consentListeners.forEach((cb) => cb(val));
}

export function subscribePrivacyState(cb) {
  consentListeners.add(cb);
  return () => consentListeners.delete(cb);
}

function getUtmParams() {
  try {
    const params = new URLSearchParams(window.location.search);
    const utm_source = params.get('utm_source');
    const utm_medium = params.get('utm_medium');
    const utm_campaign = params.get('utm_campaign');
    if (utm_source || utm_medium || utm_campaign) {
      const data = { utm_source, utm_medium, utm_campaign };
      sessionStorage.setItem(UTM_KEY, JSON.stringify(data));
      return data;
    }
    const stored = sessionStorage.getItem(UTM_KEY);
    return stored ? JSON.parse(stored) : {};
  } catch {
    return {};
  }
}

function getScreenTier() {
  if (typeof window === 'undefined') return 'desktop';
  const w = window.innerWidth || 1280;
  if (w < 480) return 'small_mobile';
  if (w < 768) return 'mobile';
  if (w < 1024) return 'tablet';
  if (w < 1440) return 'desktop';
  return 'wide';
}

export async function loadAnalyticsPrivacyConfig() {
  if (privacyLoaded) return privacyConfig;
  try {
    const data = await fetchCachedPublic('/public/analytics/privacy', { ttlMs: 60_000 });
    if (data) privacyConfig = data;
  } catch {
    // fail-open cleanly
  } finally {
    privacyLoaded = true;
  }
  return privacyConfig;
}

export function getAnalyticsAttribution() {
  const utm = getUtmParams();
  return {
    analytics_session_id: getOrCreateSessionId(),
    utm_source: utm.utm_source || null,
    utm_medium: utm.utm_medium || null,
    utm_campaign: utm.utm_campaign || null,
    referrer_category: utm.utm_campaign ? 'campaign' : document.referrer ? 'referral' : 'direct',
  };
}

export function flushAnalyticsQueue() {
  if (!queue.length) return;
  const batch = queue.splice(0, 20);
  const endpoint = `${(import.meta.env?.VITE_API_URL || '/api/v1').replace(/\/$/, '')}/public/analytics/events`;
  const body = JSON.stringify({ events: batch });
  try {
    if (typeof navigator !== 'undefined' && navigator.sendBeacon && document.visibilityState === 'hidden') {
      const blob = new Blob([body], { type: 'application/json' });
      navigator.sendBeacon(endpoint, blob);
    } else {
      fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        keepalive: true,
      }).catch(() => {});
    }
  } catch {
    // Never interrupt UX on analytics transport errors
  }
}

export async function trackAnalyticsEvent({
  event_type,
  event_name,
  route_path,
  prev_route_path = null,
  homepage_section_id = null,
  section_key = null,
  source_module = null,
  source_record_id = null,
  engagement_duration_ms = null,
  telemetry_data = {},
  dedupeKey = null,
}) {
  if (typeof window === 'undefined') return;
  if (window.location.pathname.startsWith('/admin') || window.location.pathname.startsWith('/dashboard')) return;

  await loadAnalyticsPrivacyConfig();
  if (privacyConfig.trackingMode === 'disabled') return;

  const consentChoice = getConsentState();
  const effectiveConsent =
    consentChoice === 'accepted' ? 'accepted' : consentChoice === 'declined' ? 'declined' : 'essential_only';

  if (privacyConfig.trackingMode === 'essential_only' && NON_ESSENTIAL.has(event_type)) return;
  if (privacyConfig.trackingMode === 'consent_required' && NON_ESSENTIAL.has(event_type) && effectiveConsent !== 'accepted') return;

  if (dedupeKey && sentKeys.has(dedupeKey)) return;
  if (dedupeKey) {
    sentKeys.add(dedupeKey);
    if (sentKeys.size > 400) sentKeys.clear();
  }

  let visitorHash = null;
  let isReturning = false;
  if (effectiveConsent === 'accepted') {
    try {
      const existing = localStorage.getItem(VISITOR_KEY);
      if (existing) {
        visitorHash = existing;
        isReturning = true;
      }
    } catch {
      // ignore
    }
  }

  queue.push({
    client_event_id: dedupeKey || randomId('evt'),
    event_type,
    event_name: event_name || event_type,
    anonymous_session_id: getOrCreateSessionId(),
    visitor_hash: visitorHash,
    is_returning: isReturning,
    route_path: route_path || window.location.pathname || '/',
    prev_route_path,
    homepage_section_id,
    section_key,
    source_module,
    source_record_id: source_record_id ? String(source_record_id) : null,
    engagement_duration_ms,
    referrer: document.referrer || '',
    campaign_metadata: getUtmParams(),
    screen_tier: getScreenTier(),
    telemetry_data,
    consent_state: effectiveConsent,
  });

  if (queue.length >= 10) {
    flushAnalyticsQueue();
  } else if (!flushTimer) {
    flushTimer = setTimeout(() => {
      flushTimer = null;
      flushAnalyticsQueue();
    }, 2200);
  }
}

export function trackRouteTransition(nextPath) {
  const cleanNext = nextPath || '/';
  const now = Date.now();
  if (lastRoute && lastRoute !== cleanNext) {
    trackAnalyticsEvent({
      event_type: 'page_exit',
      route_path: lastRoute,
      engagement_duration_ms: Math.max(500, Math.min(1_800_000, now - routeEnteredAt)),
    });
  }
  const prev = lastRoute;
  lastRoute = cleanNext;
  routeEnteredAt = now;
  trackAnalyticsEvent({
    event_type: 'page_view',
    route_path: cleanNext,
    prev_route_path: prev,
    dedupeKey: `pv:${getOrCreateSessionId()}:${cleanNext}:${Math.floor(now / 1500)}`,
  });
}

let vitalsInitialized = false;
export function initWebVitalsCapture(routePath = '/') {
  if (vitalsInitialized || typeof window === 'undefined' || !('PerformanceObserver' in window)) return;
  vitalsInitialized = true;
  try {
    const metrics = { load_ms: 0, lcp_ms: 0, cls: 0 };
    const nav = performance.getEntriesByType?.('navigation')?.[0];
    if (nav && nav.loadEventEnd > 0) {
      metrics.load_ms = Math.round(nav.loadEventEnd - nav.startTime);
    }
    const lcpObs = new PerformanceObserver((list) => {
      const last = list.getEntries().pop();
      if (last) metrics.lcp_ms = Math.round(last.startTime);
    });
    lcpObs.observe({ type: 'largest-contentful-paint', buffered: true });

    const clsObs = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (!entry.hadRecentInput) metrics.cls += entry.value || 0;
      }
    });
    clsObs.observe({ type: 'layout-shift', buffered: true });

    setTimeout(() => {
      trackAnalyticsEvent({
        event_type: 'web_vital',
        route_path: routePath,
        telemetry_data: {
          load_ms: metrics.load_ms || null,
          lcp_ms: metrics.lcp_ms || null,
          cls: Number(metrics.cls.toFixed(3)),
        },
        dedupeKey: `wv:${getOrCreateSessionId()}:${routePath}`,
      });
    }, 4500);
  } catch {
    // ignore unsupported PerformanceObserver entries
  }
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      if (lastRoute) {
        trackAnalyticsEvent({
          event_type: 'page_exit',
          route_path: lastRoute,
          engagement_duration_ms: Math.max(500, Math.min(1_800_000, Date.now() - routeEnteredAt)),
        });
      }
      flushAnalyticsQueue();
    }
  });
}
