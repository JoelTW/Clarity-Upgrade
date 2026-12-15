// Install the service worker, go offline, reload: the app must still work.
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await page.goto(process.argv[2] + '/index.html');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await ctx.setOffline(true);
  await page.reload();
  console.log('offline h1:', await page.textContent('h1'));
  const m = await page.evaluate(() => fetch('manifest.webmanifest').then((r) => r.json()).then((j) => j.short_name));
  console.log('manifest:', m);
  await browser.close();
})().catch((e) => { console.error('FAILED', e.message); process.exit(1); });
