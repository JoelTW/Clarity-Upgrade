const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { extractVersions, mergeOcr } = require('../src/logic.js');

const comps = [
  { id: 'sys', match: ['system'] }, { id: 'mfc', match: ['mfc'] },
  { id: 'hp', match: ['handpiece'] }, { id: 'gui', match: ['gui'] },
];
const fixture = fs.readFileSync(path.join(__dirname, 'fixtures/version-screen.txt'), 'utf8');

test('extractVersions reads every component from the screen text', () => {
  assert.deepEqual(extractVersions(fixture, comps), { sys: '1.06', mfc: '1.04', hp: '1.05', gui: '1.11' });
});

test('extractVersions repairs O read in place of 0', () => {
  assert.deepEqual(extractVersions('ML System FW 1.O8', comps), { sys: '1.08' });
});

test('extractVersions leaves out a component whose line has no version', () => {
  assert.deepEqual(extractVersions('ML16 MFC FW Version ---\nGUI 1.13', comps), { gui: '1.13' });
});

test('extractVersions does not take the system label for the MFC line', () => {
  assert.deepEqual(extractVersions('ML16 MFC FW 1.04', comps), { mfc: '1.04' });
});

test('extractVersions ignores words that merely contain letters like l or O', () => {
  assert.deepEqual(extractVersions('Lamp Shot Count 18420\nHandpiece Model OL', comps), {});
});

test('mergeOcr fills only empty fields and reports which', () => {
  assert.deepEqual(mergeOcr({ sys: '1.07' }, { sys: '1.06', mfc: '1.04' }),
    { values: { sys: '1.07', mfc: '1.04' }, filledIds: ['mfc'] });
});

const { extractLampCounts } = require('../src/logic.js');

test('extractLampCounts reads 1064nm and 755nm counts with commas', () => {
  assert.deepEqual(extractLampCounts('1064nm Lamp Count: 912,345\n755nm Lamp Count 120,004'),
    { l1064: '912345', l755: '120004' });
});

test('extractLampCounts knows Yag as 1064 and Alex as 755', () => {
  assert.deepEqual(extractLampCounts('Yag lamp shots 45210\nAlex lamp shots 1003456'),
    { l1064: '45210', l755: '1003456' });
});

test('extractLampCounts does not take the wavelength itself as the count', () => {
  assert.deepEqual(extractLampCounts('1064 nm lamp\n755nm Lamp Count: 88'), { l755: '88' });
});

test('extractLampCounts ignores lines that are not lamp lines', () => {
  assert.deepEqual(extractLampCounts(fixture), {});
});
