const test = require('node:test');
const assert = require('node:assert/strict');
const CONFIG = require('../src/data.js');
const { buildValues, renderLines, summaryCards, missingLabel } = require('../src/logic.js');

function job(over = {}) {
  return {
    versions: { sys: '1.06', mfc: '1.04', hp: '1.05', gui: '1.11' },
    after: { sys: '1.08', gui: '1.13' },
    lamps: { l1064: '923872', l755: '412000' },
    bootOk: true, noErrors: true, uses134A: true, customer: 'Dana Smith',
    checks: { icd: 'pass', fluence1064: 'pass', fluence755: 'pass', verify1064: 'pass', verify755: 'pass' },
    comments: {},
    ...over,
  };
}
const card = (state, id) => summaryCards(state, CONFIG).find((c) => c.id === id);

test('three cards in Salesforce field order', () => {
  assert.deepEqual(summaryCards(job({ lamps: { l1064: '1000', l755: '2000' } }), CONFIG).map((c) => c.id), ['feUpdate', 'feResolution', 'assetRevision']);
});

test('software asset revision uses the final versions', () => {
  assert.equal(card(job(), 'assetRevision').text, 'GUI 1.13\nSYS 1.08\nMFC 1.04\nHP 1.05');
});

const asFound = (versions, over = {}) => card(job({ versions, ...over }), 'feUpdate').text;

test('FE update names upgrades needed, the exceptions, and as-found versions', () => {
  assert.equal(asFound({ gui: '1.05', sys: '1.06', mfc: '1.01', hp: '1.05' }),
    'GUI and Firmware upgrades needed except Handpiece. System is operational. Current versions:\n\nGUI 1.05\nSystem 1.06\nMFC 1.01\nHandpiece 1.05');
});

test('FE update lists several exceptions', () => {
  assert.match(asFound({ gui: '1.05', sys: '1.06', mfc: '1.04', hp: '1.05' }),
    /^GUI and Firmware upgrades needed except MFC and Handpiece\./);
});

test('FE update with every firmware component low has no exception', () => {
  assert.match(asFound({ gui: '1.05', sys: '1.06', mfc: '1.01', hp: '1.02' }), /^GUI and Firmware upgrades needed\. System/);
});

test('FE update with only GUI low', () => {
  assert.match(asFound({ gui: '1.05', sys: '1.08', mfc: '1.04', hp: '1.05' }), /^GUI upgrade needed\. System/);
});

test('FE update with only firmware low', () => {
  assert.match(asFound({ gui: '1.13', sys: '1.06', mfc: '1.04', hp: '1.05' }), /^Firmware upgrades needed except MFC and Handpiece\./);
});

test('FE update with nothing low', () => {
  assert.match(asFound({ gui: '1.13', sys: '1.08', mfc: '1.04', hp: '1.05' }), /^No GUI or firmware upgrades needed\./);
});

test('FE update reports a boot error with the comment', () => {
  const t = asFound({ gui: '1.05', sys: '1.06', mfc: '1.01', hp: '1.05' }, { bootOk: false, comments: { boot: 'E12 on startup' } });
  assert.match(t, /needed except Handpiece\. System shows an error at boot: E12 on startup\. Current versions:/);
});

test('FE update waits for the boot answer', () => {
  assert.deepEqual(card(job({ bootOk: null }), 'feUpdate').missing, ['as_found']);
});

