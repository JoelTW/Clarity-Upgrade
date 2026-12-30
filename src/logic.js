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

  // The screen shows two digits after the dot, so a typed "1.2" could mean 1.20
  // or 1.02. Returns those readings, or null when nothing is ambiguous.
  function bothDigits(s) {
    const v = parseVersion(s);
    if (!v || v.length !== 2 || !/[.,]\d$/.test(s.trim())) return null;
    return Array.from(new Set([v[0] + '.' + v[1] + '0', v[0] + '.0' + v[1]]));
  }

  // -> { id: 'ok' | 'low' | 'digits' | 'invalid' | 'empty' }
  // 'digits': one digit after the dot, so ask for both instead of grading it.
  function checkVersions(values, components) {
    const out = {};
    for (const c of components) {
      const raw = values[c.id];
      if (raw == null || String(raw).trim() === '') { out[c.id] = 'empty'; continue; }
      const v = parseVersion(String(raw));
      if (!v) { out[c.id] = 'invalid'; continue; }
      if (bothDigits(String(raw))) { out[c.id] = 'digits'; continue; }
      out[c.id] = compareVersions(v, parseVersion(c.min)) < 0 ? 'low' : 'ok';
    }
    return out;
  }

  // A version-like token; OCR often reads 1 as l/I and 0 as O, so allow those
  // inside the token and repair them afterwards.
  // Versions on the Service screen always look like 1.05: one or two digits, a
  // dot, two digits. Anything else (881,908 or a split "1.0 5") is not a version.
  // Some screens stick an "S0" to the version ("1.08S0"), which the reader often
  // sees as "1.0850"; that ending is dropped. Not after a comma: that is a garbled count.
  const VERSION_TOKEN = /(?:^|[\s:=])[vV]?\s*(?![0-9lIO]{1,2},[0-9lIO]{2}[sS5$])([0-9lIO]{1,2}[.,][0-9lIO]{2})(?:[sS5$][0-9lIO])?(?=$|[\s,;)])/;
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
    const fwBackup = config.components.some((c) => c.backup && status[c.id] === 'low');
    return { fwLow: lowOf('fw'), guiLow: lowOf('gui'), fwBackup, uses134A: state.uses134A === true };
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

  // A saved lamp count for its box. Anything that isn't a count stays as it was
  // typed, so a bad value is never tidied into a wrong number.
  function showCount(v) {
    return toCount(v) == null ? clean(v) : commas(String(v).replace(/[\s,]/g, ''));
  }

  // A lamp count box after a keystroke: digits only, with commas, and the cursor
  // after the same digit as before. `forward` (the Delete key) steps past a comma
  // the cursor stops at, or Delete would only ever remove that comma.
  function typeCount(text, caret, forward) {
    const value = commas(text.replace(/\D/g, ''));
    let left = text.slice(0, caret).replace(/\D/g, '').length;
    let pos = 0;
    for (; left > 0; pos++) if (value[pos] !== ',') left--;
    if (forward && value[pos] === ',') pos++;
    return { value, caret: pos };
  }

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
    gui_final: 'ML GUI version (after upgrade: confirm it on the ICD step if 134A, otherwise on Pulse width file setup)',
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

  // The new GUI version only shows after a restart, so its confirmation sits on
  // the first step that sends the tech back into service mode after the
  // password setup: the ICD step for 134A customers, otherwise Pulse width.
  // data.js places the card with a { type: 'guiConfirm' } item.
  function guiConfirmStepId(config, state) {
    if (!conditions(config, state).guiLow) return null;
    return state.uses134A === true ? 'icd' : 'pulsewidth';
  }

  // ---------- treatment screen ----------
  // Draws the machine's treatment screen with a step's settings, as SVG markup.
  // 755 is light and 1064 dark, as on the machine. s: { wl, pw, fl, rate, spot, icd? }
  function settingsSvg(s) {
    const x = (v) => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const D = s.wl === '1064';
    const c = D
      ? { bg: '#23272d', ink: '#f4f7f9', acc: '#3cc3dc', dim: '#8e98a2', ring: '#3a4048', panel: '#2a2f35', ribbon: '#4fb6cf', rtxt: '#eaf6fa' }
      : { bg: '#e9f1f7', ink: '#2b2f33', acc: '#2f8fd8', dim: '#8e9aa6', ring: '#cfdbe5', panel: '#f6f9fb', ribbon: '#3b9be0', rtxt: '#ffffff' };
    const T = (X, Y, size, fill, txt, extra) => '<text x="' + X + '" y="' + Y + '" font-size="' + size + '" fill="' + fill + '"' + (extra || '') + '>' + txt + '</text>';
    const mid = ' text-anchor="middle"', bold = ' font-weight="700"';
    const o = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 700" data-wl="' + (D ? '1064' : '755') + '" font-family="Arial, Helvetica, sans-serif">',
      '<rect width="1000" height="700" fill="' + c.bg + '"/><rect width="1000" height="64" fill="#2a2e34"/>'];
    [[20, 'Alex 755 nm', !D], [240, 'YAG 1064 nm', D]].forEach(([X, l, on]) => {
      o.push('<rect x="' + X + '" y="12" width="205" height="42" rx="3" fill="none" stroke="' + (on ? '#5fd0e6' : '#454b53') + '" stroke-width="2.5"/>' +
        T(X + 102, 42, 24, on ? '#e9f6fa' : '#5a6068', l, mid + bold));
    });
    o.push('<circle cx="640" cy="33" r="15" fill="#2f8fd8"/><circle cx="640" cy="33" r="6" fill="#fff"/>' + T(664, 42, 24, '#e9eef2', 'Setup'));
    o.push('<rect x="752" y="10" width="226" height="46" rx="23" fill="#e04a68"/><line x1="900" y1="10" x2="900" y2="56" stroke="#b23752" stroke-width="2"/>' +
      '<g fill="#fff"><rect x="770" y="22" width="18" height="4"/><rect x="770" y="30" width="18" height="4"/><rect x="770" y="38" width="18" height="4"/></g>' +
      T(796, 42, 23, '#fff', 'Memory') + '<rect x="925" y="22" width="30" height="22" rx="4" fill="none" stroke="#fff" stroke-width="3"/><circle cx="940" cy="33" r="6" fill="#fff"/>');
    o.push('<path d="M14 76 h230 l26 34 h-256z" fill="' + c.ribbon + '"/>' + T(128, 101, 21, c.rtxt, 'Shot Count', mid));
    o.push('<path d="M756 76 h230 v34 h-256z" fill="' + c.ribbon + '"/>' + T(872, 101, 21, c.rtxt, 'Spot Size', mid));
    o.push(T(80, 160, 38, c.ink, '0', mid) + '<line x1="150" y1="118" x2="150" y2="180" stroke="' + c.ring + '"/>' +
      T(205, 148, 30, c.acc, '⟳', mid) + T(205, 172, 15, c.acc, 'Reset', mid));
    o.push(T(860, 160, 40, c.ink, x(s.spot), mid) + T(930, 160, 18, c.ink, 'mm', bold));
    function dial(cx, cy, r, lab, val, unit, frac, vs) {
      o.push('<circle cx="' + cx + '" cy="' + cy + '" r="' + (r + 14) + '" fill="none" stroke="' + c.ring + '" stroke-width="2"/>' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + c.panel + '" stroke="' + c.ring + '" stroke-width="2"/>');
      if (frac > 0.03) {
        const a0 = 225 * Math.PI / 180, a1 = a0 - 270 * frac * Math.PI / 180, R = r - 6;
        const p = (a) => (cx + R * Math.cos(a)).toFixed(1) + ' ' + (cy - R * Math.sin(a)).toFixed(1);
        const [ex, ey] = p(a1).split(' ');
        o.push('<path d="M' + p(a0) + ' A' + R + ' ' + R + ' 0 ' + (frac * 270 > 180 ? 1 : 0) + ' 1 ' + p(a1) + '" fill="none" stroke="' + c.acc + '" stroke-width="4" stroke-linecap="round"/>' +
          '<circle cx="' + ex + '" cy="' + ey + '" r="5" fill="' + c.ink + '"/>');
      }
      o.push(T(cx, Math.round(cy - r * 0.48), r > 130 ? 26 : 22, c.acc, lab, mid));
      o.push(T(cx, Math.round(cy + vs * 0.3), vs, c.ink, x(val), mid + bold));
      if (unit) o.push(T(cx, Math.round(cy + vs * 0.3 + 32), 19, c.ink, unit, mid + bold));
      const mx = r * 0.78, my = Math.round(cy + r * 0.5);
      o.push(T(cx - mx, my, 12, c.dim, 'MIN', mid + bold) + T(cx + mx, my, 12, c.dim, 'MAX', mid + bold));
      const ay = cy + r * 0.72;
      o.push('<line x1="' + (cx - r * 0.5) + '" y1="' + (ay - 22) + '" x2="' + (cx + r * 0.5) + '" y2="' + (ay - 22) + '" stroke="' + c.ring + '"/>');
      [[cx - 38, -1], [cx + 38, 1]].forEach(([sx, d]) => o.push('<path d="M' + (sx - d * 8) + ' ' + (ay - 14) + ' l' + (d * 16) + ' 16 l' + (-d * 16) + ' 16" fill="none" stroke="' + c.acc + '" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'));
    }
    const single = String(s.rate) === 'Single';
    dial(178, 385, 112, 'Pulse Width', s.pw, 'ms', 0.12, 62);
    dial(500, 330, 150, 'Fluence', s.fl, 'J/cm²', 0.35, 80);
    dial(822, 385, 112, 'Pulse Rate', s.rate, single ? '' : 'Hz', single ? 0 : 0.25, single ? 52 : 62);
    o.push('<rect x="20" y="460" width="104" height="38" rx="19" fill="' + c.ribbon + '"/>' + T(72, 485, 17, c.rtxt, 'C-Toning', mid));
    o.push('<rect x="340" y="510" width="320" height="58" rx="29" fill="none" stroke="' + c.ring + '" stroke-width="2"/>' + T(500, 504, 17, c.ink, 'Skin Temp', mid) +
      '<rect x="356" y="520" width="216" height="38" rx="19" fill="' + c.panel + '"/>' + T(464, 546, 18, c.dim, '33   38   41   45', mid) +
      '<circle cx="612" cy="539" r="11" fill="none" stroke="' + c.dim + '" stroke-width="3"/>');
    o.push('<rect x="60" y="592" width="220" height="48" rx="24" fill="none" stroke="' + c.ring + '" stroke-width="2"/><circle cx="88" cy="616" r="16" fill="none" stroke="' + c.acc + '" stroke-width="2"/>' + T(150, 623, 18, c.ink, 'Switch', mid));
    o.push('<rect x="310" y="588" width="370" height="56" rx="10" fill="' + c.panel + '" stroke="' + c.ring + '"/><rect x="310" y="588" width="70" height="56" rx="10" fill="#3b9be0"/>');
    if (s.icd) {
      [['Pre', s.icd.pre], ['Delay', s.icd.delay], ['Post', s.icd.post]].forEach(([l, v], i) => {
        const X = 392 + i * 68;
        o.push(T(X + 20, 606, 14, c.ink, l, mid) + T(X + 8, 634, 22, c.ink, x(v), mid) + T(X + 34, 634, 12, c.acc, 'ms', mid));
      });
    }
    o.push('<rect x="600" y="588" width="80" height="56" rx="10" fill="#3b9be0"/>' + T(640, 622, 16, '#fff', 'ICD', mid));
    o.push('<rect x="740" y="592" width="220" height="48" rx="24" fill="none" stroke="' + c.ring + '" stroke-width="2"/>' + T(770, 624, 24, c.dim, '−') +
      T(850, 612, 15, c.ink, 'Aiming', mid) + T(850, 630, 15, c.ink, 'Beam', mid) + T(920, 624, 24, c.dim, '+'));
    o.push(T(500, 672, 34, c.acc, 'STANDBY', mid) + T(500, 694, 15, c.ink, 'Check the parameters before pressing STANDBY button.', mid));
    return o.join('') + '</svg>';
  }

  const api = {
    parseVersion, compareVersions, checkVersions, bothDigits, extractVersions, extractLampCounts, combineReadings, combineScored, extractVersionsScored, allFound, lampCountsFromWords, mergeOcr,
    conditions, visibleSteps, lampFlags, toCount, showCount, typeCount,
    buildValues, renderLines, summaryCards, missingLabel, lineFlags, cityFromGeocode, settingsSvg, guiConfirmStepId,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ClarityLogic = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
