// The rules of Pecking Order, with no drawing. A turn goes:
//   the rival's pet has already decided, and shows a tell
//   useMedicine() or swap(), if wanted
//   choose() reveals both sides and says who won the clash
//   land() applies the hit, once the player has had a chance to time it
// Things worth showing are pushed to b.events.
import { ATTITUDES, BEATS, RULES, TIMING, BONUS, PETS, GRADES, TRAINING, BAG, PUFF_PER_GRADE, gradeOf, rivalFor } from './config.js';

const has = (f, key) => f.training.filter((k) => k === key).length;

/** A pet of ours, ready to battle. */
export function makePet(id, { xp = 0, training = [] } = {}) {
  const base = PETS[id], f = { id, training };
  f.max = base.puff + gradeOf(xp) * PUFF_PER_GRADE + has(f, 'puff') * 4;
  for (const a of ATTITUDES) f[a] = base[a] + has(f, a);
  return Object.assign(f, { signature: base.signature + Math.floor(gradeOf(xp) / 2), puff: f.max, grit: has(f, 'grit') * 2, last: null, repeats: 0, shield: false });
}

/** `perks` are the head starts bought at the pharmacies in town. */
export function createBattle({ rival, beaten = 0, pets, perks = {}, rng = Math.random }) {
  const r = rivalFor(rival, beaten);
  const b = {
    rng, rival: r, turn: 0, phase: 'choose', events: [],
    pets, at: 0, swapped: false,
    foe: { id: r.pet, training: [], max: r.puff, puff: r.puff, grit: 0, brash: r.brash, sly: r.sly, cute: r.cute, signature: r.signature, last: null, repeats: 0 },
    bag: Object.keys(BAG), dosed: false, yields: false, revealed: false,
    shift: 0, shuffles: [...(r.shuffles ?? [])],
    perfects: 0, clashes: 0, won: 0,
  };
  b.pets.slice(1).forEach((p) => { p.puff = Math.ceil(p.max * RULES.onCallPuff); });
  b.pets[0].grit = Math.min(RULES.grit, b.pets[0].grit + Math.round((perks.charge ?? 0) * 3));
  b.pets[0].max += (perks.braces ?? 0) * 2;
  b.pets[0].puff = b.pets[0].max;
  plan(b);
  return b;
}

export const mine = (b) => b.pets[b.at];

/** Damage an attitude would do now. Repeating yourself wears thin. */
export function power(f, move) {
  if (move === 'signature') return f.signature;
  const stale = f.last === move && !has(f, 'stale') ? f.repeats * RULES.stale : 0;
  return Math.max(1, f[move] - stale);
}

function pick(rng, weights) {
  let at = rng() * Object.values(weights).reduce((a, n) => a + n, 0);
  for (const [key, n] of Object.entries(weights)) if ((at -= n) <= 0) return key;
  return Object.keys(weights)[0];
}

// The rival's pet decides before we do, and never peeks at our choice.
function plan(b) {
  const { foe, rng, rival } = b;
  b.turn++;
  b.dosed = b.yields = b.revealed = false;
  if (foe.grit >= RULES.grit) { b.plan = 'signature'; b.tell = 'signature'; return; }
  const weights = Object.fromEntries(ATTITUDES.map((a) => [a, power(foe, a) + 1]));
  if (foe.last) weights[foe.last] *= 0.45;
  if (foe.puff < foe.max * 0.35) weights.cute *= 1.5; // it wants its puff back
  b.plan = pick(rng, weights);
  if (rng() < rival.blank) { b.tell = 'blank'; return; }
  let shown = b.plan;
  if (rng() < rival.bluff) shown = ATTITUDES[(ATTITUDES.indexOf(shown) + 1 + Math.floor(rng() * 2)) % 3];
  // After a shuffle, the body language for one attitude means another.
  shown = ATTITUDES[(ATTITUDES.indexOf(shown) + b.shift) % 3];
  b.tell = `${shown}${Math.floor(rng() * 2)}`;
}

