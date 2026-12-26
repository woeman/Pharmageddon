// Bitter Pill. opts:
//   shift    0 to 11, or 12 and up for late nights
//   manner   'showy' (long chains and strong pills), 'tidy' (whoever is nearest the
//            door) or 'bowler' (leans left and rolls the bottles down the steps)
//   from     how many moves in he is when we join him. Left out, 5
import { swipe } from '../../modes/match/sim.js';
import { createDispenser } from '../players/match.js';

export const loaded = () => window.matchGame;
export default async function play({ opts, until, wait, left, ready, rng, hand, $ }) {
  const page = window.matchGame, { view, legend, startShift } = page, g = () => page.game;
  const me = createDispenser({ manner: opts.manner, rng });
  let shift = opts.shift ?? 11;

  function begin(moves) {
    startShift(shift);
    for (let i = 0; i < moves && g().phase === 'open'; i++) { const m = me.swipe(g()); for (const b of swipe(g(), m.a, m.way)) if (b.type === 'clear') b.cured.forEach(() => legend.cure()); }
    view.reset(g());
  }
  const middle = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const cell = (i) => { const { left: x, top: y, cell: c } = view.board; return [x + (i % g().cols + 0.5 + (rng() - 0.5) * 0.24) * c, y + (Math.floor(i / g().cols) + 0.5 + (rng() - 0.5) * 0.24) * c]; };
  const WAYS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };

  begin(opts.from ?? 5);
  await wait(0.5);
  ready();
  for (;;) {
    if (g().phase === 'open') {
      if (left() < -14) return;
      if (!page.ready || legend.busy) { if (left() < 0 && g().combo > 3 && !page.beats) return; await wait(0.05); continue; }
      const front = Math.max(-1, ...g().folk.map((z) => z.pos));
      if (legend.full && (g().folk.length > 1 || front > 3 || left() < 15)) { await hand.tap(...middle($('#legend-go')), 0.45); await until(() => legend.busy, 0.4); await until(() => !legend.busy, 4); continue; }
      const pill = me.pestle(g());
      if (pill !== null) { await hand.tap(...middle($('#pestle')), 0.4); await wait(0.25); await hand.tap(...cell(pill), 0.4); await wait(0.3); continue; }
      const m = me.swipe(g()), [x, y] = cell(m.a), [dx, dy] = WAYS[m.way], far = view.board.cell * 0.95;
      await hand.to(x, y, 0.24 + rng() * 0.14);
      await wait(rng() * 0.25);
      hand.press(x, y);
      await hand.to(x + dx * far, y + dy * far, 0.2);
      hand.lift();
      await until(() => !page.ready, 0.3);
      continue;
    }
    hand.hide();
    const won = g().phase === 'won';
    await until(() => !page.beats, 4);
    await wait(1.6);
    if (left() < 14) return;
    if (won) shift += 1;
    begin(3);
  }
}
