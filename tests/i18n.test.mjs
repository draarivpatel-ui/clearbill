import test from 'node:test';
import assert from 'node:assert/strict';
import { CASES, CATALOG, ENTITY, EVIDENCE, LOCALITIES, caseInfo } from '../src/data.js';
import { audit } from '../src/engine.js';
import { createCase } from '../src/fixtures.js';
import { UI, caseMeta, caseText, codeName, entityName, findingText, localityName, translate } from '../src/i18n.js';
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
