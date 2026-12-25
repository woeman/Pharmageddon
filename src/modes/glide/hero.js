// The pharmacist in cut paper, drawn fresh each frame so the coat can move.
// He faces right, about three metres from fist to shoe, with (0, 0) at his belt.

const TAU = Math.PI * 2;
export const OUTFITS = {
  1: { coat: '#fdfcf8', under: '#d5dbe0', shirt: '#eef1f2', legs: '#e6eaec', shoe: '#cdd5da' },
  2: { coat: '#fdfcf8', under: '#e2ab3a', shirt: '#8a5230', legs: '#475a70', shoe: '#5b3a28', scarf: '#e6ab34', goggles: true },
  3: { coat: '#fffdf6', under: '#2f8f8a', shirt: '#33333f', legs: '#2c2c37', shoe: '#23232c', trim: '#d9a836' },
  4: { coat: '#fffdf6', under: '#8f7fb8', shirt: '#f2ead6', legs: '#f1eef2', shoe: '#d9a836', trim: '#e0ad35', flames: true, blossom: '#9b83cc' },
};

function pen(g, thin) {
  return (colour, shape, drop = 1) => {
    const p = new Path2D(); shape(p);
    if (drop) { g.save(); g.translate(0.03 * drop, 0.07 * drop); g.fillStyle = 'rgba(48,28,48,.2)'; g.fill(p); g.restore(); }
    g.fillStyle = colour; g.fill(p);
    g.strokeStyle = thin; g.lineWidth = 0.03; g.stroke(p);
  };
}
const limb = (r, ...pts) => (p) => {
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i], a = Math.atan2(by - ay, bx - ax);
    p.moveTo(ax + Math.sin(a) * r, ay - Math.cos(a) * r);
    p.arc(ax, ay, r, a - Math.PI / 2, a + Math.PI / 2, true); p.lineTo(bx - Math.sin(a) * r, by + Math.cos(a) * r);
    p.arc(bx, by, r, a + Math.PI / 2, a - Math.PI / 2, true); p.closePath();
  }
};
const mix = (a, b, t) => a + (b - a) * t;
const between = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)];

/** A panel of coat: `lead` is the edge he holds, `hem` the loose edge, which ripples. */
function sail(cut, colour, trim, root, tip, tail, time, ripple, drop) {
  const hem = [];
  for (let i = 1; i < 5; i++) { const t = i / 5, [x, y] = between(tip, tail, t), w = Math.sin(time * 13 + i * 1.9) * ripple; hem.push([x - 0.24 * Math.sin(t * Math.PI) + w, y + w * 0.7 + (i % 2 ? 0.13 : -0.08)]); }
  const edge = (p) => { p.lineTo(tip[0], tip[1]); let last = tip; for (const h of [...hem, tail]) { p.quadraticCurveTo((last[0] + h[0]) / 2 + 0.12, (last[1] + h[1]) / 2, h[0], h[1]); last = h; } };
  cut(colour, (p) => { p.moveTo(root[0], root[1]); p.quadraticCurveTo(mix(root[0], tip[0], 0.5) + 0.2, mix(root[1], tip[1], 0.5), tip[0], tip[1]); edge(p); p.closePath(); }, drop);
  return { hem: [tip, ...hem, tail], trim };
}

/**
 * pose: { open: 0 tucked to 1 spread, run: null or the phase of his stride,
 *         fold: 0 to 1 a paper dart, time, turn }
 */
