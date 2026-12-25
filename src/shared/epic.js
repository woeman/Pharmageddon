// What makes a hit feel big, for every mode: hit-stop, slow motion, camera
// kicks, streak milestones, the calmer setting, and the hero's super move,
// Maximum Daily Dose. Drawing stays with each mode, so each keeps its own style.
import { sound } from './sound.js';
import { paintAhead, styleButton } from './style.js';
import { voice } from './voice.js';

let storage = null;
try { storage = globalThis.localStorage ?? null; } catch { /* blocked: this visit only */ }
const read = (key) => { try { return storage?.getItem(key) ?? null; } catch { return null; } };
const write = (key, value) => { try { storage?.setItem(key, value); } catch { /* this visit only */ } };
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

/** Add these to a mode's sound.names. */
export const EPIC_SOUNDS = ['epic-ready', 'epic-wind', 'epic-strike', 'epic-heavy', 'epic-combo', 'epic-boss'];

// ---- The calmer setting ---------------------------------------------------
const CALM = 'pharmageddon.calm';
const device = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
const root = globalThis.document?.documentElement;

/** `feel.calm` is true for softer effects: no shaking, zooming, flashing or
 *  hit-stop. Read it every time rather than keeping a copy, as the player can
 *  switch it mid-game. Pages also get a `calm` class on <html> for their CSS. */
export const feel = {
  get calm() { const v = read(CALM) ?? chosen; return v === null ? Boolean(device?.matches) : v === '1'; },
  set calm(on) { chosen = on ? '1' : '0'; write(CALM, chosen); dress(); },
  label: () => (feel.calm ? 'Effects are calm' : 'Effects are epic'),
  /** For a pause screen: put button() in its HTML, and toggle as its action. The art style comes with it. */
  button: (kind = 'go quiet') => `${feel.only(kind)}${styleButton(kind)}`,
  only: (kind) => `<button class="${kind}" id="feel">${feel.label()}</button>`,
  toggle() { feel.calm = !feel.calm; const b = document.getElementById('feel'); if (b) b.textContent = feel.label(); },
};
let chosen = null; // for when saving is blocked
function dress() { root?.classList.toggle('calm', feel.calm); }
dress();
device?.addEventListener?.('change', dress);

// ---- Impact ---------------------------------------------------------------
export const STREAKS = [5, 10, 20, 35, 50, 75, 100, 150, 200];
const FLASH_GAP = 0.5; // seconds: two a second at most, under the three that can harm

const now = () => (globalThis.performance?.now() ?? 0) / 1000;
let stop = 0, stopAt = -9, slowFor = 0, slowRate = 1, shake = 0, punch = 0, focus = null, clock = 0, flashAt = -9;

