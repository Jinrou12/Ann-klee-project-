const CACHE_NAME = 'hun-neng-app-v21';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/favicon.ico',
  '/logo-header.png',
  '/icon-pc-v5-192.png',
  '/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS).catch(() => {});
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Always bypass cache for serverless APIs (/api/*), external APIs, Vite HMR, or PWA version polls
  if (
    url.origin !== self.location.origin ||
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/@') ||
    url.pathname.startsWith('/src/') ||
    url.searchParams.has('_pwa_v')
  ) {
    return;
  }

  // Navigation requests (HTML shell): force network revalidation (cache: 'no-cache') so installed Mobile PWAs
  // always receive the latest deployed bundle hash without requiring manual cache clearing.
  const isNavigation =
    req.mode === 'navigate' || url.pathname === '/' || url.pathname === '/index.html';

  // Immutable hashed Vite bundles (/assets/*), static Khmer fonts (/fonts/*), and lightweight header logo:
  // Serve Cache-First (0ms instant load on PC & Mobile 4G) while index.html stays Network-First for fresh deploys!
  const isImmutableCacheFirst =
    !isNavigation &&
    (url.pathname.startsWith('/assets/') ||
      url.pathname.startsWith('/fonts/') ||
      url.pathname === '/logo-header.png');

  if (isImmutableCacheFirst) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res && res.status === 200 && res.type === 'basic') {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => {});
          }
          return res;
        });
      })
    );
    return;
  }

  const fetchReq = isNavigation ? new Request(req, { cache: 'no-cache' }) : req;

  // Network-first strategy with cache fallback for offline support.
  // Never fall back to /index.html for non-navigation assets (e.g., /logo.png or /fonts/*.ttf),
  // otherwise HTML gets embedded into exported .docx/.xlsx files!
  event.respondWith(
    fetch(fetchReq)
      .then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() =>
        caches.match(req, { ignoreSearch: true }).then((cached) => {
          if (cached) return cached;
          return isNavigation ? caches.match('/index.html') : Response.error();
        })
      )
  );
});

