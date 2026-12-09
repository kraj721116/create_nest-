// CreateNest service worker — minimal, safe, offline for already-opened pages.
// - Install: caches a small app shell (home, manifest, icons) under a versioned name.
// - Activate: deletes old caches, takes control immediately (skipWaiting + clients.claim)
//   so a new deploy replaces the old worker instead of serving stale code.
// - Fetch: network-first for navigations and ALL /api/ calls — API data is never
//   served stale and POST/PUT/DELETE are never cached. Cache-first only for
//   same-origin static assets (/_next/static, /icons, images) with network fallback.
// - Third-party requests (Razorpay, Supabase, Unsplash) are left to the browser.
const CACHE_NAME = 'createnest-v1';
const APP_SHELL = ['/', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/apple-touch-icon.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return; // never cache POST/PUT/DELETE
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // third-party: let the browser handle it

  // Navigations and API calls: network-first, never serve stale API data.
  if (url.pathname.startsWith('/api/') || req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && req.mode === 'navigate') {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then((cached) => cached || caches.match('/')))
    );
    return;
  }

  // Same-origin static assets: cache-first with network fallback.
  if (
    url.pathname.startsWith('/_next/static') ||
    url.pathname.startsWith('/icons/') ||
    /\.(png|jpe?g|webp|svg|gif|ico|css|js)$/.test(url.pathname)
  ) {
    event.respondWith(
      caches.match(req).then(
        (cached) =>
          cached ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((c) => c.put(req, copy));
            }
            return res;
          })
      )
    );
  }
});
