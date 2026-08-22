/* VERDICT Nano service worker — cache-first for static, network-first for API. Light gold theme. */
const CACHE = 'verdict-static-v1';
const STATIC = ['/', '/index.html', '/verdict_logo_gold.png', '/manifest.json'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(STATIC)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))),
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET') return;
  // API + share views: network-first
  if (url.pathname.startsWith('/api') || url.pathname.startsWith('/share')) {
    event.respondWith(
      fetch(event.request).catch(() =>
        caches.match(event.request).then((r) => r || caches.match('/index.html'))),
    );
    return;
  }
  // static: cache-first with background fill
  event.respondWith(
    caches.match(event.request).then((cached) => {
      const fetched = fetch(event.request).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(event.request, copy)).catch(() => {});
        return res;
      }).catch(() => cached || caches.match('/index.html'));
      return cached || fetched;
    }),
  );
});
