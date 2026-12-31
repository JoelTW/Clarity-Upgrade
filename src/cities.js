// The built-in US town list (cities.txt): the closest towns to a position, and
// suggestions while typing. Everything happens on the device.
(function (root) {
  'use strict';
  // "St. Louis" and "st louis" match, and so do "Cañon City" and "canon city".
  const plain = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f.'’‘]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

  // "Fort Worth" and "ft worth", "Saint Louis" and "St. Louis", "The Bronx" and "bronx".
  const short = (s) => s.replace(/^the /, '').replace(/\bsaint\b/g, 'st').replace(/\bfort\b/g, 'ft').replace(/\bmount\b/g, 'mt');

  function parse(text) {
    return text.split('\n').filter((l) => l && l[0] !== '#').map((l) => {
      const [name, state, lat, lon, pop] = l.split('|');
      const label = name + ', ' + state;
      return { name, state, label, lat: +lat, lon: +lon, pop: pop * 100, key: plain(label), short: short(plain(label)) };
    });
  }

  const unique = (labels, max) => [...new Set(labels)].slice(0, max);
  const RAD = Math.PI / 180;
  function miles(lat1, lon1, lat2, lon2) {
    const a = Math.sin((lat2 - lat1) * RAD / 2) ** 2 +
      Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.sin((lon2 - lon1) * RAD / 2) ** 2;
    return 7918 * Math.asin(Math.min(1, Math.sqrt(a)));
  }
  // The list only has each town's center. Taking off a rough town radius (3,000
  // people a square mile, 8 miles at most) keeps the edge of a big town from
  // being given to a small neighbor.
  const radius = (pop) => Math.min(8, Math.sqrt(pop / 3000 / Math.PI));
  // Some big cities sprawl much farther (Jacksonville, Phoenix, Los Angeles):
  // one that may well hold this spot is always offered, if only as the last.
  const reach = (t) => t.pop < 250000 ? 0 : Math.min(25, Math.sqrt(t.pop / 1000 / Math.PI));

  function nearest(list, lat, lon, max = 3) {
    const seen = new Set();
    const near = list.map((t) => ({ label: t.label, miles: miles(lat, lon, t.lat, t.lon), pop: t.pop }))
      .filter((t) => t.miles <= 60)
      .sort((a, b) => (a.miles - radius(a.pop)) - (b.miles - radius(b.pop)))
      .filter((t) => !seen.has(t.label) && seen.add(t.label));
    const found = near.slice(0, max);
    const big = near.filter((t) => t.miles <= reach(t)).sort((a, b) => a.miles / reach(a) - b.miles / reach(b))[0];
    if (big && !found.includes(big)) found[max - 1] = big;
    return found;
  }

  // The list is biggest first, so the first matches are the likely ones.
  function suggest(list, typed, max = 5) {
    const q = plain(typed), qs = short(q);
    if (q.length < 2 || list.some((t) => t.label === String(typed).trim())) return [];
    return unique(list.filter((t) => t.key.startsWith(q) || t.short.startsWith(qs)).map((t) => t.label), max);
  }

  const api = { parse, nearest, suggest };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ClarityCities = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
