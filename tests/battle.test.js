import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { ATTITUDES, BEATS, RULES, PETS, RIVALS, FINAL, BAG, TRAINING, GRADES, TIMING, isOpen, rivalFor, gradeOf } from '../src/modes/battle/config.js';
import { createBattle, makePet, mine, power, choose, land, grade, useMedicine, canSwap, swap, cured, spoils, offerTraining, openOwed, legend } from '../src/modes/battle/sim.js';
import { openRoster } from '../src/shared/roster.js';
import { readWorld } from '../src/shared/world.js';
import { seeded } from '../tools/balance.js';
import { PLAYERS, career } from '../tools/balance-battle.js';

const world = readWorld(JSON.parse(readFileSync(new URL('../data/world.json', import.meta.url), 'utf8')));
const repeat = () => makePet('repeat');
/** A battle where the rival's pet is about to do what the test says. */
function facing(plan, { rival = 'bulk', pets = [repeat()], rng = seeded(1) } = {}) {
  const b = createBattle({ rival, pets, rng });
  b.plan = plan;
  return b;
}
const beater = (a) => ATTITUDES.find((x) => BEATS[x] === a);
const shelf = () => { const data = {}; return { getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; } }; };

test('each attitude beats one and loses to another', () => {
  for (const a of ATTITUDES) {
    assert.equal(choose(facing(BEATS[a]), a).outcome, 'won');
    assert.equal(choose(facing(beater(a)), a).outcome, 'lost');
    assert.equal(choose(facing(a), a).outcome, 'tie');
  }
});

test('only the loser of a clash is hurt, and good timing helps either way', () => {
  for (const [tap, bonus] of [['miss', 0], ['good', 1], ['perfect', 2]]) {
    const won = facing('cute'), lost = facing('brash');
    choose(won, 'brash'); land(won, tap);
    assert.equal(won.foe.max - won.foe.puff, PETS.repeat.brash + bonus);
    assert.equal(mine(won).puff, mine(won).max);
    choose(lost, 'cute'); land(lost, tap);
    assert.equal(mine(lost).max - mine(lost).puff, RIVALS.bulk.brash - bonus);
    assert.equal(lost.foe.puff, lost.foe.max);
  }
});

test('repeating a move wears it out, and changing it freshens it up', () => {
  const p = repeat();
  Object.assign(p, { last: 'brash', repeats: 2 });
  assert.equal(power(p, 'brash'), PETS.repeat.brash - 2);
  assert.equal(power(p, 'sly'), PETS.repeat.sly);
  p.training = ['stale'];
  assert.equal(power(p, 'brash'), PETS.repeat.brash);
});

test('a signature needs full grit, beats any attitude and spends the grit', () => {
  const b = facing('sly');
  assert.equal(choose(b, 'signature'), null);
  mine(b).grit = RULES.grit;
  assert.equal(choose(b, 'signature').outcome, 'won');
  land(b);
  assert.equal(mine(b).grit, 0);
  assert.equal(choose(facing('signature'), 'brash').outcome, 'lost');
});

test('cute gives puff back and sly pinches grit', () => {
  const b = facing('sly');
  mine(b).puff -= 5;
  choose(b, 'cute'); land(b);
  assert.equal(mine(b).puff, mine(b).max - 5 + RULES.comfort);
  const s = facing('brash');
  s.foe.grit = 3;
  choose(s, 'sly'); land(s);
  assert.equal(s.foe.grit, 3); // one pinched, one earned for taking part
  assert.equal(mine(s).grit, 3);
});

test('medicine is one of each, one a turn, and keeps the turn', () => {
  const b = facing('brash');
  mine(b).puff = 5;
  assert.ok(useMedicine(b, 'calmadownadol'));
  assert.equal(mine(b).puff, 5 + BAG.calmadownadol.puff);
  assert.equal(b.phase, 'choose');
  assert.ok(!useMedicine(b, 'grrrglex'));
  assert.equal(choose(b, 'brash').outcome, 'lost', 'a tie goes to them this turn');
  const f = facing('brash');
  useMedicine(f, 'factor5000');
  choose(f, 'cute'); land(f);
  assert.equal(mine(f).puff, mine(f).max);
  assert.ok(!f.bag.includes('factor5000'));
});

