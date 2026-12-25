// The rules of A Bridge Too Pharm, with no drawing. One tile is one metre or so.
// y grows downwards and people stand on the top edge of a tile. Nothing here is
// random, so the same buttons always give the same climb.
import { ZOMBIES } from '../../shared/zombies.js';
import { RULES, FOLK, CAST } from './config.js';

export const AIR = 0, STEEL = 1, TIMBER = 2, PIER = 3, COLUMN = 4, PROPOSED = 5, DIMENSION = 6;
const SOLID = new Set([STEEL, TIMBER, PIER]);

/** Read one map into tiles and the people on it. */
export function readMap(rows, from = 0) {
  const h = rows.length, w = Math.max(...rows.map((r) => r.length));
  const tiles = new Uint8Array(w * h), group = new Uint8Array(w * h);
  const out = { w, h, tiles, group, start: null, exit: null, folk: [], scripts: [], flasks: [], birds: [] };
  rows.forEach((row, y) => [...row].forEach((c, x) => {
    const i = y * w + x, at = { x: x + 0.5, y: y + 1 };
    if (c === '=') tiles[i] = STEEL;
    else if (c === '-') tiles[i] = TIMBER;
    else if (c === '#') tiles[i] = PIER;
    else if (c === '|') tiles[i] = COLUMN;
    else if (c === '~') tiles[i] = DIMENSION;
    else if (c >= 'a' && c <= 'd') { tiles[i] = PROPOSED; group[i] = c.charCodeAt(0) - 96; }
    else if (c === '@') out.start = at;
    else if (c === 'X') out.exit = at;
    else if (c === 's') out.scripts.push({ ...at, y: at.y - 0.7, got: false });
    else if (c === 't') out.flasks.push({ ...at, got: false });
    else if (c === 'I') out.birds.push({ x: at.x, y: y + 0.5, home: y + 0.5, w: 1.5, load: 0, vx: 0, bird: true });
    else if (CAST[c]) out.folk.push(makeFolk(from + out.folk.length, CAST[c].type, at.x, at.y, CAST[c].group ?? 0));
  }));
  return out;
}

function makeFolk(id, type, x, y, group) {
  const kind = FOLK[type];
  return {
    id, type, x, y, group, vy: 0, face: id % 2 ? 1 : -1, doses: kind.doses, state: kind.awake ? 'pacing' : 'asleep',
    t: (id * 0.83) % RULES.breath, x0: 0, x1: 0, rung: 0, cured: false, line: 0,
  };
}

/** Start a sheet. `gear` is what the tool shed has sold him. */
export function createSheet(plan, { gear = {}, perks = {} } = {}) {
  const maps = plan.revisions ?? [plan.map], m = readMap(maps[0]);
  const s = {
    plan, phase: 'climbing', time: 0, events: [], revision: 0, turning: 0, w: m.w, h: m.h,
    tiles: m.tiles, group: m.group, rubbed: new Float32Array(m.w * m.h), inked: new Float32Array(m.w * m.h),
    exit: m.exit, folk: m.folk, scripts: m.scripts, flasks: m.flasks, waves: [],
    lifts: [...(plan.cranes ?? []).map((c) => ({ ...c, x: c.x, y: c.y, vx: 0, vy: 0, t: c.phase ?? 0, crane: true })), ...m.birds],
    rubbers: (plan.rubbers ?? []).map((r) => ({ ...r, t: r.phase ?? 0, x: r.path[0][0], y: r.path[0][1] })),
    hero: { x: m.start.x, y: m.start.y, vx: 0, vy: 0, face: plan.face ?? 1, ground: true, on: -1, coyote: 0, buffer: 0, held: false, slam: 0, slamT: 0, rebound: 0, stun: 0, safe: 0, winch: 0, wx: 0, wy: 0 },
    safeX: m.start.x, safeY: m.start.y,
    clips: 0, maxClips: RULES.clips + (gear.clip ?? 0) + (perks.braces ?? 0), reach: RULES.reach + (gear.reach ?? 0) * 2 + Math.round((perks.charge ?? 0) / 0.3),
    tips: 1 + (gear.tips ?? 0) * 0.15, chorus: 0.5 + (gear.chorus ?? 0) * 0.25,
    cures: 0, takings: 0, falls: 0, bumps: 0, best: 0, boss: plan.boss ? { doses: maps.length, max: maps.length, x: 0, y: 0, t: 0, hurt: 0 } : null,
    total: maps.reduce((n, map) => n + map.join('').split('').filter((c) => CAST[c]).length, 0) + (plan.boss ? 1 : 0),
  };
  s.clips = s.maxClips;
  settleFolk(s, s.folk);
  if (s.boss) placeBoss(s, maps[0]);
  return s;
}

