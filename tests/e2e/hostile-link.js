// Anyone can write a link to the app, so nothing in one may run as code. Puts
// script attacks and broken data in every detail, then visits every screen.
// Starts its own server.
// Run: npm run test:links            (or: node tests/e2e/hostile-link.js <src folder>)
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { launch } = require('./browser');

const SRC = path.resolve(process.argv[2] || path.join(__dirname, '..', '..', 'src'));
const CONFIG = require(path.join(SRC, 'data.js'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const ID = '0WO5500000001UZGAY';
const KEYS = ['wo', 'type', 'city', 'sn', 'product'];
const KEY = 'clarity2.jobs.v1';

let failed = 0, total = 0;
function check(name, got, want) {
  const good = JSON.stringify(got) === JSON.stringify(want);
  total++;
  if (!good) failed++;
  console.log((good ? 'ok   ' : 'FAIL ') + name + (good ? '' : ': got ' + JSON.stringify(got) + ', want ' + JSON.stringify(want)));
}

// Each at most 80 characters, the most the app keeps, so none is cut short.
const ATTACKS = {
  'script tag': '<script data-evil>hit=1</script>',
  'image error': '<img data-evil src=x onerror=hit=1>',
  'svg load': '<svg data-evil onload=hit=1>',
  'frame': '<iframe data-evil src="javascript:parent.hit=1"></iframe>',
  'link': '<a data-evil href="javascript:hit=1">x</a>',
  'leaves a "quoted" attribute': '" data-evil autofocus onfocus="hit=1" x="',
  "leaves a 'quoted' attribute": "' data-evil autofocus onfocus='hit=1' x='",
  'closes the tag': '"><b data-evil onmouseover=hit=1>x</b>',
  'closes a pre': '</pre></textarea></title><b data-evil>x</b>',
  'already encoded': '&lt;img data-evil src=x onerror=hit=1&gt;',
  'template text': '${hit=1}{{hit=1}}{city}{customer}',
};
const linkOf = (v) => '#id=' + ID + '&' + KEYS.map((k) => k + '=' + encodeURIComponent(v)).join('&');

// What got into the page: code that ran, planted elements or attributes, handlers.
const damage = (page) => page.evaluate(() => ({
  ran: typeof hit !== 'undefined',
  planted: document.querySelectorAll('[data-evil]').length,
  handlers: [...document.querySelectorAll('*')].filter((e) => [...e.attributes].some((a) => /^on/i.test(a.name))).length,
}));
const CLEAN = { ran: false, planted: 0, handlers: 0 };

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
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', geolocation: { latitude: 33.2, longitude: -117.2 }, permissions: ['geolocation'] });
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    const errors = [], dialogs = [], missing = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('dialog', (d) => { dialogs.push(d.message()); d.dismiss(); });
    const GEO = 'https://api.bigdatacloud.net/';
    page.on('request', (r) => { if (/^(https?|wss?):/.test(r.url()) && !r.url().startsWith(base) && !r.url().startsWith(GEO)) missing.push(r.url()); });
    page.on('response', (r) => { if (r.status() === 404 && !/favicon/.test(r.url())) missing.push(r.url()); });
    // A tap in Salesforce opens the app fresh; nothing is saved from the last one.
    const tap = async (hash) => {
      await page.goto(base);
      await page.evaluate(() => localStorage.clear());
      await page.goto('about:blank');
      await page.goto(base + hash);
      await page.waitForSelector('#main h1');
    };
    const saved = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || '[]'), KEY);

    for (const [name, text] of Object.entries(ATTACKS)) {
      await tap(linkOf(text));
      const bad = [];
      const look = async (screen) => { const d = await damage(page); if (JSON.stringify(d) !== JSON.stringify(CLEAN)) bad.push([screen, d]); };
      await look('Version check');
      check(name + ': card shows it as text', await page.textContent('.wo-text strong'), 'Work order ' + text);
      check(name + ': warning shows it as text', (await page.textContent('#woWarn')).includes('"' + text + '"'), true);
      await page.click('#openDetails');
      await look('Job details');
      check(name + ': boxes hold it as text', await page.$$eval('#main input', (els) => els.map((e) => e.value)), Array(6).fill(text));
      await page.fill('#woProduct', text + '!');
      await look('Job details while typing');
      // Every step, the notes included, both as a draft and once finished.
      for (const step of [...CONFIG.steps.map((s) => s.id), 'summary']) {
        await page.evaluate(([k, s]) => {
          const list = JSON.parse(localStorage.getItem(k));
          Object.assign(list[0].state, { step: s, bootOk: true, uses134A: true, versions: { gui: '1.00', sys: '1.00', mfc: '1.00', hp: '1.00' } });
          list[0].done = s === 'summary';
          localStorage.setItem(k, JSON.stringify(list));
        }, [KEY, step]);
        await page.reload();
        await look('My upgrades');
        await page.click('.job');
        await page.waitForSelector('.wo-line');
        await look(step);
        if (step !== 'summary') check(name + ': is on ' + step, await page.textContent('#stepTitle'), CONFIG.steps.find((s) => s.id === step).title);
      }
      await page.click('#homeBtn');
      check(name + ': job card shows it as text', await page.$$eval('.job-sub span', (els) => els.map((e) => e.textContent)), [text, text, 'S/N ' + text]);
      await page.click('.job-del');
      await page.click('#undoDelete');
      await look('My upgrades after Undo');
      check(name + ': nothing runs or is planted on any screen', bad, []);
    }

    // With no number or serial there is no card, and the city goes in its box.
    for (const [name, text] of Object.entries(ATTACKS)) {
      await tap('#id=' + ID + '&city=' + encodeURIComponent(text));
      check(name + ': City box holds it as text', [await page.inputValue('#jobCity'), await damage(page)], [text, CLEAN]);
    }

    // The card is drawn again when a location lookup ends after Done.
    await page.route(GEO + '**', async (r) => { await new Promise((d) => setTimeout(d, 400)); return r.fulfill({ json: { city: 'Vista', principalSubdivisionCode: 'US-CA', countryCode: 'US' } }); });
    await tap(linkOf(ATTACKS['image error']));
    await page.click('#openDetails');
    await page.fill('#jobName', ATTACKS['image error'] + '!');
    await page.click('#locateBtn');
    await page.click('#closeDetails');
    await page.waitForFunction(() => /Vista/.test(document.querySelector('.wo-text').textContent));
    check('card redrawn after a location lookup: nothing runs', await damage(page), CLEAN);

    // The app is already open: the link arrives as a # change.
    await tap('');
    await page.evaluate((h) => { location.hash = h; }, linkOf(ATTACKS['image error']));
    await page.waitForSelector('.wo-line');
    check('link into an open app: nothing runs', await damage(page), CLEAN);

    // Broken data. No job is started unless there is a work order to name it by.
    const NOTHING = { 'no value': '#wo=', 'only separators': '#&&==&=', 'broken escapes in the name': '#%E0%A4%A=1', 'not a record id': '#id=../../etc',
      'id with markup': '#id=' + encodeURIComponent('<img src=x onerror=hit=1>'), 'script link': '#javascript:hit=1', 'blank after cleaning': '#wo=%00%E2%80%8B%20' };
    for (const [name, hash] of Object.entries(NOTHING)) {
      await tap(hash);
      check(name + ': opens My upgrades, no job', [await page.textContent('h1'), (await saved()).length, await damage(page)], ['My upgrades', 0, CLEAN]);
    }
    const NUMBER = { 'broken escapes': ['#wo=%E0%A4%A&city=%', '\ufffd%A'], 'sent twice': ['#wo=1&wo=2', '1'], 'unknown details': ['#wo=1&__proto__=x&constructor=y&step=summary', '1'],
      'very long': ['#wo=' + '9'.repeat(1e6), '9'.repeat(80)], 'hidden characters': ['#wo=00%E2%80%8B012%E2%80%AE345%00', '00012345'] };
    for (const [name, [hash, want]] of Object.entries(NUMBER)) {
      await tap(hash);
      const [job] = await saved();
      check(name + ': opens a usable job', [await page.textContent('h1'), job.state.wo.number, job.state.step, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)],
        ['Version check', want, 'versions', true]);
    }
    check('no page errors', errors, []);
    check('no pop-ups', dialogs, []);
    check('nothing from a link was requested', missing, []);
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((e) => check('ran to the end', e.message, '')).then(() => {
  console.log(total - failed + '/' + total + ' link checks passed');
  process.exit(failed ? 1 : 0);
});
