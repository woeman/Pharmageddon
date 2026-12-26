// Steep Dose. opts:
//   shift    0 to 9, or a street to close: 'stilt', 'gutter', 'mower', 'park' or 'drop'
//   manner   'plumber' (sprinklers, pools and washers), 'backyard' (clotheslines and
//            wheelie bins, and he wades in) or 'gunner' (sunscreen cannons)
//   from     how many lots have been up when we join him. Left out, 2
// The lots before he is seen are played too, by the same rules.
import { step, place, upgrade, sendLot, sendHero, slam, tapCone, tapBird, zombies } from '../../modes/tower/sim.js';
import { createPlumber } from '../players/tower.js';

export const loaded = () => window.towerGame;
export default async function play({ opts, until, wait, left, ready, rng, hand, $ }) {
  const page = window.towerGame, { view, legend, startShift, SHIFTS, closure, choose } = page, s = () => page.game;
  let shift = opts.shift ?? 9;
  const planFor = (n) => (typeof n === 'string' ? closure(n) : SHIFTS[n]);
  let decide;

  const quietly = {
    cone: (g, a) => tapCone(g, a.i), bird: (g, a) => tapBird(g, a.bird), slam: (g) => slam(g), hero: (g, a) => sendHero(g, a.x, a.y),
    place: (g, a) => place(g, a.i, a.kind), upgrade: (g, a) => upgrade(g, a.i, a.fork), lot: (g) => sendLot(g),
  };
  function begin(lots) {
    view.fetchStreet(planFor(shift).street);
    startShift(planFor(shift));
    decide = createPlumber({ manner: opts.manner, rng });
    const g = s();
    let next = 0;
    // Up to when the next lot has started to come round the first bend
    while (g.phase === 'hill' && g.time < 240 && !(g.lot >= lots && zombies(g).some((z) => z.y < 11.5))) {
      step(g, 1 / 20);
      for (const e of g.events.splice(0)) if (e.type === 'cure') legend.cure();
      if (g.time >= next) { const a = decide(g); if (a) quietly[a.do](g, a); next = g.time + (a ? 0.8 : 0.25); }
    }
  }

  const middle = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width * (0.5 + (rng() - 0.5) * 0.2), r.top + r.height * (0.5 + (rng() - 0.5) * 0.2)]; };
  const spot = (x, y) => { const p = view.spot(x, y); return [p.x + (rng() - 0.5) * 6, p.y + (rng() - 0.5) * 6]; };
  const press = async (sel, time = 0.28) => { const el = $(sel); if (!el || el.disabled) return false; await hand.tap(...middle(el), time); await wait(0.1); return true; };
  /** Taps a yard so that its tray comes up. */
  const open = async (i) => { const y = s().yards[i]; await hand.tap(...spot(y.x, y.y), 0.3); await wait(0.22); };
  const shut = () => { if ($('#tools [data-gear], #tools [data-up], #tools [data-back]')) choose(null); };
  const seen = {
    async cone(g, a) { const y = g.yards[a.i]; await hand.tap(...spot(y.x, y.y), 0.28); },
    async bird(g, a) { if (a.bird.state === 'perched') await hand.tap(...spot(a.bird.x, a.bird.y - 0.6), 0.28); },
    async slam() { await press('#pestle', 0.3); },
    async hero(g, a) { await hand.tap(...spot(a.x, a.y), 0.24); },
    async lot() { await press('#next', 0.35); },
    async place(g, a) {
      await open(a.i);
      const button = `[data-gear="${a.kind}"]`;
      await press(button);
      if (!g.yards[a.i].gear) await press(button, 0.05);
      shut();
    },
    async upgrade(g, a) {
      await open(a.i);
      const button = `[data-up="${a.fork ?? ''}"]`;
      await press(button);
      if (a.fork && $(button)) { await wait(0.2); await press(button, 0.05); }
      shut();
    },
  };

  begin(opts.from ?? 2);
  await wait(0.6);
  ready();
  for (;;) {
    const g = s();
    if (g.phase === 'hill') {
      if (left() < -15) return;
      if (legend.busy) { await wait(0.1); continue; }
      const on = zombies(g).filter((z) => z.y < 14);
      if (legend.full && (on.length > 11 || on.some((z) => z.y < 3.2) || (on.length > 6 && g.lot >= g.lots))) { await hand.tap(...middle($('#legend-go')), 0.4); await until(() => legend.busy, 0.4); continue; }
      const a = decide(g);
      if (a) { await seen[a.do](g, a); await wait(0.1 + rng() * 0.3); } else await wait(0.2);
      continue;
    }
    hand.hide();
    const won = g.phase === 'won';
    await wait(1.2);
    if (left() < 14) return;
    if (won && typeof shift === 'number') shift = (shift + 1) % SHIFTS.length;
    begin(2);
  }
}