export const impact = {
  /** Call once a frame with the real time passed. Returns how much time the
   *  rules and the drawing should move on by. */
  time(dt) {
    clock += dt;
    shake = Math.max(0, shake - dt * 2.6);
    punch = Math.max(0, punch - dt * 5);
    if (stop > 0) { stop -= dt; return 0; }
    if (slowFor > 0) { slowFor -= dt; return dt * slowRate; }
    return dt;
  },
  /** Something landed. `weight` is 0 to 1: 0.2 for a plain cure, 0.5 for a big
   *  one, 1 for a boss or a special move. `at` is where, in the units given to
   *  camera(). `still` false skips the hit-stop, for modes that keep time. */
  hit(weight, { at = null, still = true, quiet = false } = {}) {
    if (weight >= 0.5 && !quiet) sound.play('epic-heavy', 3 - weight * 5);
    if (feel.calm) return;
    if (weight >= 0.5) globalThis.navigator?.vibrate?.(Math.round(10 + weight * 35));
    shake = Math.max(shake, weight * 1.1);
    if (weight >= punch) { punch = weight; focus = at; }
    // Never stutter: small hits don't stop time, and stops keep their distance.
    if (still && weight >= 0.35 && now() - stopAt > 0.3) { stopAt = now(); stop = 0.03 + weight * 0.07; }
  },
  /** Slow motion for `seconds` of real time. Save it for bosses and last cures. */
  slow(seconds, rate = 0.3) { if (!feel.calm) { slowFor = seconds; slowRate = rate; } },
  /** How bright a whole-screen flash may be, 0 to 1. Zero when it is too soon
   *  after the last one, or when the player wants calm. */
  flash(strength = 1) {
    if (feel.calm || now() - flashAt < FLASH_GAP) return 0;
    flashAt = now();
    return clamp(strength);
  },
  /** Shakes and zooms a canvas. Call inside save() and restore(), before drawing
   *  the world. It zooms in enough that a shake never shows the edges. */
  camera(c, W, H, size = 1) {
    if (feel.calm || (!shake && !punch)) return;
    const far = shake * shake * 9 * size, x = Math.sin(clock * 71) * far, y = Math.cos(clock * 57) * far;
    const zoom = 1 + punch * punch * 0.045 + (2 * far) / Math.min(W, H);
    const fx = focus?.x ?? W / 2, fy = focus?.y ?? H / 2;
    c.translate(fx + x, fy + y); c.scale(zoom, zoom); c.translate(-fx, -fy);
  },
  /** The same for modes that move their own camera: { x, y, zoom }, x and y from -1 to 1. */
  get kick() {
    if (feel.calm) return { x: 0, y: 0, zoom: 1 };
    return { x: Math.sin(clock * 71) * shake * shake, y: Math.cos(clock * 57) * shake * shake, zoom: 1 + punch * punch * 0.045 };
  },
  /** Call as a streak grows. Returns 1 and up when it reaches a milestone, else 0. */
  streak(n) {
    const tier = STREAKS.indexOf(n) + 1;
    if (tier) sound.play('epic-combo', (tier - 1) * 2);
    return tier;
  },
  /** Forget everything in flight, for a new game. */
  clear() { stop = slowFor = shake = punch = 0; focus = null; },
};

// ---- Maximum Daily Dose ---------------------------------------------------
// Cures in any mode fill one flask, shared by the whole game and kept between
// visits. A full flask is one super move, once a game. It takes about three
// games to fill, so it is a treat and not something a mode has to balance around.
const LEGEND = 'pharmageddon.legend';
export const LEGEND_NAME = 'Maximum Daily Dose';

function flask() {
  let saved = null;
  try { saved = JSON.parse(read(LEGEND)); } catch { /* unreadable: start again */ }
  return { charge: clamp(Number(saved?.charge) || 0), used: Math.max(0, Number(saved?.used) || 0), games: saved?.games && typeof saved.games === 'object' ? saved.games : {} };
}

const FLASK = 'M18 4h12M20 4v13L7.5 38a4.5 4.5 0 0 0 4 6.5h25a4.5 4.5 0 0 0 4-6.5L28 17V4';

/** Sets up the super move for a mode. Needs src/shared/epic.css on the page.
 *
 *  id      the mode's id in modes.js
 *  worth   how much of a flask one cure fills
 *  image   () => the picture of the hero to show, as a URL
 *  line    what he says. He never jokes
 *  live    () => true while the player is playing: not paused, over or in a menu
 *  can     () => true when it would do something, so it isn't wasted on an empty street
 *  strike  () => what it does in this mode. Called as the scene ends
 *
 *  In the frame loop call update(), and skip the frame while `busy`. */
