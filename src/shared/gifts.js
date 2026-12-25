// Outfits and pets that were earned rather than bought or hired. Kept apart so
// the town and the battler can read them without loading the whole collection.
import { readSave } from './saves.js';
import { OUTFITS, PET_PRIZES } from './prizes.js';

export const COLLECTION = 'pharmageddon.collection.v1';

export function gifts(storage) {
  const saved = readSave(storage, COLLECTION), list = (ids, from) => (Array.isArray(ids) ? [...new Set(ids)].filter((id) => Object.hasOwn(from, id)) : []);
  return { outfits: list(saved.outfits, OUTFITS), pets: list(saved.pets, PET_PRIZES) };
}
