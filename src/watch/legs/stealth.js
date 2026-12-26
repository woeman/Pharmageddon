// Exact Change. opts: night (0 to 9, 10 and up are late nights), manner: 'ghost' (keeps to
// the dark), 'showy' (poses, and coins thrown about) or 'brazen' (walks straight through),
// and nights, to say which ones follow if there is time for more.
import { MANNERS, createPlayer } from '../players/stealth.js';
import { FOLK, money } from '../../modes/stealth/config.js';

export const loaded = () => window.exact;
export default async function play({ opts, each, until, wait, left, ready, rng, hand, $ }) {
  const { exact } = window, { view, legend } = exact, g = () => exact.game, nights = opts.nights ?? [opts.night ?? 2, 7, 3, 5];
  let me = null, busy = false, game = null;

  /** Where a place on the floor is on the screen. The page only knows it the other way round. */
  const onScreen = (x, y) => { const a = view.spot(0, 0), b = view.spot(100, 0), c = view.spot(0, 100); return [((x - a.x) / (b.x - a.x)) * 100, ((y - a.y) / (c.y - a.y)) * 100]; };
  /** Picks the coin out of the row, then taps where it should land. Time crawls while he aims. */
  async function toss(d, x, y) {
    busy = true; view.stick = null;
    const coin = [...document.querySelectorAll('#coins .coin')].find((b) => b.getAttribute('aria-label').startsWith(`Throw ${money(d)},`));
    if (coin) {
      const box = coin.getBoundingClientRect();
      await hand.to(box.left + box.width / 2, box.top + box.height / 2, 0.22);
      coin.click();
      await wait(0.08);
      const at = onScreen(x, y);
      await hand.tap(Math.max(8, Math.min(innerWidth - 8, at[0])), Math.max(8, Math.min(innerHeight - 8, at[1])), 0.34);
      await wait(0.2);
    }
    hand.hide(); busy = false;
  }
  // He steers with the page's own stick, which is out of sight
  each((dt) => {
    if (!game || g() !== game || busy || legend.busy || game.phase !== 'sneaking') return;
    const go = me(dt);
    view.stick = busy ? null : { x: -900, y: -900, dx: go.x, dy: go.y, r: 58 };
  });
  each(() => {
    if (!game || busy || !legend.full || legend.busy || game.phase !== 'sneaking' || game.counting) return;
    const near = game.folk.filter((z) => z.type !== 'camera' && z.state !== 'cured' && Math.hypot(z.x - game.hero.x, z.y - game.hero.y) < 5.5);
    if (near.length >= 3 || (near.length >= 2 && game.time > 14) || near.some((z) => z.state === 'chase' && FOLK[z.type].doses === undefined && game.time > 8)) legend.use();
  });

  const start = async (i) => { game = null; await exact.start(i); game = g(); me = createPlayer(game, MANNERS[opts.manner] ?? MANNERS.showy, rng, toss); };
  let k = 0;
  await start(nights[0]);
  await wait(0.15);
  ready();
  for (;;) {
    const cures = () => game.cures;
    let had = cures();
    await until(() => { if (left() < -8 && !game.counting && cures() > had) return true; had = cures(); return game.phase !== 'sneaking' || left() < -20; }, 400);
    const won = game.phase === 'won', lost = game.phase === 'lost';
    if (!won && !lost) return void await wait(0.9);
    await wait(won ? 0.6 : 1.3); // before the end screen
    if (left() < 14) return;
    await start(nights[(won ? ++k : k) % nights.length]);
  }
}
