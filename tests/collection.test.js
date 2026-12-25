import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { CARD, endNews, filled, headlines, newsText, openCollection, PAY, prescribe, progress, scriptText, settle, shelf, tally } from '../src/shared/collection.js';
import { dayOf, readDiary } from '../src/shared/diary.js';
import { openBusiness } from '../src/shared/economy.js';
import { earnText, LEVELS, OUTFITS, PET_NAMES, PET_PRIZES, TROPHIES } from '../src/shared/prizes.js';
import { PAGES } from '../src/shared/pages.js';
import { openRoster } from '../src/shared/roster.js';
import { openTown } from '../src/town/save.js';
import { folder, LOOKS } from '../src/town/looks.js';
import { PETS } from '../src/modes/battle/config.js';

const at = (path) => new URL(`../${path}`, import.meta.url);
const world = JSON.parse(readFileSync(at('data/world.json')));
function store(saves = {}) {
  const kept = new Map(Object.entries(saves).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]));
  return { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k), kept };
}
const VETERAN = {
  'pharmageddon.business.v1': { cash: 100, cures: 1200, best: { siege: 3400, swipe: 900, fling: 120, chase: 400 }, levels: { city: 2, paddington: 1 } },
  'pharmageddon.battle.v1': { active: 'possum', beaten: { bulk: 1, wellness: 2, app: 1, night: 1 }, pets: { ponyo: { xp: 13, training: [] }, possum: { xp: 8, training: [] } } },
  'pharmageddon.town.v1': { met: true, outfits: ['siege'], wearing: 'siege', interns: { Priya: 1 } },
};
/** Do all of a day's scripts, whatever they are. */
function fillDay(storage) {
  const business = openBusiness(storage);
  for (const p of PAGES) business.bank(p.id, { cures: 20, takings: 9000 });
  business.earn(5, 20);
  const legend = JSON.parse(storage.getItem('pharmageddon.legend') ?? '{"used":0,"games":{}}');
  storage.setItem('pharmageddon.legend', JSON.stringify({ ...legend, used: legend.used + 1 }));
}
const clock = (t, day) => t.mock.timers.enable({ apis: ['Date'], now: new Date(2027, 0, day, 12) });

test('the counts of levels match the games', async () => {
  const names = { fling: 'LEVELS', garden: 'NIGHTS', glide: 'ROUNDS', match: 'SHIFTS', platform: 'SHEETS', runner: 'ROUTES', stealth: 'NIGHTS', tower: 'SHIFTS', chase: 'SCENES' };
  assert.deepEqual(Object.keys(names).sort(), Object.keys(LEVELS).sort());
  for (const [id, name] of Object.entries(names)) assert.equal(LEVELS[id].of, (await import(`../src/modes/${id}/config.js`))[name].length, id);
  const { GRADES } = await import('../src/modes/league/config.js');
  const last = (id) => TROPHIES.find((t) => t.id === id).need[2];
  assert.equal(last('autochess'), Object.keys(GRADES).length);
  assert.equal(last('allgames'), PAGES.length);
  assert.equal(last('super'), PAGES.length);
  assert.equal(last('outfits'), Object.keys(OUTFITS).length);
  assert.equal(last('pets'), Object.keys(PETS).length);
});

test('a new player starts with nothing but three scripts', () => {
  const s = store();
  assert.deepEqual(settle(s), []);
  assert.deepEqual(tally(s), [0, 3]);
  assert.equal(shelf(s).some((t) => t.id === 'story'), false);
  assert.equal(openTown(s).owns('gold'), false);
});

test('an old save is credited once, and loses nothing', () => {
  const s = store(VETERAN), news = settle(s);
  assert.ok(news.length && news.every((n) => n.past));
  assert.match(headlines(news)[0], /^Your work so far has earned .+ in the staff room\.$/);
  for (const id of ['siege', 'brunch', 'guernsey', 'jacaranda']) assert.ok(openTown(s).owns(id), id);
  assert.equal(openTown(s).data.wearing, 'siege');
  assert.equal(openRoster(s).active, 'possum');
  assert.equal(openBusiness(s).cash, 100);
  assert.deepEqual(settle(s), []);
});

