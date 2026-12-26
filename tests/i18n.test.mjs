import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { CASES, CATALOG, ENTITY, EVIDENCE, LOCALITIES, caseInfo } from '../src/data.js';
import { audit } from '../src/engine.js';
import { createCase } from '../src/fixtures.js';
import { UI, caseMeta, caseText, codeName, entityName, findingText, localityName, translate } from '../src/i18n.js';
import { TOUR_STEPS, tourCopy } from '../src/tour.js';
import { CHANGES, CHECKS, runChecks } from '../src/whats-new.js';
import { BILLERS, CLASSIC_ERRORS, NETWORKS, SETTINGS, addLine, blankBill, cloneBill, plantError, toSnapshot, updateLine } from '../src/composer.js';

const slots = text => (text.match(/\{\w+\}/g) || []).sort();
// Every number, code, date and dollar amount, so a translation can never quietly change a fact.
const facts = text => (text.match(/\$?\d[\d,.-]*\d%?|\d%?/g) || []).sort();

test('English and Spanish carry the same keys and the same values to fill in', () => {
  assert.deepEqual(Object.keys(UI.es), Object.keys(UI.en));
  for (const key of Object.keys(UI.en)) {
    assert.deepEqual(slots(UI.es[key]), slots(UI.en[key]), key);
    assert(UI.en[key].trim() && UI.es[key].trim(), key);
  }
});

test('no copy in either language contains an em dash or an en dash', () => {
  for (const copy of Object.values(UI)) for (const [key, text] of Object.entries(copy)) assert.doesNotMatch(text, /[\u2013\u2014]/, key);
});

test('translate fills values and refuses a missing key or value', () => {
  assert.equal(translate('en', 'status.added', { number: 4, count: 1, flags: 'flag' }), 'Line 4 added. 1 flag.');
  assert.equal(translate('es', 'status.added', { number: 4, count: 1, flags: 'alerta' }), 'Cargo 4 agregado. 1 alerta.');
  assert.throws(() => translate('en', 'no.such.key'), /No en copy/);
  assert.throws(() => translate('es', 'status.added', { number: 4 }), /Missing count/);
});

test('every code, biller, case, place and evidence choice has its own Spanish name', () => {
  for (const code of Object.keys(CATALOG)) {
    assert.equal(codeName(code, 'en'), CATALOG[code].name);
    assert(codeName(code, 'es') && codeName(code, 'es') !== codeName(code, 'en'), code);
  }
  assert.equal(new Set(Object.keys(CATALOG).map(code => codeName(code, 'es'))).size, Object.keys(CATALOG).length);
  for (const entity of Object.keys(ENTITY)) assert(entityName(entity, 'es') && entityName(entity, 'es') !== entityName(entity, 'en'), entity);
  for (const id of Object.keys(CASES)) {
    assert.deepEqual(caseText(id, 'en'), { name: CASES[id].name, detail: CASES[id].detail });
    assert.notEqual(caseText(id, 'es').name, CASES[id].name);
    assert(caseMeta(id, caseInfo({ id }), 'es').every(Boolean), id);
  }
  for (const key of Object.keys(LOCALITIES)) assert.match(localityName(key, 'es'), /^Localidad de referencia [ABC]$/);
  for (const [group, keys] of [['evidence', EVIDENCE], ['network', NETWORKS], ['place', SETTINGS], ['biller', Object.keys(BILLERS)], ['plant', Object.keys(CLASSIC_ERRORS)]]) {
    for (const key of keys) assert(UI.es[`${group}.${key}`], `${group}.${key}`);
  }
});

test('a practice bill has Spanish setting and coverage words', () => {
  for (const draft of [blankBill(), addLine(blankBill(), { code: '99285' }), cloneBill(createCase('demo-imaging'))]) {
    const snapshot = toSnapshot(draft);
    const meta = caseMeta(snapshot.id, caseInfo(snapshot), 'es');
    assert(meta.every(Boolean) && meta.length === 2);
    assert.notDeepEqual(meta, caseMeta(snapshot.id, caseInfo(snapshot), 'en'));
  }
});

