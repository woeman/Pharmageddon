// The wardrobe, the pets, the trophies and today's scripts: what has been
// earned, and handing it over. Everything is worked out from saves the games
// already keep, so progress made before any of this existed counts too.
import { readSave } from './saves.js';
import { dayOf, curesToday, readDiary } from './diary.js';
import { GOOD_DAY, openBusiness } from './economy.js';
import { GRADE_NAMES, LEVELS, OUTFITS, PET_NAMES, PET_PRIZES, TROPHIES } from './prizes.js';
import { GRADES } from '../modes/battle/config.js';
import { PAGES } from './pages.js';
import { heroStage, staff } from './progress.js';
import { COLLECTION, gifts } from './gifts.js';

export const CARD = 10; // stamps on a loyalty card
export const PAY = { script: 150, day: 300, card: 1500 };
const count = (n) => (Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);

function read(storage) {
  const saved = readSave(storage, COLLECTION), given = gifts(storage);
  const medals = {};
  for (const t of TROPHIES) medals[t.id] = Math.min(3, count(saved.medals?.[t.id]));
  const scripts = saved.scripts?.day && Array.isArray(saved.scripts.list) ? saved.scripts : null;
  return { started: saved.started === true, medals, stamps: count(saved.stamps), stamped: typeof saved.stamped === 'string' ? saved.stamped : '', outfits: given.outfits, pets: given.pets, scripts, seen: Array.isArray(saved.seen) ? saved.seen : [] };
}
function write(storage, data) { try { storage?.setItem(COLLECTION, JSON.stringify(data)); } catch { /* play on unsaved */ } }

// ---- Trophies -------------------------------------------------------------
/** How far along each grade of each trophy is: { id: [bronze, silver, gold] }. */
export function progress(storage, data = read(storage)) {
  const business = openBusiness(storage), battle = readSave(storage, 'pharmageddon.battle.v1'), legend = readSave(storage, 'pharmageddon.legend'), story = readSave(storage, 'pharmageddon.story.v1'), town = readSave(storage, 'pharmageddon.town.v1');
  const beaten = Object.values(battle.beaten ?? {}).filter((n) => n > 0).length, played = new Set(business.played()), crew = staff(storage).length;
  const pets = new Set(['repeat', ...Object.keys(battle.pets ?? {}).filter((id) => id !== 'ponyo'), ...data.pets]);
  const owned = new Set(['town', ...(Array.isArray(town.outfits) ? town.outfits : []), ...data.outfits].filter((id) => Object.hasOwn(OUTFITS, id)));
  const xp = Math.max(0, ...Object.values(battle.pets ?? {}).map((p) => count(p?.xp)));
  const out = {}, same = (id, n) => { out[id] = [n, n, n]; };
  for (const id of ['siege', 'swipe']) out[id] = [played.has(id) ? 1 : 0, business.best(id), business.best(id)];
  for (const [id, l] of Object.entries(LEVELS)) {
    const done = Object.values(readSave(storage, `pharmageddon.${id}.v1`)[l.part] ?? {}).filter(Boolean);
    out[id] = [played.has(id) || done.length ? 1 : 0, done.length, done.filter(l.full).length];
  }
  const won = (readSave(storage, 'pharmageddon.league.v1').won ?? []).filter?.((w) => w === true).length ?? 0;
  out.autochess = [played.has('autochess') || won ? 1 : 0, won, won];
  same('battle', beaten);
  same('cures', business.cures);
  same('interns', crew);
  same('shops', ['city', 'paddington', 'wynnum'].reduce((sum, id) => sum + business.level(id), 0));
  same('allgames', PAGES.filter((p) => played.has(p.id)).length);
  same('pets', pets.size);
  same('outfits', owned.size);
  same('dailies', data.stamps);
  same('money', business.income(crew));
  same('look', heroStage(storage));
  const used = Object.values(legend.games ?? {}).filter((n) => n > 0).length;
  out.super = [Math.max(used, count(legend.used)), used, used];
  same('story', Array.isArray(story.done) ? story.done.length : Object.values(story.done ?? {}).filter(Boolean).length);
  same('training', GRADES.findLastIndex((g) => xp >= g.xp));
  same('bignight', Math.max(0, ...PAGES.map((p) => business.best(p.id))));
  same('bigday', readDiary(storage).bestDay);
  return out;
}
/** The story's trophy stays off the shelf until there is a story to finish. */
export const shelf = (storage) => TROPHIES.filter((t) => t.id !== 'story' || storage?.getItem?.('pharmageddon.story.v1'));

