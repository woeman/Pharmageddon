// Runs Pop Goes the Blister in the page: input, screens and the frame loop.
import { openBusiness, comboMultiplier } from '../../shared/economy.js';
import { ZOMBIES } from '../../shared/zombies.js';
import { heroReveal, loadArt } from '../../shared/sprites.js';
import { heroStage } from '../../shared/progress.js';
import { modeLinks, payLine, townLink } from '../../shared/modes.js';
import { firstTime, howToButton } from '../../shared/howto.js';
import { loadWorld } from '../../shared/world.js';
import { sound } from '../../shared/sound.js';
import { EPIC_SOUNDS, createLegend, feel, impact } from '../../shared/epic.js';
import { createSwipe, startSession, step, swipe, strokeSpent, legend as strike, takeSample } from './sim.js';
import { SESSIONS, SAMPLES, sessionPlan } from './config.js';
import { createPlayer } from './player.js';
import { createBlade } from './blade.js';
import { createView } from './view.js';
import { offerInstall } from '../../shared/install.js';

const $ = (id) => document.getElementById(id);
const panel = $('panel');
let storage = null;
try { storage = window.localStorage; } catch { /* blocked: play unsaved */ }

const business = openBusiness(storage);
const GROANS = ['groan-1', 'groan-2', 'groan-3', 'groan-hungry'];
sound.names = ['pop', 'foil', 'toad', 'croak', 'dose', 'cure', 'sale', 'buy', 'raid', 'slam', ...GROANS, 'sting-cured', 'sting-wave-clear', 'sting-game-over', 'swipe-calm', 'swipe-frantic', 'boss', ...EPIC_SOUNDS];
const world = await loadWorld();
const mode = world.mode('swipe');
const view = createView($('street'), { curedLine: world.curedLine });
let game = null;
let demo = null; // a pretend player, while the title screen is up
let paused = false;
let banked = false;
let wait = 0;    // a beat between the end of a session and its results
const legend = createLegend({
  id: 'swipe', worth: 1 / 600, line: 'Everyone finishes the course.',
  image: () => new URL(`../../../assets/swipe/characters/hero-${heroStage(storage)}-throw.webp`, import.meta.url),
  live: () => Boolean(game) && !demo && !paused && game.phase === 'session' && panel.matches(':empty'),
  can: () => game.folk.some((z) => z.kind === 'zombie'),
  strike: () => { lift(); strike(game); },
});

// ---- Screens ------------------------------------------------------------
function show(html, actions = {}, dim = true) {
  panel.className = dim ? 'dim' : '';
  panel.innerHTML = html;
  for (const [id, run] of Object.entries(actions)) {
    $(id).addEventListener('click', () => { sound.unlock(); run(); });
  }
  panel.scrollTop = 0;
}
function hide() { panel.innerHTML = ''; panel.className = ''; }
/** For screens that turn up mid-tap: wait a moment before the buttons work, so
 *  the last frantic taps of a shift don't buy something or skip ahead. */
function settle() {
  panel.classList.add('settling');
  setTimeout(() => panel.classList.remove('settling'), 600);
}
const soundLabel = () => (sound.muted ? 'Sound is off' : 'Sound is on');
function toggleSound() { sound.muted = !sound.muted; $('sound').textContent = soundLabel(); }

function titleScreen() {
  loadArt('swipe', heroStage(storage));
  $('hud').hidden = true;
  view.clear();
  game = createSwipe({ width: view.width });
  demo = createPlayer({ rate: 1.3, wobble: 2, care: 1, aim: 1 });
  startSession(game);
  const best = business.best('swipe');
  show(`<div class="title"><div class="card">
    <h1>Pharmageddon</h1>
    <h2>${mode.name}</h2>
    <p>Swipe along the flying packs to pop the tablets out. They rain on the zombies below, who feel much better and buy something. Leave the cane toads alone.</p>
    ${best ? `<p>Your best takings here: $${best}</p>` : ''}
    <button class="go" id="start">Start popping</button>
    ${modeLinks('swipe')}
  </div></div>`, { start: newGame }, false);
  offerInstall($('start').parentElement);
}

function newGame() {
  loadArt('swipe', heroStage(storage));
  demo = null;
  game = createSwipe({ width: view.width });
  banked = false;
  view.clear();
  legend.fresh();
  nextSession();
}

function nextSession() {
  hide();
  $('hud').hidden = false;
  paused = false;
  startSession(game);
}

