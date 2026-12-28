// A version typed with one digit after the dot asks for both digits instead of
// being graded. Exits 1 if any check fails.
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
    await page.fill('#v-gui', '1.2');
    check(label + ': badge asks for both digits', await text('#b-v-gui'), 'Both digits');
    check(label + ': row names the two readings', await text('#m-v-gui'), 'Enter 1.20 or 1.02');
    check(label + ': notice says what to enter', await text('#callout'), 'Enter both digits for ML GUI1.2 could mean 1.20 or 1.02. The next steps depend on it.');
    check(label + ': page is not widened', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    if (shots) await page.screenshot({ path: shots + '/digits-' + label + '.png' });
    await page.click('#nextBtn');
    check(label + ': Next stays on Version check', await text('#stepCount'), 'Step 1 of 8');
    check(label + ': Next puts the cursor in the unclear version', await page.evaluate(() => document.activeElement.id), 'v-gui');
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
