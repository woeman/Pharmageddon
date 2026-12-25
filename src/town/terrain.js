// What the ground is at any point: water, sand, grass, path, road or bridge.
// Pure maths on the shapes in layout.js, shared by drawing and walking.
import { WORLD, RIVER, BAY, SAND, ROADS, PATHS, PLAZAS, BRIDGES } from './layout.js';

export const GRASS = 0, PATH = 1, ROAD = 2, WATER = 3, SAND_ = 4, DECK = 5, KERB = 6, LINE = 7;

/** Round off a bent line, so rivers and paths don't have corners. */
function curve(points, steps = 8) {
  const out = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      out.push([0, 1].map((k) => 0.5 * (2 * p[1][k] + (p[2][k] - p[0][k]) * t
        + (2 * p[0][k] - 5 * p[1][k] + 4 * p[2][k] - p[3][k]) * t * t
        + (3 * p[1][k] - p[0][k] - 3 * p[2][k] + p[3][k]) * t * t * t)));
    }
  }
  out.push(points[points.length - 1]);
  return out;
}
/** Cut the corners of a street. */
function bevel(points, by = 22) {
  const out = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const [a, b, c] = [points[i - 1], points[i], points[i + 1]];
    const toward = (q) => { const d = Math.hypot(q[0] - b[0], q[1] - b[1]) || 1; const f = Math.min(by, d / 2) / d; return [b[0] + (q[0] - b[0]) * f, b[1] + (q[1] - b[1]) * f]; };
    out.push(toward(a), toward(c));
  }
  out.push(points[points.length - 1]);
  return out;
}
const segments = (line, half) => line.slice(1).map((b, i) => ({ x0: line[i][0], y0: line[i][1], dx: b[0] - line[i][0], dy: b[1] - line[i][1], half }));

const river = segments(curve(RIVER.line), RIVER.half);
const roads = ROADS.flatMap(([half, line]) => segments(bevel(line), half));
const paths = PATHS.flatMap(([half, line]) => segments(curve(line), half));

/** Distance past the edge of the nearest segment (negative is inside). */
function past(segs, x, y) {
  let best = 1e9;
  for (const s of segs) {
    const len = s.dx * s.dx + s.dy * s.dy || 1;
    const t = Math.max(0, Math.min(1, ((x - s.x0) * s.dx + (y - s.y0) * s.dy) / len));
    const d = Math.hypot(x - s.x0 - s.dx * t, y - s.y0 - s.dy * t) - s.half;
    if (d < best) best = d;
  }
  return best;
}

/** Smooth wobble from -1 to 1, for natural edges. */
export function wobble(x, y) {
  return (Math.sin(x * 0.041 + Math.sin(y * 0.027) * 2) + Math.sin(y * 0.053 + Math.sin(x * 0.031) * 2)) / 2;
}

/** A sampler for one area. Shapes too far away to matter are left out. */
export function sampler(x0 = 0, y0 = 0, x1 = WORLD.w, y1 = WORLD.h) {
  const near = (segs, room) => segs.filter((s) => Math.max(s.x0, s.x0 + s.dx) + s.half + room > x0 && Math.min(s.x0, s.x0 + s.dx) - s.half - room < x1
    && Math.max(s.y0, s.y0 + s.dy) + s.half + room > y0 && Math.min(s.y0, s.y0 + s.dy) - s.half - room < y1);
  const R = near(river, 40), S = near(roads, 40), P = near(paths, 40);
  const waterPast = (x, y) => {
    let d = past(R, x, y) + wobble(x, y) * 7;
    if (y > BAY.from) d = Math.min(d, BAY.x + wobble(x * 1.4, y * 0.8) * 14 - x);
    return d;
  };
  return {
    waterPast,
    roadPast: (x, y) => past(S, x, y),
    pathPast: (x, y) => past(P, x, y),
    at(x, y) {
      for (const b of BRIDGES) if (x >= b.x0 && x < b.x1 && y >= b.y0 && y < b.y1) return DECK;
      if (waterPast(x, y) < 0) return WATER;
      const road = past(S, x, y);
      if (road < 0) return ROAD;
      if (road < 2) return KERB;
      if (road < 13) return PATH;
      if (past(P, x, y) + wobble(x * 2, y * 2) * 1.5 < 0) return PATH;
      for (const [a, b, c, d] of PLAZAS) if (x >= a && x < c && y >= b && y < d) return PATH;
      if (y > SAND.from && x > SAND.x + wobble(x, y) * 16) return SAND_;
      return GRASS;
    },
  };
}

/** A sampler for the whole town that only ever looks at what is close by. Much
 *  quicker for asking about many places, but a distance over 40 may come
 *  back as anything over 40. */
export function quickSampler() {
  const TILE = 128, tiles = new Map();
  const near = (x, y) => {
    const cx = Math.floor(x / TILE), cy = Math.floor(y / TILE), key = cy * 1000 + cx;
    if (!tiles.has(key)) tiles.set(key, sampler(cx * TILE, cy * TILE, (cx + 1) * TILE, (cy + 1) * TILE));
    return tiles.get(key);
  };
  return Object.fromEntries(['waterPast', 'roadPast', 'pathPast', 'at'].map((ask) => [ask, (x, y) => near(x, y)[ask](x, y)]));
}