const COUNTS = ['No shelves', 'One shelf', 'Two shelves', 'Three shelves', 'Four shelves', 'All five shelves'];
const LIDS = { strength: '#e8347c', thumb: '#ff8a3c', bulk: '#a06bff', hands: '#2fd0c0', avo: '#8dbb4c', floor: '#c9762b', gloves: '#ffd23c', loyalty: '#ff4f9a', golden: '#ffc21a', restock: '#5a4be0' };
const bottle = (key) => `<svg viewBox="0 0 54 54" aria-hidden="true"><g stroke="#1a1716" stroke-width="3.5" stroke-linejoin="round"><rect x="12" y="15" width="30" height="35" rx="6" fill="${LIDS[key]}"/><rect x="15" y="4" width="24" height="12" rx="3" fill="#fff"/><path d="M13 25h28v15H13z" fill="#fff6e6"/></g><path d="M27 27v11M21.500 32.500h11" stroke="#18a999" stroke-width="4"/></svg>`;

function samplesScreen() {
  const wares = game.offer.map((key) => {
    const u = SAMPLES[key], have = game.samples[key];
    const level = Number.isFinite(u.max) && u.max > 1 && have ? ` ${have + 1}/${u.max}` : '';
    return `<button class="ware" id="take-${key}">${bottle(key)}<b>${u.name}${level}</b><span>${u.blurb}</span></button>`;
  }).join('');
  const med = world.medicines[Math.floor(Math.random() * world.medicines.length)];
  const takes = Object.fromEntries(game.offer.map((key) => [`take-${key}`, () => {
    if (takeSample(game, key)) { sound.play('buy'); nextSession(); }
  }]));
  show(`<div class="card">
    <h2>Session ${game.session} done</h2>
    <p>${COUNTS[game.shelves]} still standing. <span class="cash">$${game.till}</span> in the till.</p>
    <p>A sales rep has left free samples. Take one into “${sessionPlan(game.session + 1).title}”.</p>
    <div class="samples">${wares}</div>
    <p class="label">On the back of the ${med.name}: “${med.label}”</p>
  </div>`, takes);
}

function endScreen(won) {
  const look = heroStage(storage);
  let record = false;
  legend.save();
  if (!banked && (game.cures || game.takings)) { // walking straight out isn't a day's work
    record = business.bank('swipe', { cash: game.till, cures: game.cures, takings: game.takings });
    banked = true;
  }
  show(`<div class="card">
    <h2>${won ? 'South Bank is cured. Mostly.' : 'Closed for stocktake'}</h2>
    <p>${won ? 'The pharmacist: “' + world.lines.hero_win[0] + '”' : world.pick('game_over')}</p>
    <dl>
      <dt>Zombies cured</dt><dd>${game.cures}</dd>
      <dt>Takings${record ? ', your best yet' : ''}</dt><dd>$${game.takings}</dd>
      <dt>Courses finished</dt><dd>${game.courses}</dd>
      <dt>In a single swipe</dt><dd>${game.oneStrokes}</dd>
      <dt>Toads offended</dt><dd>${game.licked}</dd>
      <dt>Banked for the business</dt><dd>$${game.till}</dd>
    </dl>
    ${payLine(business, 'swipe')}
    ${heroReveal('swipe', look, heroStage(storage))}
    <button class="go" id="again">Play again</button>
    <button class="go quiet" id="home">Back to the title</button>
    ${townLink()}
  </div>`, { again: newGame, home: titleScreen });
}

function wonScreen() {
  // Banking waits until the player stops, so encore takings count too.
  show(`<div class="card">
    <h2>You held the promenade</h2>
    <p>All ${SESSIONS.length} sessions, and <span class="cash">$${game.takings}</span> in takings. You can cash out, or keep going until the shelves fall.</p>
    <button class="go" id="cash">Cash out</button>
    <button class="go quiet" id="more">Play the encore</button>
  </div>`, { cash: () => endScreen(true), more: () => { game.phase = 'samples'; samplesScreen(); } });
}

function pause() {
  if (paused || demo || game.phase !== 'session' || !panel.matches(':empty')) return;
  paused = true;
  lift();
  sound.hush();
  show(`<div class="card">
    <h2>Gone to lunch</h2>
    <p>“${world.pick('speaker')}”</p>
    <button class="go" id="resume">Back to work</button>
    ${howToButton('swipe')}
    <button class="go quiet" id="sound">${soundLabel()}</button>
    ${feel.button()}
    <button class="go quiet" id="quit">Close up and bank the till</button>
  </div>`, { resume, sound: toggleSound, feel: feel.toggle, quit: () => { paused = false; game.phase = 'closed'; endScreen(false); } });
}
function resume() { paused = false; sound.unlock(); hide(); }

