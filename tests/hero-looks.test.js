import test from 'node:test';
import assert from 'node:assert/strict';
import { heroStage, STAGES, reputation } from '../src/shared/progress.js';
import { openBusiness } from '../src/shared/economy.js';

function box() {
  const saved = {};
  return { getItem: (k) => saved[k] ?? null, setItem: (k, v) => { saved[k] = v; } };
}

test('the hero starts in look 1, with or without a save', () => {
  assert.equal(heroStage(null), 1);
  assert.equal(heroStage(box()), 1);
});

test('playing more only ever makes the hero grander', () => {
  const storage = box(), business = openBusiness(storage);
  let look = 1;
  for (const mode of ['garden', 'siege', 'fling', 'swipe']) {
    for (let i = 0; i < 20; i++) {
      business.bank(mode, { cash: 500, cures: 40, takings: 500 });
      const now = heroStage(storage);
      assert.ok(now >= look);
      look = now;
    }
  }
  assert.ok(look >= 3, `look ${look}`);
  assert.ok(reputation(storage).total >= STAGES[look - 1]);
});
