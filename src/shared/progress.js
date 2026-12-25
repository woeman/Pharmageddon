// How far the player has come across the whole game. The more they play, the
// more epic the hero looks: every mode can ask heroStage() which of his four
// looks to draw. The score only ever adds up things already saved.
import { openBusiness } from './economy.js';

const TOWN = 'pharmageddon.town.v1', BATTLE = 'pharmageddon.battle.v1';
export const STAGES = [0, 8, 22, 42]; // reputation needed for each look

export function readSave(storage, key) {
  try { return JSON.parse(storage?.getItem(key) ?? 'null') ?? {}; } catch { return {}; }
}

/** Reputation, and what it is made of. */
export function reputation(storage) {
  const business = openBusiness(storage), town = readSave(storage, TOWN), battle = readSave(storage, BATTLE);
  const parts = {
    games: business.played().length * 3,
    cures: Math.min(10, Math.floor(Math.sqrt(business.cures / 10))),
    pharmacies: ['city', 'paddington', 'wynnum'].reduce((sum, id) => sum + business.level(id), 0),
    rivals: Object.values(battle.beaten ?? {}).filter(Boolean).length * 2,
    interns: Object.keys(town.interns ?? {}).length,
  };
  return { ...parts, total: Object.values(parts).reduce((a, b) => a + b, 0) };
}

/** Which of the hero's looks to draw, from 1 to 4. */
export function heroStage(storage) {
  const { total } = reputation(storage);
  return STAGES.filter((need) => total >= need).length;
}
