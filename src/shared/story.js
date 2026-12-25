// Where the player is in the story, and what they have chosen and found. No
// drawing and no words here: those are in src/story/ and data/story.json.
//
// Every game stays open the whole time. The story points at one game after
// another, and a chapter has three beats: its opening scene, its game, and its
// closing scene. Nothing here locks a door except the last boss's.
import { readSave } from './progress.js';

export const STORY = 'pharmageddon.story.v1', FINALE = 'pharmageddon.finale.v1';
const BATTLE = 'pharmageddon.battle.v1';
/** One game each, in order. The ids are the modes' ids. */
export const CHAPTERS = ['siege', 'swipe', 'fling', 'battle', 'garden', 'stealth', 'chase', 'tower', 'match', 'runner', 'autochess', 'platform', 'glide', 'finale'];
export const RIVALS = ['bulk', 'wellness', 'heritage', 'app', 'night', 'franchise'];
export const SCRAPS = 12;

const object = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const strings = (v) => (Array.isArray(v) ? [...new Set(v.filter((x) => typeof x === 'string'))] : []);

/** The save, with anything a damaged one made up thrown away. */
function read(storage) {
  const saved = readSave(storage, STORY), done = strings(saved.done);
  // Chapters only ever finish in order, so keep the unbroken run from the start.
  const reached = CHAPTERS.findIndex((id) => !done.includes(id));
  return {
    done: CHAPTERS.slice(0, reached < 0 ? CHAPTERS.length : reached),
    seen: saved.seen === true, played: saved.played === true,
    flags: Object.fromEntries(Object.entries(object(saved.flags)).filter(([, v]) => typeof v === 'string')),
    allies: Object.fromEntries(RIVALS.filter((id) => object(saved.allies)[id] === true).map((id) => [id, true])),
    errands: Object.fromEntries(Object.entries(object(saved.errands)).filter(([id, n]) => RIVALS.includes(id) && Number.isInteger(n) && n >= 0)),
    scraps: Array.isArray(saved.scraps) ? [...new Set(saved.scraps.filter((n) => Number.isInteger(n) && n >= 0 && n < SCRAPS))] : [],
    read: strings(saved.read), secret: saved.secret === true,
  };
}

/** A finished game, from the business. Counts if it is the one the story is waiting for. */
export function noteStory(storage, mode) {
  const data = read(storage);
  if (CHAPTERS[data.done.length] !== mode || !data.seen || data.played) return;
  try { storage?.setItem(STORY, JSON.stringify({ ...data, played: true })); } catch { /* play on unsaved */ }
}

/** For other parts of the game: { done: [ids], chapter: 1 to 14, finished }. */
export function storyProgress(storage) {
  const { done } = read(storage);
  return { done, chapter: Math.min(CHAPTERS.length, done.length + 1), finished: done.length === CHAPTERS.length };
}

export function openStory(storage) {
  let data = read(storage);
  const save = () => { try { storage?.setItem(STORY, JSON.stringify(data)); } catch { /* play on unsaved */ } };
  const story = {
    /** The chapter's id, or undefined once it is all over. */
    get chapter() { return CHAPTERS[data.done.length]; },
    get number() { return Math.min(CHAPTERS.length, data.done.length + 1); },
    get finished() { return data.done.length === CHAPTERS.length; },
    get done() { return data.done; },
    /** Which part of the story it is, 0 to 3, and 4 for afterwards. */
    get part() { return data.done.length >= 14 ? 4 : data.done.length >= 12 ? 3 : Math.floor(data.done.length / 4); },
    /** What comes next: 'open', 'play', 'close' or 'over'. */
    get beat() {
      if (story.finished) return 'over';
      if (!data.seen) return 'open';
      // The last boss has to be cured and a rival has to be beaten. The rest just have to be played.
      const won = story.chapter === 'finale' ? readSave(storage, FINALE).won === true : story.chapter === 'battle' ? data.played && Object.values(object(readSave(storage, BATTLE).beaten)).some(Boolean) : data.played;
      return won ? 'close' : 'play';
    },
    opened() { data.seen = true; save(); },
    /** For a player who had already done this game before the story got there. */
    skipGame() { if (story.chapter === 'finale') return; data.seen = data.played = true; save(); },
    closed() { if (story.beat !== 'close') return; data.done.push(story.chapter); data.seen = data.played = false; save(); },

    get flags() { return data.flags; },
    choose(flag, value) { data.flags[flag] = value; save(); },
    ally: (id) => data.allies[id] === true,
    get allies() { return Object.keys(data.allies); },
    /** Is a scene's condition met? 'ally.bulk', 'dazza=kind', or 'posted' for Beryl's card; any with ! in front. */
    holds(when) {
      const not = when.startsWith('!'), test = not ? when.slice(1) : when, [key, value] = test.split('=');
      const yes = value !== undefined ? data.flags[key] === value : key === 'posted' ? story.ally('heritage') || data.errands.heritage > 0 : key.startsWith('ally.') ? story.ally(key.slice(5)) : key in data.flags;
      return yes !== not;
    },

    /** How far along a favour is: undefined not asked, then the step it is on. */
    errand: (id) => (story.ally(id) ? undefined : data.errands[id]),
    startErrand(id) { data.errands[id] ??= 0; save(); },
    nextStep(id) { data.errands[id] += 1; save(); },
    befriend(id) { delete data.errands[id]; data.allies[id] = true; save(); },

    get scraps() { return data.scraps; },
    find(n) { if (!data.scraps.includes(n)) { data.scraps.push(n); save(); } },
    get secret() { return data.secret; },
    sawSecret() { data.secret = true; save(); },

    /** Messages, by key such as 'mum:siege'. */
    hasRead: (key) => data.read.includes(key),
    markRead(key) { if (!data.read.includes(key)) { data.read.push(key); save(); } },
    /** Look at the save again, after another page may have changed it. */
    refresh() { data = read(storage); },
  };
  return story;
}
