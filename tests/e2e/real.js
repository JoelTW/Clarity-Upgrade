// Scan real photos through the app, exactly as a tech would. Photos are not in
// the repo (they show device ids); pass their paths.
// Run: node tests/e2e/real.js <baseUrl> photo1.jpg [photo2.jpg ...]
const { launch } = require('./browser');
(async () => {
  const [base, ...photos] = process.argv.slice(2);
  const out = process.env.SHOTS;
  const browser = await launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  for (const p of photos) {
    await page.goto(base + '/index.html');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.click('#startJob');
    const t0 = Date.now();
    await page.setInputFiles('#pickFile', p);
    await page.waitForFunction(() => /Found|No versions|Could not/.test(document.getElementById('scanStatus').textContent), null, { timeout: 170000 });
    const vals = await page.evaluate(() => ['gui', 'sys', 'mfc', 'hp'].map((id) => id + '=' + document.getElementById('v-' + id).value).join(' ') +
      ' l1064=' + document.getElementById('l1064').value + ' l755=' + document.getElementById('l755').value);
    const status = await page.textContent('#scanStatus');
    const tags = await page.$$eval('.tag', (els) => els.map((e) => e.id.slice(4) + ':' + (e.classList.contains('low') ? 'LOW' : 'ok')).join(' '));
    await page.click('[data-viewphoto] >> nth=0');
    const viewer = await page.isVisible('#viewer');
    if (out) await page.screenshot({ path: out + '/' + p.split('/').pop() + '-viewer.png' });
    await page.keyboard.press('Escape');
    if (out) await page.screenshot({ path: out + '/' + p.split('/').pop() + '-versions.png', fullPage: true });
    console.log(p.split('/').pop(), '|', ((Date.now() - t0) / 1000).toFixed(1) + 's |', vals, '| tags', tags, '| status', status, '| confirm boxes', await page.locator('[data-lampcheck]').count(), '| viewer', viewer);
  }
  await browser.close();
})().catch((e) => { console.error('FAILED', e.message); process.exit(1); });
