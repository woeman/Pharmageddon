// Runs The Ibis Has Landed in the page: input, screens and the frame loop.
import { openBusiness } from '../../shared/economy.js';
import { heroStage } from '../../shared/progress.js';
import { modeLinks, payLine, townLink } from '../../shared/modes.js';
import { firstTime, howToButton } from '../../shared/howto.js';
import { loadWorld } from '../../shared/world.js';
import { sound } from '../../shared/sound.js';
import { EPIC_SOUNDS, createLegend, feel, impact } from '../../shared/epic.js';
import { offerInstall } from '../../shared/install.js';
import { SCENES, ENDLESS, DELI, LOOKS, RULES, SUBTITLES, stackBonus } from './config.js';
import { createChase, step, steer, jump, slide, toss, decoy, legend as strike, target, progress as share } from './sim.js';
import { openProgress } from './progress.js';
import { createPlayer } from './player.js';
import { createView } from './view.js';

const $ = (id) => document.getElementById(id);
const panel = $('panel'), canvas = $('street');
let storage = null;
try { storage = window.localStorage; } catch { /* blocked: play unsaved */ }

const business = openBusiness(storage), progress = openProgress(storage);
const GROANS = ['groan-1', 'groan-2', 'groan-3', 'groan-hungry'];
const TRACK = ['chase-calm', 'chase-frantic'];
sound.names = ['dose', 'cure', 'sale', 'buy', 'raid', 'slam', 'pop', 'squawk', 'chase-honk', 'chase-peck', ...GROANS, 'sting-cured', 'sting-wave-clear', 'sting-game-over', ...TRACK, ...EPIC_SOUNDS];
const world = await loadWorld();
const mode = world.mode('chase');
const view = createView(canvas, { look: heroStage(storage), curedLine: world.curedLine });

let game = null, index = 0, demo = false, paused = false, ending = 0, autopilot = null;
const endless = () => index >= SCENES.length;
const sceneFor = (i) => SCENES[i] ?? ENDLESS;
const legend = createLegend({
  id: 'chase', worth: 1 / 45, line: 'Take this with food.',
  image: () => { // he is made of parts, so put him together first
    const o = document.createElement('canvas'); o.width = 560; o.height = 1032;
    view.portrait(o, ['lettuce', 'tomato', 'egg', 'cheese']);
    return o.toDataURL('image/webp', 0.9);
  },
  live: () => Boolean(live()),
  strike: () => strike(game),
});

