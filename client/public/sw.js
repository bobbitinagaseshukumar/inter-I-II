const STATIC_CACHE = 'apex-static-v3';
const MEDIA_CACHE = 'apex-public-media-v3';

const PRIVATE_PREFIXES = [
  '/api/v1/auth',
  '/api/v1/students',
  '/api/v1/guardians',
  '/api/v1/portal',
  '/api/v1/marks',
  '/api/v1/examinations',
  '/api/v1/fees',
  '/api/v1/payments',
  '/api/v1/admin',
  '/api/v1/security',
  '/api/v1/admin-control',
  '/api/v1/chairman-control',
  '/api/v1/homepage-updates',
  '/api/v1/cms',
];

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== STATIC_CACHE && k !== MEDIA_CACHE)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

async function trimCache(cacheName, maxEntries) {
  try {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    if (keys.length > maxEntries) {
      await Promise.all(keys.slice(0, keys.length - maxEntries).map((req) => cache.delete(req)));
    }
  } catch {
    // Ignore storage trim errors
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  // Never intercept authenticated requests
  if (req.headers.get('authorization')) return;

  const url = new URL(req.url);
  if (!url.protocol.startsWith('http')) return;

  // Never cache private API endpoints
  if (PRIVATE_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) {
    return;
  }

  // Long-lived immutable hashed Vite static bundles (/assets/*)
  if (url.origin === self.location.origin && url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;
        const fresh = await fetch(req);
        if (fresh && fresh.status === 200) {
          cache.put(req, fresh.clone());
          trimCache(STATIC_CACHE, 120);
        }
        return fresh;
      })
    );
    return;
  }

  // Versioned public media objects served via /api/v1/media/serve/* (skip signed private queries)
  if (url.pathname.includes('/api/v1/media/serve/') && !url.searchParams.has('sig')) {
    event.respondWith(
      caches.open(MEDIA_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;
        const fresh = await fetch(req);
        if (fresh && fresh.status === 200 && (fresh.headers.get('cache-control') || '').includes('public')) {
          cache.put(req, fresh.clone());
          trimCache(MEDIA_CACHE, 140);
        }
        return fresh;
      })
    );
    return;
  }

  // Google Fonts stylesheets & font binaries: Stale-While-Revalidate
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        const networkPromise = fetch(req)
          .then((res) => {
            if (res && res.status === 200) cache.put(req, res.clone());
            return res;
          })
          .catch(() => cached);
        return cached || networkPromise;
      })
    );
  }
});
