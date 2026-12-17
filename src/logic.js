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
  // Versions on the Service screen always look like 1.05: one or two digits, a
  // dot, two digits. Anything else (881,908 or a split "1.0 5") is not a version.
  const VERSION_TOKEN = /(?:^|[\s:=])[vV]?\s*([0-9lIO]{1,2}[.,][0-9lIO]{2})(?=$|[\s,;)])/;
  // Count rows share words like "System" with version rows; never read them as versions.
  const NOT_A_VERSION_LINE = /count|shot|reset/i;

  function repairToken(tok) {
    return tok.replace(/[lI]/g, '1').replace(/O/g, '0').replace(/,/g, '.');
  }

  // One OCR line -> [componentId, version] or null.
  function versionFromLine(line, components) {
    // "M.F.C." and "MF.C." -> "mfc"; a pattern also catches misreads like "MECC".
    const lower = line.toLowerCase().replace(/\./g, '');
    let best = null, bestScore = 0;
    for (const c of components) {
      let score = c.match.filter((k) => lower.includes(k.toLowerCase())).length;
      if (score < c.match.length && c.pattern && c.pattern.test(lower)) score = c.match.length;
      if (score === c.match.length && score > bestScore) { best = c; bestScore = score; }
    }
    if (!best || NOT_A_VERSION_LINE.test(line)) return null;
    const m = line.match(VERSION_TOKEN);
    if (!m) return null;
    const tok = repairToken(m[1]);
    return parseVersion(tok) ? [best.id, tok, m[1]] : null;
  }

  // OCR text -> { id: 'x.yy' } for each component whose label line holds a version.
  function extractVersions(text, components) {
    return extractVersionsScored(String(text || '').split(/\r?\n/).map((t) => ({ text: t, conf: 0 })), components).found;
  }

  // OCR lines [{ text, conf }] -> { found: { id: 'x.yy' }, conf: { id: score } }.
  function extractVersionsScored(lines, components) {
    const found = {}, conf = {};
    for (const l of lines) {
      const hit = versionFromLine(l.text, components);
      if (!hit || found[hit[0]]) continue;
      found[hit[0]] = hit[1];
      // The version word's own score; the line's score is dragged down by
      // whatever else the reader saw on that row (buttons, glare).
      const word = (l.words || []).find((w) => w.text.includes(hit[2]));
      conf[hit[0]] = Math.round(word ? word.conf : l.conf);
    }
    return { found, conf };
  }

  // OCR text -> { l1064: '886840', l755: '712190' }. The Service screen shows
  // User Shot, Lamp and System counts per laser; only the "Lamp Count (1064)"
  // and "Lamp Count (755)" rows count. A row the reader garbled gives nothing,
  // so the tech types it rather than getting a wrong number.
  const LAMPS = [{ id: 'l1064', re: /\b1064\s*(?:nm)?\b/i }, { id: 'l755', re: /\b755\s*(?:nm)?\b/i }];
  function extractLampCounts(text) {
    const found = {};
    for (const line of String(text || '').split(/\r?\n/)) {
      if (!/l?amp\s*count/i.test(line) || /user|shot|system/i.test(line)) continue;
      const lamp = LAMPS.find((l) => l.re.test(line));
      if (!lamp || found[lamp.id]) continue;
      const m = line.replace(lamp.re, ' ').match(/\b\d{1,3}(?:,\d{3})+\b|\b\d{4,}\b/);
      if (m) found[lamp.id] = m[0].replace(/,/g, '');
    }
    return found;
  }

  // Fill only fields the tech has not typed into; report which were filled.
  // The same photo read at several sizes: keep a value most readings that saw
  // it agree on; a tie (1.06 vs 1.08) is left blank rather than guessed.
  function combineReadings(readings) {
    const votes = {};
    for (const r of readings) for (const [id, v] of Object.entries(r)) (votes[id] = votes[id] || []).push(v);
    const out = {};
    for (const [id, vs] of Object.entries(votes)) {
      const counts = {};
      for (const v of vs) counts[v] = (counts[v] || 0) + 1;
      const [best, n] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
      if (n * 2 > vs.length) out[id] = best;
    }
    return out;
  }

  // Yellow counts on the Service screen, top to bottom: User Shot, Lamp, System
  // (1064), the same for 755, then Treatment History. words: [{ text, conf }]
  // from the digits-only pass. Lamp counts are the 2nd and 5th. Position is
  // only trusted when exactly 7 counts were seen, at most one of them
  // misformatted, and both lamp counts well formed; otherwise nothing.
  const COUNT_FORMAT = /^\d{1,3}(,\d{3})+$/;
  function lampCountsFromWords(words) {
    const counts = words.filter((w) => w.text.includes(','));
    const none = { values: {}, conf: {} };
    if (counts.length !== 7) return none;
    if (counts.filter((w) => !COUNT_FORMAT.test(w.text)).length > 1) return none;
    const a = counts[1], b = counts[4];
    if (!COUNT_FORMAT.test(a.text) || !COUNT_FORMAT.test(b.text)) return none;
    return { values: { l1064: a.text.replace(/,/g, ''), l755: b.text.replace(/,/g, '') },
      conf: { l1064: Math.round(a.conf), l755: Math.round(b.conf) } };
  }

  // combineReadings with scores: the agreed value keeps its best score.
  function combineScored(readings) {
    const found = combineReadings(readings.map((r) => r.found));
    const conf = {};
    for (const id of Object.keys(found)) {
      conf[id] = Math.max(...readings.filter((r) => r.found[id] === found[id]).map((r) => (r.conf || {})[id] || 0));
    }
    return { found, conf };
  }

  function allFound(found, components) { return components.every((c) => found[c.id]); }

  // fromPhoto: ids an earlier photo filled and the tech has not edited; a new
  // photo may replace those.
  function mergeOcr(current, found, fromPhoto = []) {
    const values = { ...current };
    const filledIds = [];
    for (const [id, v] of Object.entries(found)) {
      if (values[id] == null || String(values[id]).trim() === '' || fromPhoto.includes(id)) {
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

  function clean(v) { return v == null ? '' : String(v).trim(); }
  function commas(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

  // Pass/Fail results -> '' when all passed, ' Issue found: A: x; B: y.' when
  // some failed with comments, undefined (missing) when any is unanswered or a
  // Fail has no comment.
  function issueNote(pairs, checks, comments) {
    const issues = [];
    for (const [key, label] of pairs) {
      if (checks[key] === 'pass') continue;
      if (checks[key] === 'fail' && clean(comments[key])) { issues.push(label + ': ' + clean(comments[key])); continue; }
      return undefined;
    }
    return issues.length ? ' Issue found: ' + issues.join('; ') + '.' : '';
  }

  // Job state -> flat values for the note templates. Undefined = missing.
  function buildValues(state, config) {
    const versions = state.versions || {}, after = state.after || {};
    const status = checkVersions(versions, config.components);
    const cond = conditions(config, state);
    const values = {};
    for (const c of config.components) {
      const ranUpgrade = c.kind === 'fw' ? cond.fwLow : cond.guiLow;
      if (status[c.id] === 'ok') values[c.id + '_final'] = clean(versions[c.id]);
      else if (status[c.id] === 'low' && ranUpgrade && checkVersions({ [c.id]: after[c.id] }, [c])[c.id] === 'ok') {
        values[c.id + '_final'] = clean(after[c.id]);
      }
    }
    for (const c of config.components) {
      if (status[c.id] === 'ok' || status[c.id] === 'low') values[c.id + '_found'] = clean(versions[c.id]);
    }
    if (config.components.every((c) => values[c.id + '_found'] != null)) {
      const fw = config.components.filter((c) => c.kind === 'fw');
      const except = fw.filter((c) => status[c.id] === 'ok').map((c) => c.short);
      const exceptText = except.length && except.length < fw.length ? ' except ' + except.join(' and ') : '';
      if (cond.guiLow && cond.fwLow) values.update_summary = 'GUI and Firmware upgrades needed' + exceptText + '.';
      else if (cond.guiLow) values.update_summary = 'GUI upgrade needed.';
      else if (cond.fwLow) values.update_summary = 'Firmware upgrades needed' + exceptText + '.';
      else values.update_summary = 'No GUI or firmware upgrades needed.';
    }
    const comments = state.comments || {}, checks = state.checks || {};
    if (state.bootOk === true) values.as_found = 'System is operational.';
    else if (state.bootOk === false && clean(comments.boot)) values.as_found = 'System shows an error at boot: ' + clean(comments.boot).replace(/\.$/, '') + '.';
    if (state.uses134A === true) values.canister = '134A';
    if (state.uses134A === false) values.canister = '1234EZ';
    if (values.canister) values.canister_desc = state.uses134A ? 'red-cap 134A canisters' : '1234EZ canisters';
    if (clean(state.customer)) values.customer = clean(state.customer);
    values.ops_note = issueNote([['icd', 'ICD'], ['fluence1064', 'Yag high fluence'], ['fluence755', 'Alex high fluence']], checks, comments);
    values.energy_note = issueNote([['verify1064', '1064nm'], ['verify755', '755nm']], checks, comments);
    const lamps = state.lamps || {};
    for (const id of ['l1064', 'l755']) {
      // A count read from a photo stays missing until the tech confirms it.
      if ((state.lampsToCheck || []).includes(id)) continue;
      const n = toCount(lamps[id]);
      if (n != null) values[id] = commas(n);
    }
    const over = lampFlags(lamps, config.lampThresholds).sort((x, y) => (x === 'l755' ? -1 : 1));
    if (over.length) {
      values.lamps_over = over.map((id) => id.slice(1)).join(' and ');
      values.lamps_over_counts = over.map((id) => values[id]).join(' and ');
      const nm = over.map((id) => id.slice(1) + 'nm').join(' and ');
      values.lamp_exceeds = nm + (over.length > 1 ? ' lamp counts exceed' : ' lamp count exceeds');
      values.lamp_is_high = nm + (over.length > 1 ? ' lamp counts are high' : ' lamp count is high');
    }
    return values;
  }

  // Flags that template lines can depend on (`when`).
  function lineFlags(state, config) {
    const cond = conditions(config, state);
    return { ...cond, guiCurrent: !cond.guiLow, fwCurrent: !cond.fwLow, lampOver: lampFlags(state.lamps || {}, config.lampThresholds).length > 0 };
  }

  // '{{key}}' -> value; unknown keys stay as written and are listed in order.
  function fill(tpl, values, missing) {
    return tpl.replace(/\{\{(\w+)\}\}/g, (whole, key) => {
      if (values[key] == null) { if (!missing.includes(key)) missing.push(key); return whole; }
      return values[key];
    });
  }

  // Lines [{t, when?, num?}] -> text. Lines whose `when` flag is off are dropped;
  // numbered lines are numbered 1, 2, 3… in the order they remain.
  function renderLines(lines, values, flags) {
    const missing = [];
    let n = 0;
    const out = [];
    for (const line of lines) {
      if (line.when && !flags[line.when]) continue;
      const body = fill(line.t, values, missing);
      out.push(line.num ? (++n) + '. ' + body : body);
    }
    return { text: out.join('\n'), missing };
  }

  const MISSING_LABELS = {
    sys_final: 'ML System FW version (after upgrade, at or above minimum)',
    mfc_final: 'ML16 MFC FW version (after upgrade, at or above minimum)',
    hp_final: 'ML16 Handpiece FW version (after upgrade, at or above minimum)',
    gui_final: 'ML GUI version (after upgrade, at or above minimum)',
    update_summary: 'All four versions on the Version check step',
    gui_found: 'ML GUI version (Version check step)',
    sys_found: 'ML System FW version (Version check step)',
    mfc_found: 'ML16 MFC FW version (Version check step)',
    hp_found: 'ML16 Handpiece FW version (Version check step)',
    as_found: 'Did the system turn on with no errors? (a No needs a comment)',
    canister: 'Answer: is the customer still using 134A?',
    canister_desc: 'Answer: is the customer still using 134A?',
    customer: 'Customer contact name',
    ops_note: 'ICD and high fluence checks: Pass, or Fail with a comment',
    energy_note: 'User verifications: Pass, or Fail with a comment',
    l1064: '1064nm lamp count (type it, or confirm the one read from the photo)',
    l755: '755nm lamp count (type it, or confirm the one read from the photo)',
  };
  function missingLabel(key) { return MISSING_LABELS[key] || key; }

  // Note cards for the summary step, one per Salesforce field.
  function summaryCards(state, config) {
    const values = buildValues(state, config);
    const flags = lineFlags(state, config);
    return config.templates.filter((t) => !t.when || flags[t.when]).map((t) => {
      const r = renderLines(t.lines, values, flags);
      return { id: t.id, title: t.title, where: t.where, text: r.text, missing: r.missing, blocked: r.missing.length > 0 };
    });
  }

  // A reverse-geocode answer (BigDataCloud client API) -> "City, ST" in the US,
  // "City, Region" elsewhere, '' when there is no place name.
  function cityFromGeocode(r) {
    if (!r || typeof r !== 'object') return '';
    const place = clean(r.city) || clean(r.locality);
    if (!place) return '';
    const code = clean(r.principalSubdivisionCode);
    const region = r.countryCode === 'US' && code.includes('-') ? code.split('-')[1] : clean(r.principalSubdivision);
    return region ? place + ', ' + region : place;
  }

  const api = {
    parseVersion, compareVersions, checkVersions, extractVersions, extractLampCounts, combineReadings, combineScored, extractVersionsScored, allFound, lampCountsFromWords, mergeOcr,
    conditions, visibleSteps, lampFlags, toCount,
    buildValues, renderLines, summaryCards, missingLabel, lineFlags, cityFromGeocode,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ClarityLogic = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
