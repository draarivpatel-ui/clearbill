import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const worker = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

test('service worker cache is bumped for the current shell', () => {
  assert(worker.includes('const cacheName = `${prefix}2026q4-v11`;'));
  assert(!worker.includes('2026q4-v10'));
});
