import test from 'node:test';
import assert from 'node:assert/strict';
import { CASES, CATALOG, CODE_ORDER, LOCALITIES, OUT_OF_NETWORK_BILLERS, SERVICE_DATES, caseInfo } from '../src/data.js';
import { MAX_LINES, audit, parseDollars, readDollars, usd, validateSnapshot } from '../src/engine.js';
import { analyzeBill } from '../src/ai-appeal-reasoning.js';
import { makeBundle, makeCsv, sealSummary, verifyBundle, canonical } from '../src/exchange.js';
import { createCase } from '../src/fixtures.js';
import { codeName } from '../src/i18n.js';
import { buildLetter, letterParts } from '../src/letter-builder.js';
import { summaryMarkdown } from '../src/summary-card.js';
import { COPY, worksheetTopics } from '../src/worksheet.js';
import { DEFAULT_TARGET, TARGETS, fairTarget } from '../src/fair-target.js';
import {
  BILLERS, CLASSIC_ERRORS, CODE_GUIDE, ComposerError, NETWORKS, SETTINGS, addLine, blankBill, cloneBill, codeRate, duplicateLine,
  findingFor, keptIds, lineIdFor, plantError, removeLine, searchCodes, settle, toSnapshot, updateLine, withLocality,
} from '../src/composer.js';

const PRESETS = Object.keys(CASES);
const kinds = report => report.findings.map(item => item.kind);
const run = draft => audit(toSnapshot(draft));
const fails = (action, code) => assert.throws(action, error => error instanceof ComposerError && error.code === code, code);
const blankWith = (...inputs) => inputs.reduce((draft, input) => addLine(draft, input), blankBill());

for (const id of PRESETS) {
  for (const locality of Object.keys(LOCALITIES)) {
    test(`an untouched copy of ${id} in ${locality} audits exactly like the case it came from`, () => {
      const source = createCase(id, locality);
      const copy = toSnapshot(cloneBill(source));
      assert.deepEqual(copy.lines, source.lines);
      assert.deepEqual(copy.totals, source.totals);
      assert.deepEqual(copy.gfe, source.gfe);
      assert.deepEqual(audit(copy), audit(source));
      assert.equal(caseInfo(copy).coverage, CASES[id].coverage);
      for (const percent of TARGETS) assert.deepEqual(fairTarget(copy, audit(copy), percent), fairTarget(source, audit(source), percent));
    });
  }
}

test('copying a preset the reader already edited keeps the edited lines and settles the totals', () => {
  const source = createCase('demo-er');
  source.lines[3].billed = 9900;
  assert(kinds(audit(source)).includes('math-line-total'));
  const copy = toSnapshot(cloneBill(source));
  assert.equal(copy.lines[3].billed, 9900);
  assert(audit(copy).balances.every(row => row.matches));
});

test('a blank practice bill is valid, balanced and raises nothing', () => {
  const snapshot = toSnapshot(blankBill('locality-c'));
  assert.doesNotThrow(() => validateSnapshot(snapshot));
  assert.equal(snapshot.locality, 'locality-c');
  assert.equal(snapshot.lines.length, 0);
  const report = audit(snapshot);
  assert.equal(report.reviewCount, 0);
  assert(report.balances.every(row => row.matches));
});

test('adding a line fills in who usually bills it, where, and an invented charge', () => {
  const [visit, lab, scan] = toSnapshot(blankWith({ code: '99284' }, { code: '80053' }, { code: '70551' })).lines;
  assert.deepEqual([visit.entity, visit.setting, visit.billed, visit.units], ['demo-provider', 'facility', 46000, 1]);
  assert.deepEqual([lab.entity, lab.setting], ['demo-lab', 'office']);
  assert.deepEqual([scan.entity, scan.setting], ['demo-imaging', 'office']);
  assert(CODE_ORDER.every(code => CODE_GUIDE[code].sample > 0), 'every code has a sample charge');
  assert.deepEqual(Object.keys(CODE_GUIDE).sort(), Object.keys(CATALOG).sort());
  assert.deepEqual([...CODE_ORDER].sort(), Object.keys(CATALOG).sort());
});

