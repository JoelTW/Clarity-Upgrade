const test = require('node:test');
const assert = require('node:assert/strict');
const { settingsSvg } = require('../src/logic.js');

const icd = { wl: '1064', pw: '0.50', fl: '90', rate: 'Single', spot: '3', icd: { pre: '5', delay: '5', post: '5' } };

test('draws every value', () => {
  const s = settingsSvg(icd);
  assert.ok(s.startsWith('<svg'));
  for (const t of ['>0.50<', '>90<', '>Single<', '>3<', 'J/cm²', 'Pulse Width', 'Fluence', 'Pulse Rate', 'Spot Size', 'Shot Count', 'STANDBY', '>Pre<', '>Delay<', '>Post<']) {
    assert.ok(s.includes(t), t);
  }
});

test('marks the active wavelength', () => {
  const a = settingsSvg({ ...icd, wl: '755' });
  assert.match(a, /^<svg[^>]*data-wl="755"/);
  assert.ok(a.includes('#e9f1f7'));
  assert.ok(settingsSvg(icd).includes('#23272d'));
});

test('Hz only for a numeric rate', () => {
  assert.ok(settingsSvg({ ...icd, rate: '0.5' }).includes('>Hz<'));
  assert.ok(!settingsSvg(icd).includes('>Hz<'));
});

test('no ICD numbers when the step gives none', () => {
  const { icd: _, ...noIcd } = icd;
  assert.ok(!settingsSvg(noIcd).includes('>Pre<'));
});

test('escapes values', () => {
  const s = settingsSvg({ ...icd, pw: '<b>&' });
  assert.ok(s.includes('&lt;b&gt;&amp;'));
  assert.ok(!s.includes('<b>'));
});
