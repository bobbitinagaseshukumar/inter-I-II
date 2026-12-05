import { apiClient } from '../api/apiClient';

const MAX_MEMORY_ENTRIES = 80;
const STORAGE_KEY = 'apex_public_swr_cache_v1';
const SESSION_HASH_KEY = 'apex_anon_session_id';

const BLOCKED_PRIVATE_PATTERNS = [
  '/auth',
  '/student',
  '/guardian',
  '/portal',
  '/marks',
  '/exam',
  '/fee',
  '/payment',
  '/admin',
  '/security',
  '/chairman',
  '/cms/homepage/draft',
  '/homepage-updates',
];

function isSafePublicUrl(url) {
  const s = String(url || '').toLowerCase();
  if (!s.startsWith('/public/')) return false;
  return !BLOCKED_PRIVATE_PATTERNS.some((p) => s.includes(p.toLowerCase()));
}

class BoundedPublicCache {
  constructor(maxEntries = MAX_MEMORY_ENTRIES) {
    this.maxEntries = maxEntries;
    this.map = new Map();
    this.inflight = new Map();
    this.listeners = new Set();
    this.versions = { updatesVersion: null, bootstrapVersion: null, themeVersion: null };
    this._hydrateFromSessionStorage();
  }

  _hydrateFromSessionStorage() {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    try {
      const raw = window.sessionStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return;
      if (parsed.versions) this.versions = parsed.versions;
      const now = Date.now();
      for (const [key, entry] of Object.entries(parsed.entries || {})) {
        if (!isSafePublicUrl(entry.url || key)) continue;
        if (entry.maxAgeAt && entry.maxAgeAt < now) continue;
        this.map.set(key, entry);
      }
      this._evictOverflow();
    } catch {
      // Ignore corrupt sessionStorage
    }
  }

  _persistToSessionStorage() {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    try {
      const entries = {};
      for (const [k, v] of this.map.entries()) {
        entries[k] = v;
      }
      const serialized = JSON.stringify({ versions: this.versions, entries });
      // Cap persisted storage under ~900KB to prevent quota bloat
      if (serialized.length < 900_000) {
        window.sessionStorage.setItem(STORAGE_KEY, serialized);
      }
    } catch {
      // Quota exceeded or disabled
    }
  }

  _evictOverflow() {
    while (this.map.size > this.maxEntries) {
      const oldestKey = this.map.keys().next().value;
      if (oldestKey !== undefined) {
        this.map.delete(oldestKey);
      } else {
        break;
      }
    }
  }

  buildKey(url, params = null) {
    if (!params || Object.keys(params).length === 0) return url;
    const qs = new URLSearchParams(
      Object.entries(params)
        .filter(([, v]) => v !== undefined && v !== null && v !== '')
        .sort(([a], [b]) => a.localeCompare(b))
    ).toString();
    return qs ? `${url}?${qs}` : url;
  }

  getSnapshot(key) {
    const entry = this.map.get(key);
    if (!entry) return null;
    if (entry.maxAgeAt && entry.maxAgeAt <= Date.now()) {
      this.map.delete(key);
      return null;
    }
    // Touch LRU order
    this.map.delete(key);
    this.map.set(key, entry);
    return entry;
  }

  setEntry(key, url, data, { ttlMs = 60_000, maxAgeMs = 15 * 60_000, version = null } = {}) {
    if (!isSafePublicUrl(url)) return;
    const now = Date.now();
    const entry = {
      url,
      data,
      version,
      fetchedAt: now,
      staleAt: now + ttlMs,
      maxAgeAt: now + maxAgeMs,
    };
    this.map.delete(key);
    this.map.set(key, entry);
    this._evictOverflow();
    this._persistToSessionStorage();
  }

  invalidatePrefix(prefix) {
    let removed = 0;
    for (const k of this.map.keys()) {
      if (k.startsWith(prefix)) {
        this.map.delete(k);
        removed++;
      }
    }
    if (removed > 0) {
      this._persistToSessionStorage();
      this.notify({ type: 'invalidated', prefix });
    }
    return removed;
  }

  clearAll() {
    this.map.clear();
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.removeItem(STORAGE_KEY);
    }
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify(event) {
    for (const fn of this.listeners) {
      try {
        fn(event);
      } catch {
        // Ignore subscriber failure
      }
    }
  }

