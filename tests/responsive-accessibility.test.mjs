import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const CSS = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
const HTML = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('the favicon is an explicit bundled SVG, not a missing favicon.ico', () => {
  const icon = HTML.match(/<link\b[^>]*\brel="icon"[^>]*>/)?.[0];
  assert.ok(icon, 'explicit favicon link');
  assert.match(icon, /type="image\/svg\+xml"/);
  const href = icon.match(/href="([^"]+)"/)?.[1];
  assert.match(href, /^\.\/[a-z0-9/.-]+\.svg$/i);
  assert.match(readFileSync(new URL(`../${href}`, import.meta.url), 'utf8'), /<svg\b/);
});

test('the meta CSP uses supported directives and keeps assets local', () => {
  const csp = HTML.match(/<meta\b[^>]*http-equiv="Content-Security-Policy"[^>]*content="([^"]+)"/)?.[1];
  assert.ok(csp, 'meta CSP is present');
  assert.doesNotMatch(csp, /frame-ancestors|sandbox|report-uri|unsafe-inline|unsafe-eval/i);
  assert.match(csp, /(?:^|;\s*)script-src 'self'(?:;|$)/);
  assert.match(csp, /(?:^|;\s*)img-src 'self'(?:;|$)/);
});

test('the judge demo is a non-submit control with a polite proof region', () => {
  const button = HTML.match(/<button\b[^>]*id="judge-demo-run"[^>]*>/)?.[0];
  const proof = HTML.match(/<div\b[^>]*id="judge-demo-proof"[^>]*>/)?.[0];
  assert.ok(button && proof, 'judge control and proof region are present');
  assert.match(button, /type="button"/);
  assert.match(button, /aria-controls="judge-demo-proof"/);
  assert.match(proof, /role="status"/);
  assert.match(proof, /aria-live="polite"/);
  assert.match(proof, /aria-atomic="true"/);
});

test('the judge proof keeps shrinkable tracks on phones', () => {
  assert.match(CSS, /\.judge-proof-card\s*\{[^}]*min-width:\s*0;/);
  assert.match(CSS, /@media\s*\(max-width:\s*560px\)\s*\{\s*\.judge-demo\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\);/);
});

test('the app renders judge proof without HTML string sinks', () => {
  const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
  assert.doesNotMatch(app, /\.(?:innerHTML|outerHTML)\s*=|\.insertAdjacentHTML\s*\(/);
  assert.match(app, /\$\('judge-demo-proof'\)\.replaceChildren\(/);
});

test('visible controls keep a 44 px touch-target floor', () => {
  assert.match(CSS, /button,\s*\ninput:not\(\[type="hidden"\]\),\s*\nselect,\s*\ntextarea,\s*\nsummary \{\s*min-height: 44px;/);
  assert.match(CSS, /button,\s*\nsummary \{\s*min-width: 44px;/);
  assert.match(CSS, /\.finding-refs button \{\s*min-width: 44px;\s*min-height: 44px;/);
  assert.match(CSS, /#reasoning-panel input\[type="range"\] \{[^}]*height: 44px;/);
  assert.doesNotMatch(CSS, /min-height: 34px;/);
});

test('mobile bill table headers leave table layout before visual clipping', () => {
  const group = /\.table-wrap table,\s*\n\s*\.table-wrap thead,\s*\n\s*\.table-wrap tbody,\s*\n\s*\.table-wrap tr,\s*\n\s*\.table-wrap th,\s*\n\s*\.table-wrap td \{\s*display: block;/;
  assert.match(CSS, group);
});

