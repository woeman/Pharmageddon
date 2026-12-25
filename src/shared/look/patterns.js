// Every print a piece of clothing can carry. Each is one tile that repeats, in the
// portrait's own units (his shoulders are about 300 across), drawn with up to three colours.
import { INK, luck, mix, pen } from './pen.js';

const star = (p, x, y, r, c, n = 5, inner = 0.45) => p.fill(Array.from({ length: n * 2 }, (_, i) => { const a = (i * Math.PI) / n, k = i % 2 ? r * inner : r; return [x + Math.sin(a) * k, y - Math.cos(a) * k, 1]; }), c);
const bar = (p, x, y, w, h, c) => { p.g.fillStyle = c; p.g.fillRect(x, y, w, h); };
const petals = (p, x, y, r, c, eye, turn = 0, n = 5) => { for (let i = 0; i < n; i++) { const a = turn + (i * 6.2832) / n; p.dot(x + Math.sin(a) * r * 0.6, y - Math.cos(a) * r * 0.6, r * 0.42, c, r * 0.55, a); } p.dot(x, y, r * 0.24, eye); };
const turned = (p, x, y, a, f) => { p.g.save(); p.g.translate(x, y); p.g.rotate(a); f(); p.g.restore(); };
const leaf = (p, x, y, l, a, c, vein) => turned(p, x, y, a, () => { p.fill([[0, 0, 1], [l * 0.26, -l * 0.45], [0, -l, 1], [-l * 0.26, -l * 0.45]], c); if (vein) p.ink([[0, 0], [0, -l * 0.85]], 1.4, vein, [0, 0.4]); });

