# Clarity II UI Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restyle the live upgrade assistant to the approved design (designer palette as dark theme plus a matching light theme, shared parts, slim Job name/City row with tap-to-fill city), without changing any step, check, condition or Salesforce text.

**Architecture:** Restyle in place. `styles.css` is rewritten around one token set (`light-dark()`); `app.js` markup is rebuilt from shared part helpers; two small pure helpers are added (`jobs.js`, `logic.js`) with node unit tests. Browser behaviour is pinned by a new asserting Playwright script.

**Tech Stack:** Vanilla JS (no build), CSS, `node --test`, Playwright via `tests/e2e/browser.js` (global playwright, `/usr/bin/google-chrome`), served with `npx http-server src -p 8080`.

**Spec:** `docs/superpowers/specs/2026-12-17-ui-redesign-design.md`. Visual reference: preview https://claude.ai/artifact/4zg5v2HpSMDjvWe567BK4Z (its `:root` holds the full token list).

## Global Constraints

- No change to `logic.js` existing functions, `data.js` templates, steps order, `showIf`, minimums, `lampThresholds`, or `customerQuestions`.
- Every Salesforce card's text must equal `ClarityLogic.summaryCards(state, CLARITY_CONFIG)[i].text` for the same state.
- Checkboxes only for: firmware/GUI `data-confirm` rows and the lamp `data-lampcheck` row. No other checkbox anywhere.
- Colours via `:root{color-scheme:light dark;--x:light-dark(<light>,<dark>)}` + `:root[data-theme=light|dark]` overrides; values from the spec table / preview `:root`. Text contrast ≥ 4.5:1, control borders ≥ 3:1.
- Font stays bundled Inter. Touch targets ≥ 44 px (Job details fields may be 40 px tall; the pin button is 44 px).
- Step count is live: `Step i of N` from `L.visibleSteps`.
- Job name and City: per job, optional, blank on new jobs, editable only on Step 1, never in notes.
- Location lookup only on tap: `GET https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=…&longitude=…&localityLanguage=en`; coordinates never stored; failure copy exactly "Couldn't find the city. Type it instead."; busy copy "Finding city…".
- New User verifications intro exactly: "For each row, set the pulse width, fluence and pulse rate. Press Standby and wait for internal calibration."
- Delete keeps the existing 8-second Undo.
- Unit tests: `npm test` green throughout; existing tests unchanged.

## Review Focus

1. Saved jobs from before the redesign (no `jobName`/`city`, `ticks` and `noErrors` present) open, list and finish normally. → Task 1 test + Task 7 e2e step "legacy job".
2. A location answer arriving after the tech left Step 1 or opened another job must not write into the wrong job. → Task 4 e2e (delayed route, navigate away).
3. Clipboard blocked while FE Resolution is scrolled: fallback still selects the full text. → Task 6 e2e.
4. Very long Job name / City at 320 px: card and Step 1 row wrap without horizontal scroll. → Task 3 and Task 4 e2e (`document.documentElement.scrollWidth <= 320`).
5. Last field on a step (e.g. a Fail details box) not hidden behind the sticky footer at 390×844. → Task 5 e2e (bounding box bottom < footer top after `scrollIntoViewIfNeeded`).

---

### Task 1: Job metadata helpers

**Files:**
- Modify: `src/jobs.js`
- Test: `tests/jobs.test.js`

**Interfaces:**
- Produces: `ClarityJobs.jobMeta(job) -> { name: string, city: string }` (trimmed `job.state.jobName` / `job.state.city`, `''` when missing).

- [ ] **Step 1: Write failing tests**

```js
test('jobMeta returns trimmed name and city, blank when missing', () => {
  assert.deepEqual(J.jobMeta({ state: { jobName: '  Oak Hill ', city: 'Vista, CA ' } }), { name: 'Oak Hill', city: 'Vista, CA' });
  assert.deepEqual(J.jobMeta({ state: {} }), { name: '', city: '' });
});
test('isBlank is false once only a job name or city is typed', () => {
  const fresh = { step: 'versions', versions: {}, jobName: '', city: '' };
  assert.equal(J.isBlank(Object.assign({}, fresh, { jobName: 'X' }), fresh), false);
  assert.equal(J.isBlank(Object.assign({}, fresh, { city: 'Vista' }), fresh), false);
});
test('a legacy job with ticks and noErrors but no name/city still parses and is not blank', () => {
  const rec = { id: 'a', startedAt: 1, updatedAt: 1, done: true, state: { step: 'summary', ticks: { 'gui:0': true }, noErrors: true } };
  assert.equal(J.parseJobs(JSON.stringify([rec])).length, 1);
  assert.deepEqual(J.jobMeta(rec), { name: '', city: '' });
});
```

