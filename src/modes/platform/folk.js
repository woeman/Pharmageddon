// Everyone asleep on the bridge. They are part of the drawing, in white line on
// blue, until they are cured. Then they get their colour back. Units are metres,
// feet (or seat) at (0, 0), facing right.
import { limb } from './hero.js';

const DRAWN = { ink: '#06236f', skin: '#93dde0', dim: '#5fb2c9', line: '#eaf4ff' };
// what: [drawn, in colour]
const WEAR = {
  nightshift: { hat: 'beanie', top: ['#3f79e0', '#2b3f7a'], vest: ['#cfe6ff', '#ff8a1f'], legs: ['#2a5cc8', '#38405c'], shoes: ['#dcebff', '#b9722e'], hair: ['#1f4db8', '#4a2f1c'], skin: '#e2a878' },
  tradie: { hat: 'hard', top: ['#5b93ec', '#2e7d6b'], vest: ['#e4f1ff', '#ffd21f'], legs: ['#2a5cc8', '#c9a56a'], shoes: ['#dcebff', '#a8642a'], hair: ['#1f4db8', '#2b1b1b'], skin: '#c98d5e', shorts: true, wide: 1.12, beard: true },
  sleepwalker: { hat: 'nightcap', top: ['#bcd8ff', '#f3ead6'], legs: ['#bcd8ff', '#f3ead6'], stripe: ['#4a86ea', '#c65a7a'], shoes: ['#eaf4ff', '#8a63e0'], hair: ['#1f4db8', '#c9762b'], skin: '#f0c39a' },
  jogger: { hat: 'band', top: ['#7fb0f5', '#ff4f9a'], legs: ['#2a5cc8', '#2b1b3d'], shoes: ['#ffffff', '#b6ff5c'], hair: ['#1f4db8', '#1b1420'], skin: '#8c5a3a', shorts: true, slim: 0.9, pony: true },
  frontrower: { hat: 'scrum', top: ['#4f86e6', '#1f6b4a'], hoops: ['#dcebff', '#f3ead6'], legs: ['#dcebff', '#f4f4f0'], shoes: ['#eaf4ff', '#1b1b22'], hair: ['#1f4db8', '#3a2a20'], skin: '#c98d5e', shorts: true, wide: 1.5, big: 1.18 },
  priya: { hat: 'long', top: ['#6fa3f0', '#e0466f'], coat: ['#eaf4ff', '#ffffff'], legs: ['#2a5cc8', '#2b3352'], shoes: ['#dcebff', '#f2b632'], hair: ['#1a429f', '#1c1420'], skin: '#a86f48', slim: 0.92, clip: true },
};

const INK = '#0a1033';
let ink = DRAWN.ink, tone = 0;
const pick = (pair) => pair[tone];
function shape(c, fill, path, line = 0.032) { c.beginPath(); path(); c.closePath(); if (line) { c.lineWidth = line * 2; c.strokeStyle = tone ? INK : DRAWN.line; c.lineJoin = 'round'; c.stroke(); } if (fill) { c.fillStyle = fill; c.fill(); } }
const seg = (a, ang, l) => [a[0] + Math.sin(ang) * l, a[1] + Math.cos(ang) * l];
const joint = (c, list, fill) => { const edge = tone ? INK : DRAWN.line; for (const [a, b, p, q] of list) limb(c, a, b, p, q, edge, 0.032, edge); for (const [a, b, p, q] of list) limb(c, a, b, p, q, fill, 0); };

