// Herbs & Spite. opts:
//   night    0 to 9, or 10 and up for overtime
//   manner   'neighbours' (one of everything, side by side), 'lemons' (lemons and
//            thyme, loud) or 'wild' (lets the mint run and whips hats off)
//   from     how far into the night to walk in. Left out, he arrives in time for
//            the last rush, and dawn, to land near the end of the leg
// The part of the night before he is seen is played too, by the same rules.
import { step, plant, pull, golden, sendSione, tapCone, tapBird, tapCustomer } from '../../modes/garden/sim.js';
import { NIGHTS, overtime } from '../../modes/garden/config.js';
import { createGardener } from '../players/garden.js';

export const loaded = () => window.gardenGame;
export default async function play({ opts, until, wait, left, ready, rng, hand, $, each }) {
  const page = window.gardenGame, { view, legend, startNight } = page, s = () => page.game;
  const decide = createGardener({ manner: opts.manner, rng });
  let night = opts.night ?? 9;

  /** The same choices without the hand, for the part of the night before he is seen. */
  const quietly = {
    cone: (g, a) => tapCone(g, a.cone), bird: (g, a) => tapBird(g, a.bird), golden: (g) => golden(g), sione: (g, a) => sendSione(g, a.c),
    pull: (g, a) => pull(g, a.c, a.r), tip: (g, a) => tapCustomer(g, a.z), plant: (g, a) => plant(g, a.k, a.c, a.r),
  };
  const middle = (el) => { const b = el.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; };
  const cell = (c, r) => { const p = view.spot(c, r); return [p.x + (rng() - 0.5) * 8, p.y + (rng() - 0.5) * 6]; };
  const seen = {
    async cone(g, a) { if (g.cones.includes(a.cone)) await hand.tap(...cell(a.cone.c, a.cone.r), 0.28); },
    async bird(g, a) { if (a.bird.state === 'perched') await hand.tap(...cell(a.bird.x, a.bird.y), 0.28); },
    async golden() { await hand.tap(...middle($('#golden')), 0.35); },
    async sione(g, a) { await hand.tap(...middle($('#sione')), 0.35); await wait(0.12); await hand.tap(...cell(a.c, 3), 0.35); },
    async pull(g, a) { await hand.tap(...cell(a.c, a.r), 0.26); },
    async tip(g, a) { const p = () => view.spot(a.z.x, a.z.y - 0.4); await hand.to(p().x, p().y + 20, 0.22); if (!a.z.tipped && a.z.kind === 'customer' && a.z.y < 5.4) await hand.tap(p().x, p().y, 0); },
    async plant(g, a) {
      const from = middle($(`[data-pick="${a.k}"]`)), to = cell(a.c, a.r);
      if (rng() < 0.65) await hand.drag([from, to], 0.34 + rng() * 0.12);
      else { await hand.tap(...from, 0.26); await wait(0.06); await hand.tap(...to, 0.3); }
    },
  };

  function begin(from) {
    startNight(night);
    const g = s();
    let next = 0.5;
    while (g.time < from && g.phase === 'night') {
      step(g, 1 / 30);
      for (const e of g.events.splice(0)) if (e.type === 'cure') legend.cure();
      if (g.time >= next) { next = g.time + 0.5 + rng() * 0.5; const a = decide(g); if (a) quietly[a.do](g, a); }
    }
  }
  const lasts = (n) => (NIGHTS[n] ?? overtime(n - NIGHTS.length)).over + (n > 15 ? 38 : 27);
  begin(opts.from ?? Math.max(28, lasts(night) - (Number(new URLSearchParams(location.search).get('secs')) || 60)));
  await wait(0.5);
  ready();

  // The super move, saved for the last rush
  each(() => { const g = s(), on = g.folk.filter((z) => z.kind === 'zombie' && z.y > -0.8); if (g.phase === 'night' && legend.full && !legend.busy && on.length >= (g.time > g.rushAt + 8 ? 3 : g.time > g.rushAt + 3 ? 6 : 99)) { legend.use(); } });
  for (;;) {
    const g = s();
    if (g.phase === 'night') {
      if (left() < -15) return;
      const a = legend.busy ? null : decide(g);
      if (a) { await seen[a.do](g, a); await wait(0.08 + rng() * 0.22); } else await wait(0.2);
      continue;
    }
    hand.hide();
    const won = g.phase === 'won';
    await wait(1);
    if (left() < 12) return;
    if (won) night += 1;
    begin(Math.max(18, lasts(night) - left()));
    await until(() => s().phase === 'night', 2);
  }
}
