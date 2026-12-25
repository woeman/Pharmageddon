// How far the player has come across the whole game. The more they play, the
// more epic the hero looks: every mode can ask heroStage() which of his four
// looks to draw. The score only ever adds up things already saved.
import { openBusiness } from './economy.js';

const TOWN = 'pharmageddon.town.v1', BATTLE = 'pharmageddon.battle.v1', FLING = 'pharmageddon.fling.v1', GARDEN = 'pharmageddon.garden.v1', MATCH = 'pharmageddon.match.v1', TOWER = 'pharmageddon.tower.v1', STEALTH = 'pharmageddon.stealth.v1', LEAGUE = 'pharmageddon.league.v1', RUNNER = 'pharmageddon.runner.v1', PLATFORM = 'pharmageddon.platform.v1', GLIDE = 'pharmageddon.glide.v1';
export const STAGES = [0, 8, 22, 42]; // reputation needed for each look

export function readSave(storage, key) {
  try { const saved = JSON.parse(storage?.getItem(key) ?? 'null'); return saved && typeof saved === 'object' ? saved : {}; } catch { return {}; }
}

/** Names of the interns on staff, whether the town or a game rescued them. */
export function staff(storage) {
  const names = new Set(Object.keys(readSave(storage, TOWN).interns ?? {}));
  if (readSave(storage, FLING).mack === true) names.add('Mack');
  if (readSave(storage, GARDEN).sione === true) names.add('Sione');
  if (readSave(storage, MATCH).fergus === true) names.add('Fergus');
  if (readSave(storage, TOWER).noor === true) names.add('Noor');
  if (readSave(storage, STEALTH).bao === true) names.add('Bao');
  if (readSave(storage, LEAGUE).tilly === true) names.add('Tilly');
  if (readSave(storage, RUNNER).gus === true) names.add('Gus');
  if (readSave(storage, PLATFORM).priya === true) names.add('Priya');
  if (readSave(storage, GLIDE).juno === true) names.add('Juno');
  return [...names];
}

/** Reputation, and what it is made of. */
export function reputation(storage) {
  const business = openBusiness(storage), battle = readSave(storage, BATTLE);
  const parts = {
    games: business.played().length * 3,
    cures: Math.min(10, Math.floor(Math.sqrt(business.cures / 10))),
    pharmacies: ['city', 'paddington', 'wynnum'].reduce((sum, id) => sum + business.level(id), 0),
    rivals: Object.values(battle.beaten ?? {}).filter(Boolean).length * 2,
    interns: staff(storage).length,
  };
  return { ...parts, total: Object.values(parts).reduce((a, b) => a + b, 0) };
}

/** Which of the hero's looks to draw, from 1 to 4. */
export function heroStage(storage) {
  const { total } = reputation(storage);
  return STAGES.filter((need) => total >= need).length;
}