/** One person. `z` is from the rules and `t` is seconds. */
export function drawFolk(c, z, t) {
  const w = WEAR[z.type]; if (!w) return;
  tone = z.cured ? 1 : 0; ink = tone ? INK : DRAWN.ink;
  const skin = tone ? w.skin : DRAWN.skin, dim = tone ? w.skin : DRAWN.dim, wide = (w.wide ?? 1) * (w.slim ?? 1), p = pose(z, t);
  c.save(); c.scale(w.big ?? 1, w.big ?? 1); c.lineCap = 'round';
  const hip = [p.x ?? 0, p.hip], neck = [hip[0] + Math.sin(p.lean) * 0.44, hip[1] - Math.cos(p.lean) * 0.44];
  const legs = (o, a, b, fill) => { const h = [hip[0] + o, hip[1]], k = seg(h, a, 0.27), f = seg(k, b, 0.25); joint(c, [[h, k, 0.1 * wide, 0.078], [k, f, 0.074, 0.056]], w.shorts ? dim : fill); if (w.shorts) joint(c, [[h, seg(h, a, 0.19), 0.115 * wide, 0.1]], fill); foot(c, f, b, pick(w.shoes)); };
  const arm = (o, a, b, fill, back) => { const s = [neck[0] + o, neck[1] + 0.08], e = seg(s, a, 0.21), h = seg(e, b, 0.21); joint(c, [[e, h, 0.05, 0.045]], back ? dim : skin); joint(c, [[s, e, 0.07 * wide, 0.06]], fill); shape(c, back ? dim : skin, () => c.arc(h[0], h[1], 0.055, 0, 7), 0.022); return h; };
  const top = pick(w.coat ?? w.top), under = pick(w.legs);
  arm(0.08, p.arms[2], p.arms[3], top, true);
  legs(-0.04, p.legs[2], p.legs[3], under);
  legs(0.05, p.legs[0], p.legs[1], under);
  body(c, w, hip, neck, wide, p, top);
  head(c, w, neck, p, t, skin, dim);
  const h = arm(-0.06, p.arms[0], p.arms[1], top, false);
  if (w.clip) shape(c, tone ? '#f6e3b4' : '#cfe6ff', () => c.rect(h[0] - 0.02, h[1] - 0.12, 0.2, 0.26), 0.02);
  c.restore();
}
function foot(c, at, a, fill) { c.save(); c.translate(at[0], at[1]); c.rotate(-a * 0.75); shape(c, fill, () => { c.moveTo(-0.06, -0.06); c.lineTo(0.06, -0.06); c.quadraticCurveTo(0.17, -0.02, 0.16, 0.05); c.lineTo(-0.07, 0.05); }, 0.028); c.restore(); }
function body(c, w, hip, neck, wide, p, top) {
  c.save(); c.translate(...hip); c.rotate(p.lean);
  const W = 0.16 * wide, path = () => { c.moveTo(-W * 0.95, 0.07); c.quadraticCurveTo(-W * 1.25, -0.24, -W * 0.8, -0.46); c.quadraticCurveTo(0, -0.5, W * 0.85, -0.45); c.quadraticCurveTo(W * 1.3, -0.2, W, 0.07); };
  shape(c, top, path);
  c.save(); c.beginPath(); path(); c.clip();
  const band = (fill, y, h) => { c.fillStyle = fill; c.fillRect(-0.4, y, 0.8, h); };
  if (w.vest) { c.fillStyle = pick(w.vest); c.fillRect(-0.4, -0.36, 0.8, 0.42); band(tone ? '#f4f6ff' : '#2a5cc8', -0.2, 0.055); c.fillStyle = tone ? '#f4f6ff' : '#2a5cc8'; c.fillRect(W * 0.25, -0.5, 0.05, 0.6); }
  if (w.stripe) { c.fillStyle = pick(w.stripe); for (let x = -0.3; x < 0.3; x += 0.09) c.fillRect(x, -0.6, 0.03, 0.8); }
  if (w.hoops) for (const y of [-0.4, -0.24, -0.08]) band(pick(w.hoops), y, 0.07);
  if (w.coat) { c.fillStyle = pick(w.top); c.beginPath(); c.moveTo(0.02, -0.5); c.lineTo(0.2, -0.5); c.lineTo(0.14, 0.1); c.lineTo(0.07, 0.1); c.fill(); }
  if (!tone) { c.strokeStyle = '#ffffff55'; c.lineWidth = 0.012; for (let i = 0; i < 7; i++) { c.beginPath(); c.moveTo(-W * 1.1, -0.3 + i * 0.06); c.lineTo(-W * 0.35, -0.42 + i * 0.06); c.stroke(); } }
  c.restore(); c.restore();
}
function head(c, w, neck, p, t, skin, dim) {
  c.save(); c.translate(...neck); c.rotate(p.head);
  const hair = pick(w.hair), line = tone ? INK : DRAWN.ink;
  if (w.hat === 'long') shape(c, hair, () => { c.moveTo(-0.1, -0.4); c.quadraticCurveTo(-0.34, -0.2, -0.24, 0.16); c.lineTo(-0.04, 0.1); c.lineTo(0.05, -0.2); });
  if (w.pony) shape(c, hair, () => { const s = Math.sin(t * 14) * 0.05; c.moveTo(-0.14, -0.33); c.quadraticCurveTo(-0.38, -0.32 + s, -0.4, -0.1 + s); c.quadraticCurveTo(-0.26, -0.18, -0.15, -0.2); }, 0.026);
  shape(c, dim, () => c.rect(-0.06, -0.08, 0.12, 0.14), 0.02);
  // A round, soft head. Nothing frightening about anybody up here.
  shape(c, skin, () => { c.moveTo(-0.19, -0.2); c.quadraticCurveTo(-0.2, -0.43, 0.02, -0.43); c.quadraticCurveTo(0.21, -0.42, 0.2, -0.22); c.quadraticCurveTo(0.2, 0, 0.03, 0.01); c.quadraticCurveTo(-0.17, 0, -0.19, -0.2); });
  shape(c, dim, () => c.ellipse(-0.1, -0.17, 0.035, 0.05, 0, 0, 7), 0.016);
  c.strokeStyle = line; c.fillStyle = line; c.lineWidth = 0.022;
  if (p.awake) {
    for (const x of [0.04, 0.14]) { c.fillStyle = tone ? '#ffffff' : '#f4fbff'; c.beginPath(); c.arc(x, -0.24, tone ? 0.036 : 0.045, 0, 7); c.fill(); c.lineWidth = 0.014; c.stroke(); c.fillStyle = line; c.beginPath(); c.arc(x + 0.012, -0.235, 0.015, 0, 7); c.fill(); }
    if (!tone) { c.lineWidth = 0.026; c.beginPath(); c.moveTo(-0.01, -0.31); c.lineTo(0.075, -0.285); c.moveTo(0.11, -0.285); c.lineTo(0.19, -0.31); c.stroke(); }
  } else { c.beginPath(); c.arc(0.035, -0.245, 0.036, 0.3, 2.8); c.stroke(); c.beginPath(); c.arc(0.14, -0.245, 0.03, 0.3, 2.8); c.stroke(); }
  shape(c, dim, () => c.ellipse(0.105, -0.175, 0.03, 0.026, 0, 0, 7), 0.012);
  c.fillStyle = tone ? '#7a2436' : '#0c3a96';
  c.strokeStyle = line; c.lineWidth = 0.018;
  if (tone) { c.beginPath(); c.arc(0.075, -0.115, 0.055, 0.15, 2.9); c.closePath(); c.fill(); c.stroke(); } else {
    const gape = 0.025 + p.gape * 0.045; c.beginPath(); c.ellipse(0.08, -0.085, 0.05, gape, 0, 0, 7); c.fill(); c.stroke();
    c.fillStyle = '#ffffff'; c.fillRect(0.055, -0.085 - gape, 0.022, 0.02); c.fillRect(0.09, -0.085 + gape - 0.02, 0.018, 0.02);
    c.strokeStyle = '#2f86ad'; c.lineWidth = 0.012; c.beginPath(); c.moveTo(-0.07, -0.32); c.lineTo(-0.02, -0.36); c.moveTo(-0.06, -0.35); c.lineTo(-0.03, -0.325); c.stroke();
  }
  if (w.beard) shape(c, hair, () => { c.moveTo(-0.13, -0.13); c.quadraticCurveTo(-0.08, 0.08, 0.06, 0.06); c.quadraticCurveTo(0.17, 0.03, 0.17, -0.06); c.quadraticCurveTo(0.08, 0.02, -0.02, -0.03); }, 0.014);
  HATS[w.hat]?.(c, hair, p, t);
  c.restore();
}
const tuft = (c, hair) => shape(c, hair, () => { c.moveTo(-0.2, -0.17); c.lineTo(-0.23, -0.3); c.lineTo(-0.19, -0.36); c.lineTo(-0.17, -0.46); c.lineTo(-0.08, -0.44); c.lineTo(-0.02, -0.51); c.lineTo(0.05, -0.45); c.lineTo(0.15, -0.46); c.lineTo(0.19, -0.33); c.lineTo(0.02, -0.36); c.lineTo(-0.11, -0.3); }, 0.022);
const HATS = {
  beanie(c, hair) { tuft(c, hair); shape(c, tone ? '#c4453a' : '#7fb0f5', () => { c.moveTo(-0.2, -0.3); c.quadraticCurveTo(-0.2, -0.54, 0.01, -0.54); c.quadraticCurveTo(0.21, -0.53, 0.2, -0.31); }); shape(c, tone ? '#e8705f' : '#dcebff', () => c.roundRect(-0.22, -0.35, 0.44, 0.09, 0.04), 0.024); },
  hard(c, hair, p) { tuft(c, hair); if (p.bare) return; shape(c, tone ? '#ffd21f' : '#f4f9ff', () => { c.moveTo(-0.23, -0.31); c.quadraticCurveTo(-0.21, -0.58, 0.01, -0.58); c.quadraticCurveTo(0.21, -0.57, 0.22, -0.33); c.lineTo(0.32, -0.29); c.lineTo(0.3, -0.26); c.lineTo(-0.23, -0.27); }); c.strokeStyle = tone ? '#a97a00' : '#4a86ea'; c.lineWidth = 0.022; c.beginPath(); c.moveTo(-0.04, -0.57); c.quadraticCurveTo(0.03, -0.46, 0.03, -0.32); c.stroke(); },
  nightcap(c, hair, p, t) { tuft(c, hair); const s = Math.sin(t * 3) * 0.05; shape(c, tone ? '#8a63e0' : '#8fbcfa', () => { c.moveTo(-0.21, -0.3); c.quadraticCurveTo(-0.16, -0.58, 0.04, -0.6); c.quadraticCurveTo(-0.3, -0.72, -0.44, -0.34 + s); c.quadraticCurveTo(-0.3, -0.54, -0.1, -0.44); c.lineTo(0.2, -0.32); }); shape(c, tone ? '#fff' : '#eaf4ff', () => c.arc(-0.44, -0.31 + s, 0.06, 0, 7), 0.022); shape(c, tone ? '#fff' : '#eaf4ff', () => c.roundRect(-0.23, -0.34, 0.45, 0.08, 0.04), 0.022); },
  band(c, hair) { tuft(c, hair); shape(c, tone ? '#b6ff5c' : '#eaf4ff', () => c.roundRect(-0.2, -0.36, 0.41, 0.065, 0.02), 0.02); },
  scrum(c, hair) { shape(c, tone ? '#1b1b22' : '#7fb0f5', () => { c.moveTo(-0.21, -0.12); c.quadraticCurveTo(-0.26, -0.5, 0.01, -0.5); c.quadraticCurveTo(0.22, -0.49, 0.21, -0.33); c.lineTo(0, -0.33); c.lineTo(-0.02, -0.12); c.lineTo(-0.07, 0); c.lineTo(-0.13, -0.02); }); },
  long(c, hair) { shape(c, hair, () => { c.moveTo(-0.21, -0.1); c.quadraticCurveTo(-0.25, -0.47, 0.01, -0.48); c.quadraticCurveTo(0.22, -0.46, 0.2, -0.28); c.quadraticCurveTo(0.08, -0.32, 0.03, -0.4); c.quadraticCurveTo(-0.05, -0.27, -0.14, -0.24); c.lineTo(-0.15, -0.05); }, 0.024); },
};
/** Where every joint goes: asleep sitting up, stirring, up and about, or cured. */
function pose(z, t) {
  const breath = Math.sin((z.t / 3) * Math.PI * 2 - 1.57), state = z.state, bare = z.doses < 2;
  if (state === 'cured' || state === 'gone') { const w = Math.sin(t * 12) * 0.35; return { hip: -0.58, lean: 0.02, head: Math.sin(t * 5) * 0.08, legs: [0.16, 0.02, -0.16, -0.12], arms: [-0.3, 0.25, 2.5 + w * 0.6, 2.8 + w], awake: true, gape: 0, bare: false }; }
  if (state === 'flung') return { hip: -0.55, lean: -0.3, head: -0.3, legs: [0.9, 0.5, -0.4, -0.9], arms: [2.3, 2.7, -2.2, -2.6], awake: true, gape: 1, bare };
  if (state === 'asleep' || state === 'puffed' || state === 'winding') {
    const rev = state === 'winding' ? Math.sin(t * 50) * 0.04 : 0;
    // Sat on the edge with legs hanging down, or knees up.
    const dangle = z.id % 2 === 0;
    return { x: rev - 0.02, hip: -0.12, lean: -0.24 - breath * 0.03, head: -0.32 - breath * 0.07, legs: dangle ? [1.45, 0.08 + Math.sin(t * 1.6 + z.id) * 0.1, 1.3, -0.12] : [2.15, 0.25, 1.9, 0.1], arms: [0.55, 1, -0.35, 0.1], awake: state === 'winding', gape: 0.5 + breath * 0.5, bare };
  }
  if (state === 'stirring') return { hip: -0.12 - Math.min(1, z.t) * 0.42, lean: 0.1, head: 0.05 + Math.sin(t * 22) * 0.06, legs: [1.2 - z.t, 0.1, 0.9 - z.t, -0.3], arms: [1, 2.6, 0.4, 0.8], awake: z.t > 0.4, gape: 0.8, bare };
  if (state === 'charging') { const s = Math.sin(t * 24); return { hip: -0.5, lean: 0.85, head: -0.35, legs: [0.2 + s, -0.4 + s * 0.6, 0.2 - s, -0.4 - s * 0.6], arms: [1.2, 1.5, 0.9, 1.3], awake: true, gape: 1, bare }; }
  if (z.type === 'jogger') { const s = Math.sin(t * 15); return { hip: -0.54, lean: 0.2, head: -0.3, legs: [0.15 + s * 0.85, -0.45 + s * 0.6, 0.15 - s * 0.85, -0.45 - s * 0.6], arms: [-s * 0.9, 1.1 - s * 0.6, s * 0.9, 1.1 + s * 0.6], awake: false, gape: 0.5, bare }; }
  const s = Math.sin(t * 6 + z.id);
  if (z.type === 'sleepwalker') return { hip: -0.56, lean: -0.05, head: -0.12, legs: [s * 0.4, s * 0.4 - 0.12, -s * 0.4, -s * 0.4 - 0.12], arms: [1.5 + s * 0.05, 1.62, 1.42 - s * 0.05, 1.55], awake: false, gape: 0.4, bare };
  return { hip: -0.55, lean: 0.14, head: 0.1 + s * 0.08, legs: [s * 0.42, s * 0.42 - 0.2, -s * 0.42, -s * 0.42 - 0.2], arms: [1.25 + s * 0.1, 1.75, 1.05 - s * 0.1, 1.5], awake: true, gape: 0.7, bare };
}

