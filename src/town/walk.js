// Where people can stand, and how they get from one place to another.
import { WORLD, BUILDINGS, PROPS, BRIDGES, seeded } from './layout.js';
import { quickSampler, WATER, GRASS } from './terrain.js';

export const CELL = 8;
const COLS = WORLD.w / CELL, ROWS = WORLD.h / CELL;

// How much floor a small thing takes up: half its width, and its depth.
const FEET = {
  lamp: [5, 6], fountain: [38, 34], bench: [30, 12], stall: [40, 22], table: [26, 18], van: [50, 24], bus: [82, 20], bins: [22, 12], postbox: [8, 8], crates: [22, 16],
  cone: [6, 6], barrier: [20, 8], picnic: [30, 18], pot: [10, 8], rock: [24, 18], jaca: [14, 12], jaca2: [8, 8], fig: [40, 22], palm: [6, 6], pine: [7, 7], banana: [14, 10],
  shrub: [18, 12], bougain: [16, 10], reeds: [0, 0],
};

/** The trees that fill in the parks and edges. Kept off anything you'd want to see or walk on. */
export function scatterTrees(size) {
  const rng = seeded(1859), ground = quickSampler(), trees = [];
  const clearOf = (x, y, w, h) => {
    for (const b of BUILDINGS) {
      const [bw, bh] = size(b.id);
      if (x + w / 2 > b.x - bw / 2 - 4 && x - w / 2 < b.x + bw / 2 + 4 && y > b.y - bh && y - h < b.y + 34) return false;
    }
    for (const [name, px, py] of PROPS) if (Math.abs(px - x) < 40 + (FEET[name]?.[0] ?? 10) && Math.abs(py - y) < 36) return false;
    if (!trees.every(([, tx, ty, tw]) => Math.hypot(tx - x, (ty - y) * 1.7) > (tw + w) * 0.3)) return false;
    // Nothing important may be hidden behind it.
    for (let dy = 0; dy <= h; dy += 12) for (const dx of [-w / 2, 0, w / 2]) {
      if (ground.roadPast(x + dx * 0.8, y - dy) < 14 || ground.pathPast(x + dx * 0.8, y - dy) < 6) return false;
    }
    if (ground.waterPast(x, y) < 14 || ground.waterPast(x - w / 3, y) < 4 || ground.waterPast(x + w / 3, y) < 4) return false;
    return true;
  };
  for (let i = 0; i < 9000; i++) {
    const x = 10 + rng() * (WORLD.w - 20), y = 60 + rng() * (WORLD.h - 60), r = rng();
    let kind;
    if (x < 440 && y < 760) kind = r < 0.7 ? 'pine' : r < 0.85 ? 'shrub' : 'banana'; // the mountain
    else if (y < 250) kind = r < 0.35 ? 'pine' : r < 0.65 ? 'jaca2' : r < 0.8 ? 'fig' : 'jaca';
    else if (x > 1600 && y > 620) kind = r < 0.55 ? 'palm' : r < 0.8 ? 'reeds' : 'shrub'; // the bay
    else if (y > 1480) kind = r < 0.3 ? 'fig' : r < 0.55 ? 'jaca' : r < 0.8 ? 'jaca2' : 'banana';
    else kind = r < 0.3 ? 'jaca2' : r < 0.42 ? 'jaca' : r < 0.55 ? 'palm' : r < 0.75 ? 'shrub' : r < 0.9 ? 'bougain' : 'banana';
    // Leave some open lawn away from the edges.
    const edge = Math.min(x, WORLD.w - x, y, WORLD.h - y);
    if (edge > 170 && rng() < 0.6) continue;
    const [w, h] = size(kind);
    if (clearOf(x, y, w, h)) trees.push([kind, Math.round(x), Math.round(y), w]);
  }
  return trees.map(([kind, x, y]) => [kind, x, y]);
}

/** A grid of what can be walked on. `size(name)` gives a sprite's width and height. */
export function buildGrid(size, trees) {
  const open = new Uint8Array(COLS * ROWS), lawn = new Uint8Array(COLS * ROWS);
  const ground = quickSampler();
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const x = (c + 0.5) * CELL, y = (r + 0.5) * CELL, kind = ground.at(x, y);
    let ok = kind !== WATER && x > 14 && x < WORLD.w - 14 && y > 40 && y < WORLD.h - 6;
    // Railings: the outermost cells of a deck over water.
    for (const b of BRIDGES) if (b.across && x > b.x0 && x < b.x1 && (Math.abs(y - b.y0) < 5 || Math.abs(y - b.y1) < 5)) ok = false;
    open[r * COLS + c] = ok ? 1 : 0;
    lawn[r * COLS + c] = kind === GRASS ? 1 : 0;
  }
  const block = (x0, y0, x1, y1) => {
    for (let r = Math.max(0, Math.floor(y0 / CELL)); r <= Math.min(ROWS - 1, Math.floor(y1 / CELL)); r++) {
      for (let c = Math.max(0, Math.floor(x0 / CELL)); c <= Math.min(COLS - 1, Math.floor(x1 / CELL)); c++) {
        const x = (c + 0.5) * CELL, y = (r + 0.5) * CELL;
        if (x >= x0 && x <= x1 && y >= y0 && y <= y1) open[r * COLS + c] = 0;
      }
    }
  };
  for (const b of BUILDINGS) { const [w] = size(b.id); block(b.x - w * 0.45, b.y - (b.solid ?? 62), b.x + w * 0.45, b.y); }
  for (const [name, x, y] of [...PROPS, ...trees]) { const [half, deep] = FEET[name] ?? [8, 8]; if (half) block(x - half, y - deep, x + half, y); }

  const free = (x, y) => {
    const c = Math.floor(x / CELL), r = Math.floor(y / CELL);
    return c >= 0 && r >= 0 && c < COLS && r < ROWS && open[r * COLS + c] === 1;
  };
  return { open, lawn, free, clear: (x, y) => free(x - 5, y) && free(x + 5, y) && free(x, y - 3) };
}