// Joel's sectioned FE Resolution format (2026-12-16).
test('resolution: full sectioned note for a 134A customer with GUI and firmware upgraded', () => {
  assert.equal(card(job({ lamps: { l1064: '304028', l755: '474362' } }), 'feResolution').text, [
    'Initial System Verification',
    '',
    '• Verified customer ICD canisters. Customer is currently using red-cap 134A canisters.',
    '• Applied 1234EZ label to the system.',
    '• Upgraded system firmware to:',
    '   ◦ SYS: 1.08',
    '   ◦ MFC: 1.04',
    '   ◦ HP: 1.05',
    '',
    'Software Upgrade & Configuration',
    '',
    '• Upgraded GUI to version 1.13 and added the required SIG file.',
    '• Configured the new 6-digit service password and communicated it to the customer.',
    '• Copied the following files to the Run folder:',
    '   ◦ ML16_PulseWidthSetup755.csv',
    '   ◦ ML16_PulseWidthSetup1064.csv',
    '• Updated internal settings:',
    '   ◦ Enabled Lamp Count Exceeded message.',
    '   ◦ Enabled High Fluence message.',
    '   ◦ Disabled Change Password message.',
    '',
    'Operational Verification',
    '',
    '• Performed ICD operational verification.',
    '• Verified High Fluence messages for both Alexandrite (755 nm) and Nd:YAG (1064 nm).',
    '• Performed energy operational verification.',
    '',
    'ICD Configuration & Customer Communication',
    '',
    '• Following the software upgrade, the ICD setting displayed 1234EZ.',
    "• Restored the ICD setting to 134A to match the customer's existing red-cap canisters.",
    '• Verified the ICD Amount setting was set to 360 g.',
    '• Confirmed all ICD settings were restored to their original configuration.',
    '• Spoke with Dana Smith and provided the PRD document outlining the procedure for changing the ICD configuration from 134A to 1234EZ through the system interface.',
    '',
    'Recorded Lamp Counts',
    '',
    '• 755 nm: 474,362',
    '• 1064 nm: 304,028',
  ].join('\n'));
});

test('resolution: firmware already current says verified existing versions', () => {
  const t = card(job({ versions: { sys: '1.08', mfc: '1.04', hp: '1.05', gui: '1.11' } }), 'feResolution').text;
  assert.match(t, /^\u2022 Verified existing system firmware versions:$/m);
  assert.doesNotMatch(t, /Upgraded system firmware/);
});

test('resolution: a 1234EZ customer has no restore lines', () => {
  const t = card(job({ uses134A: false }), 'feResolution').text;
  assert.match(t, /Customer is currently using 1234EZ canisters\./);
  assert.doesNotMatch(t, /Restored the ICD setting|displayed 1234EZ|360 g/);
  assert.match(t, /^\u2022 Confirmed all ICD settings were restored to their original configuration\.$/m);
});

test('resolution: the canister question unanswered blocks the note', () => {
  assert.deepEqual(card(job({ uses134A: null }), 'feResolution').missing, ['canister_desc']);
});

test('lamp over 900K adds the tech support line for that lamp only', () => {
  const t = card(job(), 'feResolution').text;
  assert.match(t, /^\u2022 Found lamp counts over 900K pulses on \(1064\), actual count 923,872\. Advised Dana Smith that Technical Support has been contacted to schedule a lamp change\.$/m);
  assert.doesNotMatch(card(job({ lamps: { l1064: '899999', l755: '1000' } }), 'feResolution').text, /over 900K/);
});

test('both lamps over 900K are both named', () => {
  const t = card(job({ lamps: { l1064: '923872', l755: '901000' } }), 'feResolution').text;
  assert.match(t, /over 900K pulses on \(755 and 1064\), actual count 901,000 and 923,872\./);
});

test('a failed check is noted on its line', () => {
  const t = card(job({ checks: { icd: 'fail', fluence1064: 'pass', fluence755: 'pass', verify1064: 'pass', verify755: 'fail' },
    comments: { icd: 'Stayed at 5/5/5', verify755: 'Error at 300/22' } }), 'feResolution').text;
  assert.match(t, /^\u2022 Performed ICD operational verification\. Issue found: ICD: Stayed at 5\/5\/5\.$/m);
  assert.match(t, /^\u2022 Performed energy operational verification\. Issue found: 755nm: Error at 300\/22\.$/m);
});

test('a Fail without a comment blocks the resolution', () => {
  const c = card(job({ checks: { icd: 'fail', fluence1064: 'pass', fluence755: 'pass', verify1064: 'pass', verify755: 'pass' } }), 'feResolution');
  assert.equal(c.blocked, true);
  assert.deepEqual(c.missing, ['ops_note']);
  assert.match(missingLabel('ops_note'), /comment/i);
});

test('missing customer name blocks only the resolution', () => {
  const s = job({ customer: '' });
  assert.deepEqual(card(s, 'feResolution').missing, ['customer']);
  assert.equal(card(s, 'assetRevision').blocked, false);
});

