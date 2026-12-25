// The rules of The Ibis Has Landed, with no drawing. A pharmacist runs through
// the gardens with a sandwich. The sandwich is how much he can lose, what he
// throws to cure people, what makes sales bigger, and why the bird is after him.
import { saleValue } from '../../shared/economy.js';
import { ZOMBIES } from '../../shared/zombies.js';
import { RULES, FOLK, FILLINGS, THINGS, SCENES, reel, stackBonus } from './config.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// How long each thing she does in a close-up lasts, and when in it she lands it.
export const MOVES = {
  roar: { secs: 1.9 },
  peck: { secs: 1.75, at: 1.3, lock: 0.84 },
  wingLow: { secs: 1.8, at: 1.2 },
  wingHigh: { secs: 1.8, at: 1.2 },
  stomp: { secs: 1.95, at: 1.4 },
  gulp: { secs: 2.1, open: [0.45, 1.9] }, // beak open: throw her something
};

/** Start a scene, or the director's cut. */
export function createChase(scene = SCENES[0], { deli = {}, perks = {}, rng = Math.random } = {}) {
  const half = scene.half ?? RULES.half;
  const s = {
    scene, rng, half, deli, phase: 'run', time: 0,
    z: 0,          // along the course, which waits during a close-up
    run: 0,        // metres covered, which never waits
    v: scene.speed[0], x: 0, to: 0, y: 0, vy: 0, slide: 0, stumble: 0, mercy: 0,
    layers: Math.min(RULES.most, RULES.layers + (deli.lunch ?? 0)),
    stack: [], wraps: perks.braces ?? 0,
    charge: Math.min(1, perks.charge ?? 0), decoy: 0,
    till: 0, cures: 0, combo: 0, bestCombo: 0, pecked: 0, dodged: 0, fed: 0, tallest: 0,
    things: [], bites: [], strike: null, nextPeck: (scene.peck || 0) * 0.8,
    faces: [], face: null, view: 'back', end: Infinity, reels: 0, laid: 0, nextId: 1, events: [],
  };
  for (let i = 0; i < s.layers; i++) s.stack.push(FILLINGS[i % FILLINGS.length]);
  s.tallest = s.layers;
  s.laid = s.v * 1.8;
  if (scene.endless) more(s);
  else {
    scene.parts.forEach((part, i) => layPart(s, part, i / scene.parts.length));
    s.end = s.laid + 14;
  }
  return s;
}

const speedAt = (s, share) => s.scene.speed[0] + (s.scene.speed[1] - s.scene.speed[0]) * clamp(share, 0, 1);
function more(s) {
  for (const part of reel(s.reels, s.rng)) layPart(s, part, s.reels / 6);
  s.reels++;
}
/** How far through he is, 0 to 1. The director's cut counts reels instead. */
export const progress = (s) => (s.scene.endless ? 0 : clamp(s.z / s.end, 0, 1));

// ---- Laying the course -------------------------------------------------------------
function add(s, thing) { s.things.push({ id: s.nextId++, ...thing }); }
function folk(s, z, x, who = s.scene.folk[Math.floor(s.rng() * s.scene.folk.length)]) {
  const kind = FOLK[who];
  if (kind.edge) x = (x < 0 ? -1 : 1) * (s.half - 0.35);
  add(s, { kind: 'folk', who, type: kind.type, x, z, phase: s.rng() * 6, state: 'zombie' });
}
function trail(s, z, x, n, { gap = 3.4, drift = 0, y = 0.55 } = {}) {
  const bare = s.scene.endless ? Math.min(0.6, s.reels * 0.07) : 0; // the kitchen runs low
  for (let i = 0; i < n; i++) if (s.rng() >= bare) add(s, { kind: 'filling', what: FILLINGS[Math.floor(s.rng() * FILLINGS.length)], x: clamp(x + drift * i, -s.half + 0.5, s.half - 0.5), y, z: z + i * gap });
}
const side = (s) => (s.rng() < 0.5 ? -1 : 1);

