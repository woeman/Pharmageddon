import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NIGHTS, CHANGE, FOLK, MEET, LOUD, COINS, STAFFROOM, lateNight, money } from '../src/modes/stealth/config.js';
import { createNight, readFloor, steps, step, act, context, throwCoin, putCoin, takeBack, stopCounting, leaveNote, countForMe, canPay, payment, sees, behind, marks, pay, listDone, footsteps, legend } from '../src/modes/stealth/sim.js';
import { ZOMBIES } from '../src/shared/zombies.js';
import { staff } from '../src/shared/progress.js';
import { openProgress } from '../src/modes/stealth/progress.js';
import { play, seeded } from '../tools/stealth.js';

const ALL = [...NIGHTS, lateNight(0), lateNight(5), lateNight(40)];
const ROOM = ['#########', '#1......#', '#.......#', '#.......#', '#...A...#', '#.......#', '#..O....#', '#...@...#', '###>>>###'];
const room = (folk = [], more = {}) => createNight({ id: 't', title: 't', doses: 2, spare: 3, coins: [20, 50, 100], needs: ['String'], map: ROOM, folk, ...more }, { rng: seeded(3) });
const wait = (game, seconds, go) => { for (let t = 0; t < seconds; t += 1 / 60) step(game, 1 / 60, go); };
const sum = (list) => list.reduce((a, b) => a + b, 0);
const put = (o, x, y) => { o.x = x; o.y = y; };

test('every night is laid out properly and everything can be reached', () => {
  for (const night of ALL) {
    const f = readFloor(night.map), far = steps(f, f.start.x, f.start.y), at = (p) => far[Math.floor(p.y) * f.w + Math.floor(p.x)];
    assert.ok(night.map.every((r) => r.length === f.w), night.id);
    assert.equal(f.supplies.length, night.needs.length, night.id);
    for (const s of f.supplies) assert.ok([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([x, y]) => at({ x: s.x + x, y: s.y + y }) < Infinity), `${night.id} supply ${s.n}`);
    for (const who of night.folk) {
      assert.ok(FOLK[who.type] && MEET[who.type]);
      for (const m of [who.path, ...(who.posts ?? [])].join('')) assert.ok(f.marks[m] && (who.type === 'camera' || at(f.marks[m]) < Infinity), `${night.id} ${who.type} ${m}`);
    }
    assert.ok(f.exit.some((e) => at(e) < Infinity), night.id);
  }
});

test('his own coins always pay for the whole list, breaking big ones up if there is a machine', () => {
  for (const night of ALL) for (let seed = 0; seed < 12; seed++) {
    const g = createNight(night, { rng: seeded(seed) });
    g.coins = [];
    if (g.floor.machines.length && !canPay(g)) g.purse = g.purse.flatMap((c) => CHANGE[c] ?? [c]);
    if (!canPay(g)) g.purse = g.purse.flatMap((c) => CHANGE[c] ?? [c]);
    assert.ok(canPay(g), `${night.id} ${seed}`);
  }
});

test('the change machine never makes or loses money', () => {
  for (const [coin, bits] of Object.entries(CHANGE)) assert.equal(sum(bits), Number(coin));
  assert.ok(COINS.every((c) => LOUD[c] > 0));
  assert.deepEqual([money(5), money(100), money(270)], ['5c', '$1', '$2.70']);
});

test('only the exact money is taken', () => {
  const g = room(); g.supplies[0].price = 70; g.purse = [20, 50, 100];
  put(g.hero, 1.5, 2.5);
  assert.equal(act(g), 'pay');
  assert.equal(putCoin(g, 100), false);
  putCoin(g, 20); takeBack(g, 0); assert.deepEqual(g.purse, [20, 50, 100]);
  putCoin(g, 20); stopCounting(g); assert.deepEqual(g.purse, [20, 50, 100]);
  act(g); putCoin(g, 50); putCoin(g, 20);
  assert.ok(g.supplies[0].paid && listDone(g) && marks(g).exact);
  assert.deepEqual(g.purse, [100]);
});

