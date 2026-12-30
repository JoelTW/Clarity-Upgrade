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

  // Only the typed text and these three facts: never anything from the job.
  function compose({ text, step, version, device: kind }) {
    return {
      subject: 'Clarity II app feedback: ' + step,
      body: text.trim() + '\n\n---\nScreen: ' + step + '\nApp version: ' + version + '\nDevice: ' + kind,
    };
  }

  function mailto(to, mail) {
    const enc = (s) => encodeURIComponent(s.replace(/\r?\n/g, '\r\n'));
    return 'mailto:' + to + '?subject=' + enc(mail.subject) + '&body=' + enc(mail.body);
  }

  const api = { MAX_URL, device, compose, mailto };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ClarityFeedback = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