export const PATTERNS = {
  plain: { name: 'Plain', w: 8, h: 8, n: 1, draw() {} },
  pin: { name: 'Pinstripe', w: 15, h: 15, n: 2, draw(p, [, b]) { bar(p, 6.5, 0, 2, 15, b); } },
  stripe: { name: 'Stripes', w: 44, h: 44, n: 2, draw(p, [, b]) { bar(p, 22, 0, 22, 44, b); } },
  deck: { name: 'Deckchair', w: 66, h: 66, n: 3, draw(p, [, b, c]) { bar(p, 20, 0, 24, 66, b); bar(p, 50, 0, 5, 66, c); bar(p, 9, 0, 5, 66, c); } },
  hoops: { name: 'Hoops', w: 90, h: 90, n: 2, draw(p, [, b]) { bar(p, 0, 45, 90, 45, b); } },
  sailor: { name: 'Sailor', w: 26, h: 26, n: 2, draw(p, [, b]) { bar(p, 0, 9, 26, 8, b); } },
  gingham: { name: 'Gingham', w: 32, h: 32, n: 2, draw(p, [a, b]) { const m = mix(a, b, 0.5); bar(p, 0, 0, 16, 32, m); bar(p, 0, 0, 32, 16, m); bar(p, 0, 0, 16, 16, b); } },
  window: { name: 'Windowpane', w: 46, h: 46, n: 2, draw(p, [, b]) { bar(p, 21, 0, 3, 46, b); bar(p, 0, 21, 46, 3, b); } },
  tartan: { name: 'Tartan', w: 104, h: 104, n: 3, draw(p, [a, b, c]) { p.g.globalAlpha = 0.55; bar(p, 0, 0, 40, 104, b); bar(p, 0, 0, 104, 40, b); p.g.globalAlpha = 0.8; for (const x of [18, 70]) { bar(p, x, 0, 4, 104, c); bar(p, 0, x, 104, 4, c); } p.g.globalAlpha = 1; } },
  tooth: { name: 'Houndstooth', w: 32, h: 32, n: 2, draw(p, [, b]) { p.fill([[0, 0, 1], [16, 0, 1], [16, 8, 1], [24, 0, 1], [32, 0, 1], [16, 16, 1], [16, 24, 1], [8, 32, 1], [0, 32, 1], [8, 24, 1], [8, 16, 1], [0, 16, 1]], b); } },
  argyle: { name: 'Argyle', w: 60, h: 84, n: 3, draw(p, [, b, c]) { p.fill([[30, 0, 1], [60, 42, 1], [30, 84, 1], [0, 42, 1]], b); p.g.strokeStyle = c; p.g.lineWidth = 2; p.g.beginPath(); for (const [x, y, u, v] of [[0, 0, 60, 84], [60, 0, 0, 84]]) { p.g.moveTo(x, y); p.g.lineTo(u, v); } p.g.stroke(); } },
  checks: { name: 'Checkerboard', w: 56, h: 56, n: 2, draw(p, [, b]) { bar(p, 0, 0, 28, 28, b); bar(p, 28, 28, 28, 28, b); } },
  slant: { name: 'Slants', w: 36, h: 36, n: 2, draw(p, [, b]) { for (const d of [-36, 0, 36]) p.fill([[d, 36, 1], [d + 36, 0, 1], [d + 50, 0, 1], [d + 14, 36, 1]], b); } },
  zigzag: { name: 'Zigzag', w: 40, h: 48, n: 3, draw(p, [, b, c]) { for (const [y, k] of [[0, b], [24, c], [48, b]]) p.fill([[0, y + 10, 1], [20, y - 8, 1], [40, y + 10, 1], [40, y + 20, 1], [20, y + 2, 1], [0, y + 20, 1]], k); } },
  herring: { name: 'Herringbone', w: 28, h: 14, n: 2, draw(p, [, b]) { for (const y of [-14, 0, 14]) { p.fill([[0, y + 14, 1], [14, y, 1], [14, y + 6, 1], [0, y + 20, 1]], b); p.fill([[14, y, 1], [28, y + 14, 1], [28, y + 20, 1], [14, y + 6, 1]], b); } } },
  dots: { name: 'Spots', w: 40, h: 40, n: 2, draw(p, [, b]) { for (const [x, y] of [[10, 10], [30, 30]]) p.dot(x, y, 6.5, b); } },
  bubbles: { name: 'Bubbles', w: 90, h: 90, n: 3, draw(p, [, b, c]) { for (const [x, y, r, k] of [[20, 22, 15, b], [62, 16, 9, c], [52, 56, 18, c], [16, 66, 10, b], [80, 78, 7, b], [84, 46, 5, c]]) p.dot(x, y, r, k); } },
  pills: { name: 'Repeat prescription', w: 84, h: 84, n: 3, draw(p, [, b, c]) { for (const [x, y, a] of [[22, 22, 0.6], [62, 62, -0.7]]) turned(p, x, y, a, () => { p.g.beginPath(); p.g.roundRect(-17, -8, 34, 16, 8); p.g.fillStyle = b; p.g.fill(); p.g.beginPath(); p.g.roundRect(0, -8, 17, 16, [0, 8, 8, 0]); p.g.fillStyle = c; p.g.fill(); p.ink([[-11, -4], [-3, -4]], 2.4, '#ffffff', [0, 0], 0.7); }); for (const [x, y] of [[62, 20], [20, 62]]) { p.dot(x, y, 9, c); p.ink([[x - 6, y], [x + 6, y]], 2, b, [0, 0]); } } },
  crosses: { name: 'First aid', w: 56, h: 56, n: 2, draw(p, [, b]) { for (const [x, y] of [[14, 14], [42, 42]]) { bar(p, x - 3.5, y - 10, 7, 20, b); bar(p, x - 10, y - 3.5, 20, 7, b); } } },
  stars: { name: 'Stars', w: 90, h: 90, n: 3, draw(p, [, b, c]) { for (const [x, y, r, k] of [[22, 24, 13, b], [66, 60, 15, c], [68, 16, 6, c], [20, 70, 7, c], [46, 44, 4, b]]) star(p, x, y, r, k); } },
  bolts: { name: 'Storm warning', w: 80, h: 96, n: 3, draw(p, [, b, c]) { for (const [x, y, k] of [[20, 26, b], [60, 74, c]]) p.fill([[x + 6, y - 22, 1], [x - 12, y + 3, 1], [x - 1, y + 3, 1], [x - 7, y + 22, 1], [x + 13, y - 5, 1], [x + 2, y - 5, 1]], k); } },
  hearts: { name: 'Hearts', w: 60, h: 60, n: 2, draw(p, [, b]) { for (const [x, y] of [[16, 16], [46, 46]]) p.fill([[x, y + 11, 1], [x - 12, y - 2], [x - 6, y - 10], [x, y - 5, 1], [x + 6, y - 10], [x + 12, y - 2]], b); } },
  daisies: { name: 'Daisies', w: 76, h: 76, n: 3, draw(p, [, b, c]) { petals(p, 20, 20, 15, b, c, 0, 8); petals(p, 57, 57, 15, b, c, 0.3, 8); p.dot(58, 18, 3, b).dot(20, 58, 3, b); } },
  hibiscus: { name: 'Holiday shirt', w: 130, h: 130, n: 3, draw(p, [a, b, c]) { const g = mix(a, INK, 0.38); for (const [x, y, l, r] of [[34, 34, 44, 2.2], [34, 34, 40, 4.4], [98, 96, 46, 5.6], [98, 96, 42, 0.9], [100, 24, 30, 3.4], [24, 104, 30, 0.4]]) leaf(p, x, y, l, r, g, a); petals(p, 36, 34, 27, b, c, 0.2); petals(p, 98, 96, 28, c, b, 0.8); petals(p, 98, 24, 13, b, c, 0.5); petals(p, 28, 100, 13, c, b, 1.1); } },
  palms: { name: 'Palms', w: 110, h: 110, n: 3, draw(p, [, b, c]) { for (const [x, y, k] of [[32, 48, b], [86, 102, b]]) { p.ink([[x + 5, y + 36], [x - 1, y + 16], [x, y - 6]], 6, c, [0, 0.3]); for (const a of [-1.9, -1.2, -0.5, 0.4, 1.1, 1.8]) p.ink([[x, y - 6], [x + Math.sin(a) * 18, y - 14 - Math.cos(a) * 13], [x + Math.sin(a) * 32, y - 4 - Math.cos(a) * 14]], 8, k, [0.1, 0.6]); } p.dot(86, 24, 9, c); } },
  waves: { name: 'Swell', w: 60, h: 40, n: 3, draw(p, [, b, c]) { for (const [y, k] of [[8, b], [28, c], [48, b], [-12, c]]) p.ink([[-30, y], [-15, y - 7], [0, y], [15, y + 7], [30, y], [45, y - 7], [60, y], [75, y + 7], [90, y]], 7, k, [0, 0]); } },
  leopard: { name: 'Leopard', w: 100, h: 100, n: 3, draw(p, [, b, c]) { for (const [x, y, r, t] of [[18, 18, 11, 0], [54, 12, 9, 1.4], [84, 30, 11, 2.8], [36, 46, 12, 4], [70, 62, 11, 0.7], [16, 74, 10, 2.1], [48, 84, 11, 5.2], [88, 88, 9, 3.3]]) { p.dot(x, y, r * 0.72, c, r * 0.6, t); for (const a of [0, 2.2, 4.1]) p.dot(x + Math.cos(a + t) * r * 0.85, y + Math.sin(a + t) * r * 0.8, r * 0.5, b, r * 0.3, a + t + 1.57); } } },
  scales: { name: 'Barramundi', w: 32, h: 32, n: 3, draw(p, [, b, c]) { for (const [x, y] of [[0, 0], [32, 0], [16, 16], [-16, 16], [48, 16], [0, 32], [32, 32]]) p.dot(x, y, 15, c).dot(x, y - 2, 13, b).dot(x, y - 7, 9, mix(b, '#ffffff', 0.25)); } },
  sequins: { name: 'Sequins', w: 40, h: 36, n: 3, draw(p, [a, b, c]) { for (let i = 0; i < 24; i++) { const x = (i % 4) * 10 + (Math.floor(i / 4) % 2) * 5, y = Math.floor(i / 4) * 6 + 3, k = [a, b, a, c, b, a, mix(b, '#ffffff', 0.6)][(i * 5) % 7]; for (const d of [0, 40]) p.dot(x + d, y, 5.4, mix(k, INK, 0.45), 4.4).dot(x + d, y - 0.7, 4.4, k, 3.4); } } },
  opal: { name: 'Opal', w: 120, h: 120, n: 3, draw(p, [a, b, c]) { for (let i = 0; i < 60; i++) { const x = luck(i) * 120, y = luck(i, 2) * 120, k = [b, c, mix(a, b, 0.5), mix(b, c, 0.5), a, mix(c, '#ffffff', 0.4)][i % 6]; for (const dx of [-120, 0, 120]) for (const dy of [-120, 0, 120]) star(p, x + dx, y + dy, 9 + (i % 4) * 4, k, 3, 0.8); } } },
  ibis: { name: 'Bin chicken', w: 104, h: 104, n: 3, draw(p, [, b, c]) { for (const [x, y, s] of [[28, 30, 1], [80, 82, -1]]) { const q = (l) => l.map(([u, v, ...k]) => [x + u * s, y + v, ...k]); p.ink(q([[4, 12], [3, 26]]), 2.6, c, [0, 0]).ink(q([[-2, 12], [-4, 26]]), 2.6, c, [0, 0]); p.fill(q([[-17, 6], [-6, -5], [9, -5], [13, 4], [4, 13], [-8, 13]]), b).fill(q([[-20, 10, 1], [-10, 0], [-6, 9]]), c); p.ink(q([[10, 0], [15, -8], [12, -16], [16, -21]]), 5, c, [0, 0]); p.dot(x + 16 * s, y - 21, 4.4, c); p.ink(q([[18, -21], [27, -16], [29, -4]]), 3.4, c, [0, 0.6]); } } },
  pineapple: { name: 'Big Pineapple', w: 90, h: 100, n: 3, draw(p, [, b, c]) { for (const [x, y] of [[24, 32], [68, 82]]) { for (const a of [-0.7, -0.35, 0, 0.35, 0.7]) leaf(p, x, y - 9, 20, a, c); p.dot(x, y + 5, 11, b, 15); p.clip([[x - 11, y + 5], [x, y - 10], [x + 11, y + 5], [x, y + 20]], () => { for (const d of [-16, -8, 0, 8, 16]) p.ink([[x - 14, y + d - 8], [x + 14, y + d + 18]], 1.4, c, [0, 0], 0.7).ink([[x + 14, y + d - 8], [x - 14, y + d + 18]], 1.4, c, [0, 0], 0.7); }); } } },
  camo: { name: 'Camouflage', w: 130, h: 110, n: 3, draw(p, [, b, c]) { const blob = (x, y, r, k, t) => { for (const dx of [-130, 0, 130]) for (const dy of [-110, 0, 110]) p.fill(Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * 6.283, q = r * (0.75 + 0.35 * Math.sin(i * 2.4 + t)); return [x + dx + Math.cos(a) * q * 1.35, y + dy + Math.sin(a) * q * 0.75]; }), k); }; blob(26, 24, 24, b, 1); blob(92, 40, 27, c, 2); blob(44, 78, 26, c, 4); blob(108, 92, 22, b, 5); blob(70, 8, 13, b, 3); } },
  cable: { name: 'Cable knit', w: 40, h: 44, n: 1, draw(p, [a]) { const d = mix(a, INK, 0.36), l = mix(a, '#ffffff', 0.25); for (const s of [1, -1]) p.ink([[20 - 7 * s, -11], [20 + 7 * s, 11], [20 - 7 * s, 33], [20 + 7 * s, 55]], 8, d, [0, 0]).ink([[20 - 7 * s, -11], [20 + 7 * s, 11], [20 - 7 * s, 33], [20 + 7 * s, 55]], 5, l, [0, 0]); for (const x of [2, 38]) bar(p, x - 1.2, 0, 2.4, 44, d); } },
  cord: { name: 'Corduroy', w: 9, h: 9, n: 1, draw(p, [a]) { bar(p, 0, 0, 2.4, 9, mix(a, INK, 0.34)); bar(p, 4.6, 0, 2, 9, mix(a, '#ffffff', 0.14)); } },
  galaxy: { name: 'Outer space', w: 120, h: 120, n: 3, draw(p, [, b, c]) { p.dot(34, 40, 18, b).ring(34, 40, 25, 4, c, 7); p.dot(90, 92, 11, c).dot(86, 89, 3, b).dot(93, 95, 2, b); for (let i = 0; i < 16; i++) p.dot(luck(i) * 118, luck(i, 2) * 118, 1.6 + (i % 3), '#ffffff'); star(p, 92, 28, 9, '#ffffff', 4, 0.25); } },
};

