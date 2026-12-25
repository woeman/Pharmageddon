import test from 'node:test';
import assert from 'node:assert/strict';
import { ZOMBIES, makeZombie, dose } from '../src/shared/zombies.js';
import { openBusiness, saleValue, comboMultiplier } from '../src/shared/economy.js';
import { createSiege, startShift, step, tapZombie, tapCustomer, miss, slam, legend, buyUpgrade, upgradeCost } from '../src/modes/siege/sim.js';
import { readFileSync } from 'node:fs';
import { readWorld } from '../src/shared/world.js';
import { PLAYERS, WISHES, play, seeded } from '../tools/balance.js';

const run = (s, until, limit = 60) => { for (let t = 0; t < limit && !until(); t += 1 / 60) step(s, 1 / 60); assert.ok(until(), 'timed out'); };
const opened = () => { const s = createSiege({ rng: seeded(1) }); startShift(s); run(s, () => s.folk.length); return s; };

test('every zombie is cured by exactly its doses', () => {
  for (const [type, kind] of Object.entries(ZOMBIES)) {
    const z = makeZombie(type, 1, () => 0.5);
    for (let i = 1; i < kind.doses; i++) assert.equal(dose(z), false);
    assert.equal(dose(z), true);
    assert.equal(z.kind, kind.steals ? 'shooed' : 'customer');
    assert.equal(dose(z), false, 'cannot be cured twice');
  }
});

test('sales grow with streaks, early cures and loyalty', () => {
  assert.equal(saleValue({ spend: 10 }), 10);
  assert.equal(saleValue({ spend: 10, combo: 10 }), 12);
  assert.equal(saleValue({ spend: 10, early: true }), 15);
  assert.equal(saleValue({ spend: 100, loyalty: 1 }), 125);
  assert.equal(comboMultiplier(10000), 2);
});

test('a cured zombie walks in and pays once', () => {
  const s = opened(), z = s.folk[0];
  while (z.kind === 'zombie') tapZombie(s, z.id);
  assert.equal(s.till, 0, 'pays at the counter, not in the street');
  const due = z.pays;
  run(s, () => z.gone);
  assert.equal(s.till, due);
  assert.equal(s.shelves, 5);
});

test('a customer can be sold one extra, once', () => {
  const s = opened(), z = s.folk[0];
  assert.equal(tapCustomer(s, z.id), false);
  while (z.kind === 'zombie') tapZombie(s, z.id);
  const due = z.pays;
  assert.equal(tapCustomer(s, z.id), true);
  assert.ok(z.pays > due);
  assert.equal(tapCustomer(s, z.id), false);
});

test('a bin chicken steals from the till but never raids a shelf', () => {
  const s = opened(), z = s.folk[0];
  Object.assign(z, { type: 'ibis', y: 0.99 }); s.till = 10;
  run(s, () => z.gone, 2);
  assert.deepEqual([s.till, s.shelves], [0, 5]);
});

test('every zombie on the roster has its words in the world data', () => {
  const world = readWorld(JSON.parse(readFileSync(new URL('../data/world.json', import.meta.url))));
  for (const [type, kind] of Object.entries(ZOMBIES)) {
    if (!kind.steals && !kind.joins) assert.ok(world.curedLine(type), type);
  }
  assert.ok(world.interns.every((i) => i.age >= 18));
  assert.ok(world.mode('siege').name);
});

test('a missed tap ends the streak', () => {
  const s = opened(); s.combo = 9; miss(s); assert.equal(s.combo, 0);
});

test('doing nothing closes the pharmacy', () => {
  const s = createSiege({ rng: seeded(2) }); startShift(s);
  run(s, () => s.phase === 'closed');
  assert.equal(s.shelves, 0);
  assert.equal(s.till, 0);
});

test('the slam needs a full charge, then empties it', () => {
  const s = opened();
  assert.equal(slam(s), false);
  s.charge = 1;
  const z = s.folk[0], before = z.doses;
  assert.equal(slam(s), true);
  assert.ok(z.doses < before);
  assert.ok(s.charge < 1);
});

test('upgrades cost money and get dearer', () => {
  const s = createSiege();
  assert.equal(buyUpgrade(s, 'loyalty'), false);
  const first = upgradeCost(s, 'loyalty');
  s.till = first;
  assert.equal(buyUpgrade(s, 'loyalty'), true);
  assert.equal(s.till, 0);
  assert.ok(upgradeCost(s, 'loyalty') > first);
  s.till = 1e6;
  assert.equal(buyUpgrade(s, 'restock'), false, 'shelves already full');
  assert.equal(buyUpgrade(s, 'training'), false, 'no interns yet');
});

test('the business saves, reloads and survives a broken save', () => {
  const box = new Map();
  const storage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v) };
  assert.equal(openBusiness(storage).bank('siege', { cash: 50, cures: 3, takings: 80 }), true);
  const again = openBusiness(storage);
  assert.deepEqual([again.cash, again.cures, again.best('siege')], [50, 3, 80]);
  assert.equal(again.spend(60), false);
  assert.equal(again.spend(20), true);
  assert.equal(openBusiness(storage).cash, 30);
  for (const k of box.keys()) box.set(k, '{oops');
  assert.equal(openBusiness(storage).cash, 0);
  assert.equal(openBusiness(undefined).cash, 0);
});

test('difficulty: careless players usually lose, good ones can win', () => {
  const wins = (p) => Array.from({ length: 40 }, (_, i) => play(p, i + 1)).filter((r) => r.won).length / 40;
  assert.ok(wins(PLAYERS.sleepy) < 0.25);
  assert.ok(wins(PLAYERS.sharp) > 0.75);
  // The last shift is the hardest, but not a wall for someone who got that far.
  const slow = wins(PLAYERS.newbie);
  assert.ok(slow > 0.8, `newbie ${slow}`);
  // Extra strength helps, but nobody has to buy it.
  const plain = Array.from({ length: 40 }, (_, i) => play(PLAYERS.newbie, i + 1, WISHES.filter((w) => w !== 'strength'))).filter((r) => r.won).length / 40;
  assert.ok(plain > 0.3 && plain < slow, `newbie without strength ${plain}`);
});

test('Maximum Daily Dose cures the street, but only dents a boss', () => {
  const s = opened();
  const boss = { ...makeZombie('bodycorp', 99, () => 0.5), x: 0, y: 0.5 };
  s.folk.push(boss);
  assert.equal(legend(s), true);
  assert.deepEqual(s.folk.filter((z) => z.kind === 'zombie'), [boss]);
  assert.equal(boss.doses, boss.maxDoses - Math.ceil(boss.maxDoses * 0.4));
  s.phase = 'shop';
  assert.equal(legend(s), false);
});