const index = (s, x, y) => (x < 0 || y < 0 || x >= s.w || y >= s.h ? -1 : y * s.w + x);
const tileAt = (s, x, y) => { const i = index(s, x, y); return i < 0 || s.rubbed[i] > 0 ? AIR : s.tiles[i]; };
export const holds = (s, x, y) => SOLID.has(tileAt(s, x, y));
const pier = (s, x, y) => tileAt(s, x, y) === PIER;
const conducts = (t) => t === STEEL || t === COLUMN;

/** Each sleeper keeps to the length of girder they are on. Sleepwalkers also follow dimension lines. */
function settleFolk(s, folk) {
  for (const z of folk) {
    const row = Math.round(z.y), line = FOLK[z.type].awake;
    const walk = (x) => { const t = s.tiles[index(s, x, row)]; return index(s, x, row) >= 0 && (SOLID.has(t) || (line && t === DIMENSION)) && !(index(s, x, row - 1) >= 0 && s.tiles[index(s, x, row - 1)] === PIER); };
    let a = Math.floor(z.x), b = a;
    while (walk(a - 1)) a--;
    while (walk(b + 1)) b++;
    z.x0 = a + 0.4; z.x1 = b + 0.6;
  }
}
function placeBoss(s, map) {
  map.forEach((row, y) => { const x = row.indexOf('B'); if (x >= 0) { s.boss.x = x + 0.5; s.boss.y = y + 1; } });
}

/** How big a sleeper's bubble is now, or 0 with none to bounce on. */
export function bubble(z) {
  if (z.state !== 'asleep' || !FOLK[z.type].bubble) return 0;
  return 0.22 + 0.42 * (1 - Math.cos((z.t / RULES.breath) * Math.PI * 2)) / 2;
}
export const bubbleAt = (z) => { const r = bubble(z); return { x: z.x + z.face * 0.62, y: z.y - 0.95 - r * 0.7, r }; };

/** One tick. `input` is { x: -1..1, jump: held, slam: held }. */
export function step(s, dt, input = {}) {
  s.time += dt;
  if (s.phase !== 'climbing') { coast(s, dt); return; }
  moveLifts(s, dt);
  moveRubbers(s, dt);
  moveHero(s, dt, input);
  moveFolk(s, dt);
  moveWaves(s, dt);
  touch(s);
  if (s.boss) boss(s, dt);
}
/** After it is over, people still land, wave and go home. */
function coast(s, dt) { moveLifts(s, dt); moveFolk(s, dt); moveWaves(s, dt); }

function moveLifts(s, dt) {
  for (const l of s.lifts) {
    const { x, y } = l;
    if (l.bird) {
      if (l.load > 0) { l.load -= dt; l.y = Math.min(l.home + 7, l.y + RULES.birdSinks * dt); } else l.y = Math.max(l.home, l.y - 2.4 * dt);
    } else {
      l.t = (l.t + dt) % l.time;
      const k = (1 - Math.cos((l.t / l.time) * Math.PI * 2)) / 2;
      const c = s.plan.cranes[s.lifts.indexOf(l)];
      l.x = c.x + (c.dx ?? 0) * k; l.y = c.y + (c.dy ?? 0) * k;
    }
    l.vx = (l.x - x) / dt; l.vy = (l.y - y) / dt;
  }
}

