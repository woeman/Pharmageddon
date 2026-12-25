// Which nights are done, what the shed has sold, and whether Sione is on
// staff. Money is in the shared business.
import { SHED } from './config.js';

const KEY = 'pharmageddon.garden.v1';

/** Keep only whole numbers from 1 up to a limit, so a damaged save can't break the rules. */
const counts = (saved, most) => Object.fromEntries(Object.entries(saved ?? {}).filter(([key, n]) => Number.isInteger(n) && n > 0 && n <= most(key)));

export function openProgress(storage) {
  let data = { nights: {}, shed: {}, sione: false, overtime: 0 };
  try {
    const saved = JSON.parse(storage?.getItem(KEY) ?? 'null');
    if (saved?.nights) {
      data = {
        nights: counts(saved.nights, () => 2), shed: counts(saved.shed, (key) => SHED[key]?.max ?? 0),
        sione: saved.sione === true, overtime: counts({ best: saved.overtime }, () => Infinity).best ?? 0,
      };
    }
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