/** A bin chicken: a perch with opinions. */
export function drawBird(c, bird, t) {
  tone = 0; ink = DRAWN.ink;
  const flap = Math.sin(t * (bird.load > 0 ? 26 : 9) + bird.home);
  c.save();
  const wing = (k, fill) => shape(c, fill, () => { c.moveTo(-0.3, 0.12); c.quadraticCurveTo(-0.55, 0.1 - flap * 0.5 * k, -0.95, 0.12 - flap * 0.55 * k); c.quadraticCurveTo(-0.5, 0.3 - flap * 0.1, 0.1, 0.26); }, 0.022);
  c.strokeStyle = DRAWN.line; c.lineWidth = 0.035; c.lineCap = 'round'; c.beginPath(); c.moveTo(-0.1, 0.4); c.lineTo(-0.5, 0.62); c.moveTo(-0.02, 0.4); c.lineTo(-0.42, 0.7); c.stroke();
  wing(-0.6, '#7fb0f5');
  shape(c, '#eaf4ff', () => { c.moveTo(-0.7, 0.18); c.quadraticCurveTo(-0.45, 0, 0.05, 0.02); c.quadraticCurveTo(0.42, 0.04, 0.45, 0.2); c.quadraticCurveTo(0.2, 0.46, -0.2, 0.42); c.quadraticCurveTo(-0.5, 0.38, -0.7, 0.18); });
  shape(c, '#0f3fae', () => { c.moveTo(0.34, 0.08); c.quadraticCurveTo(0.56, 0.02, 0.6, 0.12); c.quadraticCurveTo(0.96, 0.1, 1.06, 0.42); c.quadraticCurveTo(0.9, 0.24, 0.58, 0.26); c.quadraticCurveTo(0.44, 0.3, 0.36, 0.24); }, 0.022);
  c.fillStyle = '#ffffff'; c.beginPath(); c.arc(0.56, 0.14, 0.026, 0, 7); c.fill();
  wing(1, '#cfe6ff');
  c.restore();
}

