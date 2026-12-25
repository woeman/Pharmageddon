import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { START, PLACES, RIVAL_SPOTS, INTERN_SPOTS, SIGN_SPOTS, BUILDINGS, PROPS, BRIDGES, seeded } from '../src/town/layout.js';
import { buildGrid, scatterTrees, route, nearestFree, move } from '../src/town/walk.js';
import { sampler, ROAD } from '../src/town/terrain.js';
import { createFolk } from '../src/town/folk.js';
import { openTown, OUTFITS } from '../src/town/save.js';
import { LOOKS, folder } from '../src/town/looks.js';
import { openBusiness, jobRate, GOOD_DAY, RENOVATIONS, HOURS_KEPT } from '../src/shared/economy.js';
import { heroStage, reputation, staff, STAGES } from '../src/shared/progress.js';
import { PAGES, pageFor, payLine } from '../src/shared/modes.js';
import { openRoster } from '../src/shared/roster.js';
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

test('nothing but reeds stands in the river', () => {
  const ground = sampler();
  for (const [name, x, y] of [...PROPS, ...BUILDINGS.map((b) => [b.id, b.x, b.y]), ...SIGN_SPOTS.map(([a, b]) => ['sign', a, b])]) {
    if (name !== 'reeds') assert.ok(ground.waterPast(x, y) > 4, `${name} at ${x},${y}`);
  }
});

test('nothing hides the big bridge, and the street runs straight onto it', () => {
  const b = BRIDGES.find((q) => q.across), ground = sampler();
  for (const [name, x, y] of [...BUILDINGS.map((q) => [q.id, q.x, q.y]), ...PROPS, ...trees]) {
    const [w, h] = size(name);
    assert.ok(y <= b.y0 || y - h >= b.y1 || x + w / 2 <= b.x0 || x - w / 2 >= b.x1, `${name} at ${x},${y} covers the bridge`);
  }
  // The far girder starts where the deck does, so no street may run under it.
  for (let x = b.x0 + 1; x < b.x1; x++) assert.notEqual(ground.at(x, b.y0 - 6), ROAD, `the street is cut by the railing at ${x}`);
  const hero = { x: b.x0 - 20, y: (b.y0 + b.y1) / 2 };
  for (let i = 0; i < 200; i++) move(grid, hero, 3.4, 0);
  assert.ok(hero.x > b.x1, `stuck on the bridge at ${hero.x}`);
});

