import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { build } from '../tools/offline-files.js';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('the offline file list is up to date', () => {
  assert.ok(read('offline-files.js') === build(), 'Game files changed: run `npm run offline`');
});

test('every icon in the manifest exists', () => {
  const { icons } = JSON.parse(read('manifest.webmanifest'));
  for (const { src } of icons) assert.ok(existsSync(new URL(`../${src}`, import.meta.url)), src);
});
