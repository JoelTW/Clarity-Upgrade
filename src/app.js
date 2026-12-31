{
  const L = window.ClarityLogic;
  const CONFIG = window.CLARITY_CONFIG;
  const KEY = 'clarity2.job.v1';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const ICON = {
    img: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>',
    cam: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>',
    ok: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>',
    up: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>',
    trash: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6"/></svg>',
    plus: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    pin: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>',
    eye: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>',
    x: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>',
    copy: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
  };

  function fresh() {
    return { step: 'versions', jobName: '', city: '', versions: {}, after: {}, lamps: {}, noErrors: null, uses134A: null, bootOk: null, customer: '',
      wo: {}, checks: {}, comments: {}, ticks: {}, fromPhoto: [], photoConf: {}, lampsToCheck: [] };
  }
  // ---------- saved jobs ----------
  const J = window.ClarityJobs;
  // Right after an update a slow connection can pair this file with an older
  // guard.js that doesn't load workorder.js; the app then runs without the link.
  const W = window.ClarityWorkOrder || { parseLink: () => null, warnings: () => [], renameJob: () => {} };
  const JOBS_KEY = 'clarity2.jobs.v1';
  let storageOk = true; // false once a write fails, so the home screen can say so
  function getRaw() { try { return localStorage.getItem(JOBS_KEY); } catch (e) { return null; } }
  function putRaw(raw) {
    try { localStorage.setItem(JOBS_KEY, raw); storageOk = true; return true; } catch (e) { storageOk = false; return false; }
  }
  // Every write re-reads storage first (jobs.js), so jobs saved in another tab survive.
  function writeJob(rec) { jobs = putRaw(J.saveJob(getRaw(), rec)) ? J.parseJobs(getRaw()) : J.upsertJob(jobs, rec); }
  function dropJob(id) { jobs = putRaw(J.removeJob(getRaw(), id)) ? J.parseJobs(getRaw()) : jobs.filter((j) => j.id !== id); }
  function readJobs() {
    // Carry over the single job saved by the first version of the app; the old
    // key is removed only once the job is safely stored under the new one.
    try {
      const rawOld = localStorage.getItem(KEY);
      if (rawOld != null) {
        const rec = J.migrateLegacy(rawOld, fresh(), Date.now(), newId);
        if (!rec || putRaw(J.saveJob(getRaw(), rec))) localStorage.removeItem(KEY);
      }
    } catch (e) { /* storage unavailable */ }
    const all = J.parseJobs(getRaw());
    const keep = J.pruneJobs(all, Date.now()).filter((j) => !J.isBlank(Object.assign(fresh(), j.state), fresh()));
    if (keep.length !== all.length) putRaw(JSON.stringify(keep));
    return keep;
  }
  function newId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  let jobs = readJobs();
  let job = null; // the open job record, or null on the home screen
  let state = fresh();
  let detailsOpen = false; // the Job details screen is showing over the open job
  let ocrOk = null; // null = still checking, true/false once known
  function save() {
    if (!job) return;
    job = Object.assign({}, job, { updatedAt: Date.now(), state });
    writeJob(job);
  }
  // Another tab changed the saved jobs: refresh the list if it is showing.
  window.addEventListener('storage', (e) => {
    if (e.key !== JOBS_KEY) return;
    jobs = J.parseJobs(getRaw());
    if (!job) render(); else catchUp();
  });
  // The open job was worked on in another tab (each tap on the Salesforce link can
  // open one): take over the newer copy, so typing here doesn't undo it.
  function catchUp() {
    const rec = job && storageOk && J.parseJobs(getRaw()).find((j) => j.id === job.id);
    if (!rec || rec.updatedAt <= job.updatedAt) return;
    job = rec;
    state = Object.assign(fresh(), rec.state);
    detailsOpen = false;
    render();
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) catchUp(); });
  function openJob(rec) {
    job = rec;
    detailsOpen = false;
    state = Object.assign(fresh(), rec.state);
    render();
    window.scrollTo(0, 0);
  }
  function startJob() {
    const now = Date.now();
    openJob({ id: newId(), startedAt: now, updatedAt: now, done: false, state: fresh() });
  }
  // A link from a Salesforce work order: go back to its saved job, or start one,
  // and fill in the blanks. The details then leave the address bar.
  function openFromLink() {
    const link = W.parseLink(location.hash);
    if (!link) return false;
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* not allowed here */ }
    if (!$('viewer').hidden) closeViewer();
    if (job && J.isBlank(state, fresh())) dropJob(job.id);
    if (storageOk) jobs = J.parseJobs(getRaw());
    const now = Date.now();
    const rec = W.findJob(jobs, link) || { id: newId(), startedAt: now, updatedAt: now, done: false, state: fresh() };
    openJob(Object.assign({}, rec, { state: W.fillBlanks(rec.state, link) }));
    save();
    $('main').focus({ preventScroll: true });
    return true;
  }
  function goHome() {
    if (job && J.isBlank(state, fresh())) dropJob(job.id);
    else if (storageOk) jobs = J.parseJobs(getRaw());
    job = null;
    render();
    window.scrollTo(0, 0);
  }
  function finishJob(then) {
    state.step = 'summary';
    job = Object.assign({}, job, { done: true });
    save();
    if (then === 'another') startJob(); else goHome();
  }

  const steps = () => L.visibleSteps(CONFIG, state);
  // Components without a usable version yet: blank, unreadable, or one digit
  // after the dot.
  function unfilled() {
    const status = L.checkVersions(state.versions, CONFIG.components);
    return CONFIG.components.filter((c) => status[c.id] !== 'ok' && status[c.id] !== 'low');
  }
  function current() {
    const list = steps();
    // Which upgrade steps apply isn't known until every version is filled in, so a
    // job can't be past the first step (Version check) before then.
    if (unfilled().length) state.step = list[0].id;
    let i = list.findIndex((s) => s.id === state.step);
    if (i < 0) { i = 0; state.step = list[0].id; }
    return { list, i, step: list[i] };
  }

  // ---------- step bodies ----------
  function badgeHtml(status) {
    if (status === 'ok') return '<span class="badge ok">' + ICON.ok + 'Current</span>';
    if (status === 'low') return '<span class="badge low">' + ICON.up + 'Upgrade</span>';
    if (status === 'digits') return '<span class="badge low">Both digits</span>';
    if (status === 'invalid') return '<span class="badge invalid">Check value</span>';
    return '';
  }

  // Under a version's name: its minimum, or what to type when "1.2" is unclear.
  function versionHint(c, value) {
    const readings = L.bothDigits(value);
    return readings ? 'Enter ' + readings.join(' or ') : 'min ' + c.min;
  }

  // Every value read from a photo asks for a check; a low reader score asks louder.
  const LOW_CONFIDENCE = 80;
  function photoTag(id) {
    if (state.lampsToCheck.includes(id)) return '<span class="tag low" id="tag-' + id + '">Experimental: check it</span>';
    const c = state.photoConf[id];
    return c != null && c < LOW_CONFIDENCE
      ? '<span class="tag low" id="tag-' + id + '">Low confidence, check carefully</span>'
      : '<span class="tag" id="tag-' + id + '">From photo, check</span>';
  }

  // Lamp counts read from a photo are experimental: the notes wait until the
  // tech ticks that they checked the number against the screen (or types it).
  function lampConfirm(id) {
    if (!state.lampsToCheck.includes(id)) return '';
    return '<label class="confirm small"><input type="checkbox" data-lampcheck="' + id + '"><span>I checked this against the screen</span></label>';
  }

  function versionRow(c, value, prefix, status) {
    const id = prefix + c.id;
    const photo = prefix === 'v-' && state.fromPhoto.includes(c.id);
    return '<div class="vrow">' +
      '<div class="vlabel"><label for="' + id + '">' + esc(c.label) + '</label>' +
      '<span class="muted"><span id="m-' + id + '">' + esc(versionHint(c, value)) + '</span>' + (photo ? ' · ' + photoTag(c.id) : '') + '</span></div>' +
      '<input type="text" inputmode="decimal" autocomplete="off" class="vinput" id="' + id + '" aria-describedby="m-' + id + '" data-field="' + prefix + c.id + '" value="' + esc(value) + '">' +
      '<div class="badge-slot" id="b-' + id + '">' + badgeHtml(status) + '</div></div>';
  }

  // Optional job name and city (Step 1 only); the pin fills City from the phone's location.
  const pinBtn = () => '<button type="button" class="jd-loc" id="locateBtn" aria-label="Use my location" title="Use my location">' + ICON.pin + '</button>';
  const pinStatus = () => '<span class="jd-status" id="locateStatus" role="status"></span>';
  const townList = () => '<div class="towns" id="cityList" role="group" aria-label="Towns to pick from" hidden></div><span class="sr" id="cityCount" role="status"></span>';
  function jobDetailsHtml() {
    return '<div class="jd">' +
      '<label class="jd-f"><span class="sr">Job name, optional</span><input type="text" id="jobName" data-field="jobName" autocomplete="off" placeholder="Job name (optional)" value="' + esc(state.jobName) + '"></label>' +
      '<label class="jd-f jd-city"><span class="sr">City, optional</span><input type="text" id="jobCity" data-field="city" autocomplete="off" placeholder="City (optional)" value="' + esc(state.city) + '">' +
      pinBtn() + '</label>' + pinStatus() + townList() + '</div>';
  }

  const detailsBtn = () => '<button type="button" class="eye-btn" id="openDetails" aria-label="Job details" title="Job details">' + ICON.eye + '</button>';
  // The work order card under each step's title, when there are details to show.
  // On Step 1 it takes the place of the Job name and City boxes.
  function woLineHtml() {
    const wo = state.wo || {}, t = (v) => String(v || '').trim();
    const number = t(wo.number), serial = t(wo.serial) && 'S/N ' + t(wo.serial);
    if (!number && !serial) return '';
    const name = t(state.jobName) === number ? '' : t(state.jobName);
    const rest = [name, t(state.city), number && serial].filter(Boolean).join(' · ');
    return '<div class="wo-line"><span class="wo-text"><strong>' + esc(number ? 'Work order ' + number : serial) + '</strong>' +
      (rest ? '<span>' + esc(rest) + '</span>' : '') + pinStatus() + '</span>' + detailsBtn() + '</div>';
  }
  // A wrong product or type warns; it never blocks.
  function woWarnHtml() {
    const list = W.warnings(state, CONFIG);
    return list.length ? '<div class="notice" id="woWarn" role="status"><div><strong>Check the work order</strong> ' +
      list.map(esc).join(' ') + ' You can still continue.</div></div>' : '';
  }
  const DETAILS = [
    ['jobName', 'Job name', (s) => s.jobName],
    ['woNumber', 'Work order number', (s) => s.wo.number],
    ['woType', 'Work order type', (s) => s.wo.type],
    ['city', 'City', (s) => s.city],
    ['woSerial', 'Serial number', (s) => s.wo.serial],
    ['woProduct', 'Product', (s) => s.wo.product],
  ];
  let shownWarn = '', numberWas = '', heldStatus = '';
  function renderDetails() {
    if ($('closeDetails')) return; // already showing: a photo finishing must not interrupt typing
    document.body.classList.remove('home');
    document.body.classList.add('details');
    numberWas = state.wo.number || '';
    shownWarn = woWarnHtml();
    $('main').innerHTML = '<div><h1>Job details</h1><p class="intro">Saved on this device only. Changes here do not change Salesforce.</p></div>' +
      '<div id="woWarnSlot">' + shownWarn + '</div>' +
      '<section class="card">' + DETAILS.map(([id, label, get]) =>
        '<div class="field"><label class="label" for="' + id + '">' + label + '</label>' +
        '<div class="jd-f' + (id === 'city' ? ' jd-city' : '') + '"><input type="text" id="' + id + '" data-field="' + id + '" autocomplete="off" value="' + esc(get(state)) + '">' +
        (id === 'city' ? pinBtn() + '</div>' + pinStatus() + townList() : '</div>') + '</div>').join('') + '</section>' +
      '<p class="credit">Town names: <a href="https://www.geonames.org" target="_blank" rel="noopener noreferrer">GeoNames</a>, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a></p>' +
      '<div class="row-end"><button type="button" class="btn primary" id="closeDetails">Done</button></div>';
  }
  function showDetails(open) {
    detailsOpen = open;
    render(open ? null : 'openDetails');
    if (!open && heldStatus) setScanStatus(heldStatus);
    heldStatus = '';
    window.scrollTo(0, 0);
    if (open) $('main').focus({ preventScroll: true });
  }

  function captureHead() {
    if (photos[job.id]) {
      return '<button type="button" class="capture-photo" data-viewphoto="1"><img src="' + photos[job.id] + '" alt="Your photo of the Service screen">' +
        '<span><span class="capture-title">Version screen photo</span><span class="capture-sub" style="display:block">Tap to view</span></span></button>';
    }
    return '<div class="capture-intro"><div class="capture-icon">' + ICON.cam + '</div><div><div class="capture-title">Capture version screen</div>' +
      '<div class="capture-sub">Scan the screen to fill in versions and lamp counts.</div></div></div>';
  }

  function versionsBody() {
    const status = L.checkVersions(state.versions, CONFIG.components);
    const ocr = ocrOk === false ? ' hidden' : '';
    return '<section class="card" id="versionsCard"><h2>Versions</h2><p class="hold" id="versionsHold" tabindex="-1" hidden></p>' +
      '<div class="capture-box"' + ocr + '><div id="captureHead">' + captureHead() + '</div>' +
      '<div class="capture-actions">' +
      '<label class="btn primary" for="scanFile" id="scanLabel">' + ICON.cam + (photos[job.id] ? 'Retake photo' : 'Take photo') + '</label>' +
      '<label class="btn outline" for="pickFile" id="pickLabel">' + ICON.img + 'Choose photo</label></div>' +
      '<input type="file" id="scanFile" accept="image/*" capture="environment" hidden>' +
      '<input type="file" id="pickFile" accept="image/*" hidden>' +
      '<span class="status" id="scanStatus" role="status"></span></div>' +
      '<div>' + CONFIG.components.map((c) => versionRow(c, state.versions[c.id], 'v-', status[c.id])).join('') + '</div>' +
      '</section>' +
      '<section class="card"><h2>Lamp counts</h2>' + viewPhotoBtn('View photo to read the counts') + '<div class="grid2">' +
      '<div><label for="l1064">1064 nm</label>' + (state.fromPhoto.includes('l1064') ? photoTag('l1064') : '') + '<input type="text" inputmode="numeric" id="l1064" data-field="lamp-l1064" value="' + esc(L.showCount(state.lamps.l1064)) + '">' + lampConfirm('l1064') + '</div>' +
      '<div><label for="l755">755 nm</label>' + (state.fromPhoto.includes('l755') ? photoTag('l755') : '') + '<input type="text" inputmode="numeric" id="l755" data-field="lamp-l755" value="' + esc(L.showCount(state.lamps.l755)) + '">' + lampConfirm('l755') + '</div>' +
      '</div></section><div id="callout"></div>';
  }

  function calloutHtml() {
    const status = L.checkVersions(state.versions, CONFIG.components);
    const low = CONFIG.components.filter((c) => status[c.id] === 'low').map((c) => c.label);
    if (!low.length) return '';
    return '<div class="notice" role="status"><div><strong>' + low.length + (low.length > 1 ? ' components require' : ' component requires') + ' an upgrade</strong>' +
      esc(low.join(' and ')) + (low.length > 1 ? ' are' : ' is') + ' below minimum. ' +
      (low.length > 1 ? 'Their upgrade steps have' : 'Its upgrade step has') + ' been added.</div></div>';
  }

  // Low components with their target version; ticking one confirms the system
  // page now shows that version (recorded as the after-upgrade version).
  function afterBody(kind) {
    const status = L.checkVersions(state.versions, CONFIG.components);
    const comps = CONFIG.components.filter((c) => c.kind === kind && status[c.id] === 'low');
    let html = '<section class="card"><h2>Confirm new versions</h2><div>' +
      comps.map((c) =>
        '<label class="confirm"><input type="checkbox" data-confirm="' + c.id + '"' + (state.after[c.id] === c.min ? ' checked' : '') + '>' +
        '<span>' + esc(c.label) + ' now shows <strong>' + esc(c.min) + '</strong> <span class="muted">(was ' + esc(state.versions[c.id]) + ')</span></span></label>').join('') + '</div>';
    if (kind === 'fw') html += '<p class="muted">Also check: No errors are shown on the system page.</p>';
    return html + '</section>';
  }

  // Pass/Fail (check) or Yes/No (question): two buttons, nothing chosen on a new
  // job, a second tap clears; No/Fail opens the required details box below.
  function questionHtml(item) {
    const v = state[item.key];
    return '<section class="card"><span class="q" id="q-' + item.key + '">' + esc(item.text) + '</span>' +
      '<div class="choice" role="group" aria-labelledby="q-' + item.key + '">' +
      '<button type="button" id="' + item.key + '-yes" data-answer="' + item.key + '" data-value="yes" aria-pressed="' + (v === true) + '">Yes</button>' +
      '<button type="button" id="' + item.key + '-no" data-answer="' + item.key + '" data-value="no" aria-pressed="' + (v === false) + '">No</button>' +
      '</div>' +
      (item.commentOn === 'no' && v === false
        ? (item.help ? '<div class="notice">' + esc(item.help) + '</div>' : '') +
          '<div class="fail-box"><label for="cm-' + item.commentKey + '">' + esc(item.commentLabel) + '</label>' +
          '<textarea id="cm-' + item.commentKey + '" data-field="comment-' + item.commentKey + '">' + esc(state.comments[item.commentKey]) + '</textarea></div>'
        : '') +
      '</section>';
  }
  function checkHtml(item) {
    const v = state.checks[item.key];
    return '<section class="card"><span class="q" id="c-' + item.key + '">' + esc(item.text) + '</span>' +
      '<div class="choice" role="group" aria-labelledby="c-' + item.key + '">' +
      '<button type="button" class="pass" id="' + item.key + '-pass" data-check="' + item.key + '" data-value="pass" aria-pressed="' + (v === 'pass') + '">' + ICON.ok + 'Pass</button>' +
      '<button type="button" class="fail" id="' + item.key + '-fail" data-check="' + item.key + '" data-value="fail" aria-pressed="' + (v === 'fail') + '">' + ICON.x + 'Fail</button>' +
      '</div>' +
      (v === 'fail' ? '<div class="fail-box"><label for="cm-' + item.key + '">What happened? (required for the note)</label>' +
        '<textarea id="cm-' + item.key + '" data-field="comment-' + item.key + '">' + esc(state.comments[item.key]) + '</textarea></div>' : '') +
      '</section>';
  }
  // Tapping a row (or its number button) shows that row on the treatment screen.
  function tableHtml(item) {
    const rowBtn = (r, k) => {
      if (!item.wl) return String(k + 1);
      const src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(L.settingsSvg({ wl: item.wl, spot: item.spot, pw: r[0], fl: r[1], rate: r[2] }));
      return '<button type="button" class="row-btn" data-view="' + esc(src) + '" data-cap="' + esc(item.title + ' row ' + (k + 1)) + '"' +
        ' aria-label="Show row ' + (k + 1) + ' on the treatment screen">' + (k + 1) + '</button>';
    };
    return '<section class="card"><h2>' + esc(item.title) + '</h2><p class="muted">' + esc(item.setup) + (item.wl ? ' Tap a row to see it on the treatment screen.' : '') + '</p>' +
      '<table class="ref-table"><thead><tr><th>#</th>' + item.columns.map((c) => '<th>' + esc(c) + '</th>').join('') + '</tr></thead><tbody>' +
      item.rows.map((r, k) => '<tr' + (item.wl ? ' data-row="' + k + '"' : '') + '><td>' + rowBtn(r, k) + '</td>' + r.map((v) => '<td>' + esc(v) + '</td>').join('') + '</tr>').join('') +
      '</tbody></table></section>';
  }
  function settingsHtml(item) {
    const label = 'Treatment screen: ' + (item.wl === '1064' ? 'YAG 1064 nm' : 'Alex 755 nm') + ', pulse width ' + item.pw + ' ms, fluence ' + item.fl +
      ' J/cm², pulse rate ' + item.rate + (item.rate === 'Single' ? '' : ' Hz') + ', spot size ' + item.spot + ' mm' +
      (item.icd ? ', ICD pre ' + item.icd.pre + ', delay ' + item.icd.delay + ', post ' + item.icd.post + ' ms' : '') + '.';
    return '<section class="card settings-card"><div role="img" aria-label="' + esc(label) + '">' + L.settingsSvg(item) + '</div></section>';
  }
  function instructionHtml(item, n) {
    const img = item.img ? esc(item.img) : '';
    return '<li><span class="step-n">' + n + '</span><span class="step-text"><span>' + esc(item.text) + '</span>' +
      (img ? '<button type="button" class="view-btn" data-view="' + img + '" data-cap="' + esc(item.text) + '">' + ICON.img + 'View image</button>' : '') +
      '</span></li>';
  }

  // Runs of guidance lines become one numbered list card; numbers run on
  // through the step, counting only the lines shown.
  function itemsBody(step) {
    if (!step.items.length) return '';
    let html = '', run = [], n = 0, title = '';
    const flush = () => { if (run.length) html += '<section class="card">' + title + '<ol class="steps">' + run.join('') + '</ol></section>'; run = []; title = ''; };
    for (const it of step.items) {
      if (it.type === 'tick') { run.push(instructionHtml(it, ++n)); continue; }
      flush();
      if (it.type === 'heading') {
        if (it.sub) title = '<h3 class="card-title">' + esc(it.text) + '</h3>';
        else html += '<div class="items-head"><h2>' + esc(it.text) + '</h2>' + (it.note ? '<p class="intro">' + esc(it.note) + '</p>' : '') + '</div>';
        continue;
      }
      html += it.type === 'question' ? questionHtml(it) : it.type === 'check' ? checkHtml(it) : it.type === 'table' ? tableHtml(it) : it.type === 'settings' ? settingsHtml(it) : it.type === 'guiConfirm' && step.id === L.guiConfirmStepId(CONFIG, state) ? afterBody('gui') : '';
    }
    flush();
    return '<div class="items">' + html + '</div>';
  }

  function summaryBody() {
    const cards = L.summaryCards(state, CONFIG);
    const over = L.lampFlags(state.lamps, CONFIG.lampThresholds);
    return '<section class="card"><label class="q" for="customer">Customer contact name</label>' +
      '<input type="text" id="customer" autocomplete="off" data-field="customer" value="' + esc(state.customer) + '"></section>' +
      (over.length ? '<div class="notice"><div><strong>Lamp count over 900,000</strong>Copy the chatter post below into the Work Order chatter, and tell the customer what is on the last card.</div></div>' : '') +
      verifyFailedHtml() +
      '<div id="cards">' + cardsHtml(cards) + '</div>' +
      '<details class="card"><summary class="q">FAQ\'s</summary><dl class="faq">' +
      (CONFIG.customerQuestions || []).map((x) => '<dt>' + esc(x.q) + '</dt><dd>' + esc(x.a) + '</dd>').join('') +
      '</dl></details>' +
      '<div class="row-end"><button type="button" class="btn outline" id="saveHome">Save and go to my jobs</button>' +
      '<button type="button" class="btn primary" id="saveAnother">Save and add another</button></div>';
  }

  // Red banner when a user verification failed, with what the tech wrote.
  function verifyFailedHtml() {
    const rows = [['verify1064', '1064 nm'], ['verify755', '755 nm']].filter(([k]) => state.checks[k] === 'fail')
      .map(([k, label]) => '<span style="display:block">' + label + ': ' + esc((state.comments[k] || '').trim() || 'No details entered.') + '</span>');
    return rows.length ? '<div class="notice red" id="verifyFailed" role="status"><div><strong>Verification failed</strong>' + rows.join('') + '</div></div>' : '';
  }

  // The long FE Resolution note scrolls inside a box as tall as FE Update's.
  const SCROLL_NOTES = ['feResolution'];
  function sizeNotes() {
    const u = $('note-feUpdate');
    for (const id of SCROLL_NOTES) if ($('note-' + id) && u) $('note-' + id).style.setProperty('--uh', u.offsetHeight + 'px');
  }

  function cardsHtml(cards) {
    return cards.map((c) =>
      '<section class="card"><div class="note-head"><div><div class="note-title">' + esc(c.title) + '</div>' +
      '<div class="muted">' + esc(c.where) + '</div></div>' +
      (c.blocked ? '' : '<button type="button" class="btn primary small row" data-copy="' + esc(c.id) + '">' + ICON.copy + '<span>Copy</span></button>') +
      '</div>' +
      (c.blocked ? '<p class="muted">Still needed before this can be copied:</p><ul class="missing">' +
        c.missing.map((k) => '<li>' + esc(L.missingLabel(k)) + '</li>').join('') + '</ul>' : '') +
      '<pre class="note' + (SCROLL_NOTES.includes(c.id) ? ' out-text scroll" tabindex="0' : '') + '" id="note-' + esc(c.id) + '">' + esc(c.text) + '</pre>' +
      '<p class="muted" id="hint-' + esc(c.id) + '" hidden>Copy was blocked here. The text is selected: press and hold it, then choose Copy.</p>' +
      '</section>').join('');
  }

  // ---------- home ----------
  function jobStatus(rec) {
    if (rec.done) {
      const open = L.summaryCards(Object.assign(fresh(), rec.state), CONFIG).filter((c) => c.blocked).length;
      return open ? '<span class="pill neutral">Done · ' + open + ' note' + (open > 1 ? 's' : '') + ' incomplete</span>'
        : '<span class="pill ok">' + ICON.ok + 'Done</span>';
    }
    const st = Object.assign(fresh(), rec.state);
    const list = L.visibleSteps(CONFIG, st);
    const i = Math.max(0, list.findIndex((x) => x.id === st.step));
    return '<span class="pill neutral">Draft · step ' + (i + 1) + ' of ' + list.length + '</span>';
  }
  function jobGrid(rec) {
    const v = rec.state.versions || {};
    return '<span class="job-grid">' + CONFIG.components.map((c) =>
      '<span><small>' + esc(c.short) + '</small><strong>' + esc((v[c.id] || '').trim() || '—') + '</strong></span>').join('') + '</span>';
  }
  function jobCard(r) {
    const m = J.jobMeta(r);
    const sub = m.name || m.city || m.serial ? '<span class="job-sub">' + (m.name ? '<span>' + esc(m.name) + '</span>' : '') +
      (m.city ? '<span>' + ICON.pin + esc(m.city) + '</span>' : '') + (m.serial ? '<span>S/N ' + esc(m.serial) + '</span>' : '') + '</span>' : '';
    return '<li class="job-card"><button type="button" class="job-open job" data-open="' + esc(r.id) + '">' +
      '<span class="job-head"><span><span class="job-title">' + esc(J.jobTitle(r)) + '</span>' + sub + '</span>' + jobStatus(r) + '</span>' +
      jobGrid(r) + '</button>' +
      '<button type="button" class="job-del" data-delete="' + esc(r.id) + '" aria-label="Delete the job from ' + esc(J.jobTitle(r)) + '">' + ICON.trash + '</button></li>';
  }
  // Delete with a short Undo instead of an "are you sure?" dialog.
  let undoRec = null, undoTimer = null;
  function deleteJob(id) {
    const rec = jobs.find((j) => j.id === id);
    if (!rec) return;
    dropJob(id);
    undoRec = rec;
    clearTimeout(undoTimer);
    undoTimer = setTimeout(() => { undoRec = null; if (!job) render(); }, 8000);
    render();
    if ($('undoDelete')) $('undoDelete').focus();
  }
  function undoDelete() {
    if (!undoRec) return;
    writeJob(undoRec);
    undoRec = null;
    clearTimeout(undoTimer);
    render();
  }

  function renderHome() {
    document.body.classList.add('home');
    $('stepCount').textContent = '';
    $('stepTitle').textContent = '';
    $('navList').innerHTML = '';
    const list = J.sortJobs(jobs);
    $('main').innerHTML = '<div><h1>My upgrades</h1><p class="intro">Drafts save as you go. Jobs are kept on this device for ' + J.MAX_AGE_DAYS + ' days.</p></div>' +
      (storageOk ? '' : '<div class="notice">This browser is not letting the app save, so jobs will be lost when you close it. Turn off private browsing, or free up space.</div>') +
      '<button type="button" class="btn primary home-start" id="startJob">' + ICON.plus + 'Start a new upgrade</button>' +
      '<section class="recent"><h2>Recent</h2>' + (list.length
        ? '<ul class="jobs">' + list.map(jobCard).join('') + '</ul>'
        : '<div class="card empty-jobs">No saved upgrades yet.</div>') + '</section>' +
      (undoRec ? '<div class="undo" role="status"><span>Job deleted.</span><button type="button" class="link-btn" id="undoDelete">Undo</button></div>' : '');
  }

  // ---------- render ----------
  function render(focusId) {
    if (job && detailsOpen) { renderDetails(); return; }
    document.body.classList.remove('details');
    if (!job) { renderHome(); return; }
    document.body.classList.remove('home');
    const { list, i, step } = current();
    $('stepCount').textContent = 'Step ' + (i + 1) + ' of ' + list.length;
    $('stepTitle').textContent = step.title;
    $('barFill').style.width = Math.round(((i + 1) / list.length) * 100) + '%';
    $('navList').innerHTML = list.map((s, k) =>
      '<li class="' + (k < i ? 'past' : k === i ? 'here' : '') + '"' + (k === i ? ' aria-current="step"' : '') + '>' +
      '<span class="dot">' + (k < i ? '✓' : k + 1) + '</span>' + esc(s.title) + '</li>').join('');

    // Without a work order line, Step 1's title carries the way into Job details.
    const line = woLineHtml(), eye = !line && i === 0;
    let body = '<div' + (eye ? ' class="with-eye"' : '') + '>' + (eye ? detailsBtn() : '') + '<h1>' + esc(step.title) + '</h1>' + (step.intro ? '<p class="intro">' + esc(step.intro) + '</p>' : '') + '</div>' +
      line + (i === 0 || step.capture === 'summary' ? woWarnHtml() : '');
    if (step.capture === 'versions') body += (line ? '' : jobDetailsHtml()) + itemsBody(step) + versionsBody();
    else if (step.capture === 'summary') body += summaryBody();
    else {
      body += itemsBody(step);
      if (step.capture === 'after:fw') body += afterBody('fw');
    }
    $('main').innerHTML = body;
    if (step.capture === 'summary') sizeNotes();
    if (step.capture === 'versions') {
      $('callout').innerHTML = calloutHtml();
      showHold();
      if (ocrOk === false) $('scanStatus').hidden = true;
      if (ocrOk && window.ClarityOCR.warmUp) window.ClarityOCR.warmUp();
    }

    $('backBtn').disabled = i === 0;
    $('backBtn').style.display = i === 0 ? 'none' : '';
    const next = list[i + 1];
    $('nextBtn').textContent = next ? 'Next: ' + next.title : 'Done';
    $('nextBtn').hidden = !next;
    if (focusId && $(focusId)) $(focusId).focus();
  }

  // Next was tapped with versions still to fill in: the Versions card gets a
  // colored border and a message, until they are all in.
  let heldJob = null;
  function showHold() {
    const card = $('versionsCard');
    if (!card) return;
    const left = unfilled();
    if (!left.length) heldJob = null;
    const held = heldJob === job.id;
    card.classList.toggle('held', held);
    $('versionsHold').hidden = !held;
    $('versionsHold').textContent = held ? 'To continue, fill in: ' + left.map((c) => c.label).join(', ') + '.' : '';
    for (const c of CONFIG.components) $('v-' + c.id).setAttribute('aria-invalid', held && left.includes(c));
  }
  function holdOnVersions() {
    heldJob = job.id;
    showHold();
    $('versionsHold').focus({ preventScroll: true });
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    $('versionsCard').scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
  }

  function go(delta) {
    if (unfilled().length) { holdOnVersions(); return; }
    const { list, i } = current();
    const j = Math.max(0, Math.min(list.length - 1, i + delta));
    state.step = list[j].id;
    save();
    render();
    window.scrollTo(0, 0);
    $('main').focus({ preventScroll: true });
  }

  // Update badges and the callout without rebuilding inputs (keeps focus and caret).
  function refreshLive() {
    const vs = L.checkVersions(state.versions, CONFIG.components);
    const as = L.checkVersions(state.after, CONFIG.components);
    for (const c of CONFIG.components) {
      if ($('b-v-' + c.id)) $('b-v-' + c.id).innerHTML = badgeHtml(vs[c.id]);
      if ($('m-v-' + c.id)) $('m-v-' + c.id).textContent = versionHint(c, state.versions[c.id]);
      if ($('b-a-' + c.id)) $('b-a-' + c.id).innerHTML = badgeHtml(as[c.id]);
    }
    if ($('callout')) $('callout').innerHTML = calloutHtml();
    showHold();
    const { list, i } = current();
    $('stepCount').textContent = 'Step ' + (i + 1) + ' of ' + list.length;
    $('barFill').style.width = Math.round(((i + 1) / list.length) * 100) + '%';
    const next = list[i + 1];
    $('nextBtn').textContent = next ? 'Next: ' + next.title : 'Done';
  }

  // ---------- photo ----------
  function applyFound(found, lampsFound, conf) {
    const r = L.mergeOcr(state.versions, found, state.fromPhoto);
    state.versions = r.values;
    for (const id of r.filledIds) state.photoConf[id] = conf[id];
    const lr = L.mergeOcr(state.lamps, lampsFound, state.fromPhoto);
    state.lamps = lr.values;
    state.lampsToCheck = Array.from(new Set(state.lampsToCheck.concat(lr.filledIds)));
    state.fromPhoto = Array.from(new Set(state.fromPhoto.concat(r.filledIds, lr.filledIds)));
    save();
    render();
    const n = Object.keys(found).length;
    const nl = Object.keys(lampsFound).length;
    const kept = (n - r.filledIds.length) + (nl - lr.filledIds.length);
    const parts = [];
    if (n) parts.push(n + ' of ' + CONFIG.components.length + ' versions');
    if (nl) parts.push(nl + ' of 2 lamp counts');
    setScanStatus(parts.length === 0
      ? 'No versions or lamp counts found. Type them in, or try a sharper photo.'
      : 'Found ' + parts.join(' and ') + '.' + (kept ? ' Kept ' + kept + ' you had typed.' : '') + ' Check each one.');
  }
  // The last scanned photo per job, for "View photo". Kept in memory only:
  // photos are several MB and are not saved with the job.
  const photos = {};
  function setPhoto(jobId, file) {
    if (photos[jobId]) URL.revokeObjectURL(photos[jobId]);
    photos[jobId] = URL.createObjectURL(file);
    document.querySelectorAll('[data-viewphoto]').forEach((b) => { b.hidden = false; });
    if ($('captureHead') && job && job.id === jobId) $('captureHead').innerHTML = captureHead();
  }
  function viewPhotoBtn(label) {
    return '<button type="button" class="btn outline small row" data-viewphoto="1"' + (photos[job.id] ? '' : ' hidden') + '>' + ICON.img + esc(label) + '</button>';
  }
  // While Job details covers the step, the latest message waits until it closes.
  function setScanStatus(msg) { if ($('scanStatus')) $('scanStatus').textContent = msg; else if (detailsOpen) heldStatus = msg; }

  async function onScan(file) {
    if (!window.ClarityOCR) { setScanStatus('Photo reading is not available here. Type the versions in.'); return; }
    // The photo belongs to the job that was open when it was taken; if the tech
    // has moved on by the time reading finishes, the result is dropped.
    const startedIn = job && job.id;
    const here = () => job && job.id === startedIn;
    setPhoto(startedIn, file);
    // The reader's result depends on the photo's size (a line it misses at one
    // size it reads at another): read at 1600 px first, and only if a version
    // is missing try other sizes and combine.
    const readings = [], lampReadings = [];
    try {
      for (let k = 0; k < SCAN_SIZES.length; k++) {
        if (!here()) return;
        const pass = k ? ' (another try, ' + (k + 1) + ' of ' + SCAN_SIZES.length + ')' : '';
        setScanStatus('Reading photo…' + pass);
        const img = await shrinkImage(file, SCAN_SIZES[k]);
        const read = await window.ClarityOCR.readImage(img, (msg) => { if (here()) setScanStatus(msg + (/Reading/.test(msg) ? pass : '')); });
        readings.push(L.extractVersionsScored(read.lines, CONFIG.components));
        lampReadings.push(L.extractLampCounts(read.text));
        // Most photos give every version on the first pass; stop there.
        if (L.allFound(L.combineScored(readings).found, CONFIG.components)) break;
      }
    } catch (e) {
      if (here()) setScanStatus('Could not read the photo. Type the versions in.');
      return;
    }
    // Experimental: lamp counts from the yellow digits (Joel is trying it out).
    let lamps = L.combineReadings(lampReadings);
    try {
      if (!here()) return;
      setScanStatus('Reading lamp counts (experimental)…');
      const yellow = L.lampCountsFromWords(await window.ClarityOCR.readYellowDigits(file));
      lamps = Object.assign({}, lamps, yellow.values);
    } catch (e) { /* versions still count */ }
    if (!here()) return;
    const versions = L.combineScored(readings);
    applyFound(versions.found, lamps, versions.conf);
  }
  const SCAN_SIZES = [1600, 2000, 1200];

  // Phone photos are 12+ MP; the reader is much faster on ~2000 px and reads the
  // screen text just as well.
  async function shrinkImage(file, maxSide = 2000) {
    try {
      const bmp = await createImageBitmap(file);
      const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
      if (scale === 1) return file;
      const c = document.createElement('canvas');
      c.width = Math.round(bmp.width * scale);
      c.height = Math.round(bmp.height * scale);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      return await new Promise((res) => c.toBlob((b) => res(b || file), 'image/jpeg', 0.92));
    } catch (e) { return file; }
  }

  // ---------- location and town list ----------
  // The town list is on the device (cities.txt), so the position never leaves
  // it, and only the town the tech picks is kept.
  let towns = null;
  function loadTowns() {
    if (!towns) {
      towns = fetch('cities.txt').then((r) => { if (!r.ok) throw new Error('towns ' + r.status); return r.text(); })
        .then((t) => window.ClarityCities.parse(t));
      towns.catch(() => { towns = null; }); // try again next time
    }
    return towns;
  }
  const cityBox = () => $('jobCity') || $('city');
  const locateStatus = (msg) => { if ($('locateStatus')) $('locateStatus').textContent = msg; };
  function showTowns(labels) {
    const el = $('cityList');
    if (!el) return;
    el.innerHTML = labels.map((t) => '<button type="button" class="town" data-town="' + esc(t) + '">' + esc(t) + '</button>').join('');
    el.hidden = !labels.length;
    $('cityCount').textContent = '';
  }
  async function suggestTowns() {
    locateStatus('');
    const typed = state.city;
    try {
      const list = await loadTowns();
      const box = cityBox();
      if (box && document.activeElement === box && box.value === typed) {
        const found = window.ClarityCities.suggest(list, typed);
        showTowns(found);
        $('cityCount').textContent = found.length ? found.length + (found.length === 1 ? ' town' : ' towns') + ' to pick from. Down arrow to choose.' : '';
      }
    } catch (e) { showTowns([]); } // typing works without suggestions
  }
  function pickTown(label) {
    state.city = label;
    save();
    cityBox().value = label;
    showTowns([]);
    locateStatus('');
    // Back to the pin, not the box, so a phone's keyboard stays away.
    $('locateBtn').focus();
  }
  let locating = 0;
  function locateCity() {
    const startedIn = job && job.id, turn = ++locating;
    const before = state.city; // a city the tech types meanwhile wins
    const mine = () => turn === locating && job && job.id === startedIn;
    const failed = () => { if (mine() && state.city === before) locateStatus("Couldn't find the city. Type it instead."); };
    showTowns([]);
    if (!navigator.geolocation) { failed(); return; }
    locateStatus('Finding closest towns…');
    const list = loadTowns();
    list.catch(() => {}); // handled below, once there is a position
    navigator.geolocation.getCurrentPosition(async (pos) => {
      try {
        const near = window.ClarityCities.nearest(await list, pos.coords.latitude, pos.coords.longitude);
        if (!mine()) return;
        if (state.city !== before) return;
        if (!cityBox()) { locateStatus(''); return; } // Job details was closed: nowhere to pick
        const off = pos.coords.accuracy > 5000 ? 'This device only gave a rough location, within about ' + Math.round(pos.coords.accuracy / 1609) + ' miles. ' : '';
        locateStatus(near.length ? off + 'Closest towns. Pick one:' : 'No US town found nearby. Type the city.');
        showTowns(near.map((t) => t.label));
      } catch (e) { failed(); }
    }, failed, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  }

  // ---------- copy ----------
  async function copyNote(id, btn) {
    const pre = $('note-' + id);
    const text = pre.textContent;
    try {
      await navigator.clipboard.writeText(text);
      btn.querySelector('span').textContent = 'Copied';
      setTimeout(() => { if (btn.isConnected) btn.querySelector('span').textContent = 'Copy'; }, 2000);
    } catch (e) {
      const range = document.createRange();
      range.selectNodeContents(pre);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      $('hint-' + id).hidden = false;
    }
  }

  // ---------- image viewer ----------
  let lastFocus = null;
  function openViewer(src, caption) {
    lastFocus = document.activeElement;
    $('viewerBody').classList.remove('zoomed');
    $('viewerImg').src = src;
    $('viewerImg').alt = caption;
    $('viewerTitle').textContent = caption;
    $('viewerStep').textContent = current().step.title;
    $('viewer').hidden = false;
    $('viewerClose').focus();
  }
  function closeViewer() {
    $('viewer').hidden = true;
    if (lastFocus && lastFocus.isConnected) lastFocus.focus();
  }

  // ---------- feedback ----------
  // The box sits outside #main, so a render behind it never touches the typing.
  const F = window.ClarityFeedback;
  const FEEDBACK_KEY = 'clarity2.feedback.v1'; // the text being typed
  const QUEUE_KEY = 'clarity2.feedback.queue.v1'; // sent by the tech, waiting for a connection
  let about = null; // the facts added to the message, fixed when the box opens: the screen the tech was on
  const feedbackMail = () => F.compose(Object.assign({ text: $('fbText').value }, about));
  const REFUSED = 'The feedback service did not accept this, so it was not sent. Your text is still in the box.';
  const SENDER_KEY = 'clarity2.feedback.sender.v1'; // name and email, so techs type them once
  let refused = false; // the text in the box was refused; true until it changes
  function refreshFeedback(msg) {
    $('fbStatus').textContent = msg || (refused ? REFUSED : waitingNote());
    if (msg) $('fbStatus').scrollIntoView({ block: 'nearest' }); // short screens
  }
  // Titles and numbered lines on the page, which all come from data.js, not the job.
  function sectionsShowing() {
    const at = (el) => { const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom }; };
    // A section ends with its card; a title outside a card runs to the next title.
    const headings = [...document.querySelectorAll('#main h2, #main h3, #main .q, #main .note-title')].map((el, i, all) => {
      const card = el.closest('.card');
      return Object.assign({ text: el.textContent, end: card ? at(card).bottom : all[i + 1] ? at(all[i + 1]).top : Infinity }, at(el));
    });
    const lines = [...document.querySelectorAll('#main .steps > li')].map((el) => Object.assign({ n: el.querySelector('.step-n').textContent }, at(el)));
    return F.showing(headings, lines, document.querySelector('.top').getBoundingClientRect().bottom, document.querySelector('.bottom').getBoundingClientRect().top);
  }
  function openFeedback() {
    let draft = null;
    try { draft = localStorage.getItem(FEEDBACK_KEY); } catch (e) { /* storage unavailable */ }
    if (draft != null) $('fbText').value = draft;
    about = { step: !job ? 'My upgrades' : 'Job details', version: CONFIG.appVersion, device: F.device(navigator.userAgent, navigator.maxTouchPoints) };
    if (job && !detailsOpen) Object.assign(about, { step: current().step.title, count: $('stepCount').textContent, showing: sectionsShowing() });
    loadSender();
    refreshFeedback(sending ? 'Sending…' : '');
    $('feedback').showModal();
    $('fbText').focus();
    sendWaiting();
  }
  function loadSender() {
    try { const raw = localStorage.getItem(SENDER_KEY); if (raw) showSender(raw); } catch (e) { /* unavailable: keep what is typed */ }
  }
  function showSender(raw) {
    let who = null;
    try { who = JSON.parse(raw); } catch (e) { /* damaged */ }
    const text = (v) => (typeof v === 'string' ? v : '');
    $('fbName').value = text(who && who.name);
    $('fbEmail').value = text(who && who.email);
  }
  function saveSender() {
    const who = { name: $('fbName').value.trim(), email: $('fbEmail').value.trim() };
    try { if (who.name || who.email) localStorage.setItem(SENDER_KEY, JSON.stringify(who)); else localStorage.removeItem(SENDER_KEY); } catch (e) { /* stays in the box */ }
  }
  function saveFeedback() {
    refused = false;
    const v = $('fbText').value;
    try { if (v) localStorage.setItem(FEEDBACK_KEY, v); else localStorage.removeItem(FEEDBACK_KEY); } catch (e) { /* stays in the box */ }
    if (!sending) refreshFeedback();
  }
  // True when there is nothing to send yet; the box says so.
  function feedbackBlank() {
    if ($('fbText').value.trim()) return false;
    $('fbText').focus();
    refreshFeedback('Type your feedback first.');
    return true;
  }
  // Every change re-reads storage first, so feedback saved in another tab survives.
  function readQueue() { try { return F.parseQueue(localStorage.getItem(QUEUE_KEY), Date.now()); } catch (e) { return []; } }
  function writeQueue(change) {
    const list = change(readQueue());
    try { if (list.length) localStorage.setItem(QUEUE_KEY, JSON.stringify(list)); else localStorage.removeItem(QUEUE_KEY); return true; } catch (e) { return false; }
  }
  function waitingNote() {
    const n = readQueue().length;
    return n ? (n === 1 ? '1 message is' : n + ' messages are') + ' waiting to be sent. The app will try again later.' : '';
  }
  const post = (data) => F.send(data, window.fetch.bind(window));
  const inFlight = new Set();
  const mayTry = (item, reconnected) => F.due(item, Date.now()) || (reconnected && item.why === 'offline');
  // One try for one saved item: 'sent', 'offline', 'busy' or 'refused', or
  // undefined when this or another tab has it in hand.
  async function trySend(id, reconnected) {
    if (inFlight.has(id)) return undefined;
    inFlight.add(id);
    const run = async (lock) => {
      const item = lock !== null && readQueue().find((x) => x.id === id);
      if (!item || !mayTry(item, reconnected)) return undefined;
      if (navigator.onLine === false) return 'offline'; // nothing left the device, so no wait
      const result = await post(item.payload);
      writeQueue((list) => (result === 'sent' ? list.filter((x) => x.id !== id) : list.map((x) => (x.id === id ? F.failed(x, Date.now(), result) : x))));
      return result;
    };
    try { return navigator.locks ? await navigator.locks.request('clarity2-feedback-' + id, { ifAvailable: true }, run) : await run(); }
    finally { inFlight.delete(id); }
  }
  // Another try for what is waiting, without a tap; an open box says how it went.
  async function sendWaiting(reconnected) {
    const note = waitingNote();
    let sent = false;
    for (const item of readQueue()) {
      if (!mayTry(item, reconnected)) continue;
      const result = await trySend(item.id, reconnected);
      if (result === 'sent') sent = true;
      if (result === 'offline') break; // the rest would wait out the same silence; this one now waits, so they get their turn
    }
    if (note && !sending && $('fbStatus').textContent === note) refreshFeedback(sent && !readQueue().length ? 'Your saved feedback was sent.' : '');
  }
  const KEPT = {
    offline: 'No connection. Your last message is saved on this device, and the app will send it when it is open with a connection.',
    busy: "The feedback service isn't answering. Your last message is saved on this device, and the app will try again.",
  };
  let sending = false;
  function setSending(on) {
    sending = on;
    $('fbSend').textContent = on ? 'Sending…' : 'Send';
    $('fbSend').setAttribute('aria-disabled', on);
  }
  async function sendFeedback() {
    if (sending || feedbackBlank()) return;
    if (!$('fbEmail').checkValidity()) {
      $('fbEmail').focus();
      refreshFeedback('Check the email address, or leave it blank.');
      return;
    }
    const id = newId(), mail = feedbackMail();
    mail.body += '\nRef: ' + id; // a repeat has the same one
    const item = { id, at: Date.now(), payload: F.payload(CONFIG.feedbackKey, mail, $('fbEmail').value, $('fbName').value) };
    const text = $('fbText').value;
    const setBox = (v) => { $('fbText').value = v; saveFeedback(); };
    // Saved before it is sent, so closing the app halfway loses nothing. Where the
    // browser can't save, the text stays in the box until it is really sent.
    const saved = writeQueue((list) => list.concat([item]));
    setSending(true);
    if (saved) setBox('');
    refreshFeedback('Sending…');
    const result = saved ? await trySend(id) : await post(item.payload);
    setSending(false);
    if (result === 'sent') {
      if (!saved && $('fbText').value === text) setBox('');
      refreshFeedback('Sent. Thank you!' + ($('fbText').value.trim() ? ' What is in the box now has not been sent.' : ''));
    } else if (saved && result !== 'refused') {
      refreshFeedback(KEPT[result] || KEPT.offline);
    } else {
      // Back in the box to be changed, above anything typed since.
      if (saved) { writeQueue((list) => list.filter((x) => x.id !== id)); setBox([text, $('fbText').value].filter((t) => t.trim()).join('\n\n')); }
      refused = result === 'refused';
      refreshFeedback(refused ? REFUSED : "This was not sent, and this browser can't save it. Your text is still in the box.");
    }
    sendWaiting();
  }
  // Right after an update a slow connection can pair this file with older ones;
  // the app then runs without the Feedback button (hidden in index.html).
  if (F && CONFIG.feedbackKey && $('feedbackBtn') && $('fbName')) wireFeedback();
  function wireFeedback() {
    $('feedbackBtn').hidden = false;
    $('feedbackBtn').addEventListener('click', openFeedback);
    $('fbText').addEventListener('input', saveFeedback);
    for (const id of ['fbName', 'fbEmail']) $(id).addEventListener('input', saveSender);
    $('fbSend').addEventListener('click', sendFeedback);
    $('fbClear').addEventListener('click', () => { $('fbText').value = ''; saveFeedback(); $('fbText').focus(); });
    $('fbClose').addEventListener('click', () => $('feedback').close());
    // Changed or emptied in another tab: this one must not send, or save, the old ones.
    window.addEventListener('storage', (e) => { if (e.key === SENDER_KEY) showSender(e.newValue); });
    writeQueue((list) => list); // deletes month-old ones
    const retry = () => { if (!document.hidden) sendWaiting(); };
    window.addEventListener('online', () => sendWaiting(true));
    document.addEventListener('visibilitychange', retry);
    setInterval(retry, 60 * 1000);
    retry();
  }

  // ---------- events ----------
  function commaBox(el, forward) {
    const typed = L.typeCount(el.value, el.selectionStart, forward);
    if (typed.value === el.value && typed.caret === el.selectionStart) return;
    el.value = typed.value;
    el.setSelectionRange(typed.caret, typed.caret);
  }
  $('main').addEventListener('compositionend', (e) => {
    if ((e.target.dataset.field || '').startsWith('lamp-')) commaBox(e.target);
  });
  $('main').addEventListener('input', (e) => {
    const f = e.target.dataset.field;
    if (!f) return;
    const v = e.target.value;
    if (f.startsWith('v-')) {
      const id = f.slice(2);
      state.versions[id] = v;
      state.fromPhoto = state.fromPhoto.filter((x) => x !== id);
      const tag = $('tag-' + id);
      if (tag) tag.remove();
    } else if (f.startsWith('a-')) state.after[f.slice(2)] = v;
    else if (f.startsWith('lamp-')) {
      const id = f.slice(5);
      // Rewriting the box while a phone keyboard is still composing repeats
      // digits; compositionend below adds the commas then.
      if (!e.isComposing) commaBox(e.target, e.inputType === 'deleteContentForward');
      const digits = v.replace(/\D/g, '');
      // A stray key or a deleted comma is not the tech changing the count, so a
      // count from a photo still needs its "I checked this" tick.
      if (digits === String(state.lamps[id] || '').replace(/[\s,]/g, '')) return;
      state.lamps[id] = digits;
      state.fromPhoto = state.fromPhoto.filter((x) => x !== id);
      if (state.lampsToCheck.includes(id)) {
        state.lampsToCheck = state.lampsToCheck.filter((x) => x !== id); // typed by the tech
        const box = document.querySelector('[data-lampcheck="' + id + '"]');
        if (box) box.closest('label').remove();
      }
      const tag = $('tag-' + id);
      if (tag) tag.remove();
    }
    else if (f.startsWith('comment-')) state.comments[f.slice(8)] = v;
    else if (f === 'customer') state.customer = v;
    else if (f === 'jobName') state.jobName = v;
    else if (f === 'city') { state.city = v; suggestTowns(); }
    else if (f === 'woNumber') {
      state.wo = Object.assign({}, state.wo, { number: v });
    } else if (f === 'woType') state.wo = Object.assign({}, state.wo, { type: v });
    else if (f === 'woSerial') state.wo = Object.assign({}, state.wo, { serial: v });
    else if (f === 'woProduct') state.wo = Object.assign({}, state.wo, { product: v });
    save();
    if (detailsOpen) {
      const warn = woWarnHtml();
      if (warn !== shownWarn) $('woWarnSlot').innerHTML = shownWarn = warn; // announced only when it changes
      return;
    }
    refreshLive();
    if (f === 'customer' && $('cards')) { $('cards').innerHTML = cardsHtml(L.summaryCards(state, CONFIG)); sizeNotes(); }
  });

  $('main').addEventListener('change', (e) => {
    const t = e.target;
    if (t.id === 'woNumber') {
      W.renameJob(state, numberWas);
      numberWas = state.wo.number || '';
      $('jobName').value = state.jobName;
      save();
    } else if (t.dataset.confirm) {
      const c = CONFIG.components.find((x) => x.id === t.dataset.confirm);
      state.after[c.id] = t.checked ? c.min : '';
      save();
    } else if (t.dataset.lampcheck) {
      state.lampsToCheck = state.lampsToCheck.filter((x) => x !== t.dataset.lampcheck);
      save(); render();
    } else if ((t.id === 'scanFile' || t.id === 'pickFile') && t.files && t.files[0]) {
      onScan(t.files[0]);
      t.value = '';
    }
  });

  $('main').addEventListener('click', (e) => {
    const row = e.target.closest('tr[data-row]');
    const b = e.target.closest('button') || (row && row.querySelector('button'));
    if (!b) return;
    if (b.dataset.answer) {
      state[b.dataset.answer] = b.dataset.value === 'yes';
      save(); render(b.id);
      const q = current().step.items.find((it) => it.key === b.dataset.answer);
      if (q && q.commentOn === 'no' && state[q.key] === false && $('cm-' + q.commentKey)) $('cm-' + q.commentKey).focus();
    } else if (b.dataset.check) {
      const k = b.dataset.check;
      state.checks[k] = state.checks[k] === b.dataset.value ? null : b.dataset.value;
      save(); render(b.id);
      if (state.checks[k] === 'fail' && $('cm-' + k)) $('cm-' + k).focus();
    } else if (b.id === 'openDetails') {
      showDetails(true);
    } else if (b.id === 'closeDetails') {
      showDetails(false);
    } else if (b.dataset.town) {
      pickTown(b.dataset.town);
    } else if (b.id === 'locateBtn') {
      locateCity();
    } else if (b.dataset.viewphoto && photos[job.id]) {
      openViewer(photos[job.id], 'Your photo of the Service screen');
    } else if (b.dataset.view) {
      openViewer(b.dataset.view, b.dataset.cap || 'Step photo');
    } else if (b.dataset.copy) {
      copyNote(b.dataset.copy, b);
    } else if (b.dataset.delete) {
      deleteJob(b.dataset.delete);
    } else if (b.id === 'undoDelete') {
      undoDelete();
    } else if (b.id === 'startJob') {
      startJob();
    } else if (b.dataset.open) {
      const rec = jobs.find((j) => j.id === b.dataset.open);
      if (rec) openJob(rec);
    } else if (b.id === 'saveAnother') {
      finishJob('another');
    } else if (b.id === 'saveHome') {
      finishJob('home');
    }
  });

  $('main').addEventListener('focusin', (e) => { if (e.target.dataset.field === 'city') loadTowns().catch(() => {}); });
  // Tapping a town must not take focus from the box first, which would close the list.
  $('main').addEventListener('pointerdown', (e) => { if (e.target.closest('.town')) e.preventDefault(); });
  $('main').addEventListener('focusout', (e) => {
    const to = e.relatedTarget;
    if (e.target.dataset.field === 'city' && !(to && to.closest('.towns, .jd-loc')) && !$('cityList').hidden) { showTowns([]); locateStatus(''); }
  });
  $('main').addEventListener('keydown', (e) => {
    const all = [...document.querySelectorAll('#cityList .town')], at = all.indexOf(e.target);
    if (!all.length || (at < 0 && e.target !== cityBox() && e.target.id !== 'locateBtn')) return;
    if (e.key === 'Escape') { showTowns([]); locateStatus(''); if (at >= 0) cityBox().focus(); }
    else if (e.key === 'ArrowDown') (all[at + 1] || all[at]).focus();
    else if (e.key === 'ArrowUp' && at >= 0) (all[at - 1] || cityBox()).focus();
    else return;
    e.preventDefault();
  });
  $('backBtn').addEventListener('click', () => go(-1));
  $('nextBtn').addEventListener('click', () => go(1));
  $('viewerClose').addEventListener('click', closeViewer);
  // Tap to zoom to 3x where the tap was, so small screen text can be read.
  $('viewerImg').addEventListener('click', (e) => {
    const body = $('viewerBody'), img = e.currentTarget;
    const fx = e.offsetX / img.clientWidth, fy = e.offsetY / img.clientHeight;
    body.classList.toggle('zoomed');
    if (body.classList.contains('zoomed')) {
      body.scrollLeft = fx * img.clientWidth - body.clientWidth / 2;
      body.scrollTop = fy * img.clientHeight - body.clientHeight / 2;
    }
  });
  $('viewer').addEventListener('click', (e) => { if (e.target === $('viewer') || e.target.classList.contains('viewer-body')) closeViewer(); });
  $('homeBtn').addEventListener('click', goHome);
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!$('viewer').hidden) closeViewer();
  });

  // Tapping the Salesforce link while the app is open changes only the part after #.
  window.addEventListener('hashchange', openFromLink);
  if (!openFromLink()) render();
  // Installable + offline where hosted; quietly skipped where not allowed (e.g. sandboxed previews).
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    try {
      navigator.serviceWorker.register('sw.js').catch(() => {});
      // Download the photo reader in the background so scanning works offline later.
      navigator.serviceWorker.ready.then((reg) => {
        if (reg.active && window.ClarityOCR) window.ClarityOCR.available().then((ok) => { if (ok) reg.active.postMessage('precache-ocr'); });
      }).catch(() => {});
    } catch (e) { /* not allowed here */ }
  }
  if (window.ClarityOCR) {
    window.ClarityOCR.available().then((ok) => {
      ocrOk = ok;
      if (job && current().step.capture === 'versions') { if (!ok) render(); else window.ClarityOCR.warmUp(); }
    });
  } else ocrOk = false;
}
