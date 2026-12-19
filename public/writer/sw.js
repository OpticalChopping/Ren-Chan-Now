/* 「墨稿」StageLab Writer service worker.
 * Keeps the app shell available offline when served over HTTPS / localhost.
 * Uses relative paths so the app can be deployed under any subpath (e.g. /writer/).
 */
const CACHE_NAME = 'stagelab-writer-v1';
const APP_SHELL = [
  './',
  './index.html',
  './writer.css',
  './app.js',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Only handle requests within this app's scope.
  const scope = self.registration.scope;
  if (!url.href.startsWith(scope)) return;
  const isNavigation = request.mode === 'navigate';
  const networkFirst = isNavigation || url.pathname.endsWith('/app.js') || url.pathname.endsWith('/writer.css');
  if (networkFirst) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request, { ignoreSearch: true });
          if (cached) return cached;
          if (isNavigation) {
            const fallback = await caches.match('./index.html');
            if (fallback) return fallback;
          }
          return new Response('离线时无法加载该资源。请重新联网打开一次「墨稿」。', {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          });
        }),
    );
    return;
  }
  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then(
      (cached) =>
        cached ||
        fetch(request).then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return response;
        }),
    ),
  );
});