// Each row adds what it needs from `z` on, and returns how long it is.
export const ROWS = {
  trail(s, z) {
    const d = side(s);
    trail(s, z, -d * (s.half - 0.8), 3, { drift: d * 0.9 });
    return 7;
  },
  folk(s, z) {
    const d = side(s), n = s.rng() < 0.45 ? 2 : 1;
    folk(s, z, d * s.half * 0.45);
    if (n > 1) folk(s, z + 3.5, -d * s.half * 0.55);
    if (s.rng() < 0.8) trail(s, z + 1, -d * s.half * 0.6, 1);
    return n > 1 ? 3.5 : 0;
  },
  crowd(s, z) { // a line of them, with one way past
    const gap = Math.floor(s.rng() * 4);
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * (s.half * 0.56);
      if (i === gap) trail(s, z - 1.5, x, 2, { gap: 2.6 }); else folk(s, z + s.rng() * 1.4, x, s.scene.folk.find((w) => !FOLK[w].edge && FOLK[w].walk < 2));
    }
    return 2;
  },
  posts(s, z) {
    const d = side(s), what = s.rng() < 0.5 ? 'bin' : 'urn';
    add(s, { kind: what, x: d * s.half * 0.42, z });
    if (s.rng() < 0.6) add(s, { kind: 'urn', x: -d * s.half * 0.85, z: z + 1 });
    trail(s, z, -d * s.half * 0.25, 1);
    return 1;
  },
  split(s, z) { // jump one half, or run round into someone on the other
    const d = side(s);
    add(s, { kind: 'stall', x: d * s.half * 0.56, z });
    if (s.rng() < 0.5) add(s, { kind: 'rug', x: -d * s.half * 0.5, z: z + 0.5 }); else folk(s, z + 2, -d * s.half * 0.5);
    trail(s, z + 0.6, -d * s.half * 0.5, 1, { y: 1.25 });
    return 2;
  },
  hedge(s, z) {
    const whole = s.rng() < 0.7;
    if (whole) add(s, { kind: s.rng() < 0.6 ? 'hedge' : 'trunk', x: 0, z });
    else { const d = side(s); add(s, { kind: 'rug', x: d * s.half * 0.5, z }); add(s, { kind: 'esky', x: -d * s.half * 0.45, z: z + 0.4 }); }
    trail(s, z, side(s) * s.rng() * s.half * 0.6, 1, { y: 1.35 });
    return 0;
  },
  gap(s, z) {
    add(s, { kind: 'gap', x: 0, z });
    trail(s, z + 1.2, side(s) * s.rng() * s.half * 0.6, 1, { y: 1.45 });
    return THINGS.gap.long;
  },
  limb(s, z) {
    add(s, { kind: s.rng() < 0.65 ? 'limb' : 'sprinkler', x: 0, z });
    trail(s, z, side(s) * s.rng() * s.half * 0.6, 1, { y: 0.35 });
    return 0;
  },
  gate(s, z) { // three panels: two stone, one timber
    const at = z + s.v * 1.5;
    trail(s, z + 1, side(s) * s.half * 0.5, 1);
    add(s, { kind: 'gate', x: 0, z: at, timber: Math.floor(s.rng() * 3), open: -1 });
    return at - z + 1;
  },
};
/** Which of a gate's three panels is at x. */
export const panelAt = (s, x) => clamp(Math.floor(((x + s.half) / (s.half * 2)) * 3), 0, 2);
export const panelX = (s, i) => ((i - 1) * s.half * 2) / 3;

function pickRow(s, rows, last) {
  const list = Object.entries(rows).filter(([name, w]) => w > 0 && (name !== last || Object.keys(rows).length < 2));
  let r = s.rng() * list.reduce((n, [, w]) => n + w, 0);
  for (const [name, w] of list) if ((r -= w) <= 0) return name;
  return list[0][0];
}
function layPart(s, part, share) {
  s.v = speedAt(s, share);
  if (part.face) { s.faces.push({ z: s.laid, moves: part.face }); s.laid += s.v * 1.7; return; }
  const stop = s.laid + part.secs * s.v;
  let last = null;
  while (s.laid < stop) {
    const name = last === null && part.first ? part.first : pickRow(s, part.rows, last);
    s.laid += ROWS[name](s, s.laid) + part.pace * s.v;
    last = name;
  }
}