test('the pet on call steps in once, tired, and the battle ends when both are out', () => {
  const b = facing('brash', { pets: [repeat(), makePet('possum')] });
  assert.equal(b.pets[1].puff, Math.ceil(b.pets[1].max / 2));
  mine(b).puff = 1;
  choose(b, 'cute'); land(b);
  assert.equal(mine(b).id, 'possum');
  assert.equal(b.phase, 'choose');
  assert.ok(!canSwap(b));
  mine(b).puff = 1; b.plan = 'brash';
  choose(b, 'cute'); land(b);
  assert.equal(b.phase, 'lost');
  const s = facing('brash', { pets: [repeat(), makePet('possum')] });
  assert.ok(swap(s)); assert.ok(!swap(s));
});

test('tells are honest unless the pet is bluffing, and shift after a shuffle', () => {
  const honest = createBattle({ rival: 'bulk', pets: [repeat()], rng: seeded(5) });
  for (let i = 0; i < 40; i++) {
    honest.foe.puff = honest.foe.max; mine(honest).puff = mine(honest).max; honest.foe.grit = 0;
    if (/\d$/.test(honest.tell)) assert.equal(honest.tell.slice(0, -1), honest.plan);
    choose(honest, 'brash'); land(honest);
  }
  const b = createBattle({ rival: 'heritage', pets: [repeat()], rng: seeded(5) });
  b.rival.bluff = b.rival.blank = 0;
  b.foe.puff = Math.floor(b.foe.max * 0.5); b.plan = 'cute';
  choose(b, 'brash'); land(b);
  assert.ok(b.events.some((e) => e.type === 'shuffle'));
  assert.equal(b.tell.slice(0, -1), ATTITUDES[(ATTITUDES.indexOf(b.plan) + 1) % 3]);
});

test('winning cures the whole queue, and losing pays a little', () => {
  const b = facing('cute');
  assert.equal(cured(b), 0);
  b.foe.puff = 1;
  assert.ok(cured(b) < b.rival.queue);
  const part = spoils({ ...b, phase: 'lost' });
  assert.ok(part.cash > 0 && part.cash < RIVALS.bulk.prize / 2);
  choose(b, 'brash'); land(b);
  assert.equal(b.phase, 'won');
  assert.equal(spoils(b).cures, RIVALS.bulk.queue);
  assert.equal(spoils(b).cash, RIVALS.bulk.prize);
});

test('taps are judged by how close they are', () => {
  const b = facing('cute');
  assert.equal(grade(b, 0), 'perfect');
  assert.equal(grade(b, -TIMING.good), 'good');
  assert.equal(grade(b, 1), 'miss');
});

test('the final rival waits for the rest, and rematches are harder', () => {
  const beaten = new Set();
  assert.ok(!isOpen(FINAL, (id) => Number(beaten.has(id))));
  for (const id of Object.keys(RIVALS)) if (id !== FINAL) beaten.add(id);
  assert.ok(isOpen(FINAL, (id) => Number(beaten.has(id))));
  assert.ok(rivalFor('bulk', 2).puff > rivalFor('bulk', 1).puff);
  assert.ok(rivalFor('bulk', 1).prize < rivalFor('bulk').prize);
});

test('training never goes past its limit', () => {
  const all = Object.entries(TRAINING).flatMap(([k, t]) => Array(t.max).fill(k));
  assert.deepEqual(offerTraining({ training: all }), []);
  assert.equal(offerTraining({ training: [] }, seeded(1)).length, 3);
  assert.equal(gradeOf(9999), GRADES.length - 1);
});

test('the roster remembers, starts with the parrot, and survives a bad save', () => {
  const store = shelf(), r = openRoster(store);
  assert.equal(r.active, 'repeat');
  assert.ok(r.recruit('possum', 5)); assert.ok(!r.recruit('possum'));
  r.win('bulk'); r.lead('possum'); r.jot('possum', 'sly0', 'sly');
  const again = openRoster(store);
  assert.equal(again.active, 'possum'); assert.equal(again.onCall, 'repeat');
  assert.equal(again.beaten('bulk'), 1);
  assert.deepEqual(again.note('possum', 'sly0'), ['sly']);
  for (const junk of ['{', 'null', '[]', '{"active":"yeti","pets":5,"beaten":null}']) {
    assert.equal(openRoster({ getItem: () => junk, setItem() {} }).active, 'repeat');
  }
});

