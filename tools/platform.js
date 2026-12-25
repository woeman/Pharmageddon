// Climbs every sheet of A Bridge Too Pharm with a pretend player, to check that
// each can be finished and how hard it is.
// Usage: node tools/platform.js [climbs] [sheet id, or v and a number for a variation]
//        node tools/platform.js tapes   finds a perfect climb of each sheet for the tests
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SHEETS, variation } from '../src/modes/platform/config.js';
import { createSheet, step } from '../src/modes/platform/sim.js';
import { seeded } from '../src/town/layout.js';

const DT = 1 / 60, HOLD = 9;
const ACTS = [];
for (const x of [-1, 0, 1]) ACTS.push({ x, jump: false, slam: false }, { x, jump: true, slam: false }, { x, jump: false, slam: true });

const each = (list) => list.map((o) => ({ ...o }));
/** A copy of a climb in progress, to try things out on. */
export function copy(s) {
  return {
    ...s, events: [], tiles: s.tiles.slice(), rubbed: s.rubbed.slice(), inked: s.inked.slice(),
    folk: each(s.folk), scripts: each(s.scripts), flasks: each(s.flasks), lifts: each(s.lifts), rubbers: each(s.rubbers), waves: each(s.waves),
    hero: { ...s.hero }, boss: s.boss && { ...s.boss },
  };
}

/** A queue that hands back whatever has the lowest score. */
function queue() {
  const heap = [];
  const swap = (a, b) => { const t = heap[a]; heap[a] = heap[b]; heap[b] = t; };
  return {
    get size() { return heap.length; },
    push(node) {
      heap.push(node);
      for (let i = heap.length - 1; i > 0;) { const p = (i - 1) >> 1; if (heap[p].f <= heap[i].f) break; swap(p, i); i = p; }
    },
    pop() {
      const top = heap[0], last = heap.pop();
      if (!heap.length) return top;
      heap[0] = last;
      for (let i = 0; ;) {
        let a = 2 * i + 1;
        if (a >= heap.length) break;
        if (a + 1 < heap.length && heap[a + 1].f < heap[a].f) a++;
        if (heap[i].f <= heap[a].f) break;
        swap(i, a); i = a;
      }
      return top;
    },
  };
}

/** Look ahead for buttons that reach `goal` without losing a clip. `aim` is where it is, to look that way first. */
export function plan(from, goal, aim, limit = 20000) {
  const timed = Boolean(from.plan.cranes || from.plan.rubbers || from.plan.boss || from.lifts.length), open = queue(), seen = new Set();
  const key = (s) => {
    const h = s.hero;
    return [Math.round(h.x * 2), Math.round(h.y * 2), h.ground ? 1 : 0, Math.round(h.vy / 6), Math.sign(Math.round(h.vx / 3)), h.slam, h.rebound > 0 ? 1 : 0, h.held ? 1 : 0, timed ? Math.round(s.time / 0.45) : s.cures].join();
  };
  open.push({ s: from, f: 0, g: 0 });
  for (let n = 0; open.size && n < limit; n++) {
    const at = open.pop(), h = at.s.hero;
    for (const a of ACTS) {
      if ((a.slam && (h.slam || h.heldSlam)) || (h.slam && a.jump)) continue;
      const s = copy(at.s);
      let k = 0, bad = false, won = false;
      while (k < HOLD && !bad && !won) { step(s, DT, a); k++; bad = s.clips < from.clips || s.phase === 'lost'; won = !bad && goal(s); }
      if (bad) continue;
      const node = { s, g: at.g + k * DT, from: at, act: { ...a, n: k } };
      if (won) { const acts = []; for (let q = node; q.act; q = q.from) acts.push(q.act); return acts.reverse(); }
      const seenAs = key(s);
      if (seen.has(seenAs)) continue;
      seen.add(seenAs);
      node.f = node.g * 3 + Math.abs(s.hero.x - aim.x) * 0.72 + Math.abs(s.hero.y - aim.y) * 1.44;
      open.push(node);
    }
  }
  return null;
}

/** Standing somewhere that isn't about to be rubbed out. */
const settled = (s) => s.phase === 'signed' || !s.rubbers.length || (s.hero.ground && !s.rubbers.some((r) => r.on && Math.abs(r.y - s.hero.y) < 1 && Math.abs(r.x - s.hero.x) < 4.5));

