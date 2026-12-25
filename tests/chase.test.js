import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createChase, step, steer, jump, slide, toss, decoy, legend, target, MOVES, panelX } from '../src/modes/chase/sim.js';
import { SCENES, ENDLESS, FOLK, FILLINGS, THINGS, RULES, SUBTITLES, stackBonus } from '../src/modes/chase/config.js';
import { ZOMBIES } from '../src/shared/zombies.js';
import { openProgress } from '../src/modes/chase/progress.js';
import { play, SKILLS } from '../tools/chase.js';
import { seeded } from '../src/town/layout.js';

const BARE = { id: 'test', speed: [10, 10], folk: ['scarf'], parts: [{ secs: 60, pace: 1, rows: { trail: 1 } }] };
/** An empty path with only these things on it, and no bird. */
function path(things = [], options = {}) {
  const s = createChase({ ...BARE, ...options.scene }, { rng: seeded(3), ...options });
  s.things = things.map((t, i) => ({ id: 1000 + i, x: 0, ...t }));
  return s;
}
const zombie = (z, x = 0, who = 'scarf') => ({ kind: 'folk', who, type: FOLK[who].type, x, z, phase: 0, state: 'zombie' });
function run(s, secs, each = () => {}) {
  const heard = [];
  for (let i = 0; i < secs * 60 && s.phase === 'run'; i++) { each(s); step(s, 1 / 60); heard.push(...s.events.splice(0)); }
  return heard;
}
const types = (heard) => heard.map((e) => e.type);

test('a good player can finish every scene, and a new one can finish the first three', () => {
  for (const scene of SCENES) {
    const won = [1, 2, 3, 4, 5, 6, 7, 8].filter((n) => play(scene, SKILLS.sharp, n * 31).phase === 'won').length;
    assert.ok(won >= 4, `${scene.id}: ${won} of 8`);
  }
  for (const scene of SCENES.slice(0, 3)) {
    const won = [1, 2, 3, 4, 5, 6, 7, 8].filter((n) => play(scene, SKILLS.new, n * 31).phase === 'won').length;
    assert.ok(won >= 6, `${scene.id}: ${won} of 8`);
  }
});

test("the director's cut goes on until he loses", () => {
  const s = play(ENDLESS, SKILLS.new, 5);
  assert.equal(s.phase, 'lost');
  assert.ok(s.run > 300);
});

test('everything in the scenes exists', () => {
  for (const scene of [...SCENES, ENDLESS]) for (const who of scene.folk) assert.ok(ZOMBIES[FOLK[who].type], who);
  for (const scene of SCENES) for (const move of scene.parts.flatMap((p) => p.face ?? [])) assert.ok(MOVES[move], move);
  for (const list of Object.values(SUBTITLES)) assert.ok(list.length);
});

test('fillings make the sandwich taller and sales bigger', () => {
  const s = path([{ kind: 'filling', what: 'egg', y: 0.5, z: 4 }]), before = s.layers;
  run(s, 1);
  assert.equal(s.layers, before + 1);
  assert.equal(s.stack.at(-1), 'egg');
  assert.equal(stackBonus(RULES.most), 2);

  const sale = (layers) => { const g = path([zombie(14)]); g.layers = layers; g.stack = Array(layers).fill('egg'); toss(g); run(g, 0.8); assert.equal(g.cures, 1); return g.till; };
  assert.ok(sale(10) > sale(2));
});

test('a bite costs a filling, cures the nearest zombie, and never hurts a customer', () => {
  const s = path([zombie(20, 1), zombie(12, -1)]), before = s.layers;
  assert.equal(target(s).z, 12);
  assert.ok(toss(s));
  assert.equal(s.layers, before - 1);
  assert.equal(target(s).z, 20); // the next bite goes to someone else
  run(s, 0.6);
  assert.equal(s.things.find((f) => f.id === 1001).state, 'cured');
  steer(s, -1);
  assert.ok(!types(run(s, 1)).includes('hurt') || s.cures === 1);
  const none = path([zombie(12)]);
  none.layers = 0; none.stack = [];
  assert.equal(toss(none), false);
});

