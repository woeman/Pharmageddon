// What A Bridge Too Pharm remembers: stamps on each sheet, the tool shed, and Priya.
const KEY = 'pharmageddon.platform.v1';

export function openProgress(storage) {
  let data = { sheets: {}, gear: {}, met: [], priya: false, extra: 0 };
  try {
    const saved = JSON.parse(storage?.getItem(KEY) ?? 'null');
    if (saved && typeof saved === 'object') data = { ...data, ...saved, sheets: { ...saved.sheets }, gear: { ...saved.gear }, met: Array.isArray(saved.met) ? saved.met : [], extra: Math.floor(saved.extra) || 0 };
  } catch { /* unreadable save: start fresh */ }
  const save = () => { try { storage?.setItem(KEY, JSON.stringify(data)); } catch { /* play on unsaved */ } };
  return {
    get priya() { return data.priya; },
    get gear() { return data.gear; },
    get extra() { return data.extra; },
    set extra(n) { if (n > data.extra) { data.extra = n; save(); } },
    /** The stamps earned on a sheet so far, or null if it isn't done. */
    sheet: (id) => data.sheets[id] ?? null,
    open: (sheets, i) => i === 0 || Boolean(data.sheets[sheets[i - 1].id]),
    clear(id, marks) {
      const had = data.sheets[id] ?? {};
      data.sheets[id] = Object.fromEntries(Object.keys(marks).map((k) => [k, Boolean(had[k] || marks[k])]));
      save();
    },
    buy(key) { data.gear[key] = (data.gear[key] ?? 0) + 1; save(); },
    hirePriya() { data.priya = true; save(); },
    met: (type) => data.met.includes(type),
    meet(type) { if (!data.met.includes(type)) { data.met.push(type); save(); } },
  };
}