test('scripts are the same all day, change overnight, and can always be filled', () => {
  const kinds = new Set();
  for (let d = 0; d < 400; d++) {
    const now = new Date(2027, 0, 1 + d, 9).getTime(), s = store(d % 2 ? VETERAN : {}), one = prescribe(s, now);
    assert.deepEqual(one, prescribe(s, now + 3600e3 * 10));
    assert.equal(one.list.length, 3);
    for (const x of one.list) {
      kinds.add(x.kind);
      assert.ok(x.need > 0 && x.need <= 5000, JSON.stringify(x));
      assert.equal(filled(x, s, now), 0);
      assert.doesNotMatch(scriptText(x, (id) => id), /undefined|NaN/);
    }
  }
  assert.deepEqual([...kinds].sort(), ['cures', 'earn', 'goes', 'street', 'takings', 'variety']);
});

test('a day pays once, for each script and for the stamp', (t) => {
  clock(t, 5);
  const s = store(VETERAN); settle(s); fillDay(s);
  const before = openBusiness(s).cash, news = settle(s);
  assert.equal(news.filter((n) => n.type === 'script').length, 3);
  assert.equal(news.filter((n) => n.type === 'stamp').length, 1);
  assert.equal(openBusiness(s).cash - before, PAY.script * 3 + PAY.day);
  assert.ok(openTown(s).owns('pyjamas'));
  fillDay(s);
  assert.equal(settle(s).filter((n) => ['script', 'stamp'].includes(n.type)).length, 0);
});

test('stamps need new days: the clock going back earns none, a missed day loses none', (t) => {
  const s = store(); clock(t, 5); settle(s);
  const stamps = (day) => { t.mock.timers.setTime(new Date(2027, 0, day, 12).getTime()); settle(s); fillDay(s); settle(s); return openCollection(s).stamps; };
  assert.equal(stamps(5), 1);
  assert.equal(stamps(4), 1);
  assert.equal(stamps(5), 1);
  assert.equal(stamps(9), 2);
  assert.ok(openRoster(s).has('quokka'));
  for (let day = 10; day < 10 + CARD - 3; day++) stamps(day);
  t.mock.timers.setTime(new Date(2027, 0, 30, 12).getTime()); settle(s); fillDay(s);
  assert.deepEqual(settle(s).find((n) => n.type === 'card'), { type: 'card', cash: PAY.card });
  for (const id of ['reef', 'tartan']) assert.ok(openTown(s).owns(id), id);
});

test('the diary forgets the day but keeps the best one, and ignores an empty go', (t) => {
  clock(t, 5);
  const s = store(), b = openBusiness(s);
  b.bank('siege', { cures: 0, takings: 0 });
  assert.deepEqual(readDiary(s).games, {});
  b.bank('siege', { cures: 70, takings: 300 }); b.earn(5, 2);
  assert.equal(readDiary(s).bestDay, 72);
  t.mock.timers.setTime(new Date(2027, 0, 6, 0, 1).getTime());
  assert.deepEqual(readDiary(s).games, {});
  assert.equal(readDiary(s).bestDay, 72);
  assert.equal(dayOf(), '2027-01-06');
});

test('a prize survives a town or battle page that was already open', () => {
  const s = store({ ...VETERAN, 'pharmageddon.battle.v1': {} }), town = openTown(s), roster = openRoster(s);
  s.setItem('pharmageddon.collection.v1', JSON.stringify({ started: true, outfits: ['opal'], pets: ['wombat'] }));
  assert.ok(town.owns('opal'));
  town.wear('opal'); town.save(); roster.save?.();
  assert.equal(openTown(s).data.wearing, 'opal');
  assert.ok(openRoster(s).has('wombat'));
});

test('earned outfits cannot be bought', () => {
  const s = store({ 'pharmageddon.business.v1': { cash: 99999, cures: 0 } }), town = openTown(s), b = openBusiness(s);
  for (const [id, o] of Object.entries(OUTFITS)) if (o.earn) assert.equal(town.buy(id, b), false, id);
  assert.equal(b.cash, 99999);
});

