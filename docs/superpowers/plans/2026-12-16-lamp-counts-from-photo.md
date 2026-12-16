# Lamp counts from photo — plan (2026-12-16)

Joel chose on-device reading of lamp counts, with confidence-driven double-check
and a "View photo" button (design approved in thread, 2026-12-16).

## Decisions
- Yellow pass: keep only yellow pixels (hue ~35-75°, saturation and brightness
  high), black on white, thickened 1 px; read with digits and comma only.
- Rows by position: the Service screen shows 7 yellow counts top to bottom
  (User Shot/Lamp/System for 1064, then 755, then Treatment History). Lamp
  counts are the 2nd (1064) and 5th (755). Fill only when exactly 7 numbers
  in the form 1,234 / 123,456 / 1,234,567 come out; else fill nothing.
- Lamp Count row is an assumption until Joel confirms.
- Confidence: every word score from the reader is kept. Photo-filled values
  always get the "From photo, check" tag; below 70 the tag is amber "Low
  confidence, check carefully". Across passes the best agreeing score counts.
- "View photo": opens the scanned photo in the existing full-screen viewer.
  Kept in memory for the session only (not saved with the job).

## Tasks (TDD)
1. logic.lampCountsFromWords(words) -> { values, conf } — tests from the
   three real photos' yellow-pass output: photo 1 fills 886840 / 712190;
   photos 2 and 3 fill nothing.
2. logic.extractVersionsScored(lines, components) -> { found, conf };
   combineScored(readings) keeps the best score of agreeing readings.
3. ocr.js: readImage(file) returns { text, lines:[{text,conf}] };
   readYellowDigits(file) returns words [{text,conf}].
4. app.js: scan runs the yellow pass once; tags show confidence; View photo.
5. e2e real.js: photo 1 fills both counts, 2 and 3 leave them blank; all
   versions still 4/4. Deploy.