// ---- What the player can do --------------------------------------------------------------
/** Head for this spot across the path. */
export function steer(s, x) { s.to = clamp(x, -s.half + 0.35, s.half - 0.35); }
export function jump(s) {
  if (s.phase !== 'run' || s.y > 0.12 || s.vy > 0) { s.wantJump = 0.14; return false; }
  s.vy = RULES.jump; s.y = Math.max(s.y, 0.01); s.slide = 0; s.wantJump = 0;
  s.events.push({ type: 'jump' });
  return true;
}
export function slide(s) {
  if (s.phase !== 'run') return false;
  if (s.y > 0.05) s.vy = -RULES.jump * 1.6; // drop out of the air first
  s.slide = RULES.slide; s.wantJump = 0;
  s.events.push({ type: 'slide' });
  return true;
}
/** The zombie a bite would go to: the nearest one ahead not already getting one. */
export function target(s) {
  let best = null;
  for (const f of s.things) {
    if (f.kind !== 'folk' || f.state !== 'zombie' || f.dosed) continue;
    const d = f.z - s.z;
    if (d > RULES.tooClose && d < RULES.reach && (!best || d < best.z - s.z)) best = f;
  }
  return best;
}
const mouthOpen = (s) => s.face?.move === 'gulp' && !s.face.fed && s.face.t > MOVES.gulp.open[0] && s.face.t < MOVES.gulp.open[1];
/** Throw a medicated bite. In a close-up it goes in the bird, if she's open. */
export function toss(s) {
  if (s.phase !== 'run') return false;
  const bird = s.view === 'front', f = bird ? null : target(s);
  if (bird ? !mouthOpen(s) : !f) return false;
  if (s.layers < 1) { s.events.push({ type: 'empty' }); return false; }
  s.layers--;
  const what = s.stack.pop();
  if (bird) {
    s.face.fed = true;
    s.bites.push({ what, bird: true, t: 0, secs: 0.34 });
  } else {
    f.dosed = true;
    const far = f.z - s.z;
    s.bites.push({ what, to: f.id, t: 0, secs: 0.16 + far / 60, early: far > RULES.early });
  }
  s.events.push({ type: 'toss', what, bird });
  return true;
}
/** Lob a whole lunchbox into the bushes. She goes after it, and so does everyone else. */
export function decoy(s) {
  if (s.phase !== 'run' || s.charge < 1) return false;
  s.charge = 0; s.decoy = RULES.decoyTime;
  if (!s.strike?.gate) s.strike = null; // a gate still needs her beak
  s.nextPeck = Math.max(s.nextPeck, 2.5);
  const near = s.things.filter((f) => f.kind === 'folk' && f.state === 'zombie' && f.z - s.z > -1 && f.z - s.z < 42);
  s.events.push({ type: 'decoy', n: near.length });
  for (const f of near) cure(s, f, false);
  if (s.face) { s.face.i = s.face.moves.length; s.face.move = null; }
  return true;
}

