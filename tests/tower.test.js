import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createHill, step, place, upgrade, giveBack, refundFor, priceOf, specs, working, height, readLot, sendLot, sendHero, slam, legend, tapCone, tapBird, zombies, strideHero } from '../src/modes/tower/sim.js';
import { SHIFTS, STREETS, GEAR, FOLK, MEET, RULES, WIDE, TALL, closure } from '../src/modes/tower/config.js';
import { streetFor } from '../src/modes/tower/street.js';
import { framesOf } from '../src/modes/tower/view.js';
import { openProgress } from '../src/modes/tower/progress.js';
import { ZOMBIES } from '../src/shared/zombies.js';
import { play, gearBy, seeded } from '../tools/tower.js';

const hill = (send, options = {}, street = 'stilt') => {
  const s = createHill({ id: 'x', street, tough: 1, worth: 100, lots: [].concat(send) }, { rng: seeded(3), ...options });
  s.favours = 500;
  return s;
};
const run = (s, seconds) => { const seen = []; for (let t = 0; t < seconds; t += 0.05) { step(s, 0.05); seen.push(...s.events.splice(0)); } return seen; };
/** One zombie standing at a given place up the road, with everyone else gone. */
function standing(s, at) { sendLot(s); run(s, 0.2); const z = s.folk[0]; s.folk = [z]; s.queue = []; z.s = at; z.pace = 0; z.side = 0; run(s, 0.05); return z; }

test('every street can be climbed, and its yards are beside the road and on the board', () => {
  for (const id of Object.keys(STREETS)) {
    const street = streetFor(id);
    for (const route of street.routes) assert.ok(route.path.at(-1)[1] < 2 && route.path[0][1] > TALL, id);
    for (const [x, y] of street.yards) {
      assert.ok(x > 0 && x < WIDE && y > 0 && y <= TALL, `${id} ${x},${y}`);
      const gap = Math.min(...street.routes.flatMap((r) => r.path.map((p) => Math.hypot(p[0] - x, p[1] - y))));
      assert.ok(gap > 0.65 && gap < specs('washer').reach, `${id} ${x},${y} is ${gap.toFixed(2)} from the road`);
    }
  }
});

test('every shift sends people the game knows, and introduces its gear once', () => {
  for (const shift of [...SHIFTS, closure('drop')]) for (const lot of shift.lots) for (const q of readLot(lot)) assert.ok(q.type === 'ibis' || ZOMBIES[q.type], lot);
  for (const { type } of Object.values(FOLK)) assert.ok(MEET[type], type);
  assert.deepEqual(SHIFTS.map((s) => s.gear).filter(Boolean).sort(), Object.keys(GEAR).sort());
});

test('there is a picture for everything', () => {
  const need = [...Object.keys(STREETS).map((s) => `street-${s}`), ...[1, 2, 3, 4].flatMap((n) => [`hero-${n}`, `poster-${n}`]), 'pharmacy', 'cone', 'ibis', 'pestle', 'roll-bin', 'roll-green', 'roll-piano',
    ...Object.values(FOLK).filter((f) => f.type !== 'ibis').map((f) => `folk-${f.type}`),
    ...Object.entries(GEAR).flatMap(([k, g]) => [1, 2, ...g.forks.map((f) => f.id)].map((v) => `gear-${k}-${v}`))];
  for (const n of need) assert.ok(existsSync(new URL(`../assets/tower/${n}.webp`, import.meta.url)), n);
  for (const k of Object.keys(GEAR)) assert.ok(framesOf(k) >= 1);
});

test('gear costs favours, and giving it back returns most of them', () => {
  const s = hill('s1');
  s.favours = priceOf('sprinkler');
  assert.ok(place(s, 0, 'sprinkler'));
  assert.equal(s.favours, 0);
  assert.ok(!place(s, 1, 'sprinkler'), 'no favours left');
  assert.ok(!upgrade(s, 0));
  const back = refundFor(s.yards[0].gear);
  assert.ok(back > 0 && back < priceOf('sprinkler'));
  assert.equal(giveBack(s, 0), back);
  assert.equal(s.yards[0].gear, null);
  assert.ok(!place(hill('s1', { gear: ['sprinkler'] }), 0, 'cannon'), 'not unlocked yet');
});

