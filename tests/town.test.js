import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { START, PLACES, RIVAL_SPOTS, INTERN_SPOTS, SIGN_SPOTS, BUILDINGS, PROPS, seeded } from '../src/town/layout.js';
import { buildGrid, scatterTrees, route, nearestFree } from '../src/town/walk.js';
import { createFolk } from '../src/town/folk.js';
import { openTown, OUTFITS } from '../src/town/save.js';
import { openBusiness, jobRate, RENOVATIONS, HOURS_KEPT } from '../src/shared/economy.js';
import { heroStage, reputation, staff, STAGES } from '../src/shared/progress.js';
import { PAGES, pageFor, payLine } from '../src/shared/modes.js';
import { readWorld } from '../src/shared/world.js';
import { createSiege } from '../src/modes/siege/sim.js';

const file = (f) => new URL(`../${f}`, import.meta.url);
const json = (f) => JSON.parse(readFileSync(file(f)));
const atlas = json('assets/town/atlas.json'), world = readWorld(json('data/world.json'));
const size = (name) => atlas.things[name].slice(2);
const trees = scatterTrees(size), grid = buildGrid(size, trees);
const HOUR = 3600e3;
function storage(saved = {}) {
  const box = new Map(Object.entries(saved).map(([k, v]) => [k, JSON.stringify(v)]));
  return { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v) };
}
/** Can he walk close enough to use it? */
function reaches(x, y, within) {
  const steps = route(grid, START, { x, y });
  if (!steps) return false;
  const end = steps.at(-1) ?? START;
  return Math.hypot(end.x - x, (end.y - y) * 1.25) < within;
}

test('every door, person and sign in town can be walked to', () => {
  for (const p of PLACES) assert.ok(reaches(p.x, p.y, 28), p.id);
  for (const [id, [x, y]] of Object.entries(RIVAL_SPOTS)) assert.ok(reaches(x, y + 14, 30), id);
  for (const [id, [x, y]] of Object.entries(INTERN_SPOTS)) assert.ok(reaches(x, y + 14, 30), id);
  SIGN_SPOTS.forEach(([x, y], i) => assert.ok(reaches(x, y + 10, 24), `sign ${i} at ${x},${y}`));
});

test('the town uses only art, words and people that exist', () => {
  for (const name of [...PROPS, ...trees].map((p) => p[0]).concat(BUILDINGS.map((b) => b.id))) assert.ok(atlas.things[name], name);
  for (const p of PLACES) for (const id of p.modes ?? []) assert.ok(world.mode(id), id);
  for (const { id, page } of PAGES) {
    assert.ok(world.mode(id)?.setup, id);
    assert.ok(existsSync(file(page)), page);
  }
  for (const r of world.battler.rivals) assert.ok(RIVAL_SPOTS[r.id] && atlas.things[`r-${r.id}`] && atlas.faces[`r-${r.id}`], r.id);
  for (const i of world.interns) assert.ok(i.age >= 21 && INTERN_SPOTS[i.name] && atlas.faces[i.name.toLowerCase()], i.name);
  const looks = [...Object.keys(OUTFITS).filter((id) => id !== 'town'), 'stage1', 'stage2', 'stage3', 'stage4'];
  for (const id of looks) assert.ok(existsSync(file(`assets/town/hero-${id}.webp`)), id);
  assert.equal(pageFor('nothing'), undefined);
});

test('zombies are cured, pay, and stop guarding the intern', () => {
  const folk = createFolk(grid, { rng: seeded(3) }), name = 'Priya';
  assert.ok(folk.guarded(name));
  let paid = 0;
  for (const z of folk.folk.filter((p) => p.guards === name)) {
    for (let i = 0; i < 9 && z.kind === 'zombie'; i++) paid += folk.dose(z);
  }
  assert.ok(paid > 0);
  assert.ok(!folk.guarded(name));
  assert.deepEqual(folk.events.filter((e) => e.type === 'freed').map((e) => e.name), [name]);
  assert.ok(!createFolk(grid, { rng: seeded(3), rescued: () => true }).folk.some((p) => p.guards));
});

