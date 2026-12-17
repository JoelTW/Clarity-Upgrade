const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../src/logic.js');

test('US answer gives "City, ST"', () => {
  assert.equal(L.cityFromGeocode({ city: 'Vista', principalSubdivision: 'California', principalSubdivisionCode: 'US-CA', countryCode: 'US' }), 'Vista, CA');
});
test('falls back to locality when city is empty', () => {
  assert.equal(L.cityFromGeocode({ city: '', locality: 'Oceanside', principalSubdivisionCode: 'US-CA', countryCode: 'US' }), 'Oceanside, CA');
});
test('outside the US uses the subdivision name', () => {
  assert.equal(L.cityFromGeocode({ city: 'Toronto', principalSubdivision: 'Ontario', principalSubdivisionCode: 'CA-ON', countryCode: 'CA' }), 'Toronto, Ontario');
});
test('no place gives empty string', () => {
  assert.equal(L.cityFromGeocode({}), '');
  assert.equal(L.cityFromGeocode(null), '');
});
test('place without region gives just the place', () => {
  assert.equal(L.cityFromGeocode({ city: 'Vista', countryCode: 'US' }), 'Vista');
});
