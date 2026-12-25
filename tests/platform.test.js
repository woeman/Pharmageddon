import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SHEETS, FOLK, CAST, MEET, SHED, RULES, variation } from '../src/modes/platform/config.js';
import { AIR, STEEL, readMap, createSheet, step, holds, bubbleAt, marks, pay, legend } from '../src/modes/platform/sim.js';
import { openProgress } from '../src/modes/platform/progress.js';
import { climb, unpack, SKILLS } from '../tools/platform.js';
import { ZOMBIES } from '../src/shared/zombies.js';
import { staff } from '../src/shared/progress.js';

const DT = 1 / 60;
const tapes = JSON.parse(readFileSync(new URL('./platform-tapes.json', import.meta.url)));
const maps = (sheet) => sheet.revisions ?? [sheet.map];
const make = (map, more = {}) => createSheet({ id: 'test', map, ...more });
/** Hold some buttons for a while and collect everything that happened. */
function run(s, seconds, input = {}) {
  const heard = [];
  for (let t = 0; t < seconds; t += DT) { step(s, DT, input); heard.push(...s.events); s.events.length = 0; }
  return heard;
}
const slam = (s) => [...run(s, 0.05, { slam: true }), ...run(s, 1.2)];

test('every sheet is drawn properly, with three scripts and only people who exist', () => {
  for (const sheet of [...SHEETS, ...Array.from({ length: 12 }, (_, i) => variation(i))]) {
    let scripts = 0;
    for (const map of maps(sheet)) {
      const m = readMap(map);
      assert.ok(m.start && m.exit, `${sheet.id} start and title block`);
      assert.ok(map.every((row) => row.length === m.w), `${sheet.id} rows line up`);
      assert.ok(map.join('').split('').every((c) => '.=-#|~@XstIBabcd'.includes(c) || CAST[c]), `${sheet.id} letters`);
      for (const z of m.folk) if (!FOLK[z.type].awake) assert.ok(m.tiles[z.y * m.w + Math.floor(z.x)] !== AIR, `${sheet.id} ${z.type} at ${z.x},${z.y} has a floor`);
      for (let g = 1; g <= 4; g++) assert.equal(m.group.includes(g), m.folk.some((z) => z.group === g), `${sheet.id} group ${g}`);
      scripts += m.scripts.length;
    }
    assert.equal(scripts, 3, `${sheet.id} scripts`);
  }
  for (const type of Object.keys(FOLK)) assert.ok(ZOMBIES[type], type);
  for (const type of ['ibis', 'rubber', 'draughtsman', ...Object.keys(FOLK).filter((t) => t !== 'priya')]) assert.ok(MEET[type], type);
});

test('every sheet can be finished with every script', () => {
  for (const sheet of SHEETS) {
    const s = createSheet(sheet);
    for (const act of unpack(tapes[sheet.id])) for (let k = 0; k < act.n && s.phase === 'climbing'; k++) step(s, DT, act);
    assert.equal(s.phase, 'signed', sheet.id);
    assert.ok(s.scripts.every((p) => p.got), `${sheet.id} scripts`);
    assert.ok(s.cures >= s.total - 1, `${sheet.id} cured ${s.cures} of ${s.total}`);
  }
});

test('a new player gets up the first sheet', () => {
  assert.equal(climb(SHEETS[0], { ...SKILLS.new, seed: 7 }).s.phase, 'signed');
});

test('variations are the same every time and different from each other', () => {
  assert.deepEqual(variation(4), variation(4));
  assert.equal(new Set(Array.from({ length: 20 }, (_, i) => variation(i).map.join())).size, 20);
  assert.ok(variation(30).map.length > variation(0).map.length);
});

test('a slam rings joined steel and cures everyone asleep on it, and nobody across a gap', () => {
  const s = make(['..........', '.@.Z.Z..Z.', '=======.==', '..........']);
  const heard = slam(s);
  assert.equal(s.cures, 2); assert.equal(s.folk.at(-1).cured, false);
  const pays = heard.filter((e) => e.type === 'cured').map((e) => e.pay);
  assert.ok(pays[1] > pays[0], 'the second on one ring pays more');
});

test('the ring goes down columns, but timber stops it', () => {
  const joined = make(['.........', '.@.......', '=======..', '....|....', '....|.Z..', '..=======', '.........']);
  slam(joined); assert.equal(joined.cures, 1);
  const timber = make(['.........', '.@....Z..', '===---===', '.........']);
  slam(timber); assert.equal(timber.cures, 0);
});

test('a slam goes through timber and lands on what is below', () => {
  const s = make(['......', '......', '.@....', '-----.', '......', '......', '......', '======', '......']);
  const heard = slam(s);
  assert.ok(heard.some((e) => e.type === 'snap')); assert.equal(holds(s, 1, 3), false); assert.equal(s.hero.y, 7);
});

test('jumping straight after a slam goes higher', () => {
  const top = (first) => {
    const s = make([...Array(8).fill('.....'), '..@..', '=====', '.....']);
    if (first) { run(s, 0.05, { slam: true }); while (!s.hero.ground) run(s, DT); }
    let high = 99; for (let i = 0; i < 60; i++) { step(s, DT, { jump: true }); high = Math.min(high, s.hero.y); }
    return 9 - high;
  };
  assert.ok(top(false) > 3 && top(false) < 3.6); assert.ok(top(true) > 4.6);
});

test('dashed girders hold nobody up until the right person is cured', () => {
  const s = make(['..........', '.@.1......', '=====.aaa.', '..........']);
  assert.equal(holds(s, 7, 2), false);
  const heard = slam(s);
  assert.ok(heard.some((e) => e.type === 'approved')); assert.equal(holds(s, 7, 2), true); assert.equal(s.tiles[2 * s.w + 7], STEEL);
});

