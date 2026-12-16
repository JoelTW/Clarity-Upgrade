// A self-identified bot must get the notice, and the app's data must not load.
// Run: node tests/e2e/bot.js <baseUrl>
const { launch } = require('./browser');
(async () => {
  const browser = await launch({ asBot: true });
  const page = await browser.newPage({ userAgent: 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)' });
  const loaded = [];
  page.on('request', (r) => loaded.push(r.url().split('/').pop()));
  await page.goto(process.argv[2] + '/index.html');
  await page.waitForTimeout(500);
  console.log('bot sees:', (await page.textContent('body')).trim());
  console.log('bot loaded data.js:', loaded.includes('data.js'));
  await browser.close();
})().catch((e) => { console.error('FAILED', e.message); process.exit(1); });
