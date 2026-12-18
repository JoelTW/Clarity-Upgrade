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
  // ---- Task 5: instructions, choices, confirmations ----
  async steps(browser) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await fresh(page);
    await page.click('#startJob');
    check('new job: no answer preselected', (await page.locator('[aria-pressed="true"]').count()) === 0);
    await page.fill('#v-gui', '1.11'); await page.fill('#v-sys', '1.06'); await page.fill('#v-mfc', '1.04'); await page.fill('#v-hp', '1.05');
    const seen = {};
    const boxes = () => page.evaluate(() => [document.querySelectorAll('main input[type=checkbox]').length, document.querySelectorAll('main [data-confirm]').length]);
    const nums = () => page.$$eval('main .step-n', (els) => els.map((e) => Number(e.textContent)));
    for (let k = 0; k < 9; k++) {
      await page.click('#nextBtn');
      const title = (await page.textContent('h1')).trim();
      const text = await page.textContent('main');
      seen[title] = { boxes: await boxes(), nums: await nums(), text };
      if (title === 'ICD auto activation') {
        await page.click('#uses134A-no');
        const t = await page.textContent('main');
        check('ICD 1234EZ: no gas-type steps', !t.includes('Enable ICD Gas Type setting'));
        const n = await nums();
        check('ICD 1234EZ: numbering continuous', n.every((v, i) => v === i + 1) && n.length === 4, n);
        await page.click('#uses134A-yes');
        const n2 = await nums();
        check('ICD 134A: five more steps, numbering continuous', n2.length === 9 && n2.every((v, i) => v === i + 1), n2);
        check('ICD 134A: gas-type step shown', (await page.textContent('main')).includes('Enable ICD Gas Type setting'));
        await page.click('#icd-fail');
        const below = await page.evaluate(() => { const b = document.getElementById('icd-fail'), t = document.getElementById('cm-icd'); return !!t && t.getBoundingClientRect().top > b.getBoundingClientRect().bottom; });
        check('Fail opens the details box below', below);
        await page.click('#icd-fail');
        check('tapping Fail again clears it', (await page.locator('#cm-icd').count()) === 0 && (await page.getAttribute('#icd-fail', 'aria-pressed')) === 'false');
        await page.click('#icd-pass');
      }
      if (title === 'User verifications') {
        check('verifications: two tables of 8 rows', JSON.stringify(await page.$$eval('main table tbody', (t) => t.map((x) => x.rows.length))) === '[8,8]');
        await page.click('#verify755-fail');
        await page.fill('#cm-verify755', 'Row 4 showed E12');
        await page.locator('#cm-verify755').scrollIntoViewIfNeeded();
        const gap = await page.evaluate(() => document.querySelector('.bottom').getBoundingClientRect().top - document.getElementById('cm-verify755').getBoundingClientRect().bottom);
        check('last field is not under the footer', gap >= 0, gap);
        if (shots) await page.screenshot({ path: shots + '/verify.png' });
      }
      if (title === 'Copy into Salesforce') break;
    }
    const titles = Object.keys(seen);
    check('walked every step after Version check', titles.length === 9, titles);
    check('firmware: only confirmation checkboxes', seen['Firmware upgrade'] && seen['Firmware upgrade'].boxes[0] === seen['Firmware upgrade'].boxes[1] && seen['Firmware upgrade'].boxes[1] >= 1, seen['Firmware upgrade'] && seen['Firmware upgrade'].boxes);
    check('firmware: no-errors line is an instruction', seen['Firmware upgrade'] && seen['Firmware upgrade'].text.includes('No errors are shown on the system page.'));
    check('GUI: no checkboxes (confirmation moved after the restart)', seen['GUI software upgrade'] && JSON.stringify(seen['GUI software upgrade'].boxes) === '[0,0]', seen['GUI software upgrade'] && seen['GUI software upgrade'].boxes);
    for (const t of ['Security upgrade', 'Password setup', 'ICD auto activation', 'Pulse width file setup', 'High fluence pop-up check', 'User verifications']) {
      check(t + ': no checkboxes', seen[t] && seen[t].boxes[0] === 0, seen[t] && seen[t].boxes);
    }
    check('GUI: instructions numbered 1-6', seen['GUI software upgrade'] && JSON.stringify(seen['GUI software upgrade'].nums) === '[1,2,3,4,5,6]');
    check('no "Guidance only" text anywhere', titles.every((t) => !seen[t].text.includes('Guidance only')));
    check('READY sentence removed', titles.every((t) => !seen[t].text.includes('READY means it passed')));
    check('new verification intro', seen['User verifications'] && seen['User verifications'].text.includes('For each row, set the pulse width, fluence and pulse rate. Press Standby and wait for internal calibration.'));
    check('no inline step thumbnails', (await page.locator('.inline-img').count()) === 0);
    check('no page errors', errs.length === 0, errs);
    await page.close();
    // legacy job with ticks + noErrors opens fine on the GUI step
    const p2 = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const e2 = []; p2.on('pageerror', (e) => e2.push(e.message));
    await fresh(p2);
    const now = Date.now();
    await p2.evaluate((j) => localStorage.setItem('clarity2.jobs.v1', j), JSON.stringify([{ id: 'L', startedAt: now, updatedAt: now, done: false,
      state: { step: 'gui', versions: { gui: '1.11', sys: '1.08', mfc: '1.04', hp: '1.05' }, ticks: { 'gui:0': true, 'gui:1': true }, noErrors: true, bootOk: true } }]));
    await p2.reload(); await p2.click('.job');
    check('legacy job opens on its step', (await p2.textContent('h1')).trim() === 'GUI software upgrade' && e2.length === 0, e2);
    await p2.close();
  },
  // ---- Task 6: Copy into Salesforce ----
  async salesforce(browser) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base });
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await fresh(page);
    await page.click('#startJob');
    await page.click('#bootOk-yes');
    await page.fill('#v-gui', '1.11'); await page.fill('#v-sys', '1.06'); await page.fill('#v-mfc', '1.04'); await page.fill('#v-hp', '1.05');
    await page.fill('#l1064', '923872'); await page.fill('#l755', '9115');
    await page.click('#nextBtn'); await page.check('[data-confirm=sys]');
    await page.click('#nextBtn');
    for (let k = 0; k < 3; k++) await page.click('#nextBtn');
    await page.click('#uses134A-yes'); await page.check('[data-confirm=gui]'); await page.click('#icd-pass');
    await page.click('#nextBtn'); await page.click('#nextBtn');
    await page.click('#fluence1064-pass'); await page.click('#fluence755-pass');
    await page.click('#nextBtn');
    await page.click('#verify1064-pass'); await page.click('#verify755-fail'); await page.fill('#cm-verify755', 'Row 4 showed E12');
    await page.click('#nextBtn');
    check('summary: blocked FE Resolution shows "Still needed" and no Copy before the contact name', (await page.textContent('#cards')).includes('Still needed') && (await page.locator('[data-copy=feResolution]').count()) === 0);
    await page.fill('#customer', 'Dana Smith');
    const same = await page.evaluate(() => {
      const rec = JSON.parse(localStorage.getItem('clarity2.jobs.v1')).sort((a, b) => b.updatedAt - a.updatedAt)[0];
      return window.ClarityLogic.summaryCards(rec.state, window.CLARITY_CONFIG).map((c) => [c.id, c.text === (document.getElementById('note-' + c.id) || {}).textContent]);
    });
    check('every note card text equals the template output', same.length >= 3 && same.every((x) => x[1]), same);
    const hs = await page.evaluate(() => { const u = document.getElementById('note-feUpdate'), r = document.getElementById('note-feResolution'); return [u.clientHeight, r.clientHeight, r.scrollHeight]; });
    check('FE Resolution box is as tall as FE Update and scrolls', Math.abs(hs[0] - hs[1]) <= 2 && hs[2] > hs[1], hs);
    check('no expand control on FE Resolution', (await page.locator('#cards details').count()) === 0);
    const banner = page.locator('#verifyFailed');
    check('verification failed banner shows the 755 nm details', (await banner.count()) === 1 && (await banner.textContent()).includes('755 nm: Row 4 showed E12') && (await banner.getAttribute('class')).includes('red'));
    const full = await page.textContent('#note-feResolution');
    await page.click('[data-copy=feResolution]');
    await page.waitForTimeout(200);
    check('Copy puts the full FE Resolution text on the clipboard', (await page.evaluate(() => navigator.clipboard.readText())) === full);
    check('button says Copied', (await page.textContent('[data-copy=feResolution]')).includes('Copied'));
    await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('blocked')); });
    await page.evaluate(() => { document.getElementById('note-feResolution').scrollTop = 200; });
    await page.click('[data-copy=feResolution]');
    await page.waitForTimeout(200);
    check('blocked clipboard: full text selected and hint shown', (await page.evaluate(() => getSelection().toString())) === full && (await page.isVisible('#hint-feResolution')));
    check('FAQ section is titled "FAQ\'s"', (await page.textContent('details.card summary')).trim() === "FAQ's");
    check('customer questions and save buttons kept', (await page.locator('details.card').count()) === 1 && (await page.isVisible('#saveHome')) && (await page.isVisible('#saveAnother')));
    if (shots) await page.screenshot({ path: shots + '/summary.png', fullPage: true });
    // both verifications pass: no banner; the finished job shows a green Done pill at home
    await page.click('#backBtn'); await page.click('#verify755-pass'); await page.click('#nextBtn');
    check('no banner when both verifications pass', (await page.locator('#verifyFailed').count()) === 0);
    await page.click('#saveHome');
    check('finished job: green Done pill', (await page.locator('.job-card .pill.ok').count()) === 1, await page.textContent('.job-card .pill'));
    check('no page errors', errs.length === 0, errs);
    await ctx.close();
  },
  // ---- Final review fixes ----
  async review(browser) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await fresh(page); await page.click('#startJob');
    await page.fill('#v-gui', '1.13'); await page.fill('#v-sys', '1.08'); await page.fill('#v-mfc', '1.04'); await page.fill('#v-hp', '1.05');
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.focus('#bootOk-yes');
    const gap = await page.evaluate(() => document.getElementById('bootOk-yes').getBoundingClientRect().top - document.querySelector('.top').getBoundingClientRect().bottom);
    check('a field focused from below is not hidden under the sticky header', gap >= 0, gap);
    await ctx.grantPermissions(['geolocation']);
    await ctx.setGeolocation({ latitude: 33.2, longitude: -117.24 });
    await page.route('**/reverse-geocode-client**', async (route) => {
      await new Promise((r) => setTimeout(r, 1500));
      return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ city: 'Vista', principalSubdivisionCode: 'US-CA', countryCode: 'US' }) });
    });
    await page.click('#locateBtn');
    await page.fill('#jobCity', 'Oceanside');
    await page.waitForTimeout(2500);
    check('a city typed while the lookup runs is kept', (await page.inputValue('#jobCity')) === 'Oceanside', await page.inputValue('#jobCity'));
    await ctx.close();
  },

  // ---- Task 7: screenshots of every step, both themes, phone + laptop (only with a shots dir) ----
  async gallery(browser) {
    if (!shots) return;
    for (const scheme of ['light', 'dark']) for (const [name, vp] of [['phone', { width: 390, height: 844 }], ['laptop', { width: 1280, height: 900 }]]) {
      const page = await browser.newPage({ viewport: vp, colorScheme: scheme });
      await fresh(page); await page.click('#startJob');
      await page.fill('#jobName', 'Oak Hill Dermatology'); await page.fill('#jobCity', 'Vista, CA');
      await page.fill('#v-gui', '1.11'); await page.fill('#v-sys', '1.06'); await page.fill('#v-mfc', '1.04'); await page.fill('#v-hp', '1.05');
      for (let k = 0; k < 10; k++) {
        await page.screenshot({ path: `${shots}/${scheme}-${name}-${k + 1}.png`, fullPage: name === 'laptop' });
        if (!(await page.isVisible('#nextBtn'))) break;
        await page.click('#nextBtn');
      }
      await page.click('#homeBtn');
      await page.screenshot({ path: `${shots}/${scheme}-${name}-home.png` });
      await page.close();
    }
    check('gallery written', true);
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