test('an IOU gets the goods, keeps the coins and costs the mark', () => {
  const g = room(); g.purse = [100]; put(g.hero, 1.5, 2.5); act(g); leaveNote(g);
  assert.ok(g.supplies[0].paid); assert.equal(marks(g).exact, false); assert.deepEqual(g.purse, [100]);
});

test('letting him count pays, but the world keeps moving', () => {
  const g = room([{ type: 'guard', path: 'A' }]); g.folk[0].face = 0; g.supplies[0].price = 170; g.purse = [50, 100, 20, 200];
  put(g.hero, 1.5, 2.5); act(g);
  wait(g, 0.5); assert.ok(g.time < 0.06, 'time crawls while the player counts');
  assert.ok(countForMe(g)); wait(g, 2);
  assert.ok(g.supplies[0].paid && g.time > 1);
});

test('he picks coins that leave enough for the rest of the list', () => {
  assert.deepEqual(payment([50, 50, 20, 20, 20, 20, 20], [100, 50], 100), [20, 20, 20, 20, 20]);
  assert.equal(payment([50, 20], [60], 60), null);
});

test('light on him gets him chased, and a wall in between does not', () => {
  const g = room([{ type: 'guard', path: 'A', look: [90, 90] }]);
  put(g.hero, 4.5, 6.4); wait(g, 0.75);
  assert.equal(g.seen, false, 'nobody spots him in the first second of a night');
  g.hero.safe = 0; wait(g, 0.75);
  assert.ok(g.seen && g.folk[0].state === 'chase');
  const hid = createNight({ ...g.plan, map: ROOM.map((r, i) => (i === 5 ? '#..###..#' : r)) }, { rng: seeded(3) });
  put(hid.hero, 4.5, 6.4); hid.hero.safe = 0; assert.equal(sees(hid, hid.folk[0], hid.hero), false);
  wait(hid, 1.2); assert.equal(hid.seen, false);
});

test('a dose from behind cures and pays; face to face only buys time', () => {
  const g = room([{ type: 'guard', path: 'A', look: [270, 270] }]); put(g.hero, 4.5, 5.4);
  assert.ok(behind(g, g.folk[0])); assert.equal(act(g), 'dose');
  assert.equal(g.folk[0].state, 'cured'); assert.equal(g.takings, ZOMBIES.guard.spend); assert.ok(marks(g).everyone);
  const coins = g.purse.length; put(g.hero, 4.5, 4.9); wait(g, 1); assert.ok(g.purse.length > coins, 'customers drop change');
  const b = room([{ type: 'guard', path: 'A', look: [90, 90] }]); put(b.hero, 4.5, 5.4); act(b);
  assert.equal(b.folk[0].state, 'stun'); assert.equal(b.cures, 0); assert.equal(b.doses, 1);
});

test('a coin draws them over to stoop for it, and he can have it back', () => {
  const g = room([{ type: 'guard', path: 'A', look: [270, 270] }]); g.purse = [50]; put(g.hero, 1.5, 7.5);
  throwCoin(g, 50, 6.5, 6.5); wait(g, 3);
  assert.equal(g.folk[0].stoop, true); assert.ok(behind(g, g.folk[0]));
  assert.deepEqual(g.purse, []); wait(g, 6); put(g.hero, g.coins[0].x, g.coins[0].y); wait(g, 0.1);
  assert.deepEqual(g.purse, [50]);
});

test('coins never land inside a wall', () => {
  for (const night of NIGHTS) { const g = createNight(night, { rng: seeded(1) }); for (let i = 0; i < 24; i++) { g.purse = [20]; const c = throwCoin(g, 20, g.hero.x + Math.cos(i) * 9, g.hero.y + Math.sin(i) * 9); assert.equal(g.floor.solid[Math.floor(c.y) * g.floor.w + Math.floor(c.x)], false, night.id); } }
});

test('sneaking is silent, walking is not, and more coins are louder', () => {
  const ears = (go) => { const g = room(); wait(g, 1, go); return g.events.filter((e) => e.type === 'noise').length; };
  assert.equal(ears({ x: 0.4, y: 0 }), 0); assert.ok(ears({ x: 1, y: 0 }) > 0);
  const g = room(), few = { ...g, purse: [5] }; assert.ok(footsteps(g) > footsteps(few));
});