// ---- Screens ----------------------------------------------------------------
let shownAt = 0;
// A double tap shouldn't press whatever turns up where the last button was.
panel.addEventListener('click', (e) => { if (performance.now() - shownAt < 350) { e.preventDefault(); e.stopPropagation(); } }, true);
function show(html, actions = {}, dim = true) {
  panel.className = dim ? 'dim' : '';
  panel.innerHTML = html;
  shownAt = performance.now();
  for (const [id, run] of Object.entries(actions)) $(id)?.addEventListener('click', () => { sound.unlock(); run(); });
  if (keyed) panel.querySelector('.go')?.focus({ preventScroll: true });
  panel.scrollTop = 0;
}
// With the keyboard, each screen starts on its main button. The first key press
// finds it if nothing has been picked yet, and a key held down presses nothing.
let keyed = false;
addEventListener('pointerdown', () => { keyed = false; }, true);
addEventListener('keydown', (e) => {
  keyed = true;
  if (panel.matches(':empty')) return;
  if (e.repeat && e.key === 'Enter') e.preventDefault();
  if (panel.contains(document.activeElement) || e.metaKey || e.ctrlKey || e.altKey || !['Enter', ' ', 'Tab', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
  e.preventDefault();
  panel.querySelector('.go')?.focus();
}, true);
function hide() { panel.innerHTML = ''; panel.className = ''; }
// Swipes are key presses on a computer.
const keys = matchMedia('(hover: hover)').matches;
const worded = (text) => (keys ? text?.replace(/([Ss])wip/g, (_, s) => (s === 'S' ? 'Press' : 'press')).replace(/([Pp]ress)e /g, '$1 ') : text);
const soundLabel = () => (sound.muted ? 'Sound is off' : 'Sound is on');
function toggleSound() { sound.muted = !sound.muted; $('sound').textContent = soundLabel(); }
function offstage() { $('hud').hidden = true; $('banner').classList.remove('on'); $('sub').classList.remove('on'); if (!demo) rehearsal(); }

function titleScreen() {
  offstage();
  const begun = progress.scene('c1') > 0;
  show(`<div class="title"><div class="card">
    <h1>Pharmageddon</h1>
    <h2>${mode.name}</h2>
    <p>He has a sandwich. She is the size of a building, and she knows.</p>
    <button class="go" id="start">${begun ? 'Back on set' : 'Run'}</button>
    ${modeLinks('chase')}
  </div></div>`, { start: begun ? scenesScreen : () => introScreen(0) }, false);
  offerInstall($('start').parentElement);
}

function scenesScreen() {
  offstage();
  const done = SCENES.every((s) => progress.scene(s.id));
  const buttons = SCENES.map((s, i) => {
    const mark = progress.scene(s.id);
    return `<button class="reel ${mark ? 'done' : ''} ${mark > 1 ? 'clean' : ''}" id="scene-${i}" ${progress.open(SCENES, i) ? '' : 'disabled'}>${s.title}<small>Scene ${i + 1}${mark > 1 ? ', not a crumb lost' : mark ? ', in the can' : ''}</small></button>`;
  }).join('');
  show(`<div class="card">
    <h2>Pick a scene</h2>
    <div class="reels">${buttons}<button class="reel long" id="endless" ${done ? '' : 'disabled'}>${ENDLESS.title}<small>${progress.best ? `Longest run: ${progress.best} metres` : done ? 'It never ends. The studio begged.' : 'Opens after scene 8'}</small></button></div>
    <button class="go" id="deli">The deli, $${business.cash} to spend</button>
    <button class="go quiet" id="home">Back to the title</button>
  </div>`, { ...Object.fromEntries(SCENES.map((_, i) => [`scene-${i}`, () => introScreen(i)])), endless: () => introScreen(SCENES.length), deli: deliScreen, home: titleScreen });
}

function deliScreen() {
  offstage();
  const wares = Object.entries(DELI).map(([key, u]) => {
    const have = progress.deli[key] ?? 0, cost = u.cost[have], full = have >= u.max;
    return `<button class="ware" id="buy-${key}" ${full || cost > business.cash ? 'disabled' : ''}><b>${u.name}</b><span>${u.blurb}</span><em>${full ? 'All bought' : `$${cost}`}${u.max > 1 ? ` (${have}/${u.max})` : ''}</em></button>`;
  }).join('');
  show(`<div class="card">
    <h2>The deli</h2>
    <p>The business has <span class="cash">$${business.cash}</span>. Whatever you buy here stays bought.</p>
    <div class="wares">${wares}</div>
    <button class="go" id="back">Back on set</button>
  </div>`, {
    back: scenesScreen,
    ...Object.fromEntries(Object.entries(DELI).map(([key, u]) => [`buy-${key}`, () => { if (business.spend(u.cost[progress.deli[key] ?? 0])) { progress.buy(key); sound.play('buy'); deliScreen(); if (keyed) $(`buy-${key}`).focus({ preventScroll: true }); } }])),
  });
}

function introScreen(i) {
  offstage();
  index = i;
  const scene = sceneFor(i);
  const lesson = i === 0 ? `<div class="keys">
      <div><b>${keys ? 'Left and right' : 'Drag'}</b>to steer${keys ? ', or point the mouse' : ''}</div><div><b>${keys ? 'Space' : 'Tap'}</b>to throw a medicated bite${keys ? ', or click' : ''}</div>
      <div><b>${keys ? 'Up' : 'Swipe up'}</b>to jump</div><div><b>${keys ? 'Down' : 'Swipe down'}</b>to slide</div>
    </div><p>Fillings make the sandwich taller, and a taller sandwich makes every sale bigger. Lose the lot and she gets the bread.</p>` : `<p>${worded(scene.tip) ?? 'Same gardens, same sandwich, no ending. The kitchen runs low as you go.'}</p>`;
  show(`<div class="card">
    <h2>${endless() ? '' : `Scene ${i + 1}: `}${scene.title}</h2>
    ${lesson}
    <button class="go" id="go">Action</button>
    <button class="go quiet" id="scenes">All scenes</button>
  </div>`, { go: () => begin(i), scenes: scenesScreen });
}

function begin(i) {
  index = i; demo = false; paused = false; ending = 0; autopilot = null; hold = 0; streak = 0;
  legend.fresh();
  game = createChase(sceneFor(i), { deli: progress.deli, perks: business.perks() });
  view.reset(game);
  $('banner').classList.remove('high');
  hide();
  $('hud').hidden = false;
  for (const key of Object.keys(shown)) delete shown[key];
  drawHud();
  banner(sceneFor(i).title);
}
/** Someone runs behind the menus. */
function rehearsal() {
  demo = true; ending = 0;
  game = createChase({ ...SCENES[5], speed: [9, 9], peck: 9 });
  autopilot = createPlayer({ slip: 0.05 });
  view.reset(game);
}

function endScreen() {
  legend.save();
  const s = game, won = s.phase === 'won', scene = sceneFor(index), metres = Math.round(s.run), clean = s.pecked === 0;
  const last = index === SCENES.length - 1, first = won && last && !progress.scene(scene.id), further = endless() && metres > progress.best;
  if (won) progress.clear(scene.id, clean);
  if (endless()) progress.best = metres;
  const before = heroStage(storage);
  const record = Boolean(s.cures || s.till) && business.bank('chase', { cash: s.till, cures: s.cures, takings: s.till }); // walking straight out isn't a day's work
  const look = heroStage(storage);
  view.setLook(look);
  offstage();
  const story = s.phase === 'run' ? 'He walked off set with the sandwich. The studio is calling it a creative choice.' : won
    ? last ? 'He made her a sandwich of her own. She ate it in one go, and the plate, and left a two-star review.' : clean ? 'She never laid a beak on it. He took one bite, slowly.' : 'He made it out with most of a sandwich. She is still out there, looking in bins.'
    : 'She has the sandwich. He has the serviette.';
  show(`<div class="card">
    <h2>${won ? (last ? 'The end?' : 'Cut! Print it') : endless() ? `${metres} metres` : 'Lunch is over'}</h2>
    <p>${story}</p>
    ${look > before ? `<div class="him"><canvas id="him" width="224" height="300"></canvas><div><b>${LOOKS[look].name}</b><p>${LOOKS[look].line}</p></div></div>` : ''}
    <dl>
      <dt>Zombies cured</dt><dd>${s.cures}</dd>
      <dt>Tallest sandwich</dt><dd>${s.tallest === RULES.most ? 'The lot' : `${s.tallest} fillings`}</dd>
      ${endless() ? `<dt>Distance${further ? ', a record' : ''}</dt><dd>${metres} m</dd>` : `<dt>Dodged her</dt><dd>${s.dodged}</dd>`}
      <dt>Banked for the business${record ? ', a record' : ''}</dt><dd>$${s.till}</dd>
    </dl>
    ${first ? `<p>${ENDLESS.title} is open. It has no ending, on purpose.</p>` : ''}
    ${payLine(business, 'chase')}
    <button class="go" id="next">${won ? (last ? ENDLESS.title : 'Next scene') : 'Take two'}</button>
    <button class="go quiet" id="scenes">All scenes, and the deli</button>
    ${townLink()}
  </div>`, { next: () => introScreen(won ? index + 1 : index), scenes: scenesScreen });
  if ($('him')) { const paint = () => $('him') && view.portrait($('him'), ['lettuce', 'tomato', 'egg', 'cheese']); paint(); setTimeout(paint, 700); }
}

function pause() {
  if (paused || demo || game.phase !== 'run' || !panel.matches(':empty')) return;
  paused = true; fingers.clear();
  sound.hush();
  show(`<div class="card">
    <h2>Lunch break</h2>
    <p>“${world.pick('speaker')}”</p>
    <button class="go" id="resume">Keep running</button>
    ${howToButton('chase')}
    <button class="go quiet" id="sound">${soundLabel()}</button>
    ${feel.button()}
    <button class="go quiet" id="again">Start this scene again</button>
    <button class="go quiet" id="quit">Leave the set</button>
  </div>`, { resume, sound: toggleSound, feel: feel.toggle, again: () => begin(index), quit: () => { paused = false; if (game.cures || game.till) endScreen(); else scenesScreen(); } });
}
function resume() { paused = false; sound.unlock(); hide(); }

// ---- Playing -------------------------------------------------------------------
const live = () => game && !legend.busy && !paused && !demo && game.phase === 'run' && panel.matches(':empty');
let warned = 0;
function bite() {
  if (toss(game)) return;
  if (game.layers < 1 && game.view === 'back' && target(game) && game.time - warned > 2) { warned = game.time; banner('Nothing left but bread', 1100); }
}
const fingers = new Map();
canvas.addEventListener('pointerdown', (e) => {
  if (!live() || e.button > 0) return;
  e.preventDefault();
  sound.unlock();
  fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, ax: e.clientX, ay: e.clientY, at: e.timeStamp, from: e.timeStamp, moved: 0, lead: ![...fingers.values()].some((f) => f.lead) });
  try { canvas.setPointerCapture(e.pointerId); } catch { /* already gone */ }
});
canvas.addEventListener('pointermove', (e) => {
  const f = fingers.get(e.pointerId), mouse = e.pointerType === 'mouse';
  // He runs to wherever the mouse points, no button needed, unless the keys are steering.
  if (mouse && live() && !hold && performance.now() - steeredAt > 1500) steer(game, view.under(e.clientX));
  if (!f) return;
  if (!live()) { f.x = f.ax = e.clientX; f.y = f.ay = e.clientY; return; }
  // A phone can bundle several moves into one event, so look at each.
  for (const p of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) {
    const dx = p.clientX - f.x; f.x = p.clientX; f.y = p.clientY;
    f.moved = Math.max(f.moved, Math.hypot(p.clientX - f.ax, p.clientY - f.ay));
    if (p.timeStamp - f.at > 170) { f.at = p.timeStamp; f.ax = p.clientX; f.ay = p.clientY; }
    const up = f.ay - p.clientY, across = Math.abs(p.clientX - f.ax);
    if (Math.abs(up) > 26 && Math.abs(up) > across * 1.15) {
      const way = up > 0 ? jump : slide;
      // One long swipe is one jump or one slide
      if (way !== f.flicked || p.timeStamp - f.flickedAt > 240) way(game);
      f.at = f.flickedAt = p.timeStamp; f.ax = p.clientX; f.ay = p.clientY; f.flicked = way;
    } else if (!mouse && f.lead && Math.abs(dx) > 0) steer(game, game.to + dx * view.reach * 1.35);
  }
});
canvas.addEventListener('pointerup', (e) => { const f = fingers.get(e.pointerId); fingers.delete(e.pointerId); if (f && live() && !f.flicked && f.moved < (e.pointerType === 'mouse' ? 60 : 12) && e.timeStamp - f.from < 280) bite(); });
// A finger put down during the hero's big scene steers as soon as it is over.
addEventListener('pointerdown', (e) => {
  if (legend.busy && e.button <= 0) fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, ax: e.clientX, ay: e.clientY, at: e.timeStamp, from: 0, moved: 99, lead: ![...fingers.values()].some((f) => f.lead) });
}, true);
for (const end of ['pointerup', 'pointercancel']) addEventListener(end, (e) => fingers.delete(e.pointerId));
canvas.addEventListener('pointercancel', (e) => fingers.delete(e.pointerId));
const throwDecoy = () => { sound.unlock(); $('slam').blur(); // or space would press it again
  if (live()) decoy(game); };
