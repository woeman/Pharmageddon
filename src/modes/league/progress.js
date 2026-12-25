// The season being played, which grades are won, the cloakroom, and whether Tilly
// is on staff. Money is in the shared business.
import { GRADES, CLOAKROOM, LOCUMS, PRIZES, TRACKS, RULES } from './config.js';

const KEY = 'pharmageddon.league.v1';
const whole = (n, most) => (Number.isFinite(n) && n > 0 ? Math.min(most, Math.floor(n)) : 0);

/** A saved season, or null if any of it can't be played on from. */
export function readSeason(run) {
  try {
    const person = (u) => (u.hero || Object.hasOwn(LOCUMS, u.who)) && u.level >= 1 && u.level <= RULES.levels && Array.isArray(u.habits) && (u.seat !== undefined || (Number.isInteger(u.x) && Number.isInteger(u.y)));
    const good = GRADES[run.grade] && run.night >= 1 && Number.isFinite(run.tokens) && run.licence > 0 && !run.over && Number.isFinite(run.seed) && Number.isFinite(run.till) && Number.isFinite(run.cures)
      && run.units.filter((u) => u.hero).length === 1 && run.units.every(person) && run.queue.every((w) => Object.hasOwn(LOCUMS, w)) && run.prizes.every((p) => Object.hasOwn(PRIZES, p))
      && run.tracks.length && run.tracks.every((t) => Object.hasOwn(TRACKS, t)) && run.rivals.length && (run.offer === null || run.offer.every((p) => Object.hasOwn(PRIZES, p)));
    return good ? run : null;
  } catch { return null; }
}

export function openProgress(storage) {
  let data = { season: null, won: [], best: [], cloakroom: {}, tilly: false, met: [], soft: false };
  try {
    const saved = JSON.parse(storage?.getItem(KEY) ?? 'null');
    if (saved && typeof saved === 'object') {
      data = {
        season: readSeason(saved.season), tilly: saved.tilly === true, soft: saved.soft === true,
        won: GRADES.map((_, i) => saved.won?.[i] === true), best: GRADES.map((_, i) => whole(saved.best?.[i], 999)),
        cloakroom: Object.fromEntries(Object.entries(CLOAKROOM).map(([k, w]) => [k, whole(saved.cloakroom?.[k], w.max)])),
        met: Array.isArray(saved.met) ? saved.met : [],
      };
    }
  } catch { /* unreadable save: start fresh */ }
  const save = () => { try { storage?.setItem(KEY, JSON.stringify(data)); } catch { /* play on unsaved */ } };
  return {
    get season() { return data.season; },
    keep(run) { data.season = run; save(); },
    open: (grade) => grade === 0 || data.won[grade - 1] === true,
    won: (grade) => data.won[grade] === true,
    /** The most nights survived in a grade. */
    best: (grade) => data.best[grade] ?? 0,
    score(grade, nights, won) { data.best[grade] = Math.max(data.best[grade] ?? 0, nights); if (won) data.won[grade] = true; save(); },
    get cloakroom() { return data.cloakroom; },
    buy(key) { data.cloakroom[key] = (data.cloakroom[key] ?? 0) + 1; save(); },
    get tilly() { return data.tilly; },
    hireTilly() { data.tilly = true; save(); },
    /** The old switch for soft club lights, which is now the calm setting every
     *  game shares. True once, if it was on, so the choice can be carried over. */
    takeSoft() { const was = data.soft; if (was) { data.soft = false; save(); } return was; },
    /** True the first time it is asked about something. */
    meet(what) { if (data.met.includes(what)) return false; data.met.push(what); save(); return true; },
  };
}
