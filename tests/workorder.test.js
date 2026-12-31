const test = require('node:test');
const assert = require('node:assert/strict');
const W = require('../src/workorder.js');
const CONFIG = require('../src/data.js');

const ID = '0WO5500000001UZGAY';
const LINK = '#wo=00012345&id=' + ID + '&type=Upgrade&city=Boston&sn=C2-0481&product=Clarity%20II';
const blank = () => ({ step: 'versions', jobName: '', city: '', versions: {}, wo: {} });

test('parseLink reads every detail', () => {
  assert.deepEqual(W.parseLink(LINK), { id: ID, number: '00012345', type: 'Upgrade', city: 'Boston', serial: 'C2-0481', product: 'Clarity II' });
});

test('parseLink ignores links without a work order', () => {
  for (const h of ['', '#', '#main', '#city=Boston', '#wo=', undefined]) assert.equal(W.parseLink(h), null, String(h));
});

test('parseLink works with only a number or only an id', () => {
  assert.equal(W.parseLink('#wo=7').number, '7');
  assert.equal(W.parseLink('#id=' + ID).id, ID);
});

test('parseLink treats details Salesforce could not fill in as blank', () => {
  const l = W.parseLink('#wo=1&city={!City}&sn=null&type=%7B!WorkType%7D&product=undefined');
  assert.deepEqual([l.city, l.serial, l.type, l.product], ['', '', '', '']);
  assert.equal(W.parseLink('#wo={!WorkOrderNumber}'), null);
});

test('parseLink copes with spaces, plus signs, bad escapes, long and multi-line text', () => {
  assert.equal(W.parseLink('#wo=1&city=San+Diego').city, 'San Diego');
  assert.equal(W.parseLink('#wo=1&city=San%20Diego%0A').city, 'San Diego');
  assert.equal(W.parseLink('#wo=1&city=100%').city, '100%');
  assert.equal(W.parseLink('#wo=1&city=' + 'x'.repeat(500)).city.length, 80);
});

test('parseLink removes hidden characters, so a number still matches its job', () => {
  assert.equal(W.parseLink('#wo=00%E2%80%8B012%E2%80%AE345%EF%BB%BF').number, '00012345');
  assert.equal(W.parseLink('#wo=1&city=San%E2%80%A8Diego%C2%85').city, 'San Diego');
  assert.equal(W.parseLink('#wo=%E2%80%8B'), null);
});

test('parseLink never cuts a character in half', () => {
  const city = W.parseLink('#wo=1&city=x' + encodeURIComponent('😀'.repeat(100))).city;
  assert.doesNotThrow(() => encodeURIComponent(city));
});

test('parseLink drops an id that is not a Salesforce record id', () => {
  assert.equal(W.parseLink('#wo=1&id=../../x').id, '');
  assert.equal(W.parseLink('#id=abc'), null);
});

const job = (id, wo, updatedAt = 1) => ({ id, startedAt: 1, updatedAt, state: { wo } });
test('findJob matches on record id, 15 or 18 characters', () => {
  const jobs = [job('a', { id: '0WO5500000009ZZ', number: '00012345' }), job('b', { id: ID.slice(0, 15) })];
  assert.equal(W.findJob(jobs, W.parseLink(LINK)).id, 'b');
});

test('findJob uses the number only when one side has no id', () => {
  const link = W.parseLink(LINK);
  assert.equal(W.findJob([job('a', { number: '00012345' })], link).id, 'a');
  assert.equal(W.findJob([job('a', { id: '0WO5500000009ZZ', number: '00012345' })], link), null);
  assert.equal(W.findJob([job('a', { id: ID, number: '00012345' })], W.parseLink('#wo=00012345')).id, 'a');
});

test('findJob picks the job touched last, and copes with old jobs', () => {
  const link = W.parseLink(LINK);
  assert.equal(W.findJob([job('a', { id: ID }, 5), job('b', { id: ID }, 9), job('c', undefined)], link).id, 'b');
  assert.equal(W.findJob([job('c', undefined), job('d', {})], link), null);
});

test('findJob prefers a record id match over a newer number match', () => {
  const jobs = [job('a', { id: ID }, 1), job('b', { number: '00012345' }, 9)];
  assert.equal(W.findJob(jobs, W.parseLink(LINK)).id, 'a');
});

test('findJob finds a job the tech had named with the number', () => {
  const named = { id: 'n', startedAt: 1, updatedAt: 1, state: { jobName: ' 00012345 ' } };
  assert.equal(W.findJob([named], W.parseLink(LINK)).id, 'n');
  named.state.wo = { number: '999' };
  assert.equal(W.findJob([named], W.parseLink(LINK)), null, 'its own number wins over its name');
});

test('fillBlanks fills a new job and names it by work order number', () => {
  const s = W.fillBlanks(blank(), W.parseLink(LINK));
  assert.equal(s.jobName, '00012345');
  assert.equal(s.city, 'Boston');
  assert.deepEqual(s.wo, { id: ID, number: '00012345', type: 'Upgrade', serial: 'C2-0481', product: 'Clarity II' });
});

test('fillBlanks keeps what the tech typed and does not change its input', () => {
  const before = Object.assign(blank(), { jobName: 'Oak Hill', city: 'Vista', wo: { serial: 'X1', type: ' ' } });
  const copy = JSON.parse(JSON.stringify(before));
  const s = W.fillBlanks(before, W.parseLink(LINK));
  assert.deepEqual([s.jobName, s.city, s.wo.serial, s.wo.type], ['Oak Hill', 'Vista', 'X1', 'Upgrade']);
  assert.deepEqual(before, copy);
});

test('fillBlanks works on a job saved before work orders existed', () => {
  const old = blank(); delete old.wo;
  assert.equal(W.fillBlanks(old, W.parseLink(LINK)).wo.number, '00012345');
});

test('renameJob corrects the job name only when the name was that number', () => {
  const a = Object.assign(blank(), { jobName: '123', wo: { number: '124' } });
  W.renameJob(a, '123');
  assert.equal(a.jobName, '124');
  const b = Object.assign(blank(), { jobName: 'Oak Hill', wo: { number: '124' } });
  W.renameJob(b, '123');
  assert.equal(b.jobName, 'Oak Hill');
});

const cfg = { workOrder: { products: ['clarity'], types: ['upgrade'] } };
const withWo = (wo) => Object.assign(blank(), { wo });
test('warnings: none when details match or are missing', () => {
  assert.deepEqual(W.warnings(withWo({ product: 'CLARITY II Laser', type: 'Field Upgrade' }), cfg), []);
  assert.deepEqual(W.warnings(withWo({}), cfg), []);
  assert.deepEqual(W.warnings({ step: 'versions' }, cfg), []);
});

test('warnings: names the wrong product and the wrong type', () => {
  const w = W.warnings(withWo({ product: 'Potenza', type: 'Repair' }), cfg);
  assert.deepEqual(w, ['The product on this work order is "Potenza", not Clarity II.', 'The type of this work order is "Repair", not an upgrade.']);
});

test('warnings: the type is not checked until its wording is set', () => {
  assert.deepEqual(CONFIG.workOrder.types, []);
  assert.deepEqual(W.warnings(withWo({ product: 'Clarity II', type: 'Repair' }), CONFIG), []);
});
