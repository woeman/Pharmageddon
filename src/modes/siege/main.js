// Runs siege defence in the page: input, screens and the frame loop.
import { openBusiness, comboMultiplier } from '../../shared/economy.js';
import { ZOMBIES } from '../../shared/zombies.js';
import { heroReveal, loadArt } from '../../shared/sprites.js';
import { heroStage } from '../../shared/progress.js';
import { loadWorld } from '../../shared/world.js';
import { sound } from '../../shared/sound.js';
import { EPIC_SOUNDS, createLegend, feel, impact } from '../../shared/epic.js';
import { modeLinks, payLine, townLink } from '../../shared/modes.js';
import { firstTime, howToButton } from '../../shared/howto.js';
import { createSiege, startShift, step, tapZombie, tapCustomer, miss, slam, legend as strike, buyUpgrade, upgradeCost, upgradeBlock } from './sim.js';
import { SHIFTS, UPGRADES, shiftPlan } from './config.js';
import { createView } from './view.js';
import { offerInstall } from '../../shared/install.js';

const $ = (id) => document.getElementById(id);
const panel = $('panel');
let storage = null;
try { storage = window.localStorage; } catch { /* blocked: play unsaved */ }

const business = openBusiness(storage);
const GROANS = ['groan-1', 'groan-2', 'groan-3', 'groan-hungry'];
sound.names = ['dose', 'cure', 'sale', 'buy', 'raid', 'slam', ...GROANS, 'sting-cured', 'sting-wave-clear', 'sting-game-over', 'siege-calm', 'siege-frantic', 'boss', ...EPIC_SOUNDS];
const world = await loadWorld();
const mode = world.mode('siege');
const view = createView($('street'), { curedLine: world.curedLine });
let game = createSiege();
let paused = false;
let banked = false;
let wait = 0; // a beat between the end of a shift and its results
const legend = createLegend({
  id: 'siege', worth: 1 / 280, line: 'This counter does not close.',
  image: () => new URL(`../../../assets/characters/hero-${heroStage(storage)}-swing.webp`, import.meta.url),
  live: () => game.phase === 'shift' && !paused && panel.matches(':empty'),
  can: () => game.folk.some((z) => z.kind === 'zombie'),
  strike: () => strike(game),
});

// ---- Screens ------------------------------------------------------------
// A double tap must not press whatever button the next screen puts there.
let shownAt = 0;
panel.addEventListener('click', (e) => { if (performance.now() - shownAt < 300) { e.preventDefault(); e.stopPropagation(); } }, true);
function show(html, actions = {}, dim = true) {
  panel.className = dim ? 'dim' : '';
  panel.innerHTML = html;
  shownAt = performance.now();
  for (const [id, run] of Object.entries(actions)) {
    $(id).addEventListener('click', () => { sound.unlock(); run(); });
  }
  panel.scrollTop = 0;
}
// The canvas takes the keyboard back, or space would press whatever button was used last.
function hide() { panel.innerHTML = ''; panel.className = ''; $('street').focus({ preventScroll: true }); }
/** For screens that turn up mid-tap: wait a moment before the buttons work, so
 *  the last frantic taps of a shift don't buy something or skip ahead. */
function settle() {
  panel.classList.add('settling');
  setTimeout(() => panel.classList.remove('settling'), 600);
}
const soundLabel = () => (sound.muted ? 'Sound is off' : 'Sound is on');
function toggleSound() { sound.muted = !sound.muted; $('sound').textContent = soundLabel(); }

function titleScreen() {
  const look = heroStage(storage);
  loadArt('', look);
  $('hud').hidden = true;
  const saved = business.cures ? `<p>${business.cures} cured so far. $${business.cash} in the bank.</p>` : '';
  show(`<div class="title look-${look}"><div class="card">
    <h1>Pharmageddon</h1>
    <h2>${mode.name}</h2>
    <p>Tap zombies to dose them. Cured zombies become paying customers. Tap those too, and sell them some sunscreen.</p>
    ${saved}
    <button class="go" id="start">Open the pharmacy</button>
    ${modeLinks('siege')}
  </div></div>`, { start: newGame }, false);
  offerInstall($('start').parentElement);
}

function newGame() {
  loadArt('', heroStage(storage));
  game = createSiege({ perks: business.perks() });
  banked = false;
  view.clear();
  legend.fresh();
  nextShift();
}

function nextShift() {
  hide();
  $('hud').hidden = false;
  paused = false;
  startShift(game);
}

const COUNTS = ['No shelves', 'One shelf', 'Two shelves', 'Three shelves', 'Four shelves', 'All five shelves'];

