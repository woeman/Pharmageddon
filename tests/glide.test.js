import test from 'node:test';
import assert from 'node:assert/strict';
import { ROUNDS, ENDLESS, RULES, FOLK, SHOP, viewBonus } from '../src/modes/glide/config.js';
import { PLACE, createRun, step, glide, height, slope, speed, goFold, legend, reach } from '../src/modes/glide/sim.js';
import { openProgress } from '../src/modes/glide/progress.js';
import { heroStage, staff } from '../src/shared/progress.js';
import { pageFor } from '../src/shared/modes.js';
import { ZOMBIES } from '../src/shared/zombies.js';
import { play, SKILLS } from '../tools/glide.js';
import { seeded } from '../src/town/layout.js';

const D = 1 / 120;
/** A flight with nobody about. */
function empty(more = {}, route = ROUNDS[0]) {
  const s = createRun(route, { rng: seeded(3), ...more });
  s.folk = []; s.tablets = []; s.barbies = []; s.maggies = []; s.storm = -1e6;
  s.queue = Array(400).fill('tablets');
  return s;
}
const put = (s, who, x, y) => { const f = { id: ++s.id, who, type: FOLK[who].type, pose: FOLK[who].pose, x, y: y ?? height(s, x), walk: 0, heft: FOLK[who].heft ?? 1, needs: FOLK[who].needs ?? 0, state: 'sick', seed: 0.5 }; s.folk.push(f); return f; };
const load = (s, n) => { for (let i = 0; i < n; i++) { const x = s.x - 1 - i * RULES.link, y = s.y + 1; s.chain.push({ id: 5000 + i, who: 'lounger', type: 'shuffler', seed: 0, heft: 1, x, y, px: x, py: y, joined: 5 }); } };
function run(s, secs, each = () => {}) { const heard = []; for (let t = 0; t < secs && s.phase === 'run'; t += D) { each(s); step(s, D); s.storm = Math.min(s.storm, s.keepStorm ?? s.storm); heard.push(...s.events.splice(0)); } return heard; }
const memory = (start = {}) => { const m = new Map(Object.entries(start)); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
const fly = (s, up = 12) => { s.y = height(s, s.x) + up; s.ground = false; s.air = 1; s.vx = 18; s.vy = 0; };

test('rounds only use people and things that exist', () => {
  for (const f of Object.values(FOLK)) assert.ok(ZOMBIES[f.type], f.type);
  for (const r of [...ROUNDS, ENDLESS]) for (const kind of [...Object.keys(r.mix), ...r.first]) assert.ok(PLACE[kind], kind);
  assert.equal(new Set(ROUNDS.map((r) => r.id)).size, ROUNDS.length);
  for (const u of Object.values(SHOP)) assert.equal(u.cost.length, u.max);
  assert.equal(pageFor('glide'), 'glide.html');
});

test('the hills are smooth, and he is never under them', () => {
  const s = createRun(ROUNDS[5], { rng: seeded(8) });
  for (let x = 0; x < 200; x += 0.5) {
    assert.ok(Math.abs(height(s, x + 0.01) - height(s, x)) < 0.03);
    assert.ok(Math.abs((height(s, x + 0.01) - height(s, x - 0.01)) / 0.02 - slope(s, x)) < 0.02);
  }
  run(s, 20, () => { s.tuck = slope(s, s.x) < 0; assert.ok(s.y >= height(s, s.x) - 1e-6); });
});

test('tucking in going down and letting go going up beats doing either all the time', () => {
  const go = (rule) => { const s = empty(); run(s, 25, () => { s.tuck = rule(s); }); return s.x; };
  const pumping = go((s) => slope(s, s.x + s.vx * 0.2) < -0.05), never = go(() => false), always = go(() => true);
  assert.ok(pumping > never * 1.15, `${pumping} ${never}`); assert.ok(pumping > always * 1.03, `${pumping} ${always}`);
});

test('he always gets over a hill, however slowly', () => {
  const s = empty(); s.vx = 1; const x = s.x; run(s, 10); assert.ok(s.x > x + 50);
});

test('the draught cures people, further off the faster he goes, and they join the chain', () => {
  const s = empty(); s.vx = 10; s.vy = 0; const slow = reach(s); s.vx = 30; assert.ok(reach(s) > slow + 1.5);
  const t = empty(); put(t, 'lounger', 8); const heard = run(t, 1.5, () => { t.tuck = true; });
  assert.equal(t.cures, 1); assert.equal(t.chain.length, 1); assert.ok(t.till > 0); assert.ok(heard.some((e) => e.type === 'cure'));
});

test('people in the chain pass medicine on to those he misses', () => {
  const s = empty(); fly(s, 25); load(s, 12);
  const tail = s.chain.at(-1), f = put(s, 'lounger', tail.x + 0.5, tail.y - 0.6);
  const heard = run(s, 0.05); assert.equal(f.state, 'chain'); assert.equal(heard.find((e) => e.type === 'cure').by, 'hand');
});

test('the chain holds together behind him', () => {
  const s = empty(); load(s, 20); run(s, 6, () => { s.tuck = slope(s, s.x) < 0; });
  assert.equal(s.chain.length + s.torn, 20);
  let ax = s.x - 0.9, ay = s.y + 0.7;
  for (const d of s.chain) { assert.ok(Math.hypot(d.x - ax, d.y - ay) < RULES.link * 2, 'nobody is miles away'); assert.ok(d.y >= height(s, d.x)); ax = d.x; ay = d.y; }
});

test('a hard landing crumples him and tears the chain, a clean one does neither', () => {
  const s = empty(); load(s, 10); s.x = 10; s.y = height(s, 24) + 3; s.vx = 18; s.vy = -30; s.x = 22; s.ground = false; s.air = 1; // straight into an upslope
  const heard = run(s, 0.4); assert.equal(s.crumples, 1); assert.equal(s.torn, 4); assert.ok(heard.some((e) => e.type === 'torn'));
  const t = empty(); load(t, 10); t.x = 4; t.y = height(t, 4) + 1; const m = slope(t, 6); t.vx = 18; t.vy = 18 * m - 1; t.ground = false; t.air = 1;
  const till = t.till; run(t, 0.6); assert.equal(t.crisps, 1); assert.equal(t.torn, 0); assert.equal(t.till, till + RULES.crispPays);
});

test('the Paddington brace and double stitching both save people', () => {
  const crash = (more) => { const s = empty(more); load(s, 10); s.x = 22; s.y = height(s, 24) + 3; s.vx = 18; s.vy = -30; s.ground = false; s.air = 1; run(s, 0.4); return s.torn; };
  assert.equal(crash({ perks: { braces: 1 } }), 0); assert.ok(crash({ shop: { stitching: 2 } }) < crash({}));
});

test('everyone in the chain pays again at every suburb, and long chains pay more each', () => {
  const pass = (n) => { const s = empty(); s.x = s.legs - 0.5; s.y = height(s, s.x); load(s, n); s.storm = s.x; const till = s.till; run(s, 0.1); assert.equal(s.suburb, 1); return s.till - till; };
  const [none, ten, twenty] = [0, 10, 20].map(pass);
  assert.ok(none < 2); assert.ok(twenty > ten * 2); assert.equal(viewBonus(500), viewBonus(RULES.headMost));
});

test('a barbecue lifts an open coat and not a tucked one', () => {
  const rise = (tuck) => { const s = empty(); fly(s, 4); s.vx = 8; s.barbies.push({ x: s.x + 2, y: height(s, s.x) }); s.tuck = tuck; run(s, 0.5); return s.vy; };
  assert.ok(rise(false) > 5); assert.ok(rise(true) < 0);
});

test('a magpie swoops an open coat, and misses one that is tucked', () => {
  const swoop = (tuck) => { const s = empty(); fly(s, 40); load(s, 8); s.maggies.push({ id: 1, x: s.x + 5, y: s.y, tree: s.x + 5, state: 'perched', t: 0 }); run(s, RULES.maggieWarns + 0.1, () => { s.tuck = tuck && s.maggies[0]?.t < 0.3; }); return s.chain.length; };
  assert.equal(swoop(false), 5); assert.equal(swoop(true), 8);
});

test('a front rower only shifts for somebody quick', () => {
  const hit = (v) => { const s = empty(); s.x = 6; s.y = height(s, 6); s.vx = v; s.vy = v * slope(s, 6); put(s, 'forward', 9); run(s, 0.15); return s.cures; };
  assert.equal(hit(9), 0); assert.equal(hit(24), 1);
});

test('folding needs a full charge, flies level and cures widely', () => {
  const s = empty(); assert.equal(goFold(s), false); s.charge = 1; put(s, 'lounger', 60); assert.equal(goFold(s), true); assert.equal(goFold(s), false);
  let low = 99; run(s, RULES.foldTime - 0.1, () => { if (s.fold < RULES.foldTime - 0.6) low = Math.min(low, s.y - height(s, s.x)); });
  assert.ok(low > 0.4); assert.equal(s.cures, 1); assert.ok(s.x > 110);
});

test('rain soaks him, dry air dries him, and soggy is the end of it', () => {
  const s = empty(); s.storm = s.x + 500; run(s, 2); assert.ok(s.wet > 0.2); const wet = s.wet; s.storm = -1e6; s.route = { ...s.route, storm: 0 }; s.wet = wet;
  const dry = empty(); dry.wet = 0.5; run(dry, 2); assert.ok(dry.wet < 0.35);
  const t = empty(); t.storm = 1e6; run(t, 9); assert.equal(t.phase, 'lost');
  const waxed = empty({ shop: { wax: 3 } }); waxed.storm = 1e6; run(waxed, 7); assert.equal(waxed.phase, 'run');
});

test('the retreat comes down after three visits, and Juno turns up until she is caught', () => {
  const s = empty({}, ROUNDS[7]); s.queue = Array(400).fill('tablets');
  for (let i = 0; i < 3; i++) { s.retreat.flee = 0; s.retreat.x = s.x; s.retreat.y = s.y + 1; step(s, D); }
  assert.equal(s.retreat.left, 0); assert.equal(s.phase, 'won');
  let met = 0; const r = ROUNDS.find((x) => x.juno), t = createRun(r, { rng: seeded(2) });
  for (let i = 0; i < 120 * 60 && t.phase === 'run'; i++) { step(t, D); t.wet = 0; t.storm = -1e6; for (const f of t.folk) if (f.who === 'juno' && !f.seen) { f.seen = true; met++; } t.events.length = 0; }
  assert.ok(met > 1);
});

test('skill pays: a sharp player finishes, a man who never tucks in does not', () => {
  assert.equal(play(ROUNDS[0], SKILLS.fair, 5).phase, 'won');
  assert.equal(play(ROUNDS[6], SKILLS.sharp, 5).phase, 'won');
  assert.equal(play(ROUNDS[2], SKILLS.never, 5).phase, 'lost');
  assert.equal(play(ROUNDS[6], SKILLS.always, 5).phase, 'lost');
  assert.ok(speed(play(ROUNDS[0], SKILLS.sharp, 6)) > 0);
});

test('stamps add up over several goes, and Juno joins the staff', () => {
  const box = memory(), p = openProgress(box);
  assert.equal(p.open(ROUNDS, 1), false); p.deliver('g1', { dry: true, whole: false }); p.deliver('g1', { dry: false, whole: true });
  assert.deepEqual(openProgress(box).round('g1'), { dry: true, whole: true }); assert.equal(p.open(ROUNDS, 1), true);
  p.hireJuno(); assert.deepEqual(staff(box), ['Juno']); assert.equal(heroStage(box), 1);
  assert.equal(openProgress(memory({ 'pharmageddon.glide.v1': '{oops' })).round('g1'), null);
});

test('Maximum Daily Dose cures everyone in sight and holds off the storm, but wins nothing by itself', () => {
  const s = empty(); put(s, 'lounger', 30); put(s, 'forward', 45); put(s, 'lounger', 90); s.storm = -50;
  assert.ok(legend(s));
  assert.equal(s.cures, 2); assert.equal(s.chain.length, 2); assert.equal(s.storm, -110); assert.equal(s.phase, 'run');
  run(s, 1); for (const d of s.chain) assert.ok(Math.hypot(d.x - s.x, d.y - s.y) < 6, 'they are reeled in');

  const t = empty({}, ROUNDS[7]); t.retreat.x = t.x + 20;
  legend(t); assert.equal(t.retreat.left, 2); assert.equal(t.phase, 'run');
  t.retreat.left = 1; t.retreat.flee = 0; t.retreat.x = t.x + 20;
  legend(t); assert.equal(t.retreat.left, 1); assert.equal(t.phase, 'run');
  t.phase = 'won'; assert.equal(legend(t), false);
});

test('spray starch softens a landing and lets him keep more speed in the air', () => {
  const crash = (shop) => { const s = empty({ shop }); load(s, 4); s.x = 22; s.y = height(s, 24) + 3; s.vx = 16; s.vy = -9; s.ground = false; s.air = 1; run(s, 0.4); return s.crumples; };
  assert.equal(crash({}), 1); assert.equal(crash({ starch: 3 }), 0);
  const sail = (shop) => { const s = empty({ shop }); fly(s, 30); run(s, 1); return s.vx; };
  assert.ok(sail({ starch: 3 }) > sail({}));
});

test('a damaged save cannot hand out rounds or alterations that do not exist', () => {
  const p = openProgress(memory({ 'pharmageddon.glide.v1': '{"rounds":{"g1":5,"g2":{"dry":true}},"shop":{"wax":99,"buttons":-4,"starch":"x","lining":2},"best":"far"}' }));
  assert.equal(p.round('g1'), null); assert.ok(p.round('g2')); assert.deepEqual(p.shop, { lining: 2 }); assert.equal(p.best, 0);
});