test('editing a charge or units changes that line, the totals and nothing else', () => {
  const before = blankWith({ code: '99213' }, { code: '85025' });
  const after = updateLine(before, before.lines[1].key, { billed: 5000, units: 2 });
  const [first, second] = toSnapshot(after).lines;
  assert.deepEqual(first, toSnapshot(before).lines[0]);
  assert.deepEqual([second.units, second.billed], [2, 5000]);
  assert.equal(toSnapshot(after).totals.billed, 21500);
  assert.equal(toSnapshot(before).totals.billed, 19900, 'the earlier draft is untouched, so undo is just the earlier value');
  assert(Object.isFrozen(before) && Object.isFrozen(before.lines) && Object.isFrozen(before.lines[0]));
});

test('removing a line renumbers the bill and clears the flag it caused', () => {
  const draft = blankWith({ code: '99213' }, { code: '80053' }, { code: '82947' });
  assert.deepEqual(kinds(run(draft)), ['ptp-pair-review']);
  const without = removeLine(draft, draft.lines[2].key);
  assert.deepEqual(toSnapshot(without).lines.map(line => line.id), ['line-1', 'line-2']);
  assert.deepEqual(kinds(run(without)), []);
  const renumbered = removeLine(draft, draft.lines[0].key);
  assert.deepEqual(run(renumbered).findings[0].lineIds, ['line-1', 'line-2']);
});

test('duplicating a line lands beside the original and is caught as a repeated charge', () => {
  const draft = blankWith({ code: '99213' }, { code: '36415' });
  const twice = duplicateLine(draft, draft.lines[0].key);
  assert.deepEqual(twice.lines.map(line => line.code), ['99213', '99213', '36415']);
  const [flag] = run(twice).findings;
  assert.equal(flag.kind, 'exact-duplicate');
  assert.deepEqual(flag.lineIds, ['line-1', 'line-2']);
});

test('the bill it twice option adds two identical lines at once', () => {
  const draft = addLine(blankBill(), { code: '71046', twice: true });
  assert.equal(draft.lines.length, 2);
  assert.notEqual(draft.lines[0].key, draft.lines[1].key);
  assert.deepEqual(kinds(run(draft)), ['exact-duplicate']);
});

test('changing the service resets who bills it, the place and stale modifiers', () => {
  const draft = blankWith({ code: '71046', modifiers: ['26'], evidence: 'site' });
  const changed = updateLine(draft, draft.lines[0].key, { code: '80053' }).lines[0];
  assert.deepEqual([changed.biller, changed.setting, changed.modifiers, changed.evidence], ['lab', 'office', [], 'none']);
  assert.equal(changed.billed, 12000, 'the charge the reader typed stays');
});

test('a hospital facility fee is compared for illustration only, in or out of network', () => {
  const draft = blankWith({ code: '99285', biller: 'hospital' });
  assert.equal(toSnapshot(draft).lines[0].entity, 'demo-hospital');
  assert.equal(run(draft).references[0].comparisonOnly, true);
  const out = updateLine(draft, draft.lines[0].key, { network: 'out' });
  assert.equal(toSnapshot(out).lines[0].entity, 'demo-oonh');
  const report = run(out);
  assert.deepEqual(kinds(report), ['out-of-network']);
  assert.match(report.findings[0].detail, /^Out-of-network hospital billed \$690\.00 for 99285/);
  assert.equal(report.references[0].comparisonOnly, true);
});

const outside = (...lines) => blankWith(...lines.map(line => ({ network: 'out', ...line })));

test('two out-of-network billers are two billers, so their charges never repeat each other', () => {
  const twice = outside({ code: '71046' }, { code: '71046' });
  const priced = draft => fairTarget(toSnapshot(draft), run(draft)).savings;
  assert.deepEqual(kinds(run(twice)), ['exact-duplicate', 'out-of-network', 'out-of-network'], 'one biller, billed twice');
  assert.equal(priced(twice), 17360);
  const split = updateLine(twice, twice.lines[1].key, { biller: 'provider' });
  assert.deepEqual(kinds(run(split)), ['out-of-network', 'out-of-network']);
  assert.equal(priced(split), 10720);
});

