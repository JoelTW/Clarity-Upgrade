// Browser walk-through of a job. Run: node tests/e2e/walk.js <baseUrl> <outDir>
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const [base, out] = process.argv.slice(2);
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  const errors = [];
  for (const [name, vp] of [['phone', { width: 390, height: 844 }], ['laptop', { width: 1280, height: 900 }]]) {
    const page = await browser.newPage({ viewport: vp });
    page.on('pageerror', (e) => errors.push(name + ': ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(name + ': ' + m.text()); });
    await page.goto(base + '/index.html');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.screenshot({ path: `${out}/${name}-0-home-empty.png`, fullPage: true });
    await page.click('#startJob');
    await page.click('#bootOk-yes');
    await page.fill('#v-sys', '1.06');
    await page.fill('#v-mfc', '1.04');
    await page.fill('#v-hp', '1.05');
    await page.fill('#v-gui', '1.11');
    await page.fill('#l1064', '923872');
    await page.fill('#l755', '9115');
    await page.screenshot({ path: `${out}/${name}-1-versions.png`, fullPage: true });
    const count = await page.textContent('#stepCount');
    await page.click('#nextBtn'); // firmware
    await page.check('[data-confirm=sys]');
    await page.screenshot({ path: `${out}/${name}-1b-firmware.png`, fullPage: true });
    await page.check('[data-field=noErrors]');
    await page.reload(); // lands on the home screen with the draft listed
    const draftRow = await page.textContent('.job');
    await page.click('.job'); // resume mid-job
    const resumed = await page.textContent('h1');
    await page.click('#nextBtn'); // gui
    await page.check('[data-tick="gui:0"]');
    await page.check('[data-confirm=gui]');
    await page.screenshot({ path: `${out}/${name}-2-gui.png`, fullPage: true });
    if (name === 'phone') {
      await page.click('.view-btn >> nth=0');
      await page.screenshot({ path: `${out}/${name}-3-viewer.png` });
      await page.keyboard.press('Escape');
    }
    for (let k = 0; k < 3; k++) await page.click('#nextBtn'); // security, password, icd
    await page.click('#uses134A-yes');
    await page.click('#icd-fail');
    await page.fill('#cm-icd', 'Stayed at 5/5/5');
    await page.screenshot({ path: `${out}/${name}-4-icd.png`, fullPage: true });
    await page.click('#nextBtn'); await page.click('#nextBtn'); // pulsewidth, fluence
    await page.click('#fluence1064-pass'); await page.click('#fluence755-pass');
    await page.click('#nextBtn'); // verify
    await page.click('#verify1064-pass'); await page.click('#verify755-pass');
    await page.screenshot({ path: `${out}/${name}-6-verify.png`, fullPage: true });
    await page.click('#nextBtn'); // summary
    await page.fill('#customer', 'Dana Smith');
    const note = ['feUpdate', 'feResolution', 'assetRevision'].map(async (id) => page.textContent('#note-' + id));
    const notes = (await Promise.all(note)).join('\n---\n');
    await page.screenshot({ path: `${out}/${name}-5-summary.png`, fullPage: true });
    await page.click('#saveAnother');
    const fresh = [await page.textContent('h1'), await page.inputValue('#v-sys')];
    await page.click('#homeBtn'); // the blank new job is not kept
    const rows = await page.$$eval('.job', (els) => els.map((e) => e.textContent));
    await page.screenshot({ path: `${out}/${name}-7-home.png`, fullPage: true });
    console.log(name, '| first step count:', count, '| draft row:', draftRow, '| resumed at:', resumed);
    console.log(name, '| after save and add another:', fresh.join(' / '), '| home rows:', rows);
    console.log(notes);
    await page.close();
  }
  console.log('ERRORS:', errors.length ? errors : 'none');
  await browser.close();
})().catch((e) => { console.error('FAILED', e.message); process.exit(1); });