test('a pose on a plinth fools them, unless they watched him climb up', () => {
  const g = room([{ type: 'guard', path: 'A', look: [90, 90] }]); put(g.hero, 3.5, 7.4); g.folk[0].face = -2;
  assert.equal(act(g), 'pose'); wait(g, 4); assert.equal(g.seen, false);
  const b = room([{ type: 'guard', path: 'A', look: [120, 120] }]); put(b.hero, 3.6, 5.6); b.folk[0].face = 2; b.folk[0].state = 'chase'; b.folk[0].see = 1;
  act(b); assert.equal(b.hero.posing.fooled, false);
});

test('being grabbed costs a chance, and the last one ends the night', () => {
  const g = room([{ type: 'guard', path: 'A', look: [90, 90] }]); put(g.hero, 4.5, 5.6);
  for (let i = 0; i < 40 && g.phase === 'sneaking'; i++) wait(g, 1);
  assert.equal(g.phase, 'lost'); assert.equal(g.composure, 0);
  const b = createNight(g.plan, { rng: seeded(1), perks: { braces: 2, charge: 0.6 } }); assert.equal(b.braces, 2); assert.equal(b.doses, 4);
});

test('the bin chicken takes a coin, and gives it back when shooed', () => {
  const g = room([], { map: ROOM.map((r, i) => (i === 2 ? '#......*#' : r)) }); g.purse = [200]; throwCoin(g, 200, 5.5, 4.5); wait(g, 8);
  assert.deepEqual(g.birds[0].has, [200]);
  g.birds[0].goal = null; g.birds[0].state = 'idle'; put(g.hero, g.birds[0].x, g.birds[0].y); wait(g, 0.05); assert.deepEqual(g.birds[0].has, []); wait(g, 0.6);
  assert.equal(g.coins.length + g.purse.length, 1);
});

test('the Centre Manager takes three doses, and running out is never a dead end', () => {
  const g = createNight(NIGHTS[9], { rng: seeded(2) }), boss = g.folk.find((z) => z.type === 'manager');
  for (const s of g.supplies) s.paid = true;
  assert.equal(listDone(g), false);
  g.doses = 0; put(g.hero, 7.5, 13.5); step(g, 0.01); assert.ok(g.refill); put(g.hero, g.refill.x, g.refill.y); step(g, 0.01); assert.equal(g.doses, 1);
  g.doses = 3;
  for (let i = 0; i < 3; i++) { boss.state = 'patrol'; boss.face = 0; put(g.hero, boss.x - 0.6, boss.y); g.folk = [boss]; if (context(g)?.kind !== 'dose') { put(g.hero, boss.x, boss.y - 0.6); boss.face = Math.PI / 2; } act(g); }
  assert.equal(boss.state, 'cured'); assert.ok(listDone(g));
});

test('people never walk through walls', () => {
  for (const night of NIGHTS) { const g = createNight(night, { rng: seeded(4) }); g.hero.safe = 99; for (let i = 0; i < 900; i++) { step(g, 1 / 20); for (const z of g.folk) if (z.type !== 'camera') assert.equal(g.floor.solid[Math.floor(z.y) * g.floor.w + Math.floor(z.x)], false, `${night.id} ${z.type}`); } }
});

test('a careful player can finish every night', () => {
  for (const night of NIGHTS) assert.ok([1, 2, 3, 4, 5, 6].some((seed) => play(night, { care: 1, react: 0.15, greedy: 0.7, seed }).won), night.id);
});

test('an ordinary player gets through most goes at the first eight nights', () => {
  for (const night of NIGHTS.slice(0, 8)) {
    const wins = Array.from({ length: 12 }, (_, i) => play(night, { care: 0.5, react: 0.35, greedy: 0.4, seed: i + 1 }).won).filter(Boolean).length;
    assert.ok(wins >= 7, `${night.id} ${wins} of 12`);
  }
});

