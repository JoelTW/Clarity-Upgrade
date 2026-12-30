const test = require('node:test');
const assert = require('node:assert/strict');
const J = require('../src/jobs.js');

const DAY = 24 * 60 * 60 * 1000;
const now = Date.UTC(2026, 11, 16, 0, 30);
const job = (id, ageDays, extra) => Object.assign({ id, startedAt: now - ageDays * DAY, updatedAt: now - ageDays * DAY, done: false, state: { step: 'versions' } }, extra);

test('pruneJobs drops jobs untouched for more than 30 days', () => {
  const kept = J.pruneJobs([job('a', 1), job('b', 29.9), job('c', 30.1), job('d', 90)], now);
  assert.deepEqual(kept.map((j) => j.id), ['a', 'b']);
});

test('pruneJobs keeps an old job that was touched recently', () => {
  const kept = J.pruneJobs([job('a', 40, { updatedAt: now - DAY })], now);
  assert.deepEqual(kept.map((j) => j.id), ['a']);
});

test('sortJobs lists the most recently started job first', () => {
  assert.deepEqual(J.sortJobs([job('old', 5), job('new', 1), job('mid', 3)]).map((j) => j.id), ['new', 'mid', 'old']);
});

test('jobTitle names a job by the date and time it was started', () => {
  assert.equal(J.jobTitle({ startedAt: now }, 'en-US', 'America/New_York'), 'Tue, Dec 15, 7:30 PM');
});

test('isBlank is true for a job with nothing entered', () => {
  const fresh = { step: 'versions', versions: {}, lamps: {}, bootOk: null };
  assert.equal(J.isBlank({ step: 'versions', versions: {}, lamps: {}, bootOk: null }, fresh), true);
  assert.equal(J.isBlank({ step: 'versions', versions: { gui: '1.1' }, lamps: {}, bootOk: null }, fresh), false);
  assert.equal(J.isBlank({ step: 'versions', versions: { gui: '' }, lamps: {}, bootOk: null }, fresh), true);
  assert.equal(J.isBlank({ step: 'firmware', versions: {}, lamps: {}, bootOk: null }, fresh), false);
});

test('upsertJob replaces a job with the same id and adds a new one', () => {
  const list = [job('a', 1), job('b', 2)];
  const out = J.upsertJob(list, job('a', 0, { done: true }));
  assert.deepEqual(out.map((j) => [j.id, j.done]), [['a', true], ['b', false]]);
  assert.equal(J.upsertJob(list, job('c', 0)).length, 3);
  assert.equal(list.length, 2);
});

test('parseJobs survives missing or broken storage', () => {
  assert.deepEqual(J.parseJobs(null), []);
  assert.deepEqual(J.parseJobs('not json'), []);
  assert.deepEqual(J.parseJobs('{"a":1}'), []);
  assert.deepEqual(J.parseJobs('[{"id":"a","startedAt":1,"updatedAt":1,"state":{}}, 5, {"id":"x"}]').map((j) => j.id), ['a']);
});

// Review fixes: read-modify-write so a second tab never loses jobs.
test('saveJob keeps jobs another tab wrote since this tab loaded', () => {
  const stored = JSON.stringify([job('x', 1), job('y', 0)]); // tab B added y
  const out = JSON.parse(J.saveJob(stored, job('x', 0, { done: true })));
  assert.deepEqual(out.map((j) => [j.id, j.done]), [['x', true], ['y', false]]);
});

test('removeJob removes only that job from what is stored now', () => {
  const stored = JSON.stringify([job('x', 1), job('y', 0)]);
  assert.deepEqual(JSON.parse(J.removeJob(stored, 'x')).map((j) => j.id), ['y']);
});

test('migrateLegacy turns the old single saved job into a draft', () => {
  const fresh = { step: 'versions', versions: {} };
  const out = J.migrateLegacy(JSON.stringify({ step: 'gui', versions: { gui: '1.06' } }), fresh, now, () => 'n1');
  assert.equal(out.id, 'n1');
  assert.equal(out.done, false);
  assert.equal(out.startedAt, now);
  assert.deepEqual(out.state, { step: 'gui', versions: { gui: '1.06' } });
});

test('migrateLegacy gives nothing for a missing, broken or blank old job', () => {
  const fresh = { step: 'versions', versions: {} };
  assert.equal(J.migrateLegacy(null, fresh, now, () => 'n'), null);
  assert.equal(J.migrateLegacy('nope', fresh, now, () => 'n'), null);
  assert.equal(J.migrateLegacy('{"step":"versions","versions":{}}', fresh, now, () => 'n'), null);
});

test('isBlank treats an un-ticked box as nothing entered', () => {
  const fresh = { step: 'versions', ticks: {}, noErrors: null, bootOk: null };
  assert.equal(J.isBlank({ step: 'versions', ticks: { 'gui:0': false }, noErrors: false, bootOk: null }, fresh), true);
  assert.equal(J.isBlank({ step: 'versions', ticks: {}, noErrors: null, bootOk: false }, fresh), false, 'a No answer is input');
});

test('jobMeta returns trimmed name and city, blank when missing', () => {
  assert.deepEqual(J.jobMeta({ state: { jobName: '  Oak Hill ', city: 'Vista, CA ' } }), { name: 'Oak Hill', city: 'Vista, CA', serial: '' });
  assert.equal(J.jobMeta({ state: { wo: { serial: ' C2-0481 ' } } }).serial, 'C2-0481');
  assert.deepEqual(J.jobMeta({ state: {} }), { name: '', city: '', serial: '' });
});

test('isBlank is false once only a job name or city is typed', () => {
  const fresh = { step: 'versions', versions: {}, jobName: '', city: '' };
  assert.equal(J.isBlank(Object.assign({}, fresh, { jobName: 'X' }), fresh), false);
  assert.equal(J.isBlank(Object.assign({}, fresh, { city: 'Vista' }), fresh), false);
});

test('a legacy job with ticks and noErrors but no name/city still parses and has blank meta', () => {
  const rec = { id: 'a', startedAt: 1, updatedAt: 1, done: true, state: { step: 'summary', ticks: { 'gui:0': true }, noErrors: true } };
  assert.equal(J.parseJobs(JSON.stringify([rec])).length, 1);
  assert.deepEqual(J.jobMeta(rec), { name: '', city: '', serial: '' });
});
