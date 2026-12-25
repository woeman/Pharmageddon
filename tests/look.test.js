import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { openCloset, HANGERS } from '../src/shared/look/closet.js';
import * as O from '../src/shared/look/options.js';
import { HEAD } from '../src/shared/look/head.js';
import { changed, heroWalks } from '../src/shared/look/hero.js';
import { PATTERNS } from '../src/shared/look/patterns.js';
import { pieces } from '../src/shared/look/portrait.js';
import { SETS } from '../src/shared/look/sets.js';
import { rigOf } from '../src/shared/look/walker.js';
import { OUTFITS } from '../src/shared/prizes.js';
import { openBusiness } from '../src/shared/economy.js';
import { colourName } from '../src/collection/mirror.js';
import { openTown } from '../src/town/save.js';

const at = (path) => new URL(`../assets/looks/${path}`, import.meta.url), json = (path) => JSON.parse(readFileSync(at(path)));
function store(saves = {}) {
  const kept = new Map(Object.entries(saves).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]));
  return { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)) };
}
const rich = (cash) => { const s = store({ 'pharmageddon.business.v1': { cash, cures: 1 } }); return { s, business: openBusiness(s) }; };
const HEX = /^#[0-9a-f]{6}$/;

test('nonsense in a save turns back into something he can wear', () => {
  assert.deepEqual(O.goodFace(null), O.FACE);
  assert.deepEqual(O.goodFace({ hair: 'constructor', skin: 'red', hat: 7, lashes: 'x' }).hair, O.FACE.hair);
  for (const odd of [null, 7, [], { coat: '__proto__', topCloth: 'x', legCloth: { print: 'toString', c: ['#12'] }, trim: 'url(x)' }]) {
    const w = O.goodClothes(odd);
    assert.deepEqual(Object.keys(w).sort(), Object.keys(O.CLOTHES).sort());
    assert.equal(w.coat, O.CLOTHES.coat); assert.equal(w.legCloth.print, O.CLOTHES.legCloth.print); assert.match(w.trim, HEX);
  }
  const mine = { ...O.CLOTHES, trim: '#123456' };
  assert.equal(O.goodClothes(mine).trim, '#123456', 'any mixed colour is allowed');
});

test('he starts as himself, so the original paintings are used', () => {
  assert.equal(changed(store()), false);
  assert.equal(heroWalks(store(), 'pixel', 'town', 'x.webp'), null);
  assert.equal(changed(store({ 'pharmageddon.town.v1': { wearing: 'made' } })), true);
  assert.equal(changed(store({ 'pharmageddon.mirror.v1': { face: { hair: 'afro' } } })), true);
});

test('every hairstyle, hat and so on can be drawn, big and small', () => {
  const lists = { hair: O.HAIRS, eyewear: O.EYEWEAR, hat: O.HATS, beard: O.BEARDS, marks: O.MARKS, earrings: O.EARRINGS, piercing: O.PIERCINGS };
  for (const [part, list] of Object.entries(lists)) assert.deepEqual(Object.keys(list).filter((id) => !HEAD[part].includes(id) && id !== 'bald'), [], part);
  const { at: heads } = json('heads.json');
  for (const id of Object.keys(O.HAIRS)) if (id !== 'bald') assert.ok(Object.hasOwn(heads, `hair:${id}`), id);
  for (const id of Object.keys(O.HATS)) if (id !== 'none') assert.ok(Object.hasOwn(heads, `hats:${id}`), id);
  for (const id of Object.keys(O.EYEWEAR)) if (id !== 'none') assert.ok(Object.hasOwn(heads, `eyewear:${id}`), id);
});