// Every kind of finding the engine can raise, each from a real audit.
function everyFinding() {
  const reports = Object.keys(CASES).map(id => createCase(id));
  for (const kind of Object.keys(CLASSIC_ERRORS)) reports.push(toSnapshot(plantError(cloneBill(createCase('demo-clean')), kind).draft));
  const near = [{ code: '71046', billed: 12000 }, { code: '71046', billed: 11600 }].reduce((draft, line) => addLine(draft, line), blankBill());
  reports.push(toSnapshot(near));
  const pair = [{ code: '45385' }, { code: '45380' }].reduce((draft, line) => addLine(draft, line), blankBill());
  reports.push(toSnapshot(updateLine(pair, 2, { modifiers: ['59'] })), toSnapshot(updateLine(pair, 2, { modifiers: ['XS'], evidence: 'site' })));
  const late = createCase('demo-imaging');
  late.gfe = { ...late.gfe, election: false };
  reports.push(late);
  const wrong = createCase('demo-er');
  wrong.totals = { ...wrong.totals, billed: 245301, allowed: 110002, patient: 30004 };
  reports.push(wrong);
  const wrongSelfPay = createCase('demo-imaging');
  wrongSelfPay.totals = { ...wrongSelfPay.totals, copay: 100 };
  reports.push(wrongSelfPay);
  return reports.flatMap(snapshot => {
    const report = audit(snapshot);
    return report.findings.map(item => ({ item, snapshot, report }));
  });
}

test('every finding reads in Spanish with exactly the amounts, codes and dates of the English one', () => {
  const seen = new Set();
  for (const { item, snapshot, report } of everyFinding()) {
    seen.add(item.kind);
    const english = findingText(item, snapshot, report, 'en');
    const spanish = findingText(item, snapshot, report, 'es');
    assert.deepEqual(english, { title: item.title, detail: item.detail }, 'English is the engine text, untouched');
    assert.notEqual(spanish.title, english.title);
    assert.doesNotMatch(spanish.title + spanish.detail, /undefined|NaN|[\u2013\u2014]/);
    assert.deepEqual(facts(spanish.detail), facts(english.detail), `${item.kind}\n${english.detail}\n${spanish.detail}`);
    assert(UI.es[`tag.${item.kind}`] || item.kind.startsWith('math-'), item.kind);
  }
  assert.deepEqual([...seen].sort(), ['exact-duplicate', 'gfe-context', 'gfe-threshold', 'math-allowed-total', 'math-line-total', 'math-patient-total', 'math-payer-total',
    'mue-units', 'near-duplicate', 'out-of-network', 'ptp-documented-review', 'ptp-modifier-unverified', 'ptp-pair-review']);
});

const root = new URL('../', import.meta.url);
const HTML = readFileSync(new URL('index.html', root), 'utf8');
const decode = text => text.replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(code)).replaceAll('&amp;', '&');

