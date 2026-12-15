# Clarity II Upgrade Assistant POC Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A web page that walks a service tech through a Clarity II upgrade, reads firmware versions from one photo, and produces filled Salesforce notes with Copy buttons.

**Architecture:** Plain HTML/CSS/JS, no build step, published as a multi-file private Claude artifact. Pure logic (versions, OCR text parsing, step visibility, templates) lives in `src/logic.js`, tested with `node --test`. All workflow content (steps, minimums, thresholds, template text) lives in `src/data.js`, so Joel's edits touch one file and the logic ports to a Lightning Web Component later. `src/app.js` renders the wizard from data + logic.

**Tech Stack:** Vanilla JS (ES2020, browser + CommonJS-compatible modules), Node 22 `node:test`, Tesseract.js 7.0.0 with `@tesseract.js-data/eng` 1.0.0 vendored as the artifact's own files, Inter from Google Fonts.

**Spec:** Design doc https://claude.ai/artifact/ABxtc5WBUZypouUpPpAKDc and UI mockups https://claude.ai/artifact/4CYdgPuK5jcRRsvCW14avW

## Global Constraints

- Version minimums: ML System FW 1.08, ML16 MFC FW 1.04, ML16 Handpiece FW 1.05, ML GUI 1.13. "At minimum or greater" passes.
- Versions compare part by part as integers: 1.10 > 1.08.
- Logged values: versions before and after, 1064nm and 755nm lamp counts, "no errors shown", 134A canister migration (yes/no), Pass/Fail for ICD auto-on (10/10/10), fluence pop-up 1064nm, fluence pop-up 755nm. Every other step is guidance only and never logged.
- A template with a missing required value shows what is missing instead of a Copy button. A Fail blocks its note until the tech types a comment.
- Lamp thresholds and final template wording come from Joel: `data.js` ships `null` thresholds (no bulb flag fires) and a draft template marked "Draft wording".
- Must run in current Chrome on Android (Pixel 10a) and desktop browsers, inside the artifact sandbox: no camera API (use `<input type="file" accept="image/*" capture="environment">`), no fetch to other hosts, clipboard only from a click with a caught refusal.
- Look matches the approved mockups: Inter, ground #F4F6F8, ink #18212B, accent #0B5CAD, OK #17663F on #E3F3EA, Upgrade #8A3A05 on #FDEBD8, 44px touch targets.
- Phone shows step images behind a "View image" button (full-screen viewer); at 900px and wider they show inline.
- No data leaves the device. localStorage only for resuming a job in progress.

## Review Focus

1. OCR misses or misreads some versions: only fields it found are filled, each is marked "From photo, check", and a value the tech already typed is never overwritten. (Task 2, Task 7)
2. Tech types "v1.08", "1,08" or "1.8 " with stray space: normalised to a version; anything unparseable shows "Check value", never OK. (Task 1)
3. Tech goes Back and changes a version so a step disappears: values and ticks from hidden steps are left out of the summary. (Task 4)
4. Phone kills the tab mid-job: state restores on reload; "Start a new upgrade" clears it after a confirm built into the page. (Task 5)
5. Clipboard refused by the frame: the note text is selected and "Press and hold to copy" is shown. (Task 5)

---

## File Structure

- `src/data.js`: workflow config: `CONFIG = { components, steps, lampThresholds, templates }`.
- `src/logic.js`: pure functions, no DOM. Exports via `module.exports` when present, else `globalThis.ClarityLogic`.
- `src/app.js`: wizard rendering, state, localStorage, clipboard, image viewer.
- `src/ocr.js`: wraps vendored Tesseract: `readImageText(file) -> Promise<string>`.
- `src/index.html`, `src/styles.css`.
- `src/vendor/tesseract/`: `tesseract.min.js`, `worker.min.js`, core wasm files, `eng.traineddata.gz`.
- `src/img/`: step photos (placeholders until Joel sends his).
- `tests/*.test.js`: node tests for logic.

### Task 1: Version parsing and checks

**Files:** Create `package.json` (`"test": "node --test tests/"`), `src/logic.js`, `tests/versions.test.js`

**Interfaces:**
- Produces: `parseVersion(s: string) -> number[] | null`, `compareVersions(a: number[], b: number[]) -> -1|0|1`, `checkVersions(values: {[id]: string}, components: [{id, min}]) -> {[id]: 'ok'|'low'|'invalid'|'empty'}`