test('he only loses once there is nothing left between the bread', () => {
  const s = path([zombie(6), zombie(30)]);
  s.layers = 1; s.stack = ['egg'];
  const heard = run(s, 4);
  assert.deepEqual(types(heard).filter((t) => t === 'hurt' || t === 'lost'), ['hurt', 'lost']);
  assert.equal(s.phase, 'lost');
});

test('what can be jumped, slid under and run round', () => {
  for (const [kind, thing] of Object.entries(THINGS)) {
    if (kind === 'gate') continue;
    const at = 9, hit = (act) => { const s = path([{ kind, z: at }]); let done = false; return types(run(s, 1.6, (g) => { if (!done && at - g.z < (thing.how === 'under' ? 1 : 1.8)) { done = true; act(g); } })).includes('hurt'); };
    assert.ok(hit(() => {}), `${kind} should trip him`);
    if (thing.how === 'over') assert.ok(!hit(jump), `${kind} can be jumped`);
    if (thing.how === 'under') assert.ok(!hit(slide), `${kind} can be slid under`);
    if (thing.how === 'around') { const s = path([{ kind, z: at }]); steer(s, s.half); assert.ok(!types(run(s, 1.6)).includes('hurt'), `${kind} can be run round`); }
  }
});

test('her beak misses whoever leaves the shadow once it stops', () => {
  const chase = (dodge) => { const s = path([], { scene: { peck: 1 } }); const heard = run(s, 4, (g) => { if (dodge && g.strike?.locked && !g.strike.landed) steer(g, g.strike.x + 2.4); }); return { s, heard }; };
  assert.ok(chase(true).s.dodged > 0);
  assert.equal(chase(true).s.pecked, 0);
  assert.ok(chase(false).s.pecked > 0);
});

test('only her beak opens a gate, and only through the timber', () => {
  for (const at of [0, 1, 2]) {
    const s = path([{ kind: 'gate', z: 30, timber: 1, open: -1 }]);
    const heard = types(run(s, 4, (g) => steer(g, panelX(g, at))));
    assert.equal(heard.includes(at === 1 ? 'smash' : 'clonk'), true);
    assert.equal(heard.includes('through'), at === 1);
    assert.equal(heard.includes('hurt'), at !== 1);
  }
});

test('close-ups: each attack has an answer, and the course waits', () => {
  const face = (move, act) => {
    const s = path([], { scene: { parts: [{ face: [move] }, { secs: 9, pace: 1, rows: { trail: 1 } }] } });
    s.things = [];
    let z = null;
    const heard = run(s, 8, (g) => { if (g.view === 'front') { z ??= g.z; assert.equal(g.z, z); if (g.face.move) act?.(g, g.face); } });
    return { s, hurt: types(heard).includes('hurt') };
  };
  const near = (move, f) => f.t > MOVES[move].at - 0.3 && f.t < MOVES[move].at;
  for (const [move, answer] of [['wingLow', jump], ['stomp', jump], ['wingHigh', slide]]) {
    assert.ok(face(move).hurt, move);
    assert.ok(!face(move, (g, f) => { if (near(move, f) && !g.y && !g.slide) answer(g); }).hurt, move);
  }
  assert.ok(face('peck').hurt);
  assert.ok(!face('peck', (g, f) => { if (f.t > MOVES.peck.lock) steer(g, f.x + (f.x > 0 ? -2.2 : 2.2)); }).hurt);
  assert.equal(face('gulp', (g) => toss(g)).s.fed, 1);
});

test('a decoy thrown while she lines up a gate still leaves the gate openable', () => {
  const s = path([{ kind: 'gate', z: 30, timber: 1, open: -1 }]); let thrown = false;
  const heard = types(run(s, 4, (g) => { steer(g, panelX(g, 1)); if (!thrown && g.strike) { g.charge = 1; thrown = decoy(g); } }));
  assert.ok(thrown && heard.includes('smash') && heard.includes('through'));
});

