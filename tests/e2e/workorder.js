// Open the app from a Salesforce work order link: details fill in, the same work
// order returns to its saved job, and the Job details screen edits them.
// Run: node tests/e2e/workorder.js http://localhost:8080 [shotsDir]
const { launch } = require('./browser');
const [base, shots] = process.argv.slice(2);
const ID = '0WO5500000001UZGAY';
const LINK = '#wo=00012345&id=' + ID + '&type=Upgrade&city=Boston&sn=C2-0481&product=Clarity%20II';
(async () => {
  const browser = await launch();
  let failed = 0;
  const check = (name, got, want) => {
    const ok = JSON.stringify(got) === JSON.stringify(want);
    if (!ok) failed++;
    console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ': got ' + JSON.stringify(got) + ', want ' + JSON.stringify(want)));
  };
  for (const [label, width] of [['phone', 390], ['narrow', 320], ['laptop', 1280]]) {
    const ctx = await browser.newContext({ viewport: { width, height: 860 }, geolocation: { latitude: 33.2, longitude: -117.2 }, permissions: ['geolocation'] });
    const page = await ctx.newPage();
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const c = (name, got, want) => check(label + ': ' + name, got, want);
    const text = async (sel) => (await page.textContent(sel)).replace(/\s+/g, ' ').trim();
    const lines = () => page.$$eval('.wo-line .wo-text > :not(.jd-status)', (els) => els.map((e) => e.textContent));
    const edit = async (fields) => {
      await page.click('#openDetails');
      for (const [id, v] of Object.entries(fields)) await page.fill('#' + id, v);
      await page.click('#closeDetails');
    };
    const jobs = () => page.evaluate(() => JSON.parse(localStorage.getItem('clarity2.jobs.v1') || '[]'));
    const shot = (name) => shots && page.screenshot({ path: shots + '/wo-' + name + '-' + label + '.png' });
    const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    // A tap in Salesforce opens the app fresh, not as a # change on an open page.
    const tap = async (hash) => { await page.goto('about:blank'); await page.goto(base + '/index.html' + hash); await page.waitForSelector('#main h1'); };

    // Without the link nothing changes.
    await tap('');
    c('no link opens My upgrades', await text('h1'), 'My upgrades');
    await page.click('#startJob');
    c('no link: no work order line', await page.locator('.wo-line').count(), 0);
    c('no link: job details can still be opened', await page.isVisible('#openDetails'), true);
    const eye = () => page.$eval('#openDetails', (b) => [b.textContent.trim(), b.getAttribute('aria-label'), Math.min(b.offsetWidth, b.offsetHeight) >= 44]);
    c('no link: details button is an icon with a name, big enough to tap', await eye(), ['', 'Job details', true]);
    c('no link: fits the screen', await fits(), true);
    await shot('nolink');
    await page.click('#openDetails');
    await page.click('#closeDetails');
    await page.click('#homeBtn');
    c('looking at details does not leave an empty job', (await jobs()).length, 0);

    // First tap.
    await tap(LINK);
    c('link opens Version check', await text('h1'), 'Version check');
    c('job name is the work order number', (await jobs())[0].state.jobName, '00012345');
    c('number and city show once, without the boxes', await page.locator('#jobName, #jobCity').count(), 0);
    c('no focus box around the page', await page.$eval('#main', (m) => getComputedStyle(m).outlineStyle), 'none');
    c('work order line', await lines(), ['Work order 00012345', 'Boston · S/N C2-0481']);
    c('details button is an icon with a name, big enough to tap', await eye(), ['', 'Job details', true]);
    c('no warning', await page.locator('#woWarn').count(), 0);
    c('details are gone from the address', await page.evaluate(() => location.hash), '');
    c('fits the screen', await fits(), true);
    await shot('start');
    await page.fill('#v-gui', '1.06');
    await edit({ city: 'Cambridge' });

    // Second tap returns to it and keeps what was typed.
    await tap(LINK);
    c('same work order: one job', (await jobs()).length, 1);
    c('same work order: versions still there', await page.inputValue('#v-gui'), '1.06');
    c('same work order: typed city stays', (await lines())[1], 'Cambridge · S/N C2-0481');

    // The app is already open on another job when the link is tapped.
    await page.click('#homeBtn');
    c('job card shows number, city and serial', await page.$$eval('.job-sub span', (els) => els.map((e) => e.textContent)), ['00012345', 'Cambridge', 'S/N C2-0481']);
    await shot('home');
    await page.click('#startJob');
    await page.fill('#jobName', 'Other job');
    await page.evaluate((h) => { location.hash = h; }, LINK);
    await page.waitForSelector('.wo-line');
    c('link while open: goes to its job', await page.inputValue('#v-gui'), '1.06');
    c('link while open: other job is kept', (await jobs()).map((j) => j.state.jobName).sort(), ['00012345', 'Other job']);

    // Job details screen.
    await page.click('#openDetails');
    c('details heading', await text('h1'), 'Job details');
    const vals = () => page.$$eval('#main input[type=text]', (els) => els.map((e) => e.value));
    c('details show everything', await vals(), ['00012345', '00012345', 'Upgrade', 'Cambridge', 'C2-0481', 'Clarity II']);
    c('details fit the screen', await fits(), true);
    await shot('details');
    await page.fill('#woSerial', 'C2-9999');
    await page.fill('#woNumber', '00012346');
    await page.fill('#woProduct', 'Potenza');
    c('details warn about the product', await text('#woWarn'), 'Check the work order The product on this work order is "Potenza", not Clarity II. You can still continue.');
    await page.click('#closeDetails');
    c('back to the step', await text('h1'), 'Version check');
    c('focus returns to the button', await page.evaluate(() => document.activeElement.id), 'openDetails');
    c('corrected number renames the job', (await jobs()).some((j) => j.state.jobName === '00012346'), true);
    c('step shows the correction', await lines(), ['Work order 00012346', 'Cambridge · S/N C2-9999']);
    c('step warns about the product', await page.isVisible('#woWarn'), true);
    c('warning fits the screen', await fits(), true);
    await shot('warning');

    // The warning does not block, and shows again before the notes are copied.
    for (const [k, v] of Object.entries({ gui: '1.13', sys: '1.08', mfc: '1.04', hp: '1.05' })) await page.fill('#v-' + k, v);
    while (await page.isVisible('#nextBtn')) await page.click('#nextBtn');
    c('can reach the last step', await text('h1'), 'Copy into Salesforce');
    c('last step warns too', await page.isVisible('#woWarn'), true);
    await tap(LINK);
    c('record id still finds the job after the number was corrected', [await text('h1'), (await jobs()).length], ['Copy into Salesforce', 2]);
    c('corrected values are not overwritten', await lines(), ['Work order 00012346', 'Cambridge · S/N C2-9999']);

    // Typing a number that passes through the job's own name leaves the name alone.
    await tap('');
    await page.click('#startJob');
    await page.fill('#jobName', '123');
    await page.click('#openDetails');
    await page.locator('#woNumber').pressSequentially('1234');
    await page.click('#closeDetails');
    c('typing a number keeps a similar job name', await lines(), ['Work order 1234', '123']);
    await edit({ woNumber: '', woSerial: 'C2-7' });
    c('a serial number alone is the title', await lines(), ['S/N C2-7', '123']);
    await edit({ woSerial: '' });
    c('without work order details the boxes come back', [await page.locator('.wo-line').count(), await page.inputValue('#jobName')], [0, '123']);
    await edit({ woNumber: '1234' });

    // The location pin works from Job details.
    let geo = 'ok';
    await ctx.route('**/api.bigdatacloud.net/**', async (r) => {
      if (geo !== 'ok') await new Promise((d) => setTimeout(d, 700));
      return geo === 'fail' ? r.abort() : r.fulfill({ json: { city: 'Vista', principalSubdivisionCode: 'US-CA', countryCode: 'US' } });
    });
    await page.click('#openDetails');
    await page.click('#locateBtn');
    await page.waitForFunction(() => document.getElementById('city').value !== '');
    c('pin fills the city', /^Vista/.test(await page.inputValue('#city')), true);
    await shot('details-pin');
    await page.click('#closeDetails');
    c('card shows the city from the pin', /^123 · Vista/.test((await lines())[1]), true);

    // A lookup that ends after Done: the card updates, or says why not.
    const pinThenDone = async (how) => {
      geo = 'ok';
      await edit({ city: '' });
      geo = how;
      await page.click('#openDetails');
      await page.click('#locateBtn');
      await page.click('#closeDetails');
    };
    await pinThenDone('slow');
    await page.waitForFunction(() => /Vista/.test(document.querySelector('.wo-text').textContent));
    c('late city: focus stays on the eye icon', await page.evaluate(() => document.activeElement.id), 'openDetails');
    await pinThenDone('fail');
    await page.waitForFunction(() => document.getElementById('locateStatus').textContent, null, { timeout: 5000 }).catch(() => {});
    c('failed lookup says so on the card', await text('#locateStatus'), "Couldn't find the city. Type it instead.");

    // A photo that finishes while Job details is open still says how it went.
    await page.setInputFiles('#scanFile', require('path').join(__dirname, '../fixtures/version-screen.png'));
    await page.click('#openDetails');
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('clarity2.jobs.v1')).some((j) => j.state.wo && j.state.wo.number === '1234' && j.state.fromPhoto.length), null, { timeout: 60000 });
    await page.click('#closeDetails');
    c('photo result is kept for after Job details', /^Found/.test(await text('#scanStatus')), true);

    // Each tap may open a new tab: the older one must not undo the newer one's work.
    const TWO = '#wo=555&id=0WO5500000002AAAAA';
    await tap(TWO);
    await page.fill('#v-gui', '1.06');
    const tab2 = await ctx.newPage();
    await tab2.goto(base + '/index.html' + TWO);
    await tab2.fill('#v-sys', '1.08');
    await tab2.fill('#v-mfc', '1.04');
    await page.waitForTimeout(300);
    await edit({ city: 'Reno' });
    c('two tabs on one job keep both sets of work', (await jobs()).filter((j) => j.state.wo.number === '555').map((j) => [j.state.versions, j.state.city]),
      [[{ gui: '1.06', sys: '1.08', mfc: '1.04' }, 'Reno']]);
    await tab2.close();

    // A started but empty job is not left behind when a link opens over it.
    await page.click('#homeBtn');
    const before = (await jobs()).length;
    await page.click('#startJob');
    await page.fill('#jobName', 'x');
    await page.fill('#jobName', '');
    await page.evaluate((h) => { location.hash = h; }, TWO);
    await page.waitForSelector('.wo-line');
    c('empty job is not left behind', (await jobs()).length, before);
    c('focus moves to the job that opened', await page.evaluate(() => document.activeElement.id), 'main');

    // Text from the link is shown as text.
    await tap('#wo=' + encodeURIComponent('<img src=x onerror="window.hit=1">') + '&city=%E0%A4%A&product=' + encodeURIComponent('"><b id="bad">x</b>'));
    await page.click('#openDetails');
    await page.waitForTimeout(200);
    c('markup in the link is not run', await page.evaluate(() => [window.hit || 0, document.querySelectorAll('#bad').length]), [0, 0]);
    c('no work order in the link opens My upgrades', (await tap('#city=Boston'), await text('h1')), 'My upgrades');

    // A deleted job starts over.
    await page.evaluate(() => localStorage.clear());
    await tap(LINK);
    c('a deleted job starts over', [await page.inputValue('#v-gui'), (await jobs()).length], ['', 1]);

    // Offline.
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => navigator.serviceWorker.controller);
    await ctx.setOffline(true);
    await tap('#wo=777&product=Clarity%20II');
    c('works offline', await lines(), ['Work order 777']);
    c('no page errors', errors, []);
    await ctx.close();
  }
  await browser.close();
  console.log(failed ? failed + ' failed' : 'all passed');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error('FAILED', e.message); process.exit(1); });
