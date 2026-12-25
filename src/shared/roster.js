// The pet interns, and which rival owners have been beaten. The battle mode
// writes this; the town only reads it, to pick who follows the player and what
// a beaten rival says.
import { PETS } from '../modes/battle/config.js';
import { gifts } from './gifts.js';

const KEY = 'pharmageddon.battle.v1';
const ATTITUDES = ['brash', 'sly', 'cute'];
const FIRST = 'repeat', OLD_FIRST = 'ponyo';
const count = (n) => (Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);

export function openRoster(storage) {
  let data = { beaten: {}, active: FIRST, onCall: null, pets: {}, notes: {}, handsFree: false };
  try {
    const saved = JSON.parse(storage?.getItem(KEY) ?? 'null');
    if (saved && typeof saved === 'object') data = { ...data, ...saved };
  } catch { /* unreadable save: start fresh */ }
  for (const part of ['beaten', 'pets', 'notes']) if (!data[part] || typeof data[part] !== 'object') data[part] = {};
  // Saves from before the parrot was renamed.
  if (data.pets[OLD_FIRST]) { data.pets[FIRST] = data.pets[OLD_FIRST]; delete data.pets[OLD_FIRST]; }
  for (const job of ['active', 'onCall']) if (data[job] === OLD_FIRST) data[job] = FIRST;
  data.pets[FIRST] ??= {};
  for (const id of gifts(storage).pets) data.pets[id] ??= { xp: 3 }; // earned ones start as an Intern
  for (const [id, p] of Object.entries(data.pets)) data.pets[id] = { xp: count(p?.xp), training: Array.isArray(p?.training) ? p.training : [] };
  // Drop anything a damaged save made up, or a battle can't start.
  for (const id of Object.keys(data.pets)) if (!Object.hasOwn(PETS, id)) delete data.pets[id];
  for (const [id, page] of Object.entries(data.notes)) {
    data.notes[id] = Object.fromEntries(Object.entries(page ?? {}).filter(([, seen]) => Array.isArray(seen)).map(([tell, seen]) => [tell, seen.filter((a) => ATTITUDES.includes(a))]));
  }
  if (!Object.hasOwn(data.pets, data.active)) data.active = FIRST;
  if (!Object.hasOwn(data.pets, data.onCall) || data.onCall === data.active) data.onCall = null;

  const save = () => { try { storage?.setItem(KEY, JSON.stringify(data)); } catch { /* play on unsaved */ } };

  return {
    /** The intern who leads, and who follows the player around town. */
    get active() { return data.active; },
    /** The intern who steps in when the leader is worn out, or null. */
    get onCall() { return data.onCall; },
    get pets() { return Object.keys(data.pets); },
    has: (id) => id in data.pets,
    pet: (id) => data.pets[id],
    /** How many times a rival has been beaten. */
    beaten: (rival) => count(data.beaten[rival]),
    get handsFree() { return data.handsFree; },
    set handsFree(on) { data.handsFree = !!on; save(); },

    lead(id) {
      if (!data.pets[id] || id === data.active) return;
      if (data.onCall === id) data.onCall = data.active;
      data.active = id; save();
    },
    standBy(id) { data.onCall = data.pets[id] && id !== data.active ? id : null; save(); },
    recruit(id, xp = 0) {
      if (data.pets[id]) return false;
      data.pets[id] = { xp, training: [] };
      data.onCall ??= id;
      save();
      return true;
    },
    win(rival) { data.beaten[rival] = count(data.beaten[rival]) + 1; save(); },
    earn(id, xp) { data.pets[id].xp += xp; save(); },
    train(id, key) { data.pets[id].training.push(key); save(); },

    /** What each of a pet's tells turned out to mean, newest first. */
    note: (pet, tell) => data.notes[pet]?.[tell] ?? [],
    jot(pet, tell, attitude) {
      const page = (data.notes[pet] ??= {});
      page[tell] = [attitude, ...(page[tell] ?? [])].slice(0, 3);
      save();
    },
    forget(pet) { delete data.notes[pet]; save(); },
  };
}
