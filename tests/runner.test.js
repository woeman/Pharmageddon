import test from 'node:test';
import assert from 'node:assert/strict';
import { ROUTES, ENDLESS, RULES, FOLK, STOPS, TERMINI, fareBonus } from '../src/modes/runner/config.js';
import { ROWS, createRun, step, change, jump, kneel, goExpress, along, nextStop, legend } from '../src/modes/runner/sim.js';
import { openProgress } from '../src/modes/runner/progress.js';
import { staff } from '../src/shared/progress.js';
import { ZOMBIES } from '../src/shared/zombies.js';
import { play, SKILLS } from '../tools/runner.js';
import { seeded } from '../src/town/layout.js';

const D = 1 / 60;
/** An empty road, already up to speed, to put things on. */
function empty(more = {}) {
  const s = createRun(ROUTES[0], { rng: seeded(3), ...more });
  s.folk = []; s.things = []; s.clock = 60; s.speed = 12;
  return s;
}
const put = (s, kind, lanes, more = {}) => { const t = { id: ++s.id, kind, z: s.z + 8, lanes, how: 'over', long: 0, v: 0, ...more }; s.things.push(t); return t; };
const wait = (s, ahead, who = 'commuter', lane = 0, more = {}) => { const f = { id: ++s.id, who, type: FOLK[who].type, z: s.z + ahead, lane, x: lane * RULES.lane, walk: 0, needs: FOLK[who].needs ?? 0, turn: 9, state: 'sick', ...more }; s.folk.push(f); return f; };
function run(s, secs, each = () => {}) { const heard = []; for (let t = 0; t < secs; t += D) { each(s); step(s, D); heard.push(...s.events.splice(0)); } return heard; }
const load = (s, n) => { for (let i = 0; i < n; i++) s.line.push({ id: 5000 + i, who: 'commuter', type: 'shuffler', spend: 12 }); };

test('routes only use people, rows and places that exist', () => {
  for (const r of ROUTES) {
    for (const f of r.folk) assert.ok(ZOMBIES[FOLK[f].type], f);
    for (const leg of r.legs) for (const kind of [...Object.keys(leg.rows), ...(leg.first ?? []), ...(leg.last ?? [])]) assert.ok(ROWS[kind], kind);
  }
  assert.equal(TERMINI.length, ROUTES.length);
  assert.equal(new Set(STOPS).size, STOPS.length);
});

test('running into a zombie cures them and they join the line', () => {
  const s = empty(); wait(s, 6); wait(s, 7, 'tourist', 1);
  const heard = run(s, 1);
  assert.equal(s.cures, 1); assert.equal(s.line.length, 1);
  assert.ok(heard.some((e) => e.type === 'cure'));
});

test('low things are jumped, high things are knelt under, and neither the other way round', () => {
  for (const [how, move, hits] of [['over', jump, 0], ['over', kneel, 1], ['over', null, 1], ['under', kneel, 0], ['under', null, 1], ['under', jump, 1]]) {
    const s = empty(), t = put(s, how === 'over' ? 'cones' : 'boom', [0], { how });
    run(s, 1.2, () => { if (move && !t.tried && t.z - s.z < 3) { t.tried = true; move(s); } });
    assert.equal(s.crashes, hits, `${how} ${move?.name}`);
  }
});

test('a jump pressed just before he lands happens as he lands, and an old one is forgotten', () => {
  const jumps = (when) => { const s = empty(); jump(s); let asked = false; return run(s, 1.3, () => { if (!asked && s.vy < 0 && s.y < when) { asked = true; jump(s); } }).filter((e) => e.type === 'jump').length; };
  assert.equal(jumps(0.4), 2); assert.equal(jumps(1.29), 1);
  const s = empty(); jump(s); let asked = false;
  run(s, 1, () => { if (!asked && s.vy < 0 && s.y < 0.4) { asked = true; jump(s); kneel(s); } });
  assert.equal(s.y, 0, 'kneeling instead calls it off');
});

test('a crash costs time, speed and some of the line, and never touches him twice at once', () => {
  const s = empty(); load(s, 12); s.gear = 3;
  put(s, 'cones', [0]); put(s, 'cones', [0], { z: s.z + 10 });
  const clock = s.clock; run(s, 1);
  assert.equal(s.crashes, 1); assert.equal(s.line.length, 8); assert.equal(s.gear, 0);
  assert.ok(clock - s.clock > 1 + RULES.late - 0.1);
});

