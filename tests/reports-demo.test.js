// The reports demo: made-up data, clearly marked, and reachable only by its own link.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const src = (f) => fs.readFileSync(path.join(__dirname, '../src', f), 'utf8');

test('nothing in the app links to the demo', () => {
  for (const f of ['index.html', 'app.js', 'data.js', 'logic.js', 'jobs.js', 'workorder.js', 'feedback.js', 'sw.js', 'manifest.webmanifest']) {
    assert.ok(!src(f).includes('reports-demo'), f);
  }
});
test('the demo page is hidden from search and says it is a demo', () => {
  const html = src('reports-demo.html');
  assert.match(html, /<meta name="robots" content="noindex/);
  assert.match(html, /<title>DEMO/);
  assert.match(html, /class="demo-bar"[^>]*>.*made up/);
});
test('the demo never touches saved jobs or the network', () => {
  assert.ok(!/localStorage|indexedDB|sessionStorage|fetch\(|XMLHttpRequest|https?:\/\//.test(src('reports-demo.js')));
  assert.ok(!/https?:\/\//.test(src('reports-demo.html') + src('reports-demo.css')));
});