test('an out-of-network panel and another biller\'s glucose test are not a pair', () => {
  const same = outside({ code: '80053' }, { code: '82947' });
  assert.deepEqual(kinds(run(same)), ['ptp-pair-review', 'out-of-network', 'out-of-network'], 'one laboratory, a panel and its part');
  const split = updateLine(same, same.lines[1].key, { biller: 'provider' });
  assert.deepEqual(kinds(run(split)), ['out-of-network', 'out-of-network']);
});

test('every out-of-network biller has its own identity, keeps every rule and survives a copy', () => {
  const seen = new Set();
  for (const biller of Object.keys(BILLERS)) {
    const draft = outside({ code: '71046', biller, units: 3 });
    const [line] = toSnapshot(draft).lines;
    seen.add(line.entity);
    assert(OUT_OF_NETWORK_BILLERS.includes(line.entity), biller);
    // A hospital facility fee is outside the practitioner unit limits, in network or out.
    assert.deepEqual(kinds(run(draft)).sort(), biller === 'hospital' ? ['out-of-network'] : ['mue-units', 'out-of-network'], biller);
    const copy = cloneBill(toSnapshot(draft));
    assert.deepEqual([copy.lines[0].biller, copy.lines[0].network], [biller, 'out']);
    assert.deepEqual(run(copy).findings, run(draft).findings);
  }
  assert.deepEqual([...seen].sort(), [...OUT_OF_NETWORK_BILLERS].sort());
  assert.equal(toSnapshot(cloneBill(createCase('demo-surprise'))).lines[2].entity, 'demo-oono', 'the preset biller is unchanged');
});

test('each network status reaches the No Surprises Act check the way it should', () => {
  const draft = blankWith({ code: '99285' });
  const key = draft.lines[0].key;
  assert.deepEqual(kinds(run(draft)), []);
  assert.deepEqual(kinds(run(updateLine(draft, key, { network: 'out' }))), ['out-of-network']);
  const self = updateLine(draft, key, { network: 'self' });
  assert.deepEqual(kinds(run(self)), []);
  assert.equal(toSnapshot(self).id, 'custom-self-pay');
  assert.equal(caseInfo(toSnapshot(self)).coverage, 'Self-pay bill');
});

test('units over the reference fire the MUE check and matching documentation softens an NCCI pair', () => {
  assert.deepEqual(kinds(run(blankWith({ code: '71046', units: 6 }))), ['mue-units']);
  assert.deepEqual(kinds(run(blankWith({ code: '71046', units: 2 }))), []);
  const pair = blankWith({ code: '45385' }, { code: '45380' });
  assert.deepEqual(kinds(run(pair)), ['ptp-pair-review']);
  const noted = updateLine(pair, pair.lines[1].key, { modifiers: ['XS'], evidence: 'site' });
  assert.deepEqual(kinds(run(noted)), ['ptp-documented-review']);
  assert.equal(run(noted).reviewCount, 0);
});

test('a service on another date is not a duplicate and not a pair', () => {
  const draft = blankWith({ code: '80053', day: SERVICE_DATES[0] }, { code: '82947', day: SERVICE_DATES[1] }, { code: '80053', day: SERVICE_DATES[2] });
  assert.deepEqual(kinds(run(draft)), []);
  assert.match(buildLetter(toSnapshot(draft), run(draft)), /service dates 2026-10-08, 2026-10-21 and 2026-11-03/);
});

test('a charge the plan never processed lands on the patient, to the cent', () => {
  const before = settle(cloneBill(createCase('demo-clean')));
  assert.deepEqual([before.billed, before.adjustment, before.insurer, before.patient], [21000, 9000, 9500, 2500]);
  const after = settle(addLine(cloneBill(createCase('demo-clean')), { code: '71046', billed: 12000 }));
  assert.deepEqual([after.billed, after.adjustment, after.insurer, after.patient], [33000, 9000, 9500, 14500]);
  assert.equal(after.deductible + after.coinsurance + after.copay, after.patient);
});

