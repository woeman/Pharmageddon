import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { WORLD, RULES, MEDS, SESSIONS, SAMPLES, sessionPlan } from '../src/modes/swipe/config.js';
import { createBlade } from '../src/modes/swipe/blade.js';
import { createSwipe, startSession, step, swipe, throwPack, blisterAt, takeSample, legend, folkX } from '../src/modes/swipe/sim.js';
import { ZOMBIES, makeZombie } from '../src/shared/zombies.js';
import { seeded } from '../tools/balance.js';
import { PLAYERS, play } from '../tools/balance-swipe.js';

/** A session with nobody in it and nothing thrown, ready for a test to fill. */
function quiet(width = 74) {
  const s = createSwipe({ rng: seeded(3), width });
  startSession(s);
  s.queue = [{ type: 'shuffler', at: 1e9 }];
  s.throwIn = 1e9;
  s.events.length = 0;
  return s;
}
function add(s, type, x) {
  const z = makeZombie(type, s.nextId++, () => 0.5);
  Object.assign(z, { side: Math.sign(x), y: 0, row: 0, speed: 0 });
  const edge = Math.abs(folkX(s, z));
  z.y = (edge - Math.abs(x)) / (edge - WORLD.stall);
  if (ZOMBIES[type].boss) { z.brolly = false; z.brollyIn = 1e9; }
  s.folk.push(z);
  return z;
}
function hang(s, med, x = 0, y = 60, options) {
  const p = throwPack(s, med, options);
  Object.assign(p, { x, y, vx: 0, vy: 0, a: 0, va: 0 });
  return p;
}
const wait = (s, seconds) => { for (let t = 0; t < seconds; t += 1 / 60) step(s, 1 / 60); };
const saw = (s, type) => s.events.filter((e) => e.type === type);

test('a swipe along the spine pops the whole pack, a swipe across pops part of it', () => {
  const s = quiet();
  hang(s, 'nozombitol');
  assert.equal(swipe(s, 1, -25, 60, 25, 60), 8);
  assert.equal(saw(s, 'course')[0].oneStroke, true);
  assert.equal(s.takings, RULES.oneStroke);

  const t = quiet();
  hang(t, 'nozombitol');
  const some = swipe(t, 1, 3.5, 40, 3.5, 80);
  assert.ok(some >= 2 && some < 8, `popped ${some}`);
  swipe(t, 2, -25, 60, 25, 60);
  assert.equal(saw(t, 'course')[0].oneStroke, false, 'two swipes is not one');
  assert.equal(t.takings, RULES.course);
});

test('a tap pops the blister under it', () => {
  const s = quiet();
  const p = hang(s, 'shufflease');
  const at = blisterAt(p, 0);
  assert.equal(swipe(s, 1, at.x, at.y, at.x, at.y), 1);
});

test('one swipe runs dry, so scribbling without lifting gets nowhere', () => {
  const s = quiet();
  for (let i = 0; i < 4; i++) swipe(s, 1, -30, 100, 30, 100);
  hang(s, 'nozombitol');
  assert.equal(swipe(s, 1, -25, 60, 25, 60), 0);
  assert.equal(swipe(s, 2, -25, 60, 25, 60), 8);
});

test('tablets go the way the swipe went', () => {
  const landed = (from, to) => {
    const s = quiet();
    hang(s, 'nozombitol');
    swipe(s, 1, from, 60, to, 60);
    wait(s, 2);
    return s.tablets.reduce((n, t) => n + t.x, 0) / s.tablets.length;
  };
  assert.ok(landed(-25, 25) > 5);
  assert.ok(landed(25, -25) < -5);
});

test('tablets cure a zombie, who comes to the stall and pays', () => {
  const s = quiet();
  add(s, 'shuffler', 24);
  hang(s, 'nozombitol', 22);
  swipe(s, 1, 22, 40, 22, 80);
  wait(s, 6);
  assert.equal(s.cures, 1);
  assert.equal(saw(s, 'cure')[0].caught, true);
  assert.ok(saw(s, 'sale')[0].amount >= ZOMBIES.shuffler.spend);
  assert.equal(s.folk.length, 0);
});

test('tablets on the ground last five seconds, or fifteen with the sample', () => {
  for (const [level, seconds] of [[0, 5], [1, 15]]) {
    const s = quiet();
    s.samples.floor = level;
    s.tablets.push({ id: 1, med: 'nozombitol', x: 0, y: WORLD.ground + 1, vx: 0, vy: 0, age: 0, floor: false });
    wait(s, seconds - 0.5);
    assert.equal(s.tablets.length, 1);
    wait(s, 1);
    assert.equal(s.tablets.length, 0);
  }
});

