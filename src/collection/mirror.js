// The mirror: his hair and face, forty ready-made outfits, and clothes put together
// piece by piece. main.js owns the room around it; this fills the panel beside the stage.
import { openCloset, HANGERS } from '../shared/look/closet.js';
import { PATTERNS } from '../shared/look/patterns.js';
import { bust, closeUp, figure, whole } from '../shared/look/portrait.js';
import { pen } from '../shared/look/pen.js';
import { HERO_VOICES, voice } from '../shared/voice.js';
import * as O from '../shared/look/options.js';
import { SETS } from '../shared/look/sets.js';

const names = (list) => Object.fromEntries(Object.entries(list).map(([id, v]) => [id, typeof v === 'string' ? { name: v } : v]));
// What each tab offers. pick: shapes to choose between. dye: colours. cloth: a print and its colours.
const FACE_TABS = [
  ['Hair', [['pick', 'hair', 'Style', O.HAIRS], ['dye', 'hairColour', 'Colour', O.HAIR_COLOURS]]],
  ['Skin', [['dye', 'skin', 'Skin', O.SKINS], ['pick', 'jaw', 'Jaw', O.JAWS], ['pick', 'marks', 'Marks', O.MARKS]]],
  ['Eyes', [['pick', 'eyes', 'Shape', O.EYES], ['dye', 'eyeColour', 'Colour', O.EYE_COLOURS], ['pick', 'brows', 'Eyebrows', O.BROWS]]],
  ['Mouth', [['pick', 'mouth', 'Expression', O.MOUTHS], ['pick', 'beard', 'Facial hair', O.BEARDS]]],
  ['Make-up', [['dye', 'lips', 'Lips', O.LIPS], ['dye', 'liner', 'Eyeliner', O.LINERS], ['pick', 'lashes', 'Lashes', { false: 'As they are', true: 'Long' }]]],
  ['Glasses', [['pick', 'eyewear', 'Glasses', O.EYEWEAR], ['dye', 'eyewearColour', 'Frames', O.DYES, (f) => f.eyewear !== 'none'], ['dye', 'lens', 'Lenses', O.DYES, (f) => ['shades', 'visor', 'goggles'].includes(f.eyewear)]]],
  ['Hats', [['pick', 'hat', 'On his head', O.HATS], ['dye', 'hatColour', 'Colour', O.DYES, (f) => f.hat !== 'none'], ['dye', 'bandColour', 'Trim', O.DYES, (f) => f.hat !== 'none']]],
  ['Jewellery', [['pick', 'earrings', 'Earrings', O.EARRINGS], ['pick', 'piercing', 'Piercing', O.PIERCINGS], ['dye', 'metal', 'Metal', O.METALS]]],
  ['Voice', [['speak']]],
];
const vest = (w) => !['none', 'braces'].includes(w.over), bare = (w) => ['cropped', 'shorts', 'kilt'].includes(w.legs) && w.feet !== 'tall';
const CLOTHES_TABS = [
  ['Coat', [['pick', 'coat', 'Cut', O.COATS], ['dye', 'trim', 'Piping', O.DYES], ['cloth', 'lining', 'Lining']]],
  ['Top', [['pick', 'top', 'Top', O.TOPS], ['cloth', 'topCloth', 'Cloth'], ['dye', 'topTrim', 'Trim', O.DYES]]],
  ['Waistcoat', [['pick', 'over', 'Over the top', O.OVERS], ['cloth', 'overCloth', 'Cloth', null, vest], ['dye', 'overCloth.0', 'Colour', O.DYES, (w) => w.over === 'braces'], ['dye', 'overTrim', 'Edging', O.DYES, vest]]],
  ['Neck', [['pick', 'neck', 'Round his neck', O.NECKS], ['cloth', 'neckCloth', 'Cloth', null, (w) => ['tie', 'scarf'].includes(w.neck)], ['dye', 'neckCloth.0', 'Colour', O.DYES, (w) => ['bow', 'cravat', 'lanyard', 'stethoscope'].includes(w.neck)], ['dye', 'neckTrim', 'Metal', O.METALS, (w) => ['tie', 'cravat', 'chain', 'lanyard', 'stethoscope'].includes(w.neck)]]],
  ['Legs', [['pick', 'legs', 'Legs', O.LEGS], ['cloth', 'legCloth', 'Cloth'], ['dye', 'legTrim', 'Cuffs', O.DYES, (w) => w.legs === 'joggers'], ['dye', 'belt', 'Belt', O.DYES], ['dye', 'buckle', 'Buckle', O.METALS]]],
  ['Feet', [['pick', 'feet', 'Shoes', O.FEET], ['dye', 'footColour', 'Colour', O.DYES], ['dye', 'soleColour', 'Soles and toecaps', O.DYES, (w) => ['sneakers', 'loafers', 'boots', 'tall'].includes(w.feet)], ['pick', 'socks', 'Socks', O.SOCKS, bare], ['dye', 'sockColour', 'Sock colour', O.DYES, (w) => bare(w) && w.socks !== 'none'], ['dye', 'sockTrim', 'Sock tops', O.DYES, (w) => bare(w) && w.socks === 'long']]],
  ['Extras', [['dye', 'gloves', 'Gloves', ['none', ...O.DYES]], ['pick', 'pocket', 'Top pocket', O.POCKETS], ['dye', 'pocketColour', 'Colour', O.DYES, (w) => !['none', 'toast', 'shades'].includes(w.pocket)], ['dye', 'pocketTrim', 'Second colour', O.DYES, (w) => ['pens', 'flower', 'feather', 'lolly', 'badge'].includes(w.pocket)]]],
];
const DYE_NAMES = { '#fbf9ff': 'white', '#efe3c8': 'cream', '#17151d': 'black', '#e6b65a': 'gold', '#d5dae6': 'silver', '#e0a08a': 'rose gold', '#2b2833': 'black metal', '#45d8c4': 'teal' };
/** A plain name for a colour, for people who can't see the button. */
export function colourName(c) {
  if (c === 'none') return 'none'; if (DYE_NAMES[c]) return DYE_NAMES[c];
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255), top = Math.max(r, g, b), low = Math.min(r, g, b), l = (top + low) / 2, d = top - low;
  const tone = l < 0.27 ? 'dark ' : l > 0.72 ? 'pale ' : '';
  if (d < 0.09) return `${tone}grey`;
  const h = (((top === r ? (g - b) / d : top === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60) + 360) % 360;
  if (h >= 14 && h < 42 && l < 0.55 && d < 0.62) return `${tone}brown`;
  return tone + (['red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'pink', 'red'][[14, 42, 68, 160, 195, 250, 292, 344, 361].findIndex((e) => h < e)]);
}

/** ctx: what the room lends: storage, business, town, dollars, sound, calm, stage(node, near), bought(), noise(kind). */
export function createMirror(ctx) {
  const { storage, business, town, dollars } = ctx, closet = openCloset(storage), at = { face: 0, make: 0 }, past = [];
  let clothes = structuredClone(closet.data.clothes), set = Math.max(0, SETS.findIndex((s) => JSON.stringify(s.clothes) === JSON.stringify(clothes))), turn = 0, panel = null, mode = 'face', job = 0;
  const $ = (q) => panel.querySelector(q), on = () => town.data.wearing === 'made' && JSON.stringify(clothes) === JSON.stringify(closet.data.clothes);
  /** What he has on in town: his own clothes, or the painted outfit. */
  const worn = () => (town.data.wearing === 'made' ? closet.data.clothes : ctx.painting());

  // ---- The stage
  /** The burning outfits are too busy to see a hairstyle against, so up close he borrows an ordinary coat. */
  const near = (what) => (['stage4', 'gold'].includes(what) ? 'stage3' : what);
  let last = null; // the body as last drawn, so a new hairstyle doesn't mean new trousers
  async function draw(way = 0) {
    const mine = ++turn, face = closet.face, what = mode === 'face' ? near(worn()) : mode === 'sets' ? SETS[set].clothes : clothes;
    // His skin shows on his hands, and his hair can hang behind the collar.
    const key = JSON.stringify([what, face.skin, face.hair, face.hairColour, face.hat]);
    let fig = last?.key === key ? last.fig : null;
    if (!fig) {
      try { fig = await figure(face, what); } catch { if (mine === turn) ctx.say('That picture hasn’t downloaded yet. Try again online.'); return; }
      if (mine !== turn) return; // changed his mind while it loaded
      last = { key, fig };
    }
    const pic = mode === 'face' ? closeUp(fig, face) : whole(fig, face);
    pic.setAttribute('role', 'img'); pic.setAttribute('aria-label', mode === 'sets' ? `The pharmacist wearing ${SETS[set].name}` : mode === 'face' ? 'The pharmacist, close up' : 'The pharmacist in the clothes you are choosing');
    ctx.stage(pic, mode === 'face', way);
  }

  // ---- Changing things
  const now = () => ({ face: closet.face, clothes: structuredClone(clothes) });
  function remember() { past.push(now()); if (past.length > 40) past.shift(); }
  const get = (from, key) => { const [k, i] = key.split('.'); return i === undefined ? from[k] : from[k].c[i]; };
  function change(key, value) {
    remember();
    if (mode === 'face') closet.setFace({ ...closet.face, [key]: key === 'lashes' ? value === 'true' : value });
    else { const [k, i] = key.split('.'), next = structuredClone(clothes); if (i === undefined) next[k] = value; else if (i === 'print') next[k].print = value; else next[k].c[i] = value; clothes = O.goodClothes(next); }
    ctx.noise('pop'); fresh(); draw();
  }
  function undo() { const was = past.pop(); if (!was) return; closet.setFace(was.face); clothes = was.clothes; ctx.noise('pop'); fresh(); draw(); }
  const any = (list) => list[Math.floor(Math.random() * list.length)], often = (list, none, odds) => (Math.random() < odds ? any(Object.keys(list).filter((k) => k !== none)) : none);
  function surprise() {
    remember();
    if (mode === 'face') {
      closet.setFace({ ...closet.face, hair: any(Object.keys(O.HAIRS)), hairColour: any(Math.random() < 0.5 ? O.HAIR_COLOURS.slice(0, 11) : O.HAIR_COLOURS), skin: any(Math.random() < 0.95 ? O.SKINS.slice(0, 10) : O.SKINS), eyes: any(Object.keys(O.EYES)), eyeColour: any(O.EYE_COLOURS), brows: any(Object.keys(O.BROWS)), jaw: any(Object.keys(O.JAWS)), mouth: any(Object.keys(O.MOUTHS)), beard: often(O.BEARDS, 'none', 0.3), marks: often(O.MARKS, 'none', 0.35), lips: Math.random() < 0.25 ? any(O.LIPS.slice(1)) : 'none', liner: Math.random() < 0.25 ? any(O.LINERS.slice(1)) : 'none', lashes: Math.random() < 0.25, eyewear: often(O.EYEWEAR, 'none', 0.3), eyewearColour: any(O.DYES), lens: any(O.DYES), hat: often(O.HATS, 'none', 0.3), hatColour: any(O.DYES), bandColour: any(O.DYES), earrings: often(O.EARRINGS, 'none', 0.35), piercing: often(O.PIERCINGS, 'none', 0.2), metal: any(O.METALS) });
    } else {
      // Three colours that go together, used throughout, look chosen rather than thrown.
      const [a, b, c] = any(PALETTES), tone = () => any([a, b, c]), cloth = (odds) => { const k = [a, b, c].sort(() => Math.random() - 0.5); return { print: Math.random() < odds ? any(Object.keys(PATTERNS)) : 'plain', c: k }; };
      clothes = O.goodClothes({ coat: any(Object.keys(O.COATS)), trim: tone(), lining: cloth(0.6), top: any(Object.keys(O.TOPS)), topCloth: cloth(0.6), topTrim: tone(), over: often(O.OVERS, 'none', 0.45), overCloth: cloth(0.7), overTrim: tone(), neck: often(O.NECKS, 'none', 0.55), neckCloth: cloth(0.6), neckTrim: any(O.METALS), legs: any(Object.keys(O.LEGS)), legCloth: cloth(0.45), legTrim: tone(), socks: any(Object.keys(O.SOCKS)), sockColour: tone(), sockTrim: tone(), feet: any(Object.keys(O.FEET)), footColour: tone(), soleColour: tone(), gloves: Math.random() < 0.2 ? tone() : 'none', pocket: any(Object.keys(O.POCKETS)), pocketColour: tone(), pocketTrim: tone(), belt: any(['#17151d', '#4a2c20', a]), buckle: any(O.METALS) });
    }
    ctx.noise('pop'); fresh(); draw();
  }
  function reset() { remember(); if (mode === 'face') closet.setFace(O.FACE); else clothes = structuredClone(O.CLOTHES); ctx.noise('pop'); fresh(); draw(); }

  // ---- The panel
  const tag = (cost, key) => (cost && !closet.has(key) ? `<small>${dollars(cost)}</small>` : '');
  function pick(key, title, list) {
    const value = String(get(mode === 'face' ? closet.face : clothes, key)), pictured = mode === 'face' ? key !== 'lashes' : false;
    return `<fieldset><legend>${title}</legend><div class="${pictured ? 'heads' : 'words'}">${Object.entries(names(list)).map(([id, o]) => `<button data-key="${key}" data-value="${id}" aria-pressed="${id === value}">${pictured ? `<canvas width="1" height="1" data-bust="${key}:${id}"></canvas>` : ''}<span>${o.name}</span>${tag(o.cost, `${key}:${id}`)}</button>`).join('')}</div></fieldset>`;
  }
  function dye(key, title, list) {
    const value = get(mode === 'face' ? closet.face : clothes, key), own = value !== 'none' && !list.includes(value);
    return `<fieldset><legend>${title}</legend><div class="dyes">${list.map((c, i) => `<button data-key="${key}" data-value="${c}" aria-pressed="${c === value}" aria-label="${title}: ${key === 'skin' && i < 10 ? `shade ${i + 1} of 10, light to dark` : colourName(c)}" class="${c === 'none' ? 'nil' : ''}" style="--c:${c === 'none' ? 'transparent' : c}"></button>`).join('')}<label class="own ${own ? 'on' : ''}" style="--c:${own ? value : 'transparent'}"><input type="color" data-own="${key}" value="${value === 'none' ? '#888888' : value}" aria-label="${title}: mix your own colour"></label></div></fieldset>`;
  }
  function cloth(key, title) {
    const v = clothes[key], n = PATTERNS[v.print].n;
    return `<fieldset><legend>${title}</legend><div class="prints">${Object.entries(PATTERNS).map(([id, p]) => `<button data-key="${key}.print" data-value="${id}" aria-pressed="${id === v.print}" aria-label="${p.name}${O.PRINT_COST[id] && !closet.has(`print:${id}`) ? `, ${dollars(O.PRINT_COST[id])}` : ''}" title="${p.name}"><canvas width="1" height="1" data-print="${key}:${id}"></canvas>${tag(O.PRINT_COST[id], `print:${id}`)}</button>`).join('')}</div></fieldset>${Array.from({ length: n }, (_, i) => dye(`${key}.${i}`, n === 1 ? 'Colour' : ['First colour', 'Second colour', 'Third colour'][i], O.DYES)).join('')}`;
  }
  function speak() {
    const own = voice.off ? '' : voice.mine;
    return `<fieldset><legend>Voice</legend><div class="speaks">${HERO_VOICES.map((v) => `<button data-voice="${v.id}" aria-pressed="${v.id === own}"><b>${v.name}</b><span>${v.blurb}</span></button>`).join('')}<button data-voice="" aria-pressed="${voice.off}"><b>No talking</b><span>Everyone in town keeps it to themselves.</span></button></div></fieldset>`;
  }
  function choices(tabs) {
    const from = mode === 'face' ? closet.face : clothes, [, rows] = tabs[at[mode]] ?? ['', []];
    return rows.filter(([, , , , when]) => !when || when(from)).map(([kind, ...row]) => ({ pick, dye, cloth, speak })[kind](...row)).join('');
  }
  function hangers() {
    return `<fieldset><legend>Hangers</legend><p class="note">A hanger keeps the whole look, hair and all. You have ${HANGERS - closet.data.hangers.length} spare.</p><div class="hung">${closet.data.hangers.map((h, i) => `<div><button data-hanger="${i}" aria-label="Look ${i + 1}: try it on"><canvas width="1" height="1" data-hung="${i}"></canvas></button><button class="bin" data-bin="${i}" aria-label="Take look ${i + 1} off its hanger">×</button></div>`).join('')}${closet.data.hangers.length < HANGERS ? '<button id="hang"><b>+</b><span>Hang up this look</span></button>' : ''}</div></fieldset>`;
  }
  /** Draw the panel again, keeping the player's place in it. */
  function fresh() {
    const active = document.activeElement, spot = panel.contains(active) ? (active.dataset.key ? `[data-key="${active.dataset.key}"][data-value="${active.dataset.value}"]` : active.dataset.own ? `[data-own="${active.dataset.own}"]` : active.dataset.tab ? `[data-tab="${active.dataset.tab}"]` : active.id ? `#${active.id}` : null) : null;
    const slid = [...panel.querySelectorAll('.chips, .rail')].map((n) => n.scrollLeft);
    if (mode === 'sets') sets();
    else {
      const tabs = mode === 'face' ? FACE_TABS : [...CLOTHES_TABS, ['Hangers', []]], hung = mode === 'make' && at.make === CLOTHES_TABS.length;
      const cost = mode === 'make' ? closet.due(clothes) : 0, short = cost > business.cash;
      panel.innerHTML = `<div class="tools"><button id="surprise">Surprise me</button><button id="undo" ${past.length ? '' : 'disabled'}>Undo</button><button id="reset">Start again</button>${mode === 'make' ? `<button class="go" id="wear-made" ${on() || short ? 'disabled' : ''}>${on() ? 'Wearing it' : cost ? `${short ? 'Costs' : 'Buy and wear,'} ${dollars(cost)}` : 'Wear it'}</button>` : ''}</div>
        ${mode === 'make' && cost ? `<p class="note">New to him: ${closet.owing(clothes).map(([k, c]) => `${label(k)} ${dollars(c)}`).join(', ')}. Bought once, his for good.</p>` : ''}
        <div class="chips" role="tablist" aria-label="${mode === 'face' ? 'Parts of his face' : 'Pieces of clothing'}">${tabs.map(([name], i) => `<button role="tab" data-tab="${i}" aria-selected="${i === at[mode]}" tabindex="${i === at[mode] ? 0 : -1}">${name}</button>`).join('')}</div>
        <div role="tabpanel" aria-label="${tabs[at[mode]][0]}">${hung ? hangers() : choices(tabs)}</div>`;
      wire(tabs.length);
    }
    panel.querySelectorAll('.chips, .rail').forEach((n, i) => { n.scrollLeft = slid[i] ?? 0; });
    if (spot) $(spot)?.focus({ preventScroll: true });
    thumbs();
  }
  const label = (key) => { const [k, id] = key.split(':'); return k === 'print' ? PATTERNS[id].name.toLowerCase() : ({ coat: O.COATS, top: O.TOPS, over: O.OVERS, neck: O.NECKS, legs: O.LEGS, feet: O.FEET, socks: O.SOCKS, pocket: O.POCKETS })[k][id].name.toLowerCase() + (k === 'coat' ? ' coat' : ''); };
  function wire(count) {
    for (const b of panel.querySelectorAll('[data-key]')) b.addEventListener('click', () => { if (b.getAttribute('aria-pressed') !== 'true') change(b.dataset.key, b.dataset.value); });
    for (const b of panel.querySelectorAll('[data-voice]')) b.addEventListener('click', () => { const id = b.dataset.voice; voice.off = !id; if (id) { voice.mine = id; voice.preview(id); } for (const o of panel.querySelectorAll('[data-voice]')) o.setAttribute('aria-pressed', o === b); });
    for (const b of panel.querySelectorAll('[data-own]')) b.addEventListener('change', () => change(b.dataset.own, b.value));
    for (const b of panel.querySelectorAll('[data-tab]')) {
      b.addEventListener('click', () => { at[mode] = Number(b.dataset.tab); ctx.noise('pop'); fresh(); slide(b.dataset.tab); });
      b.addEventListener('keydown', (e) => { const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!by) return; e.preventDefault(); e.stopPropagation(); at[mode] = (at[mode] + by + count) % count; fresh(); $(`[data-tab="${at[mode]}"]`).focus(); slide(at[mode]); });
    }
    $('#surprise').addEventListener('click', surprise); $('#undo').addEventListener('click', undo); $('#reset').addEventListener('click', reset);
    $('#wear-made')?.addEventListener('click', () => put(clothes));
    $('#hang')?.addEventListener('click', () => { closet.hang(closet.face, clothes); ctx.noise('pop'); fresh(); $('[data-hanger]:last-of-type')?.focus({ preventScroll: true }); });
    for (const b of panel.querySelectorAll('[data-hanger]')) b.addEventListener('click', () => { remember(); const h = closet.data.hangers[b.dataset.hanger]; closet.setFace(h.face); clothes = structuredClone(h.clothes); ctx.noise('pop'); fresh(); draw(1); });
    for (const b of panel.querySelectorAll('[data-bin]')) b.addEventListener('click', () => { const i = Number(b.dataset.bin), gone = closet.unhang(i); ctx.noise('pop'); fresh(); ctx.say('Off the hanger.', 'Put it back', () => { closet.rehang(i, gone); fresh(); }); });
  }
  const slide = (i) => { const chip = $(`[data-tab="${i}"]`), row = chip?.parentElement; if (row) row.scrollTo({ left: chip.offsetLeft - (row.clientWidth - chip.clientWidth) / 2, behavior: ctx.calm() ? 'auto' : 'smooth' }); };
  function put(what) { if (!closet.wear(what, business)) return; clothes = structuredClone(closet.data.clothes); town.wear('made'); fresh(); ctx.bought(); }

  /** Little pictures, drawn a few at a time so nothing waits for them. */
  function thumbs() {
    const mine = ++job, todo = [...panel.querySelectorAll('canvas[data-print], canvas[data-bust], canvas[data-hung]')], kept = new Map();
    const paint = async (c) => {
      const g = c.getContext('2d');
      if (c.dataset.print) { const [key, id] = c.dataset.print.split(':'), p = PATTERNS[id], v = clothes[key].c, z = 1.1; c.width = c.height = 88; const t = document.createElement('canvas'); t.width = Math.round(p.w * z); t.height = Math.round(p.h * z); const q = t.getContext('2d'); q.fillStyle = v[0]; q.fillRect(0, 0, 999, 999); q.scale(t.width / p.w, t.height / p.h); p.draw(pen(q), v); g.fillStyle = g.createPattern(t, 'repeat'); g.fillRect(0, 0, 88, 88); }
      if (c.dataset.bust) { const [key, id] = c.dataset.bust.split(':'), b = bust({ ...closet.face, ...(['hair', 'marks', 'eyes', 'brows', 'mouth', 'beard', 'jaw'].includes(key) ? { hat: 'none' } : {}), ...(['eyes', 'brows', 'marks'].includes(key) ? { eyewear: 'none' } : {}), [key]: id }, 176); c.width = c.height = 176; g.drawImage(b, 0, 0); }
      if (c.dataset.hung) { const h = closet.data.hangers[c.dataset.hung]; const pic = whole(await figure(h.face, h.clothes), h.face); if (mine !== job) return; c.width = 176; c.height = 264; g.drawImage(pic, 0, 0, 176, 264); }
    };
    const next = async () => { if (mine !== job || !todo.length) return; const until = performance.now() + 9; do await paint(todo.shift()); while (todo.length && performance.now() < until && mine === job); requestAnimationFrame(next); };
    requestAnimationFrame(next);
  }

  // ---- Ready-made outfits
  function sets() {
    const s = SETS[set], cost = closet.due(s.clothes), short = cost > business.cash, wearing = town.data.wearing === 'made' && JSON.stringify(s.clothes) === JSON.stringify(closet.data.clothes);
    panel.innerHTML = `<div class="label" aria-live="polite"><h3>${s.name}</h3><p>${s.blurb}</p><div class="ways"><button class="go" id="wear-set" ${wearing || short ? 'disabled' : ''}>${wearing ? 'Wearing it' : cost ? `${short ? 'Costs' : 'Buy for'} ${dollars(cost)}` : 'Put it on'}</button><button class="go quiet" id="alter">Alter it</button></div></div>
      <div class="rail sets" role="group" aria-label="Ready-made outfits">${SETS.map((o, i) => `<button data-set="${i}" aria-pressed="${i === set}" aria-label="${o.name}"><i style="background-position:${((i % 20) / 19) * 100}% ${Math.floor(i / 20) * 100}%"></i></button>`).join('')}</div>`;
    for (const b of panel.querySelectorAll('[data-set]')) b.addEventListener('click', () => choose(Number(b.dataset.set)));
    $('#wear-set').addEventListener('click', () => put(s.clothes));
    $('#alter').addEventListener('click', () => { remember(); clothes = structuredClone(s.clothes); ctx.go('make'); });
  }
  function choose(i) { const way = Math.sign(i - set) || 1; set = (i + SETS.length) % SETS.length; ctx.noise('pop'); const had = panel.contains(document.activeElement) && document.activeElement.dataset.set !== undefined; fresh(); const b = $(`[data-set="${set}"]`); if (had) b.focus({ preventScroll: true }); b.parentElement.scrollTo({ left: b.offsetLeft - (b.parentElement.clientWidth - b.clientWidth) / 2, behavior: ctx.calm() ? 'auto' : 'smooth' }); draw(way); }

  return {
    closet,
    open(to, node) { mode = to; panel = node; fresh(); draw(); if (to === 'sets') { const b = $(`[data-set="${set}"]`); b.parentElement.scrollLeft = b.offsetLeft - (b.parentElement.clientWidth - b.clientWidth) / 2; } },
    close() { turn++; job++; voice.stop(); },
    step(by) { if (mode === 'sets') choose(set + by); },
    /** A painted outfit with his own face on it, or null when the painting will do. */
    async wearing(id) { return closet.plain ? null : whole(await figure(closet.face, id), closet.face); },
  };
}
const PALETTES = [
  ['#162450', '#f2d23a', '#fbf9ff'], ['#8c1d38', '#f7a8c0', '#efe3c8'], ['#234a30', '#d8c39a', '#ec6f2a'], ['#472a86', '#c9a8f0', '#d3f03a'], ['#17151d', '#d8343f', '#fbf9ff'], ['#15807a', '#ff7f66', '#efe3c8'],
  ['#23408c', '#9cc4f4', '#f0a02c'], ['#4a2c20', '#b98b52', '#bfeee6'], ['#a02a8a', '#f2d23a', '#162450'], ['#2e2e3a', '#8a8c9c', '#2cc0b2'], ['#e8509a', '#fbf9ff', '#17151d'], ['#3f7a3a', '#f7a8c0', '#fbf9ff'], ['#ec6f2a', '#472a86', '#f7a8c0'], ['#3f86e0', '#d8343f', '#fbf9ff'],
];
