// Asserting browser checks for the UI redesign. Exits 1 if any check fails.
// Run: npx http-server src -p 8080 -s & node tests/e2e/redesign.js http://localhost:8080 [shotsDir]
const { launch } = require('./browser');
const [base, shots] = process.argv.slice(2);
const results = [];
function check(name, cond, detail) { results.push([name, !!cond, detail]); }
async function fresh(page) { await page.goto(base + '/index.html'); await page.evaluate(() => localStorage.clear()); await page.reload(); }
const bg = (page, sel) => page.evaluate((s) => getComputedStyle(document.querySelector(s)).backgroundColor, sel);
const DAY = 864e5;
function seedJobs(now) {
  return JSON.stringify([
    { id: 'a', startedAt: now - 3600e3, updatedAt: now - 3600e3, done: true,
      state: { step: 'summary', jobName: 'Oak Hill Dermatology', city: 'Vista, CA', versions: { gui: '1.07', sys: '1.06', mfc: '', hp: '1.05' } } },
    { id: 'b', startedAt: now - DAY, updatedAt: now - DAY, done: false, state: { step: 'versions', versions: { gui: '1.11' } } },
  ]);
}

const sections = {
  // ---- Task 3: theme and My upgrades ----
  async home(browser) {
    for (const [scheme, page_, card] of [['light', 'rgb(233, 230, 227)', 'rgb(255, 255, 255)'], ['dark', 'rgb(16, 17, 18)', 'rgb(32, 34, 36)']]) {
      const page = await browser.newPage({ viewport: { width: 390, height: 844 }, colorScheme: scheme });
      await fresh(page);
      await page.evaluate((j) => localStorage.setItem('clarity2.jobs.v1', j), seedJobs(Date.now()));
      await page.reload();
      check(scheme + ': page background', (await bg(page, 'body')) === page_, await bg(page, 'body'));
      check(scheme + ': card background', (await bg(page, '.job-card')) === card, await bg(page, '.job-card'));
      if (scheme === 'dark') {
        await page.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
        check('data-theme=light wins over dark scheme', (await bg(page, 'body')) === 'rgb(233, 230, 227)');
      }
      if (scheme === 'light') {
        check('home: no step count', (await page.textContent('#stepCount')).trim() === '');
        check('home: My jobs hidden', !(await page.isVisible('#homeBtn')));
        const sw = await page.evaluate(() => [document.getElementById('startJob').offsetWidth, document.getElementById('main').clientWidth]);
        check('home: start button full width', sw[0] >= sw[1] - 2, sw);
        const cards = page.locator('.job-card');
        check('home: two cards', (await cards.count()) === 2);
        const t0 = await cards.nth(0).locator('.job-title').textContent();
        check('card title is the date', /\d{1,2}:\d{2}/.test(t0) && !t0.includes('Oak'), t0);
        const sub = await cards.nth(0).locator('.job-sub').textContent();
        check('card subtext has name and city', sub.includes('Oak Hill Dermatology') && sub.includes('Vista, CA'), sub);
        check('second card has no subtext', (await cards.nth(1).locator('.job-sub').count()) === 0);
        const grid = await cards.nth(0).locator('.job-grid').textContent();
        check('version grid shows GUI value and a dash for blank', grid.includes('1.07') && grid.includes('—'), grid);
        const p0 = await cards.nth(0).locator('.pill').textContent();
        check('done job with incomplete notes gets a neutral "Done · … incomplete" pill', p0.startsWith('Done') && (await cards.nth(0).locator('.pill.neutral').count()) === 1, p0);
        check('Draft pill is neutral', (await cards.nth(1).locator('.pill.neutral').count()) === 1);
        check('delete is a separate button', (await cards.nth(0).locator('.job-open [data-delete]').count()) === 0 && (await cards.nth(0).locator('[data-delete]').count()) === 1);
        if (shots) await page.screenshot({ path: shots + '/home-light.png', fullPage: true });
      }
      await page.close();
    }
    const narrow = await browser.newPage({ viewport: { width: 320, height: 700 } });
    await fresh(narrow);
    const now = Date.now();
    await narrow.evaluate((j) => localStorage.setItem('clarity2.jobs.v1', j), JSON.stringify([{ id: 'n', startedAt: now, updatedAt: now, done: false,
      state: { step: 'versions', jobName: 'A very long clinic name that keeps going '.repeat(3), city: 'Rancho Santa Margarita Heights, California' } }]));
    await narrow.reload();
    check('320 px: long name does not widen the page', (await narrow.evaluate(() => document.documentElement.scrollWidth)) <= 320);
    await narrow.close();
  },
};

(async () => {
  const browser = await launch();
  const only = process.env.ONLY ? process.env.ONLY.split(',') : Object.keys(sections);
  for (const k of only) {
    try { await sections[k](browser); } catch (e) { check(k + ' threw', false, e.message); }
  }
  await browser.close();
  let bad = 0;
  for (const [n, ok, d] of results) { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok || d === undefined ? '' : '  -> ' + JSON.stringify(d))); }
  console.log(results.length - bad + '/' + results.length + ' checks passed');
  process.exit(bad ? 1 : 0);
})();
