// Which rounds are done and with which stamps, what the haberdasher has sold,
// whether Juno is on staff, and the longest flight. Money is in the shared business.
const KEY = 'pharmageddon.glide.v1';

export function openProgress(storage) {
  let data = { rounds: {}, shop: {}, best: 0, juno: false };
  try {
    const saved = JSON.parse(storage?.getItem(KEY) ?? 'null');
    if (saved?.rounds) data = { ...data, ...saved, rounds: { ...saved.rounds }, shop: { ...saved.shop } };
  } catch { /* unreadable save: start fresh */ }
  const save = () => { try { storage?.setItem(KEY, JSON.stringify(data)); } catch { /* play on unsaved */ } };
  return {
    /** The stamps on a round: { dry, whole }, or null if he hasn't got there yet. */
    round: (id) => data.rounds[id] ?? null,
    deliver(id, { dry, whole }) { const had = data.rounds[id] ?? {}; data.rounds[id] = { dry: Boolean(had.dry || dry), whole: Boolean(had.whole || whole) }; save(); },
    open: (rounds, i) => i === 0 || Boolean(data.rounds[rounds[i - 1].id]),
    get shop() { return data.shop; },
    buy(key) { data.shop[key] = (data.shop[key] ?? 0) + 1; save(); },
    get juno() { return data.juno === true; },
    hireJuno() { data.juno = true; save(); },
    get best() { return data.best; },
    set best(metres) { data.best = Math.max(data.best, metres); save(); },
  };
}