test('touching a toad costs the streak and a hand wash, and the toad is fine', () => {
  const s = quiet();
  s.combo = 9;
  s.toads.push({ id: 1, state: 'leap', x: 0, y: 60, vx: 0, vy: 0, dir: 1 });
  hang(s, 'nozombitol');
  assert.equal(swipe(s, 1, -25, 60, 25, 60), 0, 'no tablets from a toady hand');
  assert.equal(s.combo, 0);
  assert.equal(swipe(s, 2, -25, 60, 25, 60), 0, 'still washing');
  assert.equal(s.toads[0].state, 'puffed');
  wait(s, RULES.washSeconds + 0.1);
  hang(s, 'nozombitol');
  assert.equal(swipe(s, 3, -25, 60, 25, 60), 8);
});

test('a sitting toad eats what is on the ground', () => {
  const s = quiet();
  s.toads.push({ id: 1, state: 'sit', wait: 2.6, x: 10, y: WORLD.ground + 6, vx: 0, vy: 0, dir: 1 });
  for (const x of [5, 12]) s.tablets.push({ id: x, med: 'nozombitol', x, y: WORLD.ground + 2, vx: 0, vy: 0, age: 0, floor: true });
  wait(s, 2);
  assert.equal(s.tablets.length, 0);
  assert.equal(saw(s, 'gulp').length, 2);
});

test('a bin chicken robs the till unless it is shooed', () => {
  const visit = (shoo) => {
    const s = quiet();
    s.till = 100;
    s.birds.push({ id: 1, side: 1, t: 0, high: 50, x: 0, y: 0, state: 'in' });
    wait(s, 2);
    if (shoo) swipe(s, 1, s.birds[0].x - 5, s.birds[0].y, s.birds[0].x + 5, s.birds[0].y);
    wait(s, 5);
    assert.equal(s.birds.length, 0);
    return s.till;
  };
  assert.equal(visit(true), 100);
  assert.equal(visit(false), 100 - ZOMBIES.ibis.steals);
});

test('the umbrella stops falling medicine', () => {
  const rain = (brolly) => {
    const s = quiet();
    const z = add(s, 'bodycorp', 24);
    z.brolly = brolly;
    s.tablets.push({ id: 1, med: 'nozombitol', x: 24, y: 80, vx: 0, vy: 0, age: 0, floor: false });
    wait(s, 1.1);
    return z.maxDoses - z.doses;
  };
  assert.equal(rain(false), 1);
  assert.equal(rain(true), 0);
});

test('the golden capsule doses everyone, and comes back if missed', () => {
  const s = quiet();
  const crowd = [add(s, 'shuffler', 20), add(s, 'tradie', -20)];
  s.charge = 1; s.throwIn = 0;
  step(s, 1 / 60);
  assert.equal(s.packs[0].med, 'resurrectalol');
  wait(s, 4);
  assert.ok(s.charge > 0.5 && s.charge < 1);
  hang(s, 'resurrectalol');
  swipe(s, 1, -10, 60, 10, 60);
  assert.ok(crowd.every((z) => z.kind === 'customer'));
  assert.equal(s.charge < 0.2, true);
});

test('raids empty the shelves, then the stall closes', () => {
  const s = quiet();
  for (let i = 0; i < RULES.shelves; i++) add(s, 'shuffler', 12).y = 1;
  step(s, 1 / 60);
  assert.equal(s.shelves, 0);
  assert.equal(s.phase, 'closed');
});

test('free samples: three different ones, one each, restock when hurt', () => {
  const s = quiet();
  s.shelves = 3;
  s.queue = [];
  step(s, 1 / 60);
  assert.equal(s.phase, 'samples');
  assert.equal(new Set(s.offer).size, 3);
  assert.ok(s.offer.includes('restock'));
  const others = s.offer.filter((k) => k !== 'restock');
  assert.equal(takeSample(s, 'restock'), true);
  assert.equal(s.shelves, 4);
  assert.equal(takeSample(s, others[0]), false, 'only one');
});

test('every session uses real zombies and medicines, and has its files', () => {
  const world = JSON.parse(readFileSync(new URL('../data/world.json', import.meta.url)));
  const audio = JSON.parse(readFileSync(new URL('../assets/audio/audio.json', import.meta.url)));
  for (const plan of [...SESSIONS, sessionPlan(SESSIONS.length + 3)]) {
    for (const type of Object.keys(plan.send)) assert.ok(type === 'toad' || ZOMBIES[type], type);
    for (const med of Object.keys(plan.crate)) assert.ok(MEDS[med] && world.medicines.some((m) => m.id === med), med);
  }
  for (const name of ['pop', 'foil', 'toad', 'croak', 'shoo', 'swipe-calm', 'swipe-frantic']) {
    assert.ok(existsSync(new URL(`../assets/audio/${audio[name].file}`, import.meta.url)), name);
  }
  assert.ok(Object.keys(SAMPLES).length > 5);
});

test('skill pays, and scribbling does not', () => {
  const average = (who) => {
    let n = 0;
    for (let i = 1; i <= 8; i++) { const run = play(who, i); n += run.session + (run.won ? 1 : 0); }
    return n / 8;
  };
  const sharp = average(PLAYERS.sharp), sleepy = average(PLAYERS.sleepy), scribble = average('scribble');
  assert.ok(sharp > 8, `sharp ${sharp}`);
  assert.ok(sleepy > 3 && sleepy < 7.5, `sleepy ${sleepy}`);
  assert.ok(scribble < 7, `scribble ${scribble}`);
});

