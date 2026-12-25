// Which scenes are in the can, what the deli has sold, and the longest run in
// the director's cut. Money is in the shared business.
/** A saved list of numbers, without anything that isn't one. */
const numbers = (list, most = Infinity) => Object.fromEntries(Object.entries(list ?? {}).filter(([, n]) => n > 0 && Number.isFinite(n)).map(([id, n]) => [id, Math.min(most, Math.floor(n))]));
const KEY = 'pharmageddon.chase.v1';

export function openProgress(storage) {
  let data = { scenes: {}, deli: {}, best: 0 };
  try {
    const saved = JSON.parse(storage?.getItem(KEY) ?? 'null');
    if (saved?.scenes) data = { ...data, ...saved, scenes: numbers(saved.scenes, 2), deli: numbers(saved.deli, 3), best: Number.isFinite(saved.best) ? saved.best : 0 };
  } catch { /* unreadable save: start fresh */ }
  const save = () => { try { storage?.setItem(KEY, JSON.stringify(data)); } catch { /* play on unsaved */ } };
  return {
    /** 0 not done, 1 done, 2 done without her landing a thing. */
    scene: (id) => data.scenes[id] ?? 0,
    clear(id, clean) { data.scenes[id] = Math.max(data.scenes[id] ?? 0, clean ? 2 : 1); save(); },
    open: (scenes, i) => i === 0 || (data.scenes[scenes[i - 1].id] ?? 0) > 0,
    get deli() { return data.deli; },
    buy(key) { data.deli[key] = (data.deli[key] ?? 0) + 1; save(); },
    get best() { return data.best; },
    set best(m) { data.best = Math.max(data.best, Math.round(m)); save(); },
  };
}
