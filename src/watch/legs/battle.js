// Pecking Order. opts:
//   rivals   who to fight, in order: bulk, wellness, app, night, heritage, franchise
//   pets     who leads and who is on call, like ['repeat', 'platypus']
//   manner   'sharp' (reads them, taps cleanly), 'hothead' (shouts first, swaps in
//            a mate) or 'charmer' (cute and sly)
import { RIVALS } from '../../modes/battle/config.js';
import { mine } from '../../modes/battle/sim.js';
import { url } from '../../modes/battle/view.js';
import { createTrainer } from '../players/battle.js';

export const loaded = () => window.battleGame;
export default async function play({ opts, until, wait, left, ready, rng, hand, $, each }) {
  const page = window.battleGame, { roster, legend } = page, b = () => page.b;
  const rivals = opts.rivals ?? ['franchise'], [lead, mate] = opts.pets ?? ['repeat', 'platypus'];
  for (const id of [lead, mate]) if (id && !roster.has(id)) roster.recruit(id, 40);
  roster.lead(lead); roster.standBy(mate ?? null);
  // The last one only meets people who have beaten the others.
  if (rivals.includes('franchise')) for (const id of Object.keys(RIVALS)) if (id !== 'franchise' && !roster.beaten(id)) roster.win(id);
  const me = createTrainer({ manner: opts.manner, rng, note: (tell) => (b().shift ? null : roster.note(b().foe.id, tell)[0]) });

  // The shop behind them, out of focus, on either side of a wide screen
  const sides = Object.assign(document.createElement('div'), { id: 'watch-sides' });
  document.body.prepend(sides);
  each(() => { const id = b()?.rival.id; if (id && sides.dataset.of !== id) { sides.dataset.of = id; sides.style.backgroundImage = url(`place-${id}`); } });

  const middle = (el, x = 0.5, y = 0.5) => { const r = el.getBoundingClientRect(); return [r.left + r.width * (x + (rng() - 0.5) * 0.2), r.top + r.height * (y + (rng() - 0.5) * 0.2)]; };
  const tap = async (el, s = 0.3) => { await hand.to(...middle(el), s); if (el.isConnected && !el.disabled) await hand.tap(...middle(el), 0.05); };
  const over = () => b()?.phase === 'won' || b()?.phase === 'lost';
  const talking = () => !$('#cutin').hidden;

  /** Through whatever is on the panel to the start of a battle. */
  async function meet(id) {
    let asked = false;
    for (let i = 0; i < 40 && !($('#panel').matches(':empty') && b()?.rival.id === id && !over()); i++) {
      const on = (sel) => $('#panel').querySelector(sel);
      const fight = on('#fight');
      if (fight && asked) fight.click();
      else {
        const go = on(`#go-${id}`) ?? on('#back') ?? on('#rivals') ?? on('#start') ?? on('#next') ?? on('[id^="train-"]') ?? on('#again');
        if (go?.id === `go-${id}`) asked = true;
        go?.click();
      }
      await wait(0.42);
    }
  }
  /** People talking: long enough to look at them, then on with it. */
  const listen = async (most) => { const said = $('#cutin').textContent; if (!await until(() => !talking() || $('#cutin').textContent !== said, most)) { await hand.to(...middle($('#cutin blockquote'), 0.7, 0.6), 0.25); if (talking()) await hand.tap(...middle($('#cutin blockquote'), 0.7, 0.6), 0); } };

  async function fight() {
    let looked = -1;
    while (!over()) {
      if (left() < (b().foe.puff < 14 ? -24 : -16)) return;
      if (talking()) { await listen(1.9); continue; }
      if (page.waiting) {
        // The ring closes on whoever is about to come off worse.
        const began = performance.now(), off = me.slip();
        await hand.to(...middle($('#ring')), 0.3);
        await until(() => !page.waiting || (performance.now() - began) / 1000 >= b().rival.ring + off - 0.02, 3);
        if (page.waiting) await hand.tap(...middle($('#ring')), 0);
        continue;
      }
      if (page.busy || legend.busy || b().phase !== 'choose' || $('#controls').hidden) { await wait(0.05); continue; }
      if (looked !== b().turn) { looked = b().turn; await wait(0.55 + rng() * 0.5); } // reading the tell
      if (page.busy || over()) continue;
      const foe = b().foe;
      if (legend.full && (foe.puff <= foe.max * 0.55 || mine(b()).puff < 9)) { await tap($('#legend-go'), 0.4); await wait(0.3); continue; }
      const med = me.bag(b());
      if (med) { await tap($('#bag')); await wait(0.45); const el = $(`#take-${med}`); if (el) await tap(el, 0.28); await wait(0.25); if ($('#panel #back')) $('#panel #back').click(); continue; }
      if (me.swap(b())) { await tap($('#swap')); await wait(0.3); continue; }
      const button = $(`#controls [data-move="${me.move(b())}"]`);
      await tap(button, 0.3);
      await wait(0.1);
    }
  }

  let first = true;
  for (let i = 0; ; i++) {
    const id = rivals[i % rivals.length];
    await meet(id);
    if (first) { first = false; await until(talking, 4); await wait(0.1); ready(); }
    await fight();
    hand.hide();
    if (!over()) return;
    // The winner struts and the loser has something to say.
    const won = b().phase === 'won';
    if (await until(() => talking() || !$('#panel').matches(':empty'), 9) && talking()) await wait(1.9);
    if (left() < 25) return;
    if (!won) i -= 1;
    await until(() => !$('#panel').matches(':empty'), 6);
    await wait(0.7);
  }
}