$('slam').addEventListener('click', throwDecoy);
$('pause').addEventListener('click', pause);

let hold = 0, steeredAt = -9999;
const WAY = { ArrowLeft: -1, a: -1, ArrowRight: 1, d: 1 };
const held = new Set();
addEventListener('keydown', (e) => {
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (e.metaKey || e.ctrlKey || e.altKey) return; // the browser's own shortcuts
  if (legend.busy) { if (WAY[k]) { held.add(k); hold = WAY[k]; steeredAt = performance.now(); } return; }
  if (k === 'Escape' || k === 'p') { if (!e.repeat) paused ? resume() : pause(); return; }
  if (!live() || (e.target.closest?.('button') && (k === ' ' || k === 'Enter'))) return;
  if (WAY[k]) { held.add(k); hold = WAY[k]; steeredAt = performance.now(); } else if (e.repeat) return;
  else if (k === 'ArrowUp' || k === 'w') jump(game);
  else if (k === 'ArrowDown' || k === 's') slide(game);
  else if (k === ' ' || k === 'Enter') bite();
  else if (k === 'g') throwDecoy();
  else return;
  e.preventDefault(); sound.unlock();
});
addEventListener('keyup', (e) => {
  // A Mac doesn't say when a letter is let go while Command is down
  if (e.key === 'Meta') held.clear(); else held.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
  const was = hold; hold = held.size ? WAY[[...held].at(-1)] : 0;
  if (was && !hold && live()) steer(game, game.x + was * 0.25); // he stops when the key does
});
addEventListener('blur', () => { held.clear(); hold = 0; fingers.clear(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
// Leaving the page ends the scene like the pause screen's button does, so the till isn't lost.
addEventListener('pagehide', () => { if (!demo && (game.cures || game.till)) { paused = false; endScreen(); } });
document.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('wheel', (e) => { if (panel.matches(':empty')) e.preventDefault(); }, { passive: false }); // on a trackpad this would zoom the page or go back a page
addEventListener('resize', () => view.resize());

// ---- HUD ------------------------------------------------------------------------------
let bannerTimer = 0, subTimer = 0;
function banner(text, ms = 1700) {
  $('banner').textContent = text; $('banner').classList.add('on');
  clearTimeout(bannerTimer); bannerTimer = setTimeout(() => $('banner').classList.remove('on'), ms);
}
/** Subtitles, as on a film nobody dubbed properly. */
function sub(key, ms = 2000) {
  const list = SUBTITLES[key]; if (!list || demo) return;
  $('sub').textContent = list[Math.floor(Math.random() * list.length)]; $('sub').classList.add('on');
  clearTimeout(subTimer); subTimer = setTimeout(() => $('sub').classList.remove('on'), ms);
}
const shown = {};
function set(key, value, apply) { if (shown[key] !== value) { shown[key] = value; apply(value); } }
function drawHud() {
  set('till', game.till, (v) => { $('till').textContent = `$${v}`; });
  set('combo', game.layers, (v) => { $('combo').textContent = v >= RULES.most ? 'The lot! x2.0' : `Sales x${stackBonus(v).toFixed(1)}`; });
  if (endless()) set('shift', Math.floor(game.run / 5) * 5, (v) => { $('shift').textContent = `${v} m`; $('track').hidden = true; });
  else { set('shift', index, (v) => { $('shift').textContent = `Scene ${v + 1}`; $('track').hidden = false; }); set('bar', Math.round(share(game) * 100), (v) => { $('progress').style.width = `${v}%`; }); }
  set('charge', Math.round(game.charge * 100), (v) => { $('charge').style.height = `${v}%`; $('slam').disabled = v < 100; });
}

// ---- What the rules say happened ---------------------------------------------------------
const NAMED = { pecked: 'pecked', bitten: 'bitten', wing: 'wing', stomp: 'stomped', gate: 'gate' };
let taught = {};
let lotAt = -99, streak = 0;
function once(key, text) { if (taught[key] || progress.scene('c3') > 1) return; taught[key] = true; banner(text, 1900); }
function hear(e) {
  if (e.type === 'cure' && !demo) {
    legend.cure();
    e.streak = ++streak; e.tier = impact.streak(streak);
    if (e.tier) $('banner').classList.remove('on');
  }
  if (e.type === 'hurt' || e.type === 'lost') streak = 0;
  view.react(e, game, { hush: demo });
  if (demo) return;
  switch (e.type) {
    case 'jump': sound.play('dose', -5); break;
    case 'slide': sound.play('shoo', -8); break;
    case 'toss': sound.play('dose', 5); break;
    case 'cure': sound.play('cure', Math.min(streak, 12) / 2); sound.play('sale'); break;
    case 'filling': sound.play('pop', Math.min(e.layers, 12)); break;
    case 'lot': if (game.time < lotAt) lotAt = -99; if (game.time - lotAt > 14) { lotAt = game.time; banner('The lot!', 1300); sub('lot'); } sound.play('sting-cured'); break;
    case 'near': sound.play('sale', 5); break;
    case 'shadow': if (e.gate) once('gate', 'Line her up with the timber'); else once('shadow', 'Get out of her shadow'); break;
    case 'lock': sound.play('squawk', -14); break;
    case 'peck': sound.play('chase-peck'); if (!e.gate && Math.random() < 0.5) sub('peck'); break;
    case 'smash': sound.play('slam'); break;
    case 'clonk': sound.play('clink', -6); break;
    case 'stomp': sound.play('raid', -5); break;
    case 'sweep': sound.play('shoo', -12); break;
    case 'hurt': sound.play('raid', 3); sub(NAMED[e.how] ?? 'tripped'); break;
    case 'wrapped': sound.play('buy'); break;
    case 'empty': banner('Nothing left but bread', 1100); break;
    case 'ready': once('decoy', keys ? 'Press G for the decoy' : 'The decoy is ready'); sound.play('buy', 4); break;
    case 'decoy': sound.play('sting-cured'); banner('Second lunch!', 1200); sub('decoy', 2600); break;
    case 'fed': sound.play('sting-cured', 3); sub('fed'); break;
    case 'turn': $('banner').classList.toggle('high', e.view === 'front'); if (e.view === 'front') sub('turn', 2400); break;
    case 'move':
      if (e.move === 'roar') { sound.play('chase-honk'); sub('roar'); }
      if (e.move === 'gulp') { sound.play('chase-honk', 5); once('gulp', keys ? 'Press space to feed her' : 'Tap to feed her'); }
      if (e.move === 'wingLow') once('low', 'Jump the wing');
      if (e.move === 'wingHigh') once('high', 'Slide under it');
      if (e.move === 'stomp') once('stomp', 'Jump the ripple');
      break;
    case 'won': sound.play('sting-wave-clear'); if (game.scene.finale) sound.play('epic-boss'); if (e.amount) banner(`Leftovers: $${e.amount}`, 1800); break;
    case 'lost': sound.play('sting-game-over'); banner('She has the sandwich', 2200); break;
  }
}

// ---- Music and groans ---------------------------------------------------------------------
let groanIn = 5;
function soundtrack(dt) {
  if (demo || game.phase !== 'run') { sound.music(null); return; }
  sound.music(game.view === 'front' || game.layers >= RULES.most ? TRACK[1] : TRACK[0]);
  if (game.view === 'back' && (groanIn -= dt) <= 0) { groanIn = 6 + Math.random() * 7; sound.play(GROANS[Math.floor(Math.random() * 4)], Math.random() * 4 - 2); }
}

// ---- Loop -----------------------------------------------------------------------------------
let last = performance.now(), typical = 16;
function tick(real) {
  const dt = impact.time(real);
  if (autopilot && demo) autopilot(game, dt);
  if (hold && live()) steer(game, game.x + hold * 1.3);
  // Small steps, so nothing is missed on a slow phone
  for (let left = dt; left > 1e-6;) { const d = Math.min(left, 1 / 60); step(game, d); left -= d; }
  for (const e of game.events.splice(0)) hear(e);
  if (game.phase !== 'run') { ending += real; if (ending > (demo ? 0.5 : 1.9)) { if (demo) rehearsal(); else endScreen(); } }
  soundtrack(real);
  view.draw(game, dt, { menu: demo });
  if (!demo) drawHud();
}
function frame(t) {
  const dt = Math.min(0.05, (t - last) / 1000);
  // If frames keep coming late, draw fewer pixels. Not on a still picture, as it wipes the canvas
  if (t - last < 200) typical += (t - last - typical) * 0.02;
  if (typical > 27 && !paused && !legend.busy) { view.lighten(); typical = 16; }
  last = t;
  legend.update();
  if (!paused && !legend.busy && !window.chaseGame.held) tick(dt);
  requestAnimationFrame(frame);
}

// Dust and scratches for the print, made once
{
  const o = document.createElement('canvas'); o.width = o.height = 220; const k = o.getContext('2d');
  for (let i = 0; i < 900; i++) { k.fillStyle = i % 3 ? `rgba(255,236,200,${Math.random() * 0.2})` : `rgba(40,6,16,${Math.random() * 0.24})`; k.fillRect(Math.random() * 220, Math.random() * 220, 1 + Math.random() * 1.3, 1 + Math.random() * 1.3); }
  $('print').style.backgroundImage = `url(${o.toDataURL()})`;
}
// For the browser test and for poking at in the console.
window.chaseGame = { held: false, step: (dt) => { step(game, dt); for (const e of game.events.splice(0)) hear(e); }, get game() { return game; }, view, legend, tick, begin, endScreen, show: (i) => introScreen(i) };
rehearsal();
titleScreen();
requestAnimationFrame(frame);
firstTime('chase');