test('every fork makes its gear better at something', () => {
  for (const [kind, g] of Object.entries(GEAR)) for (const f of g.forks) {
    const before = specs(kind, 2), after = specs(kind, 3, f.id);
    assert.ok(Object.keys(f.better).some((k) => (k === 'every' ? after[k] < before[k] : k === 'pierce' ? after[k] : after[k] > before[k])), `${kind} ${f.id}`);
  }
});

test('low yards have more pressure and high yards reach further', () => {
  const s = hill('s1'), low = s.yards[0], high = s.yards[13];
  place(s, 0, 'sprinkler'); place(s, 13, 'sprinkler');
  assert.ok(height(high.y) > height(low.y));
  assert.ok(working(s, low).pressure > working(s, high).pressure);
  assert.ok(working(s, high).reach > working(s, low).reach);
});

test('a water tank helps the gear beside it and not the gear far away', () => {
  const s = hill('s1');
  place(s, 0, 'sprinkler'); place(s, 13, 'sprinkler');
  const near = working(s, s.yards[0]).pressure, far = working(s, s.yards[13]).pressure;
  place(s, 2, 'tank'); place(s, 3, 'tank');
  assert.ok(working(s, s.yards[0]).pressure > near || working(s, s.yards[1], s.yards[0].gear).pressure > near);
  assert.equal(working(s, s.yards[13]).pressure, far);
});

test('medicine runs down the road and works on whoever is below', () => {
  const s = hill('s1'), z = standing(s, 6), before = z.doses;
  s.wet[0][Math.floor(10 / 0.3)] = 3; // spilt four units further up
  run(s, 5);
  assert.ok(z.doses < before);
  const above = hill('s1'), dry = standing(above, 14), had = dry.doses;
  above.wet[0][Math.floor(10 / 0.3)] = 3;
  run(above, 5);
  assert.equal(dry.doses, had, 'it does not run uphill');
});

test('the sunburnt dry the road instead', () => {
  const s = hill('u1'), z = standing(s, 6), before = z.doses;
  s.wet[0][Math.floor(10 / 0.3)] = 3;
  run(s, 5);
  assert.equal(z.doses, before);
});

test('the pestle sends everyone near him back down the hill', () => {
  const s = hill('s1'), z = standing(s, 20);
  z.doses = z.maxDoses = 99;
  assert.ok(!slam(s), 'not charged');
  Object.assign(s.hero, { x: z.x, y: z.y, to: null }); s.charge = 1;
  assert.ok(slam(s));
  run(s, 1);
  assert.ok(z.s < 18);
});

test('cured people walk on up and pay, and the shift ends when they have', () => {
  const s = hill('s2');
  for (const i of [0, 1, 2, 3]) place(s, i, 'sprinkler');
  sendLot(s);
  const seen = run(s, 60).map((e) => e.type);
  assert.equal(s.phase, 'won');
  assert.equal(s.cures, 2);
  assert.equal(seen.filter((t) => t === 'sale').length, 2);
  assert.ok(s.till > 0);
});

test('anyone who gets in knocks out a stilt, unless a brace holds', () => {
  const s = hill('s2', { perks: { braces: 1 } }), all = s.stilts;
  sendHero(s, 1.5, 12); s.hero.reach = 0;
  sendLot(s);
  run(s, 200);
  assert.equal(s.stilts, all - 1);
});

test('a cone stops gear until it is tapped, and a bin chicken steals unless it is', () => {
  const s = hill(['x1 s1']);
  place(s, 0, 'sprinkler');
  s.yards[0].gear.coned = 5;
  assert.ok(tapCone(s, 0) && !tapCone(s, 0));
  sendLot(s); run(s, 2);
  assert.ok(tapBird(s, s.birds[0]));
  assert.ok(!run(s, 10).some((e) => e.type === 'stolen'));
  const slow = hill(['x1 s1']); place(slow, 0, 'sprinkler'); sendLot(slow);
  assert.equal(run(slow, 10).find((e) => e.type === 'stolen').took, RULES.ibisTakes);
});