test('a self-pay copy keeps its written estimate until any line joins a plan', () => {
  const draft = cloneBill(createCase('demo-imaging'));
  assert.deepEqual(kinds(run(draft)), ['gfe-threshold']);
  const cheaper = updateLine(draft, draft.lines[0].key, { billed: 80000 });
  assert.deepEqual(kinds(run(cheaper)), [], 'a $150 gap is under the $400 screen');
  const insured = updateLine(draft, draft.lines[0].key, { network: 'in' });
  assert.equal(toSnapshot(insured).gfe, null);
  assert.equal(toSnapshot(insured).id, 'custom-insured');
  const added = addLine(draft, { code: '80053' });
  assert.equal(added.lines[1].network, 'self', 'a new line follows a wholly self-pay bill');
});

test('every rejected change names its reason and leaves the draft alone', () => {
  const draft = blankWith({ code: '99213' });
  const { key } = draft.lines[0];
  fails(() => addLine(draft, {}), 'code');
  fails(() => addLine(draft, { code: '00000' }), 'code');
  fails(() => addLine(draft, { code: 'toString' }), 'code');
  for (const units of [0, -1, 1.5, 501, NaN, '3']) fails(() => updateLine(draft, key, { units }), 'units');
  for (const billed of [-1, 1.5, NaN, null, 100_000_001]) fails(() => updateLine(draft, key, { billed }), 'charge');
  fails(() => updateLine(draft, key, { day: '2026-12-25' }), 'day');
  fails(() => updateLine(draft, key, { biller: 'constructor' }), 'biller');
  fails(() => updateLine(draft, key, { network: 'maybe' }), 'network');
  fails(() => updateLine(draft, key, { setting: 'home' }), 'setting');
  fails(() => updateLine(draft, key, { modifiers: ['26', 'TC'] }), 'modifier');
  fails(() => updateLine(draft, key, { modifiers: ['ZZ'] }), 'modifier');
  fails(() => updateLine(draft, key, { evidence: 'trust me' }), 'evidence');
  fails(() => updateLine(draft, key, { name: 'Jane' }), 'field');
  fails(() => removeLine(draft, 99), 'line');
  fails(() => withLocality(draft, 'locality-z'), 'locality');
  fails(() => updateLine(addLine(draft, { code: '45385', billed: 60_000_000 }), key, { billed: 50_000_000 }), 'total');
  fails(() => plantError(draft, 'arson'), 'kind');
  assert.equal(draft.lines.length, 1);
});

test('money typed by hand may carry a dollar sign and commas, and nothing else', () => {
  for (const [typed, cents] of [['1480', 148000], ['$1,480', 148000], [' $1,480.50 ', 148050], ['1,000,000.00', 100_000_000], ['0', 0], ['12.5', 1250]]) assert.equal(readDollars(typed), cents, typed);
  for (const typed of ['', '$', '-5', '1.234', '1e3', 'abc', '1,000,000.01', null, undefined, NaN]) assert.equal(readDollars(typed), null, String(typed));
  assert.equal(parseDollars('1,480'), null, 'exports and replays still use the strict form');
});

test('a draft line cannot smuggle in a key, a covered flag or free text', () => {
  const draft = addLine(blankWith({ code: '99213' }), { code: '36415', key: 1, covered: true, kept: true });
  assert.deepEqual(draft.lines.map(line => [line.key, line.covered, line.kept]), [[1, false, false], [2, false, false]]);
  assert.deepEqual(Object.keys(draft.lines[0]).sort(), ['billed', 'biller', 'code', 'covered', 'day', 'evidence', 'kept', 'key', 'modifiers', 'network', 'setting', 'units']);
  fails(() => updateLine(draft, 1, { kept: 'yes' }), 'kept');
  fails(() => addLine(draft, { code: '36415', note: 'anything' }), 'field');
});

