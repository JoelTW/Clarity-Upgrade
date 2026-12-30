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

test('extractLampCounts does not take the wavelength itself as the count', () => {
  assert.deepEqual(extractLampCounts('Lamp Count (1064)\nLamp Count (755) 8800'), { l755: '8800' });
});

test('extractLampCounts ignores lines that are not lamp lines', () => {
  assert.deepEqual(extractLampCounts(fixture), {});
});

// OCR text from Joel's real photos of the Service screen (2026-12-15).
const C = require('../src/data.js');
const real = (n) => fs.readFileSync(path.join(__dirname, `fixtures/real-ocr-${n}.txt`), 'utf8');

test('real photo 1: reads GUI, System and the MFC line read as "MECC"', () => {
  assert.deepEqual(extractVersions(real(1), C.components), { gui: '1.05', sys: '1.06', mfc: '1.01' });
});

test('real photo 2: reads all four, with MFC written "MF.C."', () => {
  assert.deepEqual(extractVersions(real(2), C.components), { gui: '1.06', sys: '1.05', mfc: '1.02', hp: '1.03' });
});

test('extractVersions reads "M.F.C." as MFC', () => {
  assert.deepEqual(extractVersions('ML16 M.F.C. FW Ver 1.02', C.components), { mfc: '1.02' });
});

test('extractVersions does not take the Power FW line for anything', () => {
  assert.deepEqual(extractVersions('ML16 Power FW Ver 1.05 F', C.components), {});
});

test('extractLampCounts fills nothing rather than a wrong number on real photos', () => {
  for (const n of [1, 2, 3]) assert.deepEqual(extractLampCounts(real(n)), {}, 'photo ' + n);
});

test('extractLampCounts takes the Lamp Count row, not User Shot or System Count', () => {
  const t = 'User Shot Count (1064) Reset 857,657 Read\nLamp Count (1064) Reset 886,840 Read\nSystem Count(1064) Reset 881,908 Read\n' +
    'User Shot Count(755) Reset 689,311 Read\nLamp Count (755) Reset 712,190 Read\nSystem Count (755) Reset 641,554 Read\n1064 All 755 All 1064, 755 Capture';
  assert.deepEqual(extractLampCounts(t), { l1064: '886840', l755: '712190' });
});

// Review fix 1: a count must never be read as a version.
test('extractVersions does not read a System Count row as the System version', () => {
  assert.deepEqual(extractVersions('ML16 Syst3m FW Ver 1.O6\nSystem Count(1064) Reset 881,908 Read', C.components), {});
});

test('extractVersions leaves out a version the reader split ("1.0 5")', () => {
  assert.deepEqual(extractVersions('ML16 Handpiece FW Ver 1.0 5', C.components), {});
});

test('real photo 3: reads GUI, System and Handpiece', () => {
  assert.deepEqual(extractVersions(real(3), C.components), { gui: '1.06', sys: '1.05', hp: '1.05' });
});

test('mergeOcr lets a second photo replace values the first photo filled, not typed ones', () => {
  assert.deepEqual(mergeOcr({ sys: '1.07', mfc: '1.01' }, { sys: '1.06', mfc: '1.04' }, ['mfc']),
    { values: { sys: '1.07', mfc: '1.04' }, filledIds: ['mfc'] });
});

// Joel's photo 2 read at full size: "GUI" came out as "GUT".
test('extractVersions knows the GUI line by "SW Ver" even when GUI is misread', () => {
  assert.deepEqual(extractVersions('B M6 GUT SW Ver 1.06 Debug Off', C.components), { gui: '1.06' });
  assert.deepEqual(extractVersions('MLI6 GUl SW Ver 1.06', C.components), { gui: '1.06' });
});

const { combineReadings } = require('../src/logic.js');
test('combineReadings keeps what any reading found and drops values readings disagree on', () => {
  assert.deepEqual(combineReadings([{ gui: '1.06', sys: '1.05' }, { sys: '1.05', mfc: '1.02' }, { gui: '1.08', hp: '1.03' }]),
    { sys: '1.05', mfc: '1.02', hp: '1.03' });
  assert.deepEqual(combineReadings([]), {});
});