test('nobody sprints through a railing, even when a frame is slow', () => {
  const b = BRIDGES.find((q) => q.across), middle = (b.y0 + b.y1) / 2;
  for (const way of [-1, 1]) for (const stride of [2, 10.25, 40]) {
    const hero = { x: (b.x0 + b.x1) / 2, y: middle };
    for (let i = 0; i < 30; i++) move(grid, hero, 0, way * stride);
    assert.ok(hero.y > b.y0 && hero.y < b.y1, `over the side at ${hero.y}`);
  }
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

test('every art style can draw the whole town', () => {
  const clothes = [...Object.keys(OUTFITS).filter((id) => id !== 'town'), 'stage1', 'stage2', 'stage3', 'stage4'].map((id) => `hero-${id}`);
  for (const { id } of LOOKS) {
    for (const name of ['things', 'folk', 'faces', 'vista', 'room-city', 'room-paddington', 'room-wynnum', ...clothes]) assert.ok(existsSync(file(`${folder(id)}/${name}.webp`)), `${id} ${name}`);
    assert.ok(existsSync(file(`assets/town/looks/${id}.webp`)), `${id} has a preview`);
    assert.match(readFileSync(file(`src/town/looks/${id}.js`), 'utf8'), /^export function create\(/m, id);
    if (id === 'pixel') continue;
    const sheet = json(`${folder(id)}/sheet.json`);
    for (const name of [...PROPS, ...trees].map((p) => p[0]).concat(BUILDINGS.map((b) => b.id))) assert.ok(sheet.things[name], `${id} ${name}`);
  }
});

test('the town remembers its art style, and shrugs off one it does not know', () => {
  const box = storage(), town = openTown(box);
  assert.equal(town.data.look, 'pixel');
  town.data.look = 'paper'; town.save();
  assert.equal(openTown(box).data.look, 'paper');
  assert.equal(openTown(storage({ 'pharmageddon.town.v1': { look: 'crayon' } })).data.look, 'pixel');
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
  shop.bank('fling', { cash: 100, cures: 5, takings: 400 });
  assert.equal(shop.income(), base + jobRate(400, 'fling'));
  shop.bank('match', { cash: 50, cures: 5, takings: 100 });
  const both = base + jobRate(400, 'fling') + jobRate(100, 'match');
  assert.equal(shop.income(), both);
  shop.bank('match', { cash: 0, cures: 0, takings: 20 }); // a bad day doesn't undo a good one
  assert.equal(shop.income(), both);
  shop.bank('match', { cash: 0, cures: 5, takings: 80 }); // and a fair one is worth a full hour
  assert.equal(shop.income(2), both + 30);
  // Three good games are three hours' trade, on top of the hour that has passed.
  // The bad day adds a bit under a third of one.
  assert.equal(shop.till(HOUR), Math.floor((4 + 20 / (400 / 6)) * both));
  assert.equal(shop.till(90 * HOUR), HOURS_KEPT * both);
  const got = shop.collect(HOUR);
  assert.equal(shop.cash, 150 + got);
  assert.equal(openBusiness(box).till(HOUR), 0);
  assert.equal(shop.till(0), 0); // a clock set back gives nothing
  assert.ok(payLine(shop, 'fling').includes(`$${jobRate(400, 'fling')} an hour`));
  assert.equal(jobRate(0), 0);
  assert.equal(jobRate(1e9, 'siege'), 120);
  for (const { id } of PAGES) assert.ok(GOOD_DAY[id] > 0, `${id} says what a good day takes`);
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
  const box = storage({ 'pharmageddon.fling.v1': { mack: true }, 'pharmageddon.garden.v1': { sione: true }, 'pharmageddon.match.v1': { fergus: true } });
  const town = openTown(box);
  assert.deepEqual(staff(box), ['Mack', 'Sione', 'Fergus']);
  town.rescue('Priya');
  town.rescue('Mack');
  assert.deepEqual(staff(box).sort(), ['Fergus', 'Mack', 'Priya', 'Sione']);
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

test('losing on purpose does not fill the till', () => {
  const shop = openBusiness(storage());
  shop.bank('siege', { cash: 0, cures: 40, takings: 900 });
  const good = shop.till(0);
  for (let i = 0; i < 20; i++) shop.bank('siege', { cash: 0, cures: 0, takings: 0 });
  assert.equal(shop.till(0), good);
});

test('a page left open does not undo what another page saved', () => {
  const box = storage(), town = openBusiness(box);
  town.earn(10);
  openBusiness(box).bank('siege', { cash: 500, cures: 9, takings: 500 });
  assert.equal(town.cash, 510);
  town.earn(5, 1);
  assert.equal(openBusiness(box).cash, 515);
  assert.equal(openBusiness(box).best('siege'), 500);
});

test('damaged saves are mended, not played on', () => {
  const box = storage({
    'pharmageddon.business.v1': { cash: 50, cures: 2, shifts: 'q', tillFrom: 'x', best: { siege: 'zz', swipe: 90 }, levels: { city: 99, wynnum: -4 } },
    'pharmageddon.town.v1': { interns: { Priya: null }, outfits: 'all', wearing: 'toString', x: 'left', stage: null },
    'pharmageddon.battle.v1': { active: 'yeti', onCall: 'toString', pets: { yeti: {}, possum: { xp: 3 } }, notes: { possum: { shrug: 'sly', hop: ['sly', 'loud'] } } },
  });
  const shop = openBusiness(box), town = openTown(box), roster = openRoster(box);
  assert.deepEqual([shop.till(0), shop.best('siege'), shop.best('swipe'), shop.level('city'), shop.level('wynnum')], [0, 0, 90, 3, 0]);
  assert.equal(shop.renovate('city'), false);
  assert.deepEqual([town.data.wearing, town.data.outfits, town.data.x, town.chat('Priya')], ['town', ['town'], null, 1]);
  assert.ok(!roster.has('yeti') && roster.has('possum') && roster.has(roster.active));
  assert.equal(roster.onCall, null);
  assert.deepEqual([roster.note('possum', 'shrug'), roster.note('possum', 'hop')], [[], ['sly']]);
  for (const junk of [5, 'hello', [1]]) assert.ok(reputation(storage({ 'pharmageddon.battle.v1': junk, 'pharmageddon.town.v1': junk })).total >= 0);
});