export function createLegend({ id, worth, image, line, live, can = () => true, strike }) {
  let state = flask(), spent = false, busy = false, dirty = false, picture = null, told = state.charge >= 1;

  const button = document.createElement('button');
  button.id = 'legend-go';
  button.hidden = true;
  button.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true"><clipPath id="legend-glass"><path d="${FLASK}"/></clipPath>
    <g clip-path="url(#legend-glass)"><rect class="glass" width="48" height="48"/><rect class="dose" y="4" width="48" height="41"/></g><path class="rim" d="${FLASK}"/></svg>`;
  const scene = document.createElement('div');
  scene.id = 'legend';
  scene.className = `legend-${id}`;
  scene.hidden = true;
  document.body.insertBefore(button, document.getElementById('panel')?.closest('body > *') ?? null);
  document.body.append(scene);
  const dose = button.querySelector('.dose');

  const save = () => { if (dirty) { dirty = false; write(LEGEND, JSON.stringify(state)); } };
  addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
  const ready = () => state.charge >= 1 && !spent;
  const full = () => ready() && can();

  let shown = '';
  function paint() {
    const on = live(), key = `${on}${state.charge}${spent}${on && full()}`;
    if (key === shown) return;
    shown = key;
    button.hidden = !on;
    button.disabled = !full();
    button.classList.toggle('full', full());
    dose.style.transform = `translateY(${(1 - state.charge) * 41}px)`;
    button.setAttribute('aria-label', full() ? `${LEGEND_NAME} is ready. Press U` : `${LEGEND_NAME}: ${ready() ? 'nobody to cure yet' : `${Math.floor(state.charge * 100)} percent${spent ? ', ready again next game' : ''}`}`);
    if (ready() && !picture) { picture = new Image(); picture.src = image(); paintAhead([picture.src]); } // so it is there when it is needed
  }

  async function use() {
    if (busy || !full() || !live()) return false;
    busy = true; spent = true;
    state = flask(); state.charge = 0; state.used += 1; state.games[id] = (state.games[id] ?? 0) + 1;
    dirty = true; save(); told = false; paint();
    await play();
    busy = false;
    impact.clear();
    sound.play('epic-strike');
    strike();
    impact.hit(1, { quiet: true, still: false });
    impact.slow(0.7, 0.35);
    return true;
  }

  /** The scene: he appears, says his line, and it lands. A tap skips it. */
  function play() {
    sound.play('epic-wind');
    scene.innerHTML = `<div class="veil"></div><div class="slab"><i></i><img alt=""></div><p class="line"></p><p class="name"></p>`;
    scene.querySelector('img').src = image();
    scene.querySelector('.line').textContent = line;
    voice.say('hero', line, { loud: true, most: 4 }); // there's only a second
    scene.querySelector('.name').innerHTML = LEGEND_NAME.split(' ').map((w, i) => `<span style="--i:${i}">${w}</span>`).join(' ');
    scene.classList.remove('out');
    scene.hidden = false;
    return new Promise((done) => {
      const began = now();
      let over = false;
      const end = () => { if (over) return; over = true; clearTimeout(timer); voice.stop(); scene.classList.add('out'); setTimeout(() => { scene.hidden = true; scene.innerHTML = ''; }, 200); scene.onpointerdown = null; done(); };
      const timer = setTimeout(end, 1100);
      scene.onpointerdown = (e) => { e.preventDefault(); e.stopPropagation(); if (now() - began > 0.35) end(); };
    });
  }

  button.addEventListener('click', () => { sound.unlock(); use(); });
  addEventListener('keydown', (e) => { if (!e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'u') use(); });

  return {
    get busy() { return busy; },
    get full() { return full(); },
    use,
    update: paint,
    /** A new game starts: the move can be used again. */
    fresh() { save(); state = flask(); spent = false; shown = ''; impact.clear(); },
    /** Call for every cure the player earns, never in a demo. */
    cure(n = 1) {
      if (busy || state.charge >= 1) return;
      state.charge = clamp(state.charge + worth * n);
      if (state.charge > 0.999) state.charge = 1;
      dirty = true;
      if (ready() && !told) { told = true; sound.play('epic-ready'); save(); }
    },
    /** A mode's end screen: keep what was earned. */
    save,
    /** For tests and the console. */
    fill() { state.charge = 1; dirty = true; save(); },
  };
}