  async fetchCached(url, { params = null, ttlMs = 60_000, maxAgeMs = 15 * 60_000, forceRefresh = false } = {}) {
    if (!isSafePublicUrl(url)) {
      const res = await apiClient.get(url, params ? { params } : undefined);
      return res?.data ?? res;
    }

    const key = this.buildKey(url, params);
    const cached = this.getSnapshot(key);
    const now = Date.now();

    if (!forceRefresh && cached) {
      // Fresh cache hit: immediate return, 0 network requests
      if (cached.staleAt > now) {
        return cached.data;
      }
      // Stale-while-revalidate: trigger background refresh and return cached immediately
      this._revalidateInBackground(key, url, params, { ttlMs, maxAgeMs, cached });
      return cached.data;
    }

    return this._revalidateInBackground(key, url, params, { ttlMs, maxAgeMs, cached });
  }

  async _revalidateInBackground(key, url, params, { ttlMs, maxAgeMs, cached }) {
    if (this.inflight.has(key)) {
      return this.inflight.get(key);
    }

    const promise = apiClient
      .get(url, params ? { params } : undefined)
      .then((res) => {
        const data = res?.data ?? res;
        this.setEntry(key, url, data, { ttlMs, maxAgeMs, version: res?.cache?.version || null });
        this.notify({ type: 'updated', key, url, data });
        return data;
      })
      .catch((err) => {
        // Preserve valid cached data if network drops!
        if (cached?.data !== undefined) {
          return cached.data;
        }
        throw err;
      })
      .finally(() => {
        this.inflight.delete(key);
      });

    this.inflight.set(key, promise);
    return promise;
  }

  async checkServerCacheVersions() {
    try {
      const res = await apiClient.get('/public/cache-version');
      const v = res?.data;
      if (!v) return false;
      const prev = this.versions || {};
      let changed = false;

      if (prev.updatesVersion && prev.updatesVersion !== v.updatesVersion) {
        this.invalidatePrefix('/public/homepage-updates');
        this.invalidatePrefix('/public/homepage-bundle');
        this.invalidatePrefix('/public/news');
        this.invalidatePrefix('/public/notices');
        changed = true;
      }
      if ((prev.bootstrapVersion && prev.bootstrapVersion !== v.bootstrapVersion) || (prev.themeVersion && prev.themeVersion !== v.themeVersion)) {
        this.invalidatePrefix('/public/bootstrap');
        this.invalidatePrefix('/public/branches');
        this.invalidatePrefix('/public/faculty');
        this.invalidatePrefix('/public/pages');
        changed = true;
      }
      if (prev.seoVersion && prev.seoVersion !== v.seoVersion) {
        this.invalidatePrefix('/public/seo-meta');
        changed = true;
      }

      this.versions = v;
      this._persistToSessionStorage();
      if (changed) {
        this.notify({ type: 'version_bumped', versions: v });
      }
      return changed;
    } catch {
      return false;
    }
  }
}

export const publicDataCache = new BoundedPublicCache();

export function fetchCachedPublic(url, options = {}) {
  return publicDataCache.fetchCached(url, options);
}

export function getPublicCachedSnapshot(url, params = null) {
  const key = publicDataCache.buildKey(url, params);
  return publicDataCache.getSnapshot(key)?.data ?? null;
}

export function getAnonymousSessionId() {
  if (typeof window === 'undefined') return 'ssr';
  try {
    let id = window.sessionStorage.getItem(SESSION_HASH_KEY);
    if (!id) {
      id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
      window.sessionStorage.setItem(SESSION_HASH_KEY, id);
    }
    return id;
  } catch {
    return 'anon';
  }
}

const PREFETCH_MAP = {
  '/academics/branches': ['/public/branches'],
  '/branches': ['/public/branches'],
  '/faculty': ['/public/faculty'],
  '/faculty-directory': ['/public/faculty'],
  '/events': ['/public/events', '/public/news', '/public/notices'],
  '/news': ['/public/news', '/public/notices'],
  '/announcements': ['/public/notices', '/public/homepage-updates'],
  '/gallery': ['/public/gallery'],
  '/downloads': ['/public/documents'],
};

export function prefetchPublicRouteData(routePath) {
  if (!routePath) return;
  const clean = String(routePath).split('?')[0].split('#')[0];
  const targets = PREFETCH_MAP[clean];
  if (targets) {
    for (const ep of targets) {
      fetchCachedPublic(ep, { ttlMs: 90_000 }).catch(() => {});
    }
  }
}
