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

  // The lamp counts are yellow on blue. Keep only yellow pixels, as black on
  // white, slightly thickened, and read digits and commas only.
  // Returns words [{ text, conf }] top to bottom.
  async function readYellowDigits(file, progress, maxSide = 2400) {
    onProgress = progress || null;
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    ctx.drawImage(bmp, 0, 0, w, h);
    const img = ctx.getImageData(0, 0, w, h);
    const px = img.data;
    const ink = new Uint8Array(w * h);
    for (let i = 0, j = 0; j < ink.length; i += 4, j++) {
      const r = px[i], g = px[i + 1], b = px[i + 2];
      const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
      if (max < 130 || d < 0.27 * max) continue; // too dark or too grey
      let hue;
      if (max === r) hue = 60 * (((g - b) / d) % 6);
      else if (max === g) hue = 60 * ((b - r) / d + 2);
      else hue = 60 * ((r - g) / d + 4);
      if (hue < 0) hue += 360;
      if (hue >= 35 && hue <= 78) ink[j] = 1;
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let on = 0;
      for (let dy = -1; dy <= 1 && !on; dy++) for (let dx = -1; dx <= 1; dx++) {
        const yy = y + dy, xx = x + dx;
        if (yy >= 0 && yy < h && xx >= 0 && xx < w && ink[yy * w + xx]) { on = 1; break; }
      }
      const k = (y * w + x) * 4, v = on ? 0 : 255;
      px[k] = px[k + 1] = px[k + 2] = v; px[k + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    const blob = await new Promise((res) => c.toBlob(res, 'image/png'));
    const worker = await getWorker();
    await worker.setParameters({ tessedit_char_whitelist: '0123456789,' });
    try {
      const { data } = await worker.recognize(blob, {}, { blocks: true });
      const words = [];
      for (const b of data.blocks || []) for (const p of b.paragraphs) for (const l of p.lines) for (const wd of l.words) words.push({ text: wd.text, conf: wd.confidence });
      return words;
    } finally {
      await worker.setParameters({ tessedit_char_whitelist: '' });
    }
  }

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

  window.ClarityOCR = { readImage, readImageText, readYellowDigits, available, warmUp };
})();