test('an after-version still below minimum is not accepted as upgraded', () => {
  assert.equal(buildValues(job({ after: { sys: '1.07', gui: '1.13' } }), CONFIG).sys_final, undefined);
});

test('an after-version from a hidden step is ignored', () => {
  const v = buildValues(job({ versions: { sys: '1.08', mfc: '1.04', hp: '1.05', gui: '1.13' }, after: { gui: '1.20' } }), CONFIG);
  assert.equal(v.gui_final, '1.13');
});

test('renderLines skips lines whose condition is off and numbers the rest', () => {
  const lines = [{ t: 'A {{a}}', num: true }, { t: 'B', num: true, when: 'x' }, { t: 'C', num: true }, { t: 'D' }];
  assert.deepEqual(renderLines(lines, { a: '1' }, { x: false }), { text: '1. A 1\n2. C\nD', missing: [] });
});

test('GUI already current says verified, not upgraded', () => {
  const t = card(job({ versions: { sys: '1.08', mfc: '1.04', hp: '1.05', gui: '1.13' } }), 'feResolution').text;
  assert.match(t, /^\u2022 Verified GUI at version 1\.13 and added the required SIG file\.$/m);
  assert.doesNotMatch(t, /Upgraded GUI/);
});

test('no lamp over 900K means no chatter or customer script cards', () => {
  const ids = summaryCards(job({ lamps: { l1064: '1000', l755: '2000' } }), CONFIG).map((c) => c.id);
  assert.deepEqual(ids, ['feUpdate', 'feResolution', 'assetRevision']);
});

test('one lamp over 900K adds the chatter post and customer script for it', () => {
  const cards = summaryCards(job(), CONFIG);
  assert.deepEqual(cards.map((c) => c.id), ['feUpdate', 'feResolution', 'assetRevision', 'chatter', 'customerScript']);
  const chatter = cards[3].text;
  assert.match(chatter, /^@\[Tech Support\] The software on this system was upgraded and the system is operational\. However I noticed that the 1064nm lamp count exceeds 900,000 pulses\./);
  assert.match(chatter, /755nm Lamp Count: 412,000\n1064 Lamp Count: 923,872$/);
  assert.match(cards[4].text, /^I noticed that the 1064nm lamp count is high so I flagged it/);
  assert.match(cards[4].text, /You can still use the system/);
});

test('both lamps over 900K are named together in plural', () => {
  const cards = summaryCards(job({ lamps: { l1064: '923872', l755: '901000' } }), CONFIG);
  assert.match(cards[3].text, /the 755nm and 1064nm lamp counts exceed 900,000 pulses/);
  assert.match(cards[4].text, /the 755nm and 1064nm lamp counts are high/);
});

test('no service password appears in the steps or notes (public site)', () => {
  // A 4- to 6-digit number in the text would be a password; 1064 is a wavelength.
  const text = JSON.stringify([CONFIG.steps, CONFIG.templates]);
  assert.doesNotMatch(text, /\b(?!1064\b)\d{4,6}\b/);
});

test('a lamp count read from the photo blocks the notes until the tech confirms it', () => {
  const c = card(job({ lamps: { l1064: '886840', l755: '712190' }, lampsToCheck: ['l1064'] }), 'feResolution');
  assert.equal(c.blocked, true);
  assert.deepEqual(c.missing, ['l1064']);
  assert.match(require('../src/logic.js').missingLabel('l1064'), /confirm/i);
  assert.equal(card(job({ lamps: { l1064: '886840', l755: '712190' }, lampsToCheck: [] }), 'feResolution').blocked, false);
});

test('a one-digit version holds the notes back until both digits are typed', () => {
  const versions = { sys: '1.08', mfc: '1.04', hp: '1.05', gui: '1.2' };
  assert.equal(card(job({ versions }), 'feUpdate').blocked, true);
  assert.equal(card(job({ versions }), 'assetRevision').blocked, true);
  assert.equal(card(job({ versions: { ...versions, gui: '1.20' } }), 'feUpdate').blocked, false);
});