export function drawHero(g, look, { open = 1, run = null, fold = 0, time = 0, wet = 0 } = {}) {
  const o = OUTFITS[look], cut = pen(g, 'rgba(255,255,255,.55)');
  g.save();
  g.lineJoin = g.lineCap = 'round';
  if (o.flames) flames(g, open, time);
  if (fold > 0.5) { dart(g, cut, o, time); g.restore(); return; }
  const flap = Math.sin(time * 5) * 0.12 * open, long = look > 2 ? 1.18 : 1;
  const trimmed = (s) => { if (!o.trim) return; g.strokeStyle = o.trim; g.lineWidth = 0.085; g.beginPath(); s.hem.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
  const running = run !== null;

  // The far side of the coat, held up and back
  trimmed(sail(cut, o.under, o.trim, [0.75, -0.3], between([-0.2, -0.42], [0.35, -2.25 - flap], open), between([-1.7 * long, -0.28], [-1.75 * long, -1.0], open), time, 0.05 + 0.03 * open, 1));
  if (open > 0.3) cut('#e9b995', (p) => { const [x, y] = between([0.3, -0.35], [0.4, -2.2 - flap], open); p.arc(x, y, 0.13, 0, TAU); });
  // Legs
  if (running) {
    for (const k of [Math.PI, 0]) { const a = Math.sin(run + k), b = Math.cos(run + k), knee = [0.05 + a * 0.5, 0.62 - Math.max(0, b) * 0.16], foot = [knee[0] - 0.22 + a * 0.34, 1.18 - Math.max(0, b) * 0.55]; cut(k ? shadeOf(o.legs) : o.legs, limb(0.17, [-0.1, 0.05], knee, foot)); cut(o.shoe, limb(0.12, foot, [foot[0] + 0.24, foot[1] + 0.02])); }
  } else {
    const kick = Math.sin(time * 4) * 0.05;
    for (const k of [0.12, 0]) { const bend = mix(0.1, 0.24, open) + k; cut(k ? shadeOf(o.legs) : o.legs, limb(0.17, [-0.2, 0.04 - k], [-0.95, bend - k * 2 + kick], [-1.65 + k * 3, 0.06 - k * 2 - kick])); cut(o.shoe, limb(0.12, [-1.68 + k * 3, 0.05 - k * 2 - kick], [-1.95 + k * 3, 0.0 - k * 2 - kick])); }
  }
  // The coat's back, its tail streaming
  trimmed(sail(cut, o.coat, o.trim, [0.7, -0.42], [-0.3, 0.12], [running ? -1.2 : -1.55 * long, running ? 0.35 : -0.42], time + 1, 0.06, 1));
  // Body
  const chest = running ? [0.35, -0.75] : [0.72, -0.12];
  cut(o.shirt, limb(0.31, [-0.12, -0.02], chest));
  cut(o.coat, (p) => { const [x, y] = chest; p.moveTo(-0.35, -0.3); p.quadraticCurveTo(x - 0.3, y - 0.42, x + 0.18, y - 0.33); p.lineTo(x + 0.05, y - 0.02); p.quadraticCurveTo(x - 0.4, y + 0.02, -0.38, 0.02); p.closePath(); });
  if (o.scarf) for (const k of [0.16, 0]) { const w = (i) => Math.sin(time * 11 - i * 1.4 + k * 9) * 0.1 * i; const [x, y] = chest; cut(k ? '#bf8526' : o.scarf, (p) => { p.moveTo(x + 0.12, y - 0.36 - k); p.quadraticCurveTo(x - 0.6, y - 0.72 - k + w(1), x - 1.15, y - 0.56 - k + w(1.6)); p.lineTo(x - 1.2, y - 0.3 - k + w(1.6)); p.quadraticCurveTo(x - 0.5, y - 0.42 - k + w(1), x + 0.1, y - 0.12); p.closePath(); }); }
  // The near side, held down and towards us
  const near = sail(cut, o.coat, o.trim, [chest[0], chest[1] + 0.02], between([0.05, 0.3], [0.62, 1.72 + flap], open), between([-1.25 * long, 0.3], [-1.35 * long, 0.72], open), time + 2, 0.05 + 0.04 * open, 1.4);
  trimmed(near);
  // Creases run from his grip to the hem, and the sleeve lies on top
  g.strokeStyle = 'rgba(122,136,156,.42)'; g.lineWidth = 0.05; g.beginPath();
  for (const i of [2, 3, 4]) { const [hx, hy] = near.hem[i], a = between(chest, [0.6, 1.6], 0.25 * open); g.moveTo(mix(a[0] - 0.1, hx, 0.25), mix(a[1] + 0.12, hy, 0.25)); g.quadraticCurveTo(mix(a[0], hx, 0.5) + 0.12, mix(a[1], hy, 0.6), mix(a[0], hx, 0.86), mix(a[1], hy, 0.9)); }
  g.stroke();
  if (o.blossom) for (const [t, u] of [[0.3, 0.5], [0.55, 0.7], [0.5, 0.35], [0.8, 0.5]]) { const h = near.hem[Math.round(t * 5)], x = mix(chest[0] - 0.3, h[0], u + 0.25), y = mix(chest[1] + 0.2, h[1], u + 0.2); g.fillStyle = o.blossom; for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(x + Math.cos(i * 1.257) * 0.09, y + Math.sin(i * 1.257) * 0.09, 0.075, 0.055, i * 1.257, 0, TAU); g.fill(); } }
  const hand = between([0.35, 0.22], [0.68, 1.7 + flap], open);
  cut(o.coat, limb(0.17, [chest[0] - 0.05, chest[1] - 0.08], between(chest, hand, 0.5), between(chest, hand, 0.84)), 1.6);
  if (o.trim) cut(o.trim, limb(0.17, between(chest, hand, 0.8), between(chest, hand, 0.86)), 0.4);
  cut('#f2c6a4', (p) => p.arc(hand[0], hand[1], 0.145, 0, TAU));
  // Head
  g.save(); g.translate(chest[0] + (running ? 0.2 : 0.5), chest[1] - (running ? 0.62 : 0.36)); g.rotate(running ? 0 : 0.08);
  face(g, cut, o, look, time);
  g.restore();
  if (wet > 0.05) { g.fillStyle = `rgba(92,124,150,${wet * 0.7})`; for (let i = 0; i < 7; i++) { const t = (time * 0.9 + i * 0.37) % 1; g.beginPath(); g.ellipse(-1.2 + ((i * 0.77) % 2.4), 0.3 + t * 1.6, 0.05, 0.11, 0, 0, TAU); g.fill(); } }
  g.restore();
}
const shadeOf = (hex) => `rgb(${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.82)).join()})`;

