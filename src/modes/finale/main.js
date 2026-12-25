// Runs The Last Dose in the page: input, screens and the frame loop.
import { openBusiness } from '../../shared/economy.js';
import { heroStage, readSave } from '../../shared/progress.js';
import { heroReveal, loadArt } from '../../shared/sprites.js';
import { payLine, townLink } from '../../shared/modes.js';
import { loadWorld } from '../../shared/world.js';
import { sound } from '../../shared/sound.js';
import { offerInstall } from '../../shared/install.js';
import { ASKING, PHASES, QUIET, RIVALS, STILL } from './config.js';
import { askForHelp, createFight, mouthful, patience, retry, setWidth, step, useSpecial } from './sim.js';
import { createView } from './view.js';

const $ = (id) => document.getElementById(id);
const panel = $('panel'), canvas = $('street'), big = $('big');
let storage = null;
try { storage = window.localStorage; } catch { /* blocked: play unsaved */ }
const chosen = (() => { try { return storage?.getItem('pharmageddon.calm'); } catch { return null; } })();
const calm = chosen === '1' || (chosen !== '0' && matchMedia('(prefers-reduced-motion: reduce)').matches);
document.body.classList.toggle('calm', calm);

const WON = 'pharmageddon.finale.v1', PLACE = 'pharmageddon.finale.checkpoint';
const allies = readSave(storage, 'pharmageddon.story.v1').allies ?? {};
const business = openBusiness(storage);
const MUSIC = [null, 'siege-frantic', 'battle-frantic', 'boss', 'boss', 'siege-frantic'];
const GROANS = ['groan-1', 'groan-2', 'groan-3'];
sound.names = ['dose', 'cure', 'sale', 'buy', 'pop', 'raid', 'slam', 'squawk', 'toad', 'signature', 'clash-win', 'match-bottle', 'smoko', 'groan-hungry', ...GROANS, 'sting-cured', 'sting-wave-clear', 'sting-game-over', 'siege-frantic', 'battle-frantic', 'boss'];
const world = await loadWorld();
const mode = world.mode('finale') ?? { name: 'The Last Dose', setup: 'He drank the lot. He is taller than the city now, and he would like to talk to you about it.' };
await Promise.all(['24px Bangers', '700 20px Barlow'].map((f) => document.fonts.load(f).catch(() => {})));
const view = createView(canvas, { calm });

let game = createFight({ width: view.resize(), allies });
let playing = false, onTitle = true, paused = false, banked = false, ending = 0, easier = false, lostHere = 0;

const place = () => { const p = readSave(storage, PLACE); return p.phase >= 2 && p.phase <= 5 ? { phase: Math.floor(p.phase), time: Number(p.time) || 0, easy: p.easy === true } : null; };
const keep = (key, value) => { try { if (value) storage?.setItem(key, JSON.stringify(value)); else storage?.removeItem(key); } catch { /* play on unsaved */ } };

// ---- Screens ------------------------------------------------------------------
let shownAt = 0;
const settling = () => performance.now() - shownAt < 300;
// Whatever was being tapped a moment ago shouldn't press the new screen's buttons
panel.addEventListener('click', (e) => { if (settling()) { e.preventDefault(); e.stopPropagation(); } }, true);
function show(html, actions = {}, dim = true) {
  panel.className = dim ? 'dim' : '';
  panel.innerHTML = html;
  shownAt = performance.now();
  document.body.classList.remove('playing');
  for (const [id, run] of Object.entries(actions)) $(id)?.addEventListener('click', () => { sound.unlock(); run(); });
  panel.scrollTop = 0;
}
function hide() { panel.innerHTML = ''; panel.className = ''; document.body.classList.toggle('playing', playing); }
const soundLabel = () => (sound.muted ? 'Sound is off' : 'Sound is on');
function toggleSound() { sound.muted = !sound.muted; $('sound').textContent = soundLabel(); }
const easyLabel = () => (easier ? 'Easier is on' : 'Easier is off');
function toggleEasy() { easier = !easier; $('easy').textContent = easyLabel(); $('easy').setAttribute('aria-pressed', easier); }
const finger = () => matchMedia('(pointer: coarse)').matches;

