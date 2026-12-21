import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CASES, RULESET } from '../src/data.js';
import { audit } from '../src/engine.js';
import { createCase } from '../src/fixtures.js';
import { SUMMARY_DISCLAIMER, SUMMARY_SCHEMA, summaryCard, summaryJson, summaryMarkdown } from '../src/summary-card.js';

const cardFor = id => {
  const snapshot = createCase(id);
  return { snapshot, report: audit(snapshot), card: summaryCard(snapshot, audit(snapshot)) };
};

test('the summary card is deterministic for every fictional case', () => {
  for (const id of Object.keys(CASES)) {
    const snapshot = createCase(id);
    const report = audit(snapshot);
    assert.equal(summaryJson(snapshot, report), summaryJson(snapshot, report), id);
    assert.equal(summaryMarkdown(snapshot, report), summaryMarkdown(snapshot, report), id);
  }
});

test('the JSON card parses, carries the schema and mirrors the live audit', () => {
  for (const id of Object.keys(CASES)) {
    const { snapshot, report } = cardFor(id);
    const doc = JSON.parse(summaryJson(snapshot, report));
    assert.equal(doc.schema, SUMMARY_SCHEMA, id);
    assert.equal(doc.ruleVersion, RULESET, id);
    assert.equal(doc.educational, true, id);
    assert.equal(doc.disclaimer, SUMMARY_DISCLAIMER, id);
    assert.equal(doc.case.id, id, id);
    assert.equal(doc.reviewCount, report.reviewCount, id);
    assert.equal(doc.findings.length, report.findings.length, id);
    assert.deepEqual(doc.findings.map(row => row.kind), report.findings.map(row => row.kind), id);
    assert.equal(doc.balances.length, 4, id);
    assert(doc.balances.every(row => row.matches === true), id);
    assert.equal(doc.totals.billed, snapshot.totals.billed, id);
    assert.equal(doc.totals.patient, snapshot.totals.patient, id);
  }
});

test('the surprise card JSON names the network flag and its source', () => {
  const { snapshot, report } = cardFor('demo-surprise');
  const doc = JSON.parse(summaryJson(snapshot, report));
  assert.equal(doc.case.name, 'Out-of-network ER & imaging');
  assert.equal(doc.case.coverage, 'Insured EOB');
  assert.equal(doc.reviewCount, 3);
  const network = doc.findings.find(row => row.kind === 'out-of-network');
  assert(network, 'network finding present');
  assert.equal(network.source, 'nsa');
  assert.deepEqual(network.lineIds, ['line-3']);
});

test('the Markdown card renders totals, balance checks and the disclaimer', () => {
  const { snapshot, report } = cardFor('demo-surprise');
  const md = summaryMarkdown(snapshot, report);
  assert.match(md, /^# ClearBill audit summary card/);
  assert.match(md, /\*\*Out-of-network ER & imaging\*\* \(demo-surprise\)/);
  assert.match(md, /Review flags: 3 - Balance checks: 4 of 4 match/);
  assert.match(md, /\| Billed charges \| \$9,477\.00 \|/);
  assert.match(md, /\| Patient responsibility \| \$1,477\.00 \|/);
  assert.match(md, /\| Line items vs billed total \| \$9,477\.00 \| \$9,477\.00 \| matches \|/);
  assert.match(md, /Possible surprise out-of-network charge/);
  assert.ok(md.includes(SUMMARY_DISCLAIMER));
  assert.doesNotMatch(md, /[\u2013\u2014]/);
});

test('the clean control Markdown card states that no flags fired', () => {
  const { snapshot, report } = cardFor('demo-clean');
  const md = summaryMarkdown(snapshot, report);
  assert.match(md, /No flags in this fictional example/);
  assert.match(md, /Review flags: 0 - Balance checks: 4 of 4 match/);
});

test('the Markdown card follows fictional line edits', () => {
  const snapshot = createCase('demo-surprise');
  snapshot.totals.patient = 99900;
  const md = summaryMarkdown(snapshot, audit(snapshot));
  assert.match(md, /\| Patient responsibility \| \$999\.00 \|/);
  assert.match(md, /MISMATCH/);
});
