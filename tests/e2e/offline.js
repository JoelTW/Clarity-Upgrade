// Install the service worker, go offline, reload: the app and photo reading must still work.
// Run: node tests/e2e/offline.js <baseUrl>
const path = require('path');
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await page.goto(process.argv[2] + '/index.html');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  // The reader downloads in the background without the tech ever scanning.
  await page.waitForFunction(async () => {
    const c = await caches.open('clarity2-ocr-v1');
    return (await c.keys()).length >= 7;
  }, null, { timeout: 120000, polling: 1000 });
  await ctx.setOffline(true);
  await page.reload();
  console.log('offline h1:', await page.textContent('h1'));
  await page.click('#startJob');
  await page.waitForTimeout(1000);
  console.log('scan button visible offline:', await page.isVisible('#scanLabel'));
  await page.setInputFiles('#scanFile', path.join(__dirname, '../fixtures/version-screen.png'));
  await page.waitForFunction(() => /Found|No versions|Could not|not available/.test(document.getElementById('scanStatus').textContent), null, { timeout: 120000 });
  console.log('offline scan:', await page.textContent('#scanStatus'));
  const m = await page.evaluate(() => fetch('manifest.webmanifest').then((r) => r.json()).then((j) => j.short_name));
  console.log('manifest:', m);
  await browser.close();
})().catch((e) => { console.error('FAILED', e.message); process.exit(1); });
