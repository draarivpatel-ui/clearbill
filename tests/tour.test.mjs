import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { TOUR_STEPS } from '../src/tour.js';

const read = name => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');
const HTML = read('index.html');

test('the tour has at least three ordered steps with titles and bodies', () => {
  assert(TOUR_STEPS.length >= 3);
  for (const step of TOUR_STEPS) {
    assert(step.target && step.title && step.body, JSON.stringify(step));
    assert.doesNotMatch(step.title + step.body, /[\u2013\u2014]/);
  }
});

test('every tour step target exists in the page', () => {
  for (const step of TOUR_STEPS) {
    if (step.target.startsWith('#')) {
      assert(HTML.includes(`id="${step.target.slice(1)}"`), step.target);
    } else {
      const attribute = step.target.match(/^\[([a-z-]+)="([^"]+)"\]$/);
      assert(attribute, `unsupported selector form ${step.target}`);
      assert(HTML.includes(`${attribute[1]}="${attribute[2]}"`), step.target);
    }
  }
});

test('the page carries the tour dialog, controls and start button', () => {
  for (const id of ['tour', 'tour-count', 'tour-title', 'tour-body', 'tour-prev', 'tour-next', 'tour-skip', 'tour-start']) {
    assert(HTML.includes(`id="${id}"`), id);
  }
  assert.match(HTML, /id="tour" class="tour" hidden/);
  assert.match(HTML, /role="dialog" aria-modal="true" aria-labelledby="tour-title"/);
  assert.match(HTML, /id="tour-start" class="primary" aria-controls="tour"/);
});

test('the page carries the letter builder panel and summary card exports', () => {
  for (const id of ['letter-panel', 'letter-title', 'letter-output', 'letter-copy', 'letter-download', 'letter-status', 'export-summary-md', 'export-summary-json']) {
    assert(HTML.includes(`id="${id}"`), id);
  }
  assert.match(HTML, /data-panel="letter"/);
  assert.match(HTML, /data-view="letter"/);
  assert.match(HTML, /Educational template, not legal or medical advice/);
});

test('the new modules avoid HTML string sinks', () => {
  for (const name of ['src/tour.js', 'src/letter-builder.js', 'src/summary-card.js', 'src/app.js']) {
    assert.doesNotMatch(read(name), /\.(?:innerHTML|outerHTML)\s*=|\.insertAdjacentHTML\s*\(|setAttribute\(\s*['"]style/i, name);
  }
});

test('the tour script positions the card with CSSOM properties only', () => {
  const source = read('src/tour.js');
  assert.match(source, /card\.style\.(?:left|top|width) =/);
  assert.doesNotMatch(source, /setAttribute\(\s*['"]style/);
});

test('the tour spotlight CSS lifts the target above the dark backdrop', () => {
  const css = read('styles.css');
  const spotlight = css.match(/\.tour-spotlight\s*\{[^}]+\}/s);
  assert(spotlight, 'tour-spotlight rule exists');
  assert.match(spotlight[0], /z-index:\s*61/, 'spotlight z-index exceeds the tour backdrop z-index of 60');
  assert.match(spotlight[0], /position:\s*relative/, 'spotlight creates a stacking context');
});

test('the first tour step switches to the out-of-network surprise scenario', () => {
  const first = TOUR_STEPS[0];
  assert.equal(first.caseId, 'demo-surprise');
  assert.match(first.body, /[Oo]ut-of-network/);
});

test('the tour supports an onStep callback for case and view switching', () => {
  const source = read('src/tour.js');
  assert.match(source, /onStep/);
  assert.match(source, /if \(onStep\) onStep\(step, index\)/);
});

test('the Letter tab uses an editable textarea with Copy, Download, Print and Reset buttons', () => {
  assert.match(HTML, /<textarea id="letter-output"/);
  assert.doesNotMatch(HTML, /<pre id="letter-output"/);
  for (const id of ['letter-copy', 'letter-download', 'letter-print', 'letter-reset']) {
    assert(HTML.includes(`id="${id}"`), id);
  }
});

test('the app reads the edited letter text from the textarea value for copy and download', () => {
  const source = read('src/app.js');
  assert.match(source, /\$\('letter-output'\)\.value/);
  assert.doesNotMatch(source, /\$\('letter-output'\)\.textContent/);
});

test('the Letter tab has print styles isolated from the AI lab letter print', () => {
  const css = read('styles.css');
  assert.match(css, /body\[data-print="letter-tab"\]/);
  assert.match(css, /body\[data-print="letter-tab"\] #letter-output/);
});
