// Work order details that arrive in the link from Salesforce: pure helpers, no DOM.
// The link looks like  <app>/#wo=00012345&id=0WO...&type=Upgrade&city=Boston&sn=C2-0481&product=Clarity%20II
// Everything after # stays on the device; browsers never send it to the web host.
(function (root) {
  'use strict';
  const MAX = 80;

  // A detail as text on one line, without invisible characters. Blank when Salesforce left it unfilled.
  function detail(v) {
    const clean = String(v == null ? '' : v).replace(/[\p{Cc}\u2028\u2029]+/gu, ' ').replace(/\p{Cf}/gu, '').trim();
    const t = Array.from(clean.slice(0, MAX * 2)).slice(0, MAX).join('').trim(); // whole characters only
    return /^\{!.*\}?$/.test(t) || /^(null|undefined)$/i.test(t) ? '' : t;
  }

  function parseLink(hash) {
    const q = new URLSearchParams(String(hash || '').replace(/^#/, ''));
    const id = detail(q.get('id'));
    const link = {
      id: /^[a-z0-9]{15}([a-z0-9]{3})?$/i.test(id) ? id : '',
      number: detail(q.get('wo')), type: detail(q.get('type')), city: detail(q.get('city')),
      serial: detail(q.get('sn')), product: detail(q.get('product')),
    };
    return link.id || link.number ? link : null;
  }

  const text = (v) => (typeof v === 'string' ? v.trim() : '');
  const woOf = (state) => (state && state.wo) || {};

  // The saved job for this work order: by record id (its first 15 characters; 18
  // is the same id with a checksum), else by number when either side has no id. A
  // job with neither may have been named with the number by hand.
  function findJob(jobs, link) {
    const newest = (hit) => jobs.filter(hit).sort((a, b) => b.updatedAt - a.updatedAt)[0];
    const idOf = (j) => text(woOf(j.state).id).slice(0, 15), id = link.id.slice(0, 15);
    const sameNumber = (j) => {
      if (id && idOf(j)) return false;
      return (text(woOf(j.state).number) || (idOf(j) ? '' : text((j.state || {}).jobName))) === link.number;
    };
    return (id && newest((j) => idOf(j) === id)) || (link.number && newest(sameNumber)) || null;
  }

  // The link fills in blanks only; what the tech typed stays.
  function fillBlanks(state, link) {
    const old = woOf(state), wo = Object.assign({}, old);
    for (const k of ['id', 'number', 'type', 'serial', 'product']) wo[k] = text(old[k]) || link[k];
    return Object.assign({}, state, { wo, jobName: text(state.jobName) || wo.number, city: text(state.city) || link.city });
  }

  // After the number changed from `was`: the job name follows, if it was that number.
  function renameJob(state, was) {
    if (text(state.jobName) === text(was)) state.jobName = text(woOf(state).number);
  }

  // CONFIG.workOrder lists the words to look for; an empty list means no check.
  function warnings(state, config) {
    const wo = woOf(state), rules = (config && config.workOrder) || {}, out = [];
    const off = (v, words) => !!v && !!(words || []).length && !words.some((w) => v.toLowerCase().includes(w.toLowerCase()));
    const product = text(wo.product), type = text(wo.type);
    if (off(product, rules.products)) out.push('The product on this work order is "' + product + '", not Clarity II.');
    if (off(type, rules.types)) out.push('The type of this work order is "' + type + '", not an upgrade.');
    return out;
  }

  const api = { parseLink, findJob, fillBlanks, renameJob, warnings };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ClarityWorkOrder = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
