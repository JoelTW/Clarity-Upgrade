# Work Order Link Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (inline), then one independent review of the branch.

**Goal:** Open the app from a Salesforce work order link with the job details filled in.

**Architecture:** `src/workorder.js` holds pure functions (parse, match, fill, check). `app.js` reads the link at start and on `hashchange`, and renders the Job details screen. Details live in `state.wo`.

**Tech Stack:** Plain JS, node:test, Playwright walk-throughs.

**Spec:** docs/superpowers/specs/2026-12-30-work-order-link-design.md

## Global Constraints

- Link names: `wo`, `id`, `type`, `city`, `sn`, `product`, after `#`.
- The link never overwrites a value; nothing is sent anywhere.
- New files must be in `guard.js`'s list and the `sw.js` shell, with `VERSION` bumped.

## Review Focus

- Text from the link is untrusted: it must be escaped wherever it shows.
- App already open when the link is tapped: only `hashchange` fires.
- Old saved jobs have no `state.wo`.
- Unfilled Salesforce tokens and malformed `%` text must not break the app.
- Job deleted or changed in another tab before the link is opened.

### Task 1: `src/workorder.js`

**Files:** Create `src/workorder.js`, `tests/workorder.test.js`; modify `src/data.js`.

**Interfaces, produces (`ClarityWorkOrder`):**
- `parseLink(hash: string) -> null | { id, number, type, city, serial, product }` (strings)
- `findJob(jobs, link) -> job | null`
- `fillBlanks(state, link) -> state` (new object)
- `renameJob(state, was) -> void`, after `state.wo.number` changed
- `warnings(state, config) -> string[]`
- `CONFIG.workOrder = { products: ['clarity'], types: [] }`

- [ ] Write `tests/workorder.test.js`; run `node --test tests/workorder.test.js`; it fails (module missing)
- [ ] Implement; run again; passes
- [ ] Commit

### Task 2: App wiring and Job details screen

**Files:** Modify `src/app.js`, `src/jobs.js` (`jobMeta` gains `serial`), `src/styles.css`, `src/guard.js`, `src/sw.js`, `README.md`; create `tests/e2e/workorder.js`.

**Interfaces, consumes:** everything Task 1 produces.

- [ ] Write `tests/e2e/workorder.js`: new job, return to it, blanks only, warning, details edit, link while open, hostile text, no link, offline; at 390, 320 and 1280 px. Run it; it fails
- [ ] Add the `jobMeta` serial test; it fails
- [ ] Implement; both pass, and `npm test`, `walk.js`, `digits.js`, `redesign.js`, `offline.js`, `bot.js` still pass
- [ ] Commit
