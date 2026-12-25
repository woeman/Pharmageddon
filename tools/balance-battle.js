// Plays Pecking Order with pretend players and prints how often each wins.
// Run it with `node tools/balance-battle.js`.
import { fileURLToPath } from 'node:url';
import { ATTITUDES, BEATS, RIVALS, RULES, TRAINING, gradeOf } from '../src/modes/battle/config.js';
import { createBattle, makePet, choose, land, useMedicine, mine, power, offerTraining, grade } from '../src/modes/battle/sim.js';
import { seeded } from './balance.js';

const beater = (a) => ATTITUDES.find((x) => BEATS[x] === a);
// reads: how often they understand a tell the first time. learns: whether they
// check their notes. steady: how far off their taps are, in seconds.
export const PLAYERS = {
  masher: { reads: 0, learns: false, steady: 0.3, bag: false },
  newbie: { reads: 0.55, learns: false, steady: 0.17, bag: true },
  regular: { reads: 0.7, learns: true, steady: 0.11, bag: true },
  sharp: { reads: 0.85, learns: true, steady: 0.06, bag: true },
};

/** Fight one battle to the end. `notes` carries over between battles. */
export function fight(player, { rival, beaten = 0, pets, notes = {}, rng }) {
  const b = createBattle({ rival, beaten, pets, rng });
  let book = notes, turns = 0;
  while (b.phase === 'choose' && turns++ < 200) {
    const me = mine(b);
    if (player.bag) {
      if (b.bag.includes('calmadownadol') && me.puff <= me.max - 8) useMedicine(b, 'calmadownadol');
      else if (b.tell === 'signature' && b.bag.includes('factor5000')) useMedicine(b, 'factor5000');
      else if (b.tell === 'blank' && b.bag.includes('grrrglex')) useMedicine(b, 'grrrglex');
      else if (me.puff < 10 && b.bag.includes('placebolol')) useMedicine(b, 'placebolol');
    }
    let guess = null;
    if (b.revealed && b.plan !== 'signature') guess = b.plan;
    else if (player.learns && book[b.tell]) guess = book[b.tell];
    else if (/\d$/.test(b.tell) && rng() < player.reads) guess = b.tell.slice(0, -1);
    let move = guess ? beater(guess) : ATTITUDES[Math.floor(rng() * 3)];
    if (b.tell === 'signature') move = ATTITUDES.reduce((x, y) => (power(me, y) > power(me, x) ? y : x));
    if (me.grit >= RULES.grit) move = 'signature';
    const clash = choose(b, move);
    if (/\d$/.test(clash.tell)) book[clash.tell] = clash.theirs;
    const off = (rng() + rng() + rng() - 1.5) * 2 * player.steady;
    land(b, grade(b, off));
    if (b.events.some((e) => e.type === 'shuffle')) book = {};
    b.events.length = 0;
  }
  return { ...b, turns };
}

/** Play the whole ladder, retrying each rival until it is beaten. */
export function career(player, rng, tries = 30) {
  const squad = { repeat: { xp: 0, training: [] } };
  const out = {};
  let second = null;
  for (const rival of Object.keys(RIVALS)) {
    const notes = {};
    let losses = 0, first = null;
    for (;;) {
      const pets = [makePet('repeat', squad.repeat), ...(second ? [makePet(second, squad[second])] : [])];
      const b = fight(player, { rival, pets, notes, rng });
      first ??= b.phase === 'won';
      const xp = b.phase === 'won' ? RIVALS[rival].xp : 1;
      for (const s of Object.values(squad)) {
        const was = gradeOf(s.xp); s.xp += xp;
        for (let g = was; g < gradeOf(s.xp); g++) { const o = offerTraining(s, rng); if (o.length) s.training.push(o[0]); }
      }
      out[rival] = { first, losses, turns: b.turns, left: mine(b).puff };
      if (b.phase === 'won') break;
      if (++losses >= tries) return out;
    }
    const pet = RIVALS[rival].pet;
    squad[pet] = { xp: squad.repeat.xp, training: [] };
    second = pet;
  }
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const RUNS = 1000;
  for (const [name, player] of Object.entries(PLAYERS)) {
    const rng = seeded(7), sum = {};
    for (let i = 0; i < RUNS; i++) {
      for (const [rival, r] of Object.entries(career(player, rng))) {
        const s = (sum[rival] ??= { n: 0, first: 0, losses: 0, turns: 0 });
        s.n++; s.first += r.first; s.losses += r.losses; s.turns += r.turns;
      }
    }
    console.log(`\n${name}`);
    for (const [rival, s] of Object.entries(sum)) {
      console.log(`  ${rival.padEnd(10)} won first go ${String(Math.round((s.first / s.n) * 100)).padStart(3)}%   losses ${(s.losses / s.n).toFixed(1).padStart(4)}   turns ${(s.turns / s.n).toFixed(1)}`);
    }
  }
  console.log(`\n${Object.keys(TRAINING).length} kinds of training`);
}
