// The Feedback box: on every screen, builds the right email, never includes job
// details, keeps the draft, and works offline.
// Run: node tests/e2e/feedback.js http://localhost:8080 [shotsDir]
const { launch } = require('./browser');
const [base, shots] = process.argv.slice(2);
(async () => {
  const browser = await launch();
  let failed = 0;
  const check = (name, got, want) => {
    const ok = JSON.stringify(got) === JSON.stringify(want);
    if (!ok) failed++;
    console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ': got ' + JSON.stringify(got) + ', want ' + JSON.stringify(want)));
  };
  for (const [label, width] of [['phone', 390], ['narrow', 320], ['laptop', 1280]]) {
    const ctx = await browser.newContext({ viewport: { width, height: 860 }, deviceScaleFactor: shots ? 2 : 1 });
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
    const page = await ctx.newPage();
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const c = (name, got, want) => check(label + ': ' + name, got, want);
    const isOpen = () => page.$eval('#feedback', (d) => d.open);
    const body = async () => decodeURIComponent((await page.getAttribute('#fbSend', 'href')).split('&body=')[1]);
    const status = () => page.textContent('#fbStatus');
    const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    // Record the link instead of handing it to an email app.
    const watch = () => page.evaluate(() => { window.opened = []; window.addEventListener('click', (e) => {
      const a = e.target.closest('a[href^="mailto:"]');
      if (a && !e.defaultPrevented) { window.opened.push(a.href); e.preventDefault(); }
    }); });
    const opened = () => page.evaluate(() => window.opened.length);

    await page.goto(base + '/index.html');
    await page.waitForSelector('#main h1');
    await watch();
    c('home: header fits', await fits(), true);
    c('button has a name and is big enough to tap', await page.$eval('#feedbackBtn', (b) => [b.textContent.trim(), b.offsetWidth >= 44 && b.offsetHeight >= 44]), ['Feedback', true]);
    await page.click('#feedbackBtn');
    c('opens with the text box focused', await page.evaluate(() => document.activeElement.id), 'fbText');
    c('home is named', (await page.textContent('#fbAbout')).includes('My upgrades'), true);

    // Blank is held back.
    await page.fill('#fbText', '  \n');
    await page.click('#fbSend');
    c('blank opens nothing', [await opened(), await status()], [0, 'Type your feedback first.']);
    await page.keyboard.press('Escape');
    c('Escape closes', await isOpen(), false);
    c('focus returns to the button', await page.evaluate(() => document.activeElement.id), 'feedbackBtn');

    // In a job, with details that must stay out.
    await page.click('#startJob');
    await page.fill('#jobName', 'SECRETNAME');
    await page.fill('#jobCity', 'SECRETCITY');
    c('job: header fits', await fits(), true);
    await page.click('#feedbackBtn');
    await page.fill('#fbText', 'Lamp count & photo\nmisread 50% #2');
    c('email has the text, the step and nothing from the job', (await body()).split('\r\n').slice(0, 5),
      ['Lamp count & photo', 'misread 50% #2', '', '---', 'Screen: Version check']);
    c('no job details', /SECRET/.test(await body()), false);
    c('box fits', await page.$eval('#feedback', (d) => d.scrollWidth <= d.clientWidth && d.getBoundingClientRect().right <= innerWidth), true);
    if (shots) await page.screenshot({ path: shots + '/feedback-' + label + '.png' });
    await page.click('#fbSend');
    c('opens the email app once', await opened(), 1);
    c('says it is not sent yet', /tap Send/.test(await status()), true);
    await page.click('#fbCopy');
    await page.waitForFunction(() => /Copied/.test(document.getElementById('fbStatus').textContent));
    c('copy takes the same text', (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r/g, ''), (await body()).replace(/\r/g, ''));

    // Clipboard blocked: the text is selected for a manual copy.
    await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('no')); });
    await page.click('#fbCopy');
    await page.waitForFunction(() => /selected/.test(document.getElementById('fbStatus').textContent));
    c('blocked copy selects the text', await page.$eval('#fbText', (t) => t.selectionEnd - t.selectionStart === t.value.length), true);

    // Too long for an email link.
    await page.fill('#fbText', 'long text '.repeat(300));
    await page.click('#fbSend');
    c('too long opens nothing and offers Copy', [await opened(), /Copy/.test(await status())], [1, true]);

    // Job details screen, then the draft across a reload, then clear.
    await page.fill('#fbText', 'keep me');
    await page.click('#fbClose');
    c('job kept its own data', await page.inputValue('#jobName'), 'SECRETNAME');
    await page.click('#openDetails');
    await page.click('#feedbackBtn');
    c('job details screen is named', (await body()).includes('Screen: Job details'), true);
    await page.reload();
    await page.click('#feedbackBtn');
    c('draft survives a reload', await page.inputValue('#fbText'), 'keep me');
    await page.click('#fbClear');
    c('clear empties the box and storage', await page.evaluate(() => [document.getElementById('fbText').value, localStorage.getItem('clarity2.feedback.v1')]), ['', null]);

    // Offline.
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await ctx.setOffline(true);
    await page.reload();
    await page.click('#feedbackBtn');
    await page.fill('#fbText', 'typed offline');
    c('works offline', (await body()).startsWith('typed offline'), true);
    c('no page errors', errors, []);
    await ctx.close();
  }
  await browser.close();
  console.log(failed ? failed + ' failed' : 'all passed');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error('FAILED', e.message); process.exit(1); });
