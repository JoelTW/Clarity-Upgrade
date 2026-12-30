// Lamp count boxes show commas while typing, after a reload, and from saved jobs.
// Usage: node tests/e2e/lamp-commas.js <url>
const { launch } = require('./browser.js');
(async () => {
  const browser = await launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  let bad = 0;
  const check = (name, got, want) => { const ok = got === want; if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', name, ok ? '' : JSON.stringify(got) + ' want ' + JSON.stringify(want)); };
  await page.goto(process.argv[2]);
  await page.click('#startJob');
  const box = page.locator('#l1064');
  const caret = () => box.evaluate((el) => el.selectionStart);
  await box.click();
  await page.keyboard.type('923872');
  check('typed', await box.inputValue(), '923,872');
  await page.keyboard.press('Backspace');
  check('backspace', await box.inputValue(), '92,387');
  await page.keyboard.type('2');
  await page.keyboard.press('Home'); await page.keyboard.press('ArrowRight');
  await page.keyboard.type('5');
  check('typed in the middle', await box.inputValue(), '9,523,872');
  check('cursor stays by the new digit', await caret(), 3);
  await page.keyboard.press('Backspace');
  check('undone in the middle', await box.inputValue(), '923,872');
  await page.keyboard.press('End');
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowLeft');
  for (let i = 0; i < 2; i++) await page.keyboard.press('Backspace');
  check('backspace crosses the comma', await box.inputValue(), '92,872');
  await page.keyboard.press('Home'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Delete'); await page.keyboard.press('Delete');
  check('Delete crosses the comma', await box.inputValue(), '9,272');
  await page.fill('#l755', 'x412000');
  check('letters dropped', await page.inputValue('#l755'), '412,000');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('clarity2.jobs.v1'))[0].state.lamps);
  check('saved', JSON.stringify(saved), JSON.stringify({ l1064: '9272', l755: '412000' }));
  // saved jobs hold plain digits; reopening one shows commas
  await page.click('#homeBtn');
  await page.locator('[data-open]').first().click();
  check('saved job reopened', await page.inputValue('#l755'), '412,000');
  check('page errors', errs.join(), '');
  await browser.close();
  process.exit(bad ? 1 : 0);
})();
