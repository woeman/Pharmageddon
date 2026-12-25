// Runs Take Two and Fling in the page: input, screens and the frame loop.
import { openBusiness } from '../../shared/economy.js';
import { heroReveal, loadArt } from '../../shared/sprites.js';
import { heroStage } from '../../shared/progress.js';
import { loadWorld } from '../../shared/world.js';
import { sound } from '../../shared/sound.js';
import { EPIC_SOUNDS, createLegend, feel, impact } from '../../shared/epic.js';
import { modeLinks, payLine } from '../../shared/modes.js';
import { firstTime, howToButton } from '../../shared/howto.js';
import { offerInstall } from '../../shared/install.js';
import { STEP, createFling, launch, tap, step, legend as strike, patients, canLaunch, clampLaunch, maxSpeed } from './sim.js';
import { LEVELS, MEDICINES } from './config.js';
import { ZOMBIES } from '../../shared/zombies.js';
import { createView, loadFlingArt, medicineArt } from './view.js';
import { openProgress } from './progress.js';

const $ = (id) => document.getElementById(id);
const panel = $('panel'), river = $('river');
let storage = null;
try { storage = window.localStorage; } catch { /* blocked: play unsaved */ }

const business = openBusiness(storage);
const progress = openProgress(storage);
const GROANS = ['groan-1', 'groan-2', 'groan-3', 'groan-hungry'];
sound.names = ['dose', 'cure', 'sale', 'raid', ...GROANS, 'sting-cured', 'sting-wave-clear', 'sting-game-over', 'fling', 'boss', ...EPIC_SOUNDS];
loadFlingArt();
const world = await loadWorld();
const mode = world.mode('fling');
const labels = Object.fromEntries(world.medicines.map((m) => [m.id, m]));
const view = createView(river);

let game = null, index = 0, paused = false, wait = 0;
let drag = null;       // { id, x, y, vx, vy } while a finger is down
let keyAim = null;     // the same launch, set with the arrow keys
const aim = () => (drag?.ready ? drag : keyAim);
const legend = createLegend({
  id: 'fling', worth: 1 / 48, line: 'No boat leaves untreated.', // a sitting is four or five boats
  image: () => new URL(`../../../assets/fling/characters/hero-${heroStage(storage)}-swing.webp`, import.meta.url),
  live: () => playing(),
  strike: () => { drag = null; strike(game); },
});

// ---- Screens ------------------------------------------------------------
// A double tap must not press whatever button the next screen puts there.
let shownAt = 0;
function show(html, actions = {}, dim = true) {
  shownAt = performance.now();
  panel.className = dim ? 'dim' : '';
  panel.innerHTML = html;
  for (const [id, run] of Object.entries(actions)) $(id).addEventListener('click', () => { if (performance.now() - shownAt < 300) return; sound.unlock(); run(); });
  panel.scrollTop = 0;
}
// The canvas takes the keyboard back, or space would press whatever button was used last.
function hide() { panel.innerHTML = ''; panel.className = ''; river.focus({ preventScroll: true }); }
const soundLabel = () => (sound.muted ? 'Sound is off' : 'Sound is on');
function toggleSound() { sound.muted = !sound.muted; $('sound').textContent = soundLabel(); if (paused) sound.hush(); }
const capsules = (n) => `<span class="marks" role="img" aria-label="${n} of 3 capsules">${[1, 2, 3].map((i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`;
const nextUp = () => { const i = LEVELS.findIndex((l) => !progress.marks(l.id)); return i < 0 ? 0 : i; };

function titleScreen() {
  loadArt('fling', heroStage(storage));
  game = null; paused = false;
  $('hud').hidden = true;
  const started = nextUp() > 0 || progress.marks(LEVELS[0].id) > 0;
  show(`<div class="title"><div class="card">
    <h1>${mode.name}</h1>
    <p>The zombies have taken to the river. He has a cliff, a golden pestle and some very large tablets. The fizz does the curing.</p>
    <button class="go" id="start">${started ? 'Keep flinging' : 'Start flinging'}</button>
    ${started ? '<button class="go quiet" id="pick">Choose a boat</button>' : ''}
    ${modeLinks('fling')}
  </div></div>`, { start: () => play(nextUp()), ...(started ? { pick: levelScreen } : {}) }, false);
  offerInstall($('start').parentElement);
}

