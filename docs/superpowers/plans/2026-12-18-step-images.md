# Step Reference Images Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Put Joel's redrawn screen pictures on their steps, draw the treatment settings screen from step numbers, and move the GUI 1.13 confirmation to the first service-mode visit after the password setup.

**Architecture:** Static SVGs in `src/img/steps/` referenced by `img` in `data.js`; a pure `settingsSvg()` in `logic.js` returns the treatment screen as SVG markup, used inline (new `settings` item) and via the existing viewer (data URL) for verification rows; a pure `guiConfirmStepId()` in `logic.js` decides where the GUI confirmation card renders.

**Tech Stack:** Vanilla JS PWA (no build), `node --test` unit tests, Playwright e2e scripts in `tests/e2e/`.

**Spec:** `docs/superpowers/specs/2026-12-18-step-images-design.md`

## Global Constraints

- Highlight colour on pictures: #F56745 (already baked into the SVGs).
- Pictures must not contain device name/ID or real lamp counts.
- Settings values (verbatim): ICD check 1064 nm, 0.50 ms, 90 J/cm², Single, 3 mm, ICD 5/5/5. Fluence 1064 nm 40 ms, 50 J/cm², 0.5 Hz, 15 mm. Fluence 755 nm 40 ms, 34 J/cm², 0.5 Hz, 15 mm. Verification tables: 18 mm spot.
- 755 drawn light, 1064 dark, whatever the app theme.
- All step pictures work offline: listed in `src/sw.js` SHELL, cache VERSION bumped to `clarity2-v6`.
- Source SVGs: `/mnt/project-files/clarity-ii/step-images/*.svg` (Joel-reviewed). Drop `system-menu.svg` (no highlight) and the old `settings-*.svg` (replaced by drawn screens).

## Review Focus

- A value containing `<` or `&` in a `settings` item must be escaped in the SVG (no broken markup).
- `uses134A` unanswered (null) when reaching the fluence step: the GUI card shows on fluence, never on neither.
- GUI not low: no GUI confirmation card anywhere.
- A saved in-progress job sitting on the GUI step still opens (the step id `gui` is unchanged).
- Tapping a verification row opens the viewer showing that row's numbers, and Escape/close returns to the step.

---

### Task 1: Pictures and step wording

**Files:**
- Create: `src/img/steps/*.svg` (copy of the 21 highlighted SVGs listed below)
- Modify: `src/data.js` (gui, security, password, fluence, pulsewidth items), `src/sw.js`
- Test: `tests/steps.test.js`

**Interfaces:**
- Produces: picture paths `img/steps/<name>.svg` used by `data.js`.

Picture names: system-menu-gui-upgrade, gui-folder-1-package, gui-folder-2-gui, gui-copy-confirm-yes, gui-copy-success, system-menu-quit, explorer-package-gui, explorer-gui-sig, explorer-edit-copy, explorer-nand-run, explorer-run-paste, password-1-enter, password-2-six-digits, password-3-new, password-4-success, deviceset-fluence, explorer-package-pulse, explorer-pulse-selectall, explorer-pulse-copy, run-confirm-replace.

