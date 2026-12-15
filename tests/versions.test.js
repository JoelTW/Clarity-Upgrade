const test = require('node:test');
const assert = require('node:assert/strict');
const { parseVersion, compareVersions, checkVersions } = require('../src/logic.js');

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
