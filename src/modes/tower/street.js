// The shape of a street: rounds off the corners of each way up and measures it.
// Used by the rules, the drawing and the tool that models the scenery.
import { STREETS } from './config.js';

export const STEP = 0.1; // a point every this many units along the road

function round(pts, radius) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]];
    const la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const r = Math.min(radius, la / 2, lc / 2);
    const from = [b[0] + ((a[0] - b[0]) * r) / la, b[1] + ((a[1] - b[1]) * r) / la];
    const to = [b[0] + ((c[0] - b[0]) * r) / lc, b[1] + ((c[1] - b[1]) * r) / lc];
    for (let k = 0; k <= 10; k++) {
      const t = k / 10, u = 1 - t;
      out.push([u * u * from[0] + 2 * u * t * b[0] + t * t * to[0], u * u * from[1] + 2 * u * t * b[1] + t * t * to[1]]);
    }
  }
  return [...out, pts.at(-1)];
}

function measure({ pts, steps = false }) {
  const line = round(pts, 1.15), path = [line[0]];
  let left = STEP;
  for (let i = 1; i < line.length; i++) {
    let [x, y] = line[i - 1];
    const [tx, ty] = line[i];
    let d = Math.hypot(tx - x, ty - y);
    while (d >= left) {
      x += ((tx - x) * left) / d; y += ((ty - y) * left) / d;
      path.push([x, y]);
      d -= left; left = STEP;
    }
    left -= d;
  }
  return { path, steps, length: (path.length - 1) * STEP };
}

const made = {};
/** `routes` are lists of points STEP apart, bottom to top. */
export function streetFor(id) {
  if (!made[id]) {
    const s = STREETS[id];
    const routes = s.routes.map(measure);
    // Where two ways up share the road, only the first draws its runoff.
    routes.forEach((r, k) => { r.shared = r.path.map((p) => k > 0 && routes.slice(0, k).some((o) => o.path.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.12))); });
    made[id] = { id, name: s.name, routes, yards: s.yards };
  }
  return made[id];
}

/** A point `s` units up a route, and which way is up from there. */
export function at(route, s) {
  const k = Math.max(0, Math.min(route.path.length - 1.001, s / STEP)), i = Math.floor(k), t = k - i;
  const a = route.path[i], b = route.path[i + 1];
  return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, dx: (b[0] - a[0]) / STEP, dy: (b[1] - a[1]) / STEP };
}

/** The nearest point on any way up. */
export function nearest(street, x, y) {
  let best = null;
  street.routes.forEach((route, r) => route.path.forEach((p, i) => {
    const d = Math.hypot(p[0] - x, p[1] - y);
    if (!best || d < best.d - 1e-6) best = { d, r, s: i * STEP, x: p[0], y: p[1] };
  }));
  return best;
}
