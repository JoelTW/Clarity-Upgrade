# Clarity II UI redesign — design

Date: 2026-12-17. Status: awaiting Joel's approval.
Sources: designer handoff `clarity-ii-ui-redesign-handoff (2).md` and prototype `clarity-ii-design-prototype (3).html` (Joel, 2026-12-17); review doc https://claude.ai/artifact/PqKd4rCrRfPaSzPJFd3fph; light/dark preview https://claude.ai/artifact/4zg5v2HpSMDjvWe567BK4Z.

## Intent

Make the live upgrade assistant look like the designer's prototype (warm charcoal, red-orange actions) and take less tapping in the field. The users are experienced techs; training lives in the binder, so guidance stays short. This is UI grooming: the steps, checks, conditions and Salesforce text stay exactly as they are today.

## Goals

- The prototype's look and shared parts on every screen, including the screens it did not draw.
- Light and dark themes that follow the phone's setting. The designer's palette is the dark half.
- Plain numbered instructions; checkboxes only where the app records a confirmation.
- Optional Job name and City on Step 1, shown on the job card in My upgrades.

## Non-goals

- No change to step order, conditions, minimum versions, lamp threshold, templates or note wording (`data.js` templates, `logic.js`).
- No IP lookup and no Salesforce integration. The only new outside call is the tap-to-fill city lookup (Location). Name and City never appear in the notes.
- New app icons (they stay blue for now; the browser bar colour changes).

## Anti-goals (failure even if it looks right)

- Any Salesforce card that was copyable before becomes blocked, or prints different text.
- A confirmation the notes depend on disappears (GUI/firmware "now shows", lamp "I checked this").
- Saved jobs stop opening, or lose data.

## Approaches

1. **Restyle in place (chosen).** New tokens in `styles.css`; rebuild the markup in `app.js` from a few shared parts. Logic, data and storage untouched, so the unit tests keep guarding behaviour.
2. Port the prototype's code and wire the real logic into it. Faster visually, but it runs on sample state; that is how its dropped confirmations and missing rows would slip in.
3. A separate new UI layer. Cleaner on paper, but a rewrite beyond "grooming".

Joel left the how to me (2026-12-17); option 1.

## Decided with Joel

- Keep every step and instruction. No checkboxes for keeping place.
- Light + dark, following the phone; light palette derived from the designer's dark tokens.
- Remove the User verifications sentence "READY means it passed. If the system reports an error, contact Technical Support."
- Typed Job name and City, Step 1 only, per job, both optional, start blank, in a compact row.
- FE Resolution: fixed-height scroll box matching FE Update, not collapsed.
- Keep the prototype's red "Verification failed" banner on the Copy into Salesforce screen.
- Screens the prototype skipped use the same parts and keep their current content.

## Design

### Theme tokens

One set of CSS variables using `light-dark(light, dark)`, plus `:root[data-theme]` overrides (same pattern the app uses today). Dark values are the designer's; light values were checked for contrast (text ≥ 4.5:1, control borders ≥ 3:1).

| Token | Dark | Light |
| --- | --- | --- |
| Page / app background | #101112 / #151617 | #E9E6E3 / #F7F5F3 |
| Card / raised | #202224 / #282A2C | #FFFFFF / #F2EFEC |
| Border | #3B3E41 | #DDD8D3 |
| Control border | #56595C | #8C857E |
| Text / secondary | #F5F3F1 / #B7B8B8 | #1D1B19 / #5C5752 |
| Brand / button text | #F56745 / #1B120E | #F56745 / #1B120E |
| Link accent | #FFA084 | #B03C1F |
| Info (photo) text / bg | #9BC3EF / #233448 | #1E5C9E / #E4EEF9 |
| Pass / current | #8CE0B5 on #19362F | #17663F on #E0F2E8 |
| Warning / upgrade | #FFC481 on #332719 | #8A4B05 on #FDF1DF |
| Failure | #FFAAA8 on #3A252C | #A3262A on #FBE6E6 |

The full list (selected choice, neutral pill, number badge, etc.) is in the preview's `:root`. Font stays the bundled Inter (works offline). `theme-color` gets a light and a dark `<meta>` with `media`.

### Shared parts

- **Header**: app title, My jobs, "Step N of M" (live count, 8–10) with the step title, orange progress bar. Home shows the title only.
- **Footer**: sticky Back / "Next: <step>" with safe-area padding; content gets enough bottom padding that the last field is never under it. Laptop (≥ 900 px) keeps the step list on the left.
- **Instruction list**: numbered badge + text; "View image" opens the existing viewer. The inline thumbnail goes (images on demand, per handoff).
- **Two-option control**: Yes/No (blue selected) and Pass/Fail (green/red), nothing selected on a new job, tap again to clear (as today). A No/Fail reveals the required details box directly below; the boot "No" also shows its amber escalation note ("Inform the customer immediately, then call Jesse, Mark, or Bernie").
- **Confirmation row**: the only remaining checkbox style. Used for firmware/GUI "now shows X (was Y)" and the lamp "I checked this against the screen".
- **Notice**: amber (warning), red (failure), with an icon and a bold first line.
- **Pills**: Current (green), Upgrade (amber), Check value (neutral), photo provenance in blue ("From photo, check"), low confidence and experimental lamp in amber.