/** Slide a walker by (dx, dy), stopping at walls but sliding along them.
 *  Long strides go in short steps, so nobody sprints through a railing. */
export function move(grid, who, dx, dy) {
  const steps = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 4);
  let moved = false;
  for (let i = 0; i < steps; i++) moved = step(grid, who, dx / steps, dy / steps) || moved;
  return moved;
}
function step(grid, who, dx, dy) {
  const fromStuck = !grid.clear(who.x, who.y);
  let moved = false;
  if (dx && (fromStuck || grid.clear(who.x + dx, who.y))) { who.x += dx; moved = true; }
  if (dy && (fromStuck || grid.clear(who.x, who.y + dy))) { who.y += dy; moved = true; }
  who.x = Math.max(16, Math.min(WORLD.w - 16, who.x));
  who.y = Math.max(44, Math.min(WORLD.h - 8, who.y));
  return moved;
}

/** The nearest place someone could stand. */
export function nearestFree(grid, x, y) {
  for (let ring = 0; ring < 30; ring++) {
    let best = null, near = 1e9;
    for (let a = 0; a < Math.max(1, ring * 8); a++) {
      const t = (a / Math.max(1, ring * 8)) * Math.PI * 2;
      const px = x + Math.cos(t) * ring * CELL, py = y + Math.sin(t) * ring * CELL, d = Math.hypot(px - x, py - y);
      if (grid.clear(px, py) && d < near) { near = d; best = { x: px, y: py }; }
    }
    if (best) return best;
  }
  return null;
}

/** A walkable route as a list of points, or null. Streets are preferred to lawns. */
export function route(grid, from, to) {
  const start = nearestFree(grid, from.x, from.y), end = nearestFree(grid, to.x, to.y);
  if (!start || !end) return null;
  const id = (p) => Math.floor(p.y / CELL) * COLS + Math.floor(p.x / CELL);
  const pass = (i) => { const c = i % COLS, r = (i / COLS) | 0; return grid.clear((c + 0.5) * CELL, (r + 0.5) * CELL); };
  const a = id(start), z = id(end), cost = new Float32Array(COLS * ROWS).fill(1e9), came = new Int32Array(COLS * ROWS).fill(-1);
  const zc = z % COLS, zr = (z / COLS) | 0;
  const heap = [[0, a]];
  cost[a] = 0;
  const push = (item) => { let i = heap.push(item) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { let m = i; for (const k of [2 * i + 1, 2 * i + 2]) if (k < heap.length && heap[k][0] < heap[m][0]) m = k; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  while (heap.length) {
    const [, i] = pop();
    if (i === z) break;
    const c = i % COLS, r = (i / COLS) | 0;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const nc = c + dc, nr = r + dr;
      if (nc < 0 || nr < 0 || nc >= COLS || nr >= ROWS) continue;
      const n = nr * COLS + nc;
      if (n !== z && !pass(n)) continue;
      if (dr && dc && (!pass(r * COLS + nc) || !pass(nr * COLS + c))) continue;
      const next = cost[i] + (dr && dc ? 1.414 : 1) * (grid.lawn[n] ? 1.5 : 1);
      if (next < cost[n] - 1e-4) { cost[n] = next; came[n] = i; push([next + Math.hypot(nc - zc, nr - zr), n]); }
    }
  }
  if (a !== z && came[z] < 0) return null;
  const line = [];
  for (let i = z; i !== a && i >= 0; i = came[i]) line.push({ x: ((i % COLS) + 0.5) * CELL, y: (((i / COLS) | 0) + 0.5) * CELL });
  line.reverse();
  if (line.length) line[line.length - 1] = end;
  // Pull the string tight, so he doesn't walk in zigzags.
  const sees = (p, q) => { const d = Math.hypot(q.x - p.x, q.y - p.y); for (let t = 0; t <= d; t += 4) if (!grid.clear(p.x + ((q.x - p.x) * t) / d, p.y + ((q.y - p.y) * t) / d)) return false; return true; };
  const tight = [];
  let at = start;
  for (let i = 0; i < line.length;) {
    let far = i;
    for (let k = Math.min(line.length - 1, i + 26); k > i; k--) if (sees(at, line[k])) { far = k; break; }
    tight.push(line[far]); at = line[far]; i = far + 1;
  }
  return tight;
}