// ---- What happens to him --------------------------------------------------------------------
function cure(s, f, early) {
  f.state = 'cured'; f.dosed = true; f.t = 0; f.off = f.x < 0 ? -1 : 1;
  const amount = Math.round(saleValue({ spend: ZOMBIES[f.type].spend, combo: s.combo, early }) * stackBonus(s.layers));
  s.cures++; s.combo++; s.bestCombo = Math.max(s.bestCombo, s.combo); s.till += amount;
  earnDecoy(s, 1);
  s.events.push({ type: 'cure', f, amount, early });
}
function earnDecoy(s, cures) {
  if (s.charge >= 1) return;
  s.charge = Math.min(1, s.charge + (cures / RULES.decoyNeeds) * (1 + (s.deli.decoy ?? 0) * 0.25));
  if (s.charge >= 1) s.events.push({ type: 'ready' });
}
/** Lose some of the sandwich. With nothing left in it, she gets the bread. */
function lose(s, n, how) {
  if (s.mercy > 0 || s.phase !== 'run') return false;
  s.mercy = RULES.mercy;
  if (s.wraps > 0) { s.wraps--; s.events.push({ type: 'wrapped', how }); return true; }
  s.combo = 0;
  if (s.layers < 1) { s.phase = 'lost'; s.how = how; s.events.push({ type: 'lost', how }); return true; }
  const gone = [];
  for (let i = 0; i < n && s.layers > 0; i++) { s.layers--; gone.push(s.stack.pop()); }
  if (how !== 'bitten') s.stumble = 0.55;
  s.events.push({ type: 'hurt', how, gone });
  return true;
}
function gain(s, what) {
  if (s.layers >= RULES.most) { s.till += 4; s.events.push({ type: 'extra', amount: 4 }); return; }
  s.layers++; s.stack.push(what); s.tallest = Math.max(s.tallest, s.layers);
  s.events.push({ type: 'filling', what, layers: s.layers });
  if (s.layers === RULES.most) s.events.push({ type: 'lot' });
}
function peckLands(s, x) {
  const off = Math.abs(s.x - x);
  if (off < RULES.peckWidth) { if (lose(s, s.deli.toothpick ? 1 : 2, 'pecked')) s.pecked++; } else {
    s.dodged++;
    if (off < RULES.nearMiss) { s.till += 5; earnDecoy(s, 0.5); s.events.push({ type: 'near', amount: 5 }); }
  }
}

// ---- Time passing ---------------------------------------------------------------------------------
export function step(s, dt) {
  if (s.phase !== 'run') return;
  s.time += dt;
  for (const k of ['stumble', 'mercy', 'decoy', 'wantJump']) if (s[k] > 0) s[k] = Math.max(0, s[k] - dt);

  const share = s.scene.endless ? (s.reels - 1) / 6 : s.z / s.end;
  s.v = speedAt(s, share) * (s.stumble > 0 ? 0.6 : 1);
  s.run += s.v * dt;
  s.x += clamp(s.to - s.x, -RULES.steer * dt, RULES.steer * dt);

  if (s.y > 0 || s.vy > 0) {
    s.vy -= RULES.gravity * dt; s.y += s.vy * dt;
    if (s.y <= 0) { s.y = 0; s.vy = 0; s.events.push({ type: 'land' }); if (s.wantJump) jump(s); }
  } else if (s.slide > 0) s.slide = Math.max(0, s.slide - dt);

  for (const b of s.bites) {
    b.t += dt;
    if (b.t < b.secs) continue;
    b.done = true;
    if (b.bird) {
      const amount = Math.round(18 * stackBonus(s.layers + 1));
      s.fed++; s.till += amount; earnDecoy(s, 2);
      s.events.push({ type: 'fed', amount });
    } else {
      const f = s.things.find((q) => q.id === b.to);
      if (f?.state === 'zombie') cure(s, f, b.early);
    }
  }
  s.bites = s.bites.filter((b) => !b.done);

  if (s.view === 'front') { closeUp(s, dt); return; }
  const from = s.z;
  s.z += s.v * dt;
  if (s.scene.endless && s.z > s.laid - 90) more(s);
  if (s.faces.length && s.z >= s.faces[0].z) {
    const f = s.faces.shift();
    s.face = { moves: f.moves, i: -1, t: 0, move: null, wait: 0.75, drops: [] };
    s.view = 'front'; s.strike = null;
    s.events.push({ type: 'turn', view: 'front' });
    return;
  }
  walk(s, dt);
  meet(s, from);
  if (s.phase === 'run') hunt(s, dt);
  if (s.phase === 'run' && s.z >= s.end) win(s);
}

function win(s) {
  const amount = s.layers * RULES.perLayer;
  s.till += amount; s.phase = 'won';
  s.events.push({ type: 'won', amount });
}

