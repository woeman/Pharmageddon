// Runs Replacement Bus Service in the page: input, screens and the frame loop.
import { openBusiness } from '../../shared/economy.js';
import { heroStage } from '../../shared/progress.js';
import { modeLinks, payLine, townLink } from '../../shared/modes.js';
import { firstTime, howToButton } from '../../shared/howto.js';
import { loadWorld } from '../../shared/world.js';
import { sound } from '../../shared/sound.js';
import { EPIC_SOUNDS, createLegend, feel, impact } from '../../shared/epic.js';
import { offerInstall } from '../../shared/install.js';
import { ROUTES, ENDLESS, DEPOT, LOOKS, LINES, GUS, RULES, fareBonus } from './config.js';
import { createRun, step, change, jump, kneel, goExpress, nextStop, legend as strike, progress as share } from './sim.js';
import { openProgress } from './progress.js';
import { createPlayer } from './player.js';
import { createView } from './view.js';

const $ = (id) => document.getElementById(id);
const panel = $('panel'), canvas = $('street');
let storage = null;
try { storage = window.localStorage; } catch { /* blocked: play unsaved */ }

const business = openBusiness(storage), progress = openProgress(storage);
const GROANS = ['groan-1', 'groan-2', 'groan-3', 'groan-hungry'];
const TRACK = ['runner-calm', 'runner-frantic'];
sound.names = ['dose', 'cure', 'sale', 'buy', 'raid', 'slam', 'pop', 'shoo', 'runner-bell', 'runner-kneel', 'runner-horn', 'runner-glass', 'runner-crash', ...GROANS, 'sting-cured', 'sting-wave-clear', 'sting-game-over', ...TRACK, ...EPIC_SOUNDS];
const [world, view] = await Promise.all([loadWorld(), createView(canvas, $('over'), { look: heroStage(storage) }).catch(() => null)]);
const mode = world.mode('runner');

let game = null, index = 0, demo = false, paused = false, ending = 0, autopilot = null;
const legend = createLegend({
  id: 'runner', worth: 1 / 170, line: 'Nobody waits any longer.',
  image: () => new URL(`../../../assets/runner/face-${heroStage(storage)}.webp`, import.meta.url),
  live: () => live(),
  strike: () => strike(game),
});
const endless = () => index >= ROUTES.length;
const routeFor = (i) => ROUTES[i] ?? ENDLESS;

// ---- Screens ------------------------------------------------------------------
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
const worded = (text) => (keys ? text?.replace('Swipe', 'Press') : text);
const soundLabel = () => (sound.muted ? 'Sound is off' : 'Sound is on');
function toggleSound() { sound.muted = !sound.muted; $('sound').textContent = soundLabel(); }
function offRoad() { $('hud').hidden = true; $('banner').classList.remove('on'); $('sub').classList.remove('on'); if (!demo) outForARun(); }

function titleScreen() {
  offRoad();
  const begun = progress.route('r1') > 0;
  show(`<div class="title"><div class="card">
    <h1>Pharmageddon</h1>
    <h2>${mode.name}</h2>
    <p>No bus is coming. He is the bus.</p>
    <button class="go" id="start">${begun ? 'Back on the road' : 'Start the service'}</button>
    ${modeLinks('runner')}
  </div></div>`, { start: begun ? routesScreen : () => introScreen(0) }, false);
  offerInstall($('start').parentElement);
}