test('an open bus is run through and a shut one is not', () => {
  const s = empty(), bus = put(s, 'bus', [0], { how: 'around', long: 11, open: true });
  wait(s, 12, 'commuter', 0, { seat: 0.78, bus: bus.id }); wait(s, 14, 'commuter', 0, { seat: -0.78, bus: bus.id });
  let tried = 0;
  const heard = run(s, 2.2, () => { if (s.inside && !tried++) assert.equal(change(s, 1), false); });
  assert.equal(s.crashes, 0); assert.equal(s.cures, 2); assert.equal(s.lane, 0); assert.ok(tried);
  assert.ok(heard.some((e) => e.type === 'enter') && heard.some((e) => e.type === 'burst'));
  const shut = empty(); put(shut, 'bus', [0], { how: 'around', long: 11 }); run(shut, 1);
  assert.equal(shut.crashes, 1); assert.notEqual(shut.lane, 0);
});

test('he cannot change lanes into the side of a bus', () => {
  const s = empty(); put(s, 'bus', [1], { how: 'around', long: 11, z: s.z - 3 });
  assert.equal(change(s, 1), false); assert.equal(s.lane, 0); assert.equal(change(s, -1), true);
});

test('pulling in at a stop pays the line, kneeling tips, and driving past does neither', () => {
  const visit = (lane, kneels) => {
    const s = empty(), stop = nextStop(s); load(s, 10); s.z = stop.z - RULES.platform - 10; s.lane = lane; s.x = lane * RULES.lane;
    run(s, 2.6, () => { if (kneels && stop.called) kneel(s); });
    return [s, stop];
  };
  const fare = Math.round(120 * RULES.fare * fareBonus(10));
  const [a] = visit(-1, false); assert.equal(a.till, fare); assert.equal(a.line.length, 0); assert.equal(a.called, 1);
  const [b] = visit(-1, true); assert.equal(b.till, fare + Math.round(fare * RULES.tip));
  const [c] = visit(0, false); assert.equal(c.till, 0); assert.equal(c.line.length, 10); assert.equal(c.skipped, 1);
  assert.ok(c.clock > 60, 'the next leg gives its time either way');
});

test('a longer line is worth more than the same people in two halves', () => {
  assert.ok(20 * fareBonus(20) > 2 * 10 * fareBonus(10));
  assert.equal(fareBonus(500), fareBonus(RULES.headMost));
});

test('the big fella needs five aboard', () => {
  const few = empty(); load(few, 4); wait(few, 6, 'forward'); run(few, 1); assert.equal(few.crashes, 1); assert.equal(few.cures, 0);
  const enough = empty(); load(enough, 5); wait(enough, 6, 'forward'); run(enough, 1); assert.equal(enough.crashes, 0); assert.equal(enough.line.length, 6);
});

test('a fare evader is shaken off by two quick lane changes, or reaches him', () => {
  const s = empty(); load(s, 8); put(s, 'evader', [], { how: 'none', z: s.z + 1 }); run(s, 0.4); assert.ok(s.evader);
  change(s, 1); run(s, 0.3); change(s, -1);
  assert.equal(s.evader, null); assert.equal(s.till, RULES.penalty); assert.equal(s.line.length, 9);
  const slow = empty(); load(slow, 8); put(slow, 'evader', [], { how: 'none', z: slow.z + 1 }); run(slow, 5); assert.equal(slow.crashes, 1);
});

test('express smashes through, sweeps every lane and stops the clock', () => {
  const s = empty(); s.charge = 1; assert.ok(goExpress(s));
  put(s, 'bus', [0], { how: 'around', long: 11 }); wait(s, 10, 'commuter', -1); wait(s, 10, 'commuter', 1);
  const clock = s.clock; run(s, 2);
  assert.equal(s.crashes, 0); assert.equal(s.cures, 2); assert.equal(s.clock, clock);
  run(s, 5); assert.equal(s.express, 0); assert.ok(s.clock < clock);
});