function levelScreen() {
  game = null; paused = false;
  $('hud').hidden = true;
  show(`<div class="card">
    <h2>Choose a boat</h2>
    <div class="levels">${LEVELS.map((l, i) => `<button class="level" id="level-${i}" ${progress.open(LEVELS, i) ? '' : 'disabled'}><b>${i + 1}</b>${l.title}${capsules(progress.marks(l.id))}</button>`).join('')}</div>
    <button class="go quiet" id="home">Back to the title</button>
  </div>`, { home: titleScreen, ...Object.fromEntries(LEVELS.map((_, i) => [`level-${i}`, () => play(i)])) });
}

function play(i, { again = false } = {}) {
  loadArt('fling', heroStage(storage));
  index = i;
  hide();
  $('hud').hidden = false;
  paused = false; wait = 0; drag = keyAim = null; owed = 0;
  view.clear({ keepFlight: again });
  legend.fresh();
  game = createFling(LEVELS[i], { mack: progress.mack });
  if (!again) banner(LEVELS[i].title, 1800);
  $('tip').textContent = LEVELS[i].tip;
  river.focus({ preventScroll: true });
}
const redo = () => play(index, { again: true });

const OUT = [
  'Out of tablets. The rest have asked for a second opinion.',
  'Out of tablets. He stares at the river until it apologises.',
  'Out of tablets. The course must be finished, so start it again.',
];

function endScreen() {
  legend.save();
  const level = LEVELS[index], last = index === LEVELS.length - 1;
  if (game.phase === 'lost') {
    const left = patients(game).length;
    show(`<div class="card">
      <h2>${left} still undead</h2>
      <p>${OUT[Math.floor(Math.random() * OUT.length)]}</p>
      <button class="go" id="again">Fling again</button>
      <button class="go quiet" id="pick">Choose a boat</button>
    </div>`, { again: redo, pick: levelScreen });
    return;
  }
  const newMack = level.id === 'mack' && !progress.mack;
  const look = heroStage(storage);
  const record = business.bank('fling', { cash: game.till, cures: game.cures, takings: game.till });
  progress.clear(level.id, game.marks);
  if (newMack) progress.rescueMack();
  const mack = world.interns.find((i) => i.rescued_from === 'kangaroo-point');
  const lines = level.boats.flatMap((b) => b.folk).map(([type]) => world.curedLine(type)).filter(Boolean);
  const flings = game.flings === 1 ? 'one fling' : `${game.flings} flings`;
  show(`<div class="card">
    <h2>${last ? 'The river is cured. Mostly.' : 'All hands cured'}</h2>
    ${capsules(game.marks)}
    ${newMack
    ? `<p><b>${mack.name}, ${mack.age}, joins.</b> Smitten by: ${mack.smitten_by}. Snapped out of it by: ${mack.cured_by}. Throws now go further, and the aiming line is longer.</p>`
    : `<p class="quote">“${last ? world.lines.hero_win[0] : lines[Math.floor(Math.random() * lines.length)]}”</p>`}
    <dl>
      <dt>Cured with ${flings}</dt><dd>${game.cures}</dd>
      ${game.spare ? `<dt>Unused tablets</dt><dd>$${game.spare}</dd>` : ''}
      ${game.stolen ? `<dt>Taken by bin chickens</dt><dd>-$${game.stolen}</dd>` : ''}
      <dt>Banked${record ? ', your best boat yet' : ''}</dt><dd>$${game.till}</dd>
    </dl>
    ${payLine(business, 'fling')}
    ${heroReveal('fling', look, heroStage(storage))}
    ${last ? '' : `<button class="go" id="next">Next: ${LEVELS[index + 1].title}</button>`}
    <button class="go quiet" id="again">${game.marks < 3 ? `Again, in ${level.par === 1 ? 'one fling' : `${level.par} flings`}` : 'Play it again'}</button>
    <button class="go quiet" id="pick">Choose a boat</button>
  </div>`, { ...(last ? {} : { next: () => play(index + 1) }), again: redo, pick: levelScreen });
}

