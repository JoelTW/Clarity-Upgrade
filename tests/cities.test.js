const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const C = require('../src/cities.js');
const list = C.parse(fs.readFileSync(path.join(__dirname, '../src/cities.txt'), 'utf8'));
const near = (lat, lon) => C.nearest(list, lat, lon).map((t) => t.label);

test('the list is complete and clean', () => {
  assert.ok(list.length > 16000, String(list.length));
  assert.equal(new Set(list.map((t) => t.state)).size, 51);
  for (const t of list) {
    assert.ok(t.name && !/[<>"&|(]/.test(t.name), t.name);
    assert.ok(t.lat > 18 && t.lat < 72 && t.lon < -66 && t.lon > -180, t.label);
  }
});
test('the credit the data license asks for is in the file', () => {
  assert.match(fs.readFileSync(path.join(__dirname, '../src/cities.txt'), 'utf8').slice(0, 400), /GeoNames.*CC BY 4\.0/);
});
test('the closest town comes first', () => {
  assert.equal(near(33.186, -117.23)[0], 'Vista, CA');
  assert.equal(near(42.331, -71.246)[0], 'Newton, MA');
  assert.equal(near(33.045, -96.79)[0], 'Plano, TX');
  assert.equal(near(47.62, -122.19)[0], 'Bellevue, WA');
});
test('the edge of a big town still offers that town', () => {
  assert.equal(near(33.58, -111.88)[0], 'Scottsdale, AZ');
  assert.equal(near(29.707, -95.4)[0], 'Houston, TX');
});
test('a small town in the shadow of a big city is still offered', () => {
  assert.ok(near(29.7058, -95.4588).includes('Bellaire, TX'));
  assert.ok(near(42.2529, -71.0023).includes('Quincy, MA'));
});
test('a sprawling city is always offered', () => {
  assert.ok(near(30.264, -81.441).includes('Jacksonville, FL')); // Mayo Clinic Florida
  assert.ok(near(33.659, -111.956).includes('Phoenix, AZ')); // Mayo Clinic Phoenix
  assert.ok(near(29.62, -98.49).includes('San Antonio, TX')); // Stone Oak
  assert.ok(near(34.16, -118.50).includes('Los Angeles, CA')); // Encino
  assert.equal(near(40.7411, -73.9747).length, 3);
});
test('common spellings are found', () => {
  assert.equal(C.suggest(list, 'saint louis')[0], 'St. Louis, MO');
  assert.equal(C.suggest(list, 'ft worth')[0], 'Fort Worth, TX');
  assert.ok(C.suggest(list, 'mt pleasant')[0].startsWith('Mount Pleasant'));
  assert.ok(C.suggest(list, 'bronx').includes('The Bronx, NY'));
  assert.equal(C.suggest(list, 'new york')[0], 'New York, NY');
  assert.equal(C.suggest(list, 'fort wo')[0], 'Fort Worth, TX');
});
test('three different towns are offered', () => {
  const r = near(40.755, -73.98);
  assert.equal(r.length, 3);
  assert.equal(new Set(r).size, 3);
});
test('nothing is offered far from any US town, or for a broken position', () => {
  assert.deepEqual(near(51.5, -0.12), []);
  assert.deepEqual(near(NaN, -100), []);
});
test('typing suggests towns, biggest first', () => {
  assert.equal(C.suggest(list, 'plan')[0], 'Plano, TX');
  assert.equal(C.suggest(list, 'Portland')[0], 'Portland, OR');
  assert.ok(C.suggest(list, 'Springfield').length === 5);
});
test('typing ignores case, dots, accents and spacing', () => {
  assert.equal(C.suggest(list, 'st louis')[0], 'St. Louis, MO');
  assert.equal(C.suggest(list, 'canon city')[0], 'Cañon City, CO');
  assert.equal(C.suggest(list, '  san   diego')[0], 'San Diego, CA');
  assert.equal(C.suggest(list, 'coeur dalene')[0], "Coeur d'Alene, ID");
});
test('a state after the town narrows it down', () => {
  assert.equal(C.suggest(list, 'portland, m')[0], 'Portland, ME');
  assert.equal(C.suggest(list, 'portland me')[0], 'Portland, ME');
});
test('no suggestions for one letter, no match, or a town already filled in', () => {
  assert.deepEqual(C.suggest(list, 'p'), []);
  assert.deepEqual(C.suggest(list, 'zzzz'), []);
  assert.deepEqual(C.suggest(list, '<img src=x>'), []);
  assert.deepEqual(C.suggest(list, 'Plano, TX'), []);
  assert.deepEqual(C.suggest(list, ''), []);
});
test('no town is suggested twice', () => {
  const r = C.suggest(list, 'mountain view', 50);
  assert.equal(new Set(r).size, r.length);
});