test('nobody wanders into the river or a wall', () => {
  const folk = createFolk(grid, { rng: seeded(8) }), hero = nearestFree(grid, START.x, START.y);
  for (let t = 0; t < 60; t += 0.05) folk.step(0.05, hero, false);
  for (const p of folk.folk) assert.ok(grid.free(p.x, p.y), `${p.type} at ${p.x},${p.y}`);
});

test('every game adds to one income for the three pharmacies', () => {
  const box = storage(), shop = openBusiness(box), base = shop.income();
  assert.equal(shop.till(0), 0);
  shop.bank('siege', { cash: 100, cures: 5, takings: 400 });
  assert.equal(shop.income(), base + jobRate(400));
  shop.bank('swipe', { cash: 50, cures: 5, takings: 100 });
  const both = base + jobRate(400) + jobRate(100);
  assert.equal(shop.income(), both);
  shop.bank('swipe', { cash: 0, cures: 0, takings: 20 }); // a bad day doesn't undo a good one
  assert.equal(shop.income(), both);
  assert.equal(shop.income(2), both + 30);
  // Three games are three hours' trade, on top of the hour that has passed.
  assert.equal(shop.till(HOUR), 4 * both);
  assert.equal(shop.till(90 * HOUR), HOURS_KEPT * both);
  const got = shop.collect(HOUR);
  assert.equal(shop.cash, 150 + got);
  assert.equal(openBusiness(box).till(HOUR), 0);
  assert.equal(shop.till(0), 0); // a clock set back gives nothing
  assert.ok(payLine(shop, 'siege').includes(`$${jobRate(400)} an hour`));
  assert.equal(jobRate(0), 0);
  assert.equal(jobRate(1e9), 250);
});

test('doing up the pharmacies gives every game a head start', () => {
  const shop = openBusiness(storage());
  assert.equal(shop.renovate('city'), false);
  shop.earn(RENOVATIONS[0] * 3);
  const before = shop.income();
  for (const id of ['city', 'paddington', 'wynnum']) assert.ok(shop.renovate(id), id);
  assert.equal(shop.cash, 0);
  assert.deepEqual(shop.perks(), { charge: 0.3, braces: 1 });
  assert.equal(shop.income(), Math.round(before * 1.25));
  assert.equal(createSiege({ perks: shop.perks() }).charge, 0.3);
});

test('the hero gets more epic the more of the game is played', () => {
  const box = storage(), shop = openBusiness(box);
  assert.equal(heroStage(box), 1);
  assert.equal(heroStage(undefined), 1);
  let last = 1;
  for (const id of ['siege', 'fling', 'swipe', 'garden', 'battle', 'tower', 'match', 'glide', 'chase', 'platform']) {
    shop.bank(id, { cash: 5000, cures: 300, takings: 100 });
    for (const p of ['city', 'paddington', 'wynnum']) shop.renovate(p);
    const now = heroStage(box);
    assert.ok(now >= last);
    last = now;
  }
  assert.ok(reputation(box).total >= STAGES[3]);
  assert.equal(last, 4);
});

test('interns count as staff whichever game rescued them', () => {
  const box = storage({ 'pharmageddon.fling.v1': { mack: true }, 'pharmageddon.garden.v1': { sione: true } });
  const town = openTown(box);
  assert.deepEqual(staff(box), ['Mack', 'Sione']);
  town.rescue('Priya');
  town.rescue('Mack');
  assert.deepEqual(staff(box).sort(), ['Mack', 'Priya', 'Sione']);
  assert.equal(town.chat('Priya'), 1);
});

test('outfits are bought once and kept', () => {
  const box = storage(), shop = openBusiness(box), town = openTown(box);
  assert.equal(town.buy('siege', shop), false);
  shop.earn(OUTFITS.siege.cost);
  assert.ok(town.buy('siege', shop));
  assert.equal(shop.cash, 0);
  town.wear('town');
  town.wear('runner'); // not his yet
  assert.equal(openTown(box).data.wearing, 'town');
  assert.ok(openTown(box).owns('siege'));
});