function moveRubbers(s, dt) {
  for (let i = 0; i < s.rubbed.length; i++) {
    if (s.inked[i] > 0) s.inked[i] = Math.max(0, s.inked[i] - dt);
    if (s.rubbed[i] > 0 && (s.rubbed[i] -= dt) <= 0) { s.rubbed[i] = 0; s.inked[i] = 0.5; }
  }
  for (const r of s.rubbers) {
    if (r.rev !== undefined && r.rev !== s.revision) { r.on = false; continue; }
    r.on = true;
    r.t += dt * r.speed;
    // Round the path and back to the start, at a steady pace.
    const legs = r.path.map((p, i) => { const q = r.path[(i + 1) % r.path.length]; return [p, q, Math.hypot(q[0] - p[0], q[1] - p[1])]; });
    let far = r.t % legs.reduce((n, l) => n + l[2], 0);
    for (const [p, q, long] of legs) {
      if (far > long) { far -= long; continue; }
      r.x = p[0] + ((q[0] - p[0]) * far) / (long || 1); r.y = p[1] + ((q[1] - p[1]) * far) / (long || 1);
      break;
    }
    let new_ = false;
    for (let y = Math.floor(r.y - 0.7); y <= Math.floor(r.y + 0.7); y++) for (let x = Math.floor(r.x - 1); x <= Math.floor(r.x + 1); x++) {
      const i = index(s, x, y);
      if (i < 0 || (s.tiles[i] !== STEEL && s.tiles[i] !== COLUMN)) continue;
      if (Math.abs(x + 0.5 - r.x) > 1.15 || Math.abs(y + 0.25 - r.y) > 0.6) continue;
      if (s.rubbed[i] <= 0) new_ = true;
      s.rubbed[i] = RULES.redraw;
    }
    if (new_) s.events.push({ type: 'rub', x: r.x, y: r.y });
  }
}

/** What is under his feet between two heights: a tile's top, or a lift. */
function landing(s, x, from, to) {
  for (let y = Math.ceil(from - 0.001); y <= Math.floor(to + 0.0001); y++) {
    for (const dx of [0, -0.27, 0.27]) if (holds(s, Math.floor(x + dx), y)) return { y, tile: tileAt(s, Math.floor(x + dx), y), x: Math.floor(x + dx), on: -1 };
  }
  for (let i = 0; i < s.lifts.length; i++) {
    const l = s.lifts[i];
    if (Math.abs(x - l.x) < l.w / 2 + 0.2 && from <= l.y + 0.12 && to >= l.y - 0.02) return { y: l.y, tile: AIR, x: 0, on: i };
  }
  return null;
}

function moveHero(s, dt, input) {
  const h = s.hero, press = input.jump && !h.held, hit = input.slam && !h.heldSlam;
  h.held = Boolean(input.jump); h.heldSlam = Boolean(input.slam);
  h.safe = Math.max(0, h.safe - dt); h.rebound = Math.max(0, h.rebound - dt); h.stun = Math.max(0, h.stun - dt);
  h.buffer = press ? RULES.buffer : Math.max(0, h.buffer - dt);
  h.coyote = h.ground ? RULES.coyote : Math.max(0, h.coyote - dt);
  if (h.winch > 0) { reel(s, dt); return; }

  const want = h.stun ? 0 : Math.max(-1, Math.min(1, input.x || 0)) * RULES.run * (h.slam === 2 ? 0.45 : 1);
  const pull = (h.ground ? (want && Math.sign(want) === Math.sign(h.vx || want) ? RULES.push : RULES.brake) : h.stun ? 4 : RULES.steer) * dt;
  h.vx += Math.max(-pull, Math.min(pull, want - h.vx));
  if (want && !h.slam) h.face = Math.sign(want);

  // The pestle: a wind-up at the top, then straight down.
  if (hit && !h.slam && !h.stun) {
    if (h.ground) { h.vy = -RULES.hop; h.ground = false; h.on = -1; }
    h.slam = 1; h.slamT = RULES.windup + (h.coyote > 0 ? 0.08 : 0); h.coyote = 0;
    s.events.push({ type: 'windup' });
  }
  if (h.slam === 1) { h.slamT -= dt; if (h.slamT <= 0) { h.slam = 2; h.vy = RULES.plunge; } }

  if (h.buffer > 0 && !h.slam && !h.stun && (h.ground || h.coyote > 0)) {
    const big = h.rebound > 0;
    h.vy = -(big ? RULES.leap : RULES.jump); h.ground = false; h.on = -1; h.coyote = 0; h.buffer = 0; h.rebound = 0; h.rise = true;
    s.events.push({ type: big ? 'rebound' : 'jump' });
  }
  if (h.ground && h.on >= 0) { const l = s.lifts[h.on]; h.x += l.vx * dt; h.y = l.y; if (l.bird) l.load = 0.12; }

  if (!h.ground && h.slam !== 2) {
    if (h.vy >= 0) h.rise = false;
    const up = h.vy < 0 && (!h.rise || h.held);
    h.vy = Math.min(RULES.fastest, h.vy + (up ? RULES.gravity : RULES.drop) * dt * (h.slam === 1 ? 0.7 : 1));
  }

  // Sideways, stopped by piers.
  const nx = h.x + h.vx * dt, side = nx + Math.sign(h.vx) * 0.3;
  let wall = false;
  for (const up of [0.1, 0.8, 1.5]) if (h.vx && pier(s, Math.floor(side), Math.floor(h.y - up))) wall = true;
  if (wall) h.vx = 0; else h.x = nx;
  h.x = Math.max(0.3, Math.min(s.w - 0.3, h.x));

  // Down, or up.
  if (h.ground) {
    if (!landing(s, h.x, h.y - 0.01, h.y + 0.01)) { h.ground = false; h.on = -1; h.vy = 0; }
  } else {
    const ny = h.y + h.vy * dt;
    if (h.vy < 0) {
      if (pier(s, Math.floor(h.x), Math.floor(ny - 1.55))) h.vy = 0; else h.y = ny;
    } else {
      if (bounce(s, h, ny)) return;
      let land = landing(s, h.x, h.y, ny);
      if (land && h.slam === 2 && land.tile === TIMBER) { snap(s, land.x, land.y); land = null; h.vy = RULES.plunge * 0.55; }
      if (land) touchDown(s, h, land); else h.y = ny;
    }
  }
  if (h.ground && h.on < 0) {
    const t = Math.floor(h.x);
    const calm = !s.folk.some((z) => harmful(z) && Math.abs(z.y - h.y) < 1 && Math.abs(z.x - h.x) < 3);
    if (calm && holds(s, t, Math.round(h.y)) && tileAt(s, t, Math.round(h.y)) !== TIMBER) { s.safeX = t + 0.5; s.safeY = Math.round(h.y); }
  }
  if (h.y > s.h + 1.5) catchHim(s, 'fell');
}

