// A Bridge Too Pharm. opts: sheets, the ones to climb in order (0 to 9, 10 and up are
// variations), and manner: 'neat' (nothing goes wrong) or 'oops' (he slips, and the harness
// catches him). When the flask is full he uses it, wherever there is a climb that says when.
//
// The rules have no luck in them, so he climbs from recordings: which buttons, for how
// many ticks. players/platform-tapes.js holds them, and each was made with the same gear
// that guard.js gives him. If one ever goes astray he starts the sheet again.
import { TAPES } from '../players/platform-tapes.js';

const KEYS = { left: 'ArrowLeft', right: 'ArrowRight', jump: ' ', slam: 'ArrowDown' };
const unpack = (text) => text.split(' ').map((t) => (t === 'L' ? { strike: true, n: 0 } : { left: t[0] === '<', right: t[0] === '>', jump: t[1] === 'j', slam: t[1] === 's', n: Number(t.replace(/^\D+/, '')) }));

/** Puts everything back as it was, in the things the page is already holding. */
function freeze(s) {
  const lists = ['folk', 'lifts', 'rubbers', 'scripts', 'flasks'].map((k) => [s[k], s[k].map((o) => ({ ...o }))]);
  const { time, turning, clips } = s, hero = { ...s.hero }, rubbed = s.rubbed.slice(), inked = s.inked.slice();
  return () => {
    Object.assign(s, { time, turning, clips }); Object.assign(s.hero, hero); s.rubbed.set(rubbed); s.inked.set(inked);
    for (const [now, was] of lists) was.forEach((o, i) => Object.assign(now[i], o));
  };
}

export const loaded = () => window.bridge;
export default async function play({ opts, each, until, wait, left, ready, keyDown, keyUp }) {
  const { bridge } = window, { view, legend } = bridge, ticked = view.ticked, sheets = opts.sheets ?? [2, 6, 3, 9];
  let tape = [], at = 0, tick = 0, thaw = null, astray = false;
  const held = new Set();
  const hold = (now) => { for (const [name, k] of Object.entries(KEYS)) if (Boolean(now?.[name]) !== held.has(name)) { if (now?.[name]) { held.add(name); keyDown(k); } else { held.delete(name); keyUp(k); } } };
  view.ticked = (game) => {
    ticked(game);
    if (thaw || game.phase !== 'climbing') return;
    tick++;
    while (tape[at] && tick >= tape[at].n) {
      tick = 0; at++;
      if (tape[at]?.strike) { hold(null); thaw = freeze(game); at++; legend.use(); return; }
    }
    if (!tape[at]) astray = true;
    hold(tape[at]);
  };
  // The big scene starts part way through a frame. Nothing that slipped by in the rest of it counts.
  each(() => { if (!thaw) return; if (legend.busy) thaw(); else { thaw = null; hold(tape[at]); } });

  const start = (i) => {
    const all = TAPES[i];
    tape = unpack((legend.full && all.dose) || all[opts.manner] || all.neat || all.oops);
    at = tick = 0; thaw = null; astray = false; held.clear();
    bridge.start(i);
  };
  let k = 0;
  start(sheets[0]);
  await wait(0.15);
  ready();
  for (;;) {
    await until(() => bridge.game.phase !== 'climbing' || astray || left() < -12, 200);
    const done = bridge.game.phase === 'signed';
    if (astray) console.warn('Off the tape on sheet', sheets[k % sheets.length]);
    hold(null);
    await wait(done ? 2.5 : 0.9); // before the end screen
    if (left() < 8) return;
    start(sheets[(done ? ++k : k) % sheets.length]);
  }
}
