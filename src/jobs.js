// Saved jobs: pure helpers, no DOM. Storage holds an array of
// { id, startedAt, updatedAt, done, state }; times are epoch ms.
(function (root) {
  const DAY = 24 * 60 * 60 * 1000;
  const MAX_AGE_DAYS = 30;

  function parseJobs(raw) {
    let list;
    try { list = JSON.parse(raw); } catch (e) { return []; }
    if (!Array.isArray(list)) return [];
    return list.filter((j) => j && typeof j === 'object' && typeof j.id === 'string' &&
      Number.isFinite(j.startedAt) && Number.isFinite(j.updatedAt) && j.state && typeof j.state === 'object');
  }

  function pruneJobs(jobs, now, maxAgeDays = MAX_AGE_DAYS) {
    return jobs.filter((j) => now - j.updatedAt <= maxAgeDays * DAY);
  }

  function sortJobs(jobs) {
    return jobs.slice().sort((a, b) => b.startedAt - a.startedAt);
  }

  function upsertJob(jobs, job) {
    const i = jobs.findIndex((j) => j.id === job.id);
    if (i < 0) return jobs.concat([job]);
    const out = jobs.slice();
    out[i] = job;
    return out;
  }

  function jobTitle(job, locale, timeZone) {
    const opts = { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' };
    if (timeZone) opts.timeZone = timeZone;
    return new Intl.DateTimeFormat(locale, opts).format(new Date(job.startedAt)).replace(/ /g, ' ');
  }

  // The optional name, city and serial number, for the job card.
  function jobMeta(job) {
    const st = (job && job.state) || {};
    const t = (v) => (typeof v === 'string' ? v.trim() : '');
    return { name: t(st.jobName), city: t(st.city), serial: t((st.wo || {}).serial) };
  }

  // Nothing entered: blank strings, nulls, and un-ticked boxes (false inside
  // ticks, or the noErrors tick). A top-level false like bootOk is an answer.
  const TICK_KEYS = ['noErrors'];
  function empty(v, nested) {
    if (v == null || v === '') return true;
    if (v === false) return nested;
    if (Array.isArray(v)) return v.every((x) => empty(x, true));
    if (typeof v === 'object') return Object.values(v).every((x) => empty(x, true));
    return false;
  }

  // True when nothing has been entered yet, so the job is not worth keeping.
  function isBlank(state, fresh) {
    if (state.step !== fresh.step) return false;
    return Object.keys(state).every((k) => k === 'step' || empty(state[k], TICK_KEYS.includes(k)));
  }

  // Storage writes re-read what is stored now, so another tab's jobs survive.
  function saveJob(raw, job) { return JSON.stringify(upsertJob(parseJobs(raw), job)); }
  function removeJob(raw, id) { return JSON.stringify(parseJobs(raw).filter((j) => j.id !== id)); }

  // The first version of the app kept one job under its own key; make it a draft.
  // Its start time is unknown, so it is dated when it is carried over.
  function migrateLegacy(rawOld, fresh, now, newId) {
    let old;
    try { old = JSON.parse(rawOld); } catch (e) { return null; }
    if (!old || typeof old !== 'object' || Array.isArray(old)) return null;
    const state = Object.assign({}, fresh, old);
    if (isBlank(state, fresh)) return null;
    return { id: newId(), startedAt: now, updatedAt: now, done: false, state };
  }

  const api = { saveJob, removeJob, migrateLegacy, parseJobs, pruneJobs, sortJobs, upsertJob, jobTitle, jobMeta, isBlank, MAX_AGE_DAYS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ClarityJobs = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
