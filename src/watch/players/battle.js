// The trainer who plays Pecking Order for watch me play. It reads the battle and
// says what it would pick, the way a person would: from the tell, its notes and a hunch.
import { ATTITUDES, BEATS, RULES } from '../../modes/battle/config.js';
import { mine, power, canSwap } from '../../modes/battle/sim.js';

// reads: how often a tell is understood. off: how far his taps are from perfect, in
// seconds. loves: what he picks on a hunch. rash: how often he goes with that anyway.
export const MANNERS = {
  sharp: { reads: 0.86, off: 0.05, loves: ['sly', 'brash'], rash: 0.05 },
  hothead: { reads: 0.7, off: 0.09, loves: ['brash'], rash: 0.3, swaps: 0.6 },
  charmer: { reads: 0.8, off: 0.07, loves: ['cute', 'sly'], rash: 0.18, swaps: 0.4 },
};
const beater = (a) => ATTITUDES.find((x) => BEATS[x] === a);

export function createTrainer({ manner, rng, note = () => null }) {
  const who = MANNERS[manner] ?? MANNERS.sharp;
  return {
    /** Something from the bag first, or null. */
    bag(b) {
      const me = mine(b), has = (id) => b.bag.includes(id);
      if (b.dosed) return null;
      if (has('calmadownadol') && me.puff <= me.max - 12 && b.turn > 3) return 'calmadownadol';
      if (has('factor5000') && b.tell === 'signature' && me.grit < RULES.grit) return 'factor5000';
      if (has('grrrglex') && b.tell === 'blank' && b.turn > 2) return 'grrrglex';
      if (has('placebolol') && me.puff < 11) return 'placebolol';
      return null;
    },
    /** Whether to bring the other pet in. */
    swap: (b) => canSwap(b) && b.turn > 3 && mine(b).puff < mine(b).max * (who.swaps ?? 0.3),
    move(b) {
      const me = mine(b);
      if (me.grit >= RULES.grit) return 'signature';
      const best = ATTITUDES.reduce((x, y) => (power(me, y) > power(me, x) ? y : x));
      if (b.tell === 'signature') return best;
      let guess = b.revealed ? b.plan : null;
      if (!guess && /\d$/.test(b.tell)) guess = note(b.tell) ?? (rng() < who.reads ? b.tell.slice(0, -1) : null);
      if (guess && (b.revealed || rng() > who.rash)) return beater(guess);
      const loved = who.loves.filter((a) => power(me, a) >= me[a]);
      return loved[Math.floor(rng() * loved.length)] ?? best;
    },
    /** How far off this tap will be. */
    slip: () => (rng() + rng() + rng() - 1.5) * 1.5 * who.off,
  };
}
