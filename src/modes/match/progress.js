// Which shifts are done, what the stockroom has sold, and whether Fergus does
// the books. Money is in the shared business.
import { STOCKROOM } from './config.js';

const KEY = 'pharmageddon.match.v1';

const whole = (n, most) => (Number.isFinite(n) ? Math.max(0, Math.min(most, Math.floor(n))) : 0);

export function openProgress(storage) {
  let data = { shifts: {}, stock: {}, fergus: false, late: 0, met: [] };
  try {
    const saved = JSON.parse(storage?.getItem(KEY) ?? 'null');
    if (saved?.shifts) data = { ...data, ...saved, shifts: { ...saved.shifts }, stock: { ...saved.stock }, met: [...(saved.met ?? [])] };
  } catch { /* unreadable save: start fresh */ }
  // A damaged save can't be allowed to stop a shift from opening.
  data.stock = Object.fromEntries(Object.entries(STOCKROOM).map(([key, u]) => [key, whole(data.stock[key], u.max)]));
  data.late = whole(data.late, 500);
  const save = () => { try { storage?.setItem(KEY, JSON.stringify(data)); } catch { /* play on unsaved */ } };
  return {
    /** 0 not done, 1 done, 2 done with nobody through the door. */
    shift: (id) => data.shifts[id] ?? 0,
    clear(id, clean) { data.shifts[id] = Math.max(data.shifts[id] ?? 0, clean ? 2 : 1); save(); },
    open: (shifts, i) => i === 0 || (data.shifts[shifts[i - 1].id] ?? 0) > 0,
    get stock() { return data.stock; },
    buy(key) { data.stock[key] = (data.stock[key] ?? 0) + 1; save(); },
    get fergus() { return data.fergus; },
    hireFergus() { data.fergus = true; save(); },
    get late() { return data.late; },
    set late(n) { data.late = Math.max(data.late, n); save(); },
    met: (type) => data.met.includes(type),
    meet(type) { if (!data.met.includes(type)) { data.met.push(type); save(); } },
  };
}
