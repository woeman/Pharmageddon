import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readWorld } from '../src/shared/world.js';
import { ZOMBIES } from '../src/shared/zombies.js';
import { PAGES, modeLinks } from '../src/shared/modes.js';
import { LEVELS, MEDICINES, MATERIALS, RULES, marksFor } from '../src/modes/fling/config.js';
import { STEP, createFling, launch, tap, step, patients, clampLaunch, maxSpeed, flightPath, legend } from '../src/modes/fling/sim.js';
import { openProgress } from '../src/modes/fling/progress.js';
import { PLAYERS, report } from '../tools/fling.js';
import { seeded } from '../tools/balance.js';

const world = readWorld(JSON.parse(readFileSync(new URL('../data/world.json', import.meta.url))));
const start = (level, options) => createFling(level, { rng: seeded(3), ...options });
const run = (s, seconds, until = () => false) => { for (let t = 0; t < seconds && !until(); t += STEP) step(s); };
const heard = (s, type) => s.events.filter((e) => e.type === type);
/** A bare boat, to test one thing at a time. */
const boat = (tray, folk, load = []) => ({ id: 'test', title: 'Test', par: 1, tip: '', tray, boats: [{ x: 6.6, w: 5, name: 'Test', load, folk }] });
/** Launch so as to pass through (x, y) after t seconds. */
const lob = (s, x, y, t = 1.3) => launch(s, (x - RULES.launch.x) / t, (y - RULES.launch.y + 5 * t * t) / t);

for (const level of LEVELS) {
  test(`${level.id}: boats float level and nothing falls over by itself`, () => {
    const s = start(level);
    const all = [...s.boats, ...s.things, ...s.folk];
    const before = all.map((o) => ({ ...o.body.getPosition() }));
    run(s, 12);
    all.forEach((o, i) => {
      const p = o.body.getPosition();
      assert.ok(Math.hypot(p.x - before[i].x, p.y - before[i].y) < 0.25, `${o.what ?? o.kind} moved`);
      assert.ok(Math.abs(o.body.getAngle()) < 0.12, `${o.what ?? o.kind} leans`);
    });
    assert.equal(s.events.length, 0);
    assert.equal(s.phase, 'play');
  });

  test(`${level.id}: can be cleared, and par is within reach`, () => {
    const r = report(level, PLAYERS.decent, 24);
    assert.ok(r.wins > 0.4, `only ${r.wins} won`);
    assert.ok(r.best <= level.par, `best was ${r.best}, par is ${level.par}`);
  });
}

test('levels only use things that exist', () => {
  assert.equal(new Set(LEVELS.map((l) => l.id)).size, LEVELS.length);
  for (const l of LEVELS) {
    for (const m of l.tray) assert.ok(MEDICINES[m] && world.medicines.some((w) => w.id === m), m);
    for (const b of l.boats) {
      for (const [what] of b.load) assert.ok(MATERIALS[what], what);
      for (const [type] of b.folk) assert.ok(ZOMBIES[type], type);
    }
  }
});

test('a direct hit cures, pays once and starts a streak', () => {
  const s = start(boat(['nozombitol'], [['shuffler', 0, 0]]));
  lob(s, 6.6, 1.2);
  run(s, 5, () => s.phase !== 'play');
  assert.equal(s.phase, 'won');
  assert.deepEqual([s.cures, s.combo, s.till], [1, 1, ZOMBIES.shuffler.spend]);
  assert.equal(heard(s, 'cure').length, 1);
});

test('foam cures zombies the tablet never touched', () => {
  const s = start(boat(['nozombitol', 'nozombitol'], [['jogger', -0.6, 0], ['jogger', 0.6, 0]]));
  lob(s, 6.6, 2.4);
  run(s, 1.28);
  assert.equal(tap(s), true);
  assert.equal(s.tablet, null);
  run(s, 4, () => s.phase !== 'play');
  assert.equal(s.phase, 'won');
  assert.equal(s.spare, RULES.spare);
});

test('a miss fizzes in the river and rocks the boat', () => {
  const s = start(boat(['shufflease'], [['tradie', 2, 0]]));
  lob(s, 3.7, 0);
  let tilt = 0;
  run(s, 6, () => { tilt = Math.max(tilt, Math.abs(s.boats[0].body.getAngle())); return s.phase !== 'play'; });
  assert.ok(heard(s, 'fizz')[0].wet);
  assert.ok(tilt > 0.05, `tilted ${tilt}`);
  assert.equal(s.phase, 'lost');
});

test('medicine sets off a keg, and the keg cures', () => {
  const s = start(boat(['placebolol'], [['shuffler', 0.8, 0]], [['keg', 0, 0]]));
  lob(s, 6.6, 1.2);
  run(s, 5, () => s.phase !== 'play');
  assert.equal(heard(s, 'keg').length, 1);
  assert.equal(s.phase, 'won');
});

