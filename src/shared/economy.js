// Money, shared by every mode. A mode works out its takings with saleValue(),
// then banks them in the business, which the hub will spend from later.

const KEY = 'pharmageddon.business.v1';
const FRESH = { cash: 0, cures: 0, best: {} };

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
  let data = { ...FRESH, best: {} };
  try {
    const saved = JSON.parse(storage?.getItem(KEY) ?? 'null');
    if (saved && Number.isFinite(saved.cash) && Number.isFinite(saved.cures)) {
      data = { ...data, ...saved, best: { ...saved.best } };
    }
  } catch { /* unreadable save: start fresh */ }

  const save = () => {
    try { storage?.setItem(KEY, JSON.stringify(data)); } catch { /* play on unsaved */ }
  };

  return {
    get cash() { return data.cash; },
    get cures() { return data.cures; },
    best: (mode) => data.best[mode] ?? 0,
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