const SIDEWAYS = 'Your phone is on its side. It works, but the fine print gets very fine. Upright is better.';
function titleScreen() {
  playing = false; onTitle = true; paused = false;
  loadArt('', heroStage(storage));
  game = createFight({ width: view.resize(), allies });
  game.events.length = 0;
  $('hud').hidden = true;
  const from = place(), won = readSave(storage, WON);
  if (from) easier = from.easy;
  show(`<div class="title"><div class="card">
    <h1>Pharmageddon</h1>
    <h2>${mode.name}</h2>
    <p>${mode.setup.replace(/\.$/, '')}.</p>
    <p class="fits">Good on a phone held upright, or a computer with a mouse or keys.</p>
    <p class="turn">${SIDEWAYS}</p>
    ${won.won ? `<p>Cured once already${won.best ? `, in ${clock(won.best)}` : ''}. He has asked for a second opinion.</p>` : ''}
    <button class="go" id="start">${from ? `Carry on: ${PHASES[from.phase].name}` : 'Go up on the roof'}</button>
    ${from ? '<button class="go quiet" id="top">Start from the top</button>' : ''}
    <button class="go quiet" id="how">How to play</button>
    ${townLink()}
  </div></div>`, { start: () => (from ? start(from) : howScreen(() => start())), top: () => howScreen(() => start()), how: () => howScreen(() => start(from ?? {})) }, false);
  offerInstall($('start').parentElement);
}

const HOW = () => `<ul class="how">
    <li><b>${finger() ? 'Drag anywhere' : 'Move the mouse'}</b>${finger() ? 'He follows your thumb. You don\'t have to touch him.' : 'He follows it, no button needed. Arrow keys or A and D work too.'}</li>
    <li><b>He throws by himself</b>Stand near what you want dosed.</li>
    <li><b>Dodge what has a hot rim</b>Only the round badge on his chest can be hit. Each hit costs the queue some patience.</li>
    <li class="good"><b>Teal is always good</b>Catch teal words. They calm the queue or fill the Full Course.</li>
    <li class="good"><b>The Full Course</b>${finger() ? 'When the round button is full, tap it, or tap anywhere.' : 'When the round button is full, press space or click.'} It clears the air.</li>
  </ul>
  <p class="fits">Plays well on a phone held upright, and on a computer with a mouse or just the keys. Five parts, about four minutes. If you lose, you go back to the start of that part, not the beginning.</p>
  <p class="turn">${SIDEWAYS}</p>`;
function howScreen(next) {
  show(`<div class="card"><h2>How to play</h2>${HOW()}
    <button class="go" id="go">Right then</button>
    <button class="go quiet" id="easy" aria-pressed="${easier}">${easyLabel()}</button>
    <p class="fits">Easier: slower brunch, more patience, and he is cured sooner.</p>
  </div>`, { go: next, easy: toggleEasy });
}

function start({ phase = 1, time = 0 } = {}) {
  loadArt('', heroStage(storage));
  game = createFight({ width: view.resize(), phase, time, easy: easier, allies, perks: business.perks(), seed: (Math.random() * 2 ** 31) | 0 });
  banked = false; lostHere = 0;
  carryOn();
}
function carryOn() {
  playing = true; onTitle = false; paused = false; ending = 0; game.aim = null; game.holding = false;
  keys.clear(); fingers.clear(); view.clear();
  for (const id of ['speech', 'banner', 'rule', 'arrival']) $(id).classList.remove('on', 'low');
  big.hidden = true;
  hide();
  $('hud').hidden = false;
}

function lostScreen() {
  lostHere++;
  const offer = lostHere >= 2 && !game.easy;
  show(`<div class="card">
    <h2>The queue has gone home</h2>
    <p>They were very polite about it. Two of them left a note.</p>
    <p class="last">${PHASES[game.phase].name}: ${PHASES[game.phase].rule}</p>
    ${offer ? '<p>He is quite large. There is no shame in a smaller dose.</p><button class="go" id="gentle">Try again, easier</button>' : ''}
    <button class="go ${offer ? 'quiet' : ''}" id="again">Try this part again</button>
    ${game.easy ? '<button class="go quiet" id="easy" aria-pressed="true">Easier is on</button>' : ''}
    <button class="go quiet" id="quit">Go downstairs</button>
  </div>`, { gentle: () => { easier = true; again(); }, again, easy: toggleEasy, quit });
}
function again() { retry(game, easier); savePlace(); carryOn(); }
function savePlace() { if (game.phase > 1) keep(PLACE, { phase: game.phase, time: Math.round(game.time), easy: game.easy }); }