let line = '';
function shopScreen(focus) {
  if (!focus) line = world.pick('hero');
  const wares = Object.entries(UPGRADES).map(([key, u]) => {
    const block = upgradeBlock(game, key);
    const price = `$${upgradeCost(game, key)}`;
    const level = Number.isFinite(u.max) && game.upgrades[key] ? ` ${game.upgrades[key]}/${u.max}` : '';
    const label = block === 'Not enough cash' ? `${price}, not enough cash` : block ?? price;
    return `<button class="ware" id="buy-${key}" ${block ? 'disabled' : ''}><b>${u.name}${level}</b><span>${u.blurb}</span><em>${label}</em></button>`;
  }).join('');
  const buys = Object.fromEntries(Object.keys(UPGRADES).map((key) => [`buy-${key}`, () => {
    if (buyUpgrade(game, key)) { sound.play('buy'); shopScreen(`buy-${key}`); }
  }]));
  show(`<div class="card">
    <h2>Shift ${game.shift} done</h2>
    <p>${COUNTS[game.shelves]} still standing. <span class="cash">$${game.till}</span> in the till.</p>
    ${line ? `<p class="quote">“${line}”</p>` : ''}
    <div class="wares">${wares}</div>
    <button class="go" id="next">Next: ${shiftPlan(game.shift + 1).title}</button>
  </div>`, { ...buys, next: nextShift });
  if (focus && !$(focus).disabled) $(focus).focus({ preventScroll: true });
  if (focus) shownAt = 0; // still the same shop
}

function endScreen(won) {
  const look = heroStage(storage);
  let record = false;
  legend.save();
  if (!banked && (game.cures || game.takings)) { // walking straight out isn't a day's work
    record = business.bank('siege', { cash: game.till, cures: game.cures, takings: game.takings });
    banked = true;
  }
  show(`<div class="card">
    <h2>${won ? 'The city is cured. Mostly.' : 'Closed for stocktake'}</h2>
    <p>${won ? 'The pharmacist: “' + world.lines.hero_win[0] + '”' : world.pick('game_over')}</p>
    <dl>
      <dt>Zombies cured</dt><dd>${game.cures}</dd>
      <dt>Takings${record ? ', your best yet' : ''}</dt><dd>$${game.takings}</dd>
      <dt>Longest streak</dt><dd>${game.bestCombo}</dd>
      <dt>Left over, banked for the business</dt><dd>$${game.till}</dd>
    </dl>
    ${payLine(business, 'siege')}
    ${heroReveal('', look, heroStage(storage))}
    <button class="go" id="again">Open again</button>
    <button class="go quiet" id="home">Back to the title</button>
    ${townLink()}
  </div>`, { again: newGame, home: titleScreen });
}

function wonScreen() {
  // Banking waits until the player stops, so overtime takings count too.
  show(`<div class="card">
    <h2>You held the counter</h2>
    <p>All ${SHIFTS.length} shifts, and <span class="cash">$${game.takings}</span> in takings. You can cash out, or keep going until the shelves fall.</p>
    <button class="go" id="cash">Cash out</button>
    <button class="go quiet" id="more">Work overtime</button>
  </div>`, { cash: () => endScreen(true), more: () => { game.phase = 'shop'; shopScreen(); } });
}