test('every piece of clothing has a picture on every coat it can go with', () => {
  const sizes = json('pieces.json'), swaps = { top: O.TOPS, over: O.OVERS, neck: O.NECKS, legs: O.LEGS, feet: O.FEET, socks: O.SOCKS, pocket: O.POCKETS };
  ['classic', 'popped', 'sweeping'].forEach((coat, i) => {
    assert.ok(existsSync(at(`p/${i + 1}-coat.webp`)));
    for (const [slot, list] of Object.entries(swaps)) for (const id of Object.keys(list)) {
      const w = O.goodClothes({ coat, [slot]: id, ...(slot === 'socks' ? { legs: 'shorts' } : {}) });
      assert.equal(w[slot], id);
      for (const [piece] of pieces(w, O.FACE.skin)) {
        // the first coat has its belt, and some pieces hide what is under them, painted in
        const key = `${i + 1}-${piece}`;
        if (!sizes[key]) { assert.ok(!Object.values(swaps).some((l) => Object.hasOwn(l, piece)), `${key} is missing`); continue; }
        assert.ok(existsSync(at(`p/${key}.webp`)), key);
      }
    }
  });
});

test('every painted outfit can have its head and skin changed', () => {
  for (const id of ['stage1', 'stage2', 'stage3', 'stage4', ...Object.keys(OUTFITS).filter((o) => o !== 'town')]) { assert.ok(existsSync(at(`m/${id}.webp`)), id); assert.ok(existsSync(at(`rig-${rigOf(id)}.webp`)), id); }
});

test('forty ready-made outfits, all different, with a picture each', () => {
  assert.equal(SETS.length, 40);
  for (const key of ['id', 'name', 'blurb']) assert.equal(new Set(SETS.map((s) => s[key])).size, 40, key);
  assert.equal(new Set(SETS.map((s) => JSON.stringify(s.clothes))).size, 40);
  for (const s of SETS) assert.deepEqual(O.goodClothes(s.clothes), s.clothes, s.id);
  assert.ok(!Object.values(OUTFITS).some((o) => SETS.some((s) => s.name === o.name)));
  assert.ok(statSync(at('sets.webp')).size > 1000);
});

test('dearer pieces are paid for once, and only when he can', () => {
  const { s, business } = rich(500), closet = openCloset(s), fancy = { ...O.CLOTHES, legs: 'kilt', legCloth: { print: 'tartan', c: ['#111111', '#222222', '#333333'] } };
  assert.equal(closet.due(O.CLOTHES), 0, 'what he starts with is his');
  assert.equal(closet.due(fancy), 370);
  assert.equal(closet.wear(fancy, business), true); assert.equal(business.cash, 130);
  assert.equal(closet.due(fancy), 0); assert.ok(openCloset(s).has('legs:kilt'));
  const dear = { ...fancy, coat: 'sweeping' };
  assert.equal(closet.wear(dear, business), false); assert.equal(business.cash, 130);
  assert.equal(openCloset(s).data.clothes.coat, O.CLOTHES.coat);
  for (const id of Object.keys(O.PRINT_COST)) assert.ok(PATTERNS[id], id);
});

test('hangers keep whole looks', () => {
  const s = store(), closet = openCloset(s);
  for (let i = 0; i < HANGERS; i++) assert.ok(closet.hang({ ...O.FACE, hair: 'bun' }, O.CLOTHES));
  assert.equal(closet.hang(O.FACE, O.CLOTHES), false);
  const gone = closet.unhang(3); assert.equal(openCloset(s).data.hangers.length, HANGERS - 1);
  closet.rehang(3, gone); assert.equal(openCloset(s).data.hangers[3].face.hair, 'bun');
});

test('the town lets him wear his own clothes, and old saves are untouched', () => {
  const s = store({ 'pharmageddon.town.v1': { met: true, outfits: ['siege'], wearing: 'siege' } });
  assert.equal(openTown(s).data.wearing, 'siege');
  openTown(s).wear('made'); assert.equal(openTown(s).data.wearing, 'made');
  assert.ok(!openTown(s).data.outfits.includes('made'), 'it does not count towards the outfit trophies');
});

test('colours have names people would use', () => {
  assert.equal(colourName('#d8343f'), 'red'); assert.equal(colourName('#2cc0b2'), 'teal'); assert.equal(colourName('none'), 'none');
  for (const c of [...O.DYES, ...O.SKINS, ...O.HAIR_COLOURS, ...O.EYE_COLOURS, ...O.LIPS, ...O.LINERS, ...O.METALS]) assert.match(colourName(c), /^[a-z ]+$/, c);
});
