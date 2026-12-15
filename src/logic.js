// Pure logic for the Clarity II upgrade assistant. No DOM access here, so the
// same functions run in the browser, in node tests, and later in an LWC.
(function (root) {
  'use strict';

  // "v1.08", " 1,08 ", "V 1.08" -> [1, 8]. Returns null when unreadable.
  function parseVersion(s) {
    if (typeof s !== 'string') return null;
    const t = s.trim().replace(/^v\s*/i, '').replace(/,/g, '.');
    if (!/^\d+(\.\d+)+$/.test(t)) return null;
    return t.split('.').map(Number);
  }

  // Part-by-part integer comparison; missing trailing parts count as 0.
  function compareVersions(a, b) {
    const n = Math.max(a.length, b.length);
    for (let i = 0; i < n; i++) {
      const x = a[i] || 0, y = b[i] || 0;
      if (x !== y) return x > y ? 1 : -1;
    }
    return 0;
  }

  // -> { id: 'ok' | 'low' | 'invalid' | 'empty' }
  function checkVersions(values, components) {
    const out = {};
    for (const c of components) {
      const raw = values[c.id];
      if (raw == null || String(raw).trim() === '') { out[c.id] = 'empty'; continue; }
      const v = parseVersion(String(raw));
      if (!v) { out[c.id] = 'invalid'; continue; }
      out[c.id] = compareVersions(v, parseVersion(c.min)) < 0 ? 'low' : 'ok';
    }
    return out;
  }

  const api = { parseVersion, compareVersions, checkVersions };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ClarityLogic = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
