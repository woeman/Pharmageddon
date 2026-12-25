// Which routes run, what the depot has sold, whether Gus is on staff, and the
// longest night on the last bus. Money is in the shared business.
/** A saved list of numbers, without anything that isn't one. */
const numbers = (list, most = Infinity) => Object.fromEntries(Object.entries(list ?? {}).filter(([, n]) => n > 0 && Number.isFinite(n)).map(([id, n]) => [id, Math.min(most, Math.floor(n))]));
const KEY = 'pharmageddon.runner.v1';

export function openProgress(storage) {
  let data = { routes: {}, depot: {}, best: 0, gus: false };
  try {
    const saved = JSON.parse(storage?.getItem(KEY) ?? 'null');
    if (saved?.routes) data = { ...data, ...saved, routes: numbers(saved.routes, 2), depot: numbers(saved.depot, 3), best: Number.isFinite(saved.best) ? saved.best : 0 };
  } catch { /* unreadable save: start fresh */ }
  const save = () => { try { storage?.setItem(KEY, JSON.stringify(data)); } catch { /* play on unsaved */ } };
  return {
    /** 0 not run, 1 run, 2 run with every stop called at and nobody lost. */
    route: (id) => data.routes[id] ?? 0,
    clear(id, perfect) { data.routes[id] = Math.max(data.routes[id] ?? 0, perfect ? 2 : 1); save(); },
    open: (routes, i) => i === 0 || (data.routes[routes[i - 1].id] ?? 0) > 0,
    get depot() { return data.depot; },
    buy(key) { data.depot[key] = (data.depot[key] ?? 0) + 1; save(); },
    get gus() { return data.gus === true; },
    hireGus() { data.gus = true; save(); },
    get best() { return data.best; },
    set best(stops) { data.best = Math.max(data.best, stops); save(); },
  };
}