test('an accepted charge follows its line, never its copy, and never reaches the audit', () => {
  const start = cloneBill(createCase('demo-er'), new Set(['line-4', 'line-6']));
  assert.deepEqual([...keptIds(start)], ['line-4', 'line-6'], 'a copy keeps what was unticked on the original');
  assert.deepEqual([...keptIds(cloneBill(createCase('demo-er')))], []);
  assert.deepEqual(toSnapshot(start), toSnapshot(cloneBill(createCase('demo-er'))), 'the audit and every export see the same bill');
  const [first, , , glucose] = start.lines;
  assert.deepEqual([...keptIds(removeLine(start, first.key))], ['line-3', 'line-5'], 'renumbered with the bill');
  assert.deepEqual([...keptIds(duplicateLine(start, glucose.key))], ['line-4', 'line-7'], 'the new copy is open to question');
  assert.deepEqual([...keptIds(updateLine(start, glucose.key, { billed: 100 }))], ['line-4', 'line-6'], 'a new price is still accepted');
  assert.deepEqual([...keptIds(updateLine(start, glucose.key, { code: '85025' }))], ['line-6'], 'a different service is a new question');
  assert.deepEqual([...keptIds(updateLine(start, glucose.key, { kept: false }))], ['line-6']);
});

test('a full bill refuses another line and another planted error', () => {
  let draft = blankBill();
  while (draft.lines.length < MAX_LINES) draft = addLine(draft, { code: CODE_ORDER[draft.lines.length % CODE_ORDER.length], day: SERVICE_DATES[draft.lines.length % 3] });
  assert.doesNotThrow(() => run(draft));
  fails(() => addLine(draft, { code: '36415' }), 'full');
  for (const kind of Object.keys(CLASSIC_ERRORS)) fails(() => plantError(draft, kind), 'full');
});

test('the picker finds every service by code, by English name and by Spanish name', () => {
  assert.equal(searchCodes('').length, 23);
  for (const code of CODE_ORDER) {
    assert.equal(searchCodes(code)[0], code);
    assert.equal(searchCodes(code.toLowerCase())[0], code);
    assert(searchCodes(codeName(code, 'en')).includes(code), codeName(code, 'en'));
    assert(searchCodes(codeName(code, 'es')).includes(code), codeName(code, 'es'));
  }
});

test('the picker understands everyday words, partial codes, accents and nonsense', () => {
  assert.deepEqual(searchCodes('9928'), ['99281', '99282', '99283', '99284', '99285']);
  assert.deepEqual(searchCodes('mri'), ['70551', '72148']);
  assert.deepEqual(searchCodes('x-ray'), ['71046']);
  assert.deepEqual(searchCodes('emergency critical'), ['99285']);
  assert.deepEqual(searchCodes('sugar'), ['82947']);
  assert.deepEqual(searchCodes('trigliceridos'), searchCodes('TRIGLIC\u00c9RIDOS'));
  assert.deepEqual(searchCodes('trigliceridos'), ['84478']);
  assert.deepEqual(searchCodes('zebra'), []);
  assert.deepEqual(searchCodes('mri zebra'), []);
});

test('the rate beside a code is the embedded RVU26D figure for where it is usually done', () => {
  assert.equal(usd(codeRate('99284', 'locality-a')), '$123.26');
  assert.equal(usd(codeRate('99285', 'locality-b')), '$192.81');
  assert.equal(usd(codeRate('74177', 'locality-b')), '$344.97');
  for (const code of ['80053', '80048', '80061', '82465', '84478', '83718', '82947', '85025', '36415']) assert.equal(codeRate(code, 'locality-a'), null, code);
});

