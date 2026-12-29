// A version typed with one digit after the dot asks for both digits instead of
// being graded, and Next waits until every version is filled in. Exits 1 if any check fails.
// Run: node tests/e2e/digits.js http://localhost:8080 [shotsDir]
const { launch } = require('./browser');
const [base, shots] = process.argv.slice(2);
(async () => {
  const browser = await launch();
  let failed = 0;
  const check = (name, got, want) => {
    const ok = got === want;
    if (!ok) failed++;
    console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ': got ' + JSON.stringify(got) + ', want ' + JSON.stringify(want)));
  };
  for (const [label, width] of [['phone', 390], ['narrow', 320], ['laptop', 1280]]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    await page.goto(base + '/index.html');
    await page.click('#startJob');
    const text = async (sel) => (await page.textContent(sel)).trim();
    const ROWS = { gui: '1.13', sys: '1.08', mfc: '1.04', hp: '1.05' };
    const look = () => page.evaluate(() => {
      const probe = document.createElement('i');
      probe.style.color = 'var(--brand)';
      document.body.append(probe);
      const brand = getComputedStyle(probe).color;
      probe.remove();
      const card = document.getElementById('versionsCard'), box = card.getBoundingClientRect();
      const border = (el) => getComputedStyle(el).borderTopColor === brand;
      return {
        card: border(card),
        rows: [...card.querySelectorAll('.vinput')].filter(border).map((el) => el.id.slice(2)).join(),
        inView: box.top >= document.querySelector('.top').getBoundingClientRect().bottom - 1 && box.top < innerHeight / 2,
      };
    });
    // Nothing filled in, scrolled to the bottom.
    check(label + ': no message before Next is tapped', await page.isVisible('#versionsHold'), false);
    check(label + ': plain border before Next is tapped', (await look()).card, false);
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    await page.click('#nextBtn');
    await page.waitForTimeout(700); // smooth scroll
    check(label + ': Next waits for blank versions', await text('#stepCount'), 'Step 1 of 8');
    check(label + ': message names the blank versions', await text('#versionsHold'), 'To continue, fill in: ML GUI, ML System FW, ML16 MFC FW, ML16 Handpiece FW.');
    check(label + ': card and blank fields get the brand border', JSON.stringify(await look()), JSON.stringify({ card: true, rows: 'gui,sys,mfc,hp', inView: true }));
    if (shots) await page.screenshot({ path: shots + '/hold-' + label + '.png' });
    check(label + ': focus moves to the message', await page.evaluate(() => document.activeElement.id), 'versionsHold');
    await page.focus('#v-hp');
    check(label + ': the field being typed in keeps its focus border', (await look()).rows, 'gui,sys,mfc');
    await page.fill('#v-sys', ROWS.sys);
    check(label + ': message shrinks as versions are filled in', await text('#versionsHold'), 'To continue, fill in: ML GUI, ML16 MFC FW, ML16 Handpiece FW.');
    await page.fill('#v-mfc', '1.');
    await page.fill('#v-hp', ROWS.hp);
    check(label + ': an unreadable version still counts as missing', (await look()).rows, 'gui,mfc');
    await page.fill('#v-mfc', ROWS.mfc);
    await page.fill('#v-gui', ROWS.gui);
    check(label + ': message goes once all are filled in', await page.isVisible('#versionsHold'), false);
    check(label + ': border goes back', JSON.stringify(await look()).startsWith('{"card":false,"rows":""'), true);
    await page.fill('#v-gui', '1.2');
    check(label + ': message stays away until Next is tapped again', await page.isVisible('#versionsHold'), false);
    check(label + ': badge asks for both digits', await text('#b-v-gui'), 'Both digits');
    check(label + ': row names the two readings', await text('#m-v-gui'), 'Enter 1.20 or 1.02');
    check(label + ': not flagged for an upgrade', await text('#callout'), '');
    check(label + ': page is not widened', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    if (shots) await page.screenshot({ path: shots + '/digits-' + label + '.png' });
    await page.click('#nextBtn');
    check(label + ': Next stays on Version check', await text('#stepCount'), 'Step 1 of 8');
    check(label + ': message names the unclear version', await text('#versionsHold'), 'To continue, fill in: ML GUI.');
    // A draft saved on a later step before this check existed.
    await page.evaluate(() => {
      const jobs = JSON.parse(localStorage.getItem('clarity2.jobs.v1'));
      jobs[0].state.step = 'summary';
      localStorage.setItem('clarity2.jobs.v1', JSON.stringify(jobs));
    });
    await page.reload();
    if (await page.locator('.job-open').count()) await page.locator('.job-open').first().click();
    check(label + ': still asks when the job is reopened', await text('#m-v-gui'), 'Enter 1.20 or 1.02');
    await page.fill('#v-gui', '1.20');
    check(label + ': 1.20 is current', await text('#b-v-gui'), 'Current');
    check(label + ': minimum shows again', await text('#m-v-gui'), 'min 1.13');
    await page.fill('#v-gui', '1.02');
    check(label + ': 1.02 needs an upgrade', await text('#b-v-gui'), 'Upgrade');
    await page.click('#nextBtn');
    check(label + ': Next works once both digits are in', (await text('#stepCount')).startsWith('Step 2'), true);
    await page.close();
  }
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
