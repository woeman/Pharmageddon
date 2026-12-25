// What Exact Change remembers: marks for each night, the staff room, and Bao.
const KEY = 'pharmageddon.stealth.v1';

export function openProgress(storage) {
  let data = { nights: {}, gear: {}, met: [], bao: false, late: 0 };
  try {
    const saved = JSON.parse(storage?.getItem(KEY) ?? 'null');
    if (saved && typeof saved === 'object') data = { ...data, ...saved, nights: { ...saved.nights }, gear: { ...saved.gear }, met: Array.isArray(saved.met) ? saved.met : [], late: Math.floor(saved.late) || 0 };
  } catch { /* unreadable save: start fresh */ }
  const save = () => { try { storage?.setItem(KEY, JSON.stringify(data)); } catch { /* play on unsaved */ } };
  return {
    get bao() { return data.bao; },
    get gear() { return data.gear; },
    get late() { return data.late; },
    set late(n) { if (n > data.late) { data.late = n; save(); } },
    /** The marks earned on a night so far, or null if it isn't done. */
    night: (id) => data.nights[id] ?? null,
    open: (nights, i) => i === 0 || Boolean(data.nights[nights[i - 1].id]),
    clear(id, marks) {
      const had = data.nights[id] ?? {};
      data.nights[id] = Object.fromEntries(Object.keys(marks).map((k) => [k, Boolean(had[k] || marks[k])]));
      save();
    },
    buy(key) { data.gear[key] = (data.gear[key] ?? 0) + 1; save(); },
    hireBao() { data.bao = true; save(); },
    met: (type) => data.met.includes(type),
    meet(type) { if (!data.met.includes(type)) { data.met.push(type); save(); } },
  };
}
