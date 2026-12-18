# Step reference images and treatment settings screen

Approved by Joel, 2026-12-18 (thread "Add reference images to Clarity II steps").

## Why

Techs follow the walkthrough on a phone while looking at the machine. Text alone
("press Edit, then Copy") is easy to misread on an unfamiliar Windows-CE screen.
Joel photographed each screen; we redrew them as clean pictures with a brand
orange (#F56745) outline and arrow on the thing to press. Techs should be able
to match every step to what the machine shows, and check treatment settings
against a picture that looks like the real treatment screen.

## Goals

- Put the 23 redrawn pictures on the steps they belong to, behind the existing
  "View image" button, working offline.
- Update the GUI, Security, Password and Pulse width step text to the real
  folder path (Hard Disk > TA260308W-01 Software Package > ...) and the real
  prompts (Yes, OK, Yes to All, Accept).
- The app draws the treatment screen (wavelength tabs, shot count, spot size,
  Pulse Width / Fluence / Pulse Rate dials with MIN/MAX and arrows, C-Toning,
  Skin Temp, Switch, ICD bar, Aiming Beam, STANDBY) from a step's numbers.
  Shown inline on the ICD check and both fluence checks, and when a tech taps a
  row of either User verifications table.
- Move the "GUI now shows 1.13" confirmation off the GUI step (the new version
  only shows after a restart) to the first step where the tech re-enters service
  mode after the password setup.

## Non-goals

- No new captured data, no change to the Salesforce templates or note wording.
- No photos for screens Joel hasn't sent (NAND in the root list, the .exe pick
  screen, a confirm-password screen). Those lines stay without a picture.
- No change to how the image viewer works.

## Anti-goals

- Pictures must not show customer data: no device name/ID, no real lamp counts.
- A drawn settings screen must never disagree with the numbers in the step text
  or table: both come from the same data.

## Approaches considered

- **A. Settings screens as fixed pictures.** Quick, but every new setting needs a
  new drawing, and pictures can drift from the step's numbers.
- **B. App draws the settings screen from the step's numbers (chosen by Joel).**
  One drawing function; the same numbers feed the text, the table and the
  picture; verification rows get a picture for free.
- Showing pictures inline instead of behind "View image" was not offered: the
  current button + full-screen viewer already exists and keeps steps short.

## Design

### Pictures
- The redrawn SVGs live in `src/img/steps/`, referenced from `data.js` by each
  instruction's existing `img` field. They are added to the service worker's
  app-file list (bump its cache version) so they work offline from first load.
- Placement (step: line -> picture):
  - GUI software upgrade: GUI Upgrade button; Software Package folder; GUI v1.13
    Folder; (.exe + OK: none); copy prompt Yes; "Copy GUI Successfully !" OK.
  - Security upgrade: Quit; GUI v1.13 Folder in the package; select ML16-GUI
    (SIG file); Edit > Copy; NAND > RUN; Edit > Paste; reboot (none).
  - Password setup: current password; "now 6 digits" OK; Enter NEW password +
    Accept (note: identical or consecutive 3 digits not allowed); "Successfully
    changed" OK, then log in with the new password; tell customer (none).
  - High fluence pop-up check: DeviceSet options picture on the check/uncheck
    line and on the Save line.
  - Pulse width file setup: Quit; 755-1064 Pulse Width Folder; Edit > Select All;
    Edit > Copy (both CSVs selected); NAND > RUN; Edit > Paste; Yes to All.

### Treatment settings screen
- New item type `settings` in `data.js`: `{ type: 'settings', wl: '755'|'1064',
  pw, fl, rate, spot, icd? }`, where `icd` is `{ pre, delay, post }` (ms).
- A pure function in `logic.js` turns those numbers into the SVG markup, so it
  can be unit-tested. The app shows it inline in a card, and also opens it in the
  viewer (as an SVG data URL) when a verification table row is tapped.
- Verification tables gain `wl` and `spot` (18 mm, from their setup line); rows
  become buttons with an accessible label ("Show row 3 on the treatment screen").
- Values used: ICD check 1064 nm, 0.50 ms, 90 J/cm², Single, 3 mm, ICD 5/5/5.
  Fluence 1064 nm 40 ms, 50 J/cm², 0.5 Hz, 15 mm. Fluence 755 nm 40 ms,
  34 J/cm², 0.5 Hz, 15 mm.

### GUI 1.13 confirmation
- Only when the GUI upgrade ran (guiLow). Shown on the ICD step when the tech
  answered "still using 134A" (that step sends them into service mode),
  otherwise on the High fluence pop-up check (first service-mode visit). The
  card and the recorded after-version work as today; only where it appears moves.

## Builder's calls (Claude, not Joel)

- 755 drawn light and 1064 dark, as the machine does, whatever the app theme.
- Where a step gives no ICD values, the ICD bar is drawn without numbers.
- Shot count shows 0; the dials' arc position is decorative, not to scale.
- Step wording above is a proposal; Joel reviews it on the pull request.