/** Three-quarter view, looking where he is going. He has never blinked. */
function face(g, cut, o, look, time) {
  const s = (i) => Math.sin(time * 9 + i * 1.7) * 0.045;
  const wild = look > 2 ? 1.35 : 1;
  cut('#16141c', (p) => { // hair behind, blown back
    p.moveTo(0.1, -0.5); p.quadraticCurveTo(-0.4, -0.66, -0.78 * wild, -0.5 + s(1)); p.lineTo(-0.52, -0.36); p.lineTo(-0.92 * wild, -0.22 + s(2)); p.lineTo(-0.5, -0.12); p.lineTo(-0.72 * wild, 0.1 + s(3)); p.lineTo(-0.3, 0.16); p.lineTo(0.1, 0); p.closePath();
  });
  cut('#f2c6a4', (p) => { p.moveTo(-0.28, -0.24); p.lineTo(0.34, -0.3); p.lineTo(0.39, -0.02); p.lineTo(0.43, 0.09); p.lineTo(0.36, 0.13); p.lineTo(0.33, 0.29); p.quadraticCurveTo(0.24, 0.42, 0.1, 0.4); p.quadraticCurveTo(-0.14, 0.32, -0.24, 0.12); p.closePath(); });
  cut('#dca283', (p) => { p.moveTo(-0.22, 0.02); p.lineTo(-0.06, 0.06); p.lineTo(0.1, 0.4); p.quadraticCurveTo(-0.14, 0.32, -0.24, 0.12); p.closePath(); }, 0);
  cut('#f2c6a4', (p) => p.ellipse(-0.2, 0.02, 0.075, 0.11, 0, 0, TAU), 0.4);
  cut('#16141c', (p) => { // the fringe
    p.moveTo(-0.34, 0.02); p.quadraticCurveTo(-0.42, -0.5, 0.05, -0.56); p.quadraticCurveTo(0.36, -0.56, 0.42, -0.24 + s(4) * 0.4); p.lineTo(0.26, -0.33); p.lineTo(0.24, -0.13); p.lineTo(0.1, -0.31); p.lineTo(0.02, -0.12); p.lineTo(-0.1, -0.26); p.lineTo(-0.2, -0.06); p.closePath();
  }, 0.6);
  g.strokeStyle = '#1b1720'; g.lineWidth = 0.06; g.beginPath(); g.moveTo(0.02, -0.075); g.lineTo(0.17, -0.035); g.moveTo(0.27, -0.035); g.lineTo(0.38, -0.085); g.stroke();
  g.fillStyle = look === 4 ? '#19c7b4' : '#1b1720'; for (const x of [0.11, 0.315]) { g.beginPath(); g.ellipse(x, 0.025, 0.045, 0.026, 0, 0, TAU); g.fill(); }
  g.strokeStyle = '#8d4c43'; g.lineWidth = 0.034; g.beginPath(); g.moveTo(0.17, 0.235); g.lineTo(0.31, 0.225); g.stroke();
  if (o.goggles) { cut('#6b4024', limb(0.045, [-0.34, -0.2], [0.02, -0.3], [0.4, -0.3]), 0.5); for (const x of [0.06, 0.31]) { cut('#d8a644', (p) => p.ellipse(x, -0.31, 0.135, 0.105, 0, 0, TAU), 0.5); cut('#7fb9ba', (p) => p.ellipse(x, -0.31, 0.09, 0.066, 0, 0, TAU), 0); } }
}

