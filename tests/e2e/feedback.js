// The Feedback box: on every screen, builds the right email, never includes job
// details, keeps the draft, and works offline.
// Run: node tests/e2e/feedback.js http://localhost:8080 [shotsDir]
// ONLY=phone, narrow or laptop runs one screen size, so the three can run side by side.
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
  for (const [label, width] of [['phone', 390], ['narrow', 320], ['laptop', 1280]].filter(([l]) => !process.env.ONLY || l === process.env.ONLY)) {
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
    c('home is named in the email', (await body()).includes('Screen: My upgrades'), true);
    c('goes to Joel', (await page.getAttribute('#fbSend', 'href')).split('?')[0], 'mailto:joel.walker@iqvia.com');
    c('a simple line instead of the details', await page.textContent('#fbAbout'), 'We added some helpful information to the email. No job details are included.');

    // Blank is held back.
    await page.fill('#fbText', '  \n');
    await page.click('#fbSend');
    c('blank opens nothing', [await opened(), await status()], [0, 'Type your feedback first.']);
    await page.keyboard.press('Escape');
    c('Escape closes', await isOpen(), false);
    c('focus returns to the button', await page.evaluate(() => document.activeElement.id), 'feedbackBtn');

    // In a job, with details that must stay out.
    await page.goto(base + '/index.html#wo=SECRETWO&id=0WO5500000001UZGAY&type=SECRETTYPE&city=SECRETCITY&sn=SECRETSN&product=SECRETPRODUCT');
    await page.waitForSelector('.wo-line');
    await page.evaluate(() => { // the customer name is typed on the last step
      const jobs = JSON.parse(localStorage.getItem('clarity2.jobs.v1'));
      jobs[0].state.customer = 'SECRETCUSTOMER';
      localStorage.setItem('clarity2.jobs.v1', JSON.stringify(jobs));
    });
    await page.reload();
    await watch();
    await page.click('[data-open]');
    await page.click('#openDetails');
    await page.fill('#jobName', 'SECRETNAME');
    await page.click('#closeDetails');
    c('job: header fits', await fits(), true);
    await page.click('#feedbackBtn');
    await page.fill('#fbText', 'Lamp count & photo\nmisread 50% #2');
    c('email has the text, the step and nothing from the job', (await body()).split('\r\n').slice(0, 5),
      ['Lamp count & photo', 'misread 50% #2', '', '---', 'Screen: Step 1 of 8, Version check']);
    c('no job details', /SECRET|0WO55/.test(decodeURIComponent(await page.getAttribute('#fbSend', 'href'))), false);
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

    // The section: scrolled down a long step, and on a step with no section titles.
    await page.fill('#fbText', 'x');
    c('sections of step 1', /\r\nShowing: .*Versions/.test(await body()), true);
    await page.click('#fbClose');
    for (const [k, v] of [['gui', '1.06'], ['sys', '1.01'], ['mfc', '1.01'], ['hp', '1.01']]) await page.fill('#v-' + k, v);
    await page.click('#nextBtn');
    await page.evaluate(() => { const h = [...document.querySelectorAll('h3')].find((x) => x.textContent === 'H.Setup');
      window.scrollBy(0, h.getBoundingClientRect().top - document.querySelector('.top').getBoundingClientRect().bottom + 60); });
    const b = await page.locator('#feedbackBtn').boundingBox(); // page.click() would scroll the page first
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    const seen = (await body()).match(/Screen: (.*)\r\nShowing: (.*)\r\n/) || [];
    c('step number and title', seen[1], 'Step 2 of 10, Firmware upgrade');
    c('starts at the section scrolled to, with its lines', [/^H\.Setup; /.test(seen[2]), /; lines \d+ to \d+$/.test(seen[2])], [true, true]);
    if (shots) await page.screenshot({ path: shots + '/feedback-section-' + label + '.png' });
    await page.click('#fbClose');
    await page.click('#nextBtn');
    await page.click('#feedbackBtn');
    c('step without section titles gives the lines', /Showing: lines 1 to \d+\r\n/.test(await body()), true);
    // Every later step, at three scroll positions: each section named is in view,
    // and nothing typed into the job gets in.
    const wrong = [];
    let looked = 0;
    for (;;) {
      await page.click('#fbClose');
      if (await page.textContent('#nextBtn') === 'Done') break;
      await page.click('#nextBtn');
      for (const b of await page.locator('[data-value="fail"], [data-value="no"]').all()) await b.click();
      for (const t of await page.locator('#main textarea').all()) await t.fill('SECRETNOTE');
      for (const at of [0, 0.5, 1]) {
        await page.evaluate((k) => window.scrollTo(0, k * document.documentElement.scrollHeight), at);
        const b = await page.locator('#feedbackBtn').boundingBox();
        await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
        const mail = await body(), list = ((mail.match(/Showing: (.*)\r\n/) || [])[1] || '').split('; ');
        looked++;
        const gone = await page.evaluate((names) => {
          const from = document.querySelector('.top').getBoundingClientRect().bottom, to = document.querySelector('.bottom').getBoundingClientRect().top;
          const inView = [...document.querySelectorAll('#main .card, #main .items-head')].filter((el) => { const r = el.getBoundingClientRect(); return r.bottom > from && r.top < to; })
            .map((el) => el.textContent.replace(/\s+/g, ' ')).join(' | ');
          return names.filter((n) => n && !/^lines? \d|^…$/.test(n) && !inView.includes(n.replace('…', '')));
        }, list);
        if (gone.length || /SECRET/.test(mail)) wrong.push([await page.textContent('#stepTitle'), at, gone, /SECRET/.test(mail)]);
        if (at < 1) await page.click('#fbClose');
      }
    }
    c('every step, scrolled: only what is in view, nothing typed', wrong, []);
    c('looked at the steps', looked >= 20, true);
    while (await page.textContent('#stepTitle') !== 'Version check') await page.click('#backBtn');
    await page.click('#feedbackBtn');

    // Job details screen, then the draft across a reload, then clear.
    await page.fill('#fbText', 'keep me');
    await page.click('#fbClose');
    c('job kept its own data', (await page.textContent('.wo-line')).includes('SECRETNAME'), true);
    await page.click('#openDetails, .wo-line button');
    await page.click('#feedbackBtn');
    c('job details screen is named', (await body()).includes('Screen: Job details'), true);
    await page.reload();
    await page.click('#feedbackBtn');
    c('draft survives a reload', await page.inputValue('#fbText'), 'keep me');
    await page.click('#fbClear');
    c('clear empties the box and storage', await page.evaluate(() => [document.getElementById('fbText').value, localStorage.getItem('clarity2.feedback.v1')]), ['', null]);

    // A work order link arriving behind the open box: the email keeps the screen
    // the tech was on when they tapped Feedback.
    await page.click('#fbClose');
    if (await page.isVisible('#homeBtn')) await page.click('#homeBtn');
    await page.click('#feedbackBtn');
    await page.evaluate(() => { location.hash = '#wo=777'; });
    await page.waitForSelector('.wo-line');
    await page.fill('#fbText', 'x');
    c('email names the screen the box was opened on', (await body()).includes('Screen: My upgrades'), true);
    c('no section on My upgrades', (await body()).includes('Showing:'), false);

    // Short screens (landscape, keyboard open): the message is scrolled into view.
    await page.setViewportSize({ width: 640, height: 300 });
    await page.fill('#fbText', '');
    await page.click('#fbSend');
    c('message is visible on a short screen', await page.evaluate(() => {
      const s = document.getElementById('fbStatus').getBoundingClientRect(), d = document.getElementById('feedback').getBoundingClientRect();
      return s.top >= d.top && s.bottom <= d.bottom;
    }), true);
    await page.setViewportSize({ width, height: 860 });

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
  // A slow connection right after an update can mix old and new files: the app
  // must still open, without the Feedback button if the box can't work.
  const strip = { 'index.html': (s) => s.replace(/<button[^>]*id="feedbackBtn"[\s\S]*?<\/button>/, '').replace(/<dialog[\s\S]*?<\/dialog>/, ''),
    'guard.js': (s) => s.replace("'feedback.js', ", ''), 'data.js': (s) => s.replace(/\n.*feedbackEmail:.*/, '') };
  for (const [file, old] of Object.entries(strip)) {
    const ctx = await browser.newContext({ serviceWorkers: 'block' });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/' + file, async (r) => { const res = await r.fetch(); await r.fulfill({ response: res, body: old(await res.text()) }); });
    await page.goto(base + '/index.html');
    await page.waitForTimeout(700);
    check('old ' + file + ': app opens, no dead button', [await page.locator('#startJob').count(), await page.isVisible('#feedbackBtn'), errors], [1, false, []]);
    await ctx.close();
  }
  await browser.close();
  console.log(failed ? failed + ' failed' : 'all passed');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error('FAILED', e.message); process.exit(1); });