const kept = new Map();
/** A tile as pixels, `res` to the unit, ready to be looked up. */
export function tile(id, colours, res) {
  const key = [id, ...colours, res].join();
  if (kept.has(key)) return kept.get(key);
  const t = PATTERNS[id] ?? PATTERNS.plain, w = Math.max(1, Math.round(t.w * res)), h = Math.max(1, Math.round(t.h * res)), c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = colours[0]; g.fillRect(0, 0, w, h); g.scale(w / t.w, h / t.h); t.draw(pen(g), colours);
  const made = { w, h, ux: w / t.w, uy: h / t.h, px: g.getImageData(0, 0, w, h).data };
  if (kept.size > 60) kept.clear();
  kept.set(key, made);
  return made;
}
/** Colour at u, v into out[0..2], blended between the four nearest pixels. */
export function sample(t, u, v, out) {
  let x = u * t.ux - 0.5, y = v * t.uy - 0.5; const { w, h, px } = t, fx = Math.floor(x), fy = Math.floor(y); x -= fx; y -= fy;
  const x0 = ((fx % w) + w) % w, y0 = ((fy % h) + h) % h, x1 = (x0 + 1) % w, y1 = (y0 + 1) % h, a = (y0 * w + x0) * 4, b = (y0 * w + x1) * 4, c = (y1 * w + x0) * 4, d = (y1 * w + x1) * 4;
  for (let k = 0; k < 3; k++) out[k] = (px[a + k] * (1 - x) + px[b + k] * x) * (1 - y) + (px[c + k] * (1 - x) + px[d + k] * x) * y;
}