// ---- HUD ----------------------------------------------------------------
let bannerTimer = 0;
function banner(text, ms = 1500) {
  $('banner').textContent = text;
  $('banner').classList.add('on');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => $('banner').classList.remove('on'), ms);
}
const shown = {};
function set(key, value, apply) { if (shown[key] !== value) { shown[key] = value; apply(value); } }
function drawHud() {
  set('till', game.till, (v) => { $('till').textContent = `$${v}`; });
  const times = comboMultiplier(game.combo);
  set('combo', game.combo < 3 ? '' : `${game.combo} in a row${times > 1 ? `, x${times.toFixed(1)}` : ''}`, (v) => { $('combo').textContent = v; });
  set('session', game.session, (v) => { $('shift').textContent = v > SESSIONS.length ? `Encore ${v - SESSIONS.length}` : `Session ${v} of ${SESSIONS.length}`; });
  const total = Object.entries(sessionPlan(game.session).send).reduce((n, [type, count]) => n + (type in ZOMBIES && type !== 'ibis' ? count : 0), 0);
  const left = game.queue.filter((q) => q.type in ZOMBIES && q.type !== 'ibis').length + game.folk.length;
  set('progress', Math.round((1 - left / total) * 100), (v) => { $('progress').style.width = `${v}%`; });
  const flying = game.packs.some((p) => p.med === 'resurrectalol');
  set('charge', flying ? 100 : Math.round(game.charge * 100), (v) => { $('charge').style.width = `${v}%`; $('charge').parentNode.classList.toggle('full', v >= 100); });
}

// ---- Events from the rules ----------------------------------------------
let popRun = 0, popAt = 0;
function handle(e) {
  if (e.type === 'cure' && !demo) { legend.cure(); e.tier = impact.streak(e.combo); }
  view.react(e, { quiet: Boolean(demo) });
  if (demo) return;
  switch (e.type) {
    case 'session': banner(game.session === SESSIONS.length ? world.lines.hero_last_wave[0] : e.title); break;
    case 'throw': if (e.pack.med === 'resurrectalol') { banner('Resurrectalol!', 1100); sound.play('sting-cured'); } break;
    case 'pop': // each pop in a run is a step higher
      popRun = clock - popAt < 0.25 ? popRun + 1 : 0; popAt = clock;
      sound.play('pop', Math.min(14, popRun * 1.5));
      if (!feel.calm && popRun === 0) navigator.vibrate?.(8);
      break;
    case 'course': sound.play('foil', e.oneStroke ? 3 : 0); if (e.oneStroke) sound.play('sale', 5); break;
    case 'cure':
      sound.play('cure', Math.min(e.combo, 24) / 3);
      if (ZOMBIES[e.z.type].boss) sound.play('epic-boss');
      break;
    case 'dose': sound.play('dose', Math.random() * 3); break;
    case 'sale': case 'raid': case 'shoo': sound.play(e.type); break;
    case 'toadSoon': sound.play('croak', Math.random() * 4 - 2); break;
    case 'toad': sound.play('toad'); if (!feel.calm) navigator.vibrate?.(60); break;
    case 'gulp': sound.play('pop', -9); break;
    case 'stolen': sound.play('raid'); break;
    case 'golden': banner('Pharmageddon!', 1000); sound.play('slam'); break;
    case 'boss': banner(world.zombieName(e.z.type)); sound.play('groan-hungry', -7); break;
    case 'internJoins': {
      const i = world.interns[(game.interns.length - 1) % world.interns.length];
      banner(`${i.name}, ${i.age}, joins. Smitten by: ${i.smitten_by}`, 3600); sound.play('sting-cured');
      break;
    }
    case 'closed': sound.play('sting-game-over'); wait = 1.3; break;
    case 'sessionEnd': sound.play('sting-wave-clear'); wait = 1.2; break;
  }
}

