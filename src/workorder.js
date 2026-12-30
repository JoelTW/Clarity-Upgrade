// Work order details that arrive in the link from Salesforce: pure helpers, no DOM.
// The link looks like  <app>/#wo=00012345&id=0WO...&type=Upgrade&city=Boston&sn=C2-0481&product=Clarity%20II
// Everything after # stays on the device; browsers never send it to the web host.
(function (root) {
  'use strict';
  const MAX = 80;

  // A detail as text on one line. Blank when Salesforce left it unfilled.
  function detail(v) {
    const t = String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, MAX).trim();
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

  // The saved job for this work order. The record id decides when both have one
  // (its first 15 characters; 18 is the same id with a checksum), else the number.
  function findJob(jobs, link) {
    const hit = (j) => {
      const wo = woOf(j.state), id = text(wo.id);
      if (id && link.id) return id.slice(0, 15) === link.id.slice(0, 15);
      return !!link.number && text(wo.number) === link.number;
    };
    return jobs.filter(hit).sort((a, b) => b.updatedAt - a.updatedAt)[0] || null;
  }

  // The link fills in blanks only; what the tech typed stays.
  function fillBlanks(state, link) {
    const old = woOf(state), wo = Object.assign({}, old);
    for (const k of ['id', 'number', 'type', 'serial', 'product']) wo[k] = text(old[k]) || link[k];
    return Object.assign({}, state, { wo, jobName: text(state.jobName) || wo.number, city: text(state.city) || link.city });
  }

  // A corrected number also corrects the job name, if that was the number.
  function setNumber(state, value) {
    const was = woOf(state).number || '';
    if ((state.jobName || '') === was) state.jobName = value;
    state.wo = Object.assign({}, state.wo, { number: value });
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

  const api = { parseLink, findJob, fillBlanks, setNumber, warnings };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ClarityWorkOrder = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