export function useMedicine(b, id) {
  if (b.phase !== 'choose' || b.dosed || !b.bag.includes(id)) return false;
  const me = mine(b), med = BAG[id];
  b.bag.splice(b.bag.indexOf(id), 1);
  b.dosed = true;
  let worked = true;
  if (id === 'calmadownadol') { heal(b, me, med.puff); b.yields = true; }
  if (id === 'grrrglex') b.revealed = true;
  if (id === 'factor5000') me.shield = true;
  if (id === 'placebolol') {
    worked = b.rng() < med.chance;
    if (worked) { heal(b, me, med.puff); me.grit = RULES.grit; }
  }
  b.events.push({ type: 'medicine', id, worked });
  return true;
}

export const canSwap = (b) => b.phase === 'choose' && !b.swapped && b.pets[1 - b.at]?.puff > 0;
/** Bring in the other pet, once a battle, without losing the turn. */
export function swap(b) {
  if (!canSwap(b)) return false;
  b.at = 1 - b.at; b.swapped = true;
  b.events.push({ type: 'enter', pet: mine(b).id });
  return true;
}

function heal(b, f, amount) {
  const got = Math.min(amount, f.max - f.puff);
  f.puff += got;
  if (got) b.events.push({ type: 'heal', foe: f === b.foe, amount: got });
}

/** Commit to a move. Returns the clash, whose outcome is won, lost or tie. */
export function choose(b, move) {
  if (b.phase !== 'choose') return null;
  const me = mine(b), theirs = b.plan;
  if (move !== 'signature' && !ATTITUDES.includes(move)) return null;
  if (move === 'signature' && me.grit < RULES.grit) return null;
  let outcome = 'tie';
  if (move === 'signature') outcome = theirs === 'signature' ? 'tie' : 'won';
  else if (theirs === 'signature') outcome = 'lost';
  else if (BEATS[move] === theirs) outcome = 'won';
  else if (BEATS[theirs] === move || b.yields) outcome = 'lost';
  b.phase = 'clash';
  b.clash = { mine: move, theirs, outcome, tell: b.tell };
  return b.clash;
}

/** How good a tap was. `off` is seconds from the perfect moment. */
export function grade(b, off) {
  const slack = has(mine(b), 'timing') ? 1.5 : 1;
  const d = Math.abs(off);
  return d <= TIMING.perfect * slack ? 'perfect' : d <= TIMING.good * slack ? 'good' : 'miss';
}

function hurt(b, f, amount) {
  const dealt = Math.min(f.puff, amount);
  f.puff -= dealt;
  b.events.push({ type: 'hit', foe: f === b.foe, amount: dealt });
}

/** Finish the turn. `tap` is perfect, good or miss. */
export function land(b, tap = 'miss') {
  if (b.phase !== 'clash') return;
  const me = mine(b), { foe, clash } = b;
  const { mine: a, theirs: t, outcome } = clash;
  const bonus = BONUS[tap] ?? 0;
  const ours = power(me, a), hits = power(foe, t);
  if (tap === 'perfect') b.perfects++;
  b.clashes++;

  if (outcome === 'won') {
    b.won++;
    hurt(b, foe, ours + bonus);
    if (a === 'cute') heal(b, me, RULES.comfort + has(me, 'comfort') * 2);
    if (a === 'sly' && foe.grit > 0) { foe.grit--; me.grit = Math.min(RULES.grit, me.grit + 1); b.events.push({ type: 'pinch' }); }
  } else if (outcome === 'lost') {
    if (me.shield) { me.shield = false; b.events.push({ type: 'blocked' }); }
    else {
      hurt(b, me, Math.max(1, hits - bonus - has(me, 'brace')));
      if (t === 'cute') heal(b, foe, RULES.comfort);
    }
  } else {
    hurt(b, foe, Math.max(1, Math.ceil(ours / 2) + (bonus ? 1 : 0)));
    hurt(b, me, Math.max(1, Math.floor(hits / 2)));
  }

  for (const [f, move, won] of [[me, a, outcome === 'won'], [foe, t, outcome === 'lost']]) {
    f.grit = move === 'signature' ? 0 : Math.min(RULES.grit, f.grit + (won ? 2 : 1));
    f.repeats = f.last === move ? f.repeats + 1 : 1;
    f.last = move;
  }

  if (foe.puff <= 0) { b.phase = 'won'; b.events.push({ type: 'smoko', foe: true, pet: foe.id }, { type: 'won' }); return; }
  if (me.puff <= 0) {
    b.events.push({ type: 'smoko', foe: false, pet: me.id });
    const next = b.pets[1 - b.at];
    if (!next || next.puff <= 0) { b.phase = 'lost'; b.events.push({ type: 'lost' }); return; }
    b.at = 1 - b.at; b.swapped = true; // whoever steps in stays in
    b.events.push({ type: 'enter', pet: next.id });
  }
  if (b.shuffles.length && foe.puff <= foe.max * b.shuffles[0]) {
    while (b.shuffles.length && foe.puff <= foe.max * b.shuffles[0]) b.shuffles.shift();
    b.shift = (b.shift + 1) % 3;
    b.events.push({ type: 'shuffle' });
  }
  b.phase = 'choose';
  plan(b);
}