function pause() {
  if (paused || game.phase !== 'shift' || !$('panel').matches(':empty')) return;
  paused = true;
  sound.hush();
  show(`<div class="card">
    <h2>Gone to lunch</h2>
    <p>“${world.pick('speaker')}”</p>
    <button class="go" id="resume">Back to work</button>
    ${howToButton('siege')}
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
  set('shift', game.shift, (v) => { $('shift').textContent = v > SHIFTS.length ? `Overtime ${v - SHIFTS.length}` : `Shift ${v} of ${SHIFTS.length}`; });
  if (game.shift) {
    const total = Object.values(shiftPlan(game.shift).send).reduce((a, b) => a + b, 0);
    const left = game.queue.length + game.folk.length;
    set('progress', Math.round((1 - left / total) * 100), (v) => { $('progress').style.width = `${v}%`; });
  }
  set('charge', Math.round(game.charge * 100), (v) => { $('charge').style.height = `${v}%`; $('slam').disabled = v < 100; });
}

// ---- Events from the rules ----------------------------------------------
function handle(e) {
  if (e.type === 'cure') { legend.cure(); e.tier = impact.streak(e.combo); }
  view.react(e, game);
  if (e.type === 'shift') banner(game.shift === SHIFTS.length ? world.lines.hero_last_wave[0] : e.title);
  if (e.type === 'boss') { banner(world.zombieName(e.z.type)); sound.play('groan-hungry', -7); }
  if (e.type === 'internJoins') { const i = world.interns[(game.interns.length - 1) % world.interns.length];
    banner(`${i.name}, ${i.age}, joins. Smitten by: ${i.smitten_by}`, 3600); sound.play('sting-cured'); }
  if (e.type === 'slam') banner('Pharmageddon!', 900);
  if (e.type === 'cure') {
    sound.play('cure', Math.min(e.combo, 24) / 3);
    if (ZOMBIES[e.z.type].boss) sound.play('epic-boss');
  }
  if (['dose', 'sale', 'upsell', 'raid', 'slam', 'shoo'].includes(e.type)) sound.play(e.type);
  if (e.type === 'braced') { banner('The shelf braces held', 1100); sound.play('slam', 5); }
  if (e.type === 'stolen') sound.play('raid');
  if (e.type === 'closed') { sound.play('sting-game-over'); wait = 1.3; }
  if (e.type === 'shiftEnd') { sound.play('sting-wave-clear'); wait = 0.9; }
}

// ---- Input --------------------------------------------------------------
$('street').addEventListener('pointerdown', (e) => {
  if (paused || legend.busy || game.phase !== 'shift' || e.button > 0) return;
  e.preventDefault();
  sound.unlock();
  const target = view.pick(game, e.clientX, e.clientY);
  if (!target) miss(game);
  else if (target.kind === 'zombie') tapZombie(game, target.id);
  else tapCustomer(game, target.id);
});
$('slam').addEventListener('pointerdown', () => { if (!paused) slam(game); });
// Keyboard and screen readers only: a tap has slammed already, and may have refilled the pestle.
$('slam').addEventListener('click', (e) => { if (!paused && !e.detail) slam(game); });
$('pause').addEventListener('click', pause);
$('hud').addEventListener('mousedown', (e) => e.preventDefault()); // nor does pressing one with the mouse take it
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  // Enter presses a screen's main button (space is the slam), for browsers where Tab skips buttons
  if (e.key === 'Enter' && panel.firstChild && !panel.matches('.settling') && (e.target === document.body || e.target === $('street'))) { e.preventDefault(); panel.querySelector('.go:not(.quiet)')?.click(); return; }
  if (e.code === 'Space' && game.phase === 'shift' && !paused) { e.preventDefault(); slam(game); }
  if (e.key === 'Escape' || e.key.toLowerCase() === 'p') paused ? resume() : pause();
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
// Leaving the page closes up like the pause screen's button does, so the till isn't lost.
addEventListener('pagehide', () => {
  if (banked || !game.takings) return;
  const won = game.phase === 'won';
  paused = false; wait = 0; game.phase = 'closed';
  endScreen(won);
});
document.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('resize', view.resize);

// ---- Music and groans ---------------------------------------------------
let groanIn = 3;
function soundtrack(dt) {
  if (game.phase !== 'shift') { sound.music(null); return; }
  const zombies = game.folk.filter((z) => z.kind === 'zombie');
  const boss = zombies.some((z) => ZOMBIES[z.type].boss);
  const close = zombies.some((z) => z.y > 0.62);
  if (boss) sound.music('boss');
  else if (close || zombies.length > 9) sound.music('siege-frantic');
  else if (zombies.length < 5) sound.music('siege-calm');
  if (zombies.length && (groanIn -= dt) <= 0) {
    groanIn = 2.5 + Math.random() * 4;
    sound.play(GROANS[Math.floor(Math.random() * GROANS.length)], Math.random() * 4 - 2);
  }
}

// ---- Loop ---------------------------------------------------------------
let last = performance.now();
function frame(now) {
  let dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  legend.update();
  if (!paused && !legend.busy) {
    const real = dt;
    dt = impact.time(dt);
    step(game, dt);
    // A slam cures many at once: give each its own place in the streak, so none skips a milestone.
    const events = game.events.splice(0), cures = events.filter((e) => e.type === 'cure');
    cures.forEach((e, i) => { e.combo = game.combo - cures.length + 1 + i; });
    for (const e of events) handle(e);
    if (wait > 0 && (wait -= real) <= 0) {
      if (game.phase === 'closed') endScreen(false);
      else if (game.phase === 'won') wonScreen();
      else shopScreen();
      settle();
    }
    soundtrack(real);
    view.draw(game, dt);
    drawHud();
  }
  requestAnimationFrame(frame);
}
view.resize();
titleScreen();
requestAnimationFrame(frame);
firstTime('siege');

// For the browser test and for poking at in the console.
window.siege = { get game() { return game; }, view, legend };