/** Zombies shamble towards the sandwich. Customers wander off the path. */
function walk(s, dt) {
  for (const f of s.things) {
    if (f.kind !== 'folk') continue;
    const d = f.z - s.z;
    if (f.state === 'cured') { f.t += dt; f.x += f.off * 2.2 * dt; continue; }
    if (f.dosed || d > 34 || d < 0) continue;
    const kind = FOLK[f.who];
    f.z -= kind.walk * dt;
    if (d > 3) f.x += clamp(s.x - f.x, -kind.lean * dt, kind.lean * dt);
  }
  if (s.things.length && s.things[0].z < s.z - 12) s.things = s.things.filter((t) => t.z > s.z - 10);
}

/** Everything he passed since the last step. */
function meet(s, from) {
  const grab = 0.72 + (s.deli.tongs ?? 0) * 0.55;
  for (const t of s.things) {
    if (t.done || t.z > s.z + 0.4) continue;
    const dx = Math.abs(t.x - s.x);
    if (t.kind === 'filling') {
      if (dx < grab && Math.abs(t.y - 0.5 - s.y) < 0.85 + (grab - 0.72)) { t.done = t.got = true; gain(s, t.what); } else if (t.z < s.z - 0.4) t.done = true;
      continue;
    }
    if (t.kind === 'folk') {
      if (t.z < s.z - 0.5) { t.done = true; continue; }
      if (t.state === 'zombie' && !t.dosed && dx < 0.42 + (FOLK[t.who].wide ?? 0.45) && s.y < 1.15) {
        t.done = true; t.ate = true; lose(s, 1, 'bitten');
      }
      continue;
    }
    if (t.kind === 'gate') {
      if (t.z > s.z) continue;
      t.done = true;
      if (panelAt(s, s.x) !== t.open) { t.burst = panelAt(s, s.x); lose(s, 2, 'gate'); } else s.events.push({ type: 'through' });
      continue;
    }
    const thing = THINGS[t.kind], long = thing.long ?? 0.3;
    if (t.z + long < s.z) { t.done = true; continue; }
    if (t.z > s.z || dx > thing.w / 2 + 0.28) continue;
    const safe = thing.how === 'over' ? s.y > RULES.clears - (thing.long ? 0.42 : 0) : thing.how === 'under' && s.slide > 0 && s.y < 0.3;
    if (!safe && s.mercy <= 0) { t.done = true; t.knocked = true; lose(s, 1, t.kind); }
  }
}

/** She strikes from behind: a shadow follows him, stops, and down she comes. */
function hunt(s, dt) {
  const k = s.strike;
  if (k) {
    k.t += dt;
    if (!k.locked) {
      k.x += clamp(s.x - k.x, -7 * dt, 7 * dt);
      if (k.t >= RULES.stalk) { k.locked = true; if (k.gate) k.x = panelX(s, panelAt(s, k.x)); s.events.push({ type: 'lock' }); }
    } else if (!k.landed && k.t >= RULES.stalk + RULES.lock) {
      k.landed = true;
      s.events.push({ type: 'peck', x: k.x, gate: !!k.gate });
      if (k.gate) {
        const p = panelAt(s, k.x);
        if (p === k.gate.timber) { k.gate.open = p; s.events.push({ type: 'smash' }); } else s.events.push({ type: 'clonk' });
      } else peckLands(s, k.x);
    } else if (k.landed && k.t >= RULES.stalk + RULES.lock + 0.55) s.strike = null;
    return;
  }
  // A gate always gets her attention, just in time.
  const gate = s.things.find((t) => t.kind === 'gate' && !t.done && t.open < 0 && !t.tried && t.z - s.z < s.v * (RULES.stalk + RULES.lock + 0.42));
  if (gate) { gate.tried = true; s.strike = { t: 0, x: s.x, gate }; s.events.push({ type: 'shadow', gate: true }); return; }
  if (!s.scene.peck || s.decoy > 0) return;
  s.nextPeck -= dt * (0.8 + s.layers * 0.05);
  if (s.nextPeck > 0) return;
  // Never while he has something else to get around.
  const land = s.z + s.v * (RULES.stalk + RULES.lock);
  const busy = s.things.some((t) => t.kind !== 'filling' && !t.done && t.state !== 'cured' && t.z > land - s.v * 0.55 && t.z < land + s.v * (t.kind === 'gate' ? 1.9 : 0.4)) || (s.faces[0] && s.faces[0].z < land + s.v * 0.6) || s.end < land;
  if (busy) return;
  s.nextPeck = s.scene.peck * (s.scene.endless ? Math.max(0.5, 1 - s.reels * 0.08) : 1);
  s.strike = { t: 0, x: s.x };
  s.events.push({ type: 'shadow' });
}