/** What to do next: the nearest person or script, then the boss, then the way out. */
function nextJob(s, skip) {
  const h = s.hero, far = (j) => Math.abs(j.y - h.y) * 2 + Math.abs(j.x - h.x);
  const list = [
    ...s.folk.filter((z) => !z.cured).map((z) => ({ id: `z${z.id}`, x: z.x, y: z.y, done: (q) => q.folk.find((o) => o.id === z.id)?.cured })),
    ...s.scripts.map((p, i) => ({ id: `s${i}`, x: p.x, y: p.y + 0.7, got: p.got, done: (q) => q.scripts[i].got })).filter((p) => !p.got),
  ].filter((j) => !skip.has(j.id)).sort((a, b) => far(a) - far(b));
  if (list.length) return list[0];
  if (s.boss?.doses) { const left = s.boss.doses; return { id: 'boss', x: s.boss.x, y: s.boss.y, last: true, done: (q) => q.boss.doses < left }; }
  return { id: 'exit', x: s.exit.x, y: s.exit.y, last: true, done: (q) => q.phase === 'signed' };
}

/** Climb a sheet. `slip` is how many ticks the thumbs are out by, on average, and
 *  `lapse` is how often they do the wrong thing altogether. */
export function climb(sheet, { slip = 0, lapse = 0, seed = 1, limit = 300, options = {} } = {}) {
  const s = createSheet(sheet, options), rng = seeded(seed), tape = [], skip = new Set(), idle = { x: 0, jump: false, slam: false };
  const press = (a) => { for (let k = 0; k < a.n && s.phase === 'climbing'; k++) step(s, DT, a); s.events.length = 0; tape.push(a); };
  let stuck = 0;
  while (s.phase === 'climbing' && s.time < limit) {
    if (s.turning > 0 || s.hero.winch > 0 || s.hero.stun > 0) { press({ ...idle, n: 6 }); continue; }
    const job = nextJob(s, skip), acts = plan(s, (q) => job.done(q) && settled(q), job, job.last ? 40000 : 9000);
    if (!acts) {
      if (job.last && ++stuck > 2) break;
      if (!job.last) skip.add(job.id);
      press({ ...idle, n: 20 });
      continue;
    }
    if (!job.last) skip.clear();
    const clips = s.clips, ghost = copy(s);
    for (const act of acts) {
      const out = slip ? Math.round((rng() + rng() - 1) * slip * 2) : 0, wrong = rng() < lapse;
      for (let k = 0; k < act.n; k++) step(ghost, DT, act);
      press({ ...act, n: Math.max(1, act.n + out), ...(wrong ? { jump: false, x: 0 } : {}) });
      if (s.phase !== 'climbing' || s.clips < clips) break;
      // Not where they meant to be, so think again.
      if (Math.hypot(s.hero.x - ghost.hero.x, s.hero.y - ghost.hero.y) > 0.9) break;
    }
  }
  return { s, tape };
}

export const SKILLS = { new: { slip: 3.2, lapse: 0.07 }, fair: { slip: 1.8, lapse: 0.03 }, sharp: { slip: 0.7, lapse: 0.005 } };

/** Buttons as text: which way, j or s for jump or slam, and how many ticks. */
export const pack = (tape) => tape.map((a) => `${'<.>'[a.x + 1]}${a.jump ? 'j' : a.slam ? 's' : ''}${a.n}`).join(' ');
export const unpack = (text) => text.split(' ').map((t) => ({ x: '<.>'.indexOf(t[0]) - 1, jump: t[1] === 'j', slam: t[1] === 's', n: Number(t.replace(/^\D+/, '')) }));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === 'tapes') {
    const out = {};
    for (const sheet of SHEETS) {
      const { s, tape } = climb(sheet);
      console.log(`${sheet.id.padEnd(5)}${s.phase} in ${s.time.toFixed(1)}s, cured ${s.cures}/${s.total}, scripts ${s.scripts.filter((p) => p.got).length}/3, clips lost ${s.maxClips - s.clips}`);
      out[sheet.id] = pack(tape);
    }
    writeFileSync(new URL('../tests/platform-tapes.json', import.meta.url), `${JSON.stringify(out, null, 1)}\n`);
  } else {
    const climbs = Number(process.argv[2]) || 6, only = process.argv[3];
    const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
    const sheets = only?.startsWith('v') ? [variation(Number(only.slice(1)) - 1)] : SHEETS.filter((p) => !only || p.id === only);
    for (const sheet of sheets) for (const [name, skill] of Object.entries(SKILLS)) {
      const runs = Array.from({ length: climbs }, (_, i) => climb(sheet, { ...skill, seed: i * 31 + 7 }).s);
      console.log(`${sheet.id.padEnd(5)}${name.padEnd(6)} finished ${Math.round((runs.filter((s) => s.phase === 'signed').length / climbs) * 100)}%  ${Math.round(mean(runs.map((s) => s.time)))}s  $${Math.round(mean(runs.map((s) => s.takings)))}  cured ${mean(runs.map((s) => s.cures)).toFixed(1)}/${runs[0].total}  scripts ${mean(runs.map((s) => s.scripts.filter((p) => p.got).length)).toFixed(1)}  falls ${mean(runs.map((s) => s.falls)).toFixed(1)}  grabs ${mean(runs.map((s) => s.bumps)).toFixed(1)}`);
    }
  }
}