function routesScreen() {
  offRoad();
  const done = ROUTES.every((r) => progress.route(r.id));
  const buttons = ROUTES.map((r, i) => {
    const mark = progress.route(r.id);
    return `<button class="route ${mark ? 'done' : ''} ${mark > 1 ? 'perfect' : ''}" id="route-${i}" ${progress.open(ROUTES, i) ? '' : 'disabled'}><b>${r.no.replace(', 2 and 3', '23')}</b><span>${r.title}</span><small>${mark > 1 ? 'A perfect service' : mark ? 'Running' : progress.open(ROUTES, i) ? 'Not running yet' : 'Suspended'}</small></button>`;
  }).join('');
  show(`<div class="card">
    <h2>Pick a route</h2>
    <div class="routes">${buttons}<button class="route long" id="endless" ${done ? '' : 'disabled'}><b>${ENDLESS.no}</b><span>${ENDLESS.title}</span><small>${progress.best ? `Longest night: ${progress.best} stops` : done ? 'It runs until it can\'t' : 'Opens when every route is running'}</small></button></div>
    <button class="go" id="depot">The depot, $${business.cash} to spend</button>
    <button class="go quiet" id="home">Back to the title</button>
  </div>`, { ...Object.fromEntries(ROUTES.map((_, i) => [`route-${i}`, () => introScreen(i)])), endless: () => introScreen(ROUTES.length), depot: depotScreen, home: titleScreen });
}

function depotScreen() {
  offRoad();
  const wares = Object.entries(DEPOT).map(([key, u]) => {
    const have = progress.depot[key] ?? 0, cost = u.cost[have], full = have >= u.max;
    return `<button class="ware" id="buy-${key}" ${full || cost > business.cash ? 'disabled' : ''}><b>${u.name}</b><span>${u.blurb}</span><em>${full ? 'All bought' : `$${cost}`} (${have}/${u.max})</em></button>`;
  }).join('');
  show(`<div class="card">
    <h2>The depot</h2>
    <p>The business has <span class="cash">$${business.cash}</span>. Whatever you buy here stays bought.</p>
    <div class="wares">${wares}</div>
    <button class="go" id="back">Back to the routes</button>
  </div>`, {
    back: routesScreen,
    ...Object.fromEntries(Object.entries(DEPOT).map(([key, u]) => [`buy-${key}`, () => { if (business.spend(u.cost[progress.depot[key] ?? 0])) { progress.buy(key); sound.play('buy'); depotScreen(); if (keyed) $(`buy-${key}`).focus({ preventScroll: true }); } }])),
  });
}

function introScreen(i) {
  offRoad();
  index = i;
  const route = routeFor(i);
  const lesson = i === 0 ? `<p>Run into zombies to cure them. They line up behind you, and the longer the line, the more everyone pays when you pull in at a stop on the left.</p>
    <div class="keys">
      <div><b>${keys ? 'Left and right' : 'Swipe across'}</b>to change lanes</div><div><b>${keys ? 'Up' : 'Swipe up'}</b>to jump</div>
      <div><b>${keys ? 'Down' : 'Swipe down'}</b>to kneel, as good buses do</div><div><b>${keys ? 'Space' : 'Express'}</b>${keys ? 'to go express. It ' : ''}fills up as you cure people</div>
    </div>${keys ? '<p>Mouse only? Click beside him to change lanes, above him to jump and below him to kneel.</p>' : ''}<p>Don't let the clock run out. A crash costs time, and some of the line lets go.</p>` : `<p>${worded(route.tip) ?? 'No terminus, no timetable to speak of, and less time at every stop.'}</p>`;
  show(`<div class="card">
    <h2>${endless() ? '' : `Route ${route.no}: `}${route.title}</h2>
    ${lesson}
    <button class="go" id="go">Depart</button>
    <button class="go quiet" id="routes">All routes</button>
  </div>`, { go: () => begin(i), routes: routesScreen });
}

function begin(i) {
  index = i; demo = false; paused = false; ending = 0; autopilot = null; warned = 99;
  game = createRun(routeFor(i), { depot: progress.depot, gus: progress.gus, perks: business.perks() });
  view.reset(game);
  legend.fresh();
  hide();
  $('hud').hidden = false;
  for (const key of Object.keys(shown)) delete shown[key];
  drawHud();
  banner(endless() ? routeFor(i).title : `Route ${routeFor(i).no}`);
}
/** The service runs by itself behind the menus. */
function outForARun() {
  demo = true; ending = 0;
  game = createRun({ ...ROUTES[0], legs: Array.from({ length: 30 }, () => ({ long: 200, pace: 1.1, rows: { folk: 2, queue: 2 } })), slack: 9 });
  for (let i = 0; i < 7; i++) game.folk.push({ ...game.folk[0], id: 9001 + i, who: ['commuter', 'tourist', 'tradie', 'poser', 'forward', 'packer', 'gus'][i], z: 3 + i * 2, x: 0, lane: 0, walk: 0, needs: 0, state: 'sick' });
  autopilot = createPlayer({ skips: 999 });
  view.reset(game);
}

