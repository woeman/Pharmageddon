import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { W, H, HOME, BAR, RULES, LOCUMS, HABITS, MEDICINES, TRACKS, NIGHTS, CROWD, PRIZES, LAST_NIGHT } from '../src/modes/league/config.js';
import { openDoors, beat, slam, legend, canSlam, isLit, isDrop, countHabits, readCrowd, levelPower } from '../src/modes/league/sim.js';
import { startSeason, hire, hireInto, waveOn, move, handOver, canHandOver, sendHome, draftRival, tonight, settle, takePrize, floorOf, couchOf, bands, locumsOn, cashUp, birdLeft } from '../src/modes/league/run.js';
import { openProgress } from '../src/modes/league/progress.js';
import { staff } from '../src/shared/progress.js';
import { playSeason, playNight } from '../tools/league.js';

const world = JSON.parse(readFileSync(new URL('../data/world.json', import.meta.url)));
const store = (data = {}) => ({ getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = String(v); }, removeItem: (k) => { delete data[k]; } });
const season = (more = {}) => { const run = startSeason({ seed: 7, ...more }); run.tokens = 99; return run; };
const locum = (who, x, y, more = {}) => ({ who, medicine: LOCUMS[who].medicine, habits: [LOCUMS[who].habit], level: 1, x, y, ...more });
const hero = { who: 'hero', hero: true, medicine: 'pestle', habits: [], level: 1, x: 2, y: HOME };
const play = (game) => { while (game.phase === 'night') { beat(game); game.events.length = 0; } return game.result; };

test('everybody has a real medicine, a habit, a line and a picture', () => {
  for (const [id, l] of Object.entries(LOCUMS)) {
    assert.ok(MEDICINES[l.medicine] && HABITS[l.habit] && l.line, id);
    assert.ok(l.age >= 18, id);
    assert.ok(existsSync(new URL(`../assets/league/locum-${id}.webp`, import.meta.url)), id);
  }
  for (const h of Object.keys(HABITS)) assert.ok(Object.values(LOCUMS).filter((l) => l.habit === h && !l.intern).length >= 2, `${h} can be lit up`);
});

test('twelve nights, all with a crowd that exists', () => {
  assert.equal(NIGHTS.length, LAST_NIGHT);
  for (const n of NIGHTS) for (const type of readCrowd(n.crowd)) { assert.ok(CROWD[type], type); if (type !== 'intern') assert.ok([...world.zombies, ...world.bosses].some((z) => z.id === type), type); }
  assert.ok(readCrowd(NIGHTS.at(-1).crowd).includes('headliner'));
});

test('every track lights some of our side, and never all of it', () => {
  for (const [id, t] of Object.entries(TRACKS)) {
    let lit = 0;
    for (let b = 0; b < BAR; b++) for (let y = HOME; y < H; y++) for (let x = 0; x < W; x++) if (t.lit(x, y, b)) lit++;
    const share = lit / (BAR * W * (H - HOME));
    assert.ok(share > 0.1 && share < 0.7, `${id} ${share}`);
  }
});

test('hiring costs by place in the queue, and waving on makes everybody cheaper', () => {
  const run = season(), second = run.queue[1];
  assert.ok(waveOn(run));
  assert.equal(run.queue[0], second);
  assert.equal(run.tokens, 99 - RULES.wave);
  assert.ok(hire(run, 0));
  assert.equal(run.tokens, 99 - RULES.wave - RULES.prices[0]);
  assert.equal(run.queue.length, 5);
  assert.equal(new Set([...run.queue, ...run.units.map((u) => u.who)]).size, 5 + run.units.length);
  run.tokens = 0;
  assert.equal(hire(run, 0), null);
  assert.equal(waveOn(run), false);
});

test('wristbands limit the floor and the couch takes the rest', () => {
  const run = season();
  while (hire(run, 0));
  assert.equal(locumsOn(run), bands(run));
  assert.equal(couchOf(run).length, run.seats);
  let free; for (let x = 0; x < W; x++) if (!floorOf(run).some((u) => u.x === x && u.y === H - 1)) free = { x, y: H - 1 };
  assert.equal(move(run, couchOf(run)[0], free), false, 'no wristband, no floor');
  const on = floorOf(run).find((u) => !u.hero), sat = couchOf(run)[0], { x, y } = on;
  assert.ok(move(run, sat, { x, y }));
  assert.deepEqual([sat.x, sat.y, sat.seat], [x, y, undefined]);
  assert.ok(on.seat >= 0);
  assert.equal(move(run, run.units[0], { seat: 0 }), false);
  assert.equal(move(run, sat, { x: 0, y: HOME - 1 }), false);
});

