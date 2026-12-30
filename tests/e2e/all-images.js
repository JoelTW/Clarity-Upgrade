// Checks every image in the app in Chrome: each image file, each picture opened
// from its step the way a tech opens it, the drawn treatment screens, and the
// pictures again with no connection. Starts its own server.
// Run: npm run test:images            (or: node tests/e2e/all-images.js <src folder>)
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { launch } = require('./browser');

const SRC = path.resolve(process.argv[2] || path.join(__dirname, '..', '..', 'src'));
const CONFIG = require(path.join(SRC, 'data.js'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const IMAGE = /\.(svg|png|jpe?g|gif|webp|ico)$/i;

const files = fs.readdirSync(SRC, { recursive: true }).map((f) => f.split(path.sep).join('/'))
  .filter((f) => IMAGE.test(f) && !f.startsWith('vendor/')).sort();
const stepImages = [...new Set(CONFIG.steps.flatMap((s) => s.items.map((i) => i.img)).filter(Boolean))];

let failed = 0, total = 0;
function check(name, good, detail) {
  total++;
  if (!good) failed++;
  console.log((good ? 'ok   ' : 'FAIL ') + name + (good || detail === undefined ? '' : '  -> ' + JSON.stringify(detail)));
}

// Runs in the page. Null if the picture draws, otherwise what is wrong with it.
const problemWith = (src) => new Promise((done) => {
  const img = new Image();
  img.onerror = () => done('does not load');
  img.onload = () => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0, 64, 64);
    const px = new Uint32Array(g.getImageData(0, 0, 64, 64).data.buffer);
    done(!img.naturalWidth ? 'has no size' : px.every((p) => p === px[0]) ? 'is blank' : null);
  };
  img.src = src;
});

// Every optional part of a job switched on, so that every step and picture shows.
const old = { gui: '1.00', sys: '1.00', mfc: '1.00', hp: '1.00' };
async function openStep(page, base, step) {
  await page.goto(base);
  await page.evaluate((j) => { localStorage.clear(); localStorage.setItem('clarity2.jobs.v1', j); }, JSON.stringify([{
    id: 'T', startedAt: Date.now(), updatedAt: Date.now(), done: false,
    state: { step, versions: old, bootOk: true, uses134A: true } }]));
  await page.reload();
  await page.click('.job');
}

async function main() {
  const server = http.createServer((req, res) => {
    const name = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = path.join(SRC, name.endsWith('/') ? name + 'index.html' : name);
    fs.readFile(file, (err, data) => {
      res.writeHead(err ? 404 : 200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
      res.end(err ? '' : data);
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://localhost:' + server.address().port + '/';
  const browser = await launch();
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    await page.goto(base);

    check('there are image files to check', files.length > 0);
    for (const f of files) { const p = await page.evaluate(problemWith, f); check('file ' + f, !p, p); }

    const seen = new Set();
    for (const step of CONFIG.steps) {
      await openStep(page, base, step.id);
      const buttons = page.locator('#main [data-view]');
      for (let i = 0; i < await buttons.count(); i++) {
        const want = await buttons.nth(i).getAttribute('data-view');
        const name = step.id + ': ' + await buttons.nth(i).getAttribute('data-cap');
        await buttons.nth(i).click();
        const shown = await page.getAttribute('#viewerImg', 'src');
        const p = shown === want ? await page.evaluate(problemWith, shown) : 'wrong picture opened';
        const visible = await page.waitForFunction(() => { const v = document.getElementById('viewerImg'); return v.complete && v.naturalWidth > 0 && v.clientWidth > 0; }, null, { timeout: 5000 }).then(() => true, () => false);
        check('opens in ' + name, !p && visible, p || 'not visible in the viewer');
        seen.add(want);
        await page.click('#viewerClose');
      }
      const drawn = await page.locator('.settings-card svg').evaluateAll((all) => all.map((s) => {
        const r = s.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && s.childElementCount > 0 ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s.outerHTML) : null;
      }));
      const expected = step.items.filter((i) => i.type === 'settings').length;
      check(step.id + ': shows ' + expected + ' treatment screens', drawn.length === expected, drawn.length);
      for (const [i, src] of drawn.entries()) {
        const p = src ? await page.evaluate(problemWith, src) : 'not visible';
        check(step.id + ': treatment screen ' + (i + 1), !p, p);
      }
    }
    const never = stepImages.filter((i) => !seen.has(i));
    check('every step picture was opened from its step', never.length === 0, never);

    // Same pictures with the server gone: they must come from the offline copy.
    // A new profile, so nothing opened above is already saved.
    const freshContext = await browser.newContext();
    const fresh = await freshContext.newPage();
    await fresh.goto(base);
    // Installing fails if any file on the offline list is missing.
    const installed = await fresh.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 15000 }).then(() => true, () => false);
    check('offline copy installs', installed, 'a file on the sw.js list may be missing');
    if (!installed) return;
    await new Promise((r) => { server.close(r); server.closeAllConnections(); });
    const cdp = await freshContext.newCDPSession(fresh);
    await cdp.send('Network.clearBrowserCache');
    await fresh.reload();
    for (const f of stepImages) { const p = await fresh.evaluate(problemWith, f); check('offline ' + f, !p, p); }
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((e) => check('ran to the end', false, e.message)).then(() => {
  console.log(total - failed + '/' + total + ' image checks passed');
  process.exit(failed ? 1 : 0);
});
