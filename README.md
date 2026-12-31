# Clarity II upgrade assistant

A step-by-step web app that walks a service tech through the Clarity II
software/firmware upgrade and produces the Salesforce text (FE Update,
FE Resolution, Software Asset Revision, and the lamp-count chatter post)
ready to copy and paste. Works on phone and laptop, installs to the home
screen, and works offline once loaded.

**Proof of concept for internal testing.** Job values are never sent anywhere:
they stay in the browser on that device, and photos are read on the device.
Saved jobs are deleted after 30 days untouched.

The site is public. Search engines are asked not to index it (robots meta
tag), and `src/guard.js` turns away browsers that say they are bots, but the
files themselves can still be requested by anyone with the URL.

The Feedback button sends the typed text, an optional name and reply address, the screen
name, the sections in view, app version and kind of device to Web3Forms, which
emails it. It never sends job details. `feedbackKey` in `src/data.js` is that
service's access key and is made to be public. Without a connection the feedback
waits on the device.

## Editing the workflow

Everything a non-developer might change lives in `src/data.js`: step text,
minimum versions, lamp thresholds, note templates and the customer-questions
list. Step photos go in `src/img/` and are referenced from an item's `img`.

## Opening from Salesforce

A link on the Work Order can open the app with the job details filled in:

```
<app address>/#wo=00012345&id=0WO...&type=Upgrade&city=Boston&sn=C2-0481&product=Clarity%20II
```

`wo` (number) or `id` (record ID) is needed; the rest are optional. The same
work order opens the job already saved on that device, and the link only fills
in blanks. The part after `#` is not sent to the web host. The words that count
as a Clarity II or an upgrade are in `workOrder` in `src/data.js`.

## Run and test

```
npm test                       # logic tests (node 22+)
cd src && python3 -m http.server 8765   # then open http://localhost:8765
```

Browser walk-throughs (need Playwright + Chrome), each taking the base URL:
`walk.js` (a full job, phone and laptop), `digits.js` (1.2 asks for 1.20 or
1.02), `firmware.js` (setup file backup),
`workorder.js` (opening from a work order link), `scan.js`, `offline.js` (reload and
scan offline), `bot.js` (bots are turned away), `feedback.js` (the Feedback box), and `real.js <url> photos...`
(scan real Service-screen photos; they are kept out of the repo because they
show device ids).

Every push and pull request runs the tests; pushing to `main` also deploys
`src/` to GitHub Pages.

## Offline and updates

`src/sw.js` fetches app files and step photos network-first (3 s limit), so
techs get updates as soon as they are online. The photo reader
(`vendor/tesseract`, about 17 MB) is downloaded in the background on first
visit and kept in its own cache. If you ever replace the vendor files, change
`OCR_CACHE` in `sw.js` so phones fetch the new ones.

## Third-party code

`src/vendor/tesseract/` holds Tesseract.js 7.0.0, tesseract.js-core 7.0.0
and the English model from @tesseract.js-data/eng 1.0.0 (Apache-2.0, see the
LICENSE files there). They read version numbers from a photo on the device.

`src/fonts/` holds the Inter font (latin, 400-700) from @fontsource/inter
5.3.2, under the SIL Open Font License (`LICENSE-Inter.txt`).

`src/cities.txt` is the US town list, from [GeoNames](https://www.geonames.org)
([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)) through the npm package all-the-cities 3.1.0, with some names
tidied. Rebuild it with `tools/build-cities.js`.
