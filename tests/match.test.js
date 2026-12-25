import test from 'node:test';
import assert from 'node:assert/strict';
import { createShop, swipe, pestle, legend, moves, wanted, beside } from '../src/modes/match/sim.js';
import { SHIFTS, FOLK, MEET, RULES, MEDS, lateNight } from '../src/modes/match/config.js';
import { ZOMBIES } from '../src/shared/zombies.js';
import { openProgress } from '../src/modes/match/progress.js';
import { play, seeded } from '../tools/match.js';

const FULL = Array(7).fill('#######');
const [T, V, S, G, R] = MEDS;
const LETTERS = { T, V, S, G, R };

/** A shop with a shelf laid out by hand: letters are medicines, B a bottle, C a cone. */
function lay(rows, { send = [['shuffler', 0]], shape = FULL } = {}) {
  const g = createShop({ shape, meds: 5, send }, { rng: seeded(5) });
  rows.join('').split('').forEach((k, i) => {
    if (!g.open[i]) return;
    g.cells[i] = { id: g.nextId++, kind: k === 'B' ? 'bottle' : k === 'C' ? 'cone' : 'pill', med: LETTERS[k] ?? null, power: null };
  });
  return g;
}
// No lines anywhere, and none after a swap unless a test makes one.
const DULL = ['TVSGRTV', 'SGRTVSG', 'RTVSGRT', 'VSGRTVS', 'GRTVSGR', 'TVSGRTV', 'SGRTVSG'];
const put = (rows, y, line) => rows.map((r, k) => (k === y ? line : r));

test('every shift starts with no lines, a move to make and someone on the steps', () => {
  for (const shift of [...SHIFTS, lateNight(0), lateNight(4), lateNight(30)]) for (let k = 0; k < 8; k++) {
    const g = createShop(shift, { rng: seeded(k) });
    assert.ok(moves(g).length > 0, shift.id);
    assert.equal(g.folk.length, 1);
    assert.equal(g.cells.filter((p) => p?.kind === 'bottle').length, shift.bottles ?? 0);
    g.cells.forEach((p, i) => assert.equal(Boolean(p), g.open[i]));
  }
});

test('a swipe that lines nothing up changes nothing', () => {
  const g = lay(DULL), before = JSON.stringify(g.cells);
  const beats = swipe(g, 0, 'right');
  assert.deepEqual(beats.map((b) => b.type), ['no']);
  assert.equal(JSON.stringify(g.cells), before);
  assert.equal(g.turn, 0);
});

test('pills roll the way you swiped', () => {
  for (const [way, i] of [['left', 24], ['right', 23]]) {
    // Row 3 becomes G G T G: swapping cells 23 and 24 lines up three.
    const g = lay(put(DULL, 3, 'GGTGRTV'));
    const roll = swipe(g, i, way).find((b) => b.type === 'roll');
    assert.equal(roll.lean, way);
    for (const m of roll.moves) assert.equal(Math.sign((m.to % 7) - (m.from % 7)), way === 'left' ? -1 : 1);
    assert.equal(roll.fresh.length, 3);
    assert.ok(roll.fresh.every((f) => (way === 'left' ? f.to % 7 >= 4 : f.to % 7 <= 2)));
  }
});

test('four in a line makes a Shufflease tablet, and it clears the line you swipe it along', () => {
  const g = lay(put(put(DULL, 3, 'GGTGRTV'), 2, 'RTGSVRT'));
  g.cells[25] = { id: 900, kind: 'pill', med: G, power: null }; // G G T G G below, so five: make it four
  g.cells[21] = { id: 901, kind: 'pill', med: V, power: null };
  const first = swipe(g, 16, 'down').find((b) => b.type === 'clear');
  assert.equal(first.made[0].power, 'fizz');

  const h = lay(DULL);
  h.cells[24].power = 'fizz';
  const across = swipe(h, 24, 'right').find((b) => b.type === 'clear');
  assert.deepEqual(across.gone.map((p) => Math.floor(p.i / 7)), Array(7).fill(3));
  const v = lay(DULL);
  v.cells[24].power = 'fizz';
  const down = swipe(v, 24, 'down').find((b) => b.type === 'clear');
  assert.deepEqual(down.gone.map((p) => p.i % 7), Array(7).fill(3));
});

test('a splash clears what is around it', () => {
  const g = lay(DULL);
  g.cells[24].power = 'splash';
  assert.equal(swipe(g, 24, 'up').find((b) => b.type === 'clear').gone.length, 13);
});

