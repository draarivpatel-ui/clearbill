// The patch notes are checked like code: every figure is recomputed, every button named in bold has to exist, and the
// documents have to agree on the counts they quote.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { analyzeBill } from '../src/ai-appeal-reasoning.js';
import { CLASSIC_ERRORS, addLine, blankBill, cloneBill, plantError, searchCodes, toSnapshot } from '../src/composer.js';
import { CASES, CODE_ORDER, LOCALITIES, SERVICE_DATES } from '../src/data.js';
import { MAX_LINES, audit, usd } from '../src/engine.js';
import { TARGETS, charityTier, fairTarget, multipleText, percentText } from '../src/fair-target.js';
import { createCase } from '../src/fixtures.js';
import { UI, caseText, findingText } from '../src/i18n.js';
import { TOUR_STEPS } from '../src/tour.js';
import { CHECKS } from '../src/whats-new.js';

const root = new URL('../', import.meta.url);
const read = name => readFileSync(new URL(name, root), 'utf8');
const notes = read('PATCH_NOTES.md');
const section = title => {
  const from = notes.indexOf(`### ${title}\n`);
  assert(from >= 0, `section ${title}`);
  const next = notes.slice(from + 4).search(/\n##/);
  return notes.slice(from, next < 0 ? undefined : from + 4 + next);
};
const price = (snapshot, kept) => fairTarget(snapshot, audit(snapshot), 200, kept);
const has = (text, ...parts) => { for (const part of parts) assert(text.includes(part), `the notes should say ${part}`); };
const money = cents => `\`${usd(cents)}\``;
const reads = ({ savings, billed }) => `${money(savings)} to question of ${money(billed)} billed`;

const er = createCase('demo-er');
const clean = createCase('demo-clean');
const planted = Object.keys(CLASSIC_ERRORS).map(kind => {
  const start = cloneBill(clean);
  const { draft } = plantError(start, kind);
  const snapshot = toSnapshot(draft);
  const report = audit(snapshot);
  assert.equal(report.reviewCount, 1, kind);
  return {
    label: UI.en[`plant.${kind}`], result: price(snapshot), title: findingText(report.findings[0], snapshot, report, 'en').title,
    added: draft.lines.filter(line => !start.lines.some(old => old.key === line.key)),
  };
});
const twice = price(toSnapshot(addLine(blankBill(), { code: searchCodes('xray')[0], twice: true })));
const scan = createCase('demo-imaging');
Object.assign(scan.lines[0], { units: 3, billed: 1000 });

test('the ten-second version and each step to try end where the notes say', () => {
  has(notes, `A clean ${money(clean.totals.billed)} bill`, `the page reads ${reads(planted[0].result)}`);
  has(section('One number, and it moves'), `It reads ${reads(price(er))}`, `Untick line 4, a ${money(er.lines[3].billed)} blood test`,
    `drops to ${money(price(er, new Set(['line-4'])).savings)}`);
  assert.deepEqual(searchCodes('xray'), ['71046']);
  has(section('Build any bill'), `reads ${reads(twice)}`, `any of ${CODE_ORDER.length} services`);
});

test('the table of planted errors is what each button really does', () => {
  const rows = section('Break it on purpose').split('\n').filter(line => line.startsWith('| **'));
  assert.equal(rows.length, planted.length);
  planted.forEach(({ label, result, title, added }, i) => {
    has(rows[i], `**${label}**`, `| ${title} |`, `| ${money(result.savings)} |`, ...added.map(line => money(line.billed)));
    if (added[0].units > 1) has(rows[i], `${added[0].units} units`);
  });
});

test('the household examples are the real percents and tiers', () => {
  const text = section('Know what is fair, and what help to ask for');
  for (const [size, income] of [[3, 4_000_000], [4, 4_000_000], [4, 9_000_000]]) has(text, percentText(charityTier({ size, income })));
  assert.deepEqual([charityTier({ size: 3, income: 4_000_000 }).tier, charityTier({ size: 4, income: 9_000_000 }).tier], ['full', 'sliding']);
  has(text, `${TARGETS[0]}%, ${TARGETS[1]}% or ${TARGETS[2]}% of the Medicare clinician rate`);
});

test('every amount and percent on the page is one the app produces', () => {
  const amounts = new Set([
    clean.totals.billed, er.lines[1].billed, er.lines[3].billed, price(er).savings, price(er).billed, price(er).patientSavings,
    price(er, new Set(['line-4'])).savings, twice.savings, twice.billed, scan.lines[0].billed, audit(scan).references[0].unitCents,
    ...planted.flatMap(({ result, added }) => [result.savings, ...added.map(line => line.billed)]), planted[0].result.billed,
  ].map(usd));
  for (const income of ['$40,000', '$90,000']) amounts.add(income);
  const quoted = notes.match(/\$[\d,]+(?:\.\d+)?/g);
  assert(quoted.length > 20, String(quoted.length));
  assert.deepEqual(quoted.filter(amount => !amounts.has(amount)), []);
  const percents = new Set(['200%', '400%', ...TARGETS.map(value => `${value}%`), ...[[3, 4_000_000], [4, 4_000_000], [4, 9_000_000]].map(([size, income]) => percentText(charityTier({ size, income })))]);
  assert.deepEqual(notes.match(/\d+(?:\.\d+)?%/g).filter(value => !percents.has(value)), []);
  assert.equal(multipleText(Math.round((er.lines[1].billed * 10) / audit(er).references[1].lineCents)), notes.match(/\d\.\dx/)[0]);
  assert.equal(analyzeBill(scan).recoverable.highCents, scan.lines[0].billed, 'the AI Lab fix still holds');
});

test('every button and case named in bold exists in the app', () => {
  const real = new Set([...Object.values(UI.en), ...Object.keys(CASES).map(id => caseText(id, 'en').name), 'EN', 'ES']);
  const headings = /^(Before|Now|Try it|See it in ten seconds)\.$|^(It |The |Not )/;
  const named = [...notes.matchAll(/\*\*([^*]+)\*\*/g)].map(match => match[1]).filter(text => !headings.test(text));
  assert(named.length > 20, String(named.length));
  assert.deepEqual(named.filter(text => !real.has(text)), []);
});

test('the counts in the notes match the app', () => {
  has(notes, `in ${TOUR_STEPS.length} stops`, `${Object.keys(CHECKS).length} checks run`,
    `${CODE_ORDER.length} services, ${SERVICE_DATES.length} service dates and ${Object.keys(LOCALITIES).length} Medicare localities`,
    `| Cases | 3 | ${Object.keys(CASES).length}, plus any bill you build |`);
});

test('the README table shows what each case opens with', () => {
  const readme = read('README.md');
  for (const id of Object.keys(CASES)) {
    const snapshot = createCase(id);
    const { savings, billed } = price(snapshot);
    const row = readme.split('\n').find(line => line.startsWith(`| ${caseText(id, 'en').name} |`));
    has(row, `| ${audit(snapshot).reviewCount} | ${money(savings)} of ${money(billed)} |`);
  }
  has(readme, `It reads ${reads(price(er))}`, `up to ${MAX_LINES} on a bill`, `walk in ${TOUR_STEPS.length} steps`);
});

test('every document quotes the same test counts, and every picture exists', () => {
  const [, node] = notes.match(/\| Node tests passing \| 1,314 \| ([\d,]+) \|/);
  const [, browser] = notes.match(/\| Browser checks passing[^|]*\| 60 \| (\d+) \|/);
  for (const name of ['README.md', 'DEVPOST_SUBMISSION.md', 'DEVPOST_SUBMISSION_PACK.md']) {
    const text = read(name);
    has(text, node, `${browser} `);
    assert.deepEqual([...text.matchAll(/\b(1,[3-9]\d\d)(?= (?:Node )?tests)/g)].map(match => match[1]).filter(count => ![node, '1,314'].includes(count)), [], name);
  }
  for (const name of ['README.md', 'PATCH_NOTES.md']) {
    const pictures = [...read(name).matchAll(/\]\((docs\/[^)]+)\)/g)].map(match => match[1]);
    assert(pictures.length > 0, name);
    for (const picture of pictures) assert(existsSync(new URL(picture, root)), picture);
  }
});
