// What was done today, and altogether, in each game. The business writes it as
// it banks, so no game has to know about daily scripts or trophies.
const KEY = 'pharmageddon.diary.v1';
const count = (n) => (Number.isFinite(n) && n > 0 ? n : 0);

/** The player's own date, such as 2026-12-25, so a new day starts at their midnight. */
export const dayOf = (now = Date.now()) => { const d = new Date(now); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

export function readDiary(storage, now = Date.now()) {
  let saved = null;
  try { saved = JSON.parse(storage?.getItem(KEY) ?? 'null'); } catch { /* unreadable: start again */ }
  const day = dayOf(now), today = saved?.day === day ? saved : null;
  const games = {};
  for (const [id, g] of Object.entries(today?.games ?? {})) games[id] = { goes: count(g?.goes), cures: count(g?.cures), top: count(g?.top), takings: count(g?.takings) };
  return { day, games, street: count(today?.street), bestDay: count(saved?.bestDay) };
}

export const curesToday = (diary) => diary.street + Object.values(diary.games).reduce((sum, g) => sum + g.cures, 0);

function write(storage, diary) {
  diary.bestDay = Math.max(diary.bestDay, curesToday(diary));
  try { storage?.setItem(KEY, JSON.stringify(diary)); } catch { /* play on unsaved */ }
}

/** A finished game. Walking straight out of one doesn't count. */
export function noteGame(storage, mode, { cures = 0, takings = 0 }, now) {
  if (!(cures > 0) && !(takings > 0)) return;
  const diary = readDiary(storage, now), g = (diary.games[mode] ??= { goes: 0, cures: 0, top: 0, takings: 0 });
  g.goes++; g.cures += count(cures); g.takings += count(takings); g.top = Math.max(g.top, count(takings));
  write(storage, diary);
}

/** Someone cured in the street, in town. */
export function noteStreet(storage, cures, now) {
  if (!(cures > 0)) return;
  const diary = readDiary(storage, now);
  diary.street += cures;
  write(storage, diary);
}