function endScreen() {
  legend.save();
  const s = game, won = s.phase === 'won', route = routeFor(index), perfect = won && !s.skipped && !s.lost;
  const last = index === ROUTES.length - 1, first = won && last && !progress.route(route.id), further = endless() && s.passed > progress.best;
  if (won) progress.clear(route.id, perfect);
  if (endless()) progress.best = s.passed;
  const hired = s.gus && !progress.gus;
  if (hired) progress.hireGus();
  const before = heroStage(storage);
  const record = Boolean(s.cures || s.till) && business.bank('runner', { cash: s.till, cures: s.cures, takings: s.till }); // walking straight out isn't a day's work
  const look = heroStage(storage);
  view.setLook(look);
  offRoad();
  const story = s.phase === 'run' ? 'He stopped being a bus halfway along and walked home. Nobody noticed any difference in the service.' : won
    ? last ? 'Three buses came at once and he went through all of them. The timetable has been retired, with honours.' : perfect ? 'Every stop, every passenger, nobody lost. The city is checking whether this is legal.' : s.skipped ? 'He got there. So did most of the people who wanted to be somewhere else.' : 'He pulled in, knelt, and opened doors he does not have.'
    : endless() ? 'The last bus was, it turns out, the last bus.' : 'He ran out of timetable. A replacement for the replacement is on its way.';
  show(`<div class="card">
    <h2>${won ? (last ? 'Service restored' : perfect ? 'Perfect service' : 'Terminus') : endless() ? `${s.passed} stops` : s.phase === 'run' ? 'Off duty' : 'Service cancelled'}</h2>
    <p>${story}</p>
    ${look > before ? `<div class="him"><canvas id="him" width="150" height="200"></canvas><div><b>${LOOKS[look].name}</b><p>${LOOKS[look].line}</p></div></div>` : ''}
    ${hired ? `<p><b>${GUS.name}, ${GUS.age}, joins.</b> He drove buses for thirty years. ${GUS.ability}. Smitten by: ${GUS.smitten_by.toLowerCase()}. Cured by: ${GUS.cured_by.toLowerCase()}.</p>` : ''}
    <dl>
      <dt>Zombies cured</dt><dd>${s.cures}</dd>
      <dt>Longest line</dt><dd>${s.longest}</dd>
      <dt>Stops called at</dt><dd>${s.called} of ${s.called + s.skipped}</dd>
      ${won ? `<dt>Time in hand</dt><dd>$${s.spare}</dd>` : endless() ? `<dt>Longest night</dt><dd>${progress.best} stops${further ? ', a record' : ''}</dd>` : ''}
      <dt>Banked for the business${record ? ', a record' : ''}</dt><dd>$${s.till}</dd>
    </dl>
    ${first ? `<p>${ENDLESS.title} is open. It has no terminus, on purpose.</p>` : ''}
    ${payLine(business, 'runner')}
    <button class="go" id="next-route">${won ? (last ? ENDLESS.title : 'Next route') : 'Try again'}</button>
    <button class="go quiet" id="routes">All routes, and the depot</button>
    ${townLink()}
  </div>`, { 'next-route': () => introScreen(won ? index + 1 : index), routes: routesScreen });
  if ($('him')) view.portrait($('him'));
}

