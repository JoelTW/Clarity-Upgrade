const test = require('node:test');
const assert = require('node:assert/strict');
const CONFIG = require('../src/data.js');
const { visibleSteps, lampFlags } = require('../src/logic.js');

const allOk = { sys: '1.08', mfc: '1.04', hp: '1.05', gui: '1.13' };
const ids = (state) => visibleSteps(CONFIG, state).map((s) => s.id);

test('all versions current skips firmware and GUI steps', () => {
  assert.deepEqual(ids({ versions: allOk }),
    ['versions', 'security', 'password', 'icd', 'pulsewidth', 'fluence', 'verify', 'summary']);
});

test('a low firmware component adds the firmware step', () => {
  const s = ids({ versions: { ...allOk, sys: '1.06' } });
  assert.ok(s.includes('firmware'));
  assert.ok(!s.includes('gui'));
});

test('a low GUI version adds only the GUI step', () => {
  const s = ids({ versions: { ...allOk, gui: '1.11' } });
  assert.ok(s.includes('gui'));
  assert.ok(!s.includes('firmware'));
});

test('134A migration items show only when the customer still uses 134A', () => {
  const icd = (uses134A) => visibleSteps(CONFIG, { versions: allOk, uses134A }).find((s) => s.id === 'icd');
  const migrate = (step) => step.items.filter((i) => i.showIf === 'uses134A').length;
  assert.equal(migrate(icd(false)), 0);
  assert.equal(migrate(icd(null)), 0);
  assert.ok(migrate(icd(true)) > 0);
});

test('config carries the four components in GUI, System, MFC, Handpiece order', () => {
  assert.deepEqual(CONFIG.components.map((c) => [c.id, c.min]),
    [['gui', '1.13'], ['sys', '1.08'], ['mfc', '1.04'], ['hp', '1.05']]);
});

test('lampFlags never fires without a threshold', () => {
  assert.deepEqual(lampFlags({ l1064: '18420', l755: '9115' }, { l1064: null, l755: null }), []);
});

test('lampFlags fires at or over the threshold', () => {
  assert.deepEqual(lampFlags({ l1064: '18420', l755: '9115' }, { l1064: 15000, l755: 9115 }), ['l1064', 'l755']);
  assert.deepEqual(lampFlags({ l1064: '', l755: 'abc' }, { l1064: 1, l755: 1 }), []);
});

test('lamp threshold is 900,000 pulses on both lamps', () => {
  assert.deepEqual(CONFIG.lampThresholds, { l1064: 900000, l755: 900000 });
});

// ---- step pictures ----
const fs = require('node:fs');
const path = require('node:path');
const SRC = path.join(__dirname, '..', 'src');
const allItems = CONFIG.steps.flatMap((s) => s.items.map((i) => ({ ...i, step: s.id })));
const textOf = (id) => CONFIG.steps.find((s) => s.id === id).items.map((i) => i.text || '').join(' ');

test('every step picture exists and is cached for offline', () => {
  const sw = fs.readFileSync(path.join(SRC, 'sw.js'), 'utf8');
  const imgs = allItems.filter((i) => i.img).map((i) => i.img);
  assert.ok(imgs.length >= 20);
  for (const img of imgs) {
    assert.ok(fs.existsSync(path.join(SRC, img)), img + ' missing');
    assert.ok(sw.includes("'" + img + "'"), img + ' not in sw.js');
    assert.notEqual(img, 'img/placeholder.svg');
  }
});

