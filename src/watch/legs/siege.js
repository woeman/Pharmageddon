// Last Counter Standing. opts: shift (1 to 8, the one to open on. He starts a later
// one with what he'd have bought by then), manner: 'steady' takes them
// as they come, 'crowd' lets the street fill up and then clears the lot
import { startShift, upgradeBlock } from '../../modes/siege/sim.js';
import { ZOMBIES } from '../../shared/zombies.js';

export const loaded = () => window.siege && document.getElementById('start');
/** What he usually has by each shift. */
const KIT = [{}, {}, {}, { splash: 1 }, { splash: 1, pestle: 1 }, { splash: 1, pestle: 2, loyalty: 1 }, { strength: 1, splash: 1, pestle: 2, loyalty: 2 }, { strength: 1, splash: 2, training: 1, pestle: 3, loyalty: 2 }, { strength: 2, splash: 2, training: 2, pestle: 3, loyalty: 3 }];
const WISHES = ['strength', 'splash', 'pestle', 'training', 'loyalty'];

export default async function play({ opts, rng, each, until, wait, hand, left, ready, $ }) {
  const { siege, siege: { view, legend } } = window, g = () => siege.game;
  const crowd = opts.manner === 'crowd';
  const live = () => g().phase === 'shift' && !legend.busy && !document.getElementById('panel').firstChild;

  async function open() {
    await wait(0.5);
    legend.fill(); // he has been saving it up
    (($('#start') ?? $('#again'))).click();
    const n = Math.max(1, Math.min(8, opts.shift ?? 1)), s = g();
    if (n > 1) {
      // A later shift, as if he had just come from the one before
      Object.assign(s, { shift: n - 1, queue: [], folk: [], events: [], till: 60 * n, charge: 0.7, interns: n > 6 ? [1, 2] : n > 3 ? [1] : [] });
      Object.assign(s.upgrades, KIT[n]);
      startShift(s);
    }
    await wait(0.1);
    ready();
  }

  const zombies = () => g().folk.filter((z) => z.kind === 'zombie' && !z.gone && z.y > 0.02);
  /** Who to dose next. */
  function choose() {
    const all = zombies().sort((a, b) => b.y - a.y), near = all[0];
    if (!near) return g().folk.find((p) => p.kind === 'customer' && !p.upsold && !ZOMBIES[p.type].joins && p.y < 0.85);
    // Now and then a sale, when nobody is close
    if (near.y < 0.42 && rng() < 0.16) { const c = g().folk.find((p) => p.kind === 'customer' && !p.upsold && !ZOMBIES[p.type].joins && p.y < 0.8); if (c) return c; }
    if (!crowd || near.y > 0.66) return rng() < 0.9 ? near : all[Math.min(all.length - 1, 1 + Math.floor(rng() * 3))];
    // Whoever has the most company, so the mist goes further
    const company = (z) => all.filter((o) => o !== z && Math.hypot((o.x - z.x) * 0.6, o.y - z.y) < 0.2).length;
    return all.reduce((a, b) => (company(b) + b.y * 3 > company(a) + a.y * 3 ? b : a));
  }
  /** Where they will be in a moment, a little off the middle, as a hand is. */
  function aim(p, soon) {
    const speed = p.kind === 'zombie' ? p.speed : 0.42, at = view.spot({ ...p, y: Math.min(0.98, p.y + speed * soon) });
    return [at.x + (rng() - 0.5) * at.h * 0.18, at.y - at.h * (0.5 + (rng() - 0.5) * 0.2)];
  }

  let last = null, clearing = false;
  async function shift() {
    while (g().phase === 'shift') {
      if (!live()) { await until(() => live() || g().phase !== 'shift', 5); continue; }
      if (left() < -14 || (left() < 0 && last === 'big' && zombies().length < 4)) return false;
      const all = zombies(), front = Math.max(0, ...all.map((z) => z.y)), boss = all.some((z) => ZOMBIES[z.type].boss);
      if (legend.full && (all.length > (crowd ? 8 : 6) || (boss && all.length > 3) || front > 0.86)) {
        hand.hide(); legend.use(); last = 'big';
        await until(() => !legend.busy, 6); await wait(0.5);
        continue;
      }
      if (g().charge >= 1 && (all.length > (crowd ? 7 : 5) || front > 0.75)) {
        const b = $('#slam').getBoundingClientRect();
        await hand.tap(b.x + b.width / 2, b.y + b.height / 2, 0.22); last = 'big';
        await wait(0.25);
        continue;
      }
      // Easy does it until there are enough of them to be worth his while
      if (all.length < 2 || front < 0.3) clearing = false;
      if (all.length > (crowd ? 8 : 3) || front > (crowd ? 0.7 : 0.55) || (!g().queue.length && all.length < 4)) clearing = true;
      if (!clearing) await wait(crowd ? 0.75 : 0.4);
      const who = clearing || !crowd || front > 0.36 ? choose() : g().folk.find((p) => p.kind === 'customer' && !p.upsold && !ZOMBIES[p.type].joins && p.y < 0.8);
      if (!who) { await wait(0.1); continue; }
      // A short hop is a quick one
      const to = aim(who, 0.16), s = 0.09 + rng() * 0.06;
      await hand.tap(...to, s);
      // Somebody tough gets the next few without moving
      for (let n = 0; n < 5 && clearing && live() && who.kind === 'zombie' && !who.gone && who.doses > 0 && zombies().every((z) => z.y < who.y + 0.15); n++) { await wait(0.05 + rng() * 0.04); if (who.kind === 'zombie') await hand.tap(...aim(who, 0.1), 0.05); }
      last = 'tap';
    }
    return true;
  }

  /** In and out of the shop: one or two things, and on. */
  async function shop() {
    hand.hide();
    await until(() => $('#next') || $('#more') || $('#again'), 4);
    if ($('#more')) return false;
    if (!$('#next')) return false;
    await wait(0.75);
    for (let n = 0; n < 2; n++) {
      const want = g().shelves < 4 && !upgradeBlock(g(), 'restock') ? 'restock' : WISHES.filter((k) => !upgradeBlock(g(), k)).sort((a, b) => g().upgrades[a] - g().upgrades[b])[0];
      const b = want && $(`#buy-${want}`);
      if (!b || b.disabled) break;
      b.scrollIntoView({ block: 'nearest' });
      const r = b.getBoundingClientRect();
      await hand.to(r.x + r.width / 2, r.y + r.height / 2, 0.25);
      b.click();
      await wait(0.4);
    }
    $('#next').click();
    hand.hide();
    return true;
  }

  await open();
  for (;;) {
    const done = await shift();
    if (!done) return;
    if (g().phase === 'closed') {
      await wait(1);
      if (left() < 15) return;
      await until(() => $('#again'), 3); await open(); continue;
    }
    if (left() < 6) { await wait(0.45); return; } // the street is clear: a good place to stop
    if (!await shop()) return;
  }
}
