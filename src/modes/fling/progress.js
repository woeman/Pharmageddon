// Which boats have been cleared, and how well. Money goes in the shared
// business; this only remembers the levels.
const KEY = 'pharmageddon.fling.v1';

export function openProgress(storage) {
  let marks = {}, mack = false;
  try {
    const saved = JSON.parse(storage?.getItem(KEY) ?? 'null');
    if (saved?.marks) { marks = Object.fromEntries(Object.entries(saved.marks).filter(([, n]) => n === 1 || n === 2 || n === 3)); mack = saved.mack === true; }
  } catch { /* unreadable save: start fresh */ }
  const save = () => { try { storage?.setItem(KEY, JSON.stringify({ marks, mack })); } catch { /* play on unsaved */ } };
  return {
    marks: (id) => marks[id] ?? 0,
    get mack() { return mack; },
    rescueMack() { mack = true; save(); },
    clear(id, earned) { marks[id] = Math.max(marks[id] ?? 0, earned); save(); },
    /** A level opens once the one before it is cleared. */
    open: (levels, i) => i === 0 || (marks[levels[i - 1].id] ?? 0) > 0 || (marks[levels[i].id] ?? 0) > 0,
  };
}