test('a sugar pill goes with anything and helps everyone on the steps', () => {
  const g = lay(put(DULL, 3, 'GTGRTVS'));
  g.cells[22] = { id: 900, kind: 'pill', med: null, power: 'sugar' };
  g.cells[23] = { id: 901, kind: 'pill', med: V, power: null };
  g.cells[16] = { id: 902, kind: 'pill', med: G, power: null };
  g.folk[0].needs = [{ med: R, left: 20, of: 20 }];
  const e = swipe(g, 16, 'down').find((b) => b.type === 'clear');
  assert.equal(e.sugar, 1);
  assert.equal(e.given.filter((d) => d.med === R).reduce((n, d) => n + d.n, 0), RULES.sugarDoses);
});

test('a bottle leaves by the front door and bowls everyone down', () => {
  const g = lay(put(DULL, 3, 'BVSGRTV'));
  g.folk[0].pos = 4;
  const beats = swipe(g, 21, 'left');
  assert.equal(beats[0].type, 'out');
  assert.equal(beats[0].now.folk[0].pos, 4 - RULES.bowlBack);
  assert.ok(!g.cells.some((p) => p.kind === 'bottle'));
});

test('bottles only leave when the shop leans left', () => {
  const g = lay(put(put(DULL, 3, 'BGTGGVS'), 4, 'RSVSTVR'));
  assert.ok(!swipe(g, 23, 'right').some((b) => b.type === 'out') || g.lean === 'left');
  assert.ok(g.cells.some((p) => p.kind === 'bottle'));
});

test('bowling never puts two people on one step', () => {
  const g = lay(put(DULL, 3, 'BVSGRTV'));
  const make = (pos) => ({ ...structuredClone(g.folk[0]), id: 1000 + pos, pos });
  g.folk = [make(0), make(1), make(2), make(5)];
  const { folk } = swipe(g, 21, 'left')[0].now;
  assert.deepEqual(folk.map((z) => z.pos), [0, 1, 2, 3]);
});

test('matching beside a cone removes it, and cones cannot be swapped', () => {
  const g = lay(put(DULL, 3, 'GGTGCTV'));
  assert.equal(swipe(g, 25, 'left')[0].type, 'no');
  const e = swipe(g, 23, 'right').find((b) => b.type === 'clear');
  // G G _ G: the three line up at 21, 22 and 23, so the cone two along stays put
  assert.ok(!e.gone.some((p) => p.kind === 'cone'));
  const h = lay(put(DULL, 3, 'GGTCRTV'));
  h.cells[16] = { id: 900, kind: 'pill', med: G, power: null };
  assert.ok(swipe(h, 16, 'down').find((b) => b.type === 'clear').gone.some((p) => p.kind === 'cone'));
});

test('doses go to whoever is nearest the door and wants them', () => {
  const g = lay(put(DULL, 3, 'GGTGRTV'));
  const [a] = g.folk;
  g.folk.push({ ...structuredClone(a), id: 999, pos: 3, needs: [{ med: G, left: 2, of: 8 }] });
  a.needs = [{ med: G, left: 8, of: 8 }];
  const e = swipe(g, 23, 'right').find((b) => b.type === 'clear');
  assert.deepEqual(e.given.map((d) => [d.id, d.n]), [[999, 2], [a.id, 1]]);
  assert.equal(e.cured[0].id, 999);
});

test('a tradie takes the first medicine before the second, the Founder takes any', () => {
  const g = createShop({ shape: FULL, meds: 5, send: [['tradie', 0]] }, { rng: seeded(1) });
  assert.equal(wanted(g.folk[0]).length, 1);
  const f = createShop({ shape: FULL, meds: 5, send: [['founder', 0]] }, { rng: seeded(1) });
  assert.equal(wanted(f.folk[0]).length, 3);
  assert.equal(new Set(f.folk[0].needs.map((n) => n.med)).size, 3);
});

test('the pestle clears one medicine and does not use up a move', () => {
  const g = lay(DULL);
  assert.deepEqual(pestle(g, 0), []);
  g.charge = 1;
  const beats = pestle(g, 0);
  assert.ok(beats[1].gone.every((p) => p.med === T));
  assert.equal(g.turn, 0);
  assert.equal(g.charge, 0);
});