- [ ] **Step 2:** `npm test` → the `jobMeta` tests FAIL (`J.jobMeta is not a function`).
- [ ] **Step 3:** Implement `jobMeta` and export it in `api`.
- [ ] **Step 4:** `npm test` → all PASS.
- [ ] **Step 5:** Commit `jobs: jobMeta for the job card's name and city`.

### Task 2: City text from a geocode answer

**Files:**
- Modify: `src/logic.js`
- Test: `tests/geocode.test.js` (new)

**Interfaces:**
- Produces: `ClarityLogic.cityFromGeocode(resp) -> string` (`''` when no usable place).

- [ ] **Step 1: Write failing tests**

```js
const L = require('../src/logic.js');
test('US answer gives "City, ST"', () => assert.equal(L.cityFromGeocode({ city: 'Vista', principalSubdivision: 'California', principalSubdivisionCode: 'US-CA', countryCode: 'US' }), 'Vista, CA'));
test('falls back to locality when city is empty', () => assert.equal(L.cityFromGeocode({ city: '', locality: 'Oceanside', principalSubdivisionCode: 'US-CA', countryCode: 'US' }), 'Oceanside, CA'));
test('outside the US uses the subdivision name', () => assert.equal(L.cityFromGeocode({ city: 'Toronto', principalSubdivision: 'Ontario', principalSubdivisionCode: 'CA-ON', countryCode: 'CA' }), 'Toronto, Ontario'));
test('no place gives empty string', () => { assert.equal(L.cityFromGeocode({}), ''); assert.equal(L.cityFromGeocode(null), ''); });
test('place without region gives just the place', () => assert.equal(L.cityFromGeocode({ city: 'Vista', countryCode: 'US' }), 'Vista'));
```

- [ ] **Step 2:** `npm test` → FAIL (`cityFromGeocode is not a function`).
- [ ] **Step 3:** Implement in `logic.js`, add to `api`. Region: for `countryCode === 'US'` the text after `-` in `principalSubdivisionCode`, else `principalSubdivision`.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `logic: city text from a reverse-geocode answer`.

### Task 3: Theme tokens, shell and My upgrades

**Files:**
- Modify: `src/styles.css` (rewrite), `src/index.html`, `src/app.js` (`renderHome`, header/footer handling), `src/sw.js` (`VERSION = 'clarity2-v4'`)
- Test: `tests/e2e/redesign.js` (new, asserting; exits 1 on any failed check). Run: `npx http-server src -p 8080 -s & node tests/e2e/redesign.js http://localhost:8080`

**Interfaces:**
- Consumes: `J.jobMeta` (Task 1).
- Produces: CSS classes later tasks use: `.card`, `.btn.primary|.outline|.sm`, `.choice` (+ `.passfail`), `.fail-box`, `.notice` (+ `.red`), `.pill.ok|.warn|.neutral|.info`, `.steps` (instruction list) / `.step-n`, `.confirm` (checkbox row), `.out-text`, `.sr`. `redesign.js` exposes a `check(name, cond)` helper and a `fresh(page)` (clears storage, reloads) for later tasks to append cases.

