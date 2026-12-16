// Workflow content for the Clarity II upgrade. Edit this file to change steps,
// minimum versions, lamp thresholds or note templates; the page reads it as is.
//
// Item types:
//   tick      a guidance line the tech ticks off (never logged)
//   question  a Yes/No answer stored under `key` (logged)
//   check     a Pass/Fail result stored under `key`; Fail needs a comment (logged)
//   table     a quick-reference settings table (never logged)
// `showIf` names a condition from logic.js: fwLow, guiLow, uses134A.
// `img` is a path under img/ for a step photo.
(function (root) {
  'use strict';

  const CONFIG = {
    components: [
      { id: 'gui', short: 'GUI', label: 'ML GUI', min: '1.13', match: ['gui'], pattern: /\bsw\s*ver\b|\bgu[il1|t]\b/, kind: 'gui' },
      { id: 'sys', short: 'System', label: 'ML System FW', min: '1.08', match: ['system'], kind: 'fw' },
      { id: 'mfc', short: 'MFC', label: 'ML16 MFC FW', min: '1.04', match: ['mfc'], pattern: /\bm\s?[fe]\s?c/, kind: 'fw' },
      { id: 'hp', short: 'Handpiece', label: 'ML16 Handpiece FW', min: '1.05', match: ['handpiece'], kind: 'fw' },
    ],

    // Lamp counts at or over these add the lamp-change line to FE Resolution.
    lampThresholds: { l1064: 900000, l755: 900000 },

    steps: [
      {
        id: 'versions', title: 'Version check', capture: 'versions',
        intro: 'Start the machine and enter service mode, then enter the versions from the version screen.',
        items: [
          { type: 'question', key: 'bootOk', text: 'Did the system turn on with no errors?',
            commentOn: 'no', commentKey: 'boot', commentLabel: 'What error showed? (required for the note)',
            help: 'Inform the customer immediately, then call Jesse, Mark, or Bernie.' },
        ],
      },
      {
        id: 'firmware', title: 'Firmware upgrade', capture: 'after:fw', showIf: 'fwLow',
        intro: 'Upgrade each component below. Then go back to the system page and tick each one that now shows its new version.',
        items: [],
      },
      {
        id: 'gui', title: 'GUI software upgrade', capture: 'after:gui', showIf: 'guiLow',
        items: [
          { type: 'tick', text: 'Insert the USB stick. In service mode, press the "GUI upgrade" button.', img: 'img/placeholder.svg' },
          { type: 'tick', text: 'In the modal, open the GUI Upgrade folder, pick ML16-GUI_VER1.13.exe, then press OK (top right).', img: 'img/placeholder.svg' },
          { type: 'tick', text: 'Press "Yes" to upgrade. The screen looks idle; keep waiting.' },
          { type: 'tick', text: 'When "Copy GUI successfully!" appears, the GUI upgrade is done.', img: 'img/placeholder.svg' },
        ],
      },
      {
        id: 'security', title: 'Security upgrade',
        items: [
          { type: 'tick', text: 'In service mode, press "Quit".' },
          { type: 'tick', text: 'In the folder screen, open Hard Disk, then the GUI Upgrade folder.' },
          { type: 'tick', text: 'Select ML16-GUI.sig, then Edit, then Copy.' },
          { type: 'tick', text: 'Press the blue arrows back to the root folder. Open NAND, then the run folder.' },
          { type: 'tick', text: 'In the run folder, press Edit, then Paste.' },
          { type: 'tick', text: 'Reboot the system.' },
        ],
      },
      {
        id: 'password', title: 'Password setup',
        intro: 'The service passwords are not stored in this app. Use the ones from your Clarity II upgrade instructions.',
        items: [
          { type: 'tick', text: 'At the password prompt after reboot, enter the current service password.' },
          { type: 'tick', text: 'The prompt says the password is now 6 digits. Enter the new default 6-digit password and confirm it.' },
          { type: 'tick', text: 'Tell the customer their new password.' },
        ],
      },
      {
        id: 'icd', title: 'ICD auto activation',
        items: [
          { type: 'tick', text: 'In User Mode, press the ICD spray icon. Set Pre, Delay and Post to 5 ms each, and turn the ICD off.' },
          { type: 'question', key: 'uses134A', text: 'Is the customer still using the 134A canister (red cap)? No means 1234EZ.' },
          { type: 'tick', showIf: 'uses134A', text: 'Go into Service Mode, then the "device set" tab.' },
          { type: 'tick', showIf: 'uses134A', text: 'In the options box on the right, check "Enable ICD Gas Type setting".' },
          { type: 'tick', showIf: 'uses134A', text: 'In ICD Can Setup, select 134 A and make sure "amount" is 360.' },
          { type: 'tick', showIf: 'uses134A', text: 'Uncheck "Enable ICD Gas Type setting" and press the red Save button.' },
          { type: 'tick', showIf: 'uses134A', text: 'On the service tab, press "return". In the ICD setting, confirm 134A shows in the upper-left corner.' },
          { type: 'tick', text: 'With the ICD at 5, 5, 5 ms, attach the 3mm handpiece cartridge to the delivery fiber.' },
          { type: 'tick', text: 'Set wavelength 1064nm, pulse width 0.50 ms, fluence 90 J, pulse rate Single.' },
          { type: 'check', key: 'icd', text: 'The ICD turned on automatically and reads Pre 10, Delay 10, Post 10.' },
          { type: 'tick', text: 'Remove the 3mm handpiece cartridge from the fiber.' },
        ],
      },
      {
        id: 'pulsewidth', title: 'Pulse width file setup',
        items: [
          { type: 'tick', text: 'In service mode, press "Quit" to reach the system folder menu.' },
          { type: 'tick', text: 'Open Hard Disk, then the Pulse Width Setup folder.' },
          { type: 'tick', text: 'Press Edit, Select all, then Copy to copy ML16_PulseWidthSetup755.csv and ML16_PulseWidthSetup1064.csv.' },
          { type: 'tick', text: 'Press the blue back arrows to the root. Open NAND, then the Run folder.' },
          { type: 'tick', text: 'Press Edit, then Paste. When asked to overwrite, press "Yes".' },
        ],
      },
      {
        id: 'fluence', title: 'High fluence pop-up check',
        items: [
          { type: 'tick', text: 'Go to service mode, then the "device set" tab. In Options, check "Exceed Lamp Shotcount Alarm" and "En Fluence Popup".' },
          { type: 'tick', text: 'Confirm "En Auto 1064" and "EN TextChgPW" are unchecked.' },
          { type: 'tick', text: 'Press the red Save button. On the "service" tab, press the red "return" button to go back to User Mode.' },
          { type: 'tick', text: 'With the 15mm handpiece cartridge on the delivery fiber, select YAG 1064nm and take the handpiece out of the holster. Set pulse width 40 ms, fluence 50 J, pulse rate 0.5 Hz.' },
          { type: 'check', key: 'fluence1064', text: '1064nm: press Standby. The system asks you to confirm the fluence; press OK. It calibrates; press Ready, then Standby.' },
          { type: 'tick', text: 'Long-press the 755nm icon for 3 to 5 seconds to activate it. With the 15mm cartridge on, handpiece out of the holster, set pulse width 40 ms, fluence 34 J, pulse rate 0.5 Hz.' },
          { type: 'check', key: 'fluence755', text: '755nm: press Standby. The system asks you to confirm the fluence; press OK. It calibrates; press Ready, then Standby.' },
          { type: 'tick', text: 'Put the handpiece back in the holster. Remove the USB and secure the panel to the update board.' },
        ],
      },
      {
        id: 'verify', title: 'User verifications',
        intro: 'Quick reference. For each row: set the pulse width, fluence and pulse rate, press Standby and wait for the internal calibration. READY means it passed. If the system reports an error, contact Technical Support.',
        items: [
          { type: 'table', title: '1064nm', setup: '18mm spot cartridge, system at 1064nm, delivery fiber out of the holster.',
            columns: ['Pulse width', 'Fluence', 'Pulse rate'], rows: [['0.30', '0.60', 'Single'], ['0.30', '3.8', 'Single'], ['1.0', '0.80', 'Single'], ['1.0', '11', 'Single'], ['20', '2.6', 'Single'], ['20', '38', 'Single'], ['300', '2.8', 'Single'], ['300', '38', 'Single']] },
          { type: 'check', key: 'verify1064', text: '1064nm: every row reached READY with no error.' },
          { type: 'table', title: '755nm', setup: '18mm spot cartridge, system at 755nm, delivery fiber out of the holster.',
            columns: ['Pulse width', 'Fluence', 'Pulse rate'], rows: [['0.30', '0.28', 'Single'], ['0.30', '3.2', 'Single'], ['1.0', '1.0', 'Single'], ['1.0', '9.0', 'Single'], ['20', '2.4', 'Single'], ['20', '22', 'Single'], ['300', '3.0', 'Single'], ['300', '22', 'Single']] },
          { type: 'check', key: 'verify755', text: '755nm: every row reached READY with no error.' },
        ],
      },
      { id: 'summary', title: 'Copy into Salesforce', capture: 'summary', items: [] },
    ],

    // One card per Salesforce field, in field order. {{key}} comes from
    // buildValues in logic.js. `num` lines are numbered in order; a line with
    // `when` appears only when that condition holds (uses134A, lampOver, ...).
    templates: [
      {
        id: 'feUpdate', title: 'FE Update', where: 'Salesforce field: FE UPDATE',
        lines: [
          { t: '{{update_summary}} {{as_found}} Current versions:' },
          { t: '' },
          { t: 'GUI {{gui_found}}' },
          { t: 'System {{sys_found}}' },
          { t: 'MFC {{mfc_found}}' },
          { t: 'Handpiece {{hp_found}}' },
        ],
      },
      {
        id: 'feResolution', title: 'FE Resolution', where: 'Salesforce field: FE RESOLUTION',
        // Joel's sectioned format (2026-12-16). Plain text: bullets are \u2022, sub-items \u25e6.
        lines: [
          { t: 'Initial System Verification' },
          { t: '' },
          { t: '\u2022 Verified customer ICD canisters. Customer is currently using {{canister_desc}}.' },
          { t: '\u2022 Applied 1234EZ label to the system.' },
          { when: 'fwCurrent', t: '\u2022 Verified existing system firmware versions:' },
          { when: 'fwLow', t: '\u2022 Upgraded system firmware to:' },
          { t: '   \u25e6 SYS: {{sys_final}}' },
          { t: '   \u25e6 MFC: {{mfc_final}}' },
          { t: '   \u25e6 HP: {{hp_final}}' },
          { t: '' },
          { t: 'Software Upgrade & Configuration' },
          { t: '' },
          { when: 'guiLow', t: '\u2022 Upgraded GUI to version {{gui_final}} and added the required SIG file.' },
          { when: 'guiCurrent', t: '\u2022 Verified GUI at version {{gui_final}} and added the required SIG file.' },
          { t: '\u2022 Configured the new 6-digit service password and communicated it to the customer.' },
          { t: '\u2022 Copied the following files to the Run folder:' },
          { t: '   \u25e6 ML16_PulseWidthSetup755.csv' },
          { t: '   \u25e6 ML16_PulseWidthSetup1064.csv' },
          { t: '\u2022 Updated internal settings:' },
          { t: '   \u25e6 Enabled Lamp Count Exceeded message.' },
          { t: '   \u25e6 Enabled High Fluence message.' },
          { t: '   \u25e6 Disabled Change Password message.' },
          { t: '' },
          { t: 'Operational Verification' },
          { t: '' },
          { t: '\u2022 Performed ICD operational verification.{{ops_note}}' },
          { t: '\u2022 Verified High Fluence messages for both Alexandrite (755 nm) and Nd:YAG (1064 nm).' },
          { t: '\u2022 Performed energy operational verification.{{energy_note}}' },
          { t: '' },
          { t: 'ICD Configuration & Customer Communication' },
          { t: '' },
          { when: 'uses134A', t: '\u2022 Following the software upgrade, the ICD setting displayed 1234EZ.' },
          { when: 'uses134A', t: "\u2022 Restored the ICD setting to 134A to match the customer's existing red-cap canisters." },
          { when: 'uses134A', t: '\u2022 Verified the ICD Amount setting was set to 360 g.' },
          { t: '\u2022 Confirmed all ICD settings were restored to their original configuration.' },
          { t: '\u2022 Spoke with {{customer}} and provided the PRD document outlining the procedure for changing the ICD configuration from 134A to 1234EZ through the system interface.' },
          { t: '' },
          { t: 'Recorded Lamp Counts' },
          { t: '' },
          { t: '\u2022 755 nm: {{l755}}' },
          { t: '\u2022 1064 nm: {{l1064}}' },
          { when: 'lampOver', t: '\u2022 Found lamp counts over 900K pulses on ({{lamps_over}}), actual count {{lamps_over_counts}}. Advised {{customer}} that Technical Support has been contacted to schedule a lamp change.' },
        ],
      },
      {
        id: 'assetRevision', title: 'Software Asset Revision', where: 'Salesforce field: SOFTWARE ASSET REVISION',
        lines: [{ t: 'GUI {{gui_final}}' }, { t: 'SYS {{sys_final}}' }, { t: 'MFC {{mfc_final}}' }, { t: 'HP {{hp_final}}' }],
      },
      {
        id: 'chatter', title: 'Work Order chatter: Tech Support', where: 'Post in Work Order chatter', when: 'lampOver',
        lines: [
          { t: '@[Tech Support] The software on this system was upgraded and the system is operational. However I noticed that the {{lamp_exceeds}} 900,000 pulses. Please contact the customer to set up a routine service call. Lamp counts:' },
          { t: '' },
          { t: '755nm Lamp Count: {{l755}}' },
          { t: '1064 Lamp Count: {{l1064}}' },
        ],
      },
      {
        id: 'customerScript', title: 'What to tell the customer', where: 'Say this to the customer (not for Salesforce)', when: 'lampOver',
        lines: [
          { t: 'I noticed that the {{lamp_is_high}} so I flagged it with our technical support team. You can still use the system, but they\'ll reach out to you directly about the next steps to install replacement bulbs.' },
        ],
      },
    ],

    // Shown on the last step for quick reference.
    customerQuestions: [
      { q: 'Lamp count exceeds 900,000 on Alex or Yag (or both)', a: 'Use Salesforce and Chat at Tech Support to report and handle the lamp replacement request.' },
      { q: 'Error code appears at boot-up', a: 'Inform the customer immediately, then call Jesse, Mark, or Bernie.' },
      { q: 'Customer requests additional service on their unit', a: 'Use Salesforce and Chat at Tech Support to initiate the service request.' },
      { q: 'Customer asks clinical settings questions', a: 'Direct the customer to contact our clinical support line.' },
      { q: 'Customer asks about service contract renewal', a: 'Have the customer contact our Contract Administration team.' },
      { q: 'Customer needs to order new Cryogen', a: 'Instruct the customer to order via our eCommerce site or call our Service Administration team.' },
    ],
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = CONFIG;
  else root.CLARITY_CONFIG = CONFIG;
})(typeof globalThis !== 'undefined' ? globalThis : this);
