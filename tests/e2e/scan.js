// Scan the fixture photo in a browser. Run: node tests/e2e/scan.js <baseUrl>
const path = require('path');
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(process.argv[2] + '/index.html');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.click('#startJob');
  await page.fill('#v-sys', '1.07'); // typed by the tech: must be kept
  await page.setInputFiles('#scanFile', path.join(__dirname, '../fixtures/version-screen.png'));
  await page.waitForFunction(() => /Found|No versions|Could not|not available/.test(document.getElementById('scanStatus').textContent), null, { timeout: 120000 });
  const vals = await page.evaluate(() => ['sys', 'mfc', 'hp', 'gui'].map((id) => document.getElementById('v-' + id).value));
  console.log('status:', await page.textContent('#scanStatus'));
  console.log('values:', vals.join(' '), '| tags:', await page.locator('.tag').count());
  await page.setInputFiles('#scanFile', path.join(__dirname, '../fixtures/lamp-screen.png'));
  await page.waitForFunction(() => /lamp counts|No versions|Could not/.test(document.getElementById('scanStatus').textContent), null, { timeout: 120000 });
  console.log('lamp status:', await page.textContent('#scanStatus'));
  console.log('lamps:', await page.inputValue('#l1064'), await page.inputValue('#l755'));
  console.log('ERRORS:', errors.length ? errors : 'none');
  await browser.close();
})().catch((e) => { console.error('FAILED', e.message); process.exit(1); });
