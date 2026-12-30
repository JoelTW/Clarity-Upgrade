# Open the app from a Salesforce work order

Approved by Joel, 2026-12-30 (thread "Plan one-time Salesforce request to IT"):
ticked in the work plan, https://claude.ai/artifact/HYC4rw8ZFBpe9KRYM5XhzT,
under "Suggested for the first request" and "How opening from a work order
would behave". The Job details screen mock-up was shown and approved in the thread.

## Why

IT will add one link to the Work Order (web and Field Service phone app). The
app should open on the right job with the details filled in, so techs type less
and use it every time.

## Goals

- A link carrying work order details starts a job: the job name is the work
  order number, and city, serial number, type and product are kept with it.
- The same work order opened again goes back to the job saved on that device.
- The link only fills in blanks; anything the tech typed stays.
- A Job details screen shows the details and lets the tech correct them, or
  type them in without a link. Edits stay on the device.
- A warning, not a block, when the product is not a Clarity II, or when the
  type is not an upgrade.
- Without the link, the app works as it does today.

## Non-goals

- Filling in the Salesforce notes. Approved, but it waits for the field names
  and which record they are on. The record ID is stored now for that.
- Settings on the device. Rules (which products, which types) live in `data.js`
  so every tech gets the same ones.
- Attaching the version photo; reports.

## Constraints

- The details come after `#`, so they are never sent to the web host. They are
  removed from the address bar once read. No customer names or contacts.
- Works offline. Salesforce phone links may be limited to 255 characters, so
  the names in the link are short: `wo`, `id`, `type`, `city`, `sn`, `product`.

## Approaches

- **A. Small separate module for the link, details kept on the job (chosen).**
  Pure functions with tests; `app.js` only wires them up.
- **B. Details after `?`.** Simpler to read, but the host's logs would hold them.
- **C. A separate landing page.** A second page to cache and keep in step.

## Builder's calls

- A link needs `wo` or `id`; otherwise it is ignored.
- Jobs match on record ID first (first 15 characters), then on number when
  either side has no ID; a job with neither matches on its name. Two saved
  matches: the one touched last.
- Values Salesforce failed to fill in (`{!City}`, `null`) count as blank;
  values are cut at 80 characters.
- Until Joel gives the exact type wording, the type list is empty and only the
  product is checked. Product matches on "clarity"; confirm on a real work order.
- The warning shows on Version check and on the last step, before notes are copied.
- Correcting the number also corrects the job name, if the name was that number.
