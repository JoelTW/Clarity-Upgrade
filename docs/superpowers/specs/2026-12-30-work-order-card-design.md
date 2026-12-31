# One work order card on Version check

Joel picked "One card, no boxes" from two screenshots, 2026-12-30 (thread "Plan
one-time Salesforce request to IT").

- **Why:** the work order number and city showed twice, in the line and in the
  Job name and City boxes under it.
- **Goal:** a job with a work order number or serial number shows one card:
  "Work order 00012345", then "Boston · S/N C2-0481". The boxes are gone there.
  Details are changed on Job details (eye icon), which gains the location pin.
- **Not changed:** jobs without those details keep the two boxes and their pin.
- **Approaches:** one card (picked: Salesforce already filled these in, so techs
  read more than type); boxes only (hides the serial, number is unlabeled).
- **Builder's calls:** a job name that differs from the number shows first on the
  second line, since its box is gone; with a serial but no number, the serial is
  the title.
