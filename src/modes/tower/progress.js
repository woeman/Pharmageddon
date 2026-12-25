// Which shifts are done, what has been bought, and whether Noor is on staff.
// Money is in the shared business.
import { SHED } from './config.js';

const KEY = 'pharmageddon.tower.v1';
const whole = (n, most = Infinity) => (Number.isFinite(n) && n > 0 ? Math.min(most, Math.floor(n)) : 0);

export function openProgress(storage) {
  let data = { shifts: {}, shed: {}, noor: false, closure: 0, met: [] };
  try {
    const saved = JSON.parse(storage?.getItem(KEY) ?? 'null');
    if (saved?.shifts) data = { ...data, ...saved, shifts: { ...saved.shifts }, shed: Object.fromEntries(Object.entries(SHED).map(([k, w]) => [k, whole(saved.shed?.[k], w.max)])), closure: whole(saved.closure), met: [...(saved.met ?? [])] };
  } catch { /* unreadable save: start fresh */ }
  const save = () => { try { storage?.setItem(KEY, JSON.stringify(data)); } catch { /* play on unsaved */ } };
  return {
    /** 0 not done, 1 done, 2 done with every stilt standing. */
    shift: (id) => data.shifts[id] ?? 0,
    clear(id, clean) { data.shifts[id] = Math.max(data.shifts[id] ?? 0, clean ? 2 : 1); save(); },
    open: (shifts, i) => i === 0 || (data.shifts[shifts[i - 1].id] ?? 0) > 0,
    get shed() { return data.shed; },
    buy(key) { data.shed[key] = (data.shed[key] ?? 0) + 1; save(); },
    get noor() { return data.noor; },
    hireNoor() { data.noor = true; save(); },
    /** Most lots cured in one road closure. */
    get closure() { return data.closure; },
    set closure(n) { data.closure = Math.max(data.closure, n); save(); },
    /** True the first time it is asked about a zombie. */
    meet(type) { if (data.met.includes(type)) return false; data.met.push(type); save(); return true; },
  };
}