// Browsers refuse to draw an SVG used as a picture if its XML has any mistake
// (they show a broken image), so check the mistakes hand-made files can have.
function svgProblem(svg) {
  const open = [];
  let rest = '';
  let last = 0;
  for (const m of svg.matchAll(/<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<(\/?)([\w:-]+)((?:\s+[\w:-]+\s*=\s*(?:"[^"<]*"|'[^'<]*'))*)\s*(\/?)>/g)) {
    rest += svg.slice(last, m.index); last = m.index + m[0].length;
    const [, close, name, attrs, selfClose] = m;
    if (!name) continue;
    if (close) { if (open.pop() !== name) return 'unexpected </' + name + '>'; continue; }
    const names = [...attrs.matchAll(/([\w:-]+)\s*=\s*(?:"[^"]*"|'[^']*')/g)].map((a) => a[1]);
    const twice = names.find((n, i) => names.indexOf(n) !== i);
    if (twice) return twice + ' given twice in ' + m[0];
    if (!selfClose) open.push(name);
  }
  rest += svg.slice(last);
  if (rest.includes('<')) return 'bad tag near ' + rest.slice(rest.indexOf('<'), rest.indexOf('<') + 60);
  if (open.length) return '<' + open.pop() + '> never closed';
  if (/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[\da-fA-F]+);)/.test(svg)) return 'bare & or unknown entity';
  if (!/<svg\b[^>]*\sxmlns="http:\/\/www\.w3\.org\/2000\/svg"/.test(svg)) return 'no SVG namespace';
  return null;
}

test('svgProblem spots each mistake that breaks a picture', () => {
  const wrap = (body) => '<svg xmlns="http://www.w3.org/2000/svg">' + body + '</svg>';
  assert.equal(svgProblem(wrap('<g><line x1="0" y1="1"/><text>a &amp; b</text></g>')), null);
  assert.match(svgProblem(wrap('<line y1="1" x1="0" y1="1"/>')), /y1 given twice/);
  assert.match(svgProblem(wrap('<g>')), /unexpected/);
  assert.match(svgProblem(wrap('<text>a & b</text>')), /bare &/);
  assert.match(svgProblem(wrap('<line x1=0/>')), /bad tag/);
  assert.match(svgProblem('<svg></svg>'), /namespace/);
});

test('every step picture is an SVG that browsers will draw', () => {
  const dir = path.join(SRC, 'img', 'steps');
  const broken = fs.readdirSync(dir).map((f) => [f, svgProblem(fs.readFileSync(path.join(dir, f), 'utf8'))]).filter(([, p]) => p);
  assert.deepEqual(broken, []);
});

test('step pictures carry no device identity', () => {
  const dir = path.join(SRC, 'img', 'steps');
  for (const f of fs.readdirSync(dir)) {
    const svg = fs.readFileSync(path.join(dir, f), 'utf8');
    assert.ok(!/Device (Name|ID)\s*:\s*[A-Z0-9]/.test(svg) && !/HB104/.test(svg), f);
  }
});

test('pulse width replace prompt says Yes to All', () => {
  assert.match(textOf('pulsewidth'), /Yes to All/);
});

test('pulse width step ends with step 8, restart the device', () => {
  const ticks = CONFIG.steps.find((s) => s.id === 'pulsewidth').items.filter((i) => i.type === 'tick');
  assert.equal(ticks.length, 8);
  assert.equal(ticks[7].text, 'Restart the device.');
});

test('GUI step goes through the software package folder', () => {
  assert.match(textOf('gui'), /TA260308W-01 Software Package/);
  assert.match(textOf('gui'), /GUI v1\.13 Folder/);
});

test('version check still opens with the boot question', () => {
  assert.equal(CONFIG.steps[0].items[0].key, 'bootOk');
});

test('settings items use the spec values', () => {
  const items = (id) => CONFIG.steps.find((s) => s.id === id).items;
  const after = (id, re) => { const it = items(id); const k = it.findIndex((i) => re.test(i.text || '')); return it[k + 1]; };
  assert.deepEqual(after('icd', /^Set wavelength 1064nm/),
    { type: 'settings', wl: '1064', pw: '0.50', fl: '90', rate: 'Single', spot: '3', icd: { pre: '5', delay: '5', post: '5' } });
  assert.deepEqual(after('fluence', /select YAG 1064nm/), { type: 'settings', wl: '1064', pw: '40', fl: '50', rate: '0.5', spot: '15' });
  assert.deepEqual(after('fluence', /Long-press the 755nm icon/), { type: 'settings', wl: '755', pw: '40', fl: '34', rate: '0.5', spot: '15' });
  const tables = items('verify').filter((i) => i.type === 'table');
  assert.deepEqual(tables.map((t) => [t.wl, t.spot]), [['1064', '18'], ['755', '18']]);
});

test('GUI 1.13 confirmation lands on the first service-mode step after the restart', () => {
  const { guiConfirmStepId } = require('../src/logic.js');
  const low = { ...allOk, gui: '1.11' };
  assert.equal(guiConfirmStepId(CONFIG, { versions: allOk, uses134A: true }), null);
  assert.equal(guiConfirmStepId(CONFIG, { versions: low, uses134A: true }), 'icd');
  assert.equal(guiConfirmStepId(CONFIG, { versions: low, uses134A: false }), 'pulsewidth');
  assert.equal(guiConfirmStepId(CONFIG, { versions: low, uses134A: null }), 'pulsewidth');
  assert.equal(CONFIG.steps.find((s) => s.id === 'gui').capture, undefined);
});

test('GUI confirmation sits next to the service-mode lines', () => {
  const items = (id) => CONFIG.steps.find((s) => s.id === id).items;
  assert.equal(items('pulsewidth')[0].type, 'guiConfirm');
  const icd = items('icd'); const k = icd.findIndex((i) => i.type === 'guiConfirm');
  assert.match(icd[k - 1].text, /Go into Service Mode/);
  assert.equal(icd[k].showIf, 'uses134A');
});

// ---- setup file backup before a firmware upgrade ----
const firmware = (versions) => visibleSteps(CONFIG, { versions: { ...allOk, ...versions } }).find((s) => s.id === 'firmware');
const BACKUP = [
  'Go to service mode, then the "C.Setup" tab.',
  'Make sure the wavelength at the top shows w755. It starts there automatically.',
  'In the "Cal B/D" row (bottom right), press "Read". Wait for the table to fill with numbers.',
  'Press "To File" (top right).',
  'In File Name, type 755_csetup_ and today\'s date, such as 755_csetup_20261230. Then press "OK" (top right).',
  'Change the wavelength at the top to w1064.',
  'Press "Read" and wait for the numbers, then press "To File".',
  'Name it 1064_csetup_ and today\'s date, such as 1064_csetup_20261230. Then press "OK".',
  'Go to the "H.Setup" tab.',
  'Next to "System" (right side), press "Read". Wait for the numbers to fill in.',
  'Next to "GUI" (left side), press "To File".',
  'Name it hsetup_ and today\'s date, such as hsetup_20261230. Then press "OK".',
];
const ticksOf = (step) => step.items.filter((i) => i.type === 'tick').map((i) => i.text);

test('a low System or Handpiece adds the setup file backup', () => {
  assert.deepEqual(ticksOf(firmware({ sys: '1.06' })), BACKUP);
  assert.deepEqual(ticksOf(firmware({ hp: '1.02' })), BACKUP);
  assert.deepEqual(ticksOf(firmware({ sys: '1.06', mfc: '1.01', hp: '1.02' })), BACKUP);
});

test('a low MFC alone has no backup, but keeps the upgrade instruction', () => {
  const step = firmware({ mfc: '1.01' });
  assert.deepEqual(step.items.map((i) => i.type), ['heading']);
  assert.match(step.items[0].note, /^Upgrade each component below\./);
});

test('the upgrade instruction comes after the backup', () => {
  const items = firmware({ sys: '1.06' }).items;
  assert.equal(items[0].text, 'Back up the setup files before upgrading');
  assert.equal(items[0].note, 'The copies are only there in case something goes wrong.');
  assert.equal(items[items.length - 1].text, 'Upgrade the firmware');
});

test('each save picture shows the file name its line gives', () => {
  const saves = CONFIG.steps.find((s) => s.id === 'firmware').items.filter((i) => /such as/.test(i.text || ''));
  assert.equal(saves.length, 3);
  for (const it of saves) {
    const name = it.text.match(/such as (\w+)\./)[1];
    assert.ok(fs.readFileSync(path.join(SRC, it.img), 'utf8').includes('>' + name + '<'), name);
  }
});
