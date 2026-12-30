const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const F = require('../src/feedback.js');
const CONFIG = require('../src/data.js');

const src = (f) => fs.readFileSync(path.join(__dirname, '../src', f), 'utf8');
const UA = {
  pixel: 'Mozilla/5.0 (Linux; Android 15; Pixel 10a) AppleWebKit/537.36 Chrome/143.0.0.0 Mobile Safari/537.36',
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148',
  windows: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/143.0.0.0 Safari/537.36',
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/143.0.0.0 Safari/537.36',
};
const about = { step: 'Version check', version: 'v12', device: 'Android phone' };

test('device names the kind of device only', () => {
  assert.deepEqual(Object.values(UA).map((ua) => F.device(ua, 0)), ['Android phone or tablet', 'iPhone or iPad', 'Windows laptop', 'Mac laptop']);
  assert.equal(F.device(UA.mac, 5), 'iPhone or iPad'); // iPads call themselves a Mac
  assert.equal(F.device('something else'), 'Other device');
});

test('compose puts the text first, then where it came from', () => {
  assert.deepEqual(F.compose(Object.assign({ text: '  Step 3 is unclear \n' }, about)), {
    subject: 'Clarity II app feedback: Version check',
    body: 'Step 3 is unclear\n\n---\nScreen: Version check\nApp version: v12\nDevice: Android phone',
  });
});

test('compose adds the step number and what was showing, when known', () => {
  const { subject, body } = F.compose(Object.assign({ text: 'x', count: 'Step 2 of 10', showing: 'C.Setup, 755; lines 4 to 9' }, about));
  assert.equal(subject, 'Clarity II app feedback: Version check');
  assert.ok(body.includes('\nScreen: Step 2 of 10, Version check\nShowing: C.Setup, 755; lines 4 to 9\nApp version: v12'));
});

test('showing lists the sections and lines in view', () => {
  const heads = [['One', 0, 500], ['Two', 500, 1000], ['Three', 1000, 1500]].map(([text, top, end]) => ({ text, top, bottom: top + 20, end }));
  const lines = [1, 2, 3, 4].map((n) => ({ n, top: n * 200, bottom: n * 200 + 100 }));
  assert.equal(F.showing(heads, lines, 100, 750), 'One; Two; lines 1 to 3');
  assert.equal(F.showing(heads, lines, 600, 950), 'Two; lines 3 to 4', 'title scrolled off, section still showing');
  assert.equal(F.showing(heads, lines, 490, 580), 'Two', 'a sliver of the section before does not count');
  assert.equal(F.showing([{ text: 'Short card', top: 0, bottom: 20, end: 80 }], lines, 100, 750), 'lines 1 to 3', 'a card that has scrolled away');
  assert.equal(F.showing(heads, [], 0, 505), 'One', 'only the edge of a title');
  assert.equal(F.showing([], lines, 0, 320), 'line 1');
  assert.equal(F.showing([], [], 0, 900), '');
});

test('showing keeps long titles and long lists short', () => {
  const one = F.showing([{ text: 'word  '.repeat(40), top: 0, bottom: 20, end: 90 }], [], 0, 900);
  assert.ok(one.length <= 61 && one.endsWith('…') && !one.includes('  '), one);
  const many = Array.from({ length: 20 }, (_, i) => ({ text: 'Section number ' + i, top: i * 10, bottom: i * 10 + 10, end: 900 }));
  assert.ok(F.showing(many, [{ n: 7, top: 1, bottom: 9 }], 0, 900).length <= 200);
});

test('mailto carries special characters unchanged, with email line breaks', () => {
  const mail = F.compose(Object.assign({ text: 'A&B = 100% #1? + "x"\nsecond line 👍' }, about));
  const url = F.mailto('joel@example.com', mail);
  assert.ok(url.startsWith('mailto:joel@example.com?subject='));
  assert.ok(!url.includes('+') && !url.includes('#'));
  const get = (k) => decodeURIComponent(url.match(new RegExp('[?&]' + k + '=([^&]*)'))[1]);
  assert.equal(get('subject'), mail.subject);
  assert.equal(get('body'), mail.body.replace(/\n/g, '\r\n'));
});

test('the app version matches the service worker, and offline covers every script', () => {
  assert.ok(src('sw.js').includes("const VERSION = 'clarity2-" + CONFIG.appVersion + "'"), 'bump appVersion in data.js with VERSION in sw.js');
  const scripts = src('guard.js').match(/const scripts = \[(.*?)\]/)[1].match(/[\w.]+\.js/g);
  const shell = src('sw.js').match(/const SHELL = \[([\s\S]*?)\];/)[1];
  assert.ok(scripts.includes('feedback.js'));
  for (const s of scripts) assert.ok(shell.includes("'" + s + "'"), s);
});
