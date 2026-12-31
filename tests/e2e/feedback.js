// The Feedback box: on every screen, sends the right text once, never includes job
// details, keeps the draft, and holds feedback until there is a connection.
// A stand-in answers for the form service; nothing real is sent.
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
    const page = await ctx.newPage();
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const c = (name, got, want) => check(label + ': ' + name, got, want);
    const isOpen = () => page.$eval('#feedback', (d) => d.open);
    // The stand-in form service: `mode` picks its answer, `got` is what arrived.
    let mode = 'ok';
    const got = [];
    await ctx.route('https://api.web3forms.com/**', async (r) => {
      const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
      if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers });
      if (mode === 'down' || r.request().postDataJSON()?.message === 'BLOCKED') return r.abort('internetdisconnected');
      got.push(r.request().postDataJSON());
      if (mode === 'slow') await new Promise((ok) => setTimeout(ok, 400));
      if (mode === 'busy' || r.request().postDataJSON().message.startsWith('BAD')) return r.fulfill({ status: 500, headers, body: '' });
      if (mode === 'refuse') return r.fulfill({ status: 400, headers, json: { success: false } });
      return r.fulfill({ status: 200, headers, json: { success: true } });
    });
    // As if the wait after a failed try were over.
    const waited = () => page.evaluate(() => { const k = 'clarity2.feedback.queue.v1', q = JSON.parse(localStorage.getItem(k) || '[]'); q.forEach((x) => { x.next = 0; }); if (q.length) localStorage.setItem(k, JSON.stringify(q)); });
    const said = (re) => page.waitForFunction((t) => new RegExp(t).test(document.getElementById('fbStatus').textContent), re.source);
    // Sends what is in the box (or an x) and gives back the message that arrived.
    const body = async () => {
      if (!(await page.inputValue('#fbText')).trim()) await page.fill('#fbText', 'x');
      const n = got.length;
      await page.click('#fbSend');
      await said(/Sent/);
      return got.length === n + 1 ? got[n].message : 'SENT ' + (got.length - n) + ' TIMES';
    };
    const queue = (p = page) => p.evaluate(() => JSON.parse(localStorage.getItem('clarity2.feedback.queue.v1') || '[]').length);
    const status = () => page.textContent('#fbStatus');
    const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    await page.goto(base + '/index.html');
    await page.waitForSelector('#main h1');
    c('home: header fits', await fits(), true);
    c('button has a name and is big enough to tap', await page.$eval('#feedbackBtn', (b) => [b.textContent.trim(), b.offsetWidth >= 44 && b.offsetHeight >= 44]), ['Feedback', true]);
    await page.click('#feedbackBtn');
    c('opens with the text box focused', await page.evaluate(() => document.activeElement.id), 'fbText');
    c('home is named in the email', (await body()).includes('Screen: My upgrades'), true);
    c('a simple line instead of the details', await page.textContent('#fbAbout'), 'We add some helpful information. No job details are included.');

    // Blank is held back.
    await page.fill('#fbText', '  \n');
    await page.click('#fbSend');
    c('blank sends nothing', [got.length, await status()], [1, 'Type your feedback first.']);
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
    await page.click('[data-open]');
    await page.click('#openDetails');
    await page.fill('#jobName', 'SECRETNAME');
    await page.click('#closeDetails');
    c('job: header fits', await fits(), true);
    await page.click('#feedbackBtn');
    await page.fill('#fbText', 'Lamp count & photo\nmisread 50% #2');
    c('box fits', await page.$eval('#feedback', (d) => d.scrollWidth <= d.clientWidth && d.getBoundingClientRect().right <= innerWidth), true);
    if (shots) await page.screenshot({ path: shots + '/feedback-' + label + '.png' });
    c('email has the text, the step and nothing from the job', (await body()).split('\n').slice(0, 5),
      ['Lamp count & photo', 'misread 50% #2', '', '---', 'Screen: Step 1 of 8, Version check']);
    c('no job details', /SECRET|0WO55/.test(JSON.stringify(got)), false);
    c('sent: box and draft are empty', await page.evaluate(() => [document.getElementById('fbText').value, localStorage.getItem('clarity2.feedback.v1')]), ['', null]);
    c('no reply address unless given', 'email' in got[got.length - 1], false);

    // Reply address: checked, then passed on.
    await page.fill('#fbText', 'x');
    await page.fill('#fbEmail', 'not an address');
    const before = got.length;
    await page.click('#fbSend');
    c('bad reply address is held back', [got.length - before, /email address/.test(await status())], [0, true]);
    await page.fill('#fbEmail', 'tech@example.com');
    await body();
    c('reply address is passed on, no name unless given', [got[got.length - 1].email, 'name' in got[got.length - 1]], ['tech@example.com', false]);
    await page.fill('#fbName', 'Sam Lee');
    await body();
    c('name is passed on', got[got.length - 1].name, 'Sam Lee');
    const sender = () => page.evaluate(() => [document.getElementById('fbName').value, document.getElementById('fbEmail').value]);
    await page.click('#fbClear');
    c('sending and Clear keep name and email', await sender(), ['Sam Lee', 'tech@example.com']);
    await page.reload();
    await page.click('[data-open]');
    await page.click('#feedbackBtn');
    c('remembered after a restart', await sender(), ['Sam Lee', 'tech@example.com']);
    const tab = await ctx.newPage(); // another tab with the box open
    await tab.goto(base + '/index.html');
    await tab.click('#feedbackBtn');
    c('other tab has them too', await tab.inputValue('#fbName'), 'Sam Lee');
    await page.fill('#fbName', '');
    await page.fill('#fbEmail', '');
    c('emptied: forgotten', await page.evaluate(() => localStorage.getItem('clarity2.feedback.sender.v1')), null);
    await tab.waitForTimeout(200);
    c('forgotten in the other tab too', [await tab.inputValue('#fbName'), await tab.inputValue('#fbEmail')], ['', '']);
    await tab.close();
    await page.evaluate(() => localStorage.setItem('clarity2.feedback.sender.v1', '{"name":5'));
    await page.reload();
    await page.click('[data-open]');
    await page.click('#feedbackBtn');
    c('damaged: ignored', await sender(), ['', '']);

    // Two taps while it is on its way.
    mode = 'slow';
    await page.fill('#fbText', 'once');
    await page.evaluate(() => { const b = document.getElementById('fbSend'); b.click(); b.click(); });
    await said(/Sent/);
    c('two taps send once', got.filter((g) => g.message.startsWith('once')).length, 1);
    // Typing the next one while the last is on its way keeps the new text.
    await page.fill('#fbText', 'first');
    await page.click('#fbSend');
    await page.fill('#fbText', 'second');
    await said(/Sent/);
    c('text typed while sending is kept', await page.inputValue('#fbText'), 'second');

    // Refused: said so, and the text is back in the box.
    mode = 'refuse';
    await page.click('#fbSend');
    await said(/not sent/);
    c('refused: text is back, nothing waits', [await page.inputValue('#fbText'), await queue()], ['second', 0]);

    await page.fill('#fbText', 'no reason');
    await page.click('#fbSend');
    await page.click('#fbClose');
    await page.waitForFunction(() => document.getElementById('fbSend').textContent === 'Send');
    await page.click('#feedbackBtn');
    c('refused while closed: says so when reopened', /not sent/.test(await status()), true);
    await page.fill('#fbText', 'second');
    c('and stops saying so once the text changes', await status(), '');

    // Busy: kept, and tried again when the app comes back into view, but not over and over.
    mode = 'busy';
    const tries = got.length;
    await page.click('#fbSend');
    await said(/isn't answering/);
    c('busy: kept', [await page.inputValue('#fbText'), await queue()], ['', 1]);
    for (let k = 0; k < 10; k++) await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.waitForTimeout(200);
    c('ten returns to the app: no more tries yet', got.length - tries, 1);
    await page.click('#fbClose');
    await page.click('#feedbackBtn');
    c('reopened: says one is waiting', /^1 message is waiting/.test(await status()), true);
    mode = 'ok';
    const comeBack = () => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    const emptied = () => page.waitForFunction(() => !localStorage.getItem('clarity2.feedback.queue.v1'));
    await waited();
    await comeBack();
    await emptied();
    await said(/was sent/);
    c('coming back to the app sends it and says so', got[got.length - 1].message.startsWith('second'), true);

    // Busy service, box closed before the answer: the box tells it when reopened.
    mode = 'busy';
    await page.fill('#fbText', 'busy one');
    await page.click('#fbSend');
    await page.click('#fbClose');
    await page.waitForFunction(() => document.getElementById('fbSend').textContent === 'Send');
    c('busy, box closed: kept', await queue(), 1);
    mode = 'ok';
    await waited();
    await page.click('#feedbackBtn');
    await emptied();
    await said(/was sent/);

    // One item the service always fails on does not hold up the next.
    await page.fill('#fbText', 'BAD one');
    await page.click('#fbSend');
    await said(/isn't answering/);
    await page.fill('#fbText', 'good one');
    await page.click('#fbSend');
    await said(/Sent/);
    c('good one gets past a bad one', got.filter((g) => g.message.startsWith('good one')).length, 1);
    c('bad one still waits', await queue(), 1);
    // The same when the bad one looks like a lost connection (a firewall's block page).
    await page.evaluate(() => localStorage.setItem('clarity2.feedback.queue.v1', JSON.stringify([{ id: 'b', at: Date.now(), payload: { message: 'BLOCKED' } }])));
    await page.fill('#fbText', 'good two');
    await page.click('#fbSend');
    await said(/Sent/);
    c('good one gets past a blocked one', got.filter((g) => g.message.startsWith('good two')).length, 1);

    // Wi-Fi without internet: tries fail and the wait grows, but a new connection skips it.
    await page.evaluate(() => { localStorage.removeItem('clarity2.feedback.queue.v1'); });
    mode = 'down';
    await page.fill('#fbText', 'captive');
    await page.click('#fbSend');
    await said(/saved on this device/);
    mode = 'ok';
    // Right behind another check of the same message, which must not hide it.
    await page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('online')); });
    await emptied();
    c('a new connection skips the wait', got[got.length - 1].message.startsWith('captive'), true);

    // App closed while sending; and a browser without locks.
    mode = 'down';
    await page.evaluate(() => { localStorage.removeItem('clarity2.feedback.queue.v1'); });
    await page.fill('#fbText', 'halfway');
    await page.evaluate(() => { document.getElementById('fbSend').click(); location.reload(); });
    await page.waitForSelector('#main h1');
    c('app closed while sending: kept', await queue(), 1);
    mode = 'ok';
    await waited();
    await page.addInitScript(() => { if (location.protocol !== 'about:' && sessionStorage.noLocks) Object.defineProperty(navigator, 'locks', { value: undefined }); });
    await page.evaluate(() => { sessionStorage.noLocks = '1'; });
    await page.reload();
    await emptied();
    c('sent without locks', got[got.length - 1].message.startsWith('halfway'), true);

    // A month-old one is deleted, not just skipped.
    await page.evaluate(() => { delete sessionStorage.noLocks;
      localStorage.setItem('clarity2.feedback.queue.v1', JSON.stringify([{ id: 'old', at: Date.now() - 31 * 864e5, payload: { message: 'old' } }])); });
    await page.reload();
    await emptied();
    c('month-old feedback is deleted unsent', got.some((g) => g.message === 'old'), false);
    await page.click('[data-open]');
    await page.click('#feedbackBtn');
    await page.fill('#fbText', 'second');

    // No connection: kept, then sent once when back, with a second tab open too.
    await page.evaluate(() => navigator.serviceWorker.ready);
    await ctx.setOffline(true);
    const n0 = got.length;
    await page.click('#fbSend');
    await said(/saved on this device/);
    c('no connection: kept, box is empty', [await queue(), await page.inputValue('#fbText')], [1, '']);
    const other = await ctx.newPage();
    await other.goto(base + '/index.html');
    await other.waitForSelector('#main h1');
    c('still no connection: still kept, not tried', [await queue(other), got.length], [1, n0]);
    mode = 'slow';
    await ctx.setOffline(false); // both tabs hear it at once
    await page.waitForFunction(() => !localStorage.getItem('clarity2.feedback.queue.v1'));
    await page.waitForTimeout(600);
    c('back online: sent once', got.slice(n0).map((g) => g.message.split('\n')[0]), ['second']);
    await other.close();
    mode = 'ok';

    // This browser won't save: the text must not be lost.
    mode = 'down';
    await page.fill('#fbText', 'precious');
    await page.evaluate(() => { window.realSet = Storage.prototype.setItem; Storage.prototype.setItem = () => { throw new Error('full'); }; });
    await page.click('#fbSend');
    await said(/not sent/);
    c('cannot save: text stays', await page.inputValue('#fbText'), 'precious');
    await page.evaluate(() => { Storage.prototype.setItem = window.realSet; });
    mode = 'ok';

    // The section: scrolled down a long step, and on a step with no section titles.
    await page.fill('#fbText', 'x');
    c('sections of step 1', /\nShowing: .*Versions/.test(await body()), true);
    await page.click('#fbClose');
    for (const [k, v] of [['gui', '1.06'], ['sys', '1.01'], ['mfc', '1.01'], ['hp', '1.01']]) await page.fill('#v-' + k, v);
    await page.click('#nextBtn');
    await page.evaluate(() => { const h = [...document.querySelectorAll('h3')].find((x) => x.textContent === 'H.Setup');
      window.scrollBy(0, h.getBoundingClientRect().top - document.querySelector('.top').getBoundingClientRect().bottom + 60); });
    const b = await page.locator('#feedbackBtn').boundingBox(); // page.click() would scroll the page first
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    const seen = (await body()).match(/Screen: (.*)\nShowing: (.*)\n/) || [];
    c('step number and title', seen[1], 'Step 2 of 10, Firmware upgrade');
    c('starts at the section scrolled to, with its lines', [/^H\.Setup; /.test(seen[2]), /; lines \d+ to \d+$/.test(seen[2])], [true, true]);
    if (shots) await page.screenshot({ path: shots + '/feedback-section-' + label + '.png' });
    await page.click('#fbClose');
    await page.click('#nextBtn');
    await page.click('#feedbackBtn');
    c('step without section titles gives the lines', /Showing: lines 1 to \d+\n/.test(await body()), true);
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
        const mail = await body(), list = ((mail.match(/Showing: (.*)\n/) || [])[1] || '').split('; ');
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
    c('draft is still there on another screen', await page.inputValue('#fbText'), 'keep me');
    c('job details screen is named', (await body()).includes('Screen: Job details'), true);
    await page.fill('#fbText', 'keep me');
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
    c('no section on My upgrades', got[got.length - 1].message.includes('Showing:'), false);

    // Short screens (landscape, keyboard open): the message is scrolled into view.
    await page.setViewportSize({ width: 640, height: 300 });
    await page.fill('#fbText', '');
    await page.click('#fbSend');
    c('message is visible on a short screen', await page.evaluate(() => {
      const s = document.getElementById('fbStatus').getBoundingClientRect(), d = document.getElementById('feedback').getBoundingClientRect();
      return s.top >= d.top && s.bottom <= d.bottom;
    }), true);
    await page.setViewportSize({ width, height: 860 });

    // Really offline, app reopened offline, then opened again with a connection.
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    mode = 'down';
    await ctx.setOffline(true);
    await page.reload();
    await page.click('#feedbackBtn');
    await page.fill('#fbText', 'typed offline');
    await page.click('#fbSend');
    await said(/saved on this device/);
    await page.reload();
    await page.waitForSelector('#main h1');
    c('offline: kept across a restart', await queue(), 1);
    mode = 'ok';
    // Closed before the connection returns: a reload could cut off the send that the
    // connection starts, and the app then rightly waits a minute before trying again.
    await page.goto('about:blank');
    await ctx.setOffline(false);
    await page.goto(base + '/index.html');
    await page.waitForFunction(() => !localStorage.getItem('clarity2.feedback.queue.v1'));
    c('sent when the app is opened with a connection', got[got.length - 1].message.startsWith('typed offline'), true);
    c('no page errors', errors, []);
    await ctx.close();
  }
  // A slow connection right after an update can mix old and new files: the app
  // must still open, without the Feedback button if the box can't work.
  const strip = { 'index.html': (s) => s.replace(/<button[^>]*id="feedbackBtn"[\s\S]*?<\/button>/, '').replace(/<dialog[\s\S]*?<\/dialog>/, ''),
    'index.html?v14': (s) => s.replace(/.*fbName.*\n/g, ''),
    'guard.js': (s) => s.replace("'feedback.js', ", ''), 'data.js': (s) => s.replace(/\n.*feedbackKey:.*/, ''),
    'app.js': (s) => s.replace(/\n +wireFeedback\(\);|wireFeedback\(\);/, ';').replace(/ +else if \(\$\('feedbackBtn'\)\).*\n/, '') };
  for (const [file, old] of Object.entries(strip)) {
    const ctx = await browser.newContext({ serviceWorkers: 'block' });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/' + file.split('?')[0], async (r) => { const res = await r.fetch(); await r.fulfill({ response: res, body: old(await res.text()) }); });
    await page.goto(base + '/index.html');
    await page.waitForTimeout(700);
    check('old ' + file + ': app opens, no dead button', [await page.locator('#startJob').count(), await page.isVisible('#feedbackBtn'), errors], [1, false, []]);
    await ctx.close();
  }
  await browser.close();
  console.log(failed ? failed + ' failed' : 'all passed');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error('FAILED', e.message); process.exit(1); });
