import test from 'node:test';
import assert from 'node:assert/strict';
import { CASES } from '../src/data.js';
import { audit } from '../src/engine.js';
import { createCase } from '../src/fixtures.js';
import { assistanceBlock, buildLetter, letterParts, swapPart } from '../src/letter-builder.js';
import { COPY, worksheetTopics } from '../src/worksheet.js';
import { MAX_HOUSEHOLD, TARGETS, charityTier, fairTarget, multipleText, percentText } from '../src/fair-target.js';
import { addLine, blankBill, cloneBill, duplicateLine, toSnapshot, updateLine } from '../src/composer.js';

const price = (snapshot, percent = 200) => fairTarget(snapshot, audit(snapshot), percent);
const row = (result, number) => result.rows.find(item => item.id === `line-${number}`);
const totals = ({ billed, flagged, above, target, savings }) => [billed, flagged, above, target, savings];

test('ER visit at 200% of Medicare, worked by hand', () => {
  const result = price(createCase('demo-er'));
  // Flagged: the repeated $120.00 film and the $39.00 glucose test already inside the metabolic panel.
  // Above: $460.00 - 2 x $123.26, $120.00 - 2 x $10.18 and $116.00 - 2 x $10.18.
  assert.deepEqual(totals(result), [245300, 12000 + 3900, 21348 + 9964 + 9564, 188524, 56776]);
  assert.deepEqual(result.rows.map(item => item.target), [148000, 24652, 11800, 0, 2036, 0, 2036]);
  assert.deepEqual(result.rows.map(item => item.reason), [null, null, null, 'unbundled', null, 'duplicate', null]);
  assert.deepEqual(result.rows.map(item => item.basis), ['facility', 'benchmark', 'unlisted', 'unlisted', 'benchmark', 'benchmark', 'benchmark']);
  assert.equal(result.compared, 4);
  // $567.76 of $2,453.00 is the same share as $69.44 of the $300.00 balance.
  assert.deepEqual([result.patient, result.patientSavings], [30000, 6944]);
});

test('every preset at every benchmark', () => {
  const expected = {
    'demo-er': [[245300, 15900, 48057, 181343, 63957], [245300, 15900, 40876, 188524, 56776], [245300, 15900, 33695, 195705, 49595]],
    'demo-imaging': [[112500, 47500, 31437, 33563, 78937], [112500, 47500, 20250, 44750, 67750], [112500, 47500, 9062, 55938, 56562]],
    'demo-clean': [[21000, 0, 3115, 17885, 3115], [21000, 0, 0, 21000, 0], [21000, 0, 0, 21000, 0]],
    'demo-surprise': [[947700, 330278, 278254, 339168, 608532], [947700, 320638, 261006, 366056, 581644], [947700, 310997, 243757, 392946, 554754]],
  };
  for (const [id, values] of Object.entries(expected)) TARGETS.forEach((percent, i) => assert.deepEqual(totals(price(createCase(id), percent)), values[i], `${id} ${percent}`));
});

test('the self-pay bill gives back the whole gap over its written estimate first', () => {
  const result = price(createCase('demo-imaging'));
  assert.equal(result.flagged, 112500 - 65000);
  assert.equal(row(result, 1).reason, 'estimate');
  assert.equal(result.target, 44750, 'two times the $223.75 Medicare rate');
  assert.equal(result.patientSavings, result.savings, 'a self-pay patient owes the whole bill');
});

test('a repeated self-pay scan is not questioned again by the estimate gap', () => {
  // Two scans at $1,125.00 against a $650.00 estimate is a $1,600.00 gap, and $1,125.00 of it is the repeat.
  const draft = cloneBill(createCase('demo-imaging'));
  const result = price(toSnapshot(duplicateLine(draft, draft.lines[0].key)));
  assert.equal(result.billed, 225000);
  assert.equal(result.flagged, 160000);
  assert.deepEqual(result.rows.map(item => [item.reason, item.flagged]), [['estimate', 47500], ['duplicate', 112500]]);
  assert.equal(result.target, 44750);
});