function pause() {
  if (paused || demo || game?.phase !== 'run' || !panel.matches(':empty')) return;
  paused = true; fingers.clear();
  sound.hush();
  show(`<div class="card">
    <h2>Layover</h2>
    <p>“${world.pick('speaker')}”</p>
    <button class="go" id="resume">Keep running</button>
    ${howToButton('runner')}
    <button class="go quiet" id="sound">${soundLabel()}</button>
    ${feel.button()}
    <button class="go quiet" id="again">Start this route again</button>
    <button class="go quiet" id="quit">End the service</button>
  </div>`, { resume, sound: toggleSound, feel: feel.toggle, again: () => begin(index), quit: () => { paused = false; if (game.cures || game.till) endScreen(); else routesScreen(); } });
}
function resume() { paused = false; sound.unlock(); hide(); }

// ---- Playing ----------------------------------------------------------------------
const live = () => Boolean(game) && !paused && !demo && game.phase === 'run' && panel.matches(':empty');
const playing = () => live() && !legend.busy;
// Each stretch of a finger's path that is long enough counts, so one long wiggle
// can change lanes twice without lifting.
const fingers = new Map();
canvas.addEventListener('pointerdown', (e) => {
  if (!playing() || e.button > 0) return;
  e.preventDefault();
  sound.unlock();
  fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, at: e.timeStamp, way: '' });
  try { canvas.setPointerCapture(e.pointerId); } catch { /* already gone */ }
});
canvas.addEventListener('pointermove', (e) => {
  const f = fingers.get(e.pointerId);
  if (!f || !live()) return;
  // A finger held down through the hero's big scene carries on from wherever it is after
  if (legend.busy) { f.x = e.clientX; f.y = e.clientY; f.at = e.timeStamp; f.way = ''; return; }
  for (const p of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) {
    const dx = p.clientX - f.x, dy = p.clientY - f.y, far = Math.max(Math.abs(dx), Math.abs(dy));
    if (p.timeStamp - f.at > 260 && far < 22) { f.x = p.clientX; f.y = p.clientY; f.at = p.timeStamp; f.way = ''; continue; }
    const way = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
    // However long it is, one swipe is one lane. Turning back, or resting, starts the next.
    if (way === f.way) { if (far >= 8) { f.x = p.clientX; f.y = p.clientY; f.at = p.timeStamp; } continue; }
    if (far < (f.way ? 34 : 24)) continue;
    move(way); f.moved = true;
    f.x = p.clientX; f.y = p.clientY; f.at = p.timeStamp; f.way = way;
  }
});
for (const end of ['pointerup', 'pointercancel']) canvas.addEventListener(end, (e) => {
  const f = fingers.get(e.pointerId);
  fingers.delete(e.pointerId);
  // Dragging a trackpad is hard work, so a click beside, above or below him does the same as a swipe
  if (f && end === 'pointerup' && e.pointerType === 'mouse' && !f.moved && live()) move(view.side(game, e.clientX, e.clientY));
});
function move(way) {
  if (way === 'left') change(game, -1); else if (way === 'right') change(game, 1); else if (way === 'up') jump(game); else kneel(game);
}
const express = () => { sound.unlock(); $('slam').blur(); if (playing()) goExpress(game); };
// On the way down, because a tap straight after a swipe may never become a click
for (const kind of ['pointerdown', 'click']) $('slam').addEventListener(kind, express);
$('pause').addEventListener('click', pause);

const WAY = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down' };
addEventListener('keydown', (e) => {
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (e.metaKey || e.ctrlKey || e.altKey) return; // the browser's own shortcuts
  if (k === 'Escape' || k === 'p') { if (!e.repeat && !legend.busy) paused ? resume() : pause(); return; }
  if (!playing() || e.repeat || (e.target.closest?.('button') && (k === ' ' || k === 'Enter'))) return;
  if (WAY[k]) move(WAY[k]); else if (k === ' ' || k === 'g') express(); else return;
  e.preventDefault(); sound.unlock();
});
addEventListener('blur', () => fingers.clear());
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
// Leaving the page ends the service like the pause screen's button does, so the till isn't lost.
addEventListener('pagehide', () => { if (!demo && (game?.cures || game?.till)) { paused = false; endScreen(); } });
document.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('wheel', (e) => { if (panel.matches(':empty')) e.preventDefault(); }, { passive: false }); // on a trackpad this would zoom the page or go back a page
addEventListener('resize', () => view?.resize());