function touchDown(s, h, land) {
  const slammed = h.slam === 2;
  h.y = land.y; h.ground = true; h.on = land.on; h.rise = false;
  if (land.on >= 0 && s.lifts[land.on].bird) { s.lifts[land.on].load = 0.12; if (h.vy > 3) s.events.push({ type: 'bird', x: h.x, y: h.y }); }
  if (h.vy > 6 || slammed) s.events.push({ type: slammed ? 'slam' : 'land', x: h.x, y: h.y, steel: land.tile === STEEL });
  h.vy = 0;
  if (!slammed) { if (h.slam === 1) h.slam = 0; return; }
  h.slam = 0; h.vx *= 0.2; h.rebound = RULES.reboundTime;
  if (land.tile === STEEL) ring(s, land.x, land.y);
  // Anyone right beside the pestle gets the dose whatever the floor is made of.
  for (const z of s.folk) if (dosable(z) && Math.abs(z.x - h.x) < 1.1 && Math.abs(z.y - h.y) < 0.6 && land.tile !== STEEL) cure(s, z, { count: 0 });
}

function snap(s, x, y) {
  let a = x, b = x;
  while (tileAt(s, a - 1, y) === TIMBER) a--;
  while (tileAt(s, b + 1, y) === TIMBER) b++;
  for (let i = a; i <= b; i++) s.tiles[index(s, i, y)] = AIR;
  s.events.push({ type: 'snap', x: a, y, w: b - a + 1 });
}

function bounce(s, h, ny) {
  for (const z of s.folk) {
    const b = bubbleAt(z);
    if (b.r < 0.3 || Math.abs(h.x - b.x) > b.r + 0.32 || ny < b.y - b.r || h.y > b.y + 0.35) continue;
    if (h.slam === 2) { z.t = 0; s.events.push({ type: 'pop', x: b.x, y: b.y, id: z.id }); cure(s, z, { count: 0 }); return false; }
    h.vy = -Math.sqrt(2 * RULES.gravity * (RULES.bounceLow + (RULES.bounceHigh - RULES.bounceLow) * Math.min(1, (b.r - 0.3) / 0.34)));
    h.y = b.y - b.r; h.rise = false; h.slam = 0; h.ground = false; h.on = -1; h.coyote = 0;
    h.lift = true; z.state = 'stirring'; z.t = 0;
    s.events.push({ type: 'bounce', x: b.x, y: b.y, r: b.r, id: z.id });
    return true;
  }
  return false;
}

