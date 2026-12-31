// Offline support.
// - App files and step photos: network first (3 s limit), cached copy when
//   offline or slow. A failed response never replaces a good cached copy.
// - Photo reader (vendor/tesseract, ~17 MB): kept in its own cache that app
//   updates do not wipe, and downloaded in the background when the page asks
//   ('precache-ocr'), so scanning works offline without a scan while online.
const VERSION = 'clarity2-v16';
const OCR_CACHE = 'clarity2-ocr-v1';
const SHELL = ['./', 'index.html', 'styles.css', 'guard.js', 'data.js', 'logic.js', 'jobs.js', 'workorder.js', 'cities.js', 'cities.txt', 'feedback.js', 'ocr.js', 'app.js',
  'manifest.webmanifest', 'icons/icon-192.png',
  'img/steps/deviceset-fluence.svg', 'img/steps/explorer-edit-copy.svg', 'img/steps/explorer-gui-sig.svg', 'img/steps/explorer-nand-run.svg', 'img/steps/explorer-package-gui.svg', 'img/steps/explorer-package-pulse.svg', 'img/steps/explorer-pulse-copy.svg', 'img/steps/explorer-pulse-selectall.svg', 'img/steps/explorer-run-paste.svg', 'img/steps/gui-copy-confirm-yes.svg', 'img/steps/gui-copy-success.svg', 'img/steps/gui-folder-1-package.svg', 'img/steps/gui-folder-2-gui.svg', 'img/steps/csetup-1064-read-tofile.svg', 'img/steps/csetup-1064-save.svg', 'img/steps/csetup-1064-select.svg', 'img/steps/csetup-755-read.svg', 'img/steps/csetup-755-save.svg', 'img/steps/csetup-755-tofile.svg', 'img/steps/hsetup-read.svg', 'img/steps/hsetup-save.svg', 'img/steps/hsetup-tofile.svg', 'img/steps/password-1-enter.svg', 'img/steps/password-2-six-digits.svg', 'img/steps/password-3-new.svg', 'img/steps/password-4-success.svg', 'img/steps/run-confirm-replace.svg', 'img/steps/system-menu-gui-upgrade.svg', 'img/steps/system-menu-quit.svg',
  'fonts/inter-latin-400-normal.woff2', 'fonts/inter-latin-500-normal.woff2', 'fonts/inter-latin-600-normal.woff2', 'fonts/inter-latin-700-normal.woff2'];
const OCR_FILES = ['vendor/tesseract/tesseract.min.js', 'vendor/tesseract/worker.min.js',
  'vendor/tesseract/core/tesseract-core-lstm.wasm.js', 'vendor/tesseract/core/tesseract-core-simd-lstm.wasm.js',
  'vendor/tesseract/core/tesseract-core-relaxedsimd-lstm.wasm.js', 'vendor/tesseract/lang/eng.traineddata',
  'vendor/tesseract/LICENSE'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== OCR_CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// One download at a time: two tabs or a reload must not fetch and replace the
// same files at once (a replaced entry is briefly missing from the cache).
let precaching = null;
function precacheOcr() {
  if (!precaching) precaching = downloadOcr().finally(() => { precaching = null; });
  return precaching;
}
async function downloadOcr() {
  const c = await caches.open(OCR_CACHE);
  for (const f of OCR_FILES) {
    const url = new URL(f, self.registration.scope).href;
    if (await c.match(url)) continue;
    try { const r = await fetch(url); if (r.ok) await c.put(url, r); } catch (err) { return; } // offline: try next time
  }
}

self.addEventListener('message', (e) => {
  if (e.data === 'precache-ocr') e.waitUntil(precacheOcr());
});

function networkFirst(req) {
  const fromCache = () => caches.match(req, { ignoreSearch: true });
  const net = fetch(req).then((r) => {
    if (r.ok) { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
    return r;
  });
  const slow = new Promise((resolve) => setTimeout(resolve, 3000)).then(fromCache);
  // Whichever answers first wins; a slow cache miss still waits for the network.
  return Promise.race([net.catch(fromCache), slow.then((hit) => hit || net)])
    .then((r) => r || net)
    .catch(() => fromCache());
}

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.includes('/vendor/')) {
    e.respondWith(caches.open(OCR_CACHE).then((c) => c.match(e.request).then((hit) => hit || fetch(e.request).then((r) => {
      if (r.ok) c.put(e.request, r.clone());
      return r;
    }))));
  } else {
    e.respondWith(networkFirst(e.request));
  }
});
