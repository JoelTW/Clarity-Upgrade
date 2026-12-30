// Browser checks for step pictures, the treatment screen and the GUI 1.13 check.
// Run: npx http-server src -p 8080 -s & node tests/e2e/images.js http://localhost:8080
const { launch } = require('./browser');
const [base] = process.argv.slice(2);
const results = [];
function check(name, cond, detail) { results.push([name, !!cond, detail]); }
const ok = { gui: '1.13', sys: '1.08', mfc: '1.04', hp: '1.05' };
async function openOn(browser, step, extra) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(base + '/index.html'); await page.evaluate(() => localStorage.clear());
  const now = Date.now();
  await page.evaluate((j) => localStorage.setItem('clarity2.jobs.v1', j), JSON.stringify([{ id: 'T', startedAt: now, updatedAt: now, done: false,
    state: Object.assign({ step, versions: ok, bootOk: true }, extra) }]));
  await page.reload(); await page.click('.job');
  return { page, errs };
}

const sections = {
  async pictures(browser) {
    const { page, errs } = await openOn(browser, 'gui', { versions: { ...ok, gui: '1.11' } });
    await page.click('.view-btn');
    check('GUI first picture opens in the viewer', (await page.getAttribute('#viewerImg', 'src')) === 'img/steps/system-menu-gui-upgrade.svg');
    const loaded = await page.evaluate(() => new Promise((r) => { const i = document.getElementById('viewerImg'); if (i.complete) r(i.naturalWidth); else i.onload = () => r(i.naturalWidth); }));
    check('picture loads', loaded > 0, loaded);
    check('no page errors', errs.length === 0, errs);
    await page.close();
  },
  async everyPicture(browser) {
    const CONFIG = require('../../src/data.js');
    const imgs = [...new Set(CONFIG.steps.flatMap((s) => s.items.map((i) => i.img).filter(Boolean)))];
    const page = await browser.newPage();
    await page.goto(base + '/index.html');
    for (const img of imgs) {
      const width = await page.evaluate((src) => new Promise((r) => { const i = new Image(); i.onload = () => r(i.naturalWidth); i.onerror = () => r(0); i.src = src; }), img);
      check(img + ' draws', width > 0, width);
    }
    await page.close();
  },
  async guiConfirm(browser) {
    const low = { ...ok, gui: '1.11' };
    const has = (page) => page.locator('[data-confirm=gui]').count();
    const { page, errs } = await openOn(browser, 'gui', { versions: low });
    check('no GUI confirmation on the GUI step', (await has(page)) === 0);
    await page.click('#nextBtn'); await page.click('#nextBtn'); await page.click('#nextBtn'); // security, password, icd
    check('on ICD, none before the 134A answer is Yes', (await has(page)) === 0);
    await page.click('#uses134A-yes');
    check('on ICD after 134A Yes', (await has(page)) === 1);
    await page.click('#uses134A-no');
    check('gone again after No', (await has(page)) === 0);
    await page.click('#nextBtn'); // pulse width
    check('on Pulse width (first system-menu visit) for 1234EZ', (await page.textContent('h1')).trim() === 'Pulse width file setup' && (await has(page)) === 1);
    check('card comes before the Quit line', await page.evaluate(() => { const c = document.querySelector('[data-confirm=gui]'); const q = [...document.querySelectorAll('.step-text')].find((e) => /Quit/.test(e.textContent)); return !!(c.compareDocumentPosition(q) & Node.DOCUMENT_POSITION_FOLLOWING); }));
    await page.check('[data-confirm=gui]');
    const after = await page.evaluate(() => JSON.parse(localStorage.getItem('clarity2.jobs.v1'))[0].state.after.gui);
    check('ticking records GUI 1.13', after === '1.13', after);
    check('no page errors', errs.length === 0, errs);
    await page.close();
  },
  async settings(browser) {
    const { page, errs } = await openOn(browser, 'icd');
    const svg = page.locator('.settings-card svg');
    check('ICD step shows the treatment screen', await svg.isVisible());
    check('it shows 90 and Pre', (await svg.textContent()).includes('90') && (await svg.textContent()).includes('Pre'));
    check('it has a readable label', /90/.test(await page.getAttribute('.settings-card [role=img]', 'aria-label') || ''));
    await page.close();
    const v = await openOn(browser, 'verify');
    await v.page.click('.ref-table >> nth=0 >> tbody tr >> nth=1');
    const src = await v.page.getAttribute('#viewerImg', 'src');
    check('row tap opens the drawn screen', (src || '').startsWith('data:image/svg+xml'), (src || '').slice(0, 30));
    check('row 2 numbers in the picture', decodeURIComponent(src || '').includes('>3.8<'));
    check('viewer title names the row', (await v.page.textContent('#viewerTitle')).includes('1064nm row 2'));
    await v.page.keyboard.press('Escape');
    check('Escape closes the viewer', await v.page.isHidden('#viewer'));
    await v.page.focus('.ref-table >> nth=1 >> tbody tr >> nth=0 >> button');
    await v.page.keyboard.press('Enter');
    check('keyboard opens a 755 row', decodeURIComponent(await v.page.getAttribute('#viewerImg', 'src')).includes('data-wl="755"'));
    check('no page errors', errs.length === 0 && v.errs.length === 0, errs.concat(v.errs));
    await v.page.close();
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
  for (const [n, good, d] of results) { if (!good) bad++; console.log((good ? 'ok   ' : 'FAIL ') + n + (good || d === undefined ? '' : '  -> ' + JSON.stringify(d))); }
  console.log(results.length - bad + '/' + results.length + ' checks passed');
  process.exit(bad ? 1 : 0);
})();
