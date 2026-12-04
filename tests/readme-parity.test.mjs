import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analyzeBill } from '../src/ai-appeal-reasoning.js';
import { usd } from '../src/engine.js';
import { createCase } from '../src/fixtures.js';

const read = name => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');
const RANGE = /`\$[\d,]+\.\d\d` to `\$[\d,]+\.\d\d`/g;

// The ER questioned range and its basis sentence, exactly as the engine states them.
function engineRange() {
  const { recoverable } = analyzeBill(createCase('demo-er'));
  const money = cents => `\`${usd(cents)}\``;
  return {
    low: money(recoverable.lowCents),
    range: `${money(recoverable.lowCents)} to ${money(recoverable.highCents)}`,
    basis: `Gross questioned amount ${money(recoverable.grossQuestionedCents)}; ` +
      `${money(recoverable.overlapAdjustmentCents)} is shared by overlapping duplicate explanations.`
  };
}

// A document may state the ER range once, in the engine's own figures. Other
// "X to Y" amounts, such as a simulator projection, are not questioned ranges.
function assertSingleLiveRange(name, text) {
  const { range, low } = engineRange();
  assert.ok(text.includes(range), `${name} is missing the live range ${range}`);
  const fromLow = (text.match(RANGE) ?? []).filter(item => item.startsWith(`${low} to `));
  assert.ok(fromLow.length > 0, `${name} states no questioned range from ${low}`);
  for (const item of fromLow) assert.equal(item, range, `${name} states a second range ${item}`);
}

test('README quotes the ER questioned range exactly as the engine computes it', () => {
  const text = read('README.md');
  assertSingleLiveRange('README', text);
  const { basis } = engineRange();
  assert.ok(text.includes(basis), `README is missing the live basis sentence ${basis}`);
  const { recoverable } = analyzeBill(createCase('demo-er'));
  assert.ok(recoverable.basis.endsWith(basis.replaceAll('`', '')), 'engine basis sentence changed');
});

test('DEVPOST_SUBMISSION quotes the same ER questioned range and basis as the engine and the README', () => {
  const text = read('DEVPOST_SUBMISSION.md');
  assertSingleLiveRange('DEVPOST_SUBMISSION.md', text);
  const { basis } = engineRange();
  assert.ok(text.includes(basis), `DEVPOST_SUBMISSION.md is missing the live basis sentence ${basis}`);
});

test('the demo script quotes the same ER questioned range as the engine and the README', () => {
  assertSingleLiveRange('demo/SCRIPT.md', read('demo/SCRIPT.md'));
});
