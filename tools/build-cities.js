// Builds src/cities.txt from GeoNames data. Run in a folder where
// `npm i all-the-cities@3.1.0` was done:  node <repo>/tools/build-cities.js
const fs = require('node:fs');
const path = require('node:path');
const all = require(require.resolve('all-the-cities', { paths: [process.cwd()] }));
const SKIP = new Set(['PPLX', 'PPLQ', 'PPLH']); // neighborhoods, abandoned and historical places
const tidy = (n) => n.split(',')[0].replace(/^City of /, '').replace(/^New York City$/, 'New York').replace(/ \(.*\)$/, '');
const rows = all.filter((c) => c.country === 'US' && !SKIP.has(c.featureCode))
  .sort((a, b) => b.population - a.population || a.name.localeCompare(b.name) || a.cityId - b.cityId)
  .map((c) => [tidy(c.name), c.adminCode, c.loc.coordinates[1].toFixed(2), c.loc.coordinates[0].toFixed(2), Math.round(c.population / 100)].join('|'));
fs.writeFileSync(path.join(__dirname, '../src/cities.txt'),
  '# US towns, biggest first: name|state|latitude|longitude|population in hundreds\n' +
  '# Data from GeoNames (https://www.geonames.org), CC BY 4.0, through all-the-cities 3.1.0; names tidied. Built by tools/build-cities.js\n' +
  rows.join('\n') + '\n');
console.log(rows.length, 'towns');