test('someone inside costs a hinge, unless the Paddington brace holds', () => {
  for (const [perks, hinges] of [[{}, RULES.hinges - 1], [{ braces: 1 }, RULES.hinges]]) {
    const g = createShop({ shape: FULL, meds: 5, send: [['jogger', 0], ['shuffler', 9]] }, { rng: seeded(3), perks });
    Object.assign(g.folk[0], { pos: RULES.steps - 1, wait: 1, needs: [{ med: T, left: 99, of: 99 }] });
    swipe(g, moves(g)[0].a, moves(g)[0].way);
    assert.equal(g.hinges, hinges);
  }
});

test('whole games keep the shelf full, the steps in order and the money whole', () => {
  for (const shift of [...SHIFTS, lateNight(9)]) for (let k = 0; k < 2; k++) {
    const { g, turns } = play(shift, 4, seeded(k + 40));
    assert.notEqual(g.phase, 'open', `${shift.id} never ended`);
    assert.ok(turns < 400);
    g.cells.forEach((p, i) => assert.equal(Boolean(p), g.open[i]));
    assert.equal(new Set(g.cells.filter(Boolean).map((p) => p.id)).size, g.cells.filter(Boolean).length);
    assert.ok(Number.isInteger(g.till) && g.till >= 0);
    if (g.phase === 'won') assert.ok(g.cures <= g.total);
  }
});

test('gaps in the shelf have nothing beside them', () => {
  const g = createShop(SHIFTS[3], { rng: seeded(1) });
  const gap = g.open.indexOf(false);
  assert.equal(beside(g, gap - 1, 'right'), -1);
});

test('everyone who can turn up is in the shared roster and gets introduced', () => {
  const folk = new Set([...SHIFTS, lateNight(4), lateNight(7)].flatMap((s) => s.send.map(([type]) => type)));
  for (const type of folk) assert.ok(ZOMBIES[type] && FOLK[type] && MEET[type], type);
});

test('progress is remembered and survives a bad save', () => {
  const saved = {}, storage = { getItem: (k) => saved[k] ?? null, setItem: (k, v) => { saved[k] = v; } };
  const p = openProgress(storage);
  p.clear('s1', true); p.clear('s1', false); p.buy('jar'); p.hireFergus();
  const q = openProgress(storage);
  assert.equal(q.shift('s1'), 2);
  assert.ok(q.open(SHIFTS, 1) && !q.open(SHIFTS, 2) && q.fergus && q.stock.jar === 1);
  saved['pharmageddon.match.v1'] = '{"shifts":{"s1":1},"stock":{"hinge":"2","jar":99,"pocket":-4},"late":"z"}';
  const bent = openProgress(storage);
  assert.deepEqual(bent.stock, { hinge: 0, pocket: 0, wax: 0, jar: 2 });
  assert.equal(bent.late, 0);
  assert.ok(createShop(SHIFTS[0], { rng: seeded(1), stock: bent.stock }).hinges > 0);
  saved['pharmageddon.match.v1'] = '{nope';
  assert.equal(openProgress(storage).shift('s1'), 0);
});

test('late nights give the Founder room, and holey shelves get one bottle', () => {
  const boss = lateNight(4), at = boss.send.findIndex(([type]) => type === 'founder');
  assert.ok(boss.send.slice(at + 1).every(([, gap]) => gap >= 6));
  for (const n of [5, 12, 19]) assert.equal(lateNight(n).bottles, 1);
});

test('Maximum Daily Dose cures the steps, dents the Founder and leaves the shelf alone', () => {
  const g = lay(DULL, { send: [['founder', 0], ['shuffler', 0]] });
  const boss = g.folk[0];
  const crowd = ['tradie', 'jogger'].map((type, k) => ({ id: 800 + k, type, pos: k + 1, wait: 1, turns: 0, needs: FOLK[type].needs.map((n) => ({ med: T, left: n, of: n })) }));
  g.folk.push(...crowd);
  const shelf = JSON.stringify(g.cells), beats = legend(g);
  assert.deepEqual(beats.map((b) => b.type), ['legend']);
  assert.deepEqual(g.folk, [boss]);
  assert.deepEqual(boss.needs.map((n) => n.left), [12, 12, 12]);
  assert.deepEqual([g.cures, g.combo, g.turn, beats[0].cured.length, JSON.stringify(g.cells)], [2, 2, 0, 2, shelf]);
  legend(g); g.queue = [];
  assert.deepEqual(legend(g).map((b) => b.type), ['legend', 'won']);
  assert.deepEqual(legend(g), []);
});