function bank() {
  if (banked || !game.cures) return false; // walking straight out isn't a day's work
  banked = true;
  return business.bank('finale', { cash: game.takings, cures: game.cures, takings: game.takings });
}
/** Stop for now. What was earned is banked once, and the place is kept. */
function quit() {
  paused = false; playing = false;
  savePlace();
  const before = heroStage(storage), earned = game.cures, record = bank();
  if (!earned) { titleScreen(); return; }
  $('hud').hidden = true;
  show(`<div class="card">
    <h2>He has gone downstairs</h2>
    <p>The giant is still out there. He is telling a ferry about gratitude.</p>
    ${sums(record)}
    ${payLine(business, 'finale')}
    ${heroReveal('', before, heroStage(storage))}
    <button class="go" id="back">Back up to the roof</button>
    ${townLink()}
  </div>`, { back: titleScreen });
}
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const sums = (record) => `<dl>
      <dt>Zombies cured</dt><dd>${game.cures}</dd>
      <dt>Time on the roof</dt><dd>${clock(game.time)}</dd>
      <dt>Banked for the business${record ? ', a record' : ''}</dt><dd>$${game.takings}</dd>
    </dl>`;

function save() {
  const old = readSave(storage, WON), time = Math.round(game.time);
  keep(WON, { won: true, best: old.won && old.best > 0 ? Math.min(old.best, time) : time, phase: 5, easy: game.easy && !(old.won && old.easy === false) });
  keep(PLACE, null);
}
function wonScreen() {
  playing = false;
  const before = heroStage(storage), record = bank();
  $('hud').hidden = true;
  show(`<div class="card">
    <h2>Cured</h2>
    <p class="last">“${PHASES[5].beaten}”</p>
    ${sums(record)}
    ${payLine(business, 'finale')}
    ${heroReveal('', before, heroStage(storage))}
    <a class="go" id="ending" href="./?from=finale&amp;result=won" style="display:grid;place-items:center;text-decoration:none">See the ending</a>
    <button class="go quiet" id="replay">Fight him again</button>
  </div>`, { replay: () => howScreen(() => start()) });
}

function pause() {
  if (paused || !playing || !panel.matches(':empty')) return;
  paused = true; keys.clear(); fingers.clear(); game.holding = false; game.move = { x: 0, y: 0 };
  sound.hush();
  show(`<div class="card">
    <h2>He is on hold</h2>
    <p>“${world.pick('speaker')}”</p>
    <p class="last">${PHASES[game.phase].name}: ${PHASES[game.phase].rule}</p>
    <button class="go" id="resume">Back on the roof</button>
    <button class="go quiet" id="sound">${soundLabel()}</button>
    <button class="go quiet" id="quit">Go downstairs</button>
  </div>`, { resume, sound: toggleSound, quit });
}
function resume() { paused = false; sound.unlock(); hide(); }

