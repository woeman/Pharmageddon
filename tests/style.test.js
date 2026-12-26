import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { STYLES, styleFor, styleNow } from '../src/shared/style.js';

const root = new URL('../', import.meta.url);
const styles = await Promise.all(STYLES.map(async ({ id }) => [id, (await import(`../src/shared/styles/${id}.js`)).default]));

test('no style is worn until the player picks one', () => {
  assert.equal(styleNow(), null);
  assert.equal(styleFor('nonsense'), null);
});

test('every style on offer has its file and its picture', () => {
  for (const [id, style] of styles) {
    assert.equal(style.id, id);
    assert.ok(style.name && style.ground, id);
    assert.ok(style.passes.length > 1, id);
    assert.ok(existsSync(new URL(`assets/town/looks/${id}.webp`, root)), `${id} has no picture`);
  }
  assert.equal(new Set(STYLES.map((s) => s.name)).size, STYLES.length);
  assert.ok(STYLES.some((s) => s.calm), 'one should be easy on the eyes');
});

test("a style's CSS is whole and names its style", () => {
  for (const [id, { css }] of styles) {
    const bare = css.replace(/\/\*[\s\S]*?\*\//g, '');
    assert.equal(bare.split('{').length, bare.split('}').length, `${id}: a bracket is missing`);
    assert.ok(!bare.includes('undefined'), `${id} is missing a paint`);
    assert.ok(bare.includes(`[data-restyle="${id}"]`), id);
    for (const { id: other } of STYLES) if (other !== id) assert.ok(!bare.includes(`[data-restyle="${other}"]`), `${id} mentions ${other}`);
  }
});

test('every page can wear a style', () => {
  // watch.html only holds the other pages, and each of them wears its own
  for (const page of readdirSync(root).filter((f) => f.endsWith('.html') && f !== 'watch.html')) {
    const html = readFileSync(new URL(page, root), 'utf8');
    assert.match(html, /src\/shared\/style\.(js|css)/, `${page} does not load the switch`);
  }
});
