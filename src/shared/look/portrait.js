// Puts the portrait together: coat, clothes in any colour and print, and his head.
// Each piece of clothing is a picture in layers (tools and notes: assets/looks/README.md):
// what it covers, its own ink, and how bright each of its colours is at every point.
import { drawBack, drawHead, drawNeck, hatLine } from './head.js';
import { rgb } from './pen.js';
import { sample, tile } from './patterns.js';
import { FACE } from './options.js';

export const W = 720, H = 1080;
const S = 0.625, HEEL = [0, 1521, 1521, 1515], HEAD_AT = [null, [0, 0], [-1, 0], [1, 6]], COAT = { classic: 1, popped: 2, sweeping: 3 };
// Which coat each finished painting was made on, or where his head is when he stands differently.
const GRAND = [361.7, 265, 0.585], FIRE = [262, 112];
const PAINTED = { stage1: 1, tower: 1, runner: 1, pyjamas: 1, reef: 1, guernsey: 1, hanbok: 1, stage3: 3, tartan: 3, storm: 3, curtain: 3, jacaranda: 3, stage4: GRAND, gold: GRAND };
const here = (path) => new URL(`../../../assets/looks/${path}`, import.meta.url).href;

const SKIN = new Set(['barelegs', 'shins', 'ankles', 'bare']);
let sizes = null;
const pictures = new Map();
async function pixels(path) {
  if (!pictures.has(path)) pictures.set(path, (async () => {
    const img = new Image(); img.src = here(path); await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
    return g.getImageData(0, 0, c.width, c.height);
  })().catch((e) => { pictures.delete(path); throw e; }));
  return pictures.get(path);
}

const plain = (c) => ({ print: 'plain', c: [c, c, c] });
/** The pieces to lay on, first to last: [picture, main cloth, second colour, how far down]. */
export function pieces(w, skin) {
  const list = [['lining', w.lining]], bareLeg = ['shorts', 'kilt'].includes(w.legs), low = ['cropped', 'shorts', 'kilt'].includes(w.legs), tall = w.feet === 'tall', long = w.socks === 'long' && low && !tall;
  if (bareLeg) list.push(['barelegs', plain(skin), w.lining.c[0], long || tall ? H : 840]);
  if (low && !tall && !(long && bareLeg)) list.push([bareLeg ? 'shins' : 'ankles', plain(skin), null, w.feet === 'boots' ? 944 : H]);
  if (long) list.push(['socks', plain(w.sockColour), w.sockTrim]);
  else if (low && !tall && w.socks === 'ankle' && w.feet !== 'thongs') list.push(['ankle_socks', plain(w.sockColour)]);
  const foot = [w.feet, plain(w.footColour), w.feet === 'thongs' ? skin : w.soleColour], leg = [w.legs, w.legCloth, w.legTrim];
  list.push(...(tall && !['wide', 'flares'].includes(w.legs) ? [leg, foot] : [foot, leg]));
  const top = { open: 'open', camp: 'open' }[w.top] ?? w.top;
  list.push([top, w.topCloth, w.topTrim]);
  if (w.coat !== 'classic' || ['waistcoat', 'braces'].includes(w.over)) list.push(['belt', plain(w.belt), w.buckle]);
  if (w.over !== 'none') list.push([w.over, w.over === 'braces' ? plain(w.overCloth.c[0]) : w.overCloth, w.overTrim]);
  if (w.top === 'open') list.push(['open_collar', w.topCloth]); if (w.top === 'camp') list.push(['open_collar', w.topCloth]);
  list.push(['trim', plain(w.trim)]);
  if (w.pocket !== 'none') list.push([w.pocket, plain(w.pocketColour), w.pocketTrim]);
  if (w.neck !== 'none') list.push([w.neck, ['tie', 'scarf'].includes(w.neck) ? w.neckCloth : plain(w.neckCloth.c[0]), w.neckTrim]);
  list.push(w.gloves === 'none' ? ['bare', plain(skin)] : ['gloves', plain(w.gloves)]);
  return list;
}