- [ ] **Step 1: Write failing e2e checks** in `redesign.js`:
  - light scheme: `getComputedStyle(body).backgroundColor` is `rgb(233, 230, 227)` (page) and `.card` is white; dark scheme: page `rgb(16, 17, 18)`, card `rgb(32, 34, 36)`; `data-theme=light` on `<html>` under dark scheme gives the light values.
  - Home: no `#stepCount` text, no `#homeBtn` visible; `#startJob` full width (width ≥ main width − 2).
  - Seed localStorage `clarity2.jobs.v1` with two jobs (one with `jobName: 'Oak Hill Dermatology', city: 'Vista, CA'`, one without) → first card `.job-title` is the date, `.job-sub` text contains both, the other card has no `.job-sub`; version grid shows `—` for blanks; Done job shows `.pill.ok` "Done".
  - 320 px wide with a 120-char name: `scrollWidth <= 320`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Rewrite `styles.css` from the preview's tokens and parts (copy values; keep `@font-face` Inter, `[hidden]`, viewer styles, laptop `.steps-nav` at ≥ 900 px restyled as the preview's side list). `index.html`: two `<meta name="theme-color">` (`#F7F5F3` with `media="(prefers-color-scheme: light)"`, `#151617` dark). `renderHome`: preview layout (title "My upgrades", intro unchanged, orange full-width start button with plus icon, "Recent" heading, `.job-card` = open button + separate delete button, date title, `.job-sub` with name and pin+city when present, status pill: `Done` → `.pill.ok`, `Done · N notes incomplete` and `Draft · step i of N` → `.pill.neutral`, four-column grid). Undo bar and storage warning keep their ids. Header on home: title only.
- [ ] **Step 4:** Run e2e → PASS; `npm test` PASS.
- [ ] **Step 5:** Commit `UI: theme tokens (light + dark) and My upgrades`.

### Task 4: Version check step and location

**Files:**
- Modify: `src/app.js` (`fresh`, `versionsBody`, `itemHtml` question branch, `calloutHtml`, input/click handlers, new `locateCity`), `src/styles.css`
- Test: `tests/e2e/redesign.js`

**Interfaces:**
- Consumes: `L.cityFromGeocode` (Task 2).
- Produces: `fresh()` includes `jobName: ''`, `city: ''`; inputs `#jobName`, `#jobCity` with `data-field="jobName"|"city"`; button `#locateBtn`; status `#locateStatus` (`role="status"`).

- [ ] **Step 1: Write failing e2e checks:**
  - Step 1 top: `.jd` row with `#jobName` and `#jobCity`, both empty on a new job, placeholders "Job name (optional)" / "City (optional)", row height ≤ 48 px; typed values survive reload + resume, and a second new job starts blank.
  - Location: `context.grantPermissions(['geolocation'])`, `setGeolocation({latitude:33.2, longitude:-117.24})`, route `**/reverse-geocode-client**` → `{city:'Vista',principalSubdivisionCode:'US-CA',countryCode:'US'}`; click `#locateBtn` → `#jobCity` = "Vista, CA". Route aborted → field unchanged, `#locateStatus` = "Couldn't find the city. Type it instead." Permission not granted → same message. Delayed route (2 s), then click `#homeBtn` and start a new job before it answers → after 3 s both jobs' City is blank (the late answer is dropped).
  - Boot No: amber `.notice` with "Inform the customer immediately, then call Jesse, Mark, or Bernie." directly above the details textarea.
  - Capture box: `#scanLabel` is primary ("Take photo"), `#pickLabel` outline ("Choose photo"); after a scan of `tests/fixtures/version-screen.png` (`setInputFiles('#pickFile', …)`), a photo thumbnail button `[data-viewphoto]` shows inside the box. Version badges read "Current" / "Upgrade" / "Check value"; empty value shows no badge. Photo tags keep their three texts.
  - Lamp counts side by side at 390 px; the experimental `data-lampcheck` checkbox still appears for a lamp read from the photo.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement per the spec's Version check and Location sections. `locateCity()` follows `onScan`'s pattern: capture `startedIn = job.id`, drop the result if `job?.id !== startedIn`; `getCurrentPosition` with `{ enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 }`; write only the city string to `state.city`, `save()`, update the input in place. `badgeHtml('ok')` text becomes "Current".
- [ ] **Step 4:** Run e2e → PASS; `npm test` PASS.
- [ ] **Step 5:** Commit `UI: Version check with job details row and tap-to-fill city`.

### Task 5: Instruction steps, choices and confirmations

**Files:**
- Modify: `src/app.js` (`itemHtml`, `itemsBody`, `afterBody`, `render`), `src/data.js` (header comment; `verify` intro; nothing else), `src/styles.css`
- Test: `tests/e2e/redesign.js`, `tests/e2e/walk.js`