Step text (exact copy; `→ name` = img):
- gui: "Insert the USB stick. In service mode, press \"GUI Upgrade\"." → system-menu-gui-upgrade; "Open the TA260308W-01 Software Package folder." → gui-folder-1-package; "Open GUI v1.13 Folder." → gui-folder-2-gui; "Pick ML16-GUI_VER1.13.exe, then press OK (top right)."; "Press \"Yes\" to copy it. The screen looks idle; keep waiting." → gui-copy-confirm-yes; "When \"Copy GUI Successfully !\" appears, press OK. The new version shows after the restart." → gui-copy-success. Remove `capture: 'after:gui'` from this step (Task 4 re-homes it).
- security: "In service mode, press \"Quit\"." → system-menu-quit; "In the folder screen, open Hard Disk, then TA260308W-01 Software Package, then GUI v1.13 Folder." → explorer-package-gui; "Select ML16-GUI (the SIG file)." → explorer-gui-sig; "Press Edit, then Copy." → explorer-edit-copy; "Press the blue arrows back to the root folder. Open NAND, then the RUN folder." → explorer-nand-run; "In the RUN folder, press Edit, then Paste." → explorer-run-paste; "Reboot the system."
- password: "At the password prompt after reboot, enter the current service password." → password-1-enter; "The prompt says passwords are now 6 digits. Press OK." → password-2-six-digits; "Enter the new default 6-digit password and press Accept (identical or consecutive 3 digits are not allowed). Confirm it if asked." → password-3-new; "When \"Successfully changed\" appears, press OK and log in with the new password." → password-4-success; "Tell the customer their new password."
- fluence: add `img: 'img/steps/deviceset-fluence.svg'` to the "Go to service mode, then the \"device set\" tab…" line and the "Press the red Save button…" line; text unchanged.
- pulsewidth: "In service mode, press \"Quit\" to reach the system folder menu." → system-menu-quit; "Open Hard Disk, then TA260308W-01 Software Package, then 755-1064 Pulse Width Folder." → explorer-package-pulse; "Press Edit, then Select All." → explorer-pulse-selectall; "Press Edit, then Copy to copy ML16_PulseWidthSetup755.csv and ML16_PulseWidthSetup1064.csv." → explorer-pulse-copy; "Press the blue back arrows to the root. Open NAND, then the RUN folder." → explorer-nand-run; "Press Edit, then Paste." → explorer-run-paste; "When asked to replace the files, press \"Yes to All\"." → run-confirm-replace.

- [ ] **Step 1: Write the failing tests** in `tests/steps.test.js`:
  - `every step picture exists and is cached for offline`: for every item with `img`, `fs.existsSync('src/' + img)` and `src/sw.js` text includes `'<img>'`; and no item still uses `img/placeholder.svg`.
  - `step pictures carry no device identity`: no file in `src/img/steps/` matches `/Device (Name|ID)\s*:\s*[A-Z0-9]/` or `/HB104/`.
  - `pulse width replace prompt says Yes to All`: pulsewidth items' text joined includes `Yes to All`.
  - `GUI step goes through the software package folder`: gui items text includes `TA260308W-01 Software Package` and `GUI v1.13 Folder`.
- [ ] **Step 2: Run `npm test`** — Expected: the four new tests FAIL.
- [ ] **Step 3: Copy the SVGs, edit `data.js` as above, add the 20 paths to `SHELL` in `src/sw.js` and set `VERSION = 'clarity2-v6'`.** Keep `img/placeholder.svg` in SHELL only if still referenced (it will not be: remove it and the file).
- [ ] **Step 4: Run `npm test`** — Expected: all PASS.
- [ ] **Step 5: Commit** `git add src tests && git commit -m "Step pictures for GUI, security, password, fluence and pulse width steps"`

### Task 2: Treatment screen drawing

**Files:**
- Modify: `src/logic.js`
- Test: `tests/settings.test.js` (new)

**Interfaces:**
- Produces: `settingsSvg(s: { wl: '755'|'1064', pw: string, fl: string, rate: string, spot: string, icd?: { pre: string, delay: string, post: string } }) -> string` (a complete `<svg …viewBox="0 0 1000 700">` string), exported from `logic.js`. Unit is `Hz` unless `rate === 'Single'` (no unit).

- [ ] **Step 1: Write the failing tests** in `tests/settings.test.js`:
  - `draws every value`: for `{ wl:'1064', pw:'0.50', fl:'90', rate:'Single', spot:'3', icd:{pre:'5',delay:'5',post:'5'} }` the string starts with `<svg`, contains `>0.50<`, `>90<`, `>Single<`, `>3<`, `J/cm²`, `Pulse Width`, `Fluence`, `Pulse Rate`, `Spot Size`, `Shot Count`, `STANDBY`, `Pre`, `Delay`, `Post`.
  - `marks the active wavelength`: 755 output contains `data-wl="755"` on the root and the light background `#e9f1f7`; 1064 contains `#23272d`.
  - `Hz only for a numeric rate`: `rate:'0.5'` contains `>Hz<`; `rate:'Single'` does not.
  - `no ICD numbers when the step gives none`: without `icd`, output contains no `>Pre<`.
  - `escapes values`: `pw:'<b>&'` yields `&lt;b&gt;&amp;` and no `<b>`.
