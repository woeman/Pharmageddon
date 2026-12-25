// Money, shared by every mode. A mode works out its takings with saleValue(),
// then banks them in the business. Every mode is also a job that lifts the three
// pharmacies' income, which fills one shared till that is emptied in town.

import { noteStory } from './story.js';
import { noteGame, noteStreet } from './diary.js';

const KEY = 'pharmageddon.business.v1';
const FRESH = { cash: 0, cures: 0, best: {}, tillFrom: null, shifts: 0 };
const HOUR = 3600e3;
export const HOURS_KEPT = 8; // the till stops filling here
const FULL_HOUR = 60; // the least a game must take to count as an hour's trade

// What a decent player takes on a good go late in each game, measured with the
// balance tools. Some games are one long run and some are short rounds, so this
// is what lets every job be worth about the same to the pharmacies.
export const GOOD_DAY = {
  finale: 1500, siege: 10000, swipe: 6000, autochess: 2800, runner: 1500, garden: 1200, chase: 1000, glide: 700,
  tower: 600, battle: 500, platform: 450, match: 400, stealth: 250, fling: 200,
};
const goodDay = (id) => GOOD_DAY[id] ?? 1000;

// What each pharmacy level costs. The levels' effects are in perks().
export const RENOVATIONS = [400, 1200, 3000];

/** What a job adds to the pharmacies' income, in dollars an hour. Better takings
 *  are worth more, up to a good day in that game, so no single game carries the
 *  business and none is a waste of time. */
export function jobRate(best, id) {
  return best > 0 ? 20 + Math.round(100 * Math.min(1, Math.sqrt(best / goodDay(id)))) : 0;
}

/** Every 5 cures in a row adds 10% to each sale, up to double. */
export function comboMultiplier(combo) {
  return Math.min(2, 1 + Math.floor(combo / 5) * 0.1);
}

/** What one cured customer pays, in whole dollars. */
export function saleValue({ spend, combo = 0, early = false, loyalty = 0 }) {
  return Math.round(spend * comboMultiplier(combo) * (early ? 1.5 : 1) * (1 + loyalty * 0.25));
}

const amount = (n, most = Infinity) => (Number.isFinite(n) && n > 0 ? Math.min(most, n) : 0);
const amounts = (list, most) => Object.fromEntries(Object.entries(list ?? {}).map(([id, n]) => [id, amount(n, most)]).filter(([, n]) => n));

/** The player's business. Works without storage (tests, private browsing). */
export function openBusiness(storage) {
  let data = { ...FRESH, best: {}, levels: {} }, text = null;

  // Another tab, or a page the browser kept for its Back button, may have saved
  // since this one last looked. So look again before every read and change, or
  // an old page would undo whatever a game has paid in.
  const fresh = () => {
    try {
      const now = storage?.getItem(KEY) ?? null;
      if (now === null || now === text) return data;
      text = now;
      const saved = JSON.parse(now);
      if (!saved || !Number.isFinite(saved.cash) || !Number.isFinite(saved.cures)) return data;
      const best = amounts(saved.best), levels = amounts(saved.levels, RENOVATIONS.length);
      for (const id of Object.keys(levels)) levels[id] = Math.floor(levels[id]);
      data = {
        cash: amount(saved.cash), cures: amount(saved.cures), best, levels,
        tillFrom: Number.isFinite(saved.tillFrom) ? saved.tillFrom : null,
        // Saves from before the shared till: the jobs already done count towards it.
        shifts: amount(saved.shifts ?? Object.keys(best).length, HOURS_KEPT),
      };
    } catch { /* unreadable save: keep what we have */ }
    return data;
  };
  const save = () => {
    try { const now = JSON.stringify(data); storage?.setItem(KEY, now); text = now; } catch { /* play on unsaved */ }
  };

  return {
    get cash() { return fresh().cash; },
    get cures() { return fresh().cures; },
    best: (mode) => fresh().best[mode] ?? 0,
    /** The modes that have been played and paid something. */
    played: () => Object.keys(fresh().best),
    /** How far a pharmacy (city, paddington or wynnum) is done up, 0 to 3. */
    level: (id) => fresh().levels[id] ?? 0,
    /** Head starts for any mode, bought at the pharmacies in town. */
    perks() {
      fresh();
      return {
        charge: (data.levels.city ?? 0) * 0.3, // of the special move, at the start of a game
        braces: data.levels.paddington ?? 0, // zombies turned away before any harm is done
      };
    },
    /** Dollars an hour across all three pharmacies: the shops, every job done
     *  at least once, and the interns on staff, lifted by Wynnum's level. */
    income(staff = 0) {
      fresh();
      const jobs = Object.entries(data.best).reduce((sum, [id, best]) => sum + jobRate(best, id), 0);
      return Math.round((40 + jobs + staff * 15) * (1 + (data.levels.wynnum ?? 0) * 0.25));
    },
    /** What is in the till now. Time fills it, and so does each finished game,
     *  which counts as up to an hour's trade. */
    till(now, staff = 0) {
      fresh();
      if (data.tillFrom === null || data.tillFrom > now) { data.tillFrom = now; save(); }
      const hours = Math.min(HOURS_KEPT, (now - data.tillFrom) / HOUR + data.shifts);
      return Math.floor(hours * this.income(staff));
    },
    /** Empty the till into the bank. Returns how much there was. */
    collect(now, staff = 0) {
      const amount = this.till(now, staff);
      data.cash += amount;
      data.tillFrom = now;
      data.shifts = 0;
      save();
      return amount;
    },
    /** Do up a pharmacy one more level. */
    renovate(id) {
      const cost = RENOVATIONS[fresh().levels[id] ?? 0];
      if (!cost || cost > data.cash) return false;
      data.cash -= cost;
      data.levels[id] = (data.levels[id] ?? 0) + 1;
      save();
      return true;
    },
    /** Money that isn't from a game, such as a cure in the street. */
    earn(cash, cures = 0) {
      fresh();
      data.cash += Math.round(cash);
      data.cures += cures;
      save();
      noteStreet(storage, cures);
    },
    /** Bank a finished run. This is all a mode has to do to join the shared
     *  income. Returns true if it beat the mode's best takings. */
    bank(mode, { cash, cures, takings }) {
      fresh();
      data.cash += cash;
      data.cures += cures;
      const record = takings > (data.best[mode] ?? 0);
      if (record) data.best[mode] = takings;
      // A full hour's trade for half his best takings or more, and a share of it
      // for less, so losing on purpose over and over doesn't fill the till.
      const aim = Math.max(FULL_HOUR, goodDay(mode) / 6, (data.best[mode] ?? 0) / 2);
      data.shifts = Math.min(HOURS_KEPT, data.shifts + Math.min(1, amount(takings) / aim));
      save();
      if (cures || takings) noteStory(storage, mode);
      noteGame(storage, mode, { cures, takings });
      return record;
    },
    spend(amount) {
      if (amount > fresh().cash) return false;
      data.cash -= amount;
      save();
      return true;
    },
  };
}