test('a hospital facility fee or a line with no rate is never priced at zero', () => {
  const draft = [{ code: '99285', biller: 'hospital', billed: 240000 }, { code: '80061', billed: 8800 }, { code: '99285', biller: 'hospital', network: 'out', billed: 90000, day: '2026-10-21' }]
    .reduce((bill, line) => addLine(bill, line), blankBill());
  const result = price(toSnapshot(draft));
  assert.deepEqual(result.rows.map(item => item.target), [240000, 8800, 90000]);
  assert.deepEqual(result.rows.map(item => item.multipleTenths), [null, null, null]);
  assert.equal(result.compared, 0);
  assert.equal(result.savings, 0);
});

test('units over the reference come off once, even when the line is also a repeat', () => {
  // Three films a day is one over the reference of two. $360.00 for three is $120.00 each.
  const films = addLine(blankBill(), { code: '71046', units: 3, billed: 36000 });
  const one = price(toSnapshot(films));
  assert.equal(one.flagged, 12000);
  assert.equal(row(one, 1).reason, 'units');
  // Two identical lines of two films: the copy goes as a repeat, which already brings the day back to two.
  const repeated = addLine(blankBill(), { code: '71046', units: 2, billed: 20000, twice: true });
  assert.deepEqual(audit(toSnapshot(repeated)).findings.map(item => item.kind).sort(), ['exact-duplicate', 'mue-units']);
  const both = price(toSnapshot(repeated));
  assert.equal(both.flagged, 20000);
  assert.deepEqual(both.rows.map(item => item.reason), [null, 'duplicate']);
});

test('one line cited by two rules is still questioned only once', () => {
  // The second code of a pair, billed twice: the copy is a repeat and the first is unbundled. Nothing is counted twice.
  const draft = [{ code: '80053', billed: 11800 }, { code: '82947', billed: 3900, twice: true }].reduce((bill, line) => addLine(bill, line), blankBill());
  const result = price(toSnapshot(draft));
  assert.equal(audit(toSnapshot(draft)).reviewCount, 3);
  assert.equal(result.flagged, 7800);
  assert.deepEqual(result.rows.map(item => item.target), [11800, 0, 0]);
});

test('an out-of-network line is repriced to the benchmark and the rest is flagged', () => {
  const result = price(createCase('demo-surprise'));
  assert.equal(row(result, 3).target, 38562, 'two times $192.81');
  assert.equal(row(result, 3).flagged, 115000 - 38562);
  assert.equal(row(result, 3).reason, 'network');
});

test('a charge already within the benchmark keeps its billed amount', () => {
  const draft = addLine(blankBill('locality-a'), { code: '99284', billed: 20000 });
  const result = price(toSnapshot(draft));
  assert.deepEqual([row(result, 1).above, row(result, 1).target], [0, 20000]);
  assert.equal(row(result, 1).multipleTenths, 16);
  assert.equal(multipleText(16), '1.6x');
});

test('editing one line moves the fair target by exactly that line', () => {
  const draft = cloneBill(createCase('demo-er'));
  const higher = updateLine(draft, draft.lines[1].key, { billed: 56000 });
  const before = price(toSnapshot(draft));
  const after = price(toSnapshot(higher));
  assert.equal(after.above - before.above, 10000);
  assert.equal(after.target, before.target);
});

test('accepting one charge takes exactly that charge off the total, on every line of every case', () => {
  let tried = 0;
  for (const id of ['demo-er', 'demo-imaging', 'demo-clean', 'demo-surprise']) for (const percent of TARGETS) {
    const snapshot = createCase(id);
    const report = audit(snapshot);
    const all = fairTarget(snapshot, report, percent);
    assert.equal(all.savings, all.rows.reduce((sum, item) => sum + item.asked, 0));
    for (const line of all.rows) {
      const result = fairTarget(snapshot, report, percent, new Set([line.id]));
      assert.equal(result.savings, all.savings - line.asked, `${id} ${percent} ${line.id}`);
      assert.equal(result.flagged + result.above + result.target, result.billed);
      const accepted = result.rows.find(item => item.id === line.id);
      assert.deepEqual([accepted.target, accepted.reason], line.asked ? [line.billed, 'kept'] : [line.target, line.reason]);
      assert.deepEqual(result.rows.filter(item => item.id !== line.id), all.rows.filter(item => item.id !== line.id), 'no other line moves');
      tried += line.asked > 0 ? 1 : 0;
    }
    const none = fairTarget(snapshot, report, percent, new Set(all.rows.map(item => item.id)));
    assert.deepEqual(totals(none), [all.billed, 0, 0, all.billed, 0]);
  }
  assert(tried > 20, `${tried} questioned lines`);
});