/** The harness catches him and winds him back to the last good footing. */
function catchHim(s, why) {
  const h = s.hero;
  if (h.winch > 0) return;
  const free = s.turning > 0;
  if (!free) { s.clips--; s.falls++; }
  s.events.push({ type: 'caught', why, left: s.clips });
  if (s.clips < 0) { s.phase = 'lost'; s.events.push({ type: 'lost' }); return; }
  h.winch = RULES.winch; h.wx = h.x; h.wy = Math.min(h.y, s.h + 1.5); h.slam = 0; h.ground = false; h.on = -1; h.vx = h.vy = 0;
}
function reel(s, dt) {
  const h = s.hero;
  h.winch = Math.max(0, h.winch - dt);
  const k = 1 - h.winch / RULES.winch, e = k * k * (3 - 2 * k);
  h.x = h.wx + (s.safeX - h.wx) * e;
  h.y = h.wy + (s.safeY - h.wy) * e - Math.sin(k * Math.PI) * 1.6;
  if (h.winch <= 0) { h.x = s.safeX; h.y = s.safeY; h.vy = 0; h.ground = false; h.safe = 1.6; }
}

/** Set the steel ringing. It runs along whatever is joined on, for so many metres. */
export function ring(s, x, y) {
  const first = index(s, x, y), seen = new Map([[first, 0]]), queue = [first], cells = [];
  while (queue.length) {
    const i = queue.shift(), d = seen.get(i), cx = i % s.w, cy = (i - cx) / s.w;
    cells.push({ x: cx, y: cy, d });
    if (d >= s.reach) continue;
    for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = index(s, cx + ox, cy + oy);
      if (n >= 0 && !seen.has(n) && conducts(tileAt(s, cx + ox, cy + oy))) { seen.set(n, d + 1); queue.push(n); }
    }
  }
  s.waves.push({ cells, at: 0, count: 0, id: (s.rings = (s.rings ?? 0) + 1), max: cells.at(-1).d });
  s.events.push({ type: 'ring', x: x + 0.5, y, reach: cells.at(-1).d });
}

const dosable = (z) => ['asleep', 'stirring', 'awake', 'pacing', 'winding', 'charging', 'puffed'].includes(z.state);
const harmful = (z) => ['awake', 'pacing', 'charging'].includes(z.state);

function moveWaves(s, dt) {
  for (const w of s.waves) {
    const from = w.at;
    w.at += RULES.ringSpeed * dt;
    const lit = w.cells.filter((c) => c.d <= w.at && c.d >= from - 1.6);
    for (const z of s.folk) if (dosable(z) && z.rung !== w.id && lit.some((c) => c.y === Math.round(z.y) && Math.abs(c.x + 0.5 - z.x) < 0.75)) { z.rung = w.id; cure(s, z, w); }
    if (s.boss && s.boss.doses > 0 && !w.boss && s.turning <= 0 && lit.some((c) => c.y === s.boss.y && Math.abs(c.x + 0.5 - s.boss.x) < 2)) { w.boss = true; doseBoss(s); }
  }
  s.waves = s.waves.filter((w) => w.at < w.max + 4);
}

function cure(s, z, wave) {
  z.doses--; z.vy = -7.5; z.t = 0;
  if (z.doses > 0) { z.state = 'flung'; s.events.push({ type: 'dosed', id: z.id, x: z.x, y: z.y }); return; }
  z.state = 'cured'; z.cured = true; wave.count++; s.cures++;
  s.best = Math.max(s.best, wave.count);
  // Several people on one ring are worth more each.
  const pay = Math.round((ZOMBIES[z.type]?.spend ?? 0) * (1 + (wave.count - 1) * s.chorus) * s.tips);
  s.takings += pay; z.pay = pay;
  s.events.push({ type: 'cured', id: z.id, z: z.type, x: z.x, y: z.y, pay, count: wave.count });
  if (z.type === 'priya') s.hired = true;
  if (z.group && !s.folk.some((o) => o.group === z.group && !o.cured)) approve(s, z.group);
}

