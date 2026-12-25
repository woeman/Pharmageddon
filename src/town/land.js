// The shape of the ground as smooth outlines, for looks that draw it with a brush
// rather than pixel by pixel. The shapes match terrain.js, so what he can walk on
// is what it looks like he can walk on.
import { WORLD, SAND, PLAZAS, BRIDGES, PROPS, seeded } from './layout.js';
import { sampler, wobble } from './terrain.js';

const CHUNK = 128, STEP = 4, SPARE = 24; // how far past the square the outlines run

/** The outline of everywhere `field` is below zero, over a grid of samples. */
function trace(field, x0, y0, n, by, edgeOnly) {
  const path = new Path2D(), at = (i, j) => field[j * (n + 1) + i] - by;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const v = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
    const inside = v.filter((q) => q < 0).length;
    if (!inside || (edgeOnly && inside === 4)) continue;
    const X = x0 + i * STEP, Y = y0 + j * STEP;
    if (inside === 4) { // join whole boxes in a row into one, which is far quicker to fill
      let run = 1;
      while (i + run < n && at(i + run + 1, j) < 0 && at(i + run + 1, j + 1) < 0) run++;
      path.rect(X, Y, run * STEP, STEP);
      i += run - 1;
      continue;
    }
    const c = [[X, Y], [X + STEP, Y], [X + STEP, Y + STEP], [X, Y + STEP]];
    const ring = [], cuts = [];
    for (let k = 0; k < 4; k++) {
      const a = v[k], b = v[(k + 1) % 4], p = c[k], q = c[(k + 1) % 4];
      if (a < 0) ring.push(p);
      if ((a < 0) !== (b < 0)) { const t = a / (a - b), m = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; ring.push(m); cuts.push(m); }
    }
    if (edgeOnly) { for (let k = 0; k + 1 < cuts.length; k += 2) { path.moveTo(...cuts[k]); path.lineTo(...cuts[k + 1]); } continue; }
    path.moveTo(...ring[0]);
    for (let k = 1; k < ring.length; k++) path.lineTo(...ring[k]);
    path.closePath();
  }
  return path;
}

/** Everything a look needs to know about one square of ground. */
function geography(cx, cy, trees) {
  const x0 = cx * CHUNK, y0 = cy * CHUNK, gx = x0 - SPARE, gy = y0 - SPARE, n = (CHUNK + SPARE * 2) / STEP;
  const g = sampler(gx, gy, gx + n * STEP, gy + n * STEP);
  const plaza = (x, y) => { let d = 1e9; for (const [a, b, c, e] of PLAZAS) d = Math.min(d, Math.max(a - x, x - c, b - y, y - e)); return d; };
  const rules = {
    water: (x, y) => g.waterPast(x, y),
    road: (x, y) => g.roadPast(x, y),
    kerb: (x, y) => g.roadPast(x, y) - 2,
    path: (x, y) => Math.min(g.roadPast(x, y) - 13, g.pathPast(x, y) + wobble(x * 2, y * 2) * 1.5, plaza(x, y)),
    sand: (x, y) => Math.max(SAND.from - y, SAND.x + wobble(x, y) * 16 - x),
  };
  const fields = {};
  const field = (name) => {
    if (!fields[name]) { const f = fields[name] = new Float32Array((n + 1) ** 2); for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) f[j * (n + 1) + i] = Math.min(400, rules[name](gx + i * STEP, gy + j * STEP)); }
    return fields[name];
  };
  const near = (x, y, room) => x > x0 - room && x < x0 + CHUNK + room && y > y0 - room && y < y0 + CHUNK + room;
  return {
    x: x0, y: y0, size: CHUNK,
    /** A shape to fill: 'water', 'road', 'kerb', 'path' or 'sand', grown by `by` (or shrunk, if negative). */
    area: (name, by = 0) => trace(field(name), gx, gy, n, by, false),
    /** The line round it, to stroke. Grown or shrunk the same way. */
    edge: (name, by = 0) => trace(field(name), gx, gy, n, by, true),
    /** How far outside a shape a point is. Negative is inside. */
    past: (name, x, y) => rules[name](x, y),
    /** What terrain.js says is at a point: GRASS, PATH, ROAD, WATER, SAND_, DECK or KERB. */
    kind: (x, y) => g.at(x, y),
    bridges: BRIDGES.filter((b) => b.x1 + 30 > x0 && b.x0 - 30 < x0 + CHUNK && b.y1 + 30 > y0 && b.y0 - 30 < y0 + CHUNK),
    /** Jacarandas close enough to drop petals here, as [kind, x, y]. */
    jacarandas: [...PROPS, ...trees].filter(([k, x, y]) => (k === 'jaca' || k === 'jaca2') && near(x, y, 110)),
    /** Dot things about, the same way every time and matching across squares.
     *  Calls draw(x, y, random, kind) once in each `gap` by `gap` box, reaching `room` past the edges. */
    scatter(gap, draw, room = 16, seed = 1) {
      for (let j = Math.floor((y0 - room) / gap); j * gap < y0 + CHUNK + room; j++) for (let i = Math.floor((x0 - room) / gap); i * gap < x0 + CHUNK + room; i++) {
        const rnd = seeded((i + 500) * 7919 + (j + 500) * 104729 + seed * 31), x = (i + rnd()) * gap, y = (j + rnd()) * gap;
        if (x >= 0 && y >= 0 && x < WORLD.w && y < WORLD.h && near(x, y, room)) draw(x, y, rnd, g.at(x, y));
      }
    },
  };
}

/** Turns a look's `ground(ctx, land)` into the squares ground.js wants. It draws in
 *  town coordinates, on glass: whatever is left clear shows the water behind. */
export const inSquares = (ground, trees) => (cx, cy, zoom) => {
  const c = document.createElement('canvas');
  c.width = c.height = CHUNK * zoom;
  const ctx = c.getContext('2d'), land = geography(cx, cy, trees);
  ctx.setTransform(zoom, 0, 0, zoom, -land.x * zoom, -land.y * zoom);
  ground(ctx, land);
  return c;
};
