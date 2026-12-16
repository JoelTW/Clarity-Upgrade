// Offline support: the app shell is cached on install; everything else
// (photo reader files, step photos) is cached the first time it is fetched.
const VERSION = 'clarity2-v2';
const SHELL = ['./', 'index.html', 'styles.css', 'data.js', 'logic.js', 'jobs.js', 'ocr.js', 'app.js',
  'manifest.webmanifest', 'icons/icon-192.png', 'img/placeholder.svg'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  const isShell = SHELL.some((p) => url.pathname.endsWith(p.replace('./', '/')));
  if (isShell) {
    // Network first so updates show up; cache when offline.
    e.respondWith(fetch(e.request).then((r) => {
      const copy = r.clone();
      caches.open(VERSION).then((c) => c.put(e.request, copy));
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true })));
  } else {
    // Cache first for large, rarely changing files (OCR engine, photos).
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((r) => {
      if (r.ok) { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); }
      return r;
    })));
  }
});