test('placebolol has nothing in it, so tapping does nothing', () => {
  const s = start(boat(['placebolol'], [['shuffler', 0, 0]]));
  launch(s, 1, 1);
  run(s, 0.4);
  assert.equal(tap(s), false);
  assert.ok(s.tablet);
});

test('a zombie in the river can still be cured', () => {
  const s = start(boat(['shufflease'], [['shuffler', 0, 0]]));
  s.folk[0].body.setPosition({ x: 3.6, y: 1 });
  run(s, 3);
  assert.equal(s.folk[0].wet, true);
  lob(s, 3.7, 0);
  run(s, 6, () => s.phase !== 'play');
  assert.equal(s.phase, 'won');
});

test('bin chickens steal unless shooed, and never block a win', () => {
  const s = start(boat(['nozombitol'], [['tradie', -1.9, 0], ['ibis', 2.2, 0]]));
  const { z } = s.folk[0];
  z.doses = 0.25;
  lob(s, 4.7, 1.2);
  run(s, 5, () => s.phase !== 'play');
  assert.equal(s.phase, 'won');
  assert.equal(s.stolen, ZOMBIES.ibis.steals);
  assert.equal(s.till, ZOMBIES.tradie.spend - s.stolen);
});

test('only one tablet flies at a time, and power is capped', () => {
  const s = start(LEVELS[0]);
  assert.equal(launch(s, 900, 0), true);
  assert.equal(launch(s, 5, 0), false);
  assert.ok(s.tablet.body.getLinearVelocity().length() <= RULES.maxSpeed + 1e-6);
  const far = clampLaunch(start(LEVELS[0], { mack: true }), 900, 0);
  assert.ok(far.vx > RULES.maxSpeed);
  assert.equal(far.vx, maxSpeed({ mack: true }));
});

test('the aiming guide matches the real flight', () => {
  const s = start(LEVELS[0]), path = flightPath(5, 3, 0.6, 0.3);
  launch(s, 5, 3);
  run(s, 0.3 - STEP / 2);
  const p = s.tablet.body.getPosition();
  assert.ok(Math.hypot(p.x - path[0].x, p.y - path[0].y) < 0.1);
});

test('marks fall by one for each fling over par', () => {
  assert.deepEqual([1, 2, 3, 4, 5].map((n) => marksFor({ par: 2 }, n)), [3, 3, 2, 1, 1]);
});

test('progress saves, unlocks in order, and survives a broken save', () => {
  const box = new Map(), storage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v) };
  const p = openProgress(storage);
  assert.deepEqual([p.open(LEVELS, 0), p.open(LEVELS, 1)], [true, false]);
  p.clear(LEVELS[0].id, 2); p.clear(LEVELS[0].id, 1); p.rescueMack();
  const again = openProgress(storage);
  assert.deepEqual([again.marks(LEVELS[0].id), again.open(LEVELS, 1), again.mack], [2, true, true]);
  for (const k of box.keys()) box.set(k, '{oops');
  assert.equal(openProgress(storage).marks(LEVELS[0].id), 0);
  assert.equal(openProgress(undefined).mack, false);
});

test('a damaged save still lets a boat be cleared', () => {
  const p = openProgress({ getItem: () => '{"marks":{"food":"lots","shade":-1,"keg":2}}', setItem() {} });
  assert.deepEqual([p.marks('food'), p.marks('shade'), p.marks('keg')], [0, 0, 2]);
  p.clear('food', 2);
  assert.equal(p.marks('food'), 2);
});

test('every mode has a name and a way back to town', () => {
  for (const { id } of PAGES) {
    assert.ok(world.mode(id), id);
    assert.match(modeLinks(id), /href="\.\/"/);
  }
});

test('Maximum Daily Dose gives everyone half their course, and never clears a fresh boat', () => {
  for (const level of LEVELS) {
    const s = start(level), crowd = patients(s);
    assert.equal(legend(s), true);
    assert.equal(patients(s).length, crowd.length);
    for (const { z } of crowd) assert.equal(z.doses, z.maxDoses * (ZOMBIES[z.type].boss ? 0.6 : 0.5));
  }
  const s = start(boat(['nozombitol'], [['tradie', 0, 0], ['ibis', 1.5, 0]]));
  s.folk[0].z.doses = 2;
  legend(s);
  assert.equal(heard(s, 'cure').length, 1);
  assert.deepEqual(s.folk.map((f) => f.z.type), ['ibis'], 'the bin chicken is not a patient');
  step(s);
  assert.equal(s.phase, 'won');
  assert.equal(legend(s), false);
});
