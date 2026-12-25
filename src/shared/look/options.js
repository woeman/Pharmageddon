// Everything the mirror in the staff room offers: how he looks and what he wears.
// The drawing is in head.js, patterns.js, portrait.js and walker.js.
import { PATTERNS } from './patterns.js';

export const HAIRS = { swept: 'As he woke up', gale: 'Rooftop wind', crop: 'Short crop', buzz: 'Clippers', bald: 'Bald', curtains: 'Curtains', slick: 'Slicked back', neat: 'Side part', quiff: 'Quiff', spikes: 'Spikes', bowl: 'Bowl cut', curls: 'Curls', afro: 'Afro', bun: 'Top knot', pony: 'High ponytail', long: 'Long', bob: 'Bob', mullet: 'Mullet', shag: 'Wolf cut', mohawk: 'Mohawk', locs: 'Locs', plaits: 'Plaits' };
export const HATS = { none: 'No hat', cap: 'Work cap', beanie: 'Beanie', bucket: 'Bucket hat', akubra: 'Bush hat', hardhat: 'Hard hat', headband: 'Headband', gat: 'Gat', crown: 'Crown', headphones: 'Headphones', flower: 'Flower' };
export const EYEWEAR = { none: 'None', round: 'Round', square: 'Square', shades: 'Sunnies', visor: 'Visor', goggles: 'Lab goggles', patch: 'Eyepatch' };
export const EYES = { sharp: 'Narrow', round: 'Wide', sleepy: 'Tired' };
export const BROWS = { sharp: 'Cross', soft: 'Soft', thick: 'Heavy', slit: 'Slit' };
export const MOUTHS = { calm: 'Calm', smirk: 'Smirk', smile: 'Smile', stern: 'Stern' };
export const JAWS = { sharp: 'Sharp', soft: 'Soft' };
export const BEARDS = { none: 'Clean shaven', stubble: 'Stubble', moustache: 'Moustache', goatee: 'Goatee', beard: 'Beard' };
export const MARKS = { none: 'None', freckles: 'Freckles', spot: 'Beauty spot', scar: 'Scar', plaster: 'Sticking plaster', zinc: 'Zinc cream', bolt: 'Face paint', blush: 'Blush' };
export const EARRINGS = { none: 'None', studs: 'Studs', hoops: 'Hoops', drops: 'Drops' };
export const PIERCINGS = { none: 'None', nose: 'Nose', brow: 'Eyebrow', lip: 'Lip' };

export const SKINS = ['#fbe6d8', '#f0ccb7', '#e8bd9c', '#dda67c', '#c98d62', '#b37449', '#955a36', '#774429', '#59311f', '#3f2318', '#8fc98a', '#8fb7e8'];
export const HAIR_COLOURS = ['#24202a', '#3b2620', '#5e3a26', '#8a5430', '#b5763c', '#d9b061', '#efdca8', '#a83a28', '#d8602c', '#8c8894', '#dcd8e4', '#c2284a', '#ef6fa8', '#8a4fd0', '#3f62d8', '#34b8d8', '#1fae9c', '#4fa84a', '#c6e03a', '#f2a23a'];
export const EYE_COLOURS = ['#6b4630', '#3a2620', '#a8763a', '#5f8f4a', '#3f86c8', '#8f98a8', '#2fb8a8', '#8a55d0', '#d83a4a', '#e8b83a'];
export const LIPS = ['none', '#c26a62', '#b8324a', '#d8527a', '#7a2a3a', '#8a4fa8', '#2a1a24', '#2fa89c'];
export const LINERS = ['none', '#0d0b13', '#8a4fd0', '#2f7fd8', '#1fae9c', '#d8527a', '#e6b65a', '#f4f0fa'];
export const METALS = ['#e6b65a', '#d5dae6', '#e0a08a', '#2b2833', '#45d8c4'];
/** Dyes for cloth, hats and shoes. */
export const DYES = ['#fbf9ff', '#efe3c8', '#d8c39a', '#b98b52', '#7c4e2c', '#4a2c20', '#c9ccd8', '#8a8c9c', '#55586a', '#2e2e3a', '#17151d', '#f2d23a', '#f0a02c', '#ec6f2a', '#ff7f66', '#d8343f', '#8c1d38', '#f7a8c0', '#e8509a', '#a02a8a', '#c9a8f0', '#8250c4', '#472a86', '#9cc4f4', '#3f86e0', '#23408c', '#162450', '#bfeee6', '#2cc0b2', '#15807a', '#d3f03a', '#86b83c', '#3f7a3a', '#234a30'];