test('a finding leaves the letter when the reader accepts the charge behind it, worked by hand on the ER visit', () => {
  const snapshot = createCase('demo-er');
  const report = audit(snapshot);
  const ask = (...numbers) => fairTarget(snapshot, report, 200, new Set(numbers.map(number => `line-${number}`)));
  const kinds = result => result.questions.map(item => item.kind);
  const every = ['exact-duplicate', 'near-duplicate', 'ptp-pair-review', 'mue-units'];
  assert.deepEqual(kinds(ask()), every);
  // The $39.00 glucose test is the whole unbundling question. The $120.00 repeat is the whole duplicate question.
  assert.deepEqual([ask(4).savings, kinds(ask(4))], [56776 - 3900, ['exact-duplicate', 'near-duplicate', 'mue-units']]);
  // The other two films are still alike, and two films are within the published limit of two a day.
  assert.deepEqual([ask(6).savings, kinds(ask(6))], [56776 - 12000, ['near-duplicate', 'ptp-pair-review']]);
  assert.deepEqual(kinds(ask(5)), ['exact-duplicate', 'near-duplicate', 'ptp-pair-review'], 'the repeat keeps its $120.00');
  assert.deepEqual(kinds(ask(2)), every, 'a price above the benchmark is not a finding');
  assert.deepEqual(kinds(ask(5, 6)), ['ptp-pair-review'], 'one film is not a repeat of anything still asked about');
  assert.deepEqual(kinds(ask(5, 6, 7)), ['ptp-pair-review']);
  for (const percent of TARGETS) assert.deepEqual(kinds(fairTarget(snapshot, report, percent, new Set(['line-6']))), ['near-duplicate', 'ptp-pair-review'], 'the benchmark never changes what is asked');
  const letter = buildLetter(snapshot, report, null, ask(4, 6));
  assert.match(letter, /\n1\. Similar same-day charges \(lines L5, L7\)/);
  assert.doesNotMatch(letter, /unbundling|Repeated charge|Units above|82947|\bL[46]\b|\n2\. (?!Please)/);
  const silent = buildLetter(snapshot, report, null, ask(2, 4, 5, 6, 7));
  assert.match(silent, /I have no question about a specific charge\. Please confirm the itemized bill matches\n/);
  assert.doesNotMatch(silent, /No line was flagged/, 'the audit did flag lines, so the letter does not say otherwise');
  const request = assistanceBlock({ tier: charityTier({ size: 3, income: 4_000_000 }), target: ask(4) });
  assert.match(request, /L4 \/ 82947 \/ billed \$39\.00 \/ target \$39\.00 \(kept as billed\)/);
  assert.match(request, /Estimated disputable savings \$528\.76\./);
});