test('the line goes exactly where he went', () => {
  const s = empty(); run(s, 0.5); change(s, 1); const from = s.z; run(s, 1);
  assert.ok(Math.abs(along(s, 0).x - RULES.lane) < 0.01);
  assert.ok(Math.abs(along(s, s.z - from).x) < 0.3);
});

test('running out of time ends the service', () => {
  const s = empty(); s.clock = 0.5; const heard = run(s, 1);
  assert.equal(s.phase, 'lost'); assert.ok(heard.some((e) => e.type === 'lost'));
});

test('no row ever blocks all three lanes with things he cannot get past', () => {
  for (const route of ROUTES) for (let seed = 0; seed < 12; seed++) {
    const s = createRun(route, { rng: seeded(seed) }); s.mercy = 1e9; s.clock = 1e9; const all = new Set(s.things);
    while (s.phase === 'run') { s.clock = 1e9; s.mercy = 9; step(s, 1 / 30); s.things.forEach((t) => all.add(t)); }
    const shut = [...all].filter((t) => t.how === 'around' && !t.open && !t.oncoming);
    for (const t of shut) { const lanes = new Set(shut.filter((o) => o.z < t.z + t.long + 1 && o.z + o.long > t.z - 1).flatMap((o) => o.lanes)); assert.ok(lanes.size < 3, `${route.id} seed ${seed}`); }
  }
});

test('a sharp player finishes every route and a new one is not shut out', () => {
  for (const route of ROUTES) {
    const wins = (skill) => Array.from({ length: 10 }, (_, i) => play(route, skill, i * 31 + 7).phase === 'won').filter(Boolean).length;
    assert.ok(wins(SKILLS.sharp) >= 8, `${route.id} sharp`); assert.ok(wins(SKILLS.new) >= 3, `${route.id} new`);
  }
});

test('the last bus does end', () => {
  const s = play(ENDLESS, SKILLS.fair, 5, {}, 1500);
  assert.equal(s.phase, 'lost'); assert.ok(s.passed >= 4);
});

test('a damaged save is tidied, not believed', () => {
  const p = openProgress({ getItem: () => '{"routes":{"r1":"x","r2":-3,"r3":9},"depot":{"shoes":"x","rope":77},"best":"lots"}', setItem() {} });
  assert.deepEqual([p.route('r1'), p.route('r2'), p.route('r3'), p.depot.shoes, p.depot.rope, p.best], [0, 0, 2, undefined, 3, 0]);
  assert.ok(Number.isFinite(createRun(ROUTES[0], { depot: p.depot }).clock));
});

test('progress is kept and Gus joins the staff', () => {
  const saved = {}, storage = { getItem: (k) => saved[k] ?? null, setItem: (k, v) => { saved[k] = v; } }, p = openProgress(storage);
  assert.ok(!p.open(ROUTES, 1)); p.clear('r1', true); p.clear('r1', false); p.hireGus(); p.buy('shoes'); p.best = 7; p.best = 3;
  const again = openProgress(storage);
  assert.deepEqual([again.route('r1'), again.open(ROUTES, 1), again.gus, again.depot.shoes, again.best], [2, true, true, 1, 7]);
  assert.deepEqual(staff(storage), ['Gus']);
  const withGus = createRun(ROUTES[1], { gus: true, rng: seeded(1) }), without = createRun(ROUTES[1], { rng: seeded(1) });
  assert.ok(Math.abs(withGus.clock - without.clock - 3) < 1e-9);
});

test('Maximum Daily Dose puts everyone in sight aboard, but the big fella still has to be met', () => {
  const s = empty(); load(s, 8); s.evader = { i: 5 };
  for (let i = 0; i < 6; i++) wait(s, 5 + i * 9, 'commuter', (i % 3) - 1);
  const far = wait(s, 80), big = wait(s, 30, 'forward');
  assert.equal(legend(s), true);
  assert.equal(s.cures, 7); assert.equal(s.line.length, 15); assert.equal(s.evader, null);
  assert.equal(far.state, 'sick'); assert.equal(big.state, 'sick'); assert.equal(big.needs, 3);
  assert.equal(s.phase, 'run'); assert.ok(nextStop(s), 'the stop is still ahead');
  s.phase = 'won'; assert.equal(legend(s), false);
});