/** The camera has turned round. She has the screen to herself. */
function closeUp(s, dt) {
  const f = s.face;
  for (const d of f.drops) {
    d.t += dt;
    if (!d.done && d.t >= d.secs) { d.done = true; if (Math.abs(d.x - s.x) < 0.8 + (s.deli.tongs ?? 0) * 0.45) { d.got = true; gain(s, d.what); } }
  }
  if (f.wait > 0) { f.wait -= dt; return; }
  if (f.move) {
    const m = MOVES[f.move], before = f.t;
    f.t += dt;
    const now = (t) => before < t && f.t >= t;
    if (f.move === 'peck') {
      if (f.t < m.lock) f.x += clamp(s.x - f.x, -8 * dt, 8 * dt);
      if (now(m.lock)) s.events.push({ type: 'lock' });
      if (now(m.at)) { s.events.push({ type: 'peck', x: f.x }); peckLands(s, f.x); }
    } else if (f.move === 'wingLow' && now(m.at)) {
      s.events.push({ type: 'sweep' });
      if (s.y < RULES.clears) { if (lose(s, 1, 'wing')) s.pecked++; } else s.dodged++;
    } else if (f.move === 'wingHigh' && now(m.at)) {
      s.events.push({ type: 'sweep' });
      if (!(s.slide > 0 && s.y < 0.3)) { if (lose(s, 1, 'wing')) s.pecked++; } else s.dodged++;
    } else if (f.move === 'stomp') {
      if (now(m.at - 0.5)) s.events.push({ type: 'stomp' });
      if (now(m.at)) { if (s.y < RULES.clears - 0.1) { if (lose(s, 1, 'stomp')) s.pecked++; } else s.dodged++; }
    }
    if (s.phase !== 'run' || f.t < m.secs) return;
  }
  f.i++;
  if (f.i >= f.moves.length) {
    s.view = 'back'; s.face = null;
    if (s.scene.finale && !s.faces.length) { win(s); return; }
    s.nextPeck = Math.max(s.nextPeck, 3);
    s.events.push({ type: 'turn', view: 'back' });
    return;
  }
  f.move = f.moves[f.i]; f.t = 0; f.fed = false; f.x = s.x; f.side = side(s);
  // She shakes loose the odd filling, so standing still is a waste.
  if (f.move !== 'roar' && f.move !== 'gulp' && s.rng() < 0.75) f.drops.push({ what: FILLINGS[Math.floor(s.rng() * FILLINGS.length)], x: clamp(side(s) * (0.4 + s.rng() * 0.5) * s.half, -s.half + 0.5, s.half - 0.5), t: 0, secs: MOVES[f.move].secs * 0.98 });
  f.drops = f.drops.filter((d) => d.t < d.secs + 0.5);
  s.events.push({ type: 'move', move: f.move });
}

/** Maximum Daily Dose: cures everybody he can see up the path, and feeds her a
 *  double, so she forgets what she was doing. The scene still runs its length. */
export function legend(s) {
  if (s.phase !== 'run') return false;
  s.events.push({ type: 'legend' });
  for (const f of s.things) if (f.kind === 'folk' && f.state === 'zombie' && !f.done && f.z - s.z > -1 && f.z - s.z < 60) cure(s, f, false);
  s.mercy = Math.max(s.mercy, 1); // a moment to find his feet
  if (s.face) {
    if (s.face.move) { s.face.move = null; s.face.wait = 1.7; }
    s.bites.push({ what: 'egg', bird: true, t: 0, secs: 0.5 });
  } else {
    if (!s.strike?.gate) s.strike = null; // a gate still needs her beak
    s.nextPeck = Math.max(s.nextPeck, RULES.decoyTime);
  }
  return true;
}
