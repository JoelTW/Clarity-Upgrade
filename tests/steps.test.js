const test = require('node:test');
const assert = require('node:assert/strict');
const CONFIG = require('../src/data.js');
const { visibleSteps, lampFlags } = require('../src/logic.js');

const allOk = { sys: '1.08', pow: '1.06', mfc: '1.04', hp: '1.05', gui: '1.13' };
const ids = (state) => visibleSteps(CONFIG, state).map((s) => s.id);

test('all versions current skips firmware and GUI steps', () => {
  assert.deepEqual(ids({ versions: allOk }),
    ['versions', 'security', 'password', 'icd', 'pulsewidth', 'fluence', 'verify', 'summary']);
});

test('a low firmware component adds the firmware step', () => {
  const s = ids({ versions: { ...allOk, sys: '1.06' } });
  assert.ok(s.includes('firmware'));
  assert.ok(!s.includes('gui'));
});

test('a low GUI version adds only the GUI step', () => {
  const s = ids({ versions: { ...allOk, gui: '1.11' } });
  assert.ok(s.includes('gui'));
  assert.ok(!s.includes('firmware'));
});

test('134A migration items show only when the customer still uses 134A', () => {
  const icd = (uses134A) => visibleSteps(CONFIG, { versions: allOk, uses134A }).find((s) => s.id === 'icd');
  const migrate = (step) => step.items.filter((i) => i.showIf === 'uses134A').length;
  assert.equal(migrate(icd(false)), 0);
  assert.equal(migrate(icd(null)), 0);
  assert.ok(migrate(icd(true)) > 0);
});

test('config carries the four components and their minimums', () => {
  assert.deepEqual(CONFIG.components.map((c) => [c.id, c.min]),
    [['sys', '1.08'], ['pow', '1.06'], ['mfc', '1.04'], ['hp', '1.05'], ['gui', '1.13']]);
});

test('lampFlags never fires without a threshold', () => {
  assert.deepEqual(lampFlags({ l1064: '18420', l755: '9115' }, { l1064: null, l755: null }), []);
});

test('lampFlags fires at or over the threshold', () => {
  assert.deepEqual(lampFlags({ l1064: '18420', l755: '9115' }, { l1064: 15000, l755: 9115 }), ['l1064', 'l755']);
  assert.deepEqual(lampFlags({ l1064: '', l755: 'abc' }, { l1064: 1, l755: 1 }), []);
});

test('lamp threshold is 900,000 pulses on both lamps', () => {
  assert.deepEqual(CONFIG.lampThresholds, { l1064: 900000, l755: 900000 });
});