test('marks add to the pay, late nights keep getting quicker, and prices rise', () => {
  const g = room(); g.takings = 100; g.phase = 'won'; g.supplies[0].paid = true; assert.equal(pay(g), 160); g.seen = true; assert.equal(pay(g), 140); g.phase = 'lost'; assert.equal(pay(g), 100);
  assert.ok(lateNight(9).quick > lateNight(1).quick);
  for (const u of Object.values(STAFFROOM)) assert.equal(u.cost.length, u.max);
});

test('progress is kept, marks add up over several goes, and Bao joins the staff', () => {
  const saved = {}, storage = { getItem: (k) => saved[k] ?? null, setItem: (k, v) => { saved[k] = v; } }, p = openProgress(storage);
  assert.ok(p.open(NIGHTS, 0) && !p.open(NIGHTS, 1));
  p.clear('n1', { exact: true, unseen: false, everyone: false }); p.clear('n1', { exact: false, unseen: true, everyone: false }); p.hireBao();
  const again = openProgress(storage); assert.deepEqual(again.night('n1'), { exact: true, unseen: true, everyone: false }); assert.ok(again.open(NIGHTS, 1)); assert.deepEqual(staff(storage), ['Bao']);
  saved['pharmageddon.stealth.v1'] = '{broken'; assert.equal(openProgress(storage).bao, false);
  saved['pharmageddon.stealth.v1'] = '{"late":"x"}'; assert.equal(openProgress(storage).late, 0);
});

test('everybody has a name, a line for when they are cured, and pictures', () => {
  const world = JSON.parse(readFileSync(new URL('../data/world.json', import.meta.url))), sheets = JSON.parse(readFileSync(new URL('../assets/stealth/sheets.json', import.meta.url)));
  const known = [...world.zombies, ...world.bosses];
  for (const type of Object.keys(FOLK)) {
    if (type === 'camera') { assert.ok(sheets.props['camera-0']); continue; }
    assert.ok(ZOMBIES[type] && sheets[type], type);
    if (type !== 'intern') assert.ok(known.find((z) => z.id === type)?.cured_line, type);
  }
  for (const look of [1, 2, 3, 4]) for (const name of ['idle-s', 'walk-ne-7', 'sneak-e-5', 'throw-n', 'dose-se', 'pose3']) assert.ok(sheets[`hero-${look}`][name], `${look} ${name}`);
});

test('Maximum Daily Dose cures everyone close by in silence, and spoils nothing', () => {
  const g = createNight(NIGHTS[3], { rng: seeded(2) }), { doses } = g, [a, b, far] = g.folk;
  put(g.hero, 8.5, 9.5); put(a, 8.5, 7.5); put(b, 11.5, 9.5); put(far, 2.5, 2.5); g.folk = [a, b, far];
  a.face = Math.PI / 2; b.state = 'chase'; // looking at him makes no difference
  assert.equal(legend(g), true);
  assert.deepEqual([a.state, b.state], ['cured', 'cured']); assert.notEqual(far.state, 'cured');
  assert.equal(g.cures, 2); assert.equal(g.doses, doses); assert.equal(g.seen, false);
  assert.ok(!g.events.some((e) => e.type === 'noise') && g.supplies.every((s) => !s.paid));
  legend(g); assert.equal(far.state, 'cured', 'it finds the nearest one if nobody is close');
});

test('Maximum Daily Dose gives the Centre Manager one dose of three', () => {
  const g = createNight(NIGHTS[9], { rng: seeded(2) }), boss = g.folk.find((z) => z.type === 'manager'), other = g.folk.find((z) => z.type === 'guard');
  put(g.hero, 8.5, 9.5); put(boss, 8.5, 7.5); put(other, 8.5, 11.5); g.folk = [boss, other];
  legend(g);
  assert.equal(boss.doses, FOLK.manager.doses - 1); assert.equal(other.state, 'cured');
  assert.ok(!listDone(g) && !g.events.some((e) => e.type === 'heard'));
  g.phase = 'won'; assert.equal(legend(g), false);
});
