# In-app feedback by email

Status: approved by Joel, 2026-12-30. Sending changed the same evening from the
email app to a form service; "Sending" below replaces what the rest says about
the email app, the address and Copy.

**Sending (Joel, 2026-12-30: "use that free for 250 emails service")**
- Send posts the feedback to Web3Forms, which emails it to Joel. The access key in
  `src/data.js` is made to be public; Joel's address is no longer in the app.
- An optional "Your email, if you'd like a reply" box becomes the reply-to.
- An optional "Your name" box (Joel, 2026-12-30). Both stay optional so nobody is
  put off honest feedback. The device remembers them, so techs type them once;
  emptying a box forgets it, and Clear empties only the feedback text. If the
  Salesforce link happens, it may be able to fill them in.
- Send saves the feedback on the device first, then sends the saved copy, so
  closing the app halfway loses nothing. It is removed once the service confirms.
- No connection or a busy service: it stays saved and the tech is told why. The app
  tries again when it opens, comes back into view or online, when the box opens,
  and every minute it is open. Each failed try waits longer than the last (1
  minute, 10 minutes, 1 hour, then daily), so a message that got through
  but whose answer was lost can't be emailed over and over. Knowing there is no
  connection doesn't count as a try, and a new connection skips the wait. Each message carries a Ref to spot repeats.
- One message that keeps failing never holds up the others.
- Refused by the service: the text goes back in the box and the tech is told.
- The box shows how many are waiting. After 30 days they are deleted, like jobs.
- "Sent" is shown only when the service confirms it. If an answer is lost on the
  way, the feedback is sent again: a duplicate is better than a lost one.
- If the browser can't save, the text stays in the box until it is really sent.
- The box says it goes through an outside service and asks techs to leave out
  customer details.

**Why:** Joel is piloting the app with techs and wants what they notice to reach
their inbox without anyone having to look up an address.

**What the tech sees**
- A Feedback button at the top of every screen opens a small text box.
- "Open email" hands the text to the device's own email app, addressed to Joel.
  The tech taps Send there. "Copy" covers a laptop with no email app.
- The current step, app version and kind of device are added to the
  email. Job name, city, work order, customer and photos are never added.
- The text stays saved on the device until the tech clears it. Offline, most
  email apps hold the message and send it when there is signal.

**Section (Joel's follow-up, 2026-12-30: "add context like what section they're on")**
- Inside a job the email also gives the step number and what was showing when
  the tech tapped Feedback: the section titles on screen and the numbered lines,
  e.g. "Showing: C.Setup, 755; lines 4 to 9".
- It lists everything in view, not one guess: on a laptop several sections fit.
- Titles come from the step text in `data.js`, never from what the tech entered.
  Each is cut at 60 characters and the list at 200, to keep the email link short.

**Box and address (Joel, 2026-12-30)**
- The box says only "We added some helpful information to the email. No job
  details are included." The details themselves are in the email, where the tech
  sees them before tapping Send.
- The email goes to Joel's work address instead of the Gmail picked below.

**Not doing:** no server, no outside service, no attachments, no list of sent
feedback (the app can't know whether the email was sent, and says so).

**Approaches**
1. Email app + Joel's Gmail (picked): nothing to set up, free, no third party.
   The address is visible in the public code; it already was, in commit history.
2. Email app + a separate address: keeps the Gmail out, needs a new mailbox.
3. Form service: hides the address and sends in one tap, but an outside company
   handles the text and the key in the public code can be misused.

**Builder's calls**
- The address and app version live in `src/data.js`; a test keeps the version in
  step with the cache name in `src/sw.js`.
- Windows browsers may ignore very long email links, so above 1,900 characters
  the app asks the tech to use Copy instead.
- On very narrow phones the button shows as an icon.
