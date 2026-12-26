import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { SHOWS, PICKS, NAMES } from '../src/watch/shows.js';
import { PAGES } from '../src/shared/pages.js';

const root = new URL('../', import.meta.url), here = (f) => existsSync(new URL(f, root));
const legs = Object.values(SHOWS).flat();

test('every part of a show has a page, somebody to play it, and a length', () => {
  for (const l of legs) {
    assert.ok(here(l.page), l.page);
    assert.ok(here(`src/watch/legs/${l.leg}.js`), l.leg);
    assert.ok(l.secs > 10 && Number.isFinite(l.secs), l.leg);
  }
  for (const id of PICKS) assert.ok(SHOWS[id], id);
});

test('the long show goes through every game', () => {
  const seen = new Set(SHOWS.grand.map((l) => l.page));
  for (const { page } of PAGES) assert.ok(seen.has(page), page);
  assert.ok(seen.has('finale.html') && seen.has('index.html'));
  for (const id of Object.keys(NAMES)) if (id !== 'town') assert.ok(SHOWS[id], id);
});

test('every page looks for ?watch before it does anything else, and only then', () => {
  for (const page of readdirSync(root).filter((f) => f.endsWith('.html') && f !== 'watch.html')) {
    const html = readFileSync(new URL(page, root), 'utf8'), at = html.indexOf('src/watch/guard.js');
    assert.ok(at > 0 && at < html.indexOf('<title>'), page);
    assert.match(html, /if \(\/\[\?&\]watch\\b\/\.test\(location\.search\)\)/, page);
  }
});