/** One piece on to the picture so far. body is colour already multiplied by cover, as floats. */
function lay(body, img, [x0, y0, w, h, rows], cloth, second, skin, until = H, shine = [1, 1, 1]) {
  const d = img.data, t = tile(cloth.print, cloth.c, 1), flat = cloth.print === 'plain' ? rgb(cloth.c[0]) : null, two = rgb(second ?? '#ffffff'), three = rgb(skin), c = [0, 0, 0], uv = rows > 2 && !flat, bare = rows > 2, row = w * 4;
  for (let y = 0; y < h && y + y0 < until; y++) for (let x = 0; x < w; x++) {
    const a = y * row + x * 4, cover = d[a] / 255, m = d[a + 1] / 255, n = d[a + 2] / 255, k = a + h * row, f = k + h * row, s = bare ? d[f + 2] / 255 : 0;
    if (!cover && !m && !n && !s) continue;
    const o = ((y + y0) * W + x + x0) * 4;
    if (flat) { c[0] = flat[0]; c[1] = flat[1]; c[2] = flat[2]; } else if (m) { const bx = (x + x0 - 360) / S, by = (y + y0 - 1070) / S + 1521; const u = uv && d[f] ? d[f] - 128 : 0, v = uv && d[f + 1] ? d[f + 1] - 128 : 0; sample(t, bx + u, by + v, c); }
    // the shadows on cloth lean towards violet
    const q = cover > 0.02 ? Math.min(1, Math.max(0, (1 - (m + n + s) / cover) * 2)) : 0, r = 1 + 0.085 * q, b = 1 + 0.28 * q, left = 1 - cover;
    body[o] = body[o] * left + d[k] * shine[0] + (m * c[0] + n * two[0]) * r + s * three[0];
    body[o + 1] = body[o + 1] * left + d[k + 1] * shine[1] + m * c[1] + n * two[1] + s * three[1];
    body[o + 2] = body[o + 2] * left + d[k + 2] * shine[2] + (m * c[2] + n * two[2]) * b + s * three[2];
    body[o + 3] = 255 - (255 - body[o + 3]) * left;
  }
}
const clear = (w = W, h = H) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
/** Where his head goes on a coat: how far across, how far down, and how big. */
const onCoat = (k) => ({ x: 360 - 511 * S + HEAD_AT[k][0] * S, y: 1070 - HEEL[k] * S + HEAD_AT[k][1] * S, s: S });
const at = (g, { x, y, s }, f) => { g.save(); g.transform(s, 0, 0, s, x, y); f(); g.restore(); };
/** His neck, then what hangs behind him, go in under everything already there. */
function behind(g, head, face) {
  const c = clear(), b = c.getContext('2d'), line = hatLine(face);
  at(b, head, () => { if (line) { b.beginPath(); b.rect(200, line, 620, 900); b.clip(); } drawBack(b, face); });
  at(b, head, () => drawNeck(b, face));
  g.save(); g.globalCompositeOperation = 'destination-over'; g.drawImage(c, 0, 0); g.restore();
}

