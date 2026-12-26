// Take Two and Fling. opts: level (0 to 11, the first boat), boats ([...] the ones to
// play in order, instead of just going up from there), manner: 'high' for long
// lobs that hang over the river, 'flat' for hard throws straight at the boat
import { LEVELS, MEDICINES, RULES } from '../../modes/fling/config.js';
import { canLaunch, maxSpeed, patients } from '../../modes/fling/sim.js';
import { PRACTISED } from '../players/fling.js';

export const loaded = () => window.fling;
const $ = (s) => document.querySelector(s);

/** The launch that goes through a place after `t` seconds. */
const lob = ({ x, y }, t) => ({ vx: (x - RULES.launch.x) / t, vy: (y - RULES.launch.y + (RULES.gravity * t * t) / 2) / t });

export default async function play({ opts, rng, until, wait, hand, left, ready }) {
  const { fling, fling: { legend } } = window, g = () => fling.game;
  const manner = opts.manner === 'flat' ? 'flat' : 'high';
  const boats = opts.boats ?? LEVELS.map((_, i) => i).slice(opts.level ?? 0);
  if (opts.fresh !== false) legend.fill(); // he has been saving it up

  /** What to throw next: { vx, vy, tapAt }. A throw he has practised if the boat looks as it should, or one worked out on the spot. */
  function plan(i, learnt) {
    const s = g(), known = learnt[s.flings];
    if (known && !s.missed) return { vx: known[0], vy: known[1], tapAt: known[2] };
    const med = s.tray[0], m = MEDICINES[med], people = patients(s);
    for (let tries = 0; tries < 60; tries++) {
      const who = people[Math.floor(rng() * people.length)], at = who.body.getPosition(), to = { x: at.x + (rng() - 0.5) * 0.3, y: at.y };
      const t = manner === 'high' ? 1.45 + rng() * 0.7 : 0.9 + rng() * 0.4;
      let tapAt = 0;
      if (m.shower) { to.y += 1.7 + rng() * 0.6; tapAt = t; } else if (med === 'shufflease' && rng() < 0.6) {
        const b = s.boats.reduce((a, c) => (Math.abs(c.x - to.x) < Math.abs(a.x - to.x) ? c : a));
        to.x = b.x + (to.x < b.x ? -1 : 1) * (b.w / 2 + 0.4); to.y = 0;
      } else if (m.foam && rng() < 0.6) tapAt = t * 0.95;
      const v = lob(to, t);
      if (Math.hypot(v.vx, v.vy) < maxSpeed(s)) return { ...v, tapAt };
    }
    return { vx: 4, vy: 4, tapAt: 0 };
  }

  /** Pull back, find the line, let go. */
  async function pull({ vx, vy }) {
    const s = g(), reach = Math.min(190, Math.min(innerWidth, innerHeight) * 0.44), k = reach / maxSpeed(s);
    // From wherever leaves room to pull: a throw down the cliff is pulled upwards
    const from = { x: innerWidth * (0.42 + rng() * 0.06), y: innerHeight * (vy < 0 ? 0.62 : 0.44) + (rng() - 0.5) * 30 };
    const at = (a, b) => [from.x - a * k, from.y + b * k];
    await hand.to(from.x, from.y, 0.32);
    if (!canLaunch(g()) || g() !== s) return false;
    hand.press(from.x, from.y);
    await hand.to(...at(vx * 0.72, vy * 0.62 - 0.6), 0.34);
    await hand.to(...at(vx * 1.05 + 0.2, vy * 1.07 + 0.35), 0.24);
    await hand.to(...at(vx, vy), 0.2);
    await wait(0.16 + rng() * 0.18);
    hand.lift();
    return true;
  }

  async function boat(i) {
    fling.play(i);
    ready();
    const learnt = PRACTISED[LEVELS[i].id]?.[manner] ?? [];
    await wait(0.75);
    const s = g();
    let before = 0;
    while (g() === s && s.phase === 'play') {
      if (legend.full && !legend.busy && s.flings && (patients(s).length > 1 || s.tray.length < 2 || patients(s)[0].z.type === 'bodycorp')) { hand.hide(); legend.use(); await until(() => !legend.busy, 6); await wait(0.7); continue; }
      before = s.cures;
      const go = plan(i, learnt);
      if (!await pull(go)) { await until(() => canLaunch(s) || s.phase !== 'play', 8); continue; }
      if (go.tapAt) {
        await until(() => !s.tablet || s.tablet.age > go.tapAt - 0.17, 6);
        if (s.tablet && !legend.busy) { const at = { x: innerWidth * 0.5, y: innerHeight * 0.52 }; await hand.tap(at.x, at.y, 0.1); }
      }
      hand.hide();
      // Watch it work, but don't stand about once it has
      await until(() => s.phase !== 'play' || (!s.tablet && s.foam.length < 9 && !s.things.some((t) => t.fuse !== null)), 9);
      if (s.cures === before) s.missed = true;
    }
    hand.hide();
    return s.phase === 'won';
  }

  for (let n = 0; ; n++) {
    const won = await boat(boats[n % boats.length]);
    await wait(won ? 1.35 : 0.7); // the cheer, but not the results
    if (left() < (won ? 4 : -4)) return;
    if (!won) n -= 1;
  }
}