// What each piece is called and what a new one costs in town dollars. Free ones say nothing.
export const COATS = { classic: { name: 'Classic' }, popped: { name: 'Collar up' }, sweeping: { name: 'Sweeping', cost: 300 } };
export const TOPS = { tunic: { name: 'Dispensary tunic' }, tee: { name: 'T-shirt' }, open: { name: 'Open collar' }, shirt: { name: 'Shirt' }, camp: { name: 'Holiday shirt', cost: 120 }, polo: { name: 'Polo' }, rollneck: { name: 'Roll neck', cost: 120 }, hoodie: { name: 'Hoodie', cost: 150 }, track: { name: 'Track jacket', cost: 200 }, jeogori: { name: 'Jeogori', cost: 350 } };
export const OVERS = { none: { name: 'Nothing' }, waistcoat: { name: 'Waistcoat' }, double: { name: 'Double breasted', cost: 200 }, jumper_vest: { name: 'Jumper vest', cost: 100 }, tuxedo: { name: 'Dinner waistcoat', cost: 300 }, work_vest: { name: 'Safety vest', cost: 80 }, braces: { name: 'Braces', cost: 60 } };
export const NECKS = { none: { name: 'Nothing' }, tie: { name: 'Tie' }, bow: { name: 'Bow tie', cost: 60 }, cravat: { name: 'Cravat', cost: 120 }, scarf: { name: 'Scarf', cost: 80 }, chain: { name: 'Chain', cost: 250 }, lanyard: { name: 'Staff pass' }, stethoscope: { name: 'Stethoscope', cost: 150 } };
export const LEGS = { straight: { name: 'Trousers' }, wide: { name: 'Wide legs' }, flares: { name: 'Flares', cost: 150 }, joggers: { name: 'Joggers' }, cropped: { name: 'Cropped' }, shorts: { name: 'Shorts' }, kilt: { name: 'Kilt', cost: 250 } };
export const FEET = { shoes: { name: 'Lace-ups' }, sneakers: { name: 'Sneakers' }, loafers: { name: 'Loafers' }, boots: { name: 'Work boots', cost: 100 }, tall: { name: 'Tall boots', cost: 250 }, thongs: { name: 'Thongs', cost: 20 } };
export const SOCKS = { none: { name: 'Bare ankles' }, ankle: { name: 'Ankle socks' }, long: { name: 'Pulled right up' } };
export const POCKETS = { none: { name: 'Empty' }, pens: { name: 'Pens' }, square: { name: 'Pocket square' }, flower: { name: 'Buttonhole', cost: 40 }, feather: { name: 'Repeat’s feathers', cost: 60 }, lolly: { name: 'Lollipop', cost: 40 }, badge: { name: 'Name badge' }, toast: { name: 'Avocado toast', cost: 90 }, shades: { name: 'Sunnies', cost: 60 } };
export const PRINT_COST = { pills: 100, ibis: 200, pineapple: 150, hibiscus: 120, palms: 100, leopard: 200, scales: 200, sequins: 300, opal: 400, galaxy: 250, camo: 100, bolts: 150, tartan: 120, cable: 60 };

