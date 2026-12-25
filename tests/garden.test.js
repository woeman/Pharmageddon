import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { COLS, ROWS, RULES, HERBS, NIGHTS, SHED, overtime } from '../src/modes/garden/config.js';
import { createGarden, step, plant, pull, whyNot, golden, legend, sendSione, tapCone, tapBird, tapCustomer, cellAt } from '../src/modes/garden/sim.js';
import { openProgress } from '../src/modes/garden/progress.js';
import { ZOMBIES, makeZombie } from '../src/shared/zombies.js';
import { readWorld } from '../src/shared/world.js';
import { seeded } from '../tools/balance.js';
import { play, herbsFor } from '../tools/garden.js';

/** A night where nobody turns up unless a test adds them. */
function quiet(options = {}, night = {}) {
  const s = createGarden({ title: 'Test', over: 60, rush: 0, send: { shuffler: 1 }, ...night }, { rng: seeded(4), ...options });
  s.queue = [{ type: 'shuffler', at: 1e9 }];
  s.rushAt = 1e9;
  s.spite = 900;
  return s;
}
function put(s, kind, c, r) { s.rest[kind] = 0; s.spite = 900; const h = plant(s, kind, c, r); assert.ok(h, `${kind}: ${whyNot(s, kind, c, r)}`); return h; }
function add(s, type, x, y, extra = {}) {
  const z = makeZombie(type, s.nextId++, () => 0.5);
  Object.assign(z, { x, y, pace: z.speed * RULES.stride, doses: z.doses * RULES.strength, hat: 0, held: 0, row: 0.5, coneIn: 1e9, motionIn: 1e9 }, extra);
  z.maxDoses = z.doses; z.maxHat = z.hat;
  s.folk.push(z);
  return z;
}
const wait = (s, seconds) => { for (let t = 0; t < seconds; t += 1 / 60) step(s, 1 / 60); };
const saw = (s, type) => s.events.filter((e) => e.type === type);

test('planting costs spite, needs a rest and an empty spot', () => {
  const s = quiet();
  s.spite = 130;
  assert.ok(plant(s, 'feverphew', 1, 4));
  assert.equal(s.spite, 70);
  assert.equal(whyNot(s, 'feverphew', 2, 4), 'resting');
  wait(s, HERBS.feverphew.rest + 0.1);
  assert.equal(whyNot(s, 'feverphew', 1, 4), 'taken');
  assert.equal(whyNot(s, 'feverphew', COLS, 0), 'outside');
  s.spite = 10;
  assert.equal(plant(s, 'feverphew', 2, 4), null);
});

test('feverphew cures its own row, and the cured customer pays', () => {
  const s = quiet();
  put(s, 'feverphew', 1, 5);
  const near = add(s, 'shuffler', 1, 0), far = add(s, 'shuffler', 3, 0);
  wait(s, 20);
  assert.equal(near.kind, 'customer');
  assert.equal(far.doses, far.maxDoses);
  assert.ok(s.takings > 0);
});

test('different neighbours speed a herb up, the same kind and mint do not', () => {
  const s = quiet();
  const a = put(s, 'feverphew', 2, 3);
  put(s, 'feverphew', 1, 3);
  put(s, 'mint', 3, 3);
  assert.equal(a.friends, 0);
  put(s, 'grudgewort', 2, 4);
  put(s, 'aloe', 2, 2);
  assert.equal(a.friends, 2);
  pull(s, 2, 2);
  assert.equal(a.friends, 1);
});

test('a trampled herb leaves half its price in spite', () => {
  const s = quiet();
  put(s, 'feverphew', 2, 3);
  add(s, 'shuffler', 2, 2.9);
  s.spite = 0; s.trickle = 0;
  wait(s, 7);
  assert.equal(cellAt(s, 2, 3), null);
  assert.equal(s.trampled, 1);
  assert.ok(Math.abs(s.spite - HERBS.feverphew.cost * RULES.trampled) < 0.01, `${s.spite}`);
});

test('a tea tree whips a hard hat off in one go', () => {
  const s = quiet();
  put(s, 'teatree', 2, 3);
  const z = add(s, 'tradie', 2, 2.5, { hat: RULES.hat });
  wait(s, 1.5);
  assert.equal(z.hat, 0);
  assert.equal(saw(s, 'hatOff').length, 1);
});

test('mint spreads, stops at its limit, and weeding it pays', () => {
  const s = quiet();
  put(s, 'mint', 2, 3);
  wait(s, 200);
  const mint = s.cells.filter((h) => h?.kind === 'mint');
  assert.equal(mint.length, HERBS.mint.most);
  s.spite = 0; s.trickle = 0;
  const wild = mint.find((h) => h.wild);
  assert.equal(pull(s, wild.c, wild.r), RULES.mintWorth);
});

