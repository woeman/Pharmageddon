// The zombie roster, shared by every mode. No drawing and no mode rules here.
// Names and cured lines are in data/world.json, under the same ids.
//
// doses:  how much medicine it takes to cure one
// speed:  fraction of a mode's approach covered per second
// spend:  what the cured customer pays, before bonuses
// damage: how badly it hurts the pharmacy if it gets in
// steals: dollars a thief takes from the till
// look:   what src/shared/sprites.js needs to draw it

export const ZOMBIES = {
  shuffler: {
    doses: 2, speed: 0.075, spend: 12, damage: 1, size: 1,
    look: { art: 'bowls', shirt: '#d8542f', hair: '#7a3b1d' },
  },
  jogger: {
    doses: 1, speed: 0.15, spend: 10, damage: 1, size: 0.92,
    look: { art: 'gym', shirt: '#ff4f9a', hair: '#2b1b3d', hat: 'sweatband' },
  },
  tradie: {
    doses: 5, speed: 0.055, spend: 34, damage: 1, size: 1.15,
    look: { art: 'tradie', shirt: '#ffb21a', hair: '#3a2415', hat: 'hardhat', vest: true },
  },
  sunburnt: {
    doses: 2, speed: 0.085, spend: 25, damage: 1, size: 1, weave: 0.18,
    look: { art: 'tourist', shirt: '#2fd0c0', hair: '#c9762b', hat: 'sunnies' },
  },
  council: {
    doses: 3, speed: 0.055, spend: 40, damage: 1, size: 1.05,
    look: { shirt: '#ff8a1f', hair: '#4a3a2a', hat: 'hardhat', vest: true },
  },
  // Not a zombie and can't be cured. A dose just shoos it; miss it and it
  // steals from the till.
  ibis: {
    doses: 1, speed: 0.125, spend: 0, damage: 0, size: 0.72, weave: 0.5, steals: 25,
    look: { art: 'ibis', body: 'ibis' },
  },
  intern: {
    doses: 4, speed: 0.06, spend: 0, damage: 1, size: 1, joins: true,
    look: { art: 'intern', shirt: '#f4efff', hair: '#5b2a86', lanyard: true },
  },
  influencer: {
    doses: 2, speed: 0.07, spend: 35, damage: 1, size: 1,
    look: { shirt: '#b48be8', hair: '#f0c04a' },
  },
  backpacker: {
    doses: 4, speed: 0.06, spend: 24, damage: 1, size: 1.08,
    look: { shirt: '#6aa84f', hair: '#d9a441' },
  },
  // One rider of a bunch. The bunch is worth what one good customer is.
  peloton: {
    doses: 1.5, speed: 0.14, spend: 12, damage: 1, size: 0.95,
    look: { shirt: '#f2d21f', hair: '#2b1b3d' },
  },
  frontrower: {
    doses: 9, speed: 0.06, spend: 45, damage: 2, size: 1.3,
    look: { shirt: '#7a1f3d', hair: '#3a2a20' },
  },
  piano: {
    doses: 70, speed: 0.03, spend: 260, damage: 4, size: 1.8, boss: true,
    look: { shirt: '#c8452f', hair: '#3a2a20' },
  },
  // The staff and visitors of Mount Carpark Plaza, after hours.
  guard: {
    doses: 1, speed: 0.06, spend: 28, damage: 1, size: 1.05,
    look: { shirt: '#4070be', hair: '#2b1b1b' },
  },
  browser: {
    doses: 1, speed: 0.05, spend: 22, damage: 1, size: 1,
    look: { shirt: '#f48c28', hair: '#78502c' },
  },
  cleaner: {
    doses: 1, speed: 0.1, spend: 38, damage: 1, size: 1,
    look: { shirt: '#569654', hair: '#2b1b1b' },
  },
  manager: {
    doses: 3, speed: 0.07, spend: 240, damage: 3, size: 1.15, boss: true,
    look: { shirt: '#26365c', hair: '#f4f4f0', suit: true },
  },
  // Bus people: one who won't pay, and one who can't remember parking it.
  evader: {
    doses: 1, speed: 0.12, spend: 20, damage: 1, size: 0.95,
    look: { shirt: '#3a3f55', hair: '#1f1a24' },
  },
  busdriver: {
    doses: 2, speed: 0.05, spend: 60, damage: 1, size: 1.05,
    look: { shirt: '#7fb2e5', hair: '#b9b4c4' },
  },
  // The night crew on The Big Bridge, asleep on the job.
  nightshift: {
    doses: 1, speed: 0.05, spend: 14, damage: 1, size: 1,
    look: { shirt: '#ff8a1f', hair: '#3a2415', vest: true },
  },
  sleepwalker: {
    doses: 1, speed: 0.06, spend: 22, damage: 1, size: 1,
    look: { shirt: '#8fb7e8', hair: '#5b3a22' },
  },
  priya: {
    doses: 1, speed: 0.05, spend: 0, damage: 1, size: 1, joins: true,
    look: { shirt: '#f4efff', hair: '#1c1420', lanyard: true },
  },
  draughtsman: {
    doses: 3, speed: 0, spend: 260, damage: 3, size: 2, boss: true,
    look: { shirt: '#c9b48a', hair: '#d9d4c8' },
  },
  // Up in the air: the woman from the weather report, and a retreat that won't land.
  forecaster: {
    doses: 1, speed: 0.05, spend: 50, damage: 1, size: 1,
    look: { shirt: '#e8a13c', hair: '#2b1b1b' },
  },
  retreat: {
    doses: 1, speed: 0.05, spend: 90, damage: 1, size: 1,
    look: { shirt: '#f4efe2', hair: '#b9b4c4' },
  },
  founder: {
    doses: 32, speed: 0.03, spend: 260, damage: 3, size: 1.3, boss: true,
    look: { shirt: '#8f9a3a', hair: '#3a2a20' },
  },
  bodycorp: {
    doses: 32, speed: 0.034, spend: 220, damage: 3, size: 1.75, boss: true,
    look: { art: 'chairman', shirt: '#4b2a7b', hair: '#c9c2d8', suit: true },
  },
};

const SKINS = ['#f0c39a', '#c98d5e', '#8c5a3a', '#e2a878'];

/** Make one zombie. `rng` returns 0..1, so tests can pass a seeded one. */
export function makeZombie(type, id, rng = Math.random) {
  const kind = ZOMBIES[type];
  if (!kind) throw new Error(`Unknown zombie type: ${type}`);
  return {
    id, type, kind: 'zombie',
    doses: kind.doses, maxDoses: kind.doses,
    speed: kind.speed * (0.9 + rng() * 0.2),
    skin: SKINS[Math.floor(rng() * SKINS.length)],
    phase: rng() * Math.PI * 2,
  };
}

/** Give medicine. Mutates the zombie, returns true at the moment it is cured (or shooed). */
export function dose(zombie, amount = 1) {
  if (zombie.kind !== 'zombie') return false;
  zombie.doses = Math.max(0, zombie.doses - amount);
  if (zombie.doses > 0) return false;
  zombie.kind = ZOMBIES[zombie.type].steals ? 'shooed' : 'customer';
  return true;
}