// ---- Playing ----------------------------------------------------------------------
const live = () => playing && !paused && panel.matches(':empty');
const keys = new Set(), fingers = new Map();
/** One button does everything: ask, hold, or the Full Course. */
function press() {
  if (game.stage === 'ask') askForHelp(game);
  else if (game.stage === 'fight') useSpecial(game);
}
canvas.addEventListener('pointerdown', (e) => {
  if (!live() || e.button > 0) return;
  e.preventDefault(); sound.unlock();
  fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, from: performance.now(), far: 0, mouse: e.pointerType === 'mouse' });
  try { canvas.setPointerCapture(e.pointerId); } catch { /* already gone */ }
  if (e.pointerType === 'mouse') { follow(e); if (game.stage === 'fight') press(); }
});
/** The mouse says where to stand. A finger only says which way to go. */
function follow(e) { const p = view.point(e.clientX, e.clientY); keys.clear(); game.aim = { x: p.x, y: p.y + 40 }; }
canvas.addEventListener('pointermove', (e) => {
  if (!live()) return;
  if (e.pointerType === 'mouse') { follow(e); return; }
  const f = fingers.get(e.pointerId);
  if (!f) return;
  const dx = e.clientX - f.x, dy = e.clientY - f.y;
  f.x = e.clientX; f.y = e.clientY; f.far += Math.hypot(dx, dy);
  const from = game.aim ?? { x: game.hero.x, y: game.hero.y };
  game.aim = { x: Math.max(30, Math.min(game.width - 30, from.x + view.units(dx) * 1.3)), y: Math.max(815, Math.min(890, from.y + view.units(dy) * 1.1)) };
});
for (const end of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(end, (e) => {
  const f = fingers.get(e.pointerId);
  fingers.delete(e.pointerId);
  if (f && end === 'pointerup' && !f.mouse && live() && f.far < 9 && performance.now() - f.from < 220 && game.stage === 'fight') press();
});
for (const kind of ['pointerdown', 'click']) $('slam').addEventListener(kind, () => { if (live()) { sound.unlock(); press(); } });
let pressing = false;
big.addEventListener('pointerdown', (e) => { sound.unlock(); if (game.stage === 'hold') { pressing = true; try { big.setPointerCapture(e.pointerId); } catch { /* fine */ } } });
big.addEventListener('click', () => { if (live() && game.stage === 'ask') press(); });
for (const end of ['pointerup', 'pointercancel', 'lostpointercapture']) big.addEventListener(end, () => { pressing = false; });
$('pause').addEventListener('click', pause);

const WAYS = { ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0], ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1], ' ': null, Enter: null };
const keyOf = (e) => (e.key.length === 1 ? e.key.toLowerCase() : e.key);
addEventListener('keydown', (e) => {
  const k = keyOf(e);
  if (k === 'Escape' || k === 'p') { if (!e.repeat) paused ? resume() : pause(); return; }
  if (!live() || !(k in WAYS) || e.ctrlKey || e.metaKey || e.altKey || e.target === $('pause')) return;
  e.preventDefault(); sound.unlock();
  if (e.repeat) return;
  keys.add(k);
  if (WAYS[k]) game.aim = null; else press();
});
addEventListener('keyup', (e) => keys.delete(keyOf(e)));
addEventListener('blur', () => { keys.clear(); fingers.clear(); pressing = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
// Leaving the page banks what was earned, like the pause screen's way out does
addEventListener('pagehide', () => { if (!playing) return; if (game.stage !== 'won') savePlace(); bank(); });
// The browser may bring the page back as it was left. Those takings are spoken for.
addEventListener('pageshow', (e) => { if (e.persisted && banked) titleScreen(); });
document.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('resize', () => { setWidth(game, view.resize()); if (!live()) view.draw(game, 0, { menu: onTitle }); });
function steer() {
  let x = 0, y = 0;
  for (const k of keys) if (WAYS[k]) { x += WAYS[k][0]; y += WAYS[k][1]; }
  game.move = { x: Math.sign(x), y: Math.sign(y) };
  game.holding = pressing || keys.has(' ') || keys.has('Enter') || (game.stage === 'hold' && fingers.size > 0);
}

// ---- HUD ------------------------------------------------------------------------------
const timers = {};
function flash(id, text, ms) {
  $(id).textContent = text; $(id).classList.add('on');
  clearTimeout(timers[id]); timers[id] = setTimeout(() => $(id).classList.remove('on'), ms);
}
/** Somebody speaks: the giant, or our side (`him`). */
function speak(text, ms = 3000, him = false) { $('speech').classList.toggle('him', him); flash('speech', text, ms); }
const shown = {};
function set(name, value, apply) { if (shown[name] !== value) { shown[name] = value; apply(value); } }
function drawHud() {
  const g = game;
  set('hearts', `${g.hearts}/${patience(g)}`, () => { $('hearts').innerHTML = '<b></b>'.repeat(Math.max(0, g.hearts)) + '<i></i>'.repeat(Math.max(0, patience(g) - g.hearts)); $('hearts').setAttribute('aria-label', `${g.hearts} of ${patience(g)}`); });
  const label = g.phase === 1 && g.strips.some((s) => s > 0), rinsing = g.phase === 5;
  const much = label ? g.strips.reduce((a, b) => a + b, 0) / (g.strip * g.strips.length) : rinsing ? mouthful(g) : g.health / g.full;
  set('health', Math.round(much * 200), (v) => { $('health').style.width = `${v / 2}%`; });
  set('bar', label ? 'bar label' : rinsing ? 'bar rinse' : 'bar', (v) => { $('track').className = v; });
  set('what', label ? 'The label on his bottle' : rinsing ? (g.round ? 'Rinse, again' : 'Rinse') : g.phase === 2 ? 'Catch the clause' : PHASES[g.phase].name, (v) => { $('what').textContent = v; });
  set('charge', Math.round(g.charge * 100), (v) => { $('charge').style.height = `${v}%`; $('slam').disabled = v < 100; });
  set('slam', g.stage === 'ask' || g.stage === 'quiet' || g.stage === 'hold', (v) => { $('slam').style.visibility = v ? 'hidden' : ''; });
  set('over', g.stage === 'spit' || g.stage === 'shrink' || g.stage === 'won', (v) => $('hud').classList.toggle('over', v));
  set('big', g.stage === 'ask' ? 'ask' : g.stage === 'hold' ? 'hold' : '', (v) => {
    big.hidden = !v;
    big.innerHTML = v === 'ask' ? 'Ask for help' : `Hold to make him ${g.round ? 'SPIT' : 'spit'}<small>${finger() ? 'Hold here' : 'Hold space, or the mouse button'}</small>`;
  });
  if (g.stage === 'hold') big.style.setProperty('--held', `${(g.held / PHASES[5].hold) * 100}%`); else big.style.removeProperty('--held');
}

// ---- What the rules say happened ---------------------------------------------------------
let doseAt = 0, stillAt = 0;
function hear(e) {
  view.react(e, game);
  switch (e.type) {
    case 'phase':
      flash('banner', PHASES[e.n].name, 3300); flash('rule', PHASES[e.n].rule, 3700); speak(PHASES[e.n].says, 4200);
      if (e.n === 4 && !game.asked) $('rule').classList.remove('on');
      if (e.n > 1) { savePlace(); sound.play('groan-hungry', -9); }
      break;
    case 'hit': if (game.time - doseAt > 0.17) { doseAt = game.time; sound.play('dose', Math.random() * 3); } break;
    case 'near': sound.play('dose', 5); break;
    case 'cure': sound.play('cure', Math.min(game.combo, 24) / 3); if (Math.random() < 0.3) speak(`“${world.curedLine(e.z.type)}”`, 1900, true); break;
    case 'peel': sound.play('sale', e.strip * 2); sound.play('pop', -6); if (e.last) speak('The label is off. Now he can\'t heal. Dose HIM.', 3000, true); break;
    case 'glug': sound.play('match-bottle', -5); break;
    case 'clause': sound.play(e.legal ? 'signature' : 'buy', 3); break;
    case 'struck': sound.play('raid'); break;
    case 'shielded': sound.play('squawk', 4); break;
    case 'special': sound.play('slam'); break;
    case 'landed': sound.play('slam', 7); break;
    case 'splat': sound.play('pop', e.tonic ? -9 : -4); break;
    case 'quiet': speak(QUIET[e.line].text, 2600, true); sound.play('pop', -12 - e.line * 2); break;
    case 'ask': stillAt = 0; break;
    case 'asked': speak(ASKING, 2900, true); sound.play('sting-cured', -3); break;
    case 'arrives': arrive(e.id); break;
    case 'assist': { const r = RIVALS.find((o) => o.id === e.id); hideArrival(); speak(`${r.name}: ${r.does}${e.sworn ? ', and then some' : ''}`, 1900, true); sound.play(e.id === 'wellness' ? 'squawk' : e.id === 'franchise' ? 'sale' : 'clash-win', e.sworn ? 2 : 0); break; }
    case 'open': speak('Mouth open! Rinse him!', 1500, true); sound.play('toad', 5); break;
    case 'shut': speak('Mmf.', 900); break;
    case 'full': sound.play('sting-wave-clear'); speak('The rest of the label: FOR GARGLING ONLY. DO NOT SWALLOW.', 6000, true); break;
    case 'swallow': sound.play('toad', -5); speak('He swallowed it. Again. From the top.', 2900, true); break;
    case 'spit': sound.play('groan-hungry', -6); setTimeout(() => sound.play('slam', -6), 900); setTimeout(() => { sound.play('raid', -8); sound.play('slam', -9); }, 1900); $('speech').classList.remove('on'); break;
    case 'shrink': sound.play('squawk', 7); [500, 1000, 1500, 2000].forEach((ms, i) => setTimeout(() => sound.play('pop', 4 + i * 4), ms)); setTimeout(() => { $('speech').classList.add('low'); speak(`“${PHASES[5].beaten}”`, 6000); }, 2600); break;
    case 'beaten': sound.play('sting-wave-clear'); if (e.n < 5) speak(PHASES[e.n].beaten, 3200, true); lostHere = 0; break;
    case 'lost': sound.play('sting-game-over'); ending = 1.5; break;
    case 'won': sound.play('sting-cured'); save(); ending = 1.4; break;
  }
}
function arrive(id) {
  const r = RIVALS.find((o) => o.id === id), el = $('arrival'), [who, pet, name, says, does] = el.children;
  who.style.backgroundImage = `url(assets/battle/rival-${id}.webp)`; pet.style.backgroundImage = `url(assets/battle/pet-${r.pet}.webp)`;
  name.textContent = `${r.name}!`; says.textContent = `“${r.says}”`; does.textContent = r.does;
  if (game.cut) { el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); }
  $('speech').classList.remove('on');
  sound.play('slam', 4); sound.play('sting-cured', 2);
}
const hideArrival = () => $('arrival').classList.remove('on');

// ---- Music --------------------------------------------------------------------------------
let groanIn = 4;
function soundtrack(dt) {
  const g = game, quiet = ['quiet', 'ask', 'answered', 'hold', 'spit', 'shrink', 'won', 'lost'].includes(g.stage) || (g.phase === 4 && !g.asked);
  sound.music(playing && !quiet ? MUSIC[g.phase] : null);
  if (g.crowd.some((z) => z.kind === 'zombie') && (groanIn -= dt) <= 0) { groanIn = 5 + Math.random() * 6; sound.play(GROANS[Math.floor(Math.random() * 3)], Math.random() * 4 - 2); }
  if (g.stage === 'ask' && g.quiet > stillAt + 1.5) { speak(STILL[Math.floor(stillAt / 6) % STILL.length], 3600, true); stillAt += 6; }
}

// ---- Loop -----------------------------------------------------------------------------------
let last = performance.now(), typical = 16, owed = 0, robot = null;
const TICK = 1 / 120;
function tick(dt) {
  if (!playing) { if (onTitle) game.sway += dt; view.draw(game, dt, { menu: onTitle }); return; }
  if (!robot) steer();
  // Small, equal steps, so it plays the same on a slow phone
  for (owed += dt; owed >= TICK; owed -= TICK) { if (robot) robot(game, TICK); step(game, TICK); }
  for (const e of game.events.splice(0)) hear(e);
  soundtrack(dt);
  view.draw(game, dt);
  drawHud();
  if (ending > 0 && (ending -= dt) <= 0) { if (game.stage === 'won') wonScreen(); else lostScreen(); }
}
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  if (now - last < 200) typical += (now - last - typical) * 0.02;
  if (typical > 27) { view.lighten(); typical = 16; }
  last = now;
  if (!paused && !(window.finale?.held)) tick(dt);
  requestAnimationFrame(frame);
}
titleScreen();

// For the browser test and for poking at in the console.
if (new URLSearchParams(location.search).has('debug')) window.finale = { held: false, get game() { return game; }, set robot(r) { robot = r; }, view, tick, start, titleScreen };
requestAnimationFrame(frame);
