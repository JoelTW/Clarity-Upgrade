// Keeps self-identified bots and automated browsers out of the app: they get a
// blank notice and the app's scripts (steps, templates) are never loaded.
// This stops well-behaved crawlers only; anyone can still request the files.
(function () {
  'use strict';
  const BOT = /bot|crawl|spider|slurp|archiver|facebookexternalhit|embedly|preview|headless|lighthouse|phantom|scrapy|curl|wget|python|httpclient|java\//i;
  const blocked = BOT.test(navigator.userAgent || '') || navigator.webdriver === true;
  if (blocked) {
    document.title = 'Not available';
    document.body.innerHTML = '<main style="padding:24px;font-family:system-ui,sans-serif"><p>This page is not available.</p></main>';
    return;
  }
  const scripts = ['data.js', 'logic.js', 'jobs.js', 'workorder.js', 'cities.js', 'feedback.js', 'ocr.js', 'app.js'];
  (function next(i) {
    if (i >= scripts.length) return;
    const s = document.createElement('script');
    s.src = scripts[i];
    s.onload = () => next(i + 1);
    s.onerror = () => next(i + 1); // one file that can't load must not stop the app
    document.body.appendChild(s);
  })(0);
})();
