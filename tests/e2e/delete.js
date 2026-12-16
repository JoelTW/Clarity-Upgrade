// Delete a job from the home screen, undo it, then delete it for good.
// Run: node tests/e2e/delete.js <baseUrl> [shotsDir]
const { launch } = require('./browser');
(async () => {
  const browser = await launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(process.argv[2] + '/index.html');
  await page.evaluate(() => localStorage.clear()); await page.reload();
  for (const v of ['1.11', '1.06']) { await page.click('#startJob'); await page.fill('#v-gui', v); await page.click('#homeBtn'); }
  const before = await page.locator('.job').count();
  await page.click('[data-delete] >> nth=0');
  const afterDelete = await page.locator('.job').count();
  if (process.argv[3]) await page.screenshot({ path: process.argv[3] + '/delete-undo.png', fullPage: true });
  await page.click('#undoDelete');
  const afterUndo = await page.locator('.job').count();
  await page.click('[data-delete] >> nth=0');
  await page.reload();
  const afterReload = await page.locator('.job').count();
  console.log('jobs: before', before, '| deleted', afterDelete, '| undone', afterUndo, '| deleted + reload', afterReload, '| errors', errors);
  await browser.close();
})().catch((e) => { console.error('FAILED', e.message); process.exit(1); });
