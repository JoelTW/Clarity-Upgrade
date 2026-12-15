const test = require('node:test');
const assert = require('node:assert/strict');
const CONFIG = require('../src/data.js');
const { buildValues, renderTemplate, summaryCards, missingLabel } = require('../src/logic.js');

function job(over = {}) {
  return {
    versions: { sys: '1.06', mfc: '1.04', hp: '1.05', gui: '1.13' },
    after: { sys: '1.08' },
    lamps: { l1064: '18420', l755: '9115' },
    noErrors: true,
    uses134A: true,
    checks: { icd: 'pass', fluence1064: 'pass', fluence755: 'pass', verify1064: 'pass', verify755: 'pass' },
    comments: {},
    ...over,
  };
}

test('an upgraded component shows before and after', () => {
  assert.equal(buildValues(job(), CONFIG).sys_line, '1.06 → 1.08');
});

test('a current component shows no change', () => {
  assert.equal(buildValues(job(), CONFIG).mfc_line, '1.04 (no change)');
});

test('an after-version from a hidden step is ignored', () => {
  const v = buildValues(job({ after: { sys: '1.08', gui: '1.20' } }), CONFIG);
  assert.equal(v.gui_line, '1.13 (no change)');
});

test('a low component with no after-version is missing', () => {
  assert.equal(buildValues(job({ after: {} }), CONFIG).sys_line, undefined);
});

test('no-errors line reads N/A when no firmware upgrade ran', () => {
  const v = buildValues(job({ versions: { sys: '1.08', mfc: '1.04', hp: '1.05', gui: '1.13' }, noErrors: null }), CONFIG);
  assert.equal(v.no_errors, 'N/A (no firmware upgrade)');
});

test('renderTemplate fills keys and lists the missing ones', () => {
  assert.deepEqual(renderTemplate('A {{a}} B {{b}}', { a: '1' }), { text: 'A 1 B {{b}}', missing: ['b'] });
});

test('a missing lamp count blocks the work order note', () => {
  const card = summaryCards(job({ lamps: { l1064: '18420', l755: '' } }), CONFIG).find((c) => c.id === 'workOrder');
  assert.deepEqual(card.missing, ['l755']);
  assert.equal(card.blocked, true);
});

test('a Fail without a comment blocks the note', () => {
  const card = summaryCards(job({ checks: { icd: 'fail', fluence1064: 'pass', fluence755: 'pass', verify1064: 'pass', verify755: 'pass' } }), CONFIG)[0];
  assert.deepEqual(card.missing, ['icd_check']);
  assert.equal(card.blocked, true);
  assert.match(missingLabel('icd_check'), /comment/i);
});

test('a Fail with a comment is written into the note', () => {
  const card = summaryCards(job({ checks: { icd: 'fail', fluence1064: 'pass', fluence755: 'pass', verify1064: 'pass', verify755: 'pass' }, comments: { icd: 'Stayed at 5/5/5' } }), CONFIG)[0];
  assert.equal(card.blocked, false);
  assert.match(card.text, /ICD auto activation \(10\/10\/10\): Fail: Stayed at 5\/5\/5/);
});

test('the complete job gives one unblocked work order note', () => {
  const cards = summaryCards(job(), CONFIG);
  assert.deepEqual(cards.map((c) => [c.id, c.blocked]), [['workOrder', false]]);
  assert.match(cards[0].text, /Migrated back to 134A canister: Yes/);
});

test('the bulb note appears only when a lamp count trips its threshold', () => {
  const cfg = { ...CONFIG, lampThresholds: { l1064: 15000, l755: null } };
  assert.deepEqual(summaryCards(job(), cfg).map((c) => c.id), ['workOrder', 'bulbFollowUp']);
});

test('user verification results are written into the work order note', () => {
  const card = summaryCards(job({ checks: { icd: 'pass', fluence1064: 'pass', fluence755: 'pass', verify1064: 'pass', verify755: 'fail' }, comments: { verify755: 'Error at 300 ms / 22 J' } }), CONFIG)[0];
  assert.match(card.text, /User verification 1064nm: Pass/);
  assert.match(card.text, /User verification 755nm: Fail: Error at 300 ms \/ 22 J/);
});

test('a missing user verification result blocks the note', () => {
  const card = summaryCards(job({ checks: { icd: 'pass', fluence1064: 'pass', fluence755: 'pass', verify1064: 'pass' } }), CONFIG)[0];
  assert.deepEqual(card.missing, ['verify_755']);
});

test('an after-version still below minimum is not accepted as upgraded', () => {
  const v = buildValues(job({ after: { sys: '1.07' } }), CONFIG);
  assert.equal(v.sys_line, undefined);
});