**Interfaces:**
- Produces: instruction items render as `<ol class="steps"><li>` with `.step-n` badges, numbered over the items shown; `View image` button `.view-btn[data-view]` only (no inline thumbnail); no `data-tick` anywhere.

- [ ] **Step 1: Write failing e2e checks:**
  - On GUI, Security, Password, ICD, Pulse width, High fluence: `input[type=checkbox]` count equals the `data-confirm` count (GUI 1, others 0); Firmware has only `data-confirm` checkboxes and "No errors are shown on the system page." as an instruction line.
  - Text "Guidance only" absent on every step; "READY means it passed" absent; verify intro equals the Global Constraints copy.
  - ICD with 134A No: no "Enable ICD Gas Type setting" text, numbering continuous (1, 2, 3, …); Yes: the five lines present.
  - Pass/Fail: new job has no `aria-pressed="true"`; Fail opens `textarea` directly below; tapping Fail again clears it.
  - User verifications: two tables with 8 rows each.
  - Footer: at 390×844, after filling `#cm-verify755` and `scrollIntoViewIfNeeded`, its bottom < `.bottom` top.
  - Legacy job seeded with `ticks` + `noErrors: true` opens on GUI step without error.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement. `data.js`: header comment says `tick` = numbered guidance line (not logged, no checkbox); `verify.intro` = spec copy. Firmware `noErrors` becomes a static instruction line in `afterBody('fw')`. Update `walk.js`: drop `page.check('[data-tick="gui:0"]')` and `page.check('[data-field=noErrors]')`.
- [ ] **Step 4:** Run `redesign.js` and `walk.js` → PASS (walk prints `ERRORS: none`); `npm test` PASS.
- [ ] **Step 5:** Commit `UI: numbered instructions, shared choices, confirmations only where recorded`.

### Task 6: Copy into Salesforce

**Files:**
- Modify: `src/app.js` (`summaryBody`, `cardsHtml`, `copyNote`), `src/styles.css`
- Test: `tests/e2e/redesign.js`

**Interfaces:**
- Produces: `#note-feResolution.out-text.scroll` with `max-height` = rendered height of `#note-feUpdate` (set after render; fallback `13em`), `tabindex="0"`; banner `#verifyFailed.notice.red`.

- [ ] **Step 1: Write failing e2e checks:**
  - For a full job built by the walk path, each `#note-<id>` textContent equals `ClarityLogic.summaryCards(state, CLARITY_CONFIG)` text evaluated in the page for the saved state.
  - `#note-feResolution` client height equals `#note-feUpdate` (±2 px) and `scrollHeight > clientHeight`.
  - Copy with clipboard granted: `navigator.clipboard.readText()` equals the full FE Resolution text; button shows "Copied". With `navigator.clipboard.writeText` stubbed to reject: selection text equals the full FE Resolution text and the hint shows.
  - `verify755` Fail with "Row 4 showed E12": `#verifyFailed` visible with that text; both Pass: absent.
  - Blocked card shows "Still needed" list and no Copy; Customer questions, `#saveHome`, `#saveAnother` present.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement per spec. Banner shows for `checks.verify1064` or `checks.verify755` === `'fail'`, one line per failure: "1064 nm: <comment>" / "755 nm: <comment>" ("No details entered." when blank).
- [ ] **Step 4:** Run e2e → PASS; `npm test` PASS.
- [ ] **Step 5:** Commit `UI: Salesforce cards with scrolling FE Resolution and verification banner`.

### Task 7: Whole-app check and existing e2e

**Files:**
- Modify: `tests/e2e/redesign.js` (screenshots), any e2e script whose selectors changed (`scan.js`, `real.js`, `delete.js`, `offline.js`, `tabs.js`)
- Test: all of `tests/e2e/*.js`

- [ ] **Step 1:** Run every e2e script against the local server; fix only selectors the redesign renamed (no assertion or business-rule changes).
- [ ] **Step 2:** `redesign.js` writes light and dark screenshots of every step at 390×844 and 1280×900 to an out dir; look at them against the preview.
- [ ] **Step 3:** `npm test` PASS; all e2e print no errors.
- [ ] **Step 4:** Commit `e2e: follow the redesign's selectors; screenshots in both themes`, push to `claude/project-thread-t3ejk9` (updates PR #1).