const { allFound } = require('../src/logic.js');
test('allFound says a scan can stop once every version is read', () => {
  assert.equal(allFound({ gui: '1.06', sys: '1.05', mfc: '1.02', hp: '1.03' }, C.components), true);
  assert.equal(allFound({ gui: '1.06', sys: '1.05', mfc: '1.02' }, C.components), false);
});

const { extractVersionsScored, combineScored } = require('../src/logic.js');
test('extractVersionsScored gives each version the confidence of the line it came from', () => {
  const lines = [{ text: 'MLI6 GUI SW Ver 1.06 Debug off', conf: 88 }, { text: 'MLi6 MF.C. FW Ver 1.02 Check', conf: 41 }];
  assert.deepEqual(extractVersionsScored(lines, C.components), { found: { gui: '1.06', mfc: '1.02' }, conf: { gui: 88, mfc: 41 } });
});

test('combineScored keeps the majority value with the best score among readings that agree', () => {
  const out = combineScored([
    { found: { gui: '1.06', sys: '1.05' }, conf: { gui: 50, sys: 90 } },
    { found: { gui: '1.06', sys: '1.08' }, conf: { gui: 80, sys: 95 } },
  ]);
  assert.deepEqual(out, { found: { gui: '1.06' }, conf: { gui: 80 } });
});

test('extractVersionsScored uses the score of the version word itself when words are given', () => {
  const lines = [{ text: 'ML16 System FW Ver 1.06 Check | Device', conf: 48, words: [
    { text: 'ML16', conf: 90 }, { text: 'System', conf: 91 }, { text: 'FW', conf: 88 }, { text: 'Ver', conf: 92 }, { text: '1.06', conf: 96 }, { text: 'Check', conf: 20 }] }];
  assert.deepEqual(extractVersionsScored(lines, C.components), { found: { sys: '1.06' }, conf: { sys: 96 } });
});

// Joel's photo of 2026-12-30: the GUI row shows "1.08S0" with no space, and the
// reader sees "1.0850" (or "S50" for the spaced MFC ending at a smaller size).
test('extractVersions drops an "S0" ending stuck to the version', () => {
  const lines = ['MLI6 GUI SW Ver 1.0850', 'ML16 System FW Ver 1.07', '~~ ML16 Power FW Ver 1.08 F',
    'MLI6 MF.C. FW Ver 1.03 S50', '| ML16 Handpiece FW Ver 1.05'];
  assert.deepEqual(extractVersions(lines.join('\n'), C.components), { gui: '1.08', sys: '1.07', mfc: '1.03', hp: '1.05' });
  for (const v of ['1.08S0', '1.08s0', '1.08SO', '1.08$0', '1.085O']) {
    assert.deepEqual(extractVersions('ML16 GUI SW Ver ' + v, C.components), { gui: '1.08' }, v);
  }
});

test('extractVersions still leaves out a version followed by other stuck characters', () => {
  for (const v of ['1.080', '1.0812', '1.08S', '1.08S00', '1.08X0', '881,908']) {
    assert.deepEqual(extractVersions('ML16 GUI SW Ver ' + v, C.components), {}, v);
  }
});

test('extractVersionsScored keeps the word score when the ending is stuck to the version', () => {
  const lines = [{ text: 'MLI6 GUI SW Ver 1.0850', conf: 60, words: [{ text: 'Ver', conf: 94 }, { text: '1.0850', conf: 96 }] }];
  assert.deepEqual(extractVersionsScored(lines, C.components), { found: { gui: '1.08' }, conf: { gui: 96 } });
});

test('a count row is never read as a version with a stuck ending', () => {
  // The second and third rows have "Count" misread, so only the comma gives them away.
  for (const t of ['ML16 System Count 1.0850', 'System Coumt (1064) 88,1950', 'System FW C0unt 12,34S0']) {
    assert.deepEqual(extractVersions(t, C.components), {}, t);
  }
});
