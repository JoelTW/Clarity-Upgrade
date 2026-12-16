// Two tabs of the app: a job started in one must survive typing in the other.
// Run: node tests/e2e/tabs.js <baseUrl>
const { launch } = require('./browser');
(async () => {
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const a = await ctx.newPage();
  await a.goto(process.argv[2] + '/index.html');
  await a.evaluate(() => localStorage.clear());
  await a.reload();
  await a.click('#startJob');
  await a.fill('#v-gui', '1.11'); // job X in tab A
  const b = await ctx.newPage();
  await b.goto(process.argv[2] + '/index.html');
  await b.click('#startJob');
  await b.fill('#v-gui', '1.06'); // job Y in tab B
  await a.fill('#v-sys', '1.06'); // tab A keeps typing
  await a.click('#homeBtn');
  const rows = await a.$$eval('.job', (els) => els.map((e) => e.textContent));
  console.log('jobs after typing in both tabs:', rows.length, rows);
  await browser.close();
})().catch((e) => { console.error('FAILED', e.message); process.exit(1); });
