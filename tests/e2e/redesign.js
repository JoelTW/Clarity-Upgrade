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
  // ---- Task 4: Version check, job details, location ----
  async versions(browser) {
    const path = require('path');
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await fresh(page);
    await page.click('#startJob');
    check('job details: name and city empty on a new job', (await page.inputValue('#jobName')) === '' && (await page.inputValue('#jobCity')) === '');
    check('job details: placeholders', (await page.getAttribute('#jobName', 'placeholder')) === 'Job name (optional)' && (await page.getAttribute('#jobCity', 'placeholder')) === 'City (optional)');
    const h = await page.evaluate(() => document.querySelector('.jd').getBoundingClientRect().height);
    check('job details row is slim (<= 48 px)', h <= 48, h);
    check('job details row is above the boot question', await page.evaluate(() => !!(document.querySelector('.jd').compareDocumentPosition(document.getElementById('bootOk-yes')) & Node.DOCUMENT_POSITION_FOLLOWING)));
    await page.fill('#jobName', 'Smith Clinic');
    await page.fill('#jobCity', 'Carlsbad, CA');
    await page.reload();
    await page.click('.job');
    check('name and city survive reload + resume', (await page.inputValue('#jobName')) === 'Smith Clinic' && (await page.inputValue('#jobCity')) === 'Carlsbad, CA');
    await page.click('#homeBtn'); await page.click('#startJob');
    check('a second new job starts blank', (await page.inputValue('#jobName')) === '' && (await page.inputValue('#jobCity')) === '');

    // location: success
    await ctx.grantPermissions(['geolocation']);
    await ctx.setGeolocation({ latitude: 33.2, longitude: -117.24 });
    let delay = 0, fail = false;
    await page.route('**/reverse-geocode-client**', async (route) => {
      if (delay) await new Promise((r) => setTimeout(r, delay));
      if (fail) return route.abort();
      return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ city: 'Vista', principalSubdivisionCode: 'US-CA', countryCode: 'US' }) });
    });
    await page.click('#locateBtn');
    await page.waitForFunction(() => document.getElementById('jobCity').value === 'Vista, CA', null, { timeout: 8000 }).catch(() => {});
    check('location fills City', (await page.inputValue('#jobCity')) === 'Vista, CA', await page.inputValue('#jobCity'));
    // location: lookup fails
    fail = true; await page.fill('#jobCity', 'Typed');
    await page.click('#locateBtn');
    await page.waitForFunction(() => /Couldn/.test(document.getElementById('locateStatus').textContent), null, { timeout: 8000 }).catch(() => {});
    check('lookup failure leaves City and says so', (await page.inputValue('#jobCity')) === 'Typed' && (await page.textContent('#locateStatus')) === "Couldn't find the city. Type it instead.", await page.textContent('#locateStatus'));
    // late answer after switching jobs is dropped
    fail = false; delay = 2000; await page.fill('#jobCity', '');
    await page.click('#locateBtn');
    await page.click('#homeBtn'); await page.click('#startJob');
    await page.waitForTimeout(3000);
    check('late answer not written into the new job', (await page.inputValue('#jobCity')) === '');
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('clarity2.jobs.v1')).map((j) => j.state.city || ''));
    check('late answer not written into the old job either', !stored.includes('Vista, CA'), stored);
    await ctx.close();
    // permission refused
    const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const p2 = await ctx2.newPage();
    await fresh(p2); await p2.click('#startJob');
    await p2.evaluate(() => { navigator.geolocation.getCurrentPosition = (ok, err) => err({ code: 1, message: 'denied' }); });
    await p2.click('#locateBtn');
    await p2.waitForTimeout(300);
    check('refused permission says so', (await p2.textContent('#locateStatus')) === "Couldn't find the city. Type it instead.");

    // boot No escalation
    await p2.click('#bootOk-no');
    const esc = await p2.evaluate(() => { const t = document.getElementById('cm-boot'); const n = t && t.closest('.card').querySelector('.notice'); return n ? [n.textContent, !!(n.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING)] : null; });
    check('boot No shows the escalation notice above the details', esc && esc[0].includes('Inform the customer immediately, then call Jesse, Mark, or Bernie.') && esc[1], esc);
    // capture box and version rows
    check('Take photo is primary', /Take photo/.test(await p2.textContent('#scanLabel')) && (await p2.getAttribute('#scanLabel', 'class')).includes('primary'));
    check('Choose photo is outline', /Choose photo/.test(await p2.textContent('#pickLabel')) && (await p2.getAttribute('#pickLabel', 'class')).includes('outline'));
    check('empty version shows no badge', (await p2.textContent('#b-v-gui')).trim() === '');
    await p2.fill('#v-gui', '1.13'); await p2.fill('#v-sys', '1.06'); await p2.fill('#v-mfc', 'abc');
    check('badges read Current / Upgrade / Check value', (await p2.textContent('#b-v-gui')).includes('Current') && (await p2.textContent('#b-v-sys')).includes('Upgrade') && (await p2.textContent('#b-v-mfc')).includes('Check value'));
    const lampTops = await p2.evaluate(() => [document.getElementById('l1064').getBoundingClientRect().top, document.getElementById('l755').getBoundingClientRect().top]);
    check('lamp counts side by side', Math.abs(lampTops[0] - lampTops[1]) < 2, lampTops);
    await p2.setInputFiles('#pickFile', path.join(__dirname, '../fixtures/lamp-screen.png'));
    await p2.waitForFunction(() => /Found|No versions|Could not|not available/.test(document.getElementById('scanStatus').textContent), null, { timeout: 120000 });
    check('photo thumbnail shows in the capture box', await p2.isVisible('.capture-box [data-viewphoto] img'));
    check('experimental lamp confirmation still there', (await p2.locator('[data-lampcheck]').count()) >= 1, await p2.textContent('#scanStatus'));
    if (shots) await p2.screenshot({ path: shots + '/versions.png', fullPage: true });
    await ctx2.close();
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
