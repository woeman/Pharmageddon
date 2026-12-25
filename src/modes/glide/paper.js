// Cut paper, made in code: people, trees, houses and weather, each a stack of
// shapes that cast a small shadow on the one below. Everything is cut once, at
// a size for this screen, and then only moved about.

const TAU = Math.PI * 2;
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
/** Repeatable odds and ends, so a hill looks the same every time it is drawn. */
export const chance = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

let grain = null;
/** The tooth of the paper: faint specks and fibres to lay over a flat colour. */
export function paperGrain() {
  if (grain) return grain;
  grain = canvas(256, 256);
  const g = grain.getContext('2d'), data = g.createImageData(256, 256);
  for (let i = 0; i < 65536; i++) {
    const v = Math.random();
    data.data[i * 4] = data.data[i * 4 + 1] = data.data[i * 4 + 2] = v > 0.5 ? 255 : 30;
    data.data[i * 4 + 3] = Math.abs(v - 0.5) * 34;
  }
  g.putImageData(data, 0, 0);
  g.lineCap = 'round';
  for (let i = 0; i < 260; i++) {
    const x = Math.random() * 256, y = Math.random() * 256, a = Math.random() * TAU, l = 4 + Math.random() * 12;
    g.strokeStyle = i % 2 ? 'rgba(255,255,255,.11)' : 'rgba(60,40,40,.06)';
    g.lineWidth = 0.6 + Math.random();
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + 2, y + Math.sin(a) * l * 0.5 - 2, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  return grain;
}

export function shade(hex, by) {
  const n = parseInt(hex.slice(1), 16), f = (v) => Math.round(Math.max(0, Math.min(255, by < 0 ? v * (1 + by) : v + (255 - v) * by)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

/** A pair of scissors: cut(colour, shape, lift) lays one more piece on the pile. */
export function scissors(g, unit) {
  const tooth = g.createPattern(paperGrain(), 'repeat');
  return (colour, shape, lift = 1) => {
    const path = new Path2D(); shape(path);
    g.save();
    g.shadowColor = 'rgba(40,22,40,.42)'; g.shadowBlur = 0.09 * unit * lift; g.shadowOffsetX = 0.025 * unit * lift; g.shadowOffsetY = 0.055 * unit * lift;
    g.fillStyle = colour; g.fill(path);
    g.restore();
    g.save(); g.clip(path);
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = tooth; g.fillRect(0, 0, g.canvas.width, g.canvas.height); g.restore();
    g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 0.035; g.stroke(path);
    g.restore();
  };
}
/** Cut a picture `w` by `h` metres, standing on (ox, oy). Draw with stamp(). */
export function make(w, h, ox, oy, unit, draw) {
  const c = canvas(w * unit, h * unit), g = c.getContext('2d');
  g.setTransform(unit, 0, 0, unit, ox * unit, oy * unit);
  g.lineJoin = g.lineCap = 'round';
  draw(scissors(g, unit), g);
  return { c, w, h, ox, oy };
}
/** Put a picture down at (x, y) on screen, `size` pixels to the metre. */
export function stamp(g, p, x, y, size, turn = 0, flip = 1, stretch = 1) {
  if (!turn && flip === 1 && stretch === 1) { g.drawImage(p.c, x - p.ox * size, y - p.oy * size, p.w * size, p.h * size); return; }
  g.save(); g.translate(x, y); g.rotate(turn); g.scale(flip, stretch);
  g.drawImage(p.c, -p.ox * size, -p.oy * size, p.w * size, p.h * size);
  g.restore();
}

// ---- Shapes ----------------------------------------------------------------------
const disc = (x, y, r, ry = r, turn = 0) => (p) => p.ellipse(x, y, r, ry, turn, 0, TAU);
const poly = (...pts) => (p) => { pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); };
/** A smooth blob through the points. */
const blob = (...pts) => (p) => {
  const n = pts.length, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  p.moveTo(...mid(pts[n - 1], pts[0]));
  pts.forEach((a, i) => p.quadraticCurveTo(a[0], a[1], ...mid(a, pts[(i + 1) % n])));
  p.closePath();
};
/** A limb: a strip with round ends, through two or three joints. */
const limb = (r, ...pts) => (p) => {
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i], a = Math.atan2(by - ay, bx - ax);
    p.moveTo(ax + Math.sin(a) * r, ay - Math.cos(a) * r);
    p.arc(ax, ay, r, a - Math.PI / 2, a + Math.PI / 2, true); p.lineTo(bx - Math.sin(a) * r, by + Math.cos(a) * r);
    p.arc(bx, by, r, a + Math.PI / 2, a - Math.PI / 2, true); p.closePath();
  }
};
const flower = (x, y, r, n = 5, turn = 0) => (p) => { for (let i = 0; i < n; i++) { const a = turn + (i / n) * TAU; p.moveTo(x, y); p.ellipse(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.46, r * 0.36, a, 0, TAU); } };
const box = (x, y, w, h) => (p) => p.rect(x, y, w, h);

// ---- People ------------------------------------------------------------------------
const SICK = ['#a9c27a', '#9dba83', '#b3c486', '#94b38c'], SKIN = ['#efc3a0', '#c68d62', '#8d5c40', '#dda47c'];
const HAIR = ['#3a2a2e', '#7a4a2c', '#c98f46', '#2a2430', '#a8604a', '#d8d2cc'];
const DRESS = {
  shuffler: { shirts: ['#e08a5a', '#6f9fb0', '#d6a546', '#b77b98'], legs: '#5c6478' },
  sunburnt: { shirts: ['#58b0a4', '#e27d72', '#e2b04e'], legs: '#e9dfc6', hat: 'straw', flowers: true },
  backpacker: { shirts: ['#7fa06a', '#8a86b8'], legs: '#a58a68', pack: true },
  influencer: { shirts: ['#c79ad0', '#f0b8b0'], legs: '#f4ead8', hat: 'shades' },
  jogger: { shirts: ['#ef8f86', '#f0c75c'], legs: '#4d5877', hat: 'band' },
  tradie: { shirts: ['#f0a43c'], legs: '#4c5a78', hat: 'hard' },
  peloton: { shirts: ['#ead04c', '#e88f6a', '#74b4bc'], legs: '#333848', hat: 'helmet' },
  frontrower: { shirts: ['#8c3f56'], legs: '#f4ead8', big: 1.45, stripe: true },
  forecaster: { shirts: ['#e8a13c'], legs: '#5a4a6e', hat: 'bob' },
  retreat: { shirts: ['#f4efe2'], legs: '#e7dcc6', hat: 'towel' },
};
const variants = (type) => 4;

function head(cut, x, y, d, v, sick, tilt = 0) {
  const skin = (sick ? SICK : SKIN)[v % 4], hair = d.hat === 'bob' ? '#2b2024' : HAIR[(v * 5 + d.shirts.length) % 6];
  const at = (dx, dy) => [x + dx * Math.cos(tilt) - dy * Math.sin(tilt), y + dx * Math.sin(tilt) + dy * Math.cos(tilt)];
  if (d.hat === 'bob') cut(hair, blob(at(-0.34, -0.3), at(0, -0.44), at(0.34, -0.3), at(0.4, 0.24), at(0.2, 0.3), at(-0.2, 0.3), at(-0.4, 0.24)));
  cut(skin, disc(...at(0, 0), 0.3, 0.33, tilt));
  if (d.hat !== 'towel') cut(hair, blob(at(-0.34, -0.04), at(-0.33, -0.36), at(0, -0.46), at(0.33, -0.36), at(0.34, -0.06), at(0.16, -0.2), at(-0.12, -0.18)), 0.6);
  const ink = '#33262e';
  if (sick) {
    for (const e of [-0.12, 0.13]) { cut('#f3e8a6', disc(...at(e, 0), 0.085), 0.3); cut(ink, disc(...at(e + 0.01, 0.015), 0.028), 0); }
    cut('#7a3b48', disc(...at(0.02, 0.17), 0.09, 0.06, tilt), 0.3);
  } else {
    for (const e of [-0.11, 0.12]) cut(ink, disc(...at(e, 0), 0.036, 0.045, tilt), 0);
    cut('#b4524e', (p) => { const [a, b] = at(0, 0.1); p.arc(a, b, 0.11, tilt + 0.15, tilt + Math.PI - 0.15); p.closePath(); }, 0);
    for (const e of [-0.2, 0.2]) cut('rgba(226,120,104,.5)', disc(...at(e, 0.09), 0.05), 0);
  }
  if (d.hat === 'straw') { cut('#e3c478', disc(...at(0, -0.22), 0.52, 0.1, tilt)); cut('#edd492', blob(at(-0.27, -0.24), at(-0.25, -0.5), at(0, -0.56), at(0.25, -0.5), at(0.27, -0.24)), 0.6); cut('#d06a58', poly(at(-0.27, -0.24), at(-0.26, -0.33), at(0.26, -0.33), at(0.27, -0.24)), 0); }
  if (d.hat === 'hard') { cut('#f4d34e', (p) => { const [a, b] = at(0, -0.13); p.arc(a, b, 0.35, Math.PI + tilt, tilt); p.closePath(); }); cut('#e0b93a', limb(0.045, at(-0.4, -0.13), at(0.44, -0.13)), 0.6); }
  if (d.hat === 'helmet') { cut('#e9f0ec', blob(at(-0.38, -0.1), at(-0.36, -0.42), at(0.1, -0.52), at(0.42, -0.2), at(0.3, -0.1))); for (const e of [-0.14, 0.08]) cut('#5b6b80', disc(...at(e, -0.3), 0.1, 0.03, tilt - 0.4), 0); }
  if (d.hat === 'band') cut('#f7f0e2', poly(at(-0.32, -0.12), at(-0.31, -0.22), at(0.31, -0.22), at(0.32, -0.12)), 0.5);
  if (d.hat === 'towel') { cut('#fffaf0', blob(at(-0.36, -0.08), at(-0.4, -0.42), at(-0.05, -0.68), at(0.36, -0.44), at(0.36, -0.08), at(0, -0.2))); cut('#e6ddca', limb(0.03, at(-0.25, -0.2), at(0.2, -0.45)), 0); }
  if (d.hat === 'shades') { for (const e of [-0.13, 0.13]) cut('#5a3f66', disc(...at(e, -0.0), 0.105, 0.085), 0.4); }
}
function shirtOn(cut, d, v, shape, marks) {
  const c = d.shirts[v % d.shirts.length];
  cut(c, shape);
  if (d.flowers) for (const [x, y] of marks) cut('#fbf1dc', flower(x, y, 0.1, 5, x * 9), 0);
  if (d.stripe) for (const [x, y] of marks) cut('#f0d58a', box(x * 0.2 - 0.38, y - 0.05, 0.76, 0.1), 0);
}

/** One person, by what they do for a living and what they are doing now. */
function person(type, pose, v, sick, unit) {
  const d = DRESS[type], big = d.big ?? 1, skin = (sick ? SICK : SKIN)[v % 4], shoe = '#4a3f4c';
  return make(3.4 * big, 3.4 * big, 1.7 * big, 2.7 * big, unit, (cut, g) => {
    g.scale(big, big);
    if (pose === 'lie') { // on their back with their hands behind their head
      cut(d.hat === 'straw' ? '#e58f7a' : '#7fb3b0', poly([-1.45, -0.02], [1.45, -0.02], [1.35, 0.14], [-1.35, 0.14]), 0.6);
      cut(d.legs, limb(0.17, [0.35, -0.25], [0.8, -0.72], [1.15, -0.1])); cut(d.legs, limb(0.17, [0.35, -0.2], [1.25, -0.16]));
      cut(shoe, disc(1.42, -0.2, 0.1, 0.2)); cut(skin, limb(0.09, [-0.55, -0.3], [-1.05, -0.62], [-1.2, -0.22]));
      shirtOn(cut, d, v, blob([-0.75, -0.5], [0.2, -0.56], [0.5, -0.36], [0.4, -0.04], [-0.75, -0.04]), [[-0.4, -0.3], [0, -0.38], [0.15, -0.14]]);
      if (d.pack) cut('#6d5a86', blob([-0.7, -0.1], [-0.9, -0.55], [-0.4, -0.8], [0, -0.55], [0, -0.1]));
      head(cut, -1.02, -0.38, d, v, sick, -0.75);
    } else if (pose === 'sit') {
      cut(d.legs, limb(0.17, [0, -0.2], [0.62, -0.62], [0.95, -0.08])); cut(shoe, disc(1.05, -0.05, 0.2, 0.1));
      if (d.pack) cut('#6d5a86', blob([-0.75, 0], [-0.8, -1.2], [-0.35, -1.45], [0, -1.1], [0, 0]));
      shirtOn(cut, d, v, blob([-0.36, -1.12], [0.28, -1.12], [0.34, -0.1], [-0.4, -0.1]), [[-0.1, -0.8], [0.1, -0.45]]);
      cut(skin, limb(0.09, [0.15, -0.95], [0.5, -0.6], [0.75, -0.75])); head(cut, 0.02, -1.42, d, v, sick, 0.1);
    } else if (pose === 'ride') {
      for (const x of [-0.72, 0.72]) { cut('#3c4256', (p) => { p.arc(x, -0.42, 0.43, 0, TAU); p.arc(x, -0.42, 0.33, 0, TAU, true); }); cut('#cfd6d6', (p) => { p.arc(x, -0.42, 0.33, 0, TAU); p.arc(x, -0.42, 0.29, 0, TAU, true); }, 0); }
      cut('#d8685c', limb(0.045, [-0.72, -0.42], [-0.2, -1], [0.5, -1.02], [0.72, -0.42])); cut('#d8685c', limb(0.045, [-0.2, -1], [0, -0.42], [0.5, -1.02])); cut(shoe, limb(0.05, [0.5, -1.02], [0.6, -1.3], [0.75, -1.24]));
      cut(d.legs, limb(0.14, [-0.25, -1.2], [0.22, -0.9], [0.05, -0.4])); shirtOn(cut, d, v, limb(0.24, [-0.2, -1.35], [0.24, -1.72]), []);
      cut(skin, limb(0.08, [0.24, -1.65], [0.66, -1.32])); head(cut, 0.5, -2.02, d, v, sick, 0.15);
    } else {
      const run = pose === 'run', chain = pose === 'chain', hang = pose === 'hang';
      if (d.pack) cut('#6d5a86', blob([-0.55, -0.5], [-0.58, -1.6], [0, -1.8], [0.55, -1.6], [0.55, -0.5]));
      if (run) { cut(d.legs, limb(0.16, [-0.05, -0.8], [-0.4, -0.45], [-0.85, -0.55])); cut(d.legs, limb(0.16, [0.05, -0.8], [0.45, -0.6], [0.35, -0.08])); cut('#f7f0e2', disc(0.45, -0.04, 0.2, 0.1)); cut('#f7f0e2', disc(-0.95, -0.5, 0.1, 0.18)); } else {
        const sway = chain || hang ? -0.22 : 0;
        cut(d.legs, limb(0.17, [-0.14, -0.8], [-0.17 + sway, -0.14])); cut(d.legs, limb(0.17, [0.14, -0.8], [0.17 + sway * 1.4, -0.14]));
        cut(shoe, disc(-0.13 + sway, -0.05, 0.19, 0.1)); cut(shoe, disc(0.21 + sway * 1.4, -0.05, 0.19, 0.1));
      }
      const wide = d.big ? 0.12 : 0;
      if (chain) { cut(skin, limb(0.085, [0.3, -1.3], [0.62, -1.38])); cut(skin, limb(0.085, [-0.3, -1.3], [-0.62, -1.26])); }
      if (hang) { cut(skin, limb(0.085, [-0.26, -1.35], [-0.18, -2.25])); cut(skin, limb(0.085, [0.26, -1.35], [0.18, -2.25])); }
      if (pose === 'stand') { const up = sick ? 0.12 : -0.3; cut(skin, limb(0.09, [-0.26, -1.3], [-0.05, -1.1 - up * 0.2], [0.62, -1.25 + up])); cut(skin, limb(0.09, [0.26, -1.3], [0.8, -1.12 + up])); }
      if (run) { cut(skin, limb(0.085, [-0.24, -1.3], [-0.55, -1], [-0.3, -0.85])); cut(skin, limb(0.085, [0.24, -1.3], [0.42, -0.98], [0.75, -1.15])); }
      shirtOn(cut, d, v, blob([-0.36 - wide, -1.5], [0.36 + wide, -1.5], [0.36 + wide, -0.65], [-0.36 - wide, -0.65]), [[-0.12, -1.25], [0.14, -1], [-0.1, -0.82]]);
      if (d.hat === 'hard') cut('#e9e27a', box(-0.32, -1.02, 0.64, 0.1), 0);
      head(cut, 0, -1.84, d, v, sick);
    }
  });
}

// ---- Things ---------------------------------------------------------------------------
const PLANTS = {
  gum: [6, 9, 3, 8.6, (cut, c) => {
    cut('#d9cbb8', (p) => { p.moveTo(-0.28, 0); p.quadraticCurveTo(-0.05, -3, -0.5, -5); p.lineTo(-0.2, -5.1); p.quadraticCurveTo(0.15, -4, 0.2, -3.4); p.lineTo(0.95, -5); p.lineTo(1.2, -4.9); p.quadraticCurveTo(0.3, -2, 0.3, 0); p.closePath(); });
    [[-1, -5.2, 1.3], [1.3, -5.3, 1.2], [0.2, -6.4, 1.5], [-0.5, -5.6, 0.9]].forEach(([x, y, r], i) => { cut([c.leaf, c.leaf2, c.leaf3, c.leaf2][i], blob([x - r, y + r * 0.35], [x - r * 0.8, y - r * 0.6], [x, y - r * 0.9], [x + r * 0.9, y - r * 0.5], [x + r, y + r * 0.4], [x + r * 0.2, y + r * 0.6]), 2); });
  }],
  jaca: [8, 7.6, 4, 7.2, (cut, c) => {
    cut('#7d5f58', (p) => { p.moveTo(-0.3, 0); p.quadraticCurveTo(-0.1, -1.6, -1.6, -3.4); p.lineTo(-1.2, -3.5); p.quadraticCurveTo(-0.2, -2.6, 0, -2.2); p.quadraticCurveTo(0.6, -2.8, 1.5, -3.6); p.lineTo(1.8, -3.4); p.quadraticCurveTo(0.4, -1.8, 0.35, 0); p.closePath(); });
    [[-1.9, -3.8, 1.2, 0], [1.9, -3.9, 1.25, 0], [0, -4.1, 1.7, 1], [-0.9, -4.9, 1.2, 2], [1, -5, 1.15, 2]].forEach(([x, y, r, k]) => cut([c.jaca, c.jaca2, c.jaca3][k], blob([x - r, y + r * 0.3], [x - r * 0.9, y - r * 0.6], [x - r * 0.1, y - r * 0.95], [x + r * 0.8, y - r * 0.7], [x + r * 1.05, y + r * 0.2], [x + r * 0.3, y + r * 0.6], [x - r * 0.4, y + r * 0.45]), 2));
    for (let i = 0; i < 26; i++) { const a = chance(i) * TAU, r = Math.sqrt(chance(i + 40)); cut([c.jaca3, c.jaca2, '#f0e4f4'][i % 3], flower(Math.cos(a) * r * 2.6, -4.3 + Math.sin(a) * r * 1.2, 0.24, 5, a), 0.5); }
  }],
  palm: [6, 8, 3, 7.4, (cut, c) => {
    cut('#a5836a', (p) => { p.moveTo(-0.2, 0); p.quadraticCurveTo(0.35, -2.8, 0, -5.4); p.lineTo(0.28, -5.4); p.quadraticCurveTo(0.7, -2.8, 0.25, 0); p.closePath(); });
    [-2.9, -0.2, -2.4, -0.7, -1.95, -1.15].forEach((a, i) => { const l = 2.4, dx = Math.cos(a) * l, dy = Math.sin(a) * l; cut(i % 2 ? c.leaf2 : c.leaf, (p) => { p.moveTo(0.14, -5.4); p.quadraticCurveTo(0.14 + dx * 0.5 - dy * 0.1, -5.9 + dy * 0.85, 0.14 + dx, -5.4 + dy * 0.35 + 0.6); p.quadraticCurveTo(0.14 + dx * 0.5, -5.1 + dy * 0.5, 0.14, -5.4); }, 1.4); });
  }],
  shrub: [4, 2.6, 2, 2.2, (cut, c) => { [[-0.7, -0.5, 0.8], [0.7, -0.5, 0.75], [0, -0.85, 0.9]].forEach(([x, y, r], i) => cut([c.leaf2, c.leaf, c.leaf3][i], disc(x, y, r, r * 0.8), 1.3)); [[-0.6, -0.7], [0.1, -1.1], [0.8, -0.6]].forEach(([x, y], i) => { cut(['#ef8d7e', '#f6d9a0', '#ef8d7e'][i], flower(x, y, 0.26, 5, i), 0.6); cut('#f4c14e', disc(x, y, 0.07), 0); }); }],
  house: [7, 6, 3.5, 5.6, (cut, c) => {
    for (const x of [-2.1, -0.8, 0.8, 2.1]) cut('#efe3cf', box(x - 0.09, -1.3, 0.18, 1.5));
    cut(c.wall, box(-2.4, -3.1, 4.8, 1.9)); cut('#fbf3e2', box(-2.6, -1.4, 5.2, 0.2));
    cut(c.roof, poly([-3, -3], [-1.9, -4.7], [1.9, -4.7], [3, -3]), 1.5); cut(shade(c.roof, 0.14), poly([-1.2, -3], [0, -4.3], [1.2, -3]), 1.2);
    for (const x of [-1.6, 1.5]) { cut('#fbf3e2', box(x - 0.42, -2.7, 0.84, 1)); cut('#f3d98e', box(x - 0.32, -2.6, 0.64, 0.8), 0.4); }
    cut('#6b86a0', box(-0.3, -2.7, 0.6, 1.4)); for (let x = -2.4; x < 2.5; x += 0.3) cut('#fbf3e2', box(x, -1.9, 0.07, 0.55), 0.2); cut('#fbf3e2', box(-2.5, -1.95, 5, 0.1), 0.4);
  }],
};
/** A pleated paper rosette: folded, fanned out and pinned in the middle. */
const rosette = (rim, light, dark, middle, mark) => [4.6, 4.6, 2.3, 2.3, (cut) => {
  const n = 18, at = (i, r) => [Math.cos((i / n) * TAU) * r, Math.sin((i / n) * TAU) * r];
  cut(rim, (p) => { for (let i = 0; i < n; i++) { const [x, y] = at(i, 1.8); p.moveTo(x + 0.36, y); p.arc(x, y, 0.36, 0, TAU); } p.moveTo(1.85, 0); p.arc(0, 0, 1.85, 0, TAU); }, 1.6);
  cut(light, disc(0, 0, 1.68), 1);
  cut(dark, (p) => { for (let i = 0; i < n; i++) { p.moveTo(0, 0); p.lineTo(...at(i, 1.66)); p.lineTo(...at(i + 0.5, 1.66)); p.closePath(); } }, 0.3);
  cut(middle, flower(0, 0, 0.95, 8), 1); cut('#fffaf0', disc(0, 0, 0.55), 0.8);
  if (mark) cut(mark, (p) => { p.rect(-0.11, -0.36, 0.22, 0.72); p.rect(-0.36, -0.11, 0.72, 0.22); }, 0.3);
}];
const THINGS = {
  rosette: rosette('#2b7d74', '#7fd6c9', '#3dbcae', '#d9f3ec', '#2f9d92'),
  medal: rosette('#c98a3c', '#f9dfa0', '#f0c266', '#fff3d2', '#2f9d92'),
  coral: rosette('#b8604e', '#f6bfb0', '#ef8d7e', '#fbe4dc', '#2f9d92'),
  lotus: rosette('#7f9a72', '#dfe4cb', '#b2c49e', '#fffaf0', '#7f9a72'),
  // Eight darts folded into a star
  star: [7, 7, 3.5, 3.5, (cut) => { for (const [k, r, a, b] of [[0.5, 2.5, '#2b7d74', '#3dbcae'], [0, 3.2, '#fffdf6', '#cfdcdc']]) for (let i = 0; i < 8; i++) { const w = ((i + k) / 8) * TAU, pt = (t, q) => [Math.cos(w + t) * q, Math.sin(w + t) * q]; cut(a, poly([0, 0], pt(-0.36, 1.25), pt(0, r)), 0.9); cut(b, poly([0, 0], pt(0.36, 1.25), pt(0, r)), 0.5); } }],
  barbie: [6, 5, 3, 4.6, (cut) => {
    cut('#e9dcc4', box(-1.5, -1.05, 3, 1.1)); cut('#c9b79a', box(-1.5, -0.8, 3, 0.12), 0); cut('#7f8b93', box(-1.65, -1.2, 3.3, 0.2)); cut('#d96f50', disc(0.95, -0.4, 0.15), 0.4);
    for (const x of [-1, -0.45, 0.1, 0.65]) cut('#a4543c', limb(0.09, [x, -1.28], [x + 0.35, -1.28]), 0.6);
    for (const x of [-2.2, 2.2]) cut('#8c7a6b', box(x - 0.08, -3.4, 0.16, 3.5)); cut('#6f9a90', poly([-2.9, -3.2], [0, -4.2], [2.9, -3.2]), 1.6); cut('#8fb8ac', poly([-2.9, -3.2], [0, -3.75], [2.9, -3.2]), 0.6);
  }],
  maggie: [3, 2.2, 1.5, 1.4, (cut) => {
    cut('#2f2b38', blob([-1.3, 0.05], [-0.5, -0.5], [0.5, -0.45], [0.7, 0], [0, 0.32])); cut('#fbf6ea', blob([-0.55, -0.3], [0.1, -0.62], [0.35, -0.25], [-0.1, 0]), 0.6);
    cut('#2f2b38', disc(0.75, -0.32, 0.3)); cut('#e6e3da', poly([0.98, -0.42], [1.45, -0.24], [0.98, -0.2]), 0.4); cut('#d8543c', disc(0.84, -0.38, 0.07), 0); cut('#2f2b38', disc(0.85, -0.38, 0.03), 0);
  }],
  wing: [2.4, 2.6, 0.6, 2.4, (cut) => { cut('#2f2b38', blob([0, 0], [-0.5, -1.6], [0.3, -2.3], [0.9, -1.5], [0.75, 0])); cut('#fbf6ea', blob([0.1, -0.2], [-0.05, -1.1], [0.35, -1.4], [0.5, -0.3]), 0.5); }],
  kite: [4, 4, 2, 3.4, (cut) => { cut('#e58372', poly([0, 0], [-1.35, -1.6], [0, -2.9], [1.35, -1.6]), 1.6); cut('#f3cf80', poly([0, 0], [0, -2.9], [1.35, -1.6]), 0.6); cut('#7bb0ac', poly([0, -1.6], [0, -2.9], [-1.35, -1.6]), 0.6); }],
  weather: [5, 6, 2.5, 5.6, (cut) => { cut('#f2efe6', disc(0, -3, 2.15, 2.3), 2); cut('#dfe6e2', (p) => { p.ellipse(0, -3, 2.15, 2.3, 0, -1.2, 1.6); p.ellipse(-0.5, -3, 1.6, 2.2, 0, 1.6, -1.2, true); p.closePath(); }, 0.4); cut('#e8a13c', box(-2.05, -3.35, 4.1, 0.6), 0.6); cut('#c7bca8', poly([-0.3, -0.8], [0.3, -0.8], [0.12, -0.1], [-0.12, -0.1])); }],
  retreat: [12, 17, 6, 15.6, (cut) => {
    const sage = ['#c9d4b4', '#b2c49e', '#dfe4cb', '#9fb78f'];
    cut(sage[1], (p) => { p.moveTo(0, -14.6); p.bezierCurveTo(6.6, -14.6, 6.4, -7.4, 1.6, -3.2); p.lineTo(-1.6, -3.2); p.bezierCurveTo(-6.4, -7.4, -6.6, -14.6, 0, -14.6); }, 3);
    for (const [k, w] of [[0, 3.9], [2, 2.2], [3, 0.75]]) cut(sage[k], (p) => { p.moveTo(0, -14.6); p.bezierCurveTo(w * 1.33, -14.4, w * 1.3, -7.4, w * 0.38, -3.2); p.lineTo(-w * 0.38, -3.2); p.bezierCurveTo(-w * 1.3, -7.4, -w * 1.33, -14.4, 0, -14.6); }, 1.2);
    cut('#7f9a72', flower(0, -9.6, 1.9, 8), 1); cut('#f4efe2', disc(0, -9.6, 0.5), 0.6);
    for (const x of [-1.4, 1.4]) cut('#a08c74', limb(0.05, [x, -3.2], [x * 0.95, -1.3])); cut('#c39a68', poly([-1.7, -1.4], [1.7, -1.4], [1.4, 0.9], [-1.4, 0.9]), 1.6); for (const y of [-0.9, -0.3, 0.3]) cut('#ab8253', box(-1.52, y, 3.04, 0.14), 0.2); cut('#7e5f43', box(-1.85, -1.55, 3.7, 0.3));
  }],
  cloud: [14, 7, 7, 6, (cut) => { cut('#eef3f2', blob([-6, 0], [-6, -1.5], [-4.6, -1.8], [-3.9, -3.6], [-1.6, -3.9], [0.2, -4.9], [2.6, -3.9], [4, -2.6], [5.8, -2], [6.2, 0]), 2.2); cut('#ffffff', blob([-4.8, 0], [-4.7, -1.2], [-3, -1.5], [-2, -2.8], [0.2, -2.9], [1.6, -1.9], [3.4, -1.9], [4.8, -0.9], [4.8, 0]), 1.8); }],
  gloom: [18, 11, 9, 9, (cut) => { cut('#7d8597', blob([-8, 0.6], [-7.8, -3], [-5, -3.6], [-4, -6.6], [0, -7.4], [2, -5.6], [5, -6], [6.4, -3], [8.2, -2], [8, 0.6]), 3); cut('#8f97a6', blob([-6, 0.4], [-5.6, -2], [-3, -2.4], [-2, -4.4], [1, -4.6], [2.4, -2.8], [4.6, -2.8], [5.6, 0.4]), 2); }],
  bolt: [4, 9, 2, 8.6, (cut) => cut('#f7dc7c', poly([0.4, -8], [-1.4, -3.8], [-0.2, -3.9], [-0.9, 0], [1.5, -5], [0.3, -4.9], [1.3, -8]), 1.5)],
  tablet: [1.2, 1.2, 0.6, 0.6, (cut) => { cut('#f4fffb', disc(0, 0, 0.44)); cut('#3dbcae', disc(0, 0, 0.32), 0.4); cut('#f4fffb', limb(0.045, [-0.2, 0.14], [0.2, -0.14]), 0); }],
  sign: [6, 4, 3, 3.6, (cut) => { for (const x of [-1.8, 1.8]) cut('#8c7a6b', box(x - 0.1, -1.6, 0.2, 1.8)); cut('#fbf3e2', box(-2.7, -3, 5.4, 1.6), 1.2); cut('#5f8f86', box(-2.52, -2.84, 5.04, 1.28), 0.5); }],
  shop: [9, 8, 4.5, 7.5, (cut) => {
    cut('#fbf3e2', box(-3.4, -4.4, 6.8, 4.6), 1.6); cut('#e8dcc4', box(-3.4, -0.5, 6.8, 0.7), 0.2); cut('#e7c06a', poly([-3.9, -4.3], [-3.2, -5.6], [3.2, -5.6], [3.9, -4.3]), 1.4);
    for (let i = 0; i < 6; i++) cut(i % 2 ? '#fbf3e2' : '#3dbcae', (p) => { const x = -3.6 + i * 1.2; p.rect(x, -3.5, 1.2, 0.6); p.moveTo(x + 1.2, -2.9); p.arc(x + 0.6, -2.9, 0.6, 0, Math.PI); }, 0.9);
    cut('#9ccfd0', box(-3, -2.4, 2.7, 1.8), 0.4); cut('#6b86a0', box(0.7, -2.5, 1.5, 2.6), 0.4); cut('#3dbcae', disc(0, -6.3, 0.85), 1.2); cut('#fbf3e2', (p) => { p.rect(-0.16, -6.85, 0.32, 1.1); p.rect(-0.55, -6.46, 1.1, 0.32); }, 0.4);
  }],
};

/** Everything, cut to size when it is first needed. */
export function cutter(unit) {
  const kept = new Map();
  const keep = (key, build) => { let p = kept.get(key); if (!p) { p = build(); kept.set(key, p); } return p; };
  return {
    unit,
    person: (type, pose, seed, sick) => { const v = Math.floor(seed * variants(type)); return keep(`${type}/${pose}/${v}/${sick}`, () => person(type, pose, v, sick, unit)); },
    plant: (kind, sky) => keep(`${kind}/${sky.id}`, () => { const [w, h, ox, oy, draw] = PLANTS[kind]; return make(w, h, ox, oy, unit * 0.7, (cut) => draw(cut, sky)); }),
    thing: (kind) => keep(kind, () => { const [w, h, ox, oy, draw] = THINGS[kind]; return make(w, h, ox, oy, unit * (w > 8 ? 0.6 : 0.9), draw); }),
  };
}