// ---- Input --------------------------------------------------------------
// Each finger draws its own stroke, so two thumbs work.
const fingers = new Map();
let strokes = 0;
const canvas = $('street');
function lift(id) {
  blade.lift();
  for (const key of id === undefined ? [...fingers.keys()] : [id]) { fingers.delete(key); view.trail(key, null); }
}
// A mouse or trackpad needs no button: any quick flick is a swipe.
const cuts = () => !paused && !demo && !legend.busy && game.phase === 'session' && panel.matches(':empty');
const blade = createBlade({
  begin: () => ++strokes,
  cut(stroke, from, to) {
    swipe(game, stroke, from.x, from.y, to.x, to.y, { light: true });
    if (!(game.wash > 0) && !strokeSpent(game, stroke)) view.trail('mouse', to);
  },
  end: () => view.trail('mouse', null),
});
canvas.addEventListener('pointerdown', (e) => {
  if (paused || demo || legend.busy || e.button > 0) return;
  e.preventDefault();
  sound.unlock();
  const at = view.toUnits(e.clientX, e.clientY);
  fingers.set(e.pointerId, { ...at, stroke: ++strokes });
  swipe(game, strokes, at.x, at.y, at.x, at.y);
  view.trail(e.pointerId, at);
  try { canvas.setPointerCapture(e.pointerId); } catch { /* already gone */ }
});
canvas.addEventListener('pointermove', (e) => {
  const f = fingers.get(e.pointerId), hover = !f && e.pointerType === 'mouse' && !e.buttons;
  if (hover ? !cuts() : !f || paused || demo || legend.busy) return;
  // Fast swipes report several points at once. Use them all, or corners get cut.
  const points = e.getCoalescedEvents?.() ?? [];
  for (const p of points.length ? points : [e]) {
    const at = view.toUnits(p.clientX, p.clientY);
    if (hover) { blade.move(at.x, at.y, p.timeStamp); continue; }
    if (Math.hypot(at.x - f.x, at.y - f.y) < 0.4) continue;
    swipe(game, f.stroke, f.x, f.y, at.x, at.y);
    f.x = at.x; f.y = at.y;
    if (!(game.wash > 0) && !strokeSpent(game, f.stroke)) view.trail(e.pointerId, at);
  }
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture', 'pointerleave']) canvas.addEventListener(type, (e) => lift(e.pointerId));
$('pause').addEventListener('click', () => { if (!legend.busy) pause(); });
addEventListener('keydown', (e) => {
  if (!e.repeat && !legend.busy && (e.key === 'Escape' || e.key.toLowerCase() === 'p')) paused ? resume() : pause();
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
// Leaving the page closes up like the pause screen's button does, so the till isn't lost.
addEventListener('pagehide', () => {
  if (demo || banked || !game.takings) return;
  const won = game.phase === 'won';
  paused = false; wait = 0; game.phase = 'closed';
  endScreen(won);
});
document.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('resize', () => { view.resize(); game.width = view.width; });

// ---- Music and groans ---------------------------------------------------
let groanIn = 3;
function soundtrack(dt) {
  if (demo || game.phase !== 'session') { sound.music(null); return; }
  const zombies = game.folk.filter((z) => z.kind === 'zombie');
  const close = zombies.some((z) => z.y > 0.7);
  if (zombies.some((z) => ZOMBIES[z.type].boss)) sound.music('boss');
  else if (close || zombies.length > 8) sound.music('swipe-frantic');
  else if (zombies.length < 5) sound.music('swipe-calm');
  if (zombies.length && (groanIn -= dt) <= 0) {
    groanIn = 3 + Math.random() * 4;
    sound.play(GROANS[Math.floor(Math.random() * GROANS.length)], Math.random() * 4 - 2);
  }
}

// ---- Loop ---------------------------------------------------------------
/** Zombies still about, or on their way. */
const toCome = () => game.folk.some((z) => z.kind === 'zombie') || game.queue.some((q) => q.type in ZOMBIES && q.type !== 'ibis');

let clock = 0;
let last = performance.now();
function tick(real) {
  clock += real;
  const dt = impact.time(real);
  if (dt) {
    if (demo) {
      demo.step(game, dt);
      view.trail('demo', demo.finger);
    }
    step(game, dt);
  }
  // Several can be cured at once: work out which place in the streak each took.
  const events = game.events.splice(0), cures = events.filter((e) => e.type === 'cure');
  cures.forEach((e, i) => { e.combo = game.combo - (cures.length - 1 - i); e.last = i === cures.length - 1 && !toCome(); });
  events.forEach(handle);
  if (demo && game.phase !== 'session') { game = createSwipe({ width: view.width }); startSession(game); }
  if (wait > 0 && (wait -= real) <= 0) {
    if (game.phase === 'closed') endScreen(false);
    else if (game.phase === 'won') wonScreen();
    else samplesScreen();
    settle();
  }
  soundtrack(real);
  view.draw(game, dt, { hint: !demo && game.session === 1 && game.courses < 2 });
  if (!demo) drawHud();
}
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  legend.update();
  blade.rest(now);
  if (!paused && !legend.busy) tick(dt);
  requestAnimationFrame(frame);
}
view.resize();
titleScreen();
requestAnimationFrame(frame);
firstTime('swipe');

// For the browser test and for poking at in the console.
window.swipeGame = { get game() { return game; }, view, legend };