test('a decoy cures everyone close and sends her away', () => {
  const s = path([zombie(10), zombie(20), zombie(80)]);
  assert.equal(decoy(s), false);
  s.charge = 1;
  assert.ok(decoy(s));
  assert.equal(s.cures, 2);
  assert.ok(s.charge < 0.2); // spent, bar what those two cures put back
});

test('greaseproof wraps take a hit for him', () => {
  const s = path([zombie(5)], { perks: { braces: 1 } }), before = s.layers;
  assert.ok(types(run(s, 1)).includes('wrapped'));
  assert.equal(s.layers, before);
});

test('scenes open in order, and what is bought stays bought', () => {
  const box = new Map(), storage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v) };
  const p = openProgress(storage);
  assert.ok(p.open(SCENES, 0) && !p.open(SCENES, 1));
  p.clear('c1', false); p.buy('tongs'); p.best = 400; p.best = 90;
  const again = openProgress(storage);
  assert.ok(again.open(SCENES, 1));
  assert.equal(again.scene('c1'), 1);
  assert.equal(again.deli.tongs, 1);
  assert.equal(again.best, 400);
  box.set('pharmageddon.chase.v1', '{oops');
  assert.ok(openProgress(storage).open(SCENES, 0));
});

test('a damaged save is tidied, not believed', () => {
  const p = openProgress({ getItem: () => '{"scenes":{"c1":"x","c2":9},"deli":{"lunch":"9","tongs":-1},"best":null}', setItem() {} });
  assert.deepEqual([p.scene('c1'), p.scene('c2'), p.deli.lunch, p.deli.tongs, p.best], [0, 2, undefined, undefined, 0]);
  assert.equal(createChase(SCENES[0], { deli: p.deli }).layers, RULES.layers);
});

test('no scene is a gold mine next to the others', () => {
  const pay = SCENES.map((scene) => { const runs = Array.from({ length: 12 }, (_, i) => play(scene, SKILLS.fair, i * 31 + 7)); return runs.reduce((a, s) => a + s.till, 0) / runs.reduce((a, s) => a + s.time, 0); });
  pay.forEach((p, i) => { if (i) assert.ok(p < pay[i - 1] * 3 && p < 26, `${SCENES[i].id}: $${p.toFixed(1)} a second`); });
});

test('all his looks and everyone else are painted', () => {
  const need = ['back', 'front', 'legA', 'legB', 'lining'].flatMap((n) => [1, 2, 3, 4].map((k) => `hero-${k}-${n}`));
  for (const who of Object.keys(FOLK)) need.push(`zombie-${who}`, `cured-${who}`);
  for (const name of [...need, 'ibis-head', 'ibis-body', 'ibis-leg', 'poster']) assert.ok(existsSync(new URL(`../assets/chase/${name}.webp`, import.meta.url)), name);
  assert.ok(FILLINGS.length > 3);
});

test('Maximum Daily Dose cures the path ahead and puts her off, but a scene still runs its length', () => {
  const s = path([zombie(10), zombie(50), zombie(90)], { scene: { peck: 1 } });
  s.strike = { t: 0.5, x: 0 };
  assert.ok(legend(s));
  assert.equal(s.cures, 2);
  assert.equal(s.strike, null);
  assert.ok(!types(run(s, 5)).includes('shadow'));

  const gate = path([{ kind: 'gate', z: 30, timber: 1, open: -1 }]);
  let used = false;
  const heard = types(run(gate, 4, (g) => { steer(g, panelX(g, 1)); if (!used && g.strike) used = legend(g); }));
  assert.ok(used && heard.includes('smash') && heard.includes('through') && !heard.includes('hurt'));

  // The finale is won by getting through all of it, not by the strike
  const last = path([], { scene: { finale: true, parts: [{ face: ['peck', 'roar', 'roar'] }] } });
  used = false;
  const seen = types(run(last, 12, (g) => { if (!used && g.face?.move && g.face.t > 1) { used = legend(g); assert.equal(g.phase, 'run'); } }));
  assert.equal(seen.filter((t) => t === 'move').length, 3);
  assert.ok(!seen.includes('hurt') && seen.includes('fed'));
  assert.equal(last.phase, 'won');
  assert.equal(legend(last), false);
});