test('landing on a snore bubble throws him up and wakes the sleeper', () => {
  const s = make([...Array(9).fill('.......'), '.@..Z..', '=======', '.......']), z = s.folk[0];
  z.t = RULES.breath / 2 - 0.2; const b = bubbleAt(z);
  Object.assign(s.hero, { x: b.x, y: b.y - 2, ground: false, vy: 2 });
  let high = 99, bounced = false;
  for (let i = 0; i < 60; i++) { step(s, DT); bounced ||= s.events.some((e) => e.type === 'bounce'); s.events.length = 0; high = Math.min(high, s.hero.y); }
  assert.ok(bounced); assert.ok(high < 10 - 5); assert.notEqual(z.state, 'asleep');
});

test('the harness catches him until the clips run out', () => {
  const s = make(['.....', '@....', '=....', '.....']);
  const heard = run(s, 30, { x: 1 });
  assert.equal(s.phase, 'lost'); assert.equal(s.falls, RULES.clips + 1);
  assert.equal(heard.filter((e) => e.type === 'caught').length, RULES.clips + 1);
});

test('doing nothing loses nothing and earns nothing', () => {
  for (const sheet of SHEETS.slice(0, 3)) { const s = createSheet(sheet); run(s, 20); assert.equal(s.takings, 0); assert.equal(s.clips, s.maxClips); assert.equal(s.phase, 'climbing'); }
});

test('rubbed out steel comes back', () => {
  const s = make(['........', '.@......', '========', '........'], { rubbers: [{ path: [[6, 2], [6, 2.01]], speed: 0.01 }] });
  run(s, 0.1); assert.equal(holds(s, 5, 2), false); assert.equal(holds(s, 1, 2), true);
  s.rubbers.length = 0; run(s, RULES.redraw + 0.1); assert.equal(holds(s, 5, 2), true);
});

test('he can jump just after an edge, and a jump pressed just before landing counts', () => {
  const late = (wait) => { const s = make(['........', '........', '........', '.@......', '===.....', '........']); while (s.hero.ground) step(s, DT, { x: 1 }); run(s, wait, { x: 1 }); return run(s, 0.03, { x: 1, jump: true }).some((e) => e.type === 'jump'); };
  assert.equal(late(0.05), true); assert.equal(late(0.2), false);
  const s = make([...Array(5).fill('.....'), '..@..', '=====', '.....']); s.hero.y = 3; s.hero.ground = false; s.hero.coyote = 0;
  while (6 - s.hero.y > 1) step(s, DT); // about four ticks up
  assert.ok(run(s, 0.12, { jump: true }).some((e) => e.type === 'jump'));
});

test('stamps and gear add to the pay', () => {
  const s = make(['.......', '.@.Z.X.', '=======', '.......']);
  slam(s); run(s, 1.5, { x: 1 });
  assert.equal(s.phase, 'signed'); assert.deepEqual(marks(s), { everyone: true, scripts: true, steady: true });
  assert.equal(pay(s), Math.round(s.takings * (1 + 3 * RULES.mark)));
  const kitted = createSheet(SHEETS[0], { gear: { reach: 2, clip: 1 }, perks: { braces: 1 } });
  assert.equal(kitted.reach, RULES.reach + 4); assert.equal(kitted.clips, RULES.clips + 2);
  for (const item of Object.values(SHED)) assert.equal(item.cost.length, 2);
});

test('progress is kept and Priya joins the staff', () => {
  const saved = {}, storage = { getItem: (k) => saved[k] ?? null, setItem: (k, v) => { saved[k] = v; } }, p = openProgress(storage);
  assert.equal(p.open(SHEETS, 1), false);
  p.clear('s1', { everyone: true, scripts: false, steady: false }); p.clear('s1', { everyone: false, scripts: true, steady: false });
  p.buy('reach'); p.hirePriya(); p.extra = 5; p.extra = 2;
  const again = openProgress(storage);
  assert.deepEqual([again.sheet('s1'), again.open(SHEETS, 1), again.gear.reach, again.priya, again.extra], [{ everyone: true, scripts: true, steady: false }, true, 1, true, 5]);
  assert.deepEqual(staff(storage), ['Priya']);
  assert.equal(openProgress({ getItem: () => '{broken', setItem() {} }).extra, 0);
  assert.equal(openProgress({ getItem: () => '{"extra":"x"}', setItem() {} }).extra, 0);
});

test('Maximum Daily Dose cures everybody near, but does nobody\'s paperwork', () => {
  // Two sleepers on letter A, one on B, a tradie across a gap, and one too far away
  const s = make(['..@.1.1..2T..................ZX', '========.===.===......=========', '..aa..bb.......................']);
  const heard = [];
  assert.equal(legend(s), true);
  heard.push(...s.events.splice(0), ...run(s, 1));
  assert.equal(s.cures, 2);
  const left = s.folk.filter((z) => !z.cured);
  assert.deepEqual(left.map((z) => z.group), [1, 2, 0]);
  assert.ok(!heard.some((e) => e.type === 'approved'), 'no dashed girder is signed off');
  assert.equal(s.phase, 'climbing');
});

test('Maximum Daily Dose takes one revision off the Draughtsman, never the last', () => {
  const s = createSheet(SHEETS.at(-1));
  s.hero.x = s.boss.x; s.hero.y = s.boss.y;
  s.folk = [];
  legend(s); run(s, 1);
  assert.equal(s.boss.doses, s.boss.max - 1); assert.equal(legend(s), false, 'not while the page is turning');
  s.turning = 0; s.boss.doses = 1; legend(s); run(s, 1);
  assert.equal(s.boss.doses, 1);
});
