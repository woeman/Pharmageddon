// Who and where: which picture each person and place in the story uses. Every
// place borrows the look of the game it belongs to.
const url = (path) => new URL(`../../assets/${path}.webp`, import.meta.url).href;

/** Backdrops. Two names are for wide and tall screens. */
const PLACES = {
  vista: 'town/vista', street: ['siege/street-wide', 'siege/street-tall'], southbank: ['swipe/south-bank-wide', 'swipe/south-bank-tall'], river: 'fling/river', marsh: 'garden/sky',
  ibis: 'chase/poster', hill: 'match/scene', club: 'league/club', storm: ['finale/sky-wide', 'finale/sky-tall'],
  bridge: 'story/bridge', busway: 'story/busway', summit: 'story/summit', rain: 'story/rain', label: 'story/label', oldshop: 'story/oldshop',
  sign: 'story/sign-before', 'sign-after': 'story/sign-after', flood: 'story/flood', team: 'story/finaleteam',
  bulk: 'battle/place-bulk', wellness: 'battle/place-wellness', heritage: 'battle/place-heritage', app: 'battle/place-app', night: 'battle/place-night', franchise: 'battle/place-franchise',
};
export const PLACE_NAMES = Object.keys(PLACES);
export const backdrop = (id, tall) => url([PLACES[id]].flat().at(tall ? -1 : 0));

/** People. The first drawings are strips: `cells` across, `w` by `h` each, and `looks` says which cell is which. */
const strip = (path, w, h, cells, looks = { calm: 0, shout: 1, sorry: 2 }) => ({ path, w, h, cells, looks });
const single = (path, w, h, more = {}) => ({ path, w, h, cells: 1, looks: { calm: 0 }, ...more });
const PEOPLE = {
  founder: strip('story/founder', 580, 660, 3),
  repeat: { ...strip('battle/pet-repeat', 560, 500, 6, { calm: 0, shout: 1, proud: 2, warm: 3, sorry: 4, laugh: 5 }), small: true, flip: true },
  ibis: single('chase/ibis-head', 529, 346, { small: true }),
  shuffler: single('characters/zombie-bowls', 221, 440), jogger: single('characters/zombie-gym', 237, 440),
  tradie: single('characters/cured-tradie', 247, 440),
};
for (const id of ['bulk', 'wellness', 'heritage', 'app', 'night', 'franchise']) PEOPLE[id] = strip(`battle/rival-${id}`, 580, 660, 3);
for (let stage = 1; stage <= 4; stage++) PEOPLE[`hero${stage}`] = strip(`battle/hero-${stage}`, 680, 660, 2, { calm: 0, shout: 1 });

/** Later poses are one picture each, assets/story/poses/<who>-<look>.webp, all 660 high. The width is first. */
const RIVAL = 'think shrug laugh point gasp warm show proud', HERO = 'think shrug point bow warm show proud sorry', STAFF = 'calm shout sorry think shrug laugh point gasp warm show proud cheer';
export const POSES = {
  bulk: [580, RIVAL], wellness: [580, RIVAL], heritage: [580, RIVAL], app: [640, RIVAL], night: [660, RIVAL], franchise: [580, RIVAL],
  founder: [760, 'wave point laugh proud think shrug warm show'],
  hero1: [680, HERO], hero2: [680, HERO], hero3: [680, HERO], hero4: [680, HERO],
  priya: [680, STAFF], mack: [680, STAFF], bao: [680, STAFF], tilly: [680, STAFF], sione: [680, STAFF], fergus: [680, STAFF], gus: [680, STAFF], juno: [680, STAFF],
};
for (const p of Object.values(POSES)) p[1] = p[1].split(' ');

/** The best picture of someone for a list of `looks`, or nothing if they are never drawn.
 *  `room` is how wide their widest picture is for its height, so they stay one size. */
export function portrait(id, stage = 1, looks = ['calm']) {
  const who = id === 'hero' ? `hero${stage}` : id, p = PEOPLE[who], [w, drawn] = POSES[who] ?? [0, []];
  if (!p && !w) return null;
  for (const look of [...looks, 'calm']) {
    if (drawn.includes(look)) return { url: url(`story/poses/${who}-${look}`), look, w, h: 660, cells: 1, cell: 0, room: w / 660 };
    if (p && look in p.looks) return { ...p, url: url(p.path), look, cell: p.looks[look], room: Math.max(w / 660, p.w / p.h) };
  }
  return null;
}
export const known = (id) => id === 'mum' || id === '' || Boolean(portrait(id));