/** Ink in the proposed girders of a group, so they hold. */
function approve(s, group) {
  let cx = 0, cy = 0, n = 0;
  s.tiles.forEach((t, i) => { if (t === PROPOSED && s.group[i] === group) { s.tiles[i] = above(s, i) || below(s, i) ? COLUMN : STEEL; s.inked[i] = 0.7; cx += i % s.w; cy += Math.floor(i / s.w); n++; } });
  settleFolk(s, s.folk.filter((z) => !z.cured));
  if (n) s.events.push({ type: 'approved', group, x: cx / n + 0.5, y: cy / n });
}
// A dashed tile with the same letter straight above or below it, and none beside it, is a column.
const same = (s, i, j) => j >= 0 && j < s.tiles.length && s.group[i] === s.group[j];
const beside = (s, i) => (i % s.w > 0 && same(s, i, i - 1)) || (i % s.w < s.w - 1 && same(s, i, i + 1));
const above = (s, i) => same(s, i, i - s.w) && !beside(s, i);
const below = (s, i) => same(s, i, i + s.w) && !beside(s, i);
/** Whether a dashed tile will be a column once it is approved. */
export const isPost = (s, i) => above(s, i) || below(s, i);

function moveFolk(s, dt) {
  const h = s.hero;
  for (const z of s.folk) {
    z.t += dt;
    const kind = FOLK[z.type], near = Math.abs(z.y - h.y) < 1.2 && h.x > z.x0 - 1 && h.x < z.x1 + 1;
    if (z.state === 'flung' || z.state === 'cured') {
      if (z.vy !== 0 || z.air) { z.air = (z.air ?? 0) + z.vy * dt; z.vy += 30 * dt; if (z.air >= 0) { z.air = 0; z.vy = 0; if (z.state === 'flung') { z.state = kind.awake ? 'pacing' : 'awake'; z.t = 0; } } }
      if (z.state === 'cured' && z.t > RULES.goodbye) z.state = 'gone';
      continue;
    }
    if (z.state === 'asleep') {
      if (kind.charges && near && h.ground && Math.abs(h.x - z.x) < 9) { z.state = 'winding'; z.t = 0; z.face = Math.sign(h.x - z.x) || 1; s.events.push({ type: 'winding', x: z.x, y: z.y }); }
    } else if (z.state === 'stirring') {
      if (z.t > 0.9) { z.state = 'awake'; z.t = 0; s.events.push({ type: 'woke', x: z.x, y: z.y, id: z.id }); }
    } else if (z.state === 'winding') {
      if (z.t > 0.75) { z.state = 'charging'; z.t = 0; s.events.push({ type: 'charge', x: z.x, y: z.y }); }
    } else if (z.state === 'charging') {
      z.x += z.face * 10 * dt;
      if (z.x < z.x0 || z.x > z.x1) { z.x = Math.max(z.x0, Math.min(z.x1, z.x)); z.state = 'puffed'; z.t = 0; }
    } else if (z.state === 'puffed') {
      if (z.t > 1.8) { z.state = 'asleep'; z.t = 0; }
    } else if (z.state === 'awake') {
      if (near && Math.abs(h.x - z.x) > 0.2) z.face = Math.sign(h.x - z.x);
      walk(z, 1.7 * dt, near);
      if (z.t > RULES.grumble) { z.state = 'asleep'; z.t = 0; }
    } else if (z.state === 'pacing') walk(z, kind.pace * dt, false);
  }
}
function walk(z, far, after) {
  z.x += z.face * far;
  if (z.x < z.x0 || z.x > z.x1) { z.x = Math.max(z.x0, Math.min(z.x1, z.x)); if (!after) z.face = -z.face; }
}

function touch(s) {
  const h = s.hero;
  if (h.winch > 0) return;
  for (const p of s.scripts) if (!p.got && Math.hypot(p.x - h.x, p.y - (h.y - 0.8)) < 0.95) { p.got = true; s.takings += RULES.script; s.events.push({ type: 'script', x: p.x, y: p.y, left: s.scripts.filter((q) => !q.got).length }); }
  for (const f of s.flasks) if (!f.got && Math.hypot(f.x - h.x, f.y - 0.4 - (h.y - 0.6)) < 0.9) { f.got = true; s.clips = Math.min(s.maxClips, s.clips + 1); s.events.push({ type: 'flask', x: f.x, y: f.y }); }
  if (!h.safe && !h.stun) for (const z of s.folk) {
    if (!harmful(z) || Math.abs(z.x - h.x) > 0.62 || h.y - 1.5 > z.y - 0.1 || h.y < z.y - 1.35) continue;
    s.clips--; s.bumps++; h.safe = 1.5; h.stun = 0.35; h.slam = 0; h.ground = false; h.on = -1; h.vy = -8; h.vx = (Math.sign(h.x - z.x) || -h.face) * 5.5;
    s.events.push({ type: 'grabbed', x: h.x, y: h.y, left: s.clips });
    if (s.clips < 0) { s.phase = 'lost'; s.events.push({ type: 'lost' }); return; }
    break;
  }
  if (s.exit && !s.boss?.doses && s.turning <= 0 && Math.abs(h.x - s.exit.x) < 1.2 && h.y <= s.exit.y + 0.1 && h.y > s.exit.y - 2.2) sign(s);
}
function sign(s) { s.phase = 'signed'; s.hero.vx = 0; s.events.push({ type: 'signed', x: s.exit.x, y: s.exit.y }); }

