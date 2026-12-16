// Reads text from a photo on the device itself, with Tesseract.js loaded from
// this page's own files (vendor/tesseract). Nothing is uploaded anywhere.
(function () {
  'use strict';
  let workerPromise = null;
  let onProgress = null;

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      if (window.Tesseract) return resolve();
      const s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = () => reject(new Error('Could not load ' + src));
      document.head.appendChild(s);
    });
  }

  function abs(path) { return new URL(path, document.baseURI).href; }

  async function getWorker() {
    if (!workerPromise) {
      workerPromise = (async () => {
        await loadScript('vendor/tesseract/tesseract.min.js');
        return window.Tesseract.createWorker('eng', 1, {
          workerPath: abs('vendor/tesseract/worker.min.js'),
          corePath: abs('vendor/tesseract/core'),
          langPath: abs('vendor/tesseract/lang'),
          workerBlobURL: false,
          gzip: false,
          logger: (m) => {
            if (!onProgress) return;
            if (m.status === 'recognizing text') onProgress('Reading photo… ' + Math.round(m.progress * 100) + '%');
            else if (/load|initializ/i.test(m.status)) onProgress('Getting the reader ready (first time only)…');
          },
        });
      })().catch((e) => { workerPromise = null; throw e; });
    }
    return workerPromise;
  }

  // Lines of text with the reader's confidence (0-100) for each.
  async function readImage(file, progress) {
    onProgress = progress || null;
    const worker = await getWorker();
    await worker.setParameters({ tessedit_char_whitelist: '' });
    const { data } = await worker.recognize(file, {}, { text: true, blocks: true });
    const lines = [];
    for (const b of data.blocks || []) for (const p of b.paragraphs) for (const l of p.lines) lines.push({ text: l.text.trim(), conf: l.confidence, words: l.words.map((w) => ({ text: w.text, conf: w.confidence })) });
    return { text: data.text || '', lines };
  }

  async function readImageText(file, progress) { return (await readImage(file, progress)).text; }

  // The OCR engine ships only where its vendor files are deployed with the page.
  // A GET (not HEAD) so the service worker can answer from its cache offline.
  let availability = null;
  function available() {
    if (!availability) {
      availability = fetch('vendor/tesseract/tesseract.min.js')
        .then((r) => r.ok).catch(() => false)
        .then((ok) => { if (!ok) availability = null; return ok; });
    }
    return availability;
  }

  // Start the reader before the tech takes the photo, so the scan only reads.
  function warmUp() { getWorker().catch(() => {}); }

  window.ClarityOCR = { readImage, readImageText, available, warmUp };
})();