function pause() {
  if (!playing()) return; // a boat that's won must reach its results, and be paid
  paused = true; drag = null;
  sound.hush();
  show(`<div class="card paused">
    <h2>Gone to lunch</h2>
    <p>“${world.pick('speaker')}”</p>
    <button class="go" id="resume">Back to work</button>
    ${howToButton('fling')}
    <button class="go quiet" id="again">Start this boat again</button>
    <button class="go quiet" id="sound">${soundLabel()}</button>
    ${feel.button()}
    <button class="go quiet" id="pick">Choose a boat</button>
  </div>`, { resume, again: redo, sound: toggleSound, feel: feel.toggle, pick: levelScreen });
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
let owed = 0; // cured, but still paddling over to pay
const shown = {};
function set(key, value, apply) { if (shown[key] !== value) { shown[key] = value; apply(value); } }
function drawHud() {
  set('till', Math.max(0, game.till - owed), (v) => { $('till').textContent = `$${v}`; });
  set('level', index, (v) => { $('level').textContent = `Boat ${v + 1} of ${LEVELS.length}`; });
  set('left', patients(game).length, (v) => { $('left').textContent = v ? `${v} to cure` : 'All cured'; });
  const queue = game.tablet ? [game.tablet.med, ...game.tray] : game.tray;
  set('queue', queue.join(), () => {
    $('queue').innerHTML = queue.map((m) => `<img src="${medicineArt(m)}" alt="">`).join('');
    $('med').textContent = queue.length ? labels[queue[0]].name : 'No tablets left';
    $('label').textContent = queue.length ? MEDICINES[queue[0]].tip : 'Fingers crossed.';
  });
  set('tip', game.flings > 0, (v) => $('tip').classList.toggle('off', v));
}

// ---- Events from the rules ----------------------------------------------
let doseAt = 0;
function handle(e) {
  if (e.type === 'cure' || e.type === 'internJoins') legend.cure();
  if (e.type === 'cure') {
    e.tier = impact.streak(e.combo);
    if (ZOMBIES[e.who.z.type].boss) sound.play('epic-boss');
  }
  view.react(e, game);
  switch (e.type) {
    case 'launch': sound.play('whack'); break;
    case 'fizz': sound.play('fizz'); if (e.wet) sound.play('splash'); break;
    case 'keg': sound.play('eruption'); break;
    case 'plop': case 'splash': sound.play('splash'); break;
    case 'break': sound.play(e.what === 'glass' ? 'clink' : 'smash'); break;
    case 'thud': sound.play(game.tablet?.med === 'placebolol' ? 'boing' : 'thud', game.tablet?.bounces ?? 0); break;
    case 'dose': if (performance.now() - doseAt > 70) { doseAt = performance.now(); sound.play('dose', Math.random() * 5); } break;
    case 'cure':
      owed += e.amount;
      sound.play('cure', Math.min(12, e.inOne * 2));
      $('banner').classList.remove('on'); // the view may want the sky
      break;
    case 'internJoins': sound.play('sting-cured'); break;
    case 'shoo': sound.play('shoo'); break;
    case 'won': sound.play('sting-wave-clear'); wait = 1.4; break;
    case 'lost': sound.play('sting-game-over'); wait = 0.9; break;
  }
}
view.onPaid = (w) => { if (w.amount) { owed -= w.amount; sound.play('sale'); } };

// ---- Input --------------------------------------------------------------
const playing = () => Boolean(game) && !paused && game.phase === 'play' && panel.matches(':empty');
const live = () => playing() && !legend.busy;

function fling(v) {
  if (launch(game, v.vx, v.vy)) keyAim = null;
}

/** Once the last zombie is cured, a tap goes straight to the results. */
function hurry() {
  if (paused || game?.phase !== 'won' || !(wait > 0 && wait < 0.9)) return;
  wait = 0;
  endScreen();
}
river.addEventListener('pointerdown', (e) => {
  hurry();
  if (!live() || e.button > 0 || drag) return;
  e.preventDefault();
  sound.unlock();
  if (tap(game)) return;
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, vx: 0, vy: 0, ready: false };
  try { river.setPointerCapture(e.pointerId); } catch { /* finger already up */ }
});
river.addEventListener('pointermove', (e) => {
  if (e.pointerId !== drag?.id) return;
  // Full power is a comfortable thumb's length, whatever the screen.
  const reach = Math.min(190, Math.min(innerWidth, innerHeight) * 0.44);
  const dx = drag.x - e.clientX, dy = e.clientY - drag.y, k = maxSpeed(game) / reach;
  Object.assign(drag, clampLaunch(game, dx * k, dy * k));
  // Only a drag away from the boats counts: the other way just wastes a tablet.
  drag.forward = dx < -16;
  drag.ready = Math.hypot(dx, dy) > 16 && dx > 0 && canLaunch(game);
});
function release(e) {
  if (e.pointerId !== drag?.id) return;
  const was = drag;
  drag = null;
  if (e.type !== 'pointerup' || !live()) return;
  if (was.ready) fling(was);
  else if (was.forward && canLaunch(game)) banner('Pull back, away from the boats', 1800);
}
river.addEventListener('pointerup', release);
for (const lost of ['pointercancel', 'lostpointercapture']) river.addEventListener(lost, release);