test('a handover adds a level and a habit, and nobody passes the top level', () => {
  const run = season(), a = hire(run, 0), b = hire(run, 0), habit = a.habits[0], medicine = b.medicine;
  assert.ok(handOver(run, a, b));
  assert.equal(b.level, 2);
  assert.equal(b.medicine, medicine);
  assert.ok(b.habits.includes(habit));
  assert.ok(!run.units.includes(a));
  assert.ok(hireInto(run, 0, b));
  assert.equal(b.level, 3);
  b.level = RULES.levels;
  assert.equal(canHandOver({ who: 'bev' }, b), false);
  assert.equal(canHandOver(b, run.units[0]), false);
  sendHome(run, b);
  assert.equal(locumsOn(run), 0);
  assert.ok(levelPower(3) > levelPower(2));
});

test('standing in the light cures more', () => {
  const lit = (x, y) => Array.from({ length: BAR }, (_, b) => TRACKS.wall.lit(x, y, b)).filter(Boolean).length;
  const spots = []; for (let y = HOME; y < H; y++) for (let x = 0; x < W; x++) spots.push({ x, y, n: lit(x, y) });
  spots.sort((a, b) => b.n - a.n);
  const night = (s) => { const g = openDoors({ ours: [locum('bev', s.x, s.y)], crowd: NIGHTS[0].crowd, over: NIGHTS[0].over, track: 'wall', seed: 3 }); play(g); return g.units[0].gave; };
  assert.ok(night(spots[0]) > night(spots.at(-1)));
});

test('the pestle needs charging, lights the whole floor, and works once a night', () => {
  const g = openDoors({ ours: [hero, locum('bev', 1, 5)], crowd: NIGHTS[5].crowd, over: NIGHTS[5].over, track: 'conga', seed: 1 });
  assert.equal(canSlam(g), false);
  g.charge = 1;
  assert.ok(canSlam(g));
  slam(g);
  for (let i = 0; i < 2 * BAR && !isDrop(g); i++) beat(g);
  assert.ok(isDrop(g));
  for (let x = 0; x < W; x++) assert.ok(isLit(g, x, H - 1));
  g.charge = 1;
  assert.equal(canSlam(g), false);
});

test('habits count once for each locum on the floor', () => {
  const c = countHabits([hero, locum('bev', 0, 5), locum('kit', 1, 5, { habits: [LOCUMS.bev.habit, LOCUMS.kit.habit] })]);
  assert.equal(c[LOCUMS.bev.habit].n, 2);
  assert.equal(c[LOCUMS.bev.habit].step, 1);
});

test('an empty floor loses licence and earns nothing, and money needs cures', () => {
  const run = startSeason({ seed: 2 }), g = tonight(run);
  for (const u of g.units) { u.tired = true; u.stamina = 0; }
  play(g);
  assert.equal(g.result.won, false);
  settle(run, g.result);
  assert.ok(run.licence < run.fullLicence);
  assert.equal(run.till, 0);
  assert.equal(run.night, 2);
});

test('leaving mid-season pays what has been taken, and never twice', () => {
  const run = season(); let cash = 0, cures = 0;
  assert.equal(cashUp(run), null, 'nobody cured, nothing owed');
  for (let night = 0; night < 3; night++) {
    while (locumsOn(run) < bands(run) && hire(run, 0));
    settle(run, playNight(run).result);
    const due = cashUp(JSON.parse(JSON.stringify(run)));
    assert.deepEqual(cashUp(run), due, 'a saved season owes the same');
    cash += due.cash; cures += due.cures;
    assert.deepEqual(cashUp(run), { cash: 0, cures: 0 });
  }
  assert.deepEqual([cash, cures], [run.till, run.cures]);
  assert.ok(cash > 0);
});