test('curing The Removalists sends the piano down the hill', () => {
  const s = hill('P1'), z = standing(s, 25);
  z.doses = 0.01; s.wet[0][Math.floor(25 / 0.3)] = 5;
  assert.ok(run(s, 1).some((e) => e.type === 'piano'));
});

test('sending a lot early earns favours, and a lot still arriving cannot be hurried', () => {
  const s = hill(['s3', 's3']);
  sendLot(s);
  assert.ok(!sendLot(s));
  run(s, 5);
  const had = s.favours;
  assert.ok(sendLot(s));
  assert.ok(s.favours > had + RULES.waveFavours);
});

test('every shift can be won by a decent player, and never by doing nothing', () => {
  SHIFTS.forEach((shift, i) => {
    const options = { gear: gearBy(i), noor: i > 4 };
    assert.equal(play('idle', shift, 7, options).phase, 'closed', shift.id);
    assert.ok([1, 2, 3].some((k) => play('keen', shift, k * 131, options).phase === 'won'), shift.id);
  });
});

test('a closed road always ends', () => {
  const s = play('keen', closure('stilt'), 5, { noor: true });
  assert.equal(s.phase, 'closed');
  assert.ok(s.lot > 8, `${s.lot} lots`);
});

test('the keys walk him to the road, and never off the bottom of it', () => {
  for (const id of Object.keys(STREETS)) {
    const s = hill('s1', {}, id), road = streetFor(id).routes.flatMap((r) => r.path);
    for (let i = 0; i < 30 && strideHero(s, 0, 1); i++) Object.assign(s.hero, s.hero.to);
    assert.ok(s.hero.y > TALL - 2 && s.hero.y <= TALL, `${id} ${s.hero.y}`);
    assert.ok(road.some(([x, y]) => x === s.hero.x && y === s.hero.y));
    for (let i = 0; i < 30 && strideHero(s, 0, -1); i++) Object.assign(s.hero, s.hero.to);
    assert.ok(s.hero.y < 3.5, `${id} ${s.hero.y}`);
  }
});

test('nonsense in the shed is thrown out', () => {
  const p = openProgress({ getItem: () => '{"shifts":{"t1":1},"shed":{"stilt":99,"boots":"x","grip":-3,"cheese":4},"closure":"far"}' });
  assert.deepEqual(p.shed, { stilt: 2, baking: 0, boots: 0, grip: 0 });
  assert.equal(p.closure, 0);
  assert.equal(p.shift('t1'), 1);
});

test('progress is kept, and a broken save starts afresh', () => {
  const box = {}, storage = { getItem: (k) => box[k] ?? null, setItem: (k, v) => { box[k] = v; } };
  const p = openProgress(storage);
  assert.ok(!p.open(SHIFTS, 1));
  p.clear('t1', true); p.clear('t1', false); p.hireNoor(); p.buy('boots');
  assert.ok(p.meet('shuffler') && !p.meet('shuffler'));
  const again = openProgress(storage);
  assert.equal(again.shift('t1'), 2);
  assert.ok(again.open(SHIFTS, 1) && again.noor);
  assert.equal(again.shed.boots, 1);
  assert.equal(openProgress({ getItem: () => '{oh no' }).shift('t1'), 0);
});

test('Maximum Daily Dose cures the whole road, hats and all, but only dents a boss', () => {
  const s = hill('s2 t2 P1');
  sendLot(s); run(s, 14);
  const all = zombies(s), boss = all.find((z) => z.type === 'piano'), before = s.cures;
  assert.ok(all.some((z) => z.hat > 0) && all.length > 3 && boss.doses === boss.maxDoses);
  assert.ok(legend(s));
  assert.deepEqual(zombies(s), [boss]);
  assert.ok(Math.abs(boss.doses - boss.maxDoses * 0.6) < 1e-6);
  assert.equal(s.cures, before + all.length - 1);
  assert.equal(s.stilts, s.maxStilts);
  s.phase = 'closed';
  assert.equal(legend(s), false);
});