/** As he comes: the hero everyone knows. */
export const FACE = { skin: '#f0ccb7', hair: 'swept', hairColour: '#24202a', eyes: 'sharp', eyeColour: '#6b4630', brows: 'sharp', jaw: 'sharp', mouth: 'calm', lips: 'none', liner: 'none', lashes: false, beard: 'none', marks: 'none', eyewear: 'none', eyewearColour: '#17151d', lens: '#2e2e3a', hat: 'none', hatColour: '#2cc0b2', bandColour: '#fbf9ff', earrings: 'none', piercing: 'none', metal: '#e6b65a' };
const cloth = (print, ...c) => ({ print, c: [c[0], c[1] ?? c[0], c[2] ?? c[1] ?? c[0]] });
export const CLOTHES = {
  coat: 'popped', trim: '#2cc0b2', lining: cloth('plain', '#15807a', '#2cc0b2', '#bfeee6'),
  top: 'shirt', topCloth: cloth('plain', '#fbf9ff', '#2cc0b2', '#162450'), topTrim: '#2cc0b2',
  over: 'none', overCloth: cloth('plain', '#23408c', '#9cc4f4', '#fbf9ff'), overTrim: '#fbf9ff',
  neck: 'tie', neckCloth: cloth('slant', '#15807a', '#2cc0b2', '#fbf9ff'), neckTrim: '#e6b65a',
  legs: 'straight', legCloth: cloth('plain', '#2e2e3a', '#8a8c9c', '#fbf9ff'), legTrim: '#2cc0b2',
  socks: 'long', sockColour: '#fbf9ff', sockTrim: '#2cc0b2',
  feet: 'shoes', footColour: '#4a2c20', soleColour: '#fbf9ff',
  gloves: 'none', pocket: 'pens', pocketColour: '#2cc0b2', pocketTrim: '#d8343f', belt: '#17151d', buckle: '#e6b65a',
};

const isHex = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
const from = (list, v, or) => (Object.hasOwn(list, v) ? v : or);
/** A face from a save, with anything damaged or unknown put back as it was. */
export function goodFace(f) {
  const o = { ...FACE, ...(f && typeof f === 'object' ? f : {}) }, d = FACE;
  const lists = { hair: HAIRS, hat: HATS, eyewear: EYEWEAR, eyes: EYES, brows: BROWS, mouth: MOUTHS, jaw: JAWS, beard: BEARDS, marks: MARKS, earrings: EARRINGS, piercing: PIERCINGS };
  const out = {};
  for (const k of Object.keys(d)) out[k] = lists[k] ? from(lists[k], o[k], d[k]) : k === 'lashes' ? Boolean(o[k]) : (k === 'lips' || k === 'liner') && o[k] === 'none' ? 'none' : isHex(o[k]) ? o[k].toLowerCase() : d[k];
  return out;
}
export function goodClothes(f) {
  const o = { ...CLOTHES, ...(f && typeof f === 'object' ? f : {}) }, out = {};
  const lists = { coat: COATS, top: TOPS, over: OVERS, neck: NECKS, legs: LEGS, socks: SOCKS, feet: FEET, pocket: POCKETS };
  for (const [k, d] of Object.entries(CLOTHES)) {
    if (lists[k]) out[k] = from(lists[k], o[k], d);
    else if (typeof d === 'object') { const v = o[k] && typeof o[k] === 'object' ? o[k] : d; out[k] = { print: from(PATTERNS, v.print, d.print), c: [0, 1, 2].map((i) => (isHex(v.c?.[i]) ? v.c[i].toLowerCase() : d.c[i])) }; }
    else out[k] = k === 'gloves' && o[k] === 'none' ? 'none' : isHex(o[k]) ? o[k].toLowerCase() : d;
  }
  return out;
}
export const sameFace = (a, b) => Object.keys(FACE).every((k) => a[k] === b[k]);
/** Is this the face on the paintings, so nothing needs redrawing? */
export const isPlain = (f) => sameFace(goodFace(f), FACE);

const PARTS = [['coat', COATS], ['top', TOPS], ['over', OVERS], ['neck', NECKS], ['legs', LEGS], ['socks', SOCKS], ['feet', FEET], ['pocket', POCKETS]];
/** Whether a cloth is showing: no print is paid for on a waistcoat he isn't wearing. */
const cloths = (w) => [w.lining, w.topCloth, w.legCloth, ...(w.over !== 'none' && w.over !== 'braces' ? [w.overCloth] : []), ...(['tie', 'scarf'].includes(w.neck) ? [w.neckCloth] : [])];
/** Everything with a price in a set of clothes, as [key, cost]. */
export function priced(w) {
  const list = PARTS.filter(([k, l]) => l[w[k]].cost).map(([k, l]) => [`${k}:${w[k]}`, l[w[k]].cost]);
  for (const print of new Set(cloths(w).map((c) => c.print))) if (PRINT_COST[print]) list.push([`print:${print}`, PRINT_COST[print]]);
  return list;
}
export const costOf = (key) => { const [k, id] = key.split(':'); return (k === 'print' ? PRINT_COST[id] : PARTS.find(([p]) => p === k)?.[1][id]?.cost) ?? 0; };