- [ ] **Step 2: Run `node --test tests/settings.test.js`** — Expected: FAIL (`settingsSvg` is not a function).
- [ ] **Step 3: Implement `settingsSvg` in `logic.js`**, porting the layout of `/home/user/mock/treat.py` (the drawing Joel approved) to JS string building; escape every value; add to the exported api.
- [ ] **Step 4: Run `npm test`** — Expected: all PASS.
- [ ] **Step 5: Commit** `git commit -m "Draw the treatment settings screen from step numbers"`

### Task 3: Show the treatment screen in the app

**Files:**
- Modify: `src/app.js` (`itemsBody`, `tableHtml`, new `settingsHtml`, click handler for rows), `src/data.js` (settings items, table `wl`/`spot`), `src/styles.css` (`.settings-card svg`, `.ref-table tr[data-row]`)
- Test: `tests/steps.test.js`, `tests/e2e/images.js` (new)

**Interfaces:**
- Consumes: `ClarityLogic.settingsSvg(s)` (Task 2).
- Produces: data items `{ type: 'settings', wl, pw, fl, rate, spot, icd? }`; table items gain `wl` and `spot`.

- [ ] **Step 1: Write the failing tests.**
  - Unit (`steps.test.js`) `settings items use the spec values`: ICD step has a settings item equal to `{type:'settings', wl:'1064', pw:'0.50', fl:'90', rate:'Single', spot:'3', icd:{pre:'5',delay:'5',post:'5'}}` placed right after the "Set wavelength 1064nm…" line; fluence step has `{wl:'1064', pw:'40', fl:'50', rate:'0.5', spot:'15'}` after the 1064 setup line and `{wl:'755', pw:'40', fl:'34', rate:'0.5', spot:'15'}` after the 755 setup line; both verify tables have `spot:'18'` and `wl` `'1064'` / `'755'`.
  - E2E (`tests/e2e/images.js`, same harness style as `redesign.js`): on the ICD step a `.settings-card svg` is visible and contains `90`; on the GUI step, clicking the first "View image" opens the viewer with `img/steps/system-menu-gui-upgrade.svg`; on verify, clicking 1064 row 2 opens the viewer whose image src starts `data:image/svg+xml` and whose title reads `1064nm row 2`, and Escape closes it.
- [ ] **Step 2: Run** `npm test` and `npx http-server src -p 8080 -s & node tests/e2e/images.js http://localhost:8080` — Expected: FAIL.
- [ ] **Step 3: Implement.** `settingsHtml(item)` renders `<section class="card settings-card">` + `settingsSvg(item)` with `role="img"` and an `aria-label` reading the values. Table rows get `data-row="k"` + `tabindex="0"` + `role="button"`; click/Enter opens the existing viewer (`openViewer`-style function at the image viewer section) with `'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(settingsSvg({wl, spot, pw, fl, rate}))` and caption `<title> row <n>`.
- [ ] **Step 4: Run** both commands again — Expected: PASS. Also run `tests/e2e/redesign.js` and `walk.js` (unchanged screens).
- [ ] **Step 5: Commit** `git commit -m "Treatment screen on ICD and fluence steps and on verification rows"`

### Task 4: Move the GUI 1.13 confirmation

**Files:**
- Modify: `src/logic.js`, `src/app.js` (render branch near `afterBody('gui')`)
- Test: `tests/steps.test.js`, `tests/e2e/images.js`

**Interfaces:**
- Produces: `guiConfirmStepId(config, state) -> 'icd' | 'fluence' | null` exported from `logic.js`: `null` unless `conditions(config, state).guiLow`; `'icd'` when `state.uses134A === true`; otherwise `'fluence'`.

- [ ] **Step 1: Write the failing tests** (`steps.test.js`): GUI current → `null`; GUI low + uses134A true → `'icd'`; false → `'fluence'`; null → `'fluence'`; and the gui step no longer has `capture: 'after:gui'`. E2E: GUI 1.11 job, uses134A No → the "Confirm new versions" card is absent on gui and icd, present on fluence; ticking it records `after.gui = '1.13'` (summary Asset Revision shows GUI 1.13).
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** `guiConfirmStepId`; in `render()` append `afterBody('gui')` when `step.id === L.guiConfirmStepId(CONFIG, state)` (for any step type). Make sure answering the 134A question re-renders so the card appears/disappears on the ICD step.
- [ ] **Step 4: Run** `npm test` + all e2e scripts — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "Confirm GUI 1.13 at the first service-mode visit after the restart"`
