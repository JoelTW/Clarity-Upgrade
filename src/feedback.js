// Feedback: builds the message and hands it to the form service (Web3Forms), which
// emails it. No DOM, no storage; the only network call is send().
(function (root) {
  'use strict';
  const URL = 'https://api.web3forms.com/submit';
  const MAX_AGE = 30 * 24 * 60 * 60 * 1000;

  // An iPad calls itself a Mac, but a Mac has no touch screen.
  function device(ua, touchPoints) {
    if (/Macintosh/.test(ua || '') && touchPoints > 1) return 'iPhone or iPad';
    const kinds = [[/Android/, 'Android phone or tablet'], [/iPhone|iPad|iPod/, 'iPhone or iPad'], [/Windows/, 'Windows laptop'], [/Macintosh/, 'Mac laptop']];
    const hit = kinds.find(([re]) => re.test(ua || ''));
    return hit ? hit[1] : 'Other device';
  }

  // The section titles and numbered lines in view between `from` and `to`, all in
  // the same pixels. A section whose title has scrolled off still counts while it
  // reaches into view (`end`), but not when only a sliver of it is left.
  const SLIVER = 24, MAX_TITLE = 60, MAX_SHOWING = 200;
  function showing(headings, lines, from, to) {
    const titles = headings.filter((h) => (h.top + h.bottom) / 2 < to && h.end > from + SLIVER).map((h) => {
      const t = h.text.replace(/\s+/g, ' ').trim();
      return t.length > MAX_TITLE ? t.slice(0, MAX_TITLE).trim() + '…' : t;
    });
    const seen = lines.filter((l) => { const mid = (l.top + l.bottom) / 2; return mid > from && mid < to; }).map((l) => l.n);
    const first = seen[0], last = seen[seen.length - 1];
    const range = !seen.length ? [] : [first === last ? 'line ' + first : 'lines ' + first + ' to ' + last];
    const join = (list) => list.concat(range).join('; ');
    if (join(titles).length <= MAX_SHOWING) return join(titles);
    while (join(titles.concat('…')).length > MAX_SHOWING) titles.pop();
    return join(titles.concat('…'));
  }

  // Only the typed text and where it came from: never anything from the job.
  function compose({ text, step, count, showing: seen, version, device: kind }) {
    return {
      subject: 'Clarity II app feedback: ' + step,
      body: text.trim() + '\n\n---\nScreen: ' + (count ? count + ', ' : '') + step + (seen ? '\nShowing: ' + seen : '') + '\nApp version: ' + version + '\nDevice: ' + kind,
    };
  }

  function payload(key, mail, email, name = '') {
    const out = { access_key: key, from_name: 'Clarity II app', subject: mail.subject, message: mail.body };
    if (name.trim()) out.name = name.trim();
    if (email.trim()) out.email = email.trim(); // the service makes this the reply-to
    return out;
  }

  // 'sent'     the service confirmed it
  // 'offline'  no connection, or no answer in time
  // 'busy'     the service has a problem or too much to do
  // 'refused'  the service said no
  async function send(data, fetchFn, ms = 15000) {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), ms);
    try {
      const res = await fetchFn(URL, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(data), signal: stop.signal });
      if (res.status === 429 || res.status >= 500) return 'busy';
      if (!res.ok) return 'refused';
      return (await res.json()).success === true ? 'sent' : 'refused';
    } catch (e) {
      return 'offline'; // includes an answer that isn't the service's, like a Wi-Fi sign-in page
    } finally {
      clearTimeout(timer);
    }
  }

  // Feedback waiting to be sent: [{ id, at, payload, tries, why, next }]. Dropped after 30 days, like jobs.
  function parseQueue(raw, now) {
    let list;
    try { list = JSON.parse(raw); } catch (e) { return []; }
    if (!Array.isArray(list)) return [];
    return list.filter((x) => x && typeof x.id === 'string' && x.payload && typeof x.payload === 'object' && now - x.at <= MAX_AGE);
  }

  // After a failed try the item waits, longer each time: the try may have got
  // through with only its answer lost, and must not be emailed over and over.
  const MIN = 60 * 1000, WAITS = [1, 10, 60, 24 * 60].map((m) => m * MIN);
  const waitOf = (tries) => WAITS[Math.min(tries, WAITS.length) - 1];
  function failed(item, now, why) {
    const tries = (item.tries || 0) + 1;
    return Object.assign({}, item, { tries, why, next: now + waitOf(tries) });
  }
  // A wait longer than it should be means the clock was changed: try now.
  const due = (item, now) => !item.next || now >= item.next || item.next - now > waitOf(item.tries || 1);

  const api = { device, showing, compose, payload, send, parseQueue, failed, due };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ClarityFeedback = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
