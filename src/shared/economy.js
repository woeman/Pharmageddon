// Money, shared by every mode. A mode works out its takings with saleValue(),
// then banks them in the business. Every mode is also a job that lifts the three
// pharmacies' income, which fills one shared till that is emptied in town.

const KEY = 'pharmageddon.business.v1';
const FRESH = { cash: 0, cures: 0, best: {}, tillFrom: null, shifts: 0 };
const HOUR = 3600e3;
export const HOURS_KEPT = 8; // the till stops filling here

// What each pharmacy level costs. The levels' effects are in perks().
export const RENOVATIONS = [400, 1200, 3000];

/** What a job adds to the pharmacies' income, in dollars an hour. Better takings
 *  are worth more, with a cap so no single game carries the business. */
export function jobRate(best) {
  return best > 0 ? Math.min(250, 10 + Math.round(Math.sqrt(best)) * 3) : 0;
}

/** Every 5 cures in a row adds 10% to each sale, up to double. */
export function comboMultiplier(combo) {
  return Math.min(2, 1 + Math.floor(combo / 5) * 0.1);
}

/** What one cured customer pays, in whole dollars. */
export function saleValue({ spend, combo = 0, early = false, loyalty = 0 }) {
  return Math.round(spend * comboMultiplier(combo) * (early ? 1.5 : 1) * (1 + loyalty * 0.25));
}

/** The player's business. Works without storage (tests, private browsing). */
export function openBusiness(storage) {
  let data = { ...FRESH, best: {}, levels: {} };
  try {
    const saved = JSON.parse(storage?.getItem(KEY) ?? 'null');
    if (saved && Number.isFinite(saved.cash) && Number.isFinite(saved.cures)) {
      data = { ...data, ...saved, best: { ...saved.best }, levels: { ...saved.levels } };
      // Saves from before the shared till: the jobs already done count towards it.
      data.shifts = saved.shifts ?? Object.keys(data.best).length;
    }
  } catch { /* unreadable save: start fresh */ }

  const save = () => {
    try { storage?.setItem(KEY, JSON.stringify(data)); } catch { /* play on unsaved */ }
  };

  return {
    get cash() { return data.cash; },
    get cures() { return data.cures; },
    best: (mode) => data.best[mode] ?? 0,
    /** The modes that have been played and paid something. */
    played: () => Object.keys(data.best),
    /** How far a pharmacy (city, paddington or wynnum) is done up, 0 to 3. */
    level: (id) => data.levels[id] ?? 0,
    /** Head starts for any mode, bought at the pharmacies in town. */
    perks() {
      return {
        charge: (data.levels.city ?? 0) * 0.3, // of the special move, at the start of a game
        braces: data.levels.paddington ?? 0, // zombies turned away before any harm is done
      };
    },
    /** Dollars an hour across all three pharmacies: the shops, every job done
     *  at least once, and the interns on staff, lifted by Wynnum's level. */
    income(staff = 0) {
      const jobs = Object.values(data.best).reduce((sum, best) => sum + jobRate(best), 0);
      return Math.round((40 + jobs + staff * 15) * (1 + (data.levels.wynnum ?? 0) * 0.25));
    },
    /** What is in the till now. Time fills it, and so does each finished game,
     *  which counts as an hour's trade. */
    till(now, staff = 0) {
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
      const cost = RENOVATIONS[data.levels[id] ?? 0];
      if (!cost || cost > data.cash) return false;
      data.cash -= cost;
      data.levels[id] = (data.levels[id] ?? 0) + 1;
      save();
      return true;
    },
    /** Money that isn't from a game, such as a cure in the street. */
    earn(cash, cures = 0) {
      data.cash += Math.round(cash);
      data.cures += cures;
      save();
    },
    /** Bank a finished run. This is all a mode has to do to join the shared
     *  income. Returns true if it beat the mode's best takings. */
    bank(mode, { cash, cures, takings }) {
      data.cash += cash;
      data.cures += cures;
      const record = takings > (data.best[mode] ?? 0);
      if (record) data.best[mode] = takings;
      data.shifts = Math.min(HOURS_KEPT, data.shifts + 1);
      save();
      return record;
    },
    spend(amount) {
      if (amount > data.cash) return false;
      data.cash -= amount;
      save();
      return true;
    },
  };
}
