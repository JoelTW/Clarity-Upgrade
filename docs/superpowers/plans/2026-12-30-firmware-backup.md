# Firmware Backup Steps Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show a 12-line setup file backup at the top of the Firmware upgrade step when System or Handpiece firmware is low.

**Architecture:** Content in `src/data.js` behind a new `fwBackup` condition from `logic.js`; `app.js` learns one item type, `heading`. Pictures are static SVGs.

**Tech Stack:** Vanilla JS PWA (no build), `node --test`, Playwright scripts in `tests/e2e/`.

**Spec:** `docs/superpowers/specs/2026-12-30-firmware-backup-design.md`

## Global Constraints

- File names: `755_csetup_20261230`, `1064_csetup_20261230`, `hsetup_20261230`; never hyphens.
- Highlight #F56745; no device identity; calibration values drawn as "…".
- Pictures listed in `src/sw.js` SHELL; cache VERSION `clarity2-v9` (open PR 6 uses v8).
- No restore or flasher steps.

## Review Focus

- Only MFC low: no backup, but the upgrade instruction and confirm list still show.
- Handpiece low with System current: backup shows.
- Numbers run 1 to 12 across the three cards.
- A saved draft on the firmware step still opens.
- Pictures and text name the same file.

### Task 1: Backup content and rendering

**Files:** Modify `src/logic.js`, `src/data.js`, `src/app.js`, `src/styles.css`; Test `tests/steps.test.js`, `tests/e2e/firmware.js`

**Interfaces:** Produces `conditions().fwBackup: boolean`; item `{ type: 'heading', text, note?, sub?, showIf? }`.

- [ ] Write failing tests: `fwBackup` for sys low, hp low, mfc only, none low; the 12 lines verbatim; no hyphenated names; no "Write" press.
- [ ] Run `npm test`; expect those to fail.
- [ ] Implement the condition, content and `heading` rendering.
- [ ] Run `npm test`; expect pass. Commit.

Exact lines:

1. Go to service mode, then the "C.Setup" tab.
2. Make sure the wavelength at the top shows w755. It starts there automatically.
3. In the "Cal B/D" row (bottom right), press "Read". Wait for the table to fill with numbers.
4. Press "To File" (top right).
5. In File Name, type 755_csetup_ and today's date, such as 755_csetup_20261230. Then press "OK" (top right).
6. Change the wavelength at the top to w1064.
7. Press "Read" and wait for the numbers, then press "To File".
8. Name it 1064_csetup_ and today's date, such as 1064_csetup_20261230. Then press "OK".
9. Go to the "H.Setup" tab.
10. Next to "System" (right side), press "Read". Wait for the numbers to fill in.
11. Next to "GUI" (left side), press "To File".
12. Name it hsetup_ and today's date, such as hsetup_20261230. Then press "OK".

### Task 2: Pictures

**Files:** Create `src/img/steps/{csetup-755-read,csetup-755-tofile,csetup-755-save,csetup-1064-select,csetup-1064-read-tofile,csetup-1064-save,hsetup-read,hsetup-tofile,hsetup-save}.svg`; Modify `src/data.js`, `src/sw.js`; Test `tests/steps.test.js`

- [ ] Write a failing test: each save line's picture contains the exact file name its text gives.
- [ ] Draw from Joel's photos; view each one; add `img` and the SHELL entries.
- [ ] Run `npm test` and `tests/e2e/firmware.js`; expect pass. Commit.