test('a bin chicken only counts once the night is over', () => {
  const run = season(); run.tokens = 3;
  assert.equal(birdLeft(run, true), 1);
  assert.equal(birdLeft(run, false), -1);
  assert.equal(run.tokens, 3);
  run.tokens = 0;
  assert.equal(birdLeft(run, false), 0);
});

test('a derby brings a team on the far side and a prize afterwards', () => {
  const run = season(); run.night = NIGHTS.findIndex((n) => n.derby) + 1;
  const team = draftRival(run);
  assert.ok(team.length && team.every((u) => u.y < HOME - 1));
  assert.deepEqual(draftRival(run), team, 'the team shown is the team that plays');
  while (locumsOn(run) < bands(run)) hire(run, 0);
  const g = playNight(run); settle(run, g.result);
  assert.equal(g.result.us, g.cured[0]);
  assert.ok(run.offer.every((p) => PRIZES[p]));
  assert.ok(takePrize(run, run.offer[0]));
  assert.equal(run.offer, null);
});

test('the Headliner has to be cured to win, or he plays again', () => {
  const run = season(); run.night = LAST_NIGHT;
  settle(run, { why: 'lights', boss: false, left: 3, lost: 1, us: 2, them: 0, won: false, clean: false, took: 10 });
  assert.equal(run.night, LAST_NIGHT);
  assert.ok(!run.won && !run.over);
  settle(run, { why: 'clean', boss: true, left: 0, lost: 0, us: 9, them: 0, won: true, clean: true, took: 100 });
  assert.ok(run.won);
});

test('the same seed plays the same season', () => {
  assert.deepEqual(playSeason('casual', 5), playSeason('casual', 5));
});

test('a careful player wins C Grade, and careless ones get a good way in', () => {
  const seasons = (kind, n) => Array.from({ length: n }, (_, i) => playSeason(kind, i + 1));
  assert.ok(seasons('regular', 8).filter((r) => r.won).length >= 7);
  assert.ok(seasons('newcomer', 8).every((r) => r.night >= 5));
});

test('a season is saved mid-way, and a broken save is thrown out', () => {
  const s = store(), run = season(); hire(run, 0);
  openProgress(s).keep(run);
  assert.deepEqual(openProgress(s).season.units, JSON.parse(JSON.stringify(run.units)));
  for (const bad of ['{', '{"season":{"night":"x"}}', '{"season":{"units":[{"who":"nobody"}]}}', '[]', 'null']) assert.equal(openProgress(store({ 'pharmageddon.league.v1': bad })).season, null, bad);
  const p = openProgress(s); p.hireTilly();
  assert.ok(staff(s).includes('Tilly'));
});

test('Maximum Daily Dose cures a quarter of the crowd, dents a boss, and cannot win alone', () => {
  const run = season(); run.night = LAST_NIGHT;
  const night = () => { const g = tonight(run); for (const u of g.units) { u.med = { ...u.med, tempo: Infinity }; u.stamina = Infinity; } while (g.crowd.length < 12) beat(g); g.events.length = 0; return g; };
  const g = night(), boss = g.crowd.find((z) => z.kind.boss), here = g.crowd.length, state = g.rng.state;
  boss.hp = boss.most;
  assert.ok(legend(g));
  assert.equal(g.rng.state, state, 'no dice');
  assert.equal(g.events[0].type, 'legend');
  assert.equal(g.cured[0], Math.ceil(g.total / 4));
  assert.equal(g.took > 0, true);
  assert.ok(Math.abs(boss.hp - boss.most * 0.6) < 1e-6 && !boss.cured);
  assert.ok(g.crowd.length === here && g.crowd.filter((z) => !z.cured && !z.kind.boss).every((z) => z.wait >= BAR));
  assert.equal(play(g).won, false);
  const again = night(); again.crowd.find((z) => z.kind.boss).hp = boss.most; legend(again);
  assert.deepEqual(play(again), g.result, 'the same every time');
  assert.equal(legend(g), false, 'not once the night is over');
});

test('a saved choice of soft lights is carried over to the calm setting, once', () => {
  const s = store({ 'pharmageddon.league.v1': '{"soft":true}' });
  assert.equal(openProgress(s).takeSoft(), true);
  assert.equal(openProgress(s).takeSoft(), false);
});