// ---- HUD ------------------------------------------------------------------------------
let bannerTimer = 0, subTimer = 0;
function banner(text, ms = 1500) {
  $('banner').textContent = text; $('banner').classList.add('on');
  clearTimeout(bannerTimer); bannerTimer = setTimeout(() => $('banner').classList.remove('on'), ms);
}
/** An announcement. */
function sub(key, ms = 2300) {
  if (demo) return;
  const list = LINES[key];
  $('sub').textContent = list ? list[Math.floor(Math.random() * list.length)] : key; $('sub').classList.add('on');
  clearTimeout(subTimer); subTimer = setTimeout(() => $('sub').classList.remove('on'), ms);
}
const shown = {};
function set(key, value, apply) { if (shown[key] !== value) { shown[key] = value; apply(value); } }
let warned = 99;
function drawHud() {
  const s = game, many = s.line.length, stop = nextStop(s), far = stop ? stop.z - RULES.platform - s.z : 0;
  set('till', s.till, (v) => { $('till').textContent = `$${v}`; });
  set('line', many, (v) => { $('combo').innerHTML = v ? `${v} aboard<br>Fares x${fareBonus(v).toFixed(1)}` : 'Nobody aboard'; });
  set('clock', Math.ceil(s.clock), (v) => { $('clock').textContent = v; $('clock').parentElement.classList.toggle('late', v <= 6); });
  set('shift', endless() ? s.passed : index, () => { $('shift').textContent = endless() ? `${s.passed} stops` : 'seconds'; $('track').hidden = endless(); });
  set('bar', Math.round(share(s) * 100), (v) => { $('progress').style.width = `${v}%`; });
  const near = stop && far < 55 && far > -6 && !stop.final && !stop.called;
  set('next', stop ? `${near ? 1 : 0}${stop.name}` : '', () => { $('next').textContent = !stop ? '' : near ? `Pull in left: ${stop.name}` : `${stop.final ? 'Terminus' : 'Next'}: ${stop.name}`; $('next').classList.toggle('near', Boolean(near)); });
  set('charge', Math.round(s.express ? (s.express / RULES.expressTime) * 100 : s.charge * 100), (v) => { $('charge').style.height = `${v}%`; $('slam').disabled = Boolean(s.express) || v < 100; });
  if (s.clock < 7 && Math.ceil(s.clock) < warned && s.phase === 'run') { if (warned > 7) sub('late'); warned = Math.ceil(s.clock); sound.play('pop', 7 - warned); }
  if (s.clock > 9) warned = 99;
}