- [ ] Write failing tests: `parseVersion('1.08')` → `[1,8]`; `'v1.08'`, `' 1,08 '`, `'V 1.08'` → `[1,8]`; `'1.13.2'` → `[1,13,2]`; `''` → `null`; `'abc'` → `null`. `compareVersions([1,10],[1,8])` → 1; `([1,8],[1,8])` → 0; `([1,8],[1,8,0])` → 0. `checkVersions({sys:'1.06', mfc:'1.04', hp:'', gui:'x'}, comps)` → `{sys:'low', mfc:'ok', hp:'empty', gui:'invalid'}`.
- [ ] Run `npm test`, expect FAIL (module missing).
- [ ] Implement the three functions; missing trailing parts compare as 0.
- [ ] Run `npm test`, expect PASS. Commit "Add version parsing and checks".

### Task 2: Extract versions from OCR text

**Files:** Modify `src/logic.js`; create `tests/extract.test.js`, `tests/fixtures/version-screen.txt` (guessed layout, replace once Joel's photo arrives)

**Interfaces:**
- Consumes: `parseVersion`
- Produces: `extractVersions(text: string, components: [{id, match: string[]}]) -> {[id]: string}` (only ids found), `mergeOcr(current: {[id]: string}, found: {[id]: string}) -> {values, filledIds: string[]}`

- [ ] Write failing tests. Fixture lines `ML System FW Version : 1.06`, `ML16 MFC FW Version 1.04`, `ML16 Handpiece FW Version: V1.05`, `GUI Version 1.11` → `{sys:'1.06', mfc:'1.04', hp:'1.05', gui:'1.11'}`. OCR noise: `ML16 MFC FW Version l.04` (lowercase L) → `'1.04'`; `O` for 0 likewise. Line with no version → id absent. "System" must not match the MFC line. `mergeOcr({sys:'1.07'}, {sys:'1.06', mfc:'1.04'})` → values `{sys:'1.07', mfc:'1.04'}`, `filledIds: ['mfc']`.
- [ ] Run, expect FAIL.
- [ ] Implement: per line, pick the component whose `match` keywords all appear (case-insensitive), most keywords wins; fix `l/I→1`, `O→0` only inside the version token; version token regex `/[vV]?\s*[0-9lIO]+[.,][0-9lIO]+(?:\.[0-9]+)?/`.
- [ ] Run, expect PASS. Commit "Extract versions from OCR text".

### Task 3: Workflow data and step visibility

**Files:** Create `src/data.js`, `tests/steps.test.js`; modify `src/logic.js`

**Interfaces:**
- Produces: `CONFIG` with `components: [{id:'sys',label:'ML System FW',min:'1.08',match:['system']}, {id:'mfc',label:'ML16 MFC FW',min:'1.04',match:['mfc']}, {id:'hp',label:'ML16 Handpiece FW',min:'1.05',match:['handpiece']}, {id:'gui',label:'ML GUI',min:'1.13',match:['gui']}]`; `steps: [{id, title, kind, showIf?, items:[{text, img?, showIf?}], captures?}]` for: `versions`, `firmware` (showIf `fwLow`), `gui` (showIf `guiLow`), `security`, `password`, `icd`, `pulsewidth`, `fluence`, `verify` (placeholder "User verification steps coming from Joel"), `summary`. Item text copied from Joel's steps in the design doc. ICD 134A sub-steps carry `showIf: 'uses134A'`.
- Produces: `visibleSteps(config, state) -> step[]`, `lampFlags(lamps: {l1064, l755}, thresholds: {l1064: number|null, l755: number|null}) -> string[]` (ids at or over threshold; null threshold never flags).

- [ ] Failing tests: all versions OK → steps without `firmware` and `gui`; `sys` low → includes `firmware`; `gui` low only → includes `gui`, not `firmware`; `uses134A: false` → ICD migration items hidden; `lampFlags({l1064:'18420'}, {l1064:null})` → `[]`; with threshold 15000 → `['l1064']`.
- [ ] Run, FAIL. Implement. Run, PASS. Commit "Add workflow data and step visibility".

### Task 4: Templates and summary cards

**Files:** Modify `src/data.js`, `src/logic.js`; create `tests/templates.test.js`

**Interfaces:**
- Consumes: `checkVersions`, `visibleSteps`, `lampFlags`
- Produces: `buildValues(state, config) -> {[key]: string}` with keys `sys_line`, `mfc_line`, `hp_line`, `gui_line` (`"1.06 → 1.08"` when upgraded, `"1.04 (no change)"` otherwise), `l1064`, `l755`, `no_errors`, `migrated_134a` (`Yes`/`No`), `icd_check`, `fluence_1064`, `fluence_755` (`Pass`, or `Fail: <comment>`); `renderTemplate(tpl: string, values) -> {text, missing: string[]}` using `{{key}}`; `summaryCards(state, config) -> [{id, title, where, text, missing, blocked}]`.
- Templates in `data.js`: `workOrder` (always) and `bulbFollowUp` (only when `lampFlags` non-empty), both titled with "Draft wording" until Joel's text arrives.

- [ ] Failing tests: upgraded sys gives `ML System FW: 1.06 → 1.08`; a value from a hidden step (after-version entered then step hidden) is not used; missing `l755` → `missing: ['l755']`, card `blocked: true`; `icd: 'fail'` with no comment → blocked with missing `icd_comment`; with comment → `Fail: <comment>`.
- [ ] Run, FAIL. Implement. Run, PASS. Commit "Add templates and summary cards".

### Task 5: Wizard UI

**Files:** Create `src/index.html`, `src/styles.css`, `src/app.js`

**Interfaces:**
- Consumes: everything in `ClarityLogic`, `CONFIG`
- Produces: `state` object persisted at localStorage key `clarity2.job.v1`.

- [ ] Build header (step N of M, progress bar), per-step body, footer Back/Next as in the mockups. Version step: four version rows with live badges (OK / Upgrade / Check value), lamp counts, callout listing added steps. Guidance steps: tick list. Question and Pass/Fail controls are radio-style buttons; Fail reveals a required comment box. Summary: cards with Copy; on clipboard refusal select the text and show "Press and hold to copy". "Start a new upgrade" asks in an in-page dialog.
- [ ] Laptop (≥900px): left step list as in the mockup.
- [ ] Verify: serve `src/` with `python3 -m http.server`, drive with Playwright (install `playwright` via pip) at 390×844 and 1280×900: walk a job with sys 1.06 → summary shows `1.06 → 1.08`; reload mid-job keeps the step; no console errors. Commit "Add wizard UI".

### Task 6: Step images

**Files:** Modify `src/app.js`, `src/styles.css`, `src/data.js`; create `src/img/placeholder.svg`

- [ ] Items with `img` show a "View image" button under 900px that opens a full-screen viewer (close button, Escape, back gesture via `history.pushState` not used: close on tap). At ≥900px the image shows inline at 200px wide beside the item.
- [ ] Verify with Playwright at both widths. Commit "Add step images".

### Task 7: Read versions from a photo

**Files:** Create `src/ocr.js`, `src/vendor/tesseract/*` (from npm `tesseract.js@7.0.0`, `tesseract.js-core` matching version, `@tesseract.js-data/eng@1.0.0`); modify `src/app.js`

**Interfaces:**
- Produces: `readImageText(file: File) -> Promise<string>` using `Tesseract.createWorker('eng', 1, {workerPath, corePath, langPath})` pointed at relative vendor paths, `workerBlobURL: false`.

- [ ] Spike first: publish a page with only the OCR button to a throwaway artifact and confirm it reads a test image in the sandbox. If the CSP blocks the worker or wasm, stop, keep the paste box (paste text → `extractVersions`), and report.
- [ ] Wire "Scan the version screen": file input → progress text → `readImageText` → `extractVersions` → `mergeOcr`; filled fields get a "From photo, check" tag until edited.
- [ ] Add "Paste text instead" link: textarea → same pipeline (Google Lens path).
- [ ] Verify with Playwright using a rendered PNG of the fixture text. Commit "Read versions from a photo".

### Task 8: Publish and hand over

- [ ] Publish `src/` as a private artifact (publish_files, title "Clarity II upgrade assistant").
- [ ] Look at it at phone and laptop sizes; fix anything broken.
- [ ] Copy the repo to `/mnt/project-files/clarity-ii/` so it outlives the session.
