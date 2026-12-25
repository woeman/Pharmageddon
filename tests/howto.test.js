import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { HOWTO, warning } from '../src/shared/howto-text.js';
import { pictured } from '../src/shared/howto.js';
import { PAGES } from '../src/shared/modes.js';

const file = (f) => new URL(`../${f}`, import.meta.url);
const SCREENS = ['upright', 'sideways', 'computer'];

test('every game has a how-to-play card with controls for a phone and a computer', () => {
  assert.deepEqual(Object.keys(HOWTO).sort(), PAGES.map((p) => p.id).sort());
  for (const [id, how] of Object.entries(HOWTO)) {
    assert.ok(how.goal && how.lose && how.tip && how.dose, id);
    assert.ok(existsSync(file(`assets/howto/${id}.webp`)), `${id} has a picture`);
    for (const [x, y, text] of how.spots) assert.ok(x > 0 && x < 100 && y > 0 && y < 100 && text, `${id}: ${text}`);
    for (const row of [...how.touch, ...how.mouse]) assert.ok(pictured(row[0]) && row[1], `${id}: ${row}`);
    assert.ok(how.touch.length && how.mouse.length, id);
  }
});

test('every game page opens its own card the first time, and from its title and pause screens', () => {
  for (const { id, page } of PAGES) {
    const html = readFileSync(file(page), 'utf8'), main = readFileSync(file(html.match(/src="(src\/modes\/[^"]+)"/)[1]), 'utf8');
    assert.match(html, /src\/shared\/howto\.css/, page);
    for (const call of [`firstTime('${id}')`, `modeLinks('${id}')`, `howToButton('${id}')`]) assert.ok(main.includes(call), `${page}: ${call}`);
  }
});

test('a game that is rough on a device says why, and points somewhere better', () => {
  for (const [id, { fit }] of Object.entries(HOWTO)) {
    for (const screen of SCREENS) {
      assert.ok(['great', 'fine', 'rough'].includes(fit[screen]), `${id} ${screen}`);
      const says = warning(id, screen);
      assert.equal(Boolean(says), fit[screen] === 'rough', `${id} ${screen}`);
      if (says) assert.ok(fit.why[screen] && !says.includes('undefined'), `${id} ${screen}`);
    }
  }
});
