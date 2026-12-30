# Setup file backup before a firmware upgrade

Steps from Joel, 2026-12-30 (thread "Add system firmware upgrade steps"). He
answered "good to build?" with the changes below (underscores, numbers fill in
after Read, no flasher detail).

## Why

The Firmware upgrade step only says "Upgrade each component below". Before a
System or Handpiece firmware upgrade, techs must save three setup files from
the machine first, and the app does not mention it.

## Goals

- When System or Handpiece firmware is below minimum, the Firmware upgrade step
  opens with "Back up the setup files before upgrading": C.Setup 755, C.Setup
  1064, H.Setup, with one run of numbers (1 to 12).
- When only MFC is low, no backup shows and the step reads as it does today.
- File names use underscores and the date: 755_csetup_20261230,
  1064_csetup_20261230, hsetup_20261230. The text and the pictures agree.
- Redrawn pictures in the existing style (#F56745 outline and arrow), offline.

## Non-goals

- No flasher/install steps (Joel: "don't need to detail that").
- No step about loading the files back in: Joel says they are "only there in case
  something goes wrong". One line under the backup heading says so.
- No new captured data and no change to the Salesforce notes.

## Anti-goals

- Never invent machine steps or calibration values. Value cells in the pictures
  are drawn as "…"; pulse widths come from the photos.
- "Read" sits next to "Write" on both tabs: the text and picture must make
  "Read" unmistakable.

## Approaches considered

- **A. Items inside the Firmware upgrade step, shown by a condition (chosen).**
  Uses the existing `showIf`; the backup is read right before the upgrade.
- **B. A separate "Back up" step before Firmware upgrade.** Changes the step
  count and puts the backup a screen away from the reason for it. Joel was shown
  the draft as A.

## Design

- `components` sys and hp get `backup: true`; condition `fwBackup` is true when
  any such component is low.
- New item type `heading`: `text`, optional `note`, optional `sub`. A plain
  heading is a title between cards; a `sub` heading titles the next card.
- The step's intro moves, word for word, below the backup as the note of a
  heading "Upgrade the firmware", so "Upgrade each component below" is not read
  as pointing at the backup.
- Step text (exact) is in the plan.
