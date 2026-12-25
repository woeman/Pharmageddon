import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { build, pages, preloads } from '../tools/offline-files.js';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('the offline file list is up to date', () => {
  assert.ok(read('offline-files.js') === build(), 'Game files changed: run `npm run offline`');
});

test('every page fetches all its code at once', () => {
  for (const page of pages()) assert.ok(read(page) === preloads(page), `${page}: run \`npm run offline\``);
  assert.match(preloads('siege.html'), /modulepreload" href="src\/shared\/zombies\.js"/);
});

test('the first save is small, and the rest leaves nothing out', () => {
  const self = {};
  new Function('self', build())(self);
  const size = (files) => Object.keys(files).reduce((n, f) => n + statSync(new URL(`../${f === './' ? 'index.html' : f}`, import.meta.url)).size, 0);
  assert.ok(size(self.OFFLINE_CORE) < 8e6, `${size(self.OFFLINE_CORE)} bytes before the game can be played offline`);
  for (const f of ['./', 'siege.html', 'data/world.json', 'assets/town/things.webp', 'src/town/looks/pixel.js']) assert.ok(self.OFFLINE_CORE[f], f);
  for (const f of ['assets/siege/poster-1.webp', 'assets/audio/siege-calm.mp3']) assert.ok(self.OFFLINE_REST[f], f);
});

test('every icon in the manifest exists', () => {
  const { icons } = JSON.parse(read('manifest.webmanifest'));
  for (const { src } of icons) assert.ok(existsSync(new URL(`../${src}`, import.meta.url)), src);
});
