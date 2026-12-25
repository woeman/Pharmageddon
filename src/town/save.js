// What the town remembers: where he stood, who he has rescued, what he wears and
// which art style is on.
import { readSave } from '../shared/progress.js';
import { lookFor } from './looks.js';

const KEY = 'pharmageddon.town.v1';

export const OUTFITS = {
  town: { name: 'Work clothes', blurb: 'All white, as issued. They get better as he does.', cost: 0 },
  siege: { name: 'The Closing Shift', blurb: 'Charcoal on charcoal. Smells of victory and hand sanitiser.', cost: 150 },
  office: { name: 'Queensland Formal', blurb: 'Navy shorts. Long white socks. No further questions.', cost: 250 },
  tower: { name: 'Hill Person', blurb: 'Teal jumper and mustard cords. It is 34 degrees.', cost: 300 },
  fling: { name: 'Cruise Director', blurb: 'Coral shirt, cream slacks. Boards last. Tips well.', cost: 400 },
  chase: { name: 'Nineteen Seventy-Heaven', blurb: 'Rust from collar to cuff. The flares have their own postcode.', cost: 500 },
  runner: { name: 'Personal Best', blurb: 'A tracksuit so loud it needs a permit.', cost: 650 },
  autochess: { name: 'Lights On at Three', blurb: 'Glows under blacklight. Glows a bit without it.', cost: 900 },
};

/** The town's own save. */
export function openTown(storage) {
  const saved = readSave(storage, KEY);
  const data = { x: null, y: null, interns: {}, outfits: ['town'], wearing: 'town', stage: 1, met: false, look: 'pixel', ...saved };
  // A damaged save must not lock him out of his own town.
  if (!data.interns || typeof data.interns !== 'object') data.interns = {};
  for (const [name, chats] of Object.entries(data.interns)) data.interns[name] = Number.isFinite(chats) ? chats : 0;
  data.outfits = ['town', ...(Array.isArray(data.outfits) ? data.outfits : []).filter((id) => id !== 'town' && Object.hasOwn(OUTFITS, id))];
  data.look = lookFor(data.look).id;
  if (!data.outfits.includes(data.wearing)) data.wearing = 'town';
  if (!Number.isFinite(data.x) || !Number.isFinite(data.y)) data.x = data.y = null;
  if (!Number.isFinite(data.stage)) data.stage = 1;
  const save = () => { try { storage?.setItem(KEY, JSON.stringify(data)); } catch { /* play on unsaved */ } };
  return {
    data, save,
    rescued: (name) => Object.hasOwn(data.interns, name),
    rescue(name) { data.interns[name] = 0; save(); },
    /** Talking to an intern again wears the crush off. Returns how many chats so far. */
    chat(name) { data.interns[name] += 1; save(); return data.interns[name]; },
    owns: (id) => data.outfits.includes(id),
    buy(id, business) {
      if (data.outfits.includes(id) || !business.spend(OUTFITS[id].cost)) return false;
      data.outfits.push(id); data.wearing = id; save();
      return true;
    },
    wear(id) { if (data.outfits.includes(id)) { data.wearing = id; save(); } },
  };
}
