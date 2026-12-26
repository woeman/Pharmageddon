// Pop Goes the Blister. opts: session (1 to 8, the one to open on, with the samples
// he'd have taken by then), manner: 'blade' joins packs up in long curling swipes,
// 'quick' flicks each one as it comes
import { blisterAt, startSession } from '../../modes/swipe/sim.js';
import { RULES, SAMPLES, WORLD } from '../../modes/swipe/config.js';

export const loaded = () => window.swipeGame && document.getElementById('start');
const WISHES = ['hands', 'strength', 'bulk', 'golden', 'thumb', 'avo', 'floor', 'gloves', 'loyalty', 'restock'];

export default async function play({ opts, rng, until, wait, hand, left, ready, $ }) {
  const { swipeGame, swipeGame: { view, legend } } = window, g = () => swipeGame.game;
  const blade = opts.manner !== 'quick', now = () => window.watching.now;
  const px = (x, y) => { const k = innerHeight / WORLD.tall; return [innerWidth / 2 + x * k, y * k]; };
  const live = () => g().phase === 'session' && !legend.busy && !document.getElementById('panel').firstChild;

  async function open() {
    await wait(0.5);
    legend.fill(); // he has been saving it up
    (($('#start') ?? $('#again'))).click();
    const n = Math.max(1, Math.min(8, opts.session ?? 1)), s = g();
    if (n > 1) {
      // A later session, as if he had just come from the one before
      Object.assign(s, { session: n - 1, queue: [], folk: [], packs: [], events: [], till: 90 * n, charge: 0.6, interns: n > 6 ? [2, 5] : n > 3 ? [2] : [] });
      for (let i = 0; i < n - 1; i++) { const key = WISHES[i % 6]; if (s.samples[key] < SAMPLES[key].max) s.samples[key] += 1; }
      startSession(s);
    }
    await wait(0.1);
    ready();
  }

  // ---- Where things will be ---------------------------------------------------
  const ahead = (o, t, turn = 0) => ({ ...o, x: o.x + o.vx * t, y: o.y + o.vy * t + (RULES.gravity * t * t) / 2, a: (o.a ?? 0) + turn * t });
  const pack = (p, t) => ahead(p, t, p.va);
  /** The two ends of what is left in a pack, past the last blister. */
  function ends(p, over = 6) {
    const at = p.blisters.flatMap((full, i) => (full ? [blisterAt(p, i)] : [])), cos = Math.cos(p.a), sin = Math.sin(p.a);
    const along = at.map((b) => (b.x - p.x) * cos + (b.y - p.y) * sin), lo = Math.min(...along) - over, hi = Math.max(...along) + over;
    return [{ x: p.x + cos * lo, y: p.y + sin * lo }, { x: p.x + cos * hi, y: p.y + sin * hi }];
  }
  const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const ready4 = (p, t) => { const q = pack(p, t); return p.left && q.y < WORLD.hand - 4 && q.y > 14 && Math.abs(q.x) < g().width / 2 - 6; };
  /** Is a toad going to be on this line, `t` from now? */
  const toad = (points, t) => g().toads.some((o) => o.state === 'leap' && [0, 0.1, 0.2].some((more) => { const q = ahead(o, t + more); return points.some((p, i) => i && gap(q, points[i - 1], p) < 11); }));
  function gap(p, a, b) { const dx = b.x - a.x, dy = b.y - a.y, k = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(p.x - a.x - dx * k, p.y - a.y - dy * k); }

  /** A curve through some points, as `n` of them. */
  function curl(points, n) {
    const all = [points[0], ...points, points.at(-1)], out = [];
    for (let i = 0; i <= n; i++) {
      const u = (i / n) * (points.length - 1), k = Math.min(points.length - 2, Math.floor(u)), t = u - k, [a, b, c, d] = all.slice(k, k + 4);
      const mix = (v) => 0.5 * (2 * b[v] + (c[v] - a[v]) * t + (2 * a[v] - 5 * b[v] + 4 * c[v] - d[v]) * t * t + (3 * b[v] - a[v] - 3 * c[v] + d[v]) * t ** 3);
      out.push({ x: mix('x'), y: mix('y') });
    }
    return out;
  }
  let at = { x: 0, y: 80 };

  // A swipe is planned on the pack, so it turns and falls along with it
  const on = (p, q) => { const x = q.x - p.x, y = q.y - p.y, cos = Math.cos(p.a), sin = Math.sin(p.a); return { u: x * cos + y * sin, v: y * cos - x * sin }; };
  const off = ({ pack: p, u, v }, t = 0) => { const q = t ? pack(p, t) : p, cos = Math.cos(q.a), sin = Math.sin(q.a); return { x: q.x + u * cos - v * sin, y: q.y + u * sin + v * cos }; };

  /** The next swipe: a line of points, and how long it takes. */
  function plan() {
    const s = g(), lead = 0.09, across = blade ? 0.17 : 0.12, mid = lead + across / 2;
    const packs = s.packs.filter((p) => ready4(p, mid)).sort((a, b) => (b.med === 'resurrectalol') - (a.med === 'resurrectalol') || pack(b, mid).y - pack(a, mid).y - (a.left - b.left) * 6);
    for (const p of packs) {
      const now = pack(p, mid), slip = (rng() + rng() - 1) * 1.2, pin = (q, o) => ({ pack: o, ...on(pack(o, mid), q) });
      let [a, b] = ends(now, 5);
      if (far(at, b) < far(at, a)) [a, b] = [b, a];
      const line = [pin(a, p), pin(b, p)];
      for (const q of line) q.v += slip;
      let length = far(a, b);
      if (blade) {
        // Carry on through another one if it is within reach
        const next = packs.filter((q) => q !== p).map((o) => { let [c, d] = ends(pack(o, mid), 4); if (far(b, d) < far(b, c)) [c, d] = [d, c]; return { o, c, d, l: far(b, c) + far(c, d) }; }).sort((m, n) => m.l - n.l)[0];
        if (next && length + next.l < RULES.strokeLength - 14) { line.push(pin(next.c, next.o), pin(next.d, next.o)); length += next.l; } else {
          // or finish with a flourish, curling up and away
          const dx = (b.x - a.x) / length, dy = (b.y - a.y) / length, side = dx > 0 ? -1 : 1, r = Math.min(22, (RULES.strokeLength - length) / 3);
          line.push(pin({ x: b.x + dx * r * 0.8 - dy * side * r * -0.5, y: b.y + dy * r * 0.8 + dx * side * r * 0.5 }, p), pin({ x: b.x + dx * r + dy * side * r * -1.25, y: b.y + dy * r + dx * side * r * 1.25 }, p));
        }
      }
      if (toad(line.map((q) => off(q, mid)), lead) && rng() < 0.97) continue;
      return { line, time: across * (line.length > 2 ? 1.6 : 1) };
    }
    const bird = s.birds.find((o) => o.state === 'in' && Math.abs(o.x) < s.width / 2 - 8);
    if (bird) { const x = bird.x - bird.side * 6, line = [{ x: x - 14, y: bird.y + 10 }, { x, y: bird.y }, { x: x + 14, y: bird.y - 12 }]; if (!toad(line, lead)) return { line, time: 0.14 }; }
    return null;
  }

  /** One stroke, a point for every frame. */
  async function cut({ line, time }) {
    const path = (t = 0) => curl(line.map((q) => (q.pack ? off(q, t) : q)), 48);
    let p = path(0.09)[0];
    await hand.to(...px(p.x, p.y), 0.07);
    if (!live()) return;
    p = path()[0];
    hand.press(...px(p.x, p.y));
    const began = now();
    for (let k = 0; k < 1;) {
      k = Math.min(1, (now() - began + 0.016) / time);
      p = path()[Math.round(k * 48)];
      if (g().toads.some((o) => o.state === 'leap' && far(o, p) < 10) && rng() < 0.97) break; // pulls out in time
      await hand.to(...px(p.x, p.y), 0.001);
      if (!live()) break;
    }
    hand.lift();
    at = p;
  }

  async function session() {
    let quiet = 0;
    while (g().phase === 'session') {
      if (!live()) { await until(() => live() || g().phase !== 'session', 5); continue; }
      const s = g(), all = s.folk.filter((z) => z.kind === 'zombie' && !z.gone), front = Math.max(0, ...all.map((z) => z.y));
      if (left() < -14 || (left() < 0 && s.combo > 4 && now() - quiet < 0.5)) return false;
      if (legend.full && s.time > 7 && (all.length > 6 || front > 0.8 || all.some((z) => z.type === 'bodycorp'))) { hand.hide(); legend.use(); await until(() => !legend.busy, 6); await wait(0.4); continue; }
      const next = s.wash > 0 ? null : plan();
      if (!next) { await wait(0.04); continue; }
      const courses = s.courses;
      await cut(next);
      if (s.courses > courses) quiet = now();
      await wait((blade ? 0.05 : 0.02) + rng() * 0.07);
    }
    return true;
  }

  async function sample() {
    hand.hide();
    await until(() => $('[id^=take-]') || $('#more') || $('#again'), 4);
    const pick = (g().shelves < 4 && g().offer.includes('restock') ? 'restock' : WISHES.find((w) => g().offer.includes(w))), b = pick && $(`#take-${pick}`);
    if (!b) return false;
    await wait(0.7);
    const r = b.getBoundingClientRect();
    await hand.to(r.x + r.width / 2, r.y + r.height / 2, 0.35);
    await wait(0.15);
    b.click();
    hand.hide();
    return true;
  }

  await open();
  for (;;) {
    if (!await session()) return;
    hand.lift();
    if (g().phase === 'closed') { await wait(1); if (left() < 15) return; await until(() => $('#again'), 3); await open(); continue; }
    if (left() < 6) { await wait(0.6); return; }
    if (!await sample()) return;
  }
}
