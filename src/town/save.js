// What the town remembers: where he stood, who he has rescued, what he wears and
// which art style is on.
import { readSave } from '../shared/progress.js';
import { gifts } from '../shared/gifts.js';
import { OUTFITS } from '../shared/prizes.js';
import { lookFor } from './looks.js';

export { OUTFITS };

const KEY = 'pharmageddon.town.v1';

/** The town's own save. */
export function openTown(storage) {
  const saved = readSave(storage, KEY);
  const data = { x: null, y: null, interns: {}, outfits: ['town'], wearing: 'town', stage: 1, met: false, look: 'pixel', ...saved };
  // A damaged save must not lock him out of his own town.
  if (!data.interns || typeof data.interns !== 'object') data.interns = {};
  for (const [name, chats] of Object.entries(data.interns)) data.interns[name] = Number.isFinite(chats) ? chats : 0;
  data.outfits = ['town', ...(Array.isArray(data.outfits) ? data.outfits : []).filter((id) => id !== 'town' && Object.hasOwn(OUTFITS, id))];
  data.look = lookFor(data.look).id;
  // 'made' is his own clothes, from the mirror in the staff room. Bought outfits are listed here. Earned ones are read fresh, as a game or the staff room can add one.
  const owns = (id) => id === 'made' || data.outfits.includes(id) || gifts(storage).outfits.includes(id);
  if (!owns(data.wearing)) data.wearing = 'town';
  if (!Number.isFinite(data.x) || !Number.isFinite(data.y)) data.x = data.y = null;
  if (!Number.isFinite(data.stage)) data.stage = 1;
  const save = () => { try { storage?.setItem(KEY, JSON.stringify(data)); } catch { /* play on unsaved */ } };
  return {
    data, save,
    rescued: (name) => Object.hasOwn(data.interns, name),
    rescue(name) { data.interns[name] = 0; save(); },
    /** Talking to an intern again wears the crush off. Returns how many chats so far. */
    chat(name) { data.interns[name] += 1; save(); return data.interns[name]; },
    owns,
    buy(id, business) {
      if (owns(id) || !OUTFITS[id].cost || !business.spend(OUTFITS[id].cost)) return false;
      data.outfits.push(id); data.wearing = id; save();
      return true;
    },
    wear(id) { if (owns(id)) { data.wearing = id; save(); } },
  };
}