test('training that is owed survives closing the page, with the same offer', () => {
  const store = shelf(), r = openRoster(store), owed = openOwed(store, r);
  owed.add('repeat', 1); owed.add('repeat', 2);
  const { offer } = owed.next(seeded(1));
  const back = openOwed(store, r);
  assert.deepEqual(back.next(seeded(2)).offer, offer);
  back.settle(); r.train('repeat', offer[0]);
  assert.equal(back.next().grade, 2);
  back.settle();
  assert.equal(openOwed(store, r).next(), null);
  for (const junk of ['{', 'null', '5', '[null,{"pet":"yeti","grade":1},{"pet":"repeat","grade":99}]']) {
    assert.equal(openOwed({ getItem: () => junk, setItem() {} }, r).next(), null);
  }
});

test('a save from before the parrot was renamed keeps its parrot', () => {
  const old = { active: 'ponyo', onCall: null, pets: { ponyo: { xp: 90, training: ['a'] } }, notes: {}, beaten: { bulk: 1 } };
  const roster = openRoster({ getItem: () => JSON.stringify(old), setItem() {} });
  assert.equal(roster.active, 'repeat');
  assert.deepEqual(roster.pets, ['repeat']);
  assert.equal(roster.pet('repeat').xp, 90);
  assert.equal(roster.beaten('bulk'), 1);
});

test('everyone has their words and their pictures', () => {
  const { pets, rivals, bag } = world.battler;
  for (const id of Object.keys(PETS)) {
    const p = pets.find((x) => x.id === id);
    for (const m of [...ATTITUDES, 'signature']) assert.ok(p.moves[m].name && p.moves[m].joke, `${id} ${m}`);
    if (Object.values(RIVALS).some((r) => r.pet === id)) { for (const a of ATTITUDES) assert.equal(p.tells[a].length, 2); assert.ok(p.tells.blank); }
    assert.ok(existsSync(new URL(`../assets/battle/pet-${id}.webp`, import.meta.url)), id);
  }
  for (const [id, r] of Object.entries(RIVALS)) {
    const t = rivals.find((x) => x.id === id);
    assert.equal(t.pet, r.pet);
    for (const l of ['greeting', 'challenge', 'win', 'lose', 'rematch', 'after']) assert.ok(t.lines[l], `${id} ${l}`);
    for (const f of [`rival-${id}`, `place-${id}`]) assert.ok(existsSync(new URL(`../assets/battle/${f}.webp`, import.meta.url)), f);
  }
  assert.deepEqual(bag.map((m) => m.medicine).sort(), Object.keys(BAG).sort());
});

test('beginners can start, reading tells pays, and the last rival is a fight', () => {
  const first = (player, rival) => {
    const rng = seeded(11); let n = 0, wins = 0;
    for (let i = 0; i < 200; i++) { const r = career(player, rng)[rival]; if (r) { n++; wins += r.first; } }
    return wins / n;
  };
  assert.ok(first(PLAYERS.newbie, 'bulk') > 0.85);
  assert.ok(first(PLAYERS.regular, 'night') > first(PLAYERS.masher, 'night') + 0.3);
  assert.ok(first(PLAYERS.newbie, FINAL) < 0.6);
});

test('Maximum Daily Dose tires the rival, keeps the turn, and never wins from full puff', () => {
  const b = facing('cute');
  const { tell, turn } = b;
  assert.equal(legend(b), true);
  assert.equal(b.foe.puff, b.foe.max - Math.ceil(b.foe.max * 0.4));
  assert.deepEqual([b.phase, b.tell, b.turn, b.plan], ['choose', tell, turn, 'cute']);
  assert.ok(cured(b) > 0 && cured(b) < b.rival.queue);
  b.foe.puff = 3;
  legend(b);
  assert.equal(b.phase, 'won');
  assert.ok(b.events.some((e) => e.type === 'smoko' && e.foe));
  assert.equal(legend(b), false);
});
