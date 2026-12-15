# Clarity II upgrade assistant

A step-by-step web app that walks a service tech through the Clarity II
software/firmware upgrade and produces the Salesforce text (FE Update,
FE Resolution, Software Asset Revision, and the lamp-count chatter post)
ready to copy and paste. Works on phone and laptop, installs to the home
screen, and works offline once loaded.

**Proof of concept for internal testing.** Nothing is sent anywhere: job
values stay in the browser on that device.

## Editing the workflow

Everything a non-developer might change lives in `src/data.js`: step text,
minimum versions, lamp thresholds, note templates and the customer-questions
list. Step photos go in `src/img/` and are referenced from an item's `img`.

## Run and test

```
npm test                       # logic tests (node 22+)
cd src && python3 -m http.server 8765   # then open http://localhost:8765
```

Browser walk-throughs (need Playwright + Chrome): `tests/e2e/*.js`.

Pushing to `main` runs the tests and deploys `src/` to GitHub Pages.

## Third-party code

`src/vendor/tesseract/` holds Tesseract.js 7.0.0, tesseract.js-core 7.0.0
and the English model from @tesseract.js-data/eng 1.0.0 (Apache-2.0, see the
LICENSE files there). They read version numbers from a photo on the device.
