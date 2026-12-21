import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CASES } from '../src/data.js';
import { audit } from '../src/engine.js';
import { createCase } from '../src/fixtures.js';
import { buildLetter, LETTER_DISCLAIMER } from '../src/letter-builder.js';

const letterFor = id => buildLetter(createCase(id), audit(createCase(id)));

test('the letter builder is deterministic for every fictional case', () => {
  for (const id of Object.keys(CASES)) {
    const snapshot = createCase(id);
    const report = audit(snapshot);
    assert.equal(buildLetter(snapshot, report), buildLetter(snapshot, report), id);
    assert.equal(letterFor(id), letterFor(id), id);
  }
});

test('every letter carries the educational disclaimer and plain hyphens only', () => {
  for (const id of Object.keys(CASES)) {
    const letter = letterFor(id);
    assert(letter.includes(LETTER_DISCLAIMER), id);
    assert.match(letter, /not legal, medical or billing advice/, id);
    assert.doesNotMatch(letter, /[\u2013\u2014]/, id);
    assert.match(letter, /^ClearBill itemized-bill and billing-review request letter/, id);
  }
});

test('the surprise-bill letter quotes each flagged line with its code, biller and amount', () => {
  const letter = letterFor('demo-surprise');
  assert.match(letter, /Repeated charge \(lines L1, L2\)/);
  assert.match(letter, /Possible unbundling \(lines L5, L6\)/);
  assert.match(letter, /Possible surprise out-of-network charge \(lines L3\)/);
  assert.match(letter, /L1 \/ 99285 \/ ER assessment, level 5 \/ Hospital outpatient \/ \$2,400\.00/);
  assert.match(letter, /L3 \/ 99285 \/ ER assessment, level 5 \/ Out-of-network provider \/ \$1,150\.00/);
  assert.match(letter, /L5 \/ 80053 \/ Metabolic blood panel \/ Billing laboratory \/ \$185\.00/);
  assert.match(letter, /L6 \/ 82947 \/ Blood glucose measurement \/ Billing laboratory \/ \$42\.00/);
  assert.match(letter, /No Surprises Act/);
  assert.match(letter, /patient responsibility \$1,477\.00\. 4 of 4 balance checks match\./);
  assert.match(letter, /DEMO-SURPRISE/);
});

test('the ER letter lists its four flags and the imaging letter its estimate flag', () => {
  const er = letterFor('demo-er');
  assert.match(er, /Repeated charge \(lines L5, L6\)/);
  assert.match(er, /Similar same-day charges \(lines L5, L6, L7\)/);
  assert.match(er, /Possible unbundling \(lines L3, L4\)/);
  assert.match(er, /Units above the reference \(lines L5, L6, L7\)/);
  const imaging = letterFor('demo-imaging');
  assert.match(imaging, /Above the self-pay estimate/);
  assert.match(imaging, /\$475\.00/);
});

test('the clean control letter states that no line was flagged', () => {
  const letter = letterFor('demo-clean');
  assert.match(letter, /No line was flagged by the fictional audit screens/);
  assert.doesNotMatch(letter, /Questions about specific charges/);
  assert.match(letter, /4 of 4 balance checks match\./);
});

test('the letter follows fictional line edits deterministically', () => {
  const snapshot = createCase('demo-surprise');
  snapshot.lines[2].billed = 99000;
  const letter = buildLetter(snapshot, audit(snapshot));
  assert.match(letter, /Out-of-network provider \/ \$990\.00/);
  assert.doesNotMatch(letter, /\$1,150\.00/);
});

test('the letter requests an itemized statement, documentation and the assistance policy', () => {
  const letter = letterFor('demo-er');
  assert.match(letter, /Please send a complete itemized statement/);
  assert.match(letter, /the documentation supporting each questioned line/);
  assert.match(letter, /the written financial assistance policy, eligibility criteria and application/);
  assert.match(letter, /not as a refusal to pay a correct balance/);
});