/** People in the queue who have already been cured. */
export function cured(b) {
  if (b.phase === 'won') return b.rival.queue;
  return Math.floor((b.rival.queue - 1) * (1 - b.foe.puff / b.foe.max));
}

/** What a finished battle is worth. Losing still pays for the few you cured. */
export function spoils(b) {
  const won = b.phase === 'won', cures = cured(b);
  const cash = won ? b.rival.prize + b.perfects * 5 : Math.round((b.rival.prize / b.rival.queue) * cures * 0.25);
  return { won, cures, cash, xp: won ? b.rival.xp : 1 };
}

/** Three kinds of training to choose from. */
export function offerTraining(pet, rng = Math.random) {
  const open = Object.keys(TRAINING).filter((k) => pet.training.filter((t) => t === k).length < TRAINING[k].max);
  const out = [];
  while (out.length < 3 && open.length) out.push(...open.splice(Math.floor(rng() * open.length), 1));
  return out;
}

const OWED = 'pharmageddon.battle.owed.v1';
/** Training that has been earned but not picked yet, kept so that closing the
 *  page can't lose it, or change what is on offer. */
export function openOwed(storage, roster) {
  let list = [];
  try { list = JSON.parse(storage?.getItem(OWED) ?? '[]'); } catch { /* unreadable: nothing owed */ }
  list = (Array.isArray(list) ? list : []).filter((o) => o && roster.pets.includes(o.pet) && Object.hasOwn(PETS, o.pet) && GRADES[o.grade]);
  const save = () => { try { storage?.setItem(OWED, JSON.stringify(list)); } catch { /* play on unsaved */ } };
  return {
    add(pet, g) { list.push({ pet, grade: g }); save(); },
    /** Who picks next, their new grade and what is on offer. */
    next(rng = Math.random) {
      while (list.length) {
        const o = list[0], fresh = offerTraining(roster.pet(o.pet), rng);
        if (!Array.isArray(o.offer) || !o.offer.length || !o.offer.every((k) => Object.hasOwn(TRAINING, k))) { o.offer = fresh; save(); }
        if (o.offer.length) return o;
        list.shift(); save();
      }
      return null;
    },
    settle() { list.shift(); save(); },
  };
}

/** Maximum Daily Dose: the pharmacist sees to the queue himself, and the rival's
 *  pet loses 40% of its puff. That can finish a tired pet, never a fresh one. */
export function legend(b) {
  if (b.phase !== 'choose') return false;
  b.events.push({ type: 'legend' });
  hurt(b, b.foe, Math.ceil(b.foe.max * 0.4));
  if (b.foe.puff <= 0) { b.phase = 'won'; b.events.push({ type: 'smoko', foe: true, pet: b.foe.id }, { type: 'won' }); }
  return true;
}