const met = (earn, data) => (earn.stamps ? data.stamps >= earn.stamps : earn.grades ? total(data.medals) >= earn.grades : data.medals[earn.trophy] >= earn.grade);
const total = (medals) => Object.values(medals).reduce((a, b) => a + b, 0);

// ---- Today's scripts --------------------------------------------------------
// The same date gives everyone the same games, and a target to suit each player.
function dice(text) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}
const round = (n) => { const step = n < 100 ? 10 : n < 1000 ? 50 : 250; return Math.max(step, Math.round(n / step) * step); };

/** Write the day's three: one game to do well in, some curing, and a wild card. */
export function prescribe(storage, now = Date.now()) {
  const day = dayOf(now), roll = dice(`${day} dose`), business = openBusiness(storage), legend = readSave(storage, 'pharmageddon.legend');
  const games = PAGES.filter((p) => p.id !== 'autochess'); // a whole season is too long to ask of a day
  const { id } = games[Math.floor(roll() * games.length)], best = business.best(id);
  const first = best > 0 ? { kind: 'takings', game: id, need: round(Math.min(best, GOOD_DAY[id]) * 0.6) } : { kind: 'goes', game: id, need: 1 };
  const wild = [{ kind: 'variety', need: 2 + Math.floor(roll() * 2) }, { kind: 'street', need: 6 + Math.floor(roll() * 3) * 2 }, { kind: 'earn', need: 200 + Math.floor(roll() * 4) * 100 }];
  if (count(legend.used)) wild.push({ kind: 'super', need: 1, from: count(legend.used) });
  return { day, list: [first, { kind: 'cures', need: 40 + Math.floor(roll() * 5) * 10 }, wild[Math.floor(roll() * wild.length)]], paid: [] };
}
/** How much of a script has been done today. */
export function filled(script, storage, now = Date.now()) {
  const diary = readDiary(storage, now), games = Object.values(diary.games);
  const n = { takings: () => diary.games[script.game]?.top ?? 0, goes: () => diary.games[script.game]?.goes ?? 0, cures: () => curesToday(diary), street: () => diary.street, variety: () => games.length, earn: () => games.reduce((sum, g) => sum + g.takings, 0), super: () => count(readSave(storage, 'pharmageddon.legend').used) - count(script.from) }[script.kind]?.() ?? 0;
  return Math.max(0, Math.min(script.need, Math.floor(n)));
}
const money = (n) => `$${n.toLocaleString('en-AU')}`;
/** A script in words. `name` turns a game's id into its name. */
export function scriptText({ kind, game, need }, name) {
  return {
    takings: () => `Take ${money(need)} in one go of ${name(game)}`, goes: () => `Finish a go of ${name(game)}`, cures: () => `Cure ${need} zombies, anywhere`,
    street: () => `Cure ${need} zombies in the street`, variety: () => `Play ${need} different games`, earn: () => `Take ${money(need)} across any games`, super: () => 'Use Maximum Daily Dose',
  }[kind]();
}

// ---- Handing things over ------------------------------------------------------
/** Pay for whatever has been earned since last time, and return the news:
 *  { type: script | stamp | card | trophy | outfit | pet, … }. The first time,
 *  a player who already has a history gets it all at once, marked `past`. */
export function settle(storage, now = Date.now()) {
  if (!storage) return [];
  const data = read(storage), news = [], day = dayOf(now), business = openBusiness(storage), before = JSON.stringify(data);
  const past = !data.started && business.cures > 0;
  data.started = true;
  if (data.scripts?.day !== day) data.scripts = prescribe(storage, now);
  const s = data.scripts;
  if (!Array.isArray(s.paid)) s.paid = [];
  let pay = 0;
  s.list.forEach((script, i) => {
    if (s.paid.includes(i) || filled(script, storage, now) < script.need) return;
    s.paid.push(i); pay += PAY.script;
    news.push({ type: 'script', script, cash: PAY.script });
  });
  if (s.paid.length === s.list.length && data.stamped < day) { // winding the clock back earns nothing
    data.stamped = day; data.stamps++; pay += PAY.day;
    news.push({ type: 'stamp', stamps: data.stamps, cash: PAY.day });
    if (data.stamps % CARD === 0) { pay += PAY.card; news.push({ type: 'card', cash: PAY.card }); }
  }
  if (pay) business.earn(pay);
  // One prize can earn another, so go round until nothing changes.
  for (let more = true; more;) {
    more = false;
    const at = progress(storage, data);
    for (const t of TROPHIES) {
      let grade = 0;
      while (grade < 3 && at[t.id][grade] >= t.need[grade]) grade++;
      if (grade > data.medals[t.id]) { data.medals[t.id] = grade; more = true; news.push({ type: 'trophy', id: t.id, grade, past }); }
    }
    for (const [type, prizes, kept] of [['outfit', OUTFITS, data.outfits], ['pet', PET_PRIZES, data.pets]]) for (const [id, prize] of Object.entries(prizes)) {
      const earn = type === 'outfit' ? prize.earn : prize;
      if (earn && !kept.includes(id) && met(earn, data)) { kept.push(id); more = true; news.push({ type, id, past }); }
    }
  }
  if (JSON.stringify(data) !== before) write(storage, data);
  return news;
}

