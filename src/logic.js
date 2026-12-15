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

  // A version-like token; OCR often reads 1 as l/I and 0 as O, so allow those
  // inside the token and repair them afterwards.
  const VERSION_TOKEN = /(?:^|[\s:=])[vV]?\s*([0-9lIO]+[.,][0-9lIO]+(?:\.[0-9]+)?)(?=$|[\s,;)])/;

  function repairToken(tok) {
    return tok.replace(/[lI]/g, '1').replace(/O/g, '0').replace(/,/g, '.');
  }

  // OCR text -> { id: 'x.yy' } for each component whose label line holds a version.
  function extractVersions(text, components) {
    const found = {};
    for (const line of String(text || '').split(/\r?\n/)) {
      const lower = line.toLowerCase();
      let best = null, bestScore = 0;
      for (const c of components) {
        const score = c.match.filter((k) => lower.includes(k.toLowerCase())).length;
        if (score === c.match.length && score > bestScore) { best = c; bestScore = score; }
      }
      if (!best || found[best.id]) continue;
      const m = line.match(VERSION_TOKEN);
      if (!m) continue;
      const tok = repairToken(m[1]);
      if (parseVersion(tok)) found[best.id] = tok;
    }
    return found;
  }

  // Fill only fields the tech has not typed into; report which were filled.
  function mergeOcr(current, found) {
    const values = { ...current };
    const filledIds = [];
    for (const [id, v] of Object.entries(found)) {
      if (values[id] == null || String(values[id]).trim() === '') {
        values[id] = v;
        filledIds.push(id);
      }
    }
    return { values, filledIds };
  }

  // Named conditions that data.js uses in `showIf`.
  function conditions(config, state) {
    const status = checkVersions(state.versions || {}, config.components);
    const lowOf = (kind) => config.components.some((c) => c.kind === kind && status[c.id] === 'low');
    return { fwLow: lowOf('fw'), guiLow: lowOf('gui'), uses134A: state.uses134A === true };
  }

  // Steps (and items within them) that apply to this job, in order.
  function visibleSteps(config, state) {
    const cond = conditions(config, state);
    return config.steps
      .filter((s) => !s.showIf || cond[s.showIf])
      .map((s) => ({ ...s, items: s.items.filter((i) => !i.showIf || cond[i.showIf]) }));
  }

  function toCount(v) {
    const t = String(v == null ? '' : v).replace(/[\s,]/g, '');
    return /^\d+$/.test(t) ? Number(t) : null;
  }

  // Lamp ids whose count is at or over a set threshold.
  function lampFlags(lamps, thresholds) {
    return Object.keys(thresholds).filter((id) => {
      const n = toCount(lamps[id]);
      return thresholds[id] != null && n != null && n >= thresholds[id];
    });
  }

  const api = {
    parseVersion, compareVersions, checkVersions, extractVersions, mergeOcr,
    conditions, visibleSteps, lampFlags,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ClarityLogic = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