/** The Draughtsman, asleep at his board and still drawing. `hurt` is 0 to 1. */
export function drawBoss(c, b, t) {
  const done = b.doses <= 0; tone = done ? 1 : 0; ink = tone ? INK : DRAWN.ink;
  const line = tone ? INK : DRAWN.line, breath = Math.sin(t * 1.7), jolt = b.hurt > 0 ? Math.sin(t * 60) * 0.05 * b.hurt : 0;
  const skin = tone ? '#f0c39a' : DRAWN.skin, dim = tone ? '#e2a878' : DRAWN.dim, scrib = Math.sin(t * 9) * 0.22 * (done ? 0 : 1);
  c.save(); c.translate(jolt, 0); c.lineCap = 'round';
  // The board, tilted, with the bridge on it.
  joint(c, [[[1.3, 0], [0.95, -1.5], 0.05, 0.05], [[0.35, 0], [0.85, -1.5], 0.05, 0.05]], tone ? '#8a5a2e' : '#2a5cc8');
  c.save(); c.translate(0.95, -1.62); c.rotate(-0.32);
  shape(c, tone ? '#fdf6e3' : '#1c4fc4', () => c.rect(-0.95, -0.09, 1.9, 0.18), 0.04);
  c.strokeStyle = tone ? '#2b4a9a' : '#bcd8ff'; c.lineWidth = 0.025; c.beginPath(); for (let i = 0; i < 6; i++) { c.moveTo(-0.8 + i * 0.27, 0.04); c.lineTo(-0.66 + i * 0.27, -0.05); c.lineTo(-0.53 + i * 0.27, 0.04); } c.stroke();
  c.restore();
  // The stool and the man.
  joint(c, [[[-0.6, 0], [-0.5, -0.75], 0.05, 0.05], [[-0.15, 0], [-0.3, -0.75], 0.05, 0.05]], tone ? '#8a5a2e' : '#2a5cc8');
  joint(c, [[[-0.4, -0.88], [0.18, -0.8], 0.2, 0.15], [[0.18, -0.8], [0.12, -0.25], 0.14, 0.1]], tone ? '#4a4f66' : '#2a5cc8');
  shape(c, tone ? '#6b4a2e' : '#dcebff', () => { c.moveTo(0, -0.3); c.lineTo(0.2, -0.3); c.quadraticCurveTo(0.45, -0.22, 0.42, -0.12); c.lineTo(0, -0.12); });
  shape(c, tone ? '#c9b48a' : '#4f86e6', () => { c.moveTo(-0.72, -0.72); c.quadraticCurveTo(-0.95 - breath * 0.03, -1.5, -0.42, -1.95); c.quadraticCurveTo(0.1, -2, 0.18, -1.55); c.quadraticCurveTo(0.22 + breath * 0.04, -1, 0, -0.7); }, 0.04);
  c.strokeStyle = tone ? '#8f7c55' : '#bcd8ff'; c.lineWidth = 0.02; c.beginPath(); c.moveTo(-0.5, -1.7); c.quadraticCurveTo(-0.62, -1.2, -0.45, -0.8); c.moveTo(-0.62, -1.3); c.lineTo(-0.3, -1.22); c.stroke();
  c.save(); c.translate(-0.05, -1.95); c.rotate(done ? -0.05 : 0.38 + breath * 0.05); c.scale(1.7, 1.7);
  shape(c, skin, () => { c.moveTo(-0.19, -0.2); c.quadraticCurveTo(-0.2, -0.43, 0.02, -0.43); c.quadraticCurveTo(0.21, -0.42, 0.2, -0.22); c.quadraticCurveTo(0.2, 0, 0.03, 0.01); c.quadraticCurveTo(-0.17, 0, -0.19, -0.2); }, 0.024);
  shape(c, tone ? '#f1eee6' : '#eaf4ff', () => { c.moveTo(-0.2, -0.05); c.quadraticCurveTo(-0.32, -0.2, -0.2, -0.36); c.lineTo(-0.12, -0.3); c.lineTo(-0.12, -0.1); }, 0.02);
  shape(c, tone ? '#2f8f5b' : '#7fb0f5', () => { c.moveTo(-0.21, -0.33); c.lineTo(0.2, -0.35); c.lineTo(0.4, -0.29); c.lineTo(0.2, -0.27); c.lineTo(-0.2, -0.26); }, 0.02);
  c.strokeStyle = tone ? INK : DRAWN.ink; c.lineWidth = 0.018; c.fillStyle = '#ffffff';
  if (done) { for (const x of [0.03, 0.13]) { c.beginPath(); c.arc(x, -0.21, 0.035, 0, 7); c.fill(); c.stroke(); c.fillStyle = INK; c.beginPath(); c.arc(x + 0.01, -0.21, 0.013, 0, 7); c.fill(); c.fillStyle = '#fff'; } } else { c.beginPath(); c.arc(0.03, -0.22, 0.034, 0.3, 2.8); c.stroke(); c.beginPath(); c.arc(0.13, -0.22, 0.03, 0.3, 2.8); c.stroke(); }
  shape(c, dim, () => c.ellipse(0.14, -0.15, 0.05, 0.04, 0, 0, 7), 0.016);
  shape(c, tone ? '#f1eee6' : '#eaf4ff', () => { c.moveTo(0.1, -0.12); c.quadraticCurveTo(-0.04, -0.14, -0.1, -0.02); c.quadraticCurveTo(0.02, -0.07, 0.1, -0.07); c.quadraticCurveTo(0.2, -0.07, 0.26, -0.03); c.quadraticCurveTo(0.24, -0.13, 0.1, -0.12); }, 0.018);
  c.restore();
  // The hand that never stops, and a pencil as long as he is.
  const hx = 0.72 + scrib, hy = -1.86 + scrib * -0.3;
  c.save(); c.translate(hx, hy); c.rotate(0.5 + scrib * 0.4);
  shape(c, tone ? '#ffc83c' : '#eaf4ff', () => c.rect(-0.07, -1.35, 0.14, 1.4), 0.03);
  shape(c, tone ? '#f0c39a' : '#93dde0', () => { c.moveTo(-0.07, 0.05); c.lineTo(0.07, 0.05); c.lineTo(0, 0.26); }, 0.03);
  shape(c, tone ? '#ff7f9f' : '#7fb0f5', () => c.roundRect(-0.09, -1.55, 0.18, 0.22, 0.05), 0.03);
  c.restore();
  joint(c, [[[-0.32, -1.62], [0.2, -1.38], 0.15, 0.12], [[0.2, -1.38], [hx, hy], 0.115, 0.08]], tone ? '#d8c59c' : '#6fa3f0');
  shape(c, skin, () => c.arc(hx, hy, 0.11, 0, 7), 0.03);
  c.restore();
}
