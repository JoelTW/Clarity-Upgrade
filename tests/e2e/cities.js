// The City box: closest towns from the pin, suggestions while typing, all on
// the device. Run: node tests/e2e/cities.js <baseUrl>
const { launch } = require('./browser');
const base = process.argv[2];
let bad = 0;
const ok = (name, pass, got) => { if (!pass) bad++; console.log((pass ? 'ok   ' : 'FAIL ') + name + (pass ? '' : ' ' + JSON.stringify(got))); };
(async () => {
  const browser = await launch();
  for (const [name, width, hasTouch, colorScheme] of [['phone', 390, true, 'light'], ['laptop', 1280, false, 'dark']]) {
    const ctx = await browser.newContext({ viewport: { width, height: 860 }, hasTouch, colorScheme, geolocation: { latitude: 33.186, longitude: -117.23, accuracy: 15 }, permissions: ['geolocation'] });
    const page = await ctx.newPage();
    page.setDefaultTimeout(5000);
    const outside = [];
    page.on('pageerror', (e) => ok(name + ' page error', false, e.message));
    page.on('request', (r) => { if (!r.url().startsWith(base) && !r.url().startsWith('blob:') && !r.url().startsWith('data:')) outside.push(r.url()); });
    const press = (sel) => hasTouch ? page.tap(sel) : page.click(sel);
    const towns = () => page.$$eval('.town', (b) => b.map((x) => x.textContent));
    await page.goto(base + '/index.html');
    await page.click('#startJob');
    let asked;
    await page.exposeFunction('sawOptions', (o) => { asked = o; });
    await page.evaluate(() => {
      const g = navigator.geolocation, real = g.getCurrentPosition.bind(g);
      g.getCurrentPosition = (a, b, o) => { window.sawOptions(o); real(a, b, o); };
    });

    await press('#locateBtn');
    await page.waitForSelector('.town');
    ok(name + ' pin offers three towns, closest first', (await towns()).length === 3 && (await towns())[0] === 'Vista, CA', await towns());
    ok(name + ' asks for a precise position', asked && asked.enableHighAccuracy === true, asked);
    ok(name + ' fills nothing without a pick', await page.inputValue('#jobCity') === '');
    await page.screenshot({ path: `/tmp/cities-${name}-pin.png` });
    await press('.town');
    ok(name + ' pick fills City and closes the list', await page.inputValue('#jobCity') === 'Vista, CA' && await page.isHidden('#cityList'));
    ok(name + ' pick is saved', (await page.evaluate(() => localStorage.getItem('clarity2.jobs.v1'))).includes('"city":"Vista, CA"'));
    ok(name + ' position is not saved', !(await page.evaluate(() => JSON.stringify(localStorage))).includes('33.18'));

    await page.fill('#jobCity', '');
    await page.focus('#jobCity');
    await page.keyboard.type('st lou', { delay: 20 });
    await page.waitForSelector('.town');
    ok(name + ' typing suggests', (await towns())[0] === 'St. Louis, MO', await towns());
    await page.screenshot({ path: `/tmp/cities-${name}-type.png` });
    ok(name + ' fits the screen', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await press('.town');
    ok(name + ' tapping a suggestion fills it', await page.inputValue('#jobCity') === 'St. Louis, MO', await page.inputValue('#jobCity'));

    await page.fill('#jobCity', '');
    await page.focus('#jobCity');
    await page.keyboard.type('portl');
    await page.waitForSelector('.town');
    await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter');
    ok(name + ' works from the keyboard', await page.inputValue('#jobCity') === 'Portland, ME', await page.inputValue('#jobCity'));
    await page.fill('#jobCity', '');
    await page.focus('#jobCity');
    await page.keyboard.type('plan');
    await page.waitForSelector('.town');
    await page.keyboard.press('Escape');
    ok(name + ' Escape closes the list and keeps the text', await page.isHidden('#cityList') && await page.inputValue('#jobCity') === 'plan');
    await page.keyboard.type('o');
    await page.waitForSelector('.town');
    await page.focus('#jobName');
    ok(name + ' leaving the box closes the list', await page.isHidden('#cityList'));
    ok(name + ' screen readers hear the count', /^5 towns/.test(await (async () => { await page.focus('#jobCity'); await page.keyboard.type(' '); await page.fill('#jobCity', 'port'); await page.waitForSelector('.town'); return page.textContent('#cityCount'); })()));
    await press('#locateBtn');
    await page.waitForFunction(() => /Pick one/.test(document.getElementById('locateStatus').textContent));
    await page.focus('#jobCity'); await page.focus('#jobName');
    ok(name + ' leaving clears the prompt too', await page.textContent('#locateStatus') === '' && await page.isHidden('#cityList'));
    await page.fill('#jobCity', 'Site 4 <b>');
    await page.waitForTimeout(100);
    ok(name + ' any text is still fine', await page.inputValue('#jobCity') === 'Site 4 <b>' && await page.isHidden('#cityList'));

    await ctx.setGeolocation({ latitude: 33.186, longitude: -117.23, accuracy: 20000 });
    await page.evaluate(() => { navigator.geolocation.getCurrentPosition = (a) => a({ coords: { latitude: 33.186, longitude: -117.23, accuracy: 20000 } }); });
    await press('#locateBtn');
    await page.waitForSelector('.town');
    ok(name + ' says when the position is rough', (await page.textContent('#locateStatus')).includes('within about 12 miles'), await page.textContent('#locateStatus'));
    await page.evaluate(() => { navigator.geolocation.getCurrentPosition = (a) => a({ coords: { latitude: 51.5, longitude: -0.1, accuracy: 10 } }); });
    await press('#locateBtn');
    await page.waitForFunction(() => /No US town/.test(document.getElementById('locateStatus').textContent));
    ok(name + ' outside the US says so', await page.isHidden('#cityList'));
    ok(name + ' nothing sent outside', outside.length === 0, outside);

    // Offline, after one visit.
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(async () => (await caches.keys()).length > 0 && !!(await caches.match('cities.txt')));
    await ctx.setOffline(true);
    await page.reload();
    await page.click('#startJob').catch(() => {});
    await page.waitForSelector('#jobCity');
    await page.focus('#jobCity');
    await page.fill('#jobCity', '');
    await page.keyboard.type('plano');
    await page.waitForSelector('.town');
    ok(name + ' works offline', (await towns())[0] === 'Plano, TX', await towns());
    await ctx.close();

    // The list can't load: typing still works and the pin says so.
    const ctx2 = await browser.newContext({ viewport: { width, height: 860 }, serviceWorkers: 'block', geolocation: { latitude: 33.186, longitude: -117.23 }, permissions: ['geolocation'] });
    const p2 = await ctx2.newPage();
    p2.on('pageerror', (e) => ok(name + ' page error without the list', false, e.message));
    await p2.route('**/cities.txt', (r) => r.abort());
    await p2.goto(base + '/index.html');
    await p2.click('#startJob');
    await p2.fill('#jobCity', 'Reno');
    await p2.click('#locateBtn');
    await p2.waitForFunction(() => /Couldn/.test(document.getElementById('locateStatus').textContent));
    ok(name + ' no list: text is kept', await p2.inputValue('#jobCity') === 'Reno');
    await ctx2.close();

    // Signal drops halfway through an update: one missing script must not stop the app.
    const ctx3 = await browser.newContext({ serviceWorkers: 'block' });
    const p3 = await ctx3.newPage();
    p3.on('pageerror', (e) => ok(name + ' page error without cities.js', false, e.message));
    await p3.route('**/cities.js', (r) => r.abort());
    await p3.goto(base + '/index.html');
    await p3.click('#startJob', { timeout: 5000 });
    await p3.fill('#jobCity', 'Reno');
    ok(name + ' app starts without cities.js', await p3.inputValue('#jobCity') === 'Reno');
    await ctx3.close();
  }
  console.log(bad ? bad + ' FAILED' : 'all passed');
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error('FAILED', e.message); process.exit(1); });
