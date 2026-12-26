import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CASES, ENTITY, SOURCES } from '../src/data.js';
import { audit, validateSnapshot } from '../src/engine.js';
import { createCase } from '../src/fixtures.js';
import { makeCsv } from '../src/exchange.js';
import { worksheetTopics, COPY } from '../src/worksheet.js';

test('demo-surprise is a registered fictional case with an out-of-network biller entity', () => {
  assert(Object.hasOwn(CASES, 'demo-surprise'));
  assert.equal(CASES['demo-surprise'].coverage, 'Insured EOB');
  assert.equal(ENTITY['demo-oono'], 'Out-of-network provider');
  assert.match(SOURCES.nsa, /^https:\/\/www\.cms\.gov\//);
});

test('demo-surprise fixture validates and reconciles all four balance checks', () => {
  const snapshot = createCase('demo-surprise');
  assert.doesNotThrow(() => validateSnapshot(snapshot));
  assert.equal(snapshot.lines.length, 6);
  assert.equal(snapshot.gfe, null);
  const report = audit(snapshot);
  assert.equal(report.balances.length, 4);
  assert(report.balances.every(row => row.matches));
});

test('demo-surprise fires exactly the duplicate, unbundling and out-of-network flags', () => {
  const report = audit(createCase('demo-surprise'));
  assert.deepEqual(report.findings.map(row => row.kind), ['exact-duplicate', 'ptp-pair-review', 'out-of-network']);
  assert.equal(report.reviewCount, 3);
  const [duplicate, pair, network] = report.findings;
  assert.deepEqual(duplicate.lineIds, ['line-1', 'line-2']);
  assert.equal(duplicate.level, 'review');
  assert.deepEqual(pair.lineIds, ['line-5', 'line-6']);
  assert.equal(pair.source, 'ncciLab');
  assert.deepEqual(network.lineIds, ['line-3']);
  assert.equal(network.source, 'nsa');
  assert.equal(network.level, 'review');
  assert.match(network.title, /out-of-network/i);
  assert.match(network.detail, /No Surprises Act/);
  assert.match(network.detail, /\$1,150\.00/);
});

test('the duplicate facility fee cites two identical 99285 hospital lines', () => {
  const snapshot = createCase('demo-surprise');
  const [first, second] = snapshot.lines;
  assert.equal(first.code, '99285');
  assert.equal(second.code, '99285');
  assert.equal(first.entity, 'demo-hospital');
  assert.equal(second.entity, 'demo-hospital');
  assert.equal(first.billed, second.billed);
  assert.equal(first.day, second.day);
});

test('the out-of-network flag fires only for the out-of-network biller', () => {
  for (const id of ['demo-er', 'demo-imaging', 'demo-clean']) {
    assert(!audit(createCase(id)).findings.some(row => row.kind === 'out-of-network'), id);
  }
  const snapshot = createCase('demo-clean');
  snapshot.lines[0].entity = 'demo-oono';
  const flagged = audit(snapshot).findings.filter(row => row.kind === 'out-of-network');
  assert.equal(flagged.length, 1);
  assert.deepEqual(flagged[0].lineIds, ['line-1']);
});

test('validateSnapshot rejects an unknown biller entity on the new case', () => {
  const snapshot = createCase('demo-surprise');
  snapshot.lines[2].entity = 'demo-stranger';
  assert.throws(() => validateSnapshot(snapshot), /Invalid fictional line/);
});

test('demo-surprise worksheet topics include the network question in both locales', () => {
  const report = audit(createCase('demo-surprise'));
  assert.deepEqual(worksheetTopics(report), ['duplicate', 'ptp', 'oono', 'aid']);
  assert(COPY.en.checks.oono && COPY.es.checks.oono);
  assert(COPY.en.cases['demo-surprise'] && COPY.es.cases['demo-surprise']);
  assert.deepEqual(Object.keys(COPY.en.checks).sort(), Object.keys(COPY.es.checks).sort());
  assert.deepEqual(Object.keys(COPY.en.cases).sort(), Object.keys(COPY.es.cases).sort());
});

test('demo-surprise references price the facility and imaging lines and skip the lab lines', () => {
  const { references } = audit(createCase('demo-surprise'));
  assert.equal(references[0].comparisonOnly, true);
  assert.equal(references[0].lineCents, 19281);
  assert.equal(references[2].comparisonOnly, false);
  assert.equal(references[2].lineCents, 19281);
  assert.equal(references[3].lineCents, 34497);
  assert.equal(references[4].lineCents, null);
  assert.equal(references[4].reason, 'not-listed');
  assert.equal(references[5].lineCents, null);
});

test('demo-surprise CSV export names the scenario and carries the network finding', () => {
  const csv = makeCsv(createCase('demo-surprise'));
  assert.match(csv, /Out-of-network ER & imaging/);
  assert.match(csv, /out-of-network/);
  assert.equal(csv.trimEnd().split('\r\n').length, 14);
});

test('MUE fires when demo-surprise out-of-network line L3 units exceed the reference cap', () => {
  const snapshot = createCase('demo-surprise');
  snapshot.lines[2].units = 2;
  const report = audit(snapshot);
  const mue = report.findings.find(row => row.kind === 'mue-units');
  assert(mue, 'mue-units finding fires for demo-oono line');
  assert.deepEqual(mue.lineIds, ['line-3']);
  assert.equal(mue.source, 'mue');
  assert.deepEqual(
    ['demo-er', 'demo-imaging', 'demo-clean', 'demo-surprise'].map(id => audit(createCase(id)).reviewCount),
    [4, 1, 0, 3],
  );
});

test('out-of-network finding does not fire on a self-pay bill', () => {
  const snapshot = createCase('demo-imaging');
  snapshot.lines[0].entity = 'demo-oono';
  const report = audit(snapshot);
  assert.equal(report.findings.some(row => row.kind === 'out-of-network'), false);
});
