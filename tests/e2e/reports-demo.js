// The reports demo page: marked as a demo on every screen, and separate from
// the app's saved jobs. Run: node tests/e2e/reports-demo.js <baseUrl>
const { launch } = require('./browser');
const base = process.argv[2];
let bad = 0;
const ok = (name, pass) => { if (!pass) bad++; console.log(pass ? 'ok  ' : 'FAIL', name); };
(async () => {
  const browser = await launch();
  for (const [name, width, height, colorScheme] of [['phone', 390, 844, 'light'], ['laptop', 1280, 800, 'dark']]) {
    const page = await browser.newPage({ viewport: { width, height }, colorScheme });
    const outside = [];
    page.on('pageerror', (e) => ok(name + ' page error: ' + e.message, false));
    page.on('request', (r) => { if (!r.url().startsWith(base)) outside.push(r.url()); });
    await page.goto(base + '/index.html'); // the app itself still starts
    await page.waitForSelector('#main *');
    ok(name + ' app has no link to the demo', !(await page.content()).includes('reports-demo'));
    await page.evaluate(() => localStorage.setItem('demo-probe', 'kept'));
    const saved = await page.evaluate(() => JSON.stringify(localStorage));
    await page.goto(base + '/reports-demo.html');
    await page.waitForSelector('#tiles a');
    const marked = () => page.evaluate(() => {
      const r = document.querySelector('.demo-bar').getBoundingClientRect();
      return r.top >= 0 && r.bottom <= innerHeight && r.height > 0 && document.documentElement.scrollWidth <= innerWidth;
    });
    ok(name + ' overview marked', await marked());
    for (const view of ['lamps', 'followup', 'versions', 'jobs', 'limits']) {
      await page.click(view === 'limits' ? '.foot a' : `#tiles a[href="#${view}"]`);
      await page.waitForTimeout(100);
      await page.evaluate(() => scrollTo(0, 1e6));
      ok(name + ' ' + view + ' marked when scrolled, fits', await marked());
      if (view === 'lamps' || view === 'followup') ok(name + ' ' + view + ' leads with the work order number', /^Work order \d+$/.test(await page.locator('#follow b').first().textContent()));
      if (view === 'jobs') {
        await page.locator('#rows button').first().click();
        ok(name + ' job window marked', (await page.textContent('#dlg')).includes('DEMO') && await page.isVisible('#dlg'));
        await page.click('#close');
      }
      if (view === 'followup' || view === 'limits') { await page.evaluate(() => scrollTo(0, 0)); await page.screenshot({ path: `/tmp/demo-${name}-${view}.png` }); }
      await page.click('#back');
    }
    await page.click('#bymap');
    await page.screenshot({ path: `/tmp/demo-${name}.png` });
    await page.locator('[data-city="Dallas, TX"]').click();
    await page.waitForTimeout(100);
    ok(name + ' map opens the city\'s jobs', await page.inputValue('#q') === 'Dallas area' && await page.locator('#rows tr').count() > 0);
    await page.goBack();
    await page.waitForTimeout(100);
    await page.locator('[data-city="Boston, MA"]').focus();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(100);
    ok(name + ' map works from the keyboard', await page.inputValue('#q') === 'Boston area');
    await page.locator('#rows button').first().click();
    await page.goBack();
    await page.waitForTimeout(100);
    ok(name + ' Back closes the job window', !(await page.isVisible('#dlg')));
    ok(name + ' never loads the app', await page.evaluate(() => !document.querySelector('script[src="guard.js"], script[src="app.js"]')));
    ok(name + ' saved jobs untouched', await page.evaluate(() => JSON.stringify(localStorage)) === saved);
    ok(name + ' nothing sent outside', outside.length === 0);
  }
  const spring = await browser.newPage({ timezoneId: 'America/New_York' });
  await spring.clock.setFixedTime(new Date('2027-03-20T15:00:00Z'));
  await spring.goto(base + '/reports-demo.html');
  ok('dates survive the clock change', (await spring.getAttribute('#weeks div:nth-last-child(2)', 'data-t')).includes('Mar 13'));
  const bot = await (await launch({ asBot: true })).newPage();
  await bot.goto(base + '/reports-demo.html');
  ok('bots get the notice', (await bot.textContent('body')).includes('not available'));
  console.log(bad ? bad + ' FAILED' : 'all passed');
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error('FAILED', e.message); process.exit(1); });