test('chamomild slows three rows, thyme stops a crowd, lemons splash', () => {
  const s = quiet();
  put(s, 'chamomild', 2, 1);
  const slow = add(s, 'shuffler', 1, 0.6), free = add(s, 'shuffler', 4, 0.6);
  wait(s, 2);
  assert.ok(slow.y < free.y);

  const t = quiet();
  const held = add(t, 'jogger', 1, 2.4, { doses: 50 });
  put(t, 'thyme', 2, 2);
  wait(t, 1);
  assert.ok(held.held > 0);
  assert.equal(cellAt(t, 2, 2), null, 'thyme is used once');

  const u = quiet();
  put(u, 'hurtle', 2, 5);
  const crowd = [1, 2, 3].map((c) => add(u, 'tradie', c, 2, { pace: 0 }));
  wait(u, 3);
  for (const z of crowd) assert.ok(z.doses < z.maxDoses);
});

test('the tide slows zombies, salts herbs and stops planting', () => {
  const s = quiet({}, { tide: [[0, 1e6]] });
  put(s, 'feverphew', 4, 0);
  wait(s, 6);
  assert.equal(whyNot(s, 'aloe', 1, 0), 'flooded');
  assert.ok(cellAt(s, 4, 0).health < HERBS.feverphew.health);
  const wet = add(s, 'shuffler', 1, 0), dry = add(s, 'shuffler', 2, 3);
  wait(s, 1);
  assert.ok(wet.y < (dry.y - 3) * 0.6);
});

test('cones block petals until someone taps them', () => {
  const s = quiet();
  put(s, 'feverphew', 2, 5);
  const z = add(s, 'council', 2, 0.5, { pace: 0 });
  s.cones.push({ c: 2, r: 3, health: RULES.cone });
  wait(s, 4);
  assert.equal(z.doses, z.maxDoses);
  assert.ok(tapCone(s, s.cones[0]));
  wait(s, 4);
  assert.ok(z.doses < z.maxDoses);
});

test('a bin chicken stops a herb and takes money unless shooed', () => {
  const s = quiet();
  put(s, 'grudgewort', 2, 5);
  s.till = 60;
  s.queue.unshift({ type: 'ibis', at: 0 });
  wait(s, 2);
  assert.ok(tapBird(s, s.birds[0]));
  wait(s, 10);
  assert.equal(s.till, 60);
  s.queue.unshift({ type: 'ibis', at: 0 });
  wait(s, 9);
  assert.equal(s.till, 60 - ZOMBIES.ibis.steals);
});

test('a motion is carried when somebody seconds it, and lapses when nobody does', () => {
  const s = quiet();
  const h = put(s, 'feverphew', 0, 5);
  add(s, 'bodycorp', 2, 0, { pace: 0, motionIn: 0 });
  wait(s, RULES.motionVote + 0.5);
  assert.equal(saw(s, 'lapsed').length, 1);
  assert.equal(s.motion, null);

  const t = quiet();
  put(t, 'feverphew', 0, 5);
  add(t, 'bodycorp', 2, 0, { pace: 0, motionIn: 0 });
  add(t, 'shuffler', 4, 0, { pace: 0 });
  wait(t, RULES.motionVote + 0.2);
  assert.equal(t.motion.state, 'carried');
  assert.equal(t.motion.herb, h.kind);
});

test('Sione holds one row, the golden capsule doses everyone, customers tip once', () => {
  const s = quiet({ sione: true });
  const a = add(s, 'jogger', 1, 2), b = add(s, 'jogger', 3, 2);
  assert.ok(sendSione(s, 1));
  assert.ok(!sendSione(s, 3), 'he needs a break');
  wait(s, 1);
  assert.equal(a.y, 2);
  assert.ok(b.y > 2);
  assert.ok(!golden(s));
  s.charge = 1;
  assert.ok(golden(s));
  assert.equal(a.kind, 'customer');
  assert.ok(tapCustomer(s, a));
  assert.ok(!tapCustomer(s, a));
});

test('break-ins cost palings and the fence can fall', () => {
  const s = quiet();
  add(s, 'shuffler', 2, ROWS - 0.05);
  wait(s, 1);
  assert.equal(s.palings, RULES.palings - 1);
  s.palings = 1;
  add(s, 'shuffler', 2, ROWS - 0.05);
  wait(s, 1);
  assert.equal(s.phase, 'closed');
});

