// Drawing with a manga artist's tools on a canvas: smooth shapes and brush lines
// that swell and taper. Points are [x, y], or [x, y, 1] for a sharp corner.
export const INK = '#0d0b13';

export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const hex = (c) => `#${c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')}`;
export const mix = (a, b, t) => hex(rgb(a).map((v, i) => v + (rgb(b)[i] - v) * t));
export const times = (a, m) => hex(rgb(a).map((v, i) => v * (Array.isArray(m) ? m[i] : m)));

/** A smooth line through points, as many short steps. */
export function spline(pts, closed = false, n = 12) {
  const N = pts.length, out = [], at = (i) => (closed ? pts[(i + N) % N] : pts[Math.min(N - 1, Math.max(0, i))]);
  const lean = (a, b, c, k) => { const p = Math.hypot(b[k ? 1 : 0] - a[k ? 1 : 0], b[k ? 0 : 1] - a[k ? 0 : 1]) + 1e-6, q = Math.hypot(c[0] - b[0], c[1] - b[1]) + 1e-6; return ((b[k] - a[k]) / p * q + (c[k] - b[k]) / q * p) / (p + q); };
  for (let i = 0; i < (closed ? N : N - 1); i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2), d = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) || 1e-6;
    const t1 = [0, 1].map((k) => (p1[2] ? (p2[k] - p1[k]) / d : lean(p0, p1, p2, k))), t2 = [0, 1].map((k) => (p2[2] ? (p2[k] - p1[k]) / d : lean(p1, p2, p3, k)));
    for (let j = 0; j < n; j++) {
      const t = j / n, a = t * t * t, b = t * t;
      out.push([0, 1].map((k) => (2 * a - 3 * b + 1) * p1[k] + (a - 2 * b + t) * d * t1[k] + (3 * b - 2 * a) * p2[k] + (a - b) * d * t2[k]));
    }
  }
  if (!closed) out.push(pts[N - 1].slice(0, 2));
  return out;
}

const trace = (g, poly) => { g.beginPath(); poly.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };

export function pen(g) {
  const p = {
    g,
    fill(pts, colour, alpha = 1) { trace(g, spline(pts, true)); g.globalAlpha = alpha; g.fillStyle = colour; g.fill(); g.globalAlpha = 1; return p; },
    /** A brush line, thin at each end. taper: how much of each end thins out. */
    ink(pts, w = 2.4, colour = INK, taper = [0.35, 0.35], alpha = 1) {
      const s = spline(pts), len = [0]; for (let i = 1; i < s.length; i++) len.push(len[i - 1] + Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]));
      const L = len.at(-1) || 1, left = [], right = [];
      s.forEach(([x, y], i) => { const a = s[Math.max(0, i - 1)], b = s[Math.min(s.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, u = len[i] / L; const r = (w / 2) * Math.min(1, taper[0] ? (u / taper[0]) ** 0.6 : 1) * Math.min(1, taper[1] ? ((1 - u) / taper[1]) ** 0.6 : 1); left.push([x - (dy / l) * r, y + (dx / l) * r]); right.push([x + (dy / l) * r, y - (dx / l) * r]); });
      trace(g, [...left, ...right.reverse()]); g.globalAlpha = alpha; g.fillStyle = colour; g.fill('nonzero'); g.globalAlpha = 1; return p;
    },
    edge(pts, w = 2.4, colour = INK) { trace(g, spline(pts, true)); g.lineWidth = w; g.lineJoin = 'round'; g.strokeStyle = colour; g.stroke(); return p; },
    shape(pts, colour, w = 2.4, line = INK) { p.fill(pts, colour); return w ? p.edge(pts, w, line) : p; },
    dot(x, y, r, colour, ry = r, turn = 0) { g.beginPath(); g.ellipse(x, y, r, ry, turn, 0, 7); g.fillStyle = colour; g.fill(); return p; },
    ring(x, y, r, w, colour, ry = r) { g.beginPath(); g.ellipse(x, y, r, ry, 0, 0, 7); g.lineWidth = w; g.strokeStyle = colour; g.stroke(); return p; },
    clip(pts, draw) { g.save(); trace(g, spline(pts, true)); g.clip(); draw(p); g.restore(); return p; },
  };
  return p;
}

/** Chance that comes out the same every time: 0 to 1. */
export const luck = (i, k = 1) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
