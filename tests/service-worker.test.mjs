import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = name => readFileSync(new URL(name, root), 'utf8');
const worker = read('sw.js');
const listed = (source, name) => {
  const block = source.match(new RegExp(`const ${name} = (?:new Set\\()?\\[([^\\]]+)\\]`))[1];
  return [...block.matchAll(/'([^']+)'/g)].map(match => match[1]);
};

// Every file the page can load, followed through static and dynamic imports from the module in index.html.
function loadedByPage() {
  const found = new Set();
  const visit = name => {
    if (found.has(name)) return;
    found.add(name);
    for (const [, path] of read(name).matchAll(/(?:from|import\()\s*'\.\/([\w-]+\.js)'/g)) visit(`src/${path}`);
  };
  for (const [, name] of read('index.html').matchAll(/<script\b[^>]*\bsrc="\.\/([^"]+)"/g)) visit(name);
  return [...found].sort();
}

test('service worker cache is bumped for the current shell', () => {
  assert(worker.includes('const cacheName = `${prefix}2026q4-v18`;'));
  assert(!worker.includes('2026q4-v15'));
});

test('every module the page loads is saved for offline use and allowed by the local server', () => {
  const modules = loadedByPage();
  assert(modules.includes('src/app.js') && modules.includes('src/composer.js') && modules.includes('src/sensitivity-lab.js'));
  const saved = listed(worker, 'paths');
  const allowed = listed(read('scripts/serve.mjs'), 'assets');
  for (const name of [...modules, 'index.html', 'styles.css', 'favicon.svg']) {
    assert(saved.includes(name), `${name} is missing from the offline cache`);
    assert(allowed.includes(name), `${name} is missing from the local server`);
  }
  for (const name of saved) assert(existsSync(new URL(name, root)), `${name} is saved but does not exist`);
  assert.deepEqual(modules, readdirSync(new URL('src/', root)).map(name => `src/${name}`).sort(), 'a module nothing loads is dead weight');
});
