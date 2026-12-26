// The pharmacist on the hill in Steep Dose, for watch me play. It only reads the game
// and says what it would do next, so a visible hand can do it.
import { upgrades, zombies, specs, height, priceOf } from '../../modes/tower/sim.js';
import { RULES } from '../../modes/tower/config.js';

// likes: how much each kind of gear takes his fancy. early: how readily he calls the
// next lot up. roams: how far down he goes to meet people. forks: how he finishes gear.
export const MANNERS = {
  plumber: { likes: { sprinkler: 1.2, washer: 1.25, pool: 1.4, tank: 1.2 }, early: 0.35, roams: 0.5, forks: ['soaker', 'lance', 'bubbles', 'header', 'spin', 'family', 'green'] },
  backyard: { likes: { clothesline: 2.4, bins: 2, cannon: 0.8 }, early: 0.5, roams: 0.9, forks: ['blast', 'spin', 'recycling', 'deep', 'overkill', 'reapply', 'header'] },
  gunner: { likes: { cannon: 1.9, washer: 1.4, tank: 1.6, sprinkler: 0.8 }, early: 0.45, roams: 0.7, forks: ['reapply', 'overkill', 'header', 'blast', 'towels', 'deep', 'green'] },
};

export function createPlumber({ manner, rng }) {
  const who = MANNERS[manner] ?? MANNERS.backyard, cover = {};
  /** How much road a kind of gear can reach from a yard. */
  function reaches(s, yard, kind) {
    const key = `${s.street.id}/${yard.i}/${kind}`;
    if (cover[key] === undefined) {
      const r = specs(kind).reach * (1 + RULES.outlook * height(yard.y));
      let n = 0;
      for (const route of s.street.routes) for (const p of route.path) if (Math.hypot(p[0] - yard.x, p[1] - yard.y) < r && p[1] < 14) n += 0.1 / s.street.routes.length;
      cover[key] = n;
    }
    return cover[key];
  }
  const force = (w) => (w.dose * (w.all ? 1.7 : w.splash ? 1.8 : 1)) / w.every;
  let sent = -9, called = 0;
  return (s) => {
    const zs = zombies(s), h = s.hero;
    const coned = s.yards.find((y) => y.gear?.coned); if (coned) return { do: 'cone', i: coned.i };
    const bird = s.birds.find((b) => b.state === 'perched'); if (bird) return { do: 'bird', bird };
    const near = zs.filter((z) => Math.hypot(z.x - h.x, z.y - h.y) < RULES.slam.reach).length;
    if (s.charge >= 1 && near >= 4) return { do: 'slam' };
    if (zs.length && s.time - sent > 2.2) {
      // With the pestle ready he looks for a crowd. Otherwise he minds whoever is furthest up.
      const crowd = (z) => zs.filter((o) => Math.hypot(z.x - o.x, z.y - o.y) < 1.7).length;
      const front = [...zs].sort((a, b) => a.y - b.y)[0], thick = [...zs].sort((a, b) => crowd(b) - crowd(a))[0];
      const to = s.charge >= 1 && crowd(thick) >= 4 && front.y > 3.5 ? thick : front.y < 5 || rng() > who.roams ? front : thick;
      if (Math.hypot(to.x - h.x, to.y - h.y) > (to === thick && s.charge >= 1 ? 1.1 : h.reach * 0.9)) { sent = s.time; return { do: 'hero', x: to.x, y: Math.max(2.2, to.y - 0.7) }; }
    }
    const placed = s.yards.filter((y) => y.gear), options = [];
    for (const kind of s.gear) for (const y of s.yards) {
      if (y.gear) continue;
      const w = specs(kind), road = reaches(s, y, kind), same = placed.filter((o) => o.gear.kind === kind).length;
      let worth;
      if (kind === 'pool' || kind === 'bins') worth = placed.length > 2 && same < (who.likes[kind] > 1 ? 2 : 1) ? road * 2.6 : 0;
      else if (kind === 'tank') worth = same < 2 ? placed.filter((o) => Math.hypot(o.x - y.x, o.y - y.y) < 2.4).length * 2.6 : 0;
      else worth = road * force(w) * (1 + RULES.pressure * (1 - height(y.y)));
      // A bit of everything looks better, and works better too
      worth *= (who.likes[kind] ?? 1) / (1 + same * 0.8);
      if (worth) options.push({ score: worth / w.cost, cost: priceOf(kind), act: { do: 'place', i: y.i, kind } });
    }
    for (const y of placed) for (const u of upgrades(y.gear)) {
      const w = specs(y.gear.kind, y.gear.level, y.gear.fork);
      const base = w.dose && w.every ? reaches(s, y, y.gear.kind) * force(w) : 3;
      options.push({ score: (base * (u.fork ? (who.forks.includes(u.fork) ? 0.95 : 0.4) : 0.8)) / u.cost, cost: u.cost, act: { do: 'upgrade', i: y.i, fork: u.fork } });
    }
    options.sort((a, b) => b.score - a.score);
    const can = options.filter((o) => o.cost <= s.favours);
    // Worth a short wait for the good one
    if (can.length && (can[0] === options[0] || can[0].score > options[0].score * 0.7 || s.favours > 14)) return can[rng() < 0.93 ? 0 : Math.floor(rng() * can.length)].act;
    if (s.lot < s.lots && (s.lot === 0 || (s.rest !== Infinity && s.time - called > 3 && (zs.length < 3 || rng() < who.early * 0.25)))) { called = s.time; return { do: 'lot' }; }
    return null;
  };
}