/** The whole collection, for the staff room. */
export function openCollection(storage, now = Date.now()) {
  const data = read(storage);
  return {
    ...data, medalCount: total(data.medals),
    scripts: (data.scripts?.day === dayOf(now) ? data.scripts : prescribe(storage, now)).list.map((script) => ({ ...script, done: filled(script, storage, now) })),
    progress: progress(storage, data),
    /** How close a prize is: { have, need }. */
    towards(earn) {
      if (earn.stamps) return { have: data.stamps, need: earn.stamps };
      if (earn.grades) return { have: total(data.medals), need: earn.grades };
      const t = TROPHIES.find((q) => q.id === earn.trophy);
      return { have: this.progress[earn.trophy][earn.grade - 1], need: t.need[earn.grade - 1] };
    },
    /** Prizes not looked at yet get a New sticker. */
    isNew: (key) => !data.seen.includes(key),
    look(keys) { const latest = read(storage); latest.seen = [...new Set([...latest.seen, ...keys])]; write(storage, latest); },
  };
}

/** One line of news in words, or '' for what isn't worth a line. */
export function newsText(n) {
  if (n.type === 'trophy') return `${GRADE_NAMES[n.grade]} trophy: ${TROPHIES.find((t) => t.id === n.id).name}.`;
  if (n.type === 'outfit') return `New outfit: ${OUTFITS[n.id].name}.`;
  if (n.type === 'pet') return `New pet intern: ${PET_NAMES[n.id]}.`;
  if (n.type === 'stamp') return `All three scripts filled. Stamp ${n.stamps} earned, and ${money(n.cash)}.`;
  if (n.type === 'card') return `A full card of stamps. ${money(n.cash)} bonus.`;
  return `Script filled: ${money(n.cash)}.`;
}
/** The news as a few short lines, best first. */
export function headlines(news, most = 3) {
  if (news.some((n) => n.past)) {
    const got = (type) => news.filter((n) => n.type === type && n.past).length, some = (n, one, many) => (n ? [`${n} ${n === 1 ? one : many}`] : []);
    const list = [...some(got('trophy'), 'trophy', 'trophies'), ...some(got('outfit'), 'outfit', 'outfits'), ...some(got('pet'), 'pet intern', 'pet interns')];
    return [`Your work so far has earned ${list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0]}. See them in the staff room.`];
  }
  const rank = ['outfit', 'pet', 'card', 'trophy', 'stamp', 'script'], sorted = [...news].sort((a, b) => rank.indexOf(a.type) - rank.indexOf(b.type));
  const lines = sorted.slice(0, most).map(newsText);
  if (sorted.length > most) lines.push(`And ${sorted.length - most} more in the staff room.`);
  return lines;
}

/** How many of today's scripts are filled, out of how many. */
export function tally(storage, now = Date.now()) {
  const { scripts } = openCollection(storage, now);
  return [scripts.filter((s) => s.done >= s.need).length, scripts.length];
}

let told = { goes: -1, lines: [] };
/** For a game's end screen: what this go earned, and how today's scripts stand. */
export function endNews(storage) {
  if (!storage) return '';
  const goes = Object.values(readDiary(storage).games).reduce((sum, g) => sum + g.goes, 0);
  const news = settle(storage);
  // An end screen can be drawn twice, and must still say what the go earned.
  if (news.length || told.goes !== goes) told = { goes, lines: headlines(news) };
  const [done, all] = tally(storage);
  return `${told.lines.map((l) => `<p><b>${l}</b></p>`).join('')}<p>Today’s scripts: ${done} of ${all} filled.</p>`;
}
