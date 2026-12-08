/**
 * StudyPathShala Service Worker
 *
 * Strategy:
 *  - App shell (JS/CSS/fonts): cache-first (content-hashed, safe to cache forever)
 *  - HTML navigation: network-first, fall back to cached index.html for SPA routing
 *  - PDF page images (/api/reader/{bookId}/page/{n}): cache-first (OfflineDownloadButton)
 *  - Other API GETs (reader info, /api/books/...): network-first, cache as fallback
 *  - API writes (POST/PATCH/DELETE): pass through — axiosInstance handles offline queuing
 *
 * Note: never put the two-character sequence star-slash inside this block comment;
 * it terminates the comment and breaks Service Worker evaluation.
 */

const SHELL_CACHE = 'swps-shell-v3';
const API_CACHE = 'swps-api-v3';

// ─── Install: skip waiting so new SW activates immediately ──────────────────
self.addEventListener('install', () => {
  self.skipWaiting();
});

// ─── Activate: delete old shell/api caches (offline book caches are preserved) ─
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (k) =>
                (k.startsWith('swps-shell-') || k.startsWith('swps-api-')) &&
                k !== SHELL_CACHE &&
                k !== API_CACHE
            )
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

// ─── Fetch ───────────────────────────────────────────────────────────────────
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Only handle same-origin or our API origin
  if (url.origin !== self.location.origin &&
      !url.href.includes(self.location.host)) {
    return;
  }

  // ── HTML navigation: network-first, SPA fallback ──────────────────────────
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok) {
            const clone = res.clone();
            caches.open(SHELL_CACHE).then((c) => c.put(new Request('/'), clone));
          }
          return res;
        })
        .catch(() =>
          caches.match('/').then(
            (cached) => cached || new Response('<h1>Offline</h1>', { headers: { 'Content-Type': 'text/html' } })
          )
        )
    );
    return;
  }

  // ── Static assets (content-hashed): cache-first ───────────────────────────
  if (
    url.pathname.startsWith('/assets/') ||
    url.pathname.match(/\.(js|css|woff2?|ttf|otf|svg|ico|png|webp|jpg|jpeg|gif)$/)
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((res) => {
          if (res.ok) {
            caches.open(SHELL_CACHE).then((c) => c.put(request, res.clone()));
          }
          return res;
        });
      })
    );
    return;
  }

  // ── PDF page images: cache-first (offline book pages) ────────────────────
  if (url.pathname.match(/\/api\/reader\/[^/]+\/page\/\d+/)) {
    event.respondWith(
      caches.match(request).then((cached) => cached || fetch(request))
    );
    return;
  }

  // ── API write operations: pass through (no caching) ──────────────────────
  if (url.pathname.startsWith('/api/') && request.method !== 'GET') {
    return; // let axiosInstance handle offline queuing
  }

  // ── API GETs (book info, reader info, etc.): network-first, cache fallback ─
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok && res.status < 300) {
            const clone = res.clone();
            caches.open(API_CACHE).then((c) => c.put(request, clone));
          }
          return res;
        })
        .catch(() => caches.match(request))
    );
    return;
  }
});