test('damaged saves do no harm', () => {
  for (const bad of ['null', '[]', '7', '{', '{"medals":7,"outfits":{"gold":1},"pets":"wombat","scripts":{"day":"x"},"seen":3,"stamps":"lots"}', '{"medals":{"siege":99},"outfits":["nope","toString"],"pets":["dragon"],"stamps":-4}']) {
    const s = store({ 'pharmageddon.collection.v1': bad, 'pharmageddon.diary.v1': bad, 'pharmageddon.legend': bad, 'pharmageddon.story.v1': bad, 'pharmageddon.league.v1': bad });
    settle(s); endNews(s);
    const box = openCollection(s);
    assert.equal(box.stamps, 0, bad);
    assert.ok(box.medalCount <= TROPHIES.length * 3);
    assert.equal(openTown(s).owns('gold'), false);
    assert.equal(openRoster(s).has('dragon'), false);
  }
  assert.deepEqual(settle(null), []);
  assert.equal(endNews(null), '');
});

test('a finished game of everything reaches every prize', () => {
  const full = { fling: 3, garden: 2, match: 2, chase: 2, tower: 2, runner: 2, stealth: { a: true }, platform: { a: true }, glide: { a: true } };
  const saves = Object.fromEntries(Object.entries(LEVELS).map(([id, l]) => [`pharmageddon.${id}.v1`, { gus: true, noor: true, juno: true, [l.part]: Object.fromEntries(Array.from({ length: l.of }, (_, i) => [`l${i}`, full[id]])) }]));
  const rivals = Object.fromEntries(world.battler.rivals.map((r) => [r.id, 1]));
  const s = store({
    ...saves,
    'pharmageddon.business.v1': { cash: 0, cures: 6000, best: Object.fromEntries(PAGES.map((p) => [p.id, 99999])), levels: { city: 3, paddington: 3, wynnum: 3 } },
    'pharmageddon.battle.v1': { beaten: rivals, pets: Object.fromEntries(Object.keys(PETS).map((id) => [id, { xp: 999, training: [] }])) },
    'pharmageddon.town.v1': { met: true, outfits: Object.keys(OUTFITS).filter((id) => OUTFITS[id].cost), interns: Object.fromEntries(world.interns.map((i) => [i.name, 1])) },
    'pharmageddon.league.v1': { won: [true, true, true] },
    'pharmageddon.legend': { used: 20, games: Object.fromEntries(PAGES.map((p) => [p.id, 1])) },
    'pharmageddon.story.v1': { done: Array.from({ length: 14 }, (_, i) => i) },
    'pharmageddon.diary.v1': { bestDay: 600 },
    'pharmageddon.collection.v1': { started: true, stamps: 30 },
  });
  settle(s);
  const box = openCollection(s), short = TROPHIES.filter((t) => box.medals[t.id] < 3).map((t) => [t.id, progress(s)[t.id]]);
  assert.deepEqual(short, []);
  assert.equal(box.outfits.length, Object.values(OUTFITS).filter((o) => o.earn).length);
  assert.equal(box.pets.length, Object.keys(PET_PRIZES).length);
});

test('every prize has its words and its pictures', () => {
  assert.equal(Object.keys(OUTFITS).length, 20);
  assert.equal(TROPHIES.length, 27);
  for (const [id, o] of Object.entries(OUTFITS)) {
    assert.ok(o.name && o.blurb && (id === 'town' || o.cost > 0 !== Boolean(o.earn)), id);
    if (o.earn) assert.doesNotMatch(earnText(o.earn), /undefined/);
    for (const n of id === 'town' ? [1, 2, 3, 4].map((i) => `stage${i}`) : [id]) {
      assert.ok(existsSync(at(`assets/collection/hero/${n}.webp`)), n);
      for (const l of LOOKS) assert.ok(existsSync(at(`${folder(l.id)}/hero-${n}.webp`)), `${l.id} ${n}`);
    }
  }
  for (const id of Object.keys(PET_PRIZES)) {
    const p = world.battler.pets.find((x) => x.id === id);
    assert.equal(p.name, PET_NAMES[id]);
    assert.ok(PETS[id] && p.species && p.bio, id);
    assert.ok(existsSync(at(`assets/battle/pet-${id}.webp`)));
  }
  for (const l of LOOKS) assert.ok(existsSync(at(`${folder(l.id)}/pets.webp`)), l.id);
  for (const t of TROPHIES) {
    assert.ok(t.name && t.blurb && t.ask.length === 3 && t.need.every((n) => n > 0), t.id);
    assert.ok(newsText({ type: 'trophy', id: t.id, grade: 1 }).includes(t.name));
  }
  for (const f of ['trophies', 'racks', 'stamp']) assert.ok(existsSync(at(`assets/collection/${f}.webp`)));
});