for (const kind of Object.keys(CLASSIC_ERRORS)) {
  test(`planting ${kind} on a clean or blank bill raises exactly one flag, and removing it clears the bill`, () => {
    for (const start of [cloneBill(createCase('demo-clean')), blankBill()]) {
      const planted = plantError(start, kind);
      const report = run(planted.draft);
      assert.deepEqual(kinds(report), [CLASSIC_ERRORS[kind]]);
      const flag = findingFor(report, planted.draft, planted);
      assert.equal(flag, report.findings[0]);
      assert.deepEqual(planted.keys.map(key => lineIdFor(planted.draft, key)).filter(id => !flag.lineIds.includes(id)), []);
      const added = planted.draft.lines.filter(line => !start.lines.some(old => old.key === line.key));
      assert.equal(run(added.reduce((draft, line) => removeLine(draft, line.key), planted.draft)).reviewCount, 0);
    }
  });

  test(`planting ${kind} is caught on a copy of every preset, twice in a row`, () => {
    for (const id of PRESETS) {
      let draft = cloneBill(createCase(id));
      for (let round = 0; round < 2; round++) {
        const planted = plantError(draft, kind);
        const flag = findingFor(run(planted.draft), planted.draft, planted);
        assert.equal(flag?.kind, CLASSIC_ERRORS[kind], `${id} round ${round + 1}`);
        draft = planted.draft;
      }
    }
  });
}

test('a planted repeat skips the line that would also break a unit limit, so one mistake gives one flag', () => {
  // Repeating the $690.00 visit would raise a repeat and a unit flag together. The $34.00 blood count allows two a day.
  const start = blankWith({ code: '99285' }, { code: '85025' });
  assert.deepEqual(kinds(run(duplicateLine(start, start.lines[0].key))).sort(), ['exact-duplicate', 'mue-units']);
  const planted = plantError(start, 'duplicate');
  assert.deepEqual(kinds(run(planted.draft)), ['exact-duplicate']);
  assert.deepEqual(planted.draft.lines.map(line => line.code), ['99285', '85025', '85025']);
});

test('the first unbundled pair uses two codes that both have a Medicare rate', () => {
  const { draft } = plantError(cloneBill(createCase('demo-clean')), 'unbundled');
  assert.deepEqual(draft.lines.slice(-2).map(line => line.code), ['45385', '45380']);
  const { references } = run(draft);
  assert(references.slice(-2).every(row => row.unitCents > 0));
});

test('a planted error that is later removed is no longer reported as caught', () => {
  const planted = plantError(cloneBill(createCase('demo-clean')), 'units');
  const cleared = removeLine(planted.draft, planted.keys[0]);
  assert.equal(findingFor(run(cleared), cleared, planted), null);
  const lowered = updateLine(planted.draft, planted.keys[0], { units: 1 });
  assert.equal(findingFor(run(lowered), lowered, planted), null);
});

test('a practice bill survives the export and replay path but can never be sealed into a link', async () => {
  const { draft } = plantError(cloneBill(createCase('demo-clean')), 'surprise');
  const snapshot = toSnapshot(draft);
  const replay = await verifyBundle(canonical(await makeBundle(snapshot)));
  assert.equal(replay.ok, true, replay.reason);
  assert.equal(replay.reviewCount, 1);
  assert.match(makeCsv(snapshot), /Practice bill/);
  assert.match(summaryMarkdown(snapshot, audit(snapshot)), /\*\*Practice bill\*\* \(custom-insured\)/);
  await assert.rejects(() => sealSummary(snapshot.id, snapshot.locality));
});

// Seeded so a failure can be replayed.
function random(seed) {
  let state = seed;
  return max => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor((state / 2 ** 32) * max);
  };
}

