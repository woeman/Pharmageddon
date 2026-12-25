// Which nights are done, what the shed has sold, and whether Sione is on
// staff. Money is in the shared business.
const KEY = 'pharmageddon.garden.v1';

export function openProgress(storage) {
  let data = { nights: {}, shed: {}, sione: false, overtime: 0 };
  try {
    const saved = JSON.parse(storage?.getItem(KEY) ?? 'null');
    if (saved?.nights) data = { ...data, ...saved, nights: { ...saved.nights }, shed: { ...saved.shed } };
  } catch { /* unreadable save: start fresh */ }
  const save = () => { try { storage?.setItem(KEY, JSON.stringify(data)); } catch { /* play on unsaved */ } };
  return {
    /** 0 not done, 1 done, 2 done without losing a paling. */
    night: (id) => data.nights[id] ?? 0,
    clear(id, clean) { data.nights[id] = Math.max(data.nights[id] ?? 0, clean ? 2 : 1); save(); },
    open: (nights, i) => i === 0 || (data.nights[nights[i - 1].id] ?? 0) > 0,
    get shed() { return data.shed; },
    buy(key) { data.shed[key] = (data.shed[key] ?? 0) + 1; save(); },
    get sione() { return data.sione; },
    hireSione() { data.sione = true; save(); },
    get overtime() { return data.overtime; },
    set overtime(n) { data.overtime = Math.max(data.overtime, n); save(); },
  };
}
