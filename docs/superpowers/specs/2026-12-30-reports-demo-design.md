# Reports demo page

Joel asked (2026-12-30) to put the reports prototype in the app, clearly marked as a demo, reachable only by a link he shares.

- `src/reports-demo.html` (with its own css and js) at `<app>/reports-demo.html`. Nothing in the app links to it, and it is marked noindex. It is unlisted, not protected: the site and repo are public.
- A "DEMO" bar stays on screen on every view, the job window has a DEMO tag, and the tab title starts with DEMO.
- Every job is made up in `reports-demo.js`, dated back from today. The page never reads or writes saved jobs and sends nothing.
- Bots are turned away by a check in `reports-demo.js`. It doesn't use `guard.js`: a phone holding an older saved copy would start the real app on this page.
- Not added to the offline file list, so techs' phones don't download it.
- Each made-up job has an exact town. The map groups jobs under the nearest major city.

Approaches: a separate page (chosen: no risk to the tech's flow), a hidden screen inside the app (more code in the app every tech loads), or only sharing the prototype link (not part of the app).