/** Folded along the dotted line: a dart with his head still out in front. */
function dart(g, cut, o, time) {
  const w = Math.sin(time * 9) * 0.06;
  cut(o.under, (p) => { p.moveTo(3.1, -0.05); p.lineTo(-2.6, -1.75 + w); p.lineTo(-1.9, -0.1); p.closePath(); }, 1.5);
  cut('#cfd7dc', (p) => { p.moveTo(3.1, -0.05); p.lineTo(-1.9, -0.15); p.lineTo(-1.6, 1.0); p.closePath(); }, 1.5);
  cut(o.coat, (p) => { p.moveTo(3.1, -0.05); p.lineTo(-2.9, 0.85 - w); p.lineTo(-1.9, -0.2); p.closePath(); }, 2);
  if (o.trim) { g.strokeStyle = o.trim; g.lineWidth = 0.09; g.beginPath(); g.moveTo(3.1, -0.05); g.lineTo(-2.9, 0.85 - w); g.lineTo(-1.9, -0.2); g.stroke(); }
  g.setLineDash([0.18, 0.14]); g.strokeStyle = 'rgba(70,80,100,.5)'; g.lineWidth = 0.04; g.beginPath(); g.moveTo(2.4, 0); g.lineTo(-2.1, 0.32); g.stroke(); g.setLineDash([]);
  cut(o.shoe, limb(0.13, [-2.2, 0.1], [-2.6, 0.08])); cut(o.shoe, limb(0.13, [-2.05, 0.35], [-2.45, 0.38]));
  if (o.scarf) cut(o.scarf, (p) => { p.moveTo(0.5, -0.35); p.quadraticCurveTo(-0.5, -0.9 + w * 2, -1.4, -0.7 - w * 2); p.lineTo(-1.4, -0.45 - w * 2); p.quadraticCurveTo(-0.4, -0.55, 0.5, -0.15); p.closePath(); });
  g.save(); g.translate(0.95, -0.42); face(g, cut, o, 2, time); g.restore();
}

/** Teal fire: tongues that lick back along the way he came. */
function flames(g, open, time) {
  for (const [c, k] of [['rgba(47,208,192,.34)', 1.18], ['rgba(140,240,224,.42)', 0.8]]) {
    g.fillStyle = c; g.beginPath(); g.moveTo(1.5 * k, -0.2);
    const n = 9, at = (i, r) => { const a = -0.35 - (i / n) * 5.1; return [Math.cos(a) * r * 1.15 - 0.25, Math.sin(a) * r * mix(0.62, 0.95, open)]; };
    let from = [1.5 * k, -0.2];
    for (let i = 1; i <= n; i++) {
      const tip = at(i - 0.35, (2.35 + Math.sin(time * 7 + i * 2.1) * 0.3 + (i % 2) * 0.35) * k), dip = at(i, 1.45 * k);
      tip[0] -= 0.75 * k; // the wind
      g.quadraticCurveTo((from[0] + tip[0]) / 2 + 0.45, (from[1] + tip[1]) / 2 + (tip[1] < 0 ? -0.2 : 0.2), tip[0], tip[1]);
      g.quadraticCurveTo((dip[0] + tip[0]) / 2 + 0.3, (dip[1] + tip[1]) / 2, dip[0], dip[1]);
      from = dip;
    }
    g.closePath(); g.fill();
  }
}
