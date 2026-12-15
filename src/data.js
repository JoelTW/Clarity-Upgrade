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
      { id: 'sys', label: 'ML System FW', min: '1.08', match: ['system'], kind: 'fw' },
      { id: 'mfc', label: 'ML16 MFC FW', min: '1.04', match: ['mfc'], kind: 'fw' },
      { id: 'hp', label: 'ML16 Handpiece FW', min: '1.05', match: ['handpiece'], kind: 'fw' },
      { id: 'gui', label: 'ML GUI', min: '1.13', match: ['gui'], kind: 'gui' },
    ],

    // Lamp counts at or over these trigger the tech support bulb note.
    // null = not set yet, so the note never triggers.
    lampThresholds: { l1064: null, l755: null },

    steps: [
      {
        id: 'versions', title: 'Version check', capture: 'versions',
        intro: 'Start the machine and enter service mode. Then photograph the version screen and check each value it reads.',
        items: [],
      },
      {
        id: 'firmware', title: 'Firmware upgrade', capture: 'after:fw', showIf: 'fwLow',
        intro: 'Upgrade each component marked below, then go back to the system page and enter the new versions.',
        items: [
          { type: 'tick', text: 'Upgrade each firmware component that is below its minimum.' },
          { type: 'tick', text: 'Go back to the system page and confirm the versions are updated and no errors are shown.' },
        ],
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
        items: [
          { type: 'tick', text: 'At the password prompt after reboot, enter the current service password.' },
          { type: 'tick', text: 'The prompt says the password is now 6 digits. Enter the default XXXXXX and confirm it.' },
        ],
      },
      {
        id: 'icd', title: 'ICD auto activation',
        items: [
          { type: 'tick', text: 'In User Mode, press the ICD spray icon. Set Pre, Delay and Post to 5 ms each, and turn the ICD off.' },
          { type: 'question', key: 'uses134A', text: 'Is the customer still using the 134A canister?' },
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
        intro: 'Quick reference. For each row: set pulse width and fluence, pulse rate Single, press Standby and wait for the internal calibration. READY means it passed. If the system reports an error, contact Technical Support.',
        items: [
          { type: 'table', title: '1064nm', setup: '18mm spot cartridge, system at 1064nm, delivery fiber out of the holster.',
            columns: ['Pulse width', 'Fluence'], rows: [['0.30', '0.60'], ['0.30', '3.8'], ['1.0', '0.80'], ['1.0', '11'], ['20', '2.6'], ['20', '38'], ['300', '2.8'], ['300', '38']] },
          { type: 'check', key: 'verify1064', text: '1064nm: every row reached READY with no error.' },
          { type: 'table', title: '755nm', setup: '18mm spot cartridge, system at 755nm, delivery fiber out of the holster.',
            columns: ['Pulse width', 'Fluence'], rows: [['0.30', '0.28'], ['0.30', '3.2'], ['1.0', '1.0'], ['1.0', '9.0'], ['20', '2.4'], ['20', '22'], ['300', '3.0'], ['300', '22']] },
          { type: 'check', key: 'verify755', text: '755nm: every row reached READY with no error.' },
        ],
      },
      { id: 'summary', title: 'Copy into Salesforce', capture: 'summary', items: [] },
    ],

    // Note templates. {{key}} is replaced from the job; see buildValues in logic.js.
    // DRAFT WORDING until Joel sends the real templates.
    templates: [
      {
        id: 'workOrder', title: 'Work order note', where: 'Work order › notes', when: 'always',
        draft: true,
        body: [
          'Clarity II upgrade completed.',
          'ML System FW: {{sys_line}}',
          'ML16 MFC FW: {{mfc_line}}',
          'ML16 Handpiece FW: {{hp_line}}',
          'ML GUI: {{gui_line}}',
          'No errors after firmware upgrade: {{no_errors}}',
          'Migrated back to 134A canister: {{migrated_134a}}',
          'ICD auto activation (10/10/10): {{icd_check}}',
          'High fluence pop-up 1064nm: {{fluence_1064}}',
          'High fluence pop-up 755nm: {{fluence_755}}',
          'User verification 1064nm: {{verify_1064}}',
          'User verification 755nm: {{verify_755}}',
          '1064nm lamp count: {{l1064}}',
          '755nm lamp count: {{l755}}',
        ].join('\n'),
      },
      {
        id: 'bulbFollowUp', title: 'Tech support: bulb follow-up', where: 'Work order › note to tech support', when: 'lampFlag',
        draft: true,
        body: [
          'Please follow up with the customer about a bulb update.',
          '1064nm lamp count: {{l1064}}',
          '755nm lamp count: {{l755}}',
        ].join('\n'),
      },
    ],
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = CONFIG;
  else root.CLARITY_CONFIG = CONFIG;
})(typeof globalThis !== 'undefined' ? globalThis : this);