test('every herb, zombie and painting the nights need exists', () => {
  const world = readWorld(JSON.parse(readFileSync(new URL('../data/world.json', import.meta.url))));
  assert.ok(world.mode('garden'));
  for (const night of [...NIGHTS, overtime(0), overtime(2)]) {
    for (const type of Object.keys(night.send)) assert.ok(ZOMBIES[type], type);
    if (night.herb) assert.ok(existsSync(new URL(`../assets/garden/herb-${night.herb}.webp`, import.meta.url)), night.herb);
  }
  assert.deepEqual(NIGHTS.map((n) => n.herb).filter(Boolean).sort(), Object.keys(HERBS).sort());
  for (const who of ['bowls', 'gym', 'tradie', 'tourist', 'council', 'sione', 'boss']) for (const state of ['zombie', 'cured']) assert.ok(existsSync(new URL(`../assets/garden/${state}-${who}.webp`, import.meta.url)), `${state}-${who}`);
  for (const look of [1, 2, 3, 4]) for (const art of ['hero', 'poster']) assert.ok(existsSync(new URL(`../assets/garden/${art}-${look}.webp`, import.meta.url)), `${art}-${look}`);
  for (const u of Object.values(SHED)) assert.equal(u.cost.length, u.max);
});

test('progress survives a reload, and copes with a broken save', () => {
  const box = {};
  const storage = { getItem: (k) => box[k] ?? null, setItem: (k, v) => { box[k] = v; } };
  const p = openProgress(storage);
  assert.ok(p.open(NIGHTS, 0) && !p.open(NIGHTS, 1));
  p.clear('n1', true); p.clear('n1', false); p.buy('worms'); p.hireSione();
  const q = openProgress(storage);
  assert.equal(q.night('n1'), 2);
  assert.ok(q.open(NIGHTS, 1) && q.sione && q.shed.worms === 1);
  for (const k of Object.keys(box)) box[k] = '{nope';
  assert.equal(openProgress(storage).night('n1'), 0);
});

test('a damaged save cannot hand out nonsense shed levels', () => {
  const saved = { nights: { n1: 1, n2: 'x', n3: 9 }, shed: { compost: 'z', worms: 99, paling: 2, gnome: 1 }, overtime: 'q' };
  const p = openProgress({ getItem: () => JSON.stringify(saved), setItem() {} });
  assert.deepEqual([p.night('n1'), p.night('n2'), p.night('n3'), p.overtime, p.sione], [1, 0, 0, 0, false]);
  assert.deepEqual(p.shed, { paling: 2 });
  p.overtime = 3;
  assert.equal(p.overtime, 3);
  assert.equal(createGarden(NIGHTS[0], { shed: p.shed }).spite, RULES.spite);
});

test('every night can be won without the shed, and never by doing nothing', () => {
  NIGHTS.forEach((night, i) => {
    const options = { herbs: herbsFor(i), sione: i > 6 };
    assert.equal(play('idle', night, 1, options).phase, 'closed', `${night.title}: idle`);
    const wins = [1, 2, 3, 4, 5].filter((seed) => play('sharp', night, seed, options).phase === 'won').length;
    assert.ok(wins >= 3, `${night.title}: ${wins} of 5`);
  });
});

test('Maximum Daily Dose cures the garden and the mud, but only dents the committee', () => {
  const s = quiet();
  add(s, 'shuffler', 0, -0.9); add(s, 'tradie', 1, 2, { hat: RULES.hat }); add(s, 'council', 4, 5);
  const boss = add(s, 'bodycorp', 2, 1);
  s.cones.push({ c: 3, r: 3, health: RULES.cone });
  assert.equal(legend(s), true);
  assert.deepEqual(s.folk.filter((z) => z.kind === 'zombie'), [boss]);
  assert.equal(boss.doses, boss.maxDoses - Math.ceil(boss.maxDoses * 0.4));
  assert.deepEqual([s.cures, s.combo, s.cones.length, s.phase], [3, 3, 0, 'night']);
  assert.equal(saw(s, 'cure').length, 3);
  legend(s); legend(s);
  assert.equal(boss.kind, 'customer');
  s.phase = 'closed';
  assert.equal(legend(s), false);
});

test('an extra paling takes one more break-in, and turns each of them into spite', () => {
  const s = quiet({ shed: { paling: 2 } }), plain = quiet();
  for (const g of [s, plain]) { add(g, 'shuffler', 2, ROWS - 0.05); wait(g, 1); }
  assert.equal(s.palings, RULES.palings + 1);
  assert.ok(Math.abs(s.spite - plain.spite - 2 * RULES.grudge) < 0.01);
});
