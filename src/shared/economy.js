// Money, shared by every mode. A mode works out its takings with saleValue(),
// then banks them in the business. The town spends it on the three pharmacies.

const KEY = 'pharmageddon.business.v1';
const FRESH = { cash: 0, cures: 0, best: {} };

// What each pharmacy level costs. The levels' effects are in perks().
export const RENOVATIONS = [400, 1200, 3000];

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
    /** Do up a pharmacy one more level. */
    renovate(id) {
      const cost = RENOVATIONS[data.levels[id] ?? 0];
      if (!cost || cost > data.cash) return false;
      data.cash -= cost;
      data.levels[id] = (data.levels[id] ?? 0) + 1;
      save();
      return true;
    },
    /** Money that isn't from a game, such as a pharmacy's own takings. */
    earn(cash, cures = 0) {
      data.cash += Math.round(cash);
      data.cures += cures;
      save();
    },
    /** Bank a finished run. Returns true if it beat the mode's best takings. */
    bank(mode, { cash, cures, takings }) {
      data.cash += cash;
      data.cures += cures;
      const record = takings > (data.best[mode] ?? 0);
      if (record) data.best[mode] = takings;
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
