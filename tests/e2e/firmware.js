// Browser checks for the setup file backup on the Firmware upgrade step.
// Run: node tests/e2e/firmware.js http://localhost:8080 [screenshotDir]
const { launch } = require('./browser');
const [base, out] = process.argv.slice(2);
const ok = { gui: '1.13', sys: '1.08', mfc: '1.04', hp: '1.05' };
let bad = 0;
const check = (name, cond, detail) => { if (!cond) bad++; console.log((cond ? 'ok   ' : 'FAIL ') + name + (cond ? '' : ' -> ' + JSON.stringify(detail))); };

(async () => {
  const browser = await launch();
  const open = async (versions, width) => {
    const page = await browser.newPage({ viewport: { width, height: 844 } });
    page.errs = []; page.on('pageerror', (e) => page.errs.push(e.message));
    await page.goto(base + '/index.html');
    await page.evaluate((j) => localStorage.setItem('clarity2.jobs.v1', j), JSON.stringify([{ id: 'T', startedAt: Date.now(), updatedAt: Date.now(), done: false,
      state: { step: 'firmware', versions: { ...ok, ...versions }, bootOk: true } }]));
    await page.reload(); await page.click('.job');
    return page;
  };
  const texts = (page, sel) => page.$$eval(sel, (els) => els.map((e) => e.textContent.trim()));
  for (const [who, versions] of [['System', { sys: '1.06' }], ['Handpiece', { hp: '1.02' }]]) {
    const page = await open(versions, 390);
    check(who + ' low: lines number 1 to 12', (await texts(page, '.step-n')).join() === '1,2,3,4,5,6,7,8,9,10,11,12', await texts(page, '.step-n'));
    check(who + ' low: headings in order', (await texts(page, 'main h2, main h3')).join('|') === 'Back up the setup files before upgrading|C.Setup, 755|C.Setup, 1064|H.Setup|Upgrade the firmware|Confirm new versions', await texts(page, 'main h2, main h3'));
    check(who + ' low: no sideways scroll', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const n = await page.locator('.view-btn').count();
    check(who + ' low: 9 pictures', n === 9, n);
    for (let i = 0; i < n; i++) {
      await page.locator('.view-btn').nth(i).click();
      const w = await page.evaluate(() => new Promise((r) => { const m = document.getElementById('viewerImg'); if (m.complete) r(m.naturalWidth); else { m.onload = () => r(m.naturalWidth); m.onerror = () => r(0); } }));
      check('picture ' + (i + 1) + ' loads', w > 0, w);
      if (out && who === 'System' && i === 4) await page.screenshot({ path: out + '/viewer.png' });
      await page.keyboard.press('Escape');
    }
    if (out) await page.screenshot({ path: `${out}/phone-${who}.png`, fullPage: true });
    check('no page errors', !page.errs.length, page.errs);
    await page.close();
  }
  const mfc = await open({ mfc: '1.01' }, 1280);
  check('MFC only: no backup lines', (await mfc.locator('.step-n').count()) === 0);
  check('MFC only: upgrade instruction and confirm card', (await texts(mfc, 'main h2')).join('|') === 'Upgrade the firmware|Confirm new versions', await texts(mfc, 'main h2'));
  if (out) await mfc.screenshot({ path: out + '/laptop-mfc.png', fullPage: true });
  await browser.close();
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error('FAILED', e.message); process.exit(1); });