/** His own clothes, on a body with no head yet: { body, head }, where head is where it goes. */
async function made(face, clothes) {
  sizes ??= fetch(here('pieces.json')).then((r) => r.json()).catch((e) => { sizes = null; throw e; });
  const all = await sizes, k = COAT[clothes.coat], list = pieces(clothes, face.skin).filter(([id]) => all[`${k}-${id}`]);
  const [coat, ...imgs] = await Promise.all([pixels(`p/${k}-coat.webp`), ...list.map(([id]) => pixels(`p/${k}-${id}.webp`))]);
  const tan = rgb(face.skin).map((v, i) => v / rgb(FACE.skin)[i]); // the light on his knees is the colour of his knees
  const run = new Float32Array(W * H * 4), d = coat.data;
  for (let i = 0; i < d.length; i += 4) { const a = d[i + 3] / 255; run[i] = d[i] * a; run[i + 1] = d[i + 1] * a; run[i + 2] = d[i + 2] * a; run[i + 3] = d[i + 3]; }
  list.forEach(([id, cloth, second, until], i) => lay(run, imgs[i], all[`${k}-${id}`], cloth, second, face.skin, until, SKIN.has(id) ? tan : undefined));
  const body = clear(), g = body.getContext('2d'), pic = g.createImageData(W, H);
  for (let i = 0; i < run.length; i += 4) { const a = run[i + 3]; if (a < 0.5) continue; for (let j = 0; j < 3; j++) pic.data[i + j] = (run[i + j] / a) * 255; pic.data[i + 3] = a; }
  g.putImageData(pic, 0, 0);
  const head = onCoat(k);
  behind(g, head, face);
  return { body, head };
}

/** One of the painted outfits, with his own skin, ready for his own head. */
async function altered(id, face) {
  const k = PAINTED[id] ?? 2, grand = Array.isArray(k);
  const [pic, mask, fire] = await Promise.all([pixels(`../collection/hero/${id}.webp`), pixels(`m/${id}.webp`), grand && pixels(`m/${id}-behind.webp`)]);
  const d = new Uint8ClampedArray(pic.data), m = mask.data, to = rgb(face.skin), was = rgb(FACE.skin), r = to.map((v, i) => v / was[i]);
  for (let i = 0; i < d.length; i += 4) { const s = m[i + 1] / 255; if (s) for (let j = 0; j < 3; j++) d[i + j] *= 1 + (r[j] - 1) * s; if (m[i]) d[i + 3] *= 1 - m[i] / 255; }
  const body = clear(), g = body.getContext('2d'); g.putImageData(new ImageData(d, W, H), 0, 0);
  if (!grand) { const head = onCoat(k); behind(g, head, face); return { body, head }; }
  // The armoured looks stand in flames, so the fire goes back in and his hair falls in front of it.
  const c = clear(fire.width, fire.height), [x, y, s] = k, head = { x: x - 509 * s, y: y - 192 * s, s }; c.getContext('2d').putImageData(fire, 0, 0);
  g.save(); g.globalCompositeOperation = 'destination-over'; g.drawImage(c, ...FIRE); g.restore();
  at(g, head, () => { g.beginPath(); g.rect(200, -200, 620, 395); g.clip(); drawBack(g, face); });
  return { body, head };
}

/** Him without his head: `what` is a set of clothes, or the name of a painted outfit. */
export const figure = (face, what) => (typeof what === 'string' ? altered(what, face) : made(face, what));
/** Put the head on. Returns a canvas 720 across and 1080 high. */
export function whole({ body, head }, face) {
  const c = clear(), g = c.getContext('2d'); g.drawImage(body, 0, 0); at(g, head, () => drawHead(g, face));
  return c;
}
/** Head and shoulders, drawn afresh at `size` pixels square. */
export function closeUp({ body, head }, face, size = 960) {
  const c = clear(size, size), g = c.getContext('2d'), z = size / 400;
  g.imageSmoothingQuality = 'high'; g.setTransform(z, 0, 0, z, -309 * z, 100 * z);
  g.save(); g.scale(1 / head.s, 1 / head.s); g.translate(-head.x, -head.y); g.drawImage(body, 0, 0); g.restore();
  drawHead(g, face);
  return c;
}
export const dressed = async (face, what) => whole(await figure(face, what), face);
/** Just a head, for the buttons in the mirror. */
export function bust(face, size = 96) {
  const c = clear(size, size), g = c.getContext('2d'), z = size / 270; g.setTransform(z, 0, 0, z, -374 * z, 66 * z);
  drawNeck(g, face); g.globalCompositeOperation = 'destination-over'; drawBack(g, face); g.globalCompositeOperation = 'source-over'; drawHead(g, face);
  return c;
}
