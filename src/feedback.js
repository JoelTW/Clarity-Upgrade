// The feedback email: pure helpers, no DOM. Nothing here sends anything; the
// link opens the device's own email app and the tech taps Send there.
(function (root) {
  'use strict';
  // Windows browsers silently ignore an email link longer than about 2,000 characters.
  const MAX_URL = 1900;

  // An iPad calls itself a Mac, but a Mac has no touch screen.
  function device(ua, touchPoints) {
    if (/Macintosh/.test(ua || '') && touchPoints > 1) return 'iPhone or iPad';
    const kinds = [[/Android/, 'Android phone or tablet'], [/iPhone|iPad|iPod/, 'iPhone or iPad'], [/Windows/, 'Windows laptop'], [/Macintosh/, 'Mac laptop']];
    const hit = kinds.find(([re]) => re.test(ua || ''));
    return hit ? hit[1] : 'Other device';
  }

  // The section titles and numbered lines in view between `from` and `to`, all in
  // the same pixels. A section runs to the next title, so one whose title has
  // scrolled off still counts, but not when only a sliver of it is left.
  const SLIVER = 24, MAX_TITLE = 60, MAX_SHOWING = 200;
  function showing(headings, lines, from, to) {
    const titles = headings.filter((h, i) => h.top < to && (i + 1 === headings.length || headings[i + 1].top > from + SLIVER)).map((h) => {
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

  function mailto(to, mail) {
    const enc = (s) => encodeURIComponent(s.replace(/\r?\n/g, '\r\n'));
    return 'mailto:' + to + '?subject=' + enc(mail.subject) + '&body=' + enc(mail.body);
  }

  const api = { MAX_URL, device, showing, compose, mailto };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ClarityFeedback = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
