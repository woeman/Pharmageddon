import test from 'node:test';
import assert from 'node:assert/strict';
import { STREAKS, feel, impact } from '../src/shared/epic.js';

test('hit-stop holds time for a moment, then lets it go', () => {
  impact.clear();
  assert.equal(impact.time(1 / 60), 1 / 60);
  impact.hit(1);
  assert.equal(impact.time(1 / 60), 0);
  let held = 0;
  while (impact.time(1 / 60) === 0) held += 1;
  assert.ok(held < 12, `held for ${held} frames`);
});

test('a screen flash can never repeat fast enough to harm', () => {
  impact.clear();
  const flashes = Array.from({ length: 50 }, () => impact.flash(1)).filter(Boolean);
  assert.ok(flashes.length <= 1);
});

test('streaks have milestones', () => {
  assert.equal(impact.streak(STREAKS[0]), 1);
  assert.equal(impact.streak(STREAKS[0] + 1), 0);
});

test('calm turns off shaking, stopping, slowing and flashing', () => {
  impact.clear();
  feel.calm = true;
  impact.hit(1); impact.slow(1);
  assert.equal(impact.flash(1), 0);
  assert.equal(impact.time(0.02), 0.02);
  assert.deepEqual(impact.kick, { x: 0, y: 0, zoom: 1 });
  feel.calm = false;
});