test('a price above the benchmark is asked about as a price, worked by hand on the ER visit', () => {
  const snapshot = createCase('demo-er');
  const report = audit(snapshot);
  const letter = (percent, ...numbers) => buildLetter(snapshot, report, null, fairTarget(snapshot, report, percent, new Set(numbers.map(number => `line-${number}`))));
  const block = /Questions about price, for charges above (\d+)% of the Medicare clinician rate:\n[\s\S]*?\n\n/;
  const lines = text => text.match(block)[0].split('\n').filter(line => line.startsWith('   - '));
  assert.deepEqual(lines(letter(200)), [
    '   - L2 / 99284 / ER assessment, level 4 / Clinician group / $460.00 / Medicare rate $123.26',
    '   - L5 / 71046-26 / Chest radiograph, two views / Clinician group / $120.00 / Medicare rate $10.18',
    '   - L7 / 71046-26 / Chest radiograph, two views / Clinician group / $116.00 / Medicare rate $10.18',
  ]);
  assert.equal(letter(200).replace(block, ''), buildLetter(snapshot, report), 'the rest is the letter it always was');
  assert.match(letter(150), /above 150% of the Medicare clinician rate/);
  assert.equal(lines(letter(200, 2)).length, 2, 'an accepted price is not asked about');
  assert.doesNotMatch(letter(200, 2), /L2 \//);
  // With every flag accepted and one price left, the letter neither says nothing was flagged nor that there is no question.
  const priceOnly = letter(200, 4, 5, 6, 7);
  assert.deepEqual(lines(priceOnly).length, 1);
  assert.doesNotMatch(priceOnly, /No line was flagged|no question about a specific charge|flagged on this bill/);
  // One film priced at $120.00 breaks no rule, and it is still most of the headline.
  const film = toSnapshot(addLine(blankBill(), { code: '71046', units: 2, billed: 24000 }));
  const filmReport = audit(film);
  const filmLetter = buildLetter(film, filmReport, null, price(film));
  assert.equal(filmReport.findings.length, 0);
  assert(price(film).savings > 0);
  assert.match(filmLetter, /L1 \/ 71046 \/ .* \/ \$240\.00 \/ Medicare rate \$66\.40 for 2 units\n/);
  assert.doesNotMatch(filmLetter, /No line was flagged/);
});

test('every ticked charge reaches the letter and the worksheet, and no accepted price does, on every case', () => {
  let asked = 0;
  for (const id of Object.keys(CASES)) {
    const snapshot = createCase(id);
    const report = audit(snapshot);
    for (const percent of TARGETS) {
      for (const accepted of [null, ...snapshot.lines.map(line => line.id)]) {
        const target = fairTarget(snapshot, report, percent, new Set(accepted ? [accepted] : []));
        const { questions } = letterParts(snapshot, report, null, target);
        const [flags, prices = ''] = questions.split('Questions about price');
        for (const row of target.rows) {
          const name = `L${row.id.slice(5)} / ${row.code}`;
          if (row.id === accepted) assert.doesNotMatch(questions, new RegExp(`\\bL${row.id.slice(5)}\\b`), `${id} ${percent} ${name} was accepted`);
          else if (row.asked > 0) {
            assert((row.flagged > 0 ? flags : prices).includes(name), `${id} ${percent} ${name} is ticked`);
            asked++;
          }
        }
        assert.equal(worksheetTopics(report, target).includes('price'), target.above > 0);
        assert.equal(/No line was flagged|no question about a specific charge/.test(questions), target.savings === 0 && !target.questions.length, `${id} ${percent} ${accepted}`);
      }
    }
  }
  assert(asked > 150, String(asked));
});

const spoken = (snapshot, ...numbers) => {
  const report = audit(snapshot);
  const target = fairTarget(snapshot, report, 200, new Set(numbers.map(number => `line-${number}`)));
  const topics = worksheetTopics(report, target);
  return { target, topics, letter: buildLetter(snapshot, report, null, target), sheet: language => topics.map(topic => COPY[language].checks[topic]).join('\n') };
};

test('unticking line 6 on the ER visit takes it out of the letter and the worksheet, and lines 5 and 7 stay', () => {
  const before = spoken(createCase('demo-er'));
  assert.match(before.letter, /Units above the reference \(lines L5, L6, L7\)/);
  assert(before.sheet('en').includes(COPY.en.checks.mue) && before.sheet('es').includes(COPY.es.checks.mue));
  const { target, topics, letter, sheet } = spoken(createCase('demo-er'), 6);
  assert.equal(target.savings, 44776);
  assert.doesNotMatch(letter, /\bL6\b|Units above the reference|Repeated charge/);
  assert.match(letter, /1\. Similar same-day charges \(lines L5, L7\): [^\n]+\n {3}- L5 \/ [^\n]+\n {3}- L7 \/ [^\n]+\n2\. Possible unbundling \(lines L3, L4\)/);
  assert.deepEqual(topics, ['duplicate', 'ptp', 'price', 'aid']);
  for (const language of ['en', 'es']) {
    assert(sheet(language).includes(COPY[language].checks.duplicate), 'lines 5 and 7 are still alike');
    assert(!sheet(language).includes(COPY[language].checks.mue), `${language} asks about units nobody questions`);
    assert.doesNotMatch(sheet(language), /\bL6\b/);
  }
});

test('a repeat whose first copy is accepted is still asked about, by its own line alone', () => {
  const { target, letter } = spoken(createCase('demo-er'), 5);
  assert.equal(target.rows[5].flagged, 12000);
  assert.match(letter, /1\. Repeated charge \(lines L6\): /);
  assert.match(letter, /2\. Similar same-day charges \(lines L6, L7\): /);
  assert.doesNotMatch(letter, /\bL5\b|Units above the reference/);
});

test('a pair needs its second code, and a unit count needs too many units, among the lines still ticked', () => {
  const colonoscopy = toSnapshot([{ code: '45385' }, { code: '45380' }].reduce((bill, line) => addLine(bill, line), blankBill()));
  assert.match(spoken(colonoscopy, 1).letter, /1\. Possible unbundling \(lines L2\): /);
  assert.doesNotMatch(spoken(colonoscopy, 2).letter, /unbundling|\bL2\b/);
  // Four and one films against a limit of two. The four are too many alone, the one is not.
  const films = toSnapshot([{ code: '71046', units: 4, billed: 48000 }, { code: '71046', billed: 12000 }].reduce((bill, line) => addLine(bill, line), blankBill()));
  assert.match(spoken(films).letter, /Units above the reference \(lines L1, L2\)/);
  assert.match(spoken(films, 2).letter, /Units above the reference \(lines L1\)/);
  // Accepting the four leaves the one unit the rule put money on, so it is still asked about, alone.
  assert.match(spoken(films, 1).letter, /Units above the reference \(lines L2\)/);
  assert.doesNotMatch(spoken(films, 1, 2).letter, /Units above|\bL[12]\b/);
});

test('with every line of the imaging bill unticked, the worksheet drops the estimate in English and Spanish', () => {
  const snapshot = createCase('demo-imaging');
  const asked = spoken(snapshot);
  assert.deepEqual(asked.topics, ['price', 'gfe', 'aid']);
  const silent = spoken(snapshot, 1);
  assert.equal(silent.target.savings, 0);
  assert.match(silent.letter, /I have no question about a specific charge/);
  assert.deepEqual(silent.topics, ['clean', 'aid']);
  for (const language of ['en', 'es']) {
    assert(asked.sheet(language).includes(COPY[language].checks.gfe));
    assert(!silent.sheet(language).includes(COPY[language].checks.gfe));
    assert.doesNotMatch(silent.sheet(language), /written estimate|dispute process|estimaci\u00f3n|disputa/);
  }
});

test('the worksheet asks about the estimate exactly when the letter does', () => {
  const draft = addLine(cloneBill(createCase('demo-imaging')), { code: '99213', biller: 'provider', billed: 40000 });
  const bill = toSnapshot(draft);
  assert.equal(bill.id, 'custom-self-pay');
  assert(spoken(bill, 2).topics.includes('gfe'), 'the other biller has no part in the estimate');
  assert(!spoken(bill, 1).topics.includes('gfe'));
  const charged = (billed, ...accepted) => spoken(toSnapshot(updateLine(draft, draft.lines[0].key, { billed })), ...accepted);
  assert.match(charged(105000).letter, /Above the self-pay estimate/);
  assert(charged(105000).topics.includes('gfe'), '$400.00 over is the screen');
  assert.doesNotMatch(charged(104999).letter, /Above the self-pay estimate/);
  assert(!charged(104999).topics.includes('gfe'), 'one cent under it, neither asks');
  // A small film from the same biller has no box, because nothing on it is questioned. It must not keep the estimate alive.
  const film = addLine(updateLine(cloneBill(createCase('demo-imaging')), 1, { billed: 90000 }), { code: '71046', billed: 5000 });
  const silent = spoken(toSnapshot(film), 1);
  assert.deepEqual([silent.target.savings, silent.target.rows[1].asked, silent.topics], [0, 0, ['clean', 'aid']]);
  for (const language of ['en', 'es']) assert(!silent.sheet(language).includes(COPY[language].checks.gfe), language);
});

test('a total that does not add up is always worth asking about', () => {
  const snapshot = createCase('demo-er');
  const edited = { ...snapshot, lines: snapshot.lines.map(line => (line.id === 'line-1' ? { ...line, billed: 150000 } : line)) };
  const report = audit(edited);
  assert(report.findings.some(item => item.kind === 'math-line-total'));
  const { questions } = fairTarget(edited, report, 200, new Set(edited.lines.map(line => line.id)));
  assert.deepEqual(questions.map(item => item.kind), ['math-line-total']);
});

test('only 150, 200 and 250 percent are offered', () => {
  const snapshot = createCase('demo-er');
  for (const percent of [0, 100, 199, 201, 300, '200', NaN]) assert.throws(() => fairTarget(snapshot, audit(snapshot), percent), RangeError);
  assert.deepEqual(TARGETS, [150, 200, 250]);
});

// 2026 HHS guidelines, 48 contiguous states and DC, 90 FR notice 2026-00755: $15,960 plus $5,680 per extra person.
const GUIDELINE = [1596000, 2164000, 2732000, 3300000, 3868000, 4436000, 5004000, 5572000];

test('every household from 1 to 8 crosses 200% and 400% at the exact cent', () => {
  assert.equal(GUIDELINE.length, MAX_HOUSEHOLD);
  GUIDELINE.forEach((guideline, index) => {
    const size = index + 1;
    const at = income => charityTier({ size, income });
    assert.equal(at(0).guideline, guideline, `${size} people`);
    assert.equal(at(0).tier, 'full');
    assert.equal(at(guideline).percentTenths, 1000);
    assert.deepEqual([at(guideline * 2).tier, at(guideline * 2).percentTenths, at(guideline * 2).justOver], ['full', 2000, false]);
    assert.deepEqual([at(guideline * 2 + 1).tier, at(guideline * 2 + 1).percentTenths, at(guideline * 2 + 1).justOver], ['sliding', 2000, true]);
    assert.deepEqual([at(guideline * 4).tier, at(guideline * 4).justOver], ['sliding', false]);
    assert.deepEqual([at(guideline * 4 + 1).tier, at(guideline * 4 + 1).justOver], ['negotiate', true]);
    assert.deepEqual([at(0).freeCare, at(0).sliding], [guideline * 2, guideline * 4]);
  });
});

test('Alaska and Hawaii use their own guidelines, and one more person can change the tier', () => {
  assert.equal(charityTier({ region: 'alaska', size: 3, income: 4000000 }).guideline, 3415000);
  assert.equal(charityTier({ region: 'hawaii', size: 3, income: 4000000 }).guideline, 3142000);
  assert.equal(charityTier({ size: 3, income: 6000000 }).tier, 'sliding');
  assert.equal(charityTier({ size: 4, income: 6000000 }).tier, 'full');
  assert.equal(percentText(charityTier({ size: 3, income: 4000000 })), '146.4%');
});

test('household size stays between 1 and 8 and income must be a real amount', () => {
  for (const size of [0, 9, 1.5, NaN, '3', undefined]) assert.throws(() => charityTier({ size, income: 0 }), RangeError);
  for (const income of [-1, 0.5, NaN, null, 100_000_001]) assert.throws(() => charityTier({ size: 3, income }), TypeError);
  assert.throws(() => charityTier({ region: 'guam', size: 3, income: 0 }), TypeError);
});

const letterFor = (id, household, percent = 200) => {
  const snapshot = createCase(id);
  const report = audit(snapshot);
  const assistance = { tier: charityTier(household), target: fairTarget(snapshot, report, percent) };
  return { plain: buildLetter(snapshot, report), full: buildLetter(snapshot, report, assistance), block: assistanceBlock(assistance) };
};

test('switching the request on adds one block and changes nothing else in the letter', () => {
  const { plain, full, block } = letterFor('demo-er', { size: 3, income: 4000000 });
  assert.equal(full.replace(block, ''), plain);
  assert.equal(full.split('Financial assistance request:').length, 2);
  assert(full.indexOf(block) > full.indexOf('Please also send:') && full.indexOf(block) < full.indexOf('Sincerely,'));
  assert(!plain.includes('poverty guideline'));
});

test('the request states the exact percent, guideline and every line of the fair target', () => {
  const { block } = letterFor('demo-er', { size: 3, income: 4000000 });
  assert.match(block, /My household has 3 people and an annual income of \$40,000\.00, which is 146\.4% of the\n2026 federal poverty guideline for that household size \(\$27,320\.00\)\./);
  assert.match(block, /full charity care under that policy/);
  assert.match(block, /L2 \/ 99284 \/ billed \$460\.00 \/ target \$246\.52 \(200% of the \$123\.26 Medicare rate\)/);
  assert.match(block, /L4 \/ 82947 \/ billed \$39\.00 \/ target \$0\.00 \(already in its paired code\)/);
  assert.match(block, /L1 \/ 99284 \/ billed \$1,480\.00 \/ target \$1,480\.00 \(hospital facility fee, no clinician rate\)/);
  assert.match(block, /Billed total \$2,453\.00\. Flagged charges \$159\.00\. Above the benchmark \$408\.76\./);
  assert.match(block, /Fair target total \$1,885\.24\. Estimated disputable savings \$567\.76\./);
  assert.match(block, /not a\nfinding that any charge is wrong/);
  assert.equal(block.match(/^ {3}- L\d+ /gm).length, 7);
});

test('the request asks for what the tier supports and never claims approval', () => {
  const sliding = letterFor('demo-er', { size: 3, income: 8000000 }).block;
  assert.match(sliding, /292\.8%/);
  assert.match(sliding, /sliding-scale discount under that policy/);
  assert.doesNotMatch(sliding, /full charity care/);
  const negotiate = letterFor('demo-er', { size: 1, income: 9000000 }).block;
  assert.match(negotiate, /My household has 1 person/);
  assert.match(negotiate, /563\.9%/);
  assert.match(negotiate, /starting point for a corrected bill/);
  assert.doesNotMatch(negotiate, /full charity care|sliding-scale/);
  const edge = letterFor('demo-er', { size: 3, income: 2732000 * 2 + 1 }).block;
  assert.match(edge, /just over 200\.0%/);
  for (const text of [sliding, negotiate, edge]) assert.doesNotMatch(text, /qualif|entitle|guarantee|approved/i);
});

test('units show in the itemized request, and an empty practice bill asks for the policy alone', () => {
  const draft = addLine(blankBill(), { code: '71046', units: 6, billed: 72000 });
  const snapshot = toSnapshot(draft);
  const block = assistanceBlock({ tier: charityTier({ size: 2, income: 3000000 }), target: price(snapshot) });
  assert.match(block, /L1 \/ 71046 x 6 \/ billed \$720\.00 \/ target \$\d+\.\d\d \(units above the reference\)/);
  const empty = assistanceBlock({ tier: charityTier({ size: 2, income: 3000000 }), target: price(toSnapshot(blankBill())) });
  assert.doesNotMatch(empty, /fair target|Billed total/i);
  assert.match(empty, /financial assistance policy/);
});

test('the request can be added, refreshed and removed without touching the reader\'s own edits', () => {
  const first = letterFor('demo-er', { size: 3, income: 4000000 });
  const second = letterFor('demo-er', { size: 4, income: 9000000 }, 250);
  const mine = first.plain.replace('Dear Billing Office,', () => 'Dear Billing Office,\n\nThis costs me $1 & $$ every day.');
  const added = swapPart(mine, '', first.block);
  assert(added.includes('This costs me $1 & $$ every day.') && added.includes(first.block));
  assert.equal(swapPart(first.plain, '', first.block), first.full);
  const refreshed = swapPart(added, first.block, second.block);
  assert(refreshed.includes(second.block) && !refreshed.includes(first.block));
  assert.equal(swapPart(refreshed, second.block, ''), mine);
});

test('a request the reader rewrote is left alone, and a letter with no closing still gets one', () => {
  const { full, block } = letterFor('demo-er', { size: 3, income: 4000000 });
  assert.equal(swapPart(full.replace('My household', 'Our household'), block, ''), null);
  assert.equal(swapPart('A OLD Z', 'OLD', '$& and $$'), 'A $& and $$ Z', 'the new block is literal text');
  const short = swapPart('Please review my bill.\n', '', block);
  assert.equal(short, `Please review my bill.\n\n${block}`);
});