test('the page itself carries the English copy, word for word', () => {
  const marked = [...HTML.matchAll(/<[a-z0-9]+\b[^>]*\bdata-t="([^"]+)"[^>]*>([^<]*)</g)];
  assert(marked.length > 90, `${marked.length} marked elements`);
  assert.equal(marked.length, HTML.match(/\bdata-t="/g).length, 'every marked element holds plain text');
  for (const [, key, text] of marked) assert.equal(decode(text), UI.en[key], key);
  for (const [attribute, marker] of [['aria-label', 'data-t-label'], ['placeholder', 'data-t-placeholder']]) {
    const tags = [...HTML.matchAll(new RegExp(`<[a-z0-9]+\\b[^>]*\\b${marker}="([^"]+)"[^>]*>`, 'g'))];
    assert(tags.length > 0, marker);
    for (const [tag, key] of tags) assert.equal(decode(tag.match(new RegExp(`\\b${attribute}="([^"]*)"`))[1]), UI.en[key], key);
  }
});

test('every key the code asks for exists, and no copy is left over', () => {
  const sources = readdirSync(new URL('src/', root)).filter(name => name !== 'i18n.js').map(name => readFileSync(new URL(`src/${name}`, root), 'utf8')).join('\n');
  const keys = Object.keys(UI.en);
  const groups = new Set(keys.map(key => key.split('.')[0]));
  const literal = new Set([...sources.matchAll(/'([a-z]+\.[A-Za-z0-9-]+(?:\.[a-z]+)?)'/g)].map(match => match[1]).filter(key => groups.has(key.split('.')[0]) && !key.endsWith('.js')));
  for (const [, key] of HTML.matchAll(/\bdata-t(?:-label|-placeholder)?="([^"]+)"/g)) literal.add(key);
  for (const key of literal) assert(UI.en[key] !== undefined, `${key} is asked for but has no copy`);
  // Keys the code builds from a list. Each list is the real one, so a new entry without copy fails here too.
  const built = {
    evidence: EVIDENCE, network: NETWORKS, place: SETTINGS, biller: Object.keys(BILLERS), plant: Object.keys(CLASSIC_ERRORS),
    region: ['alaska', 'hawaii'], check: Object.keys(CHECKS), new: CHANGES.flatMap(name => ['area', 'before', 'after'].map(part => `${name}.${part}`)),
    error: ['code', 'charge', 'units', 'full', 'total', 'modifier', 'other'], meter: ['target', 'above', 'flagged'], bill: ['service', 'units', 'charged', 'ref', 'actions'],
    tier: ['full', 'sliding', 'negotiate'].flatMap(name => [name, `${name}Short`, `${name}Text`]),
    why: ['duplicate', 'unbundled', 'units', 'estimate', 'network', 'kept', 'facility', 'unlisted'],
    compose: ['service', 'biller', 'network', 'day', 'modifier', 'evidence', 'place'], find: ['cleanText', 'blankText'],
    eob: ['billed', 'adjustment', 'allowed', 'insurer', 'deductible', 'coinsurance', 'copay', 'patient'],
    tag: ['exact-duplicate', 'near-duplicate', 'ptp-pair-review', 'ptp-no-exception', 'ptp-modifier-unverified', 'ptp-documented-review', 'mue-units', 'gfe-threshold', 'gfe-context', 'out-of-network'],
    source: ['mpfs', 'ptp', 'ncciLab', 'ncciSurgery', 'modifiers', 'mue', 'ppdr', 'nsa', 'fpl', 'irs'],
  };
  for (const [group, names] of Object.entries(built)) for (const name of names) {
    assert(UI.en[`${group}.${name}`] !== undefined, `${group}.${name}`);
    literal.add(`${group}.${name}`);
  }
  assert.deepEqual(keys.filter(key => !literal.has(key)), [], 'copy nothing uses');
});

test('every tour step reads in Spanish', () => {
  for (const step of TOUR_STEPS) {
    const spanish = tourCopy(step, 'es');
    assert(spanish.title && spanish.body && spanish.title !== step.title);
    assert.doesNotMatch(spanish.title + spanish.body, /[\u2013\u2014]/);
    assert.deepEqual(tourCopy(step, 'en'), { title: step.title, body: step.body });
  }
  assert.match(tourCopy(TOUR_STEPS[0], 'es').body, new RegExp(caseText('demo-surprise', 'es').name));
});

test('the claims in What is new pass against the shipped code, and a broken claim shows as a failure', () => {
  assert.deepEqual(runChecks(), Object.keys(CHECKS).map(name => ({ name, pass: true })));
  const broken = runChecks({ clone: () => false, plant: () => { throw new Error('no'); }, fpl: () => 'yes' });
  assert.deepEqual(broken.map(row => row.pass), [false, false, false]);
});