test('a wide screen is no easier or harder to finish', () => {
  for (const width of [90, 250]) assert.ok(play(PLAYERS.sharp, 2, width).session >= 6);
  // A slow player on a computer used to get two sessions further than on a phone.
  const reach = (width) => { let n = 0; for (let i = 1; i <= 12; i++) n += play(PLAYERS.sleepy, i, width).session; return n / 12; };
  assert.ok(Math.abs(reach(284) - reach(74)) < 1.3, `${reach(284)} against ${reach(74)}`);
});

test('a golden capsule still in the air when the session ends is kept', () => {
  const s = quiet();
  hang(s, 'resurrectalol');
  s.queue = [];
  step(s, 1 / 60);
  assert.equal(s.phase, 'samples');
  assert.equal(s.charge, 1);
});

test('there is always a sample to take, even once he has the lot', () => {
  const s = quiet();
  for (const [key, u] of Object.entries(SAMPLES)) if (key !== 'restock') s.samples[key] = u.max;
  s.queue = [];
  step(s, 1 / 60);
  assert.equal(s.offer.length, 1);
  assert.equal(takeSample(s, s.offer[0]), true);
  assert.equal(s.shelves, RULES.shelves);
});

test('Maximum Daily Dose cures everyone on screen, but only dents a boss', () => {
  for (const strength of [0, 3]) {
    const s = quiet();
    s.samples.strength = strength;
    const crowd = [add(s, 'shuffler', 20), add(s, 'tradie', -20)], hidden = add(s, 'jogger', 30);
    hidden.y = -0.2;
    const boss = add(s, 'bodycorp', 24);
    boss.brolly = true;
    assert.equal(legend(s), true);
    assert.ok(crowd.every((z) => z.kind === 'customer' && z.pays > 0));
    assert.equal(hidden.kind, 'zombie');
    assert.equal(s.combo, 2);
    assert.ok(Math.abs(boss.doses - (boss.maxDoses - Math.ceil(boss.maxDoses * 0.4))) < 1e-9);
    assert.equal(boss.brolly, false);
    s.phase = 'samples';
    assert.equal(legend(s), false);
  }
});

/** Move a mouse along some legs, [x, y, milliseconds to get there], with no button held. */
function wave(s, legs) {
  let stroke = 0, x = legs[0][0], y = legs[0][1], t = 1000;
  const blade = createBlade({ begin: () => ++stroke, cut: (n, a, b) => swipe(s, n, a.x, a.y, b.x, b.y, { light: true }), end() {} });
  blade.move(x, y, t);
  for (const [toX, toY, ms] of legs.slice(1)) {
    const steps = Math.max(1, Math.round(ms / 8)), fromX = x, fromY = y;
    for (let i = 1; i <= steps; i++) { t += 8; x = fromX + (toX - fromX) * (i / steps); y = fromY + (toY - fromY) * (i / steps); blade.move(x, y, t); }
  }
  return { stroke, blade, t };
}

test('a mouse flick pops a pack with no button held, and a slow move does not', () => {
  const s = quiet(); hang(s, 'nozombitol');
  wave(s, [[-25, 60], [25, 60, 1500]]);
  assert.equal(s.popped, 0);
  wave(s, [[-25, 60], [25, 60, 140]]);
  assert.equal(s.popped, 8); assert.equal(s.oneStrokes, 1);
});

test('stopping ends a flick, so the next one is a new swipe', () => {
  const s = quiet(), hand = wave(s, [[-25, 60], [25, 60, 140], [25, 60, 100], [-25, 60, 140]]);
  assert.equal(hand.stroke, 2);
  hand.blade.rest(hand.t + 40); assert.ok(hand.blade.cutting);
  hand.blade.rest(hand.t + 200); assert.ok(!hand.blade.cutting);
});

test('a mouse on its way to a pack passes over toads and does not run dry', () => {
  const toad = (s, x) => s.toads.push({ id: s.nextId++, state: 'leap', x, y: 60, vx: 0, vy: 0, dir: 1 });
  const s = quiet(256); hang(s, 'nozombitol', 55); toad(s, -40);
  wave(s, [[-120, 60], [80, 60, 400]]);
  assert.equal(s.licked, 0); assert.equal(s.popped, 8);
  const t = quiet(256); hang(t, 'nozombitol', 0); toad(t, 40);
  wave(t, [[-30, 60], [60, 60, 250]]);
  assert.equal(t.licked, 1, 'but a swipe that has popped something still counts');
});

test('packs come down within reach on a wide screen', () => {
  const s = quiet(256);
  for (let i = 0; i < 60; i++) {
    const p = throwPack(s, 'nozombitol', { to: i % 2 ? 120 : -120 }), top = -p.vy / RULES.gravity;
    assert.ok(Math.abs(p.x + p.vx * top * 1.45) <= RULES.spread + 0.01);
  }
});