// ---- What the rules say happened ---------------------------------------------------------
const taught = {};
let struck = 0; // how many the strike has cured so far, so they chime one after the other
function once(key, text) { if (taught[key]) return false; taught[key] = true; banner(text, 1900); return true; }
function hear(e) {
  if (e.type === 'shaken' && !demo) legend.cure(); // he pays, so he counts
  if (e.type === 'cure' && !demo) { legend.cure(); e.tier = impact.streak(e.aboard); }
  view.react(e, game);
  if (demo) return;
  switch (e.type) {
    case 'change': sound.play('shoo', 7); break;
    case 'jump': sound.play('dose', -5); break;
    case 'kneel': sound.play('runner-kneel'); break;
    case 'bump': sound.play('runner-crash', 7); break;
    case 'legend': struck = 1; break;
    case 'cure': if (struck) { setTimeout(() => sound.play('cure', Math.min(e.aboard, 16) / 2), 60 * struck++); break; } sound.play('cure', Math.min(e.aboard, 16) / 2); if (e.one.stop && Math.random() < 0.4) sub(`“${world.curedLine(e.one.type)}”`); break;
    case 'heavy': sound.play('epic-boss'); sub('heavy'); break;
    case 'gus': sub(`${GUS.name}, ${GUS.age}, thirty years behind the wheel, is aboard.`, 3200); sound.play('sting-cured'); break;
    case 'ready': sound.play('buy', 4); once('ready', 'Express is ready'); break;
    case 'express': sound.play('runner-horn'); sound.play('slam'); sub('express'); break;
    case 'expressEnds': sound.play('runner-crash', -4); break;
    case 'smash': sound.play('runner-crash', Math.random() * 6 - 3); break;
    case 'crash': sound.play('runner-crash'); sound.play('raid', 2); sub(e.how === 'forward' ? 'bowled' : 'crash'); break;
    case 'enter': sound.play('runner-bell', 5); if (!e.thing.three && Math.random() < 0.6) sub('thru'); break;
    case 'burst': sound.play('runner-glass'); break;
    case 'three': sound.play('runner-horn', -3); banner('Three at once!', 1300); break;
    case 'evader': sound.play('squawk', -8); once('evader', 'Swerve! Swerve!'); sub('evader', 3000); break;
    case 'shaken': sound.play('sale', 3); sub('shaken'); break;
    case 'stop': sound.play('runner-bell'); if (e.off.length) { for (let i = 0; i < Math.min(7, e.off.length); i++) setTimeout(() => sound.play('sale', i * 1.5), 90 + i * 85); } if (!e.stop.final) { if (!once('kneel', worded('Swipe down to kneel for tips')) && e.off.length >= 15) banner('Full bus!', 1100); } break;
    case 'knelt': sound.play('sting-cured'); sub('kneel'); break;
    case 'skipped': sub('skip'); break;
    case 'time': view.say(`+${Math.round(e.amount)} seconds`, game.x, 2.4, game.z + 5, { colour: '#7affea', size: 22, life: 1.5 }); break;
    case 'won': sound.play('sting-wave-clear'); banner('Terminus. All change!', 2200); break;
    case 'lost': sound.play('sting-game-over'); banner('Service cancelled', 2200); break;
  }
}

// ---- Music and groans ---------------------------------------------------------------------
let groanIn = 5;
function soundtrack(dt) {
  if (demo || game.phase !== 'run') { sound.music(null); return; }
  const rush = game.express > 0 || game.clock < 7 || game.things.some((t) => t.three && !t.done);
  sound.music(rush ? TRACK[1] : TRACK[0]);
  if ((groanIn -= dt) <= 0) { groanIn = 6 + Math.random() * 8; sound.play(GROANS[Math.floor(Math.random() * 4)], Math.random() * 4 - 2); }
}

// ---- Loop -----------------------------------------------------------------------------------
let last = performance.now(), typical = 16;
function tick(real) {
  const dt = demo ? real : impact.time(real);
  if (autopilot && demo) { autopilot(game, dt); game.clock = 60; }
  // Small steps, so nothing is missed on a slow phone
  for (let left = dt; left > 1e-6;) { const d = Math.min(left, 1 / 60); step(game, d); left -= d; }
  struck = 0;
  for (const e of game.events.splice(0)) hear(e);
  if (game.phase !== 'run') { ending += real; if (ending > (demo ? 0.5 : 2.4)) { if (demo) outForARun(); else endScreen(); } }
  soundtrack(real);
  view.draw(game, dt, { menu: demo });
  if (!demo) drawHud();
}
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  // If frames keep coming late, draw fewer pixels
  if (now - last < 200) typical += (now - last - typical) * 0.02;
  if (typical > 27) { view.lighten(); typical = 16; }
  last = now;
  legend.update();
  if (view.lost) pause(); // the graphics are gone for a moment, so don't let him run blind
  if (!paused && !legend.busy && !window.busGame.held) tick(dt);
  requestAnimationFrame(frame);
}

// For the browser test and for poking at in the console.
window.busGame = { held: false, get game() { return game; }, set game(g) { game = g; }, view, legend, tick, begin, endScreen, show: (i) => introScreen(i) };
if (view) {
  outForARun();
  titleScreen();
  requestAnimationFrame(frame);
  firstTime('runner');
} else {
  show(`<div class="card"><h2>${mode.name}</h2><p>This one is drawn in 3D, and this browser can't do that. Try another browser, or turn on hardware graphics in its settings.</p>${townLink()}</div>`);
}
