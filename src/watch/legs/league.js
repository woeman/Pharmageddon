// Locum League. opts: night (2 to 12) to come in on, track (one of TRACKS in the game's
// config.js) for its lights, grade (0 to 2, and 2 has the biggest crowds), and manner: 'dancers' (hires anybody who can
// dance, and drops the pestle early) or 'scholars' (brains, and waits for a crowd).
import { createManager, seasonUpTo } from '../players/league.js';
import { canSlam } from '../../modes/league/sim.js';

const MANNERS = { dancers: { fond: 'dancer', crowd: 4 }, scholars: { fond: 'scholar', crowd: 6 } };

export const loaded = () => window.league;
export default async function play({ opts, until, wait, left, ready, rng, hand, $ }) {
  const { league } = window, { view, legend } = league, how = MANNERS[opts.manner] ?? MANNERS.dancers, manager = createManager(how);
  const night = opts.night ?? 8, run = seasonUpTo(night, { manager, rng, grade: opts.grade ?? 2 });
  if (opts.track) run.tracks[(night - 1) % run.tracks.length] = opts.track;
  for (let i = 0; i < run.cures; i++) legend.cure(); // the nights so far have filled the flask
  league.run = run;
  await view.ready;

  const middle = (el) => { const b = el.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; };
  /** The middle of everywhere on the floor that passes a test. */
  const seek = (test, step = 9) => { let x = 0, y = 0, n = 0; for (let py = 0; py < innerHeight; py += step) for (let px = 0; px < innerWidth; px += step) if (test(px, py)) { x += px; y += py; n++; } return n ? [x / n, y / n] : null; };
  const tile = (spot) => seek((x, y) => { const t = view.pickTile(x, y); return t && t.x === spot.x && t.y === spot.y; });
  const body = (u) => { const { x, y } = view.where(u); for (let d = 60; d < 160; d += 6) if (view.pickUnit(league.run.units, x, y + d) === u) return [x, y + d + 8]; return tile(u); };

  /** A few quick decisions, by hand. */
  async function team() {
    await wait(0.5);
    for (let k = 0; k < (opts.deals ?? 2); k++) {
      const d = manager.deal(league.run), person = d && document.querySelectorAll('#queue .person')[d.queue], to = d && tile(d.to ?? d.spot);
      if (!person || !to) break;
      await hand.drag([middle(person), to], 0.62);
      const yes = $('#do-over');
      if (d.to && yes) { await wait(0.45); await hand.tap(...middle(yes), 0.3); }
      await wait(0.3);
    }
    // Then whoever is furthest from the light gets moved into it
    for (let k = 0; k < 2; k++) {
      const free = (p) => !league.run.units.some((u) => u.x === p.x && u.y === p.y);
      const p = manager.places(league.run).filter((o) => o.gain > 0.3 && free(o)).sort((a, b) => b.gain - a.gain)[0], from = p && body(p.unit), to = p && tile(p);
      if (!from || !to) break;
      await hand.drag([from, to], 0.5);
      await wait(0.2);
    }
    await hand.tap(...middle($('#open')), 0.35);
    hand.hide();
  }

  for (let first = true; ; first = false) {
    league.planNight();
    if (first) { await wait(0.2); ready(); }
    await team();
    if (league.screen !== 'night') league.openNight();
    let cured = 0, shooed = false;
    while (league.game?.phase === 'night') {
      const { game } = league, about = game.crowd.filter((z) => !z.cured).length;
      if (legend.full && !legend.busy && (about >= 5 && game.beat > 20 || about >= 2 && game.beat > 42)) await legend.use();
      else if (canSlam(game) && (about >= how.crowd || (about >= 2 && game.beat > 32)) && !legend.busy) { await hand.tap(...middle($('#slam')), 0.3); await wait(0.3); hand.hide(); } else if (view.bird && !view.bird.gone && !shooed && view.bird.x > 0.8) {
        const at = seek((x, y) => view.onBird(x + 14, y));
        if (at) { shooed = true; await hand.tap(at[0] + 24, at[1], 0.22); await wait(0.25); hand.hide(); }
      }
      if (left() < -12 && game.cured[0] > cured) { await wait(0.8); return; }
      cured = game.cured[0];
      await wait(0.12);
    }
    await wait(1.25); // the floor cheers. After this comes the end screen
    if (left() < 22) return;
    await until(() => league.screen === 'menu', 4);
    await wait(1.1);
    if (league.run.over) return;
    if (league.run.offer) { league.prizeScreen(); await wait(1.2); $('#panel .choice').click(); await wait(0.1); }
  }
}
