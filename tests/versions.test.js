const test = require('node:test');
const assert = require('node:assert/strict');
const { parseVersion, compareVersions, checkVersions, bothDigits } = require('../src/logic.js');

const comps = [
  { id: 'sys', min: '1.08' }, { id: 'mfc', min: '1.04' },
  { id: 'hp', min: '1.05' }, { id: 'gui', min: '1.13' },
];

test('parseVersion reads plain versions', () => {
  assert.deepEqual(parseVersion('1.08'), [1, 8]);
  assert.deepEqual(parseVersion('1.13.2'), [1, 13, 2]);
});

test('parseVersion tolerates v prefix, comma and spaces', () => {
  assert.deepEqual(parseVersion('v1.08'), [1, 8]);
  assert.deepEqual(parseVersion(' 1,08 '), [1, 8]);
  assert.deepEqual(parseVersion('V 1.08'), [1, 8]);
});

test('parseVersion rejects empty and junk', () => {
  assert.equal(parseVersion(''), null);
  assert.equal(parseVersion('abc'), null);
  assert.equal(parseVersion('1.'), null);
  assert.equal(parseVersion(undefined), null);
});

test('compareVersions compares part by part as integers', () => {
  assert.equal(compareVersions([1, 10], [1, 8]), 1);
  assert.equal(compareVersions([1, 8], [1, 8]), 0);
  assert.equal(compareVersions([1, 8], [1, 8, 0]), 0);
  assert.equal(compareVersions([1, 6], [1, 8]), -1);
});

test('checkVersions grades each component against its minimum', () => {
  assert.deepEqual(
    checkVersions({ sys: '1.06', mfc: '1.04', hp: '', gui: 'x' }, comps),
    { sys: 'low', mfc: 'ok', hp: 'empty', gui: 'invalid' });
  assert.deepEqual(checkVersions({ sys: '1.10' }, comps).sys, 'ok');
});

// The screen always shows two digits after the dot, so "1.2" could be 1.20 or 1.02.
test('checkVersions asks for both digits instead of grading a one-digit version', () => {
  assert.deepEqual(
    checkVersions({ sys: '1.2', mfc: 'v1,4', hp: ' 2.0 ', gui: '1.2' }, comps),
    { sys: 'digits', mfc: 'digits', hp: 'digits', gui: 'digits' });
});

test('checkVersions grades the same version once both digits are typed', () => {
  assert.equal(checkVersions({ gui: '1.20' }, comps).gui, 'ok');
  assert.equal(checkVersions({ gui: '1.02' }, comps).gui, 'low');
});

test('bothDigits lists what a one-digit version could mean', () => {
  assert.deepEqual(bothDigits('1.2'), ['1.20', '1.02']);
  assert.deepEqual(bothDigits(' v1,4 '), ['1.40', '1.04']);
  assert.deepEqual(bothDigits('1.0'), ['1.00']);
});

test('bothDigits is null when nothing is ambiguous', () => {
  for (const v of ['1.20', '1.02', '1.13.2', '1.', '', 'abc', undefined]) assert.equal(bothDigits(v), null);
});

// The after-upgrade tick box records the minimum itself, so it must be gradable.
test('every configured minimum has both digits', () => {
  for (const c of require('../src/data.js').components) assert.equal(bothDigits(c.min), null, c.id);
});