addEventListener('keydown', (e) => {
  if (legend.busy) return;
  const key = e.key.toLowerCase(); // caps lock or not
  // Enter or space presses a screen's main button, for browsers where Tab skips buttons
  if ((e.key === 'Enter' || e.key === ' ') && !e.repeat && panel.firstChild && (e.target === document.body || e.target === river)) { e.preventDefault(); panel.querySelector('.go:not(.quiet)')?.click(); return; }
  if (key === 'escape' || key === 'p') { if (paused) resume(); else pause(); return; }
  if (e.code === 'Space' && !e.repeat) hurry();
  if (!live()) return;
  if (key === 'r' && !e.ctrlKey && !e.metaKey) { redo(); return; }
  const turn = { ArrowUp: [0.04, 0], ArrowDown: [-0.04, 0], ArrowRight: [0, 0.35], ArrowLeft: [0, -0.35] }[e.key];
  if (turn && canLaunch(game)) {
    e.preventDefault();
    const now = keyAim ?? { vx: 5, vy: 3 };
    const angle = Math.max(-1.5, Math.min(1.5, Math.atan2(now.vy, now.vx) + turn[0])), speed = Math.max(1, Math.hypot(now.vx, now.vy) + turn[1]);
    keyAim = clampLaunch(game, Math.cos(angle) * speed, Math.sin(angle) * speed);
  }
  if (e.code === 'Space' && !e.repeat && !e.target.closest('button')) {
    e.preventDefault();
    sound.unlock();
    if (!tap(game) && canLaunch(game)) fling(keyAim ?? { vx: 5, vy: 3 });
  }
});
$('redo').addEventListener('click', () => { if (live()) redo(); });
$('pause').addEventListener('click', () => { if (!legend.busy) pause(); });
$('hud').addEventListener('mousedown', (e) => e.preventDefault()); // nor does pressing one with the mouse take it
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { pause(); sound.hush(); } else if (game && !paused) sound.unlock();
});
// Leaving during the last splash still pays for a boat that is won.
addEventListener('pagehide', () => { if (game?.phase === 'won' && panel.matches(':empty')) { wait = 0; endScreen(); } });
document.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('resize', view.resize);

// ---- Loop ---------------------------------------------------------------
let groanIn = 3;
function soundtrack(dt) {
  sound.music(game && !paused ? (LEVELS[index].id === 'agm' ? 'boss' : 'fling') : null);
  if (game?.phase === 'play' && (groanIn -= dt) <= 0) {
    groanIn = 4 + Math.random() * 5;
    sound.play(GROANS[Math.floor(Math.random() * GROANS.length)], Math.random() * 4 - 2);
  }
}

let last = performance.now(), behind = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const real = Math.min(0.05, (now - last) / 1000);
  last = now;
  legend.update();
  if (paused || legend.busy) return;
  soundtrack(real);
  if (!game) { view.draw(null, real, { idle: true }); return; }
  const dt = impact.time(real);
  for (behind += dt; behind >= STEP; behind -= STEP) step(game);
  // Several can be cured at once: work out which place in the streak each took.
  const events = game.events.splice(0), cures = events.filter((e) => e.type === 'cure' || e.type === 'internJoins');
  cures.forEach((e, i) => { e.combo = game.combo - (cures.length - 1 - i); e.last = i === cures.length - 1 && !patients(game).length; });
  events.forEach(handle);
  view.draw(game, dt, { aim: aim(), teach: index === 0 && !game.flings && !drag });
  drawHud();
  if (wait > 0 && (wait -= real) <= 0) {
    if (view.busy) wait = 0.1; else endScreen();
  }
}
view.resize();
titleScreen();
requestAnimationFrame(frame);
firstTime('fling');

// For the browser test and for poking at in the console.
window.fling = { get game() { return game; }, play, view, legend };
