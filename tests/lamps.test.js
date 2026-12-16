const test = require('node:test');
const assert = require('node:assert/strict');
const { lampCountsFromWords } = require('../src/logic.js');

// Yellow-digit pass on Joel's three real photos (word, confidence), top to bottom.
// Photo 1 is read right except 641,554 (a System count) came out as 641,54.
const w = (s) => s.split('  ').map((x) => { const m = x.match(/^(.*) \((\d+)\)$/); return { text: m[1], conf: +m[2] }; });
const photo1 = w('857,657 (85)  886,840 (94)  881,908 (69)  689,311 (18)  712,190 (71)  641,54 (28)  1,300 (71)  2050000 (0)  10 (93)');
const photo2 = w('084,57 (0)  99,458 (76)  88,185 (0)  1,499784 (0)  1,3,199 (0)  1,527,198 (0)  1,00 (0)');
const photo3 = w('120,78 (0)  134,471 (24)  134,840 (84)  487,000 (39)  204 (0)  1,4 (0)');

test('photo 1: the 2nd and 5th counts are the 1064 and 755 lamp counts', () => {
  assert.deepEqual(lampCountsFromWords(photo1), { values: { l1064: '886840', l755: '712190' }, conf: { l1064: 94, l755: 71 } });
});

test('photos 2 and 3: garbled readings fill nothing rather than a wrong count', () => {
  assert.deepEqual(lampCountsFromWords(photo2), { values: {}, conf: {} });
  assert.deepEqual(lampCountsFromWords(photo3), { values: {}, conf: {} });
});

test('two misread counts among the seven fill nothing', () => {
  const bad = photo1.map((x) => (x.text === '857,657' ? { text: '85,7657', conf: 30 } : x));
  assert.deepEqual(lampCountsFromWords(bad), { values: {}, conf: {} });
});

test('a misread lamp count itself fills nothing', () => {
  const bad = photo1.map((x) => (x.text === '886,840' ? { text: '88,6840', conf: 30 } : x));
  assert.deepEqual(lampCountsFromWords(bad), { values: {}, conf: {} });
});

test('the status-line numbers without commas are ignored', () => {
  assert.deepEqual(lampCountsFromWords(photo1.concat([{ text: '05', conf: 90 }])).values, { l1064: '886840', l755: '712190' });
});