function doseBoss(s) {
  const b = s.boss;
  b.doses--; b.hurt = 1.2; b.t = 0;
  s.events.push({ type: 'boss', left: b.doses, x: b.x, y: b.y });
  if (b.doses > 0) { s.turning = RULES.turnPage; return; }
  s.cures++;
  const pay = Math.round(ZOMBIES.draughtsman.spend * s.tips);
  s.takings += pay;
  s.events.push({ type: 'cured', z: 'draughtsman', x: b.x, y: b.y, pay, count: 1 });
}
function boss(s, dt) {
  const b = s.boss;
  b.t += dt; b.hurt = Math.max(0, b.hurt - dt);
  if (s.turning <= 0) return;
  const before = s.turning;
  s.turning = Math.max(0, s.turning - dt);
  // Half way through turning over, the next revision of the drawing goes down.
  if (before > RULES.turnPage / 2 && s.turning <= RULES.turnPage / 2) {
    const map = s.plan.revisions[++s.revision], m = readMap(map, 100 * s.revision);
    s.tiles = m.tiles; s.group = m.group; s.rubbed.fill(0);
    s.tiles.forEach((t, i) => { s.inked[i] = t ? 0.7 : 0; });
    s.folk = [...s.folk.filter((z) => z.cured), ...m.folk];
    s.scripts.push(...m.scripts); s.flasks = m.flasks; s.exit = m.exit; s.waves = [];
    settleFolk(s, m.folk); placeBoss(s, map);
    if (s.hero.ground && s.hero.on < 0 && !holds(s, Math.floor(s.hero.x), Math.round(s.hero.y))) s.hero.ground = false;
    s.safeX = m.start.x; s.safeY = m.start.y;
    s.events.push({ type: 'revised', n: s.revision });
  }
}

/** The three stamps a sheet can earn. */
export const marks = (s) => ({ everyone: s.cures >= s.total, scripts: s.scripts.every((p) => p.got), steady: s.falls + s.bumps === 0 });
/** What a finished sheet pays: takings, plus a bonus for each stamp. */
export function pay(s) {
  if (s.phase !== 'signed') return s.takings;
  return Math.round(s.takings * (1 + RULES.mark * Object.values(marks(s)).filter(Boolean).length));
}

/** Maximum Daily Dose: a ring that jumps every gap, nine metres in all directions,
 *  and cures whoever it passes. It can't do anybody's paperwork, though: the last
 *  sleeper on each letter, and the Draughtsman's last revision, still need a slam. */
export function legend(s) {
  if (s.phase !== 'climbing' || s.turning > 0) return false;
  const h = s.hero, max = 9, id = (s.rings = (s.rings ?? 0) + 1), cells = [], away = (x, y) => Math.hypot(x - h.x, y - h.y);
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
    const t = tileAt(s, x, y), d = away(x + 0.5, y);
    if (t !== AIR && t !== PROPOSED && d <= max) cells.push({ x, y, d });
  }
  const last = {};
  for (const z of s.folk) if (z.group && !z.cured && !(away(z.x, z.y) < away(last[z.group]?.x ?? h.x, last[z.group]?.y ?? h.y))) last[z.group] = z;
  for (const z of s.folk) if (last[z.group] === z) z.rung = id; else if (!z.cured && away(z.x, z.y) < max + 1) z.doses = 1;
  s.waves.push({ cells, at: 0, count: 0, id, max, all: true, boss: !(s.boss?.doses > 1) });
  s.events.push({ type: 'legend', x: h.x, y: h.y, reach: max, kept: Object.values(last).filter((z) => away(z.x, z.y) <= max).map((z) => z.id) });
  return true;
}