### Screens

- **My upgrades**: as the prototype, except the card title is always the date/time; when Job name or City is set, a muted line under the date shows "Name · (pin) City" with whichever is present (Joel, 2026-12-17); status pill (green Done, neutral "Draft · step N of M" or "Done · N notes incomplete"); four-column GUI/System/MFC/Handpiece grid with "—" for blank. Delete stays a separate icon button with the existing 8-second Undo (Joel to confirm vs the handoff's dialog). Storage warning and empty state kept.
- **Version check**: a slim Job details row at the top with no card: two 40 px fields side by side, placeholders "Job name (optional)" and "City (optional)" (visually hidden labels for screen readers), and a pin icon button (44 px target) inside the City field for "Use my location" (see Location), boot question, Versions card with the capture box (Take photo primary, Choose photo secondary; after a scan the box shows the photo thumbnail = View photo, and the scan status line), version rows, Lamp counts side by side (experimental tag + confirmation kept), upgrade summary notice. Badge for an empty value: none.
- **Firmware / GUI**: instruction list (GUI) then a "Confirm new versions" card with confirmation rows. The firmware "No errors on the system page" line becomes a plain instruction (it was never logged).
- **Security, Password, Pulse width**: instruction lists; Password keeps its "not stored in this app" intro.
- **ICD**: instruction lists around a prominent 134A / 1234EZ two-option card. The five 134A-only lines (Enable ICD Gas Type setting through confirming 134A) appear only for Yes, as today; a 1234EZ job skips them. Numbering runs on through what is shown. The ICD Pass/Fail sits in its own card.
- **High fluence**: instruction lists with the 1064 nm and 755 nm Pass/Fail cards in place.
- **User verifications**: two table cards (1064 nm, 755 nm), all 8 rows each, each with its Pass/Fail and details box. New intro: "For each row, set the pulse width, fluence and pulse rate. Press Standby and wait for internal calibration."
- **Copy into Salesforce**: customer contact name; amber lamp notice; red "Verification failed" notice when either verification is Fail (shows each failure's details); one card per field. FE Resolution shows in a scroll box the same height as the FE Update text (Joel, 2026-12-17), with no expand control; Copy always copies the full text and says "Copied" only on success; if the clipboard is blocked, the text is selected for a manual copy (existing fallback). Blocked cards keep the "Still needed" list and no Copy. Customer questions and the two Save buttons stay.

### Location (Joel chose this, 2026-12-17)

- Only on a tap of "Use my location" on Step 1; never on page load, on resume or on My upgrades.
- `navigator.geolocation.getCurrentPosition` with low accuracy, 10 s timeout, 10 min maximum age. Then `GET https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=…&longitude=…&localityLanguage=en` straight from the phone (the [fair-use policy](https://www.bigdatacloud.com/support/fair-use-policy-for-free-client-side-reverse-geocoding-api) requires client-side calls with the device's live location; no key).
- City text = `city` (else `locality`) + ", " + the part of `principalSubdivisionCode` after the dash (e.g. "Vista, CA"); outside the US, the subdivision name. Only that text is saved; coordinates are never stored.
- The tap fills City (the tech asked), and they can still edit it. While working: "Finding city…". Failures (permission refused, offline, timeout, no city) leave the field as it was and show one line: "Couldn't find the city. Type it instead."
- The service worker never caches the lookup. Geolocation needs HTTPS, which GitHub Pages provides.

### Data

- `fresh()` gains `jobName: ''` and `city: ''`; old jobs load with both blank. `jobs.js` gets `jobMeta` (trimmed name and city) for the card's subtext; the card title stays the date. Name and City count as "entered" for the blank-job cleanup.
- `state.ticks` is no longer written; old values are ignored.
- `data.js`: `tick` items render as numbered instructions (type name kept to avoid churn; header comment updated to say they are guidance lines); verification intro changed as above. Nothing else in `data.js` changes.
- `noErrors` is no longer set by new jobs; old jobs keep the stored value, which nothing reads for notes.
- Service worker cache version bumps so installed copies update.

## Testing

- Unit tests (`tests/*.test.js`) must pass unchanged, except new tests for the card title and blank-job rule.
- e2e: update `walk.js` (no `data-tick`), and cover: complete successful job; failed verification with details (banner + note text); below-minimum versions; lamp over 900K; photo failure then manual entry (`scan.js`, `real.js`); back and forth with resume; copying collapsed FE Resolution, including the blocked-clipboard fallback; name/city with name only, city only, both, neither; location lookup success, refused permission and offline (geolocation and fetch stubbed); light and dark at 390 px and 1280 px.
- Compare every Salesforce card's text before and after on the same saved job: must be identical.

## Left to the builder

Exact spacing and type sizes (follow the prototype), icon set (inline SVG as today), and how the CSS is organised.

## Open with Joel


- Delete: keep Undo (current behaviour) or switch to the handoff's confirmation dialog.