test('4,000 random edits never break the audit, the balances, the fair target or any document', () => {
  const next = random(20261225);
  const pick = list => list[next(list.length)];
  let rejected = 0;
  let edits = 0;
  for (let round = 0; round < 80; round++) {
    let draft = next(3) ? cloneBill(createCase(pick(PRESETS), pick(Object.keys(LOCALITIES)))) : blankBill(pick(Object.keys(LOCALITIES)));
    for (let step = 0; step < 50; step++) {
      edits++;
      const line = draft.lines.length ? pick(draft.lines) : null;
      const change = next(9);
      try {
        if (change === 0 || !line) draft = addLine(draft, { code: pick(CODE_ORDER), day: pick(SERVICE_DATES), network: pick(NETWORKS), biller: pick(Object.keys(BILLERS)), twice: next(4) === 0 });
        else if (change === 1) draft = updateLine(draft, line.key, { units: next(12), billed: next(500_000) });
        else if (change === 2) draft = updateLine(draft, line.key, { code: pick(CODE_ORDER) });
        else if (change === 3) draft = updateLine(draft, line.key, { network: pick(NETWORKS), biller: pick(Object.keys(BILLERS)), setting: pick(SETTINGS) });
        else if (change === 4) draft = updateLine(draft, line.key, { modifiers: next(2) ? [pick(['26', 'TC', '59', 'XS', '91'])] : [], evidence: pick(['none', 'site', 'encounter', 'repeat-lab']) });
        else if (change === 5) draft = removeLine(draft, line.key);
        else if (change === 8) draft = updateLine(draft, line.key, { kept: !line.kept });
        else if (change === 6) draft = plantError(draft, pick(Object.keys(CLASSIC_ERRORS))).draft;
        else draft = withLocality(duplicateLine(draft, line.key), pick(Object.keys(LOCALITIES)));
      } catch (error) {
        assert(error instanceof ComposerError, `${error.stack}`);
        rejected++;
      }
      const snapshot = toSnapshot(draft);
      const report = audit(snapshot);
      assert(report.balances.every(row => row.matches), JSON.stringify(report.balances));
      for (const value of Object.values(snapshot.totals)) assert(value >= 0);
      const kept = keptIds(draft);
      for (const percent of TARGETS) {
        const target = fairTarget(snapshot, report, percent, kept);
        const all = fairTarget(snapshot, report, percent);
        assert.equal(target.savings, all.savings - all.rows.reduce((sum, row) => sum + (kept.has(row.id) ? row.asked : 0), 0));
        assert(target.questions.every(item => report.findings.includes(item)) && all.questions.length === report.findings.length);
        assert.equal(target.flagged + target.above + target.target, target.billed);
        assert(target.patientSavings >= 0 && target.patientSavings <= target.patient);
        for (const row of target.rows) {
          assert.equal(row.flagged + row.above + row.target, row.billed);
          assert(row.flagged >= 0 && row.above >= 0 && row.target >= 0);
        }
      }
      if (step % 10) continue;
      const { recoverable } = analyzeBill(snapshot);
      assert(recoverable.lowCents >= 0 && recoverable.highCents <= snapshot.totals.billed, JSON.stringify(recoverable));
      const documents = [buildLetter(snapshot, report), buildLetter(snapshot, report, null, fairTarget(snapshot, report, 200, kept)), summaryMarkdown(snapshot, report), makeCsv(snapshot), COPY.es.cases[snapshot.id], ...worksheetTopics(report).map(topic => COPY.es.checks[topic])];
      for (const document of documents) assert.doesNotMatch(document, /undefined|NaN|\[object/);
      const ticked = fairTarget(snapshot, report, 200, kept);
      const { questions } = letterParts(snapshot, report, null, ticked);
      assert.equal(worksheetTopics(report, ticked).includes('gfe'), /estimate/.test(questions), 'the letter and the worksheet agree on the estimate');
      for (const id of kept) assert.doesNotMatch(questions, new RegExp(`\\bL${id.slice(5)}\\b`), `${id} was accepted and the letter still names it`);
      for (const row of fairTarget(snapshot, report, 200, kept).rows) {
        if (row.asked > 0 && row.reason !== 'kept') assert(documents[1].includes(`L${row.id.slice(5)} / ${row.code}`), `${row.id} is ticked but the letter does not ask about it`);
      }
    }
  }
  assert.equal(edits, 4000);
  assert(rejected > 0, 'the run should also hit the limits');
  assert.equal(DEFAULT_TARGET, 200);
});
