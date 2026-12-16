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

  function empty(v) {
    if (v == null || v === '') return true;
    if (Array.isArray(v)) return v.every(empty);
    if (typeof v === 'object') return Object.values(v).every(empty);
    return false;
  }

  // True when nothing has been entered yet, so the job is not worth keeping.
  function isBlank(state, fresh) {
    if (state.step !== fresh.step) return false;
    return Object.keys(state).every((k) => k === 'step' || empty(state[k]));
  }

  const api = { parseJobs, pruneJobs, sortJobs, upsertJob, jobTitle, isBlank, MAX_AGE_DAYS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ClarityJobs = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
