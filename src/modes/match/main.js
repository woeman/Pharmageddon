// Runs Bitter Pill in the page: input, screens and the frame loop.
import { openBusiness } from '../../shared/economy.js';
import { heroStage } from '../../shared/progress.js';
import { modeLinks, payLine, townLink } from '../../shared/modes.js';
import { firstTime, howToButton } from '../../shared/howto.js';
import { loadWorld } from '../../shared/world.js';
import { sound } from '../../shared/sound.js';
import { EPIC_SOUNDS, createLegend, feel, impact } from '../../shared/epic.js';
import { offerInstall } from '../../shared/install.js';
import { createShop, swipe, pestle, legend as strike, moves, beside, WAYS } from './sim.js';
import { SHIFTS, MEET, LOOKS, STOCKROOM, RULES, FOLK, lateNight } from './config.js';
import { openProgress } from './progress.js';
import { createView, portrait } from './view.js';

const $ = (id) => document.getElementById(id);
const panel = $('panel'), canvas = $('street'), tray = $('tray');
let storage = null;
try { storage = window.localStorage; } catch { /* blocked: play unsaved */ }

const business = openBusiness(storage);
const progress = openProgress(storage);
const GROANS = ['groan-1', 'groan-2', 'groan-3', 'groan-hungry'];
sound.names = ['match-clear', 'match-roll', 'match-bottle', 'dose', 'cure', 'sale', 'buy', 'raid', 'slam', ...GROANS, 'sting-cured', 'sting-wave-clear', 'sting-game-over', 'match-calm', 'match-frantic', 'boss', ...EPIC_SOUNDS];
const world = await loadWorld();
const mode = world.mode('match');
const view = createView(canvas, { look: heroStage(storage), curedLine: world.curedLine });
const called = (type) => (type === 'intern' ? 'Fergus' : world.zombieName(type));

let game = null;
let index = 0;      // which shift; SHIFTS.length and up is late night trading
let demo = false;   // the shop behind the menus
let paused = false;
let armed = false;  // the pestle is out and waiting for a pill
let beats = [], wait = 0, now = null;
const planFor = (i) => SHIFTS[i] ?? lateNight(i - SHIFTS.length);
const playing = () => !demo && !paused && game?.phase === 'open' && panel.matches(':empty');
let dosing = false; // the super move was asked for while the shelf was still moving
// It only goes off once the shelf has settled, so an early press waits its turn.
// This has to listen before the flask does.
const hold = (e) => {
  const asked = e.type === 'click' ? e.target.closest?.('#legend-go') : !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'u';
  if (asked && playing() && !ready()) { e.stopImmediatePropagation(); dosing = legend.full; }
};
addEventListener('click', hold, true);
addEventListener('keydown', hold, true);
const legend = createLegend({
  id: 'match', worth: 1 / 21, line: 'The pills roll. I do not.',
  image: () => new URL(`../../../assets/match/poster-${heroStage(storage)}.webp`, import.meta.url),
  live: playing,
  strike: () => { arm(false); drag = null; next = null; view.held = null; view.drag = null; play(strike(game)); },
});

// ---- Screens ----------------------------------------------------------------
let shownAt = 0;
function show(html, actions = {}, dim = true) {
  shownAt = performance.now();
  panel.className = dim ? 'dim' : '';
  panel.innerHTML = html;
  for (const [id, run] of Object.entries(actions)) $(id)?.addEventListener('click', () => { sound.unlock(); run(); });
  panel.scrollTop = 0;
}
// A double tap shouldn't press whatever turns up where the last button was.
panel.addEventListener('click', (e) => { if (performance.now() - shownAt < 350) { e.preventDefault(); e.stopPropagation(); } }, true);
// The canvas takes the keyboard back, or space would press whatever button was used last.
function hide() { panel.innerHTML = ''; panel.className = ''; canvas.focus({ preventScroll: true }); }
const soundLabel = () => (sound.muted ? 'Sound is off' : 'Sound is on');
function toggleSound() { sound.muted = !sound.muted; $('sound').textContent = soundLabel(); }
function indoors() { $('hud').hidden = true; tray.hidden = true; $('banner').classList.remove('on'); arm(false); view.cursor = null; if (!demo) backdropGame(); }

function titleScreen() {
  indoors();
  const begun = progress.shift('s1') > 0;
  show(`<div class="title look-${heroStage(storage)}"><div class="card">
    <h1>Pharmageddon</h1>
    <h2>${mode.name}</h2>
    <p>The Paddington pharmacy stands on a street so steep that everything rolls. Swipe the stock into threes. It cures whoever is coming up the steps.</p>
    <button class="go" id="start">${begun ? 'Back to the shop' : 'Open the shop'}</button>
    ${modeLinks('match')}
  </div></div>`, { start: begun ? shiftsScreen : () => introScreen(0) }, false);
  offerInstall($('start').parentElement);
}

function shiftsScreen() {
  indoors();
  const done = SHIFTS.every((s) => progress.shift(s.id));
  const buttons = SHIFTS.map((s, i) => {
    const mark = progress.shift(s.id);
    return `<button class="pane ${mark ? 'done' : ''} ${mark > 1 ? 'clean' : ''}" id="shift-${i}" ${progress.open(SHIFTS, i) ? '' : 'disabled'} aria-label="Shift ${i + 1}, ${s.title}${mark ? ', done' : ''}${mark > 1 ? ', nobody got in' : ''}">${i + 1}</button>`;
  }).join('');
  show(`<div class="card">
    <h2>Pick a shift</h2>
    <p>Gold windows are done. A teal glow means nobody got through the door.</p>
    <div class="shifts">${buttons}<button class="pane long" id="late" ${done ? '' : 'disabled'}>Late night trading<small>${progress.late ? `Done: night ${progress.late}. Carry on from there` : 'after shift 12'}</small></button></div>
    <button class="go" id="stock">Stockroom, $${business.cash} to spend</button>
    <button class="go quiet" id="home">Back to the title</button>
  </div>`, {
    ...Object.fromEntries(SHIFTS.map((_, i) => [`shift-${i}`, () => introScreen(i)])),
    late: () => introScreen(SHIFTS.length + progress.late), stock: stockScreen, home: titleScreen,
  });
}

function stockScreen() {
  const wares = Object.entries(STOCKROOM).map(([key, u]) => {
    const have = progress.stock[key] ?? 0, cost = u.cost[have], full = have >= u.max;
    return `<button class="ware" id="buy-${key}" ${full || cost > business.cash ? 'disabled' : ''}><b>${u.name}</b><span>${u.blurb}</span><em>${full ? 'All bought' : `$${cost}`}${u.max > 1 ? ` (${have}/${u.max})` : ''}</em></button>`;
  }).join('');
  show(`<div class="card">
    <h2>The stockroom</h2>
    <p>The business has <span class="cash">$${business.cash}</span>. Whatever you buy here stays bought.</p>
    <div class="wares">${wares}</div>
    <button class="go" id="back">Back to the shop</button>
  </div>`, {
    back: shiftsScreen,
    ...Object.fromEntries(Object.entries(STOCKROOM).map(([key, u]) => [`buy-${key}`, () => {
      if (business.spend(u.cost[progress.stock[key] ?? 0])) { progress.buy(key); sound.play('buy'); stockScreen(); }
    }])),
  });
}

function introScreen(i) {
  indoors();
  index = i;
  const plan = planFor(i);
  const fresh = [...new Set(plan.send.map(([type]) => type))].filter((type) => !progress.met(type)).slice(0, 2);
  const med = world.medicines[(i * 2 + 3) % world.medicines.length];
  const line = plan.tip ?? (fresh.length ? '' : i % 2 ? `“${world.lines.hero[i % world.lines.hero.length]}”` : `On the back of the ${med.name}: “${med.label}”`);
  show(`<div class="card">
    <h2>${i < SHIFTS.length ? `Shift ${i + 1}: ` : ''}${plan.title}</h2>
    ${line ? `<p>${line}</p>` : ''}
    ${fresh.map((type) => `<div class="meet"><img src="${portrait(type)}" alt=""><div><b>${called(type)}</b><p>${MEET[type]}</p></div></div>`).join('')}
    <button class="go" id="go">Open the doors</button>
    <button class="go quiet" id="shifts">All shifts</button>
  </div>`, { go: () => { fresh.forEach(progress.meet); startShift(i); }, shifts: shiftsScreen });
}

function startShift(i) {
  index = i;
  demo = false; paused = false;
  arm(false);
  dosing = false;
  legend.fresh();
  game = createShop(planFor(i), { stock: progress.stock, perks: business.perks(), fergus: progress.fergus });
  open();
  hide();
  $('hud').hidden = tray.hidden = false;
  for (const key of Object.keys(shown)) delete shown[key];
  layout();
  drawHud();
  banner(planFor(i).title);
}
/** Put a new game on the shelf. */
function open() {
  beats = []; wait = 0.75; drag = null; next = null;
  now = { folk: game.folk, hinges: game.hinges, braces: game.braces, till: 0, charge: game.charge, combo: 0, left: game.total };
  view.reset(game);
  view.chatty = !demo;
  suggest();
}
function backdropGame() {
  demo = true;
  game = createShop({ ...SHIFTS[4], send: [['shuffler', 0], ['jogger', 2], ['shuffler', 2]] });
  open();
}

function endScreen(won) {
  legend.save();
  const plan = planFor(index), clean = game.hinges === game.maxHinges, done = game;
  const late = index >= SHIFTS.length, last = index === SHIFTS.length - 1, early = done.phase === 'open';
  const first = won && !late && !progress.shift(plan.id);
  if (won && !late) progress.clear(plan.id, clean);
  if (won && late) progress.late = index - SHIFTS.length + 1;
  const hired = done.hired && !progress.fergus;
  if (hired) progress.hireFergus();
  const before = heroStage(storage);
  const record = business.bank('match', { cash: done.till, cures: done.cures, takings: done.till });
  const look = heroStage(storage), fergus = world.interns.find((p) => p.name === 'Fergus');
  view.setLook(look);
  indoors();
  show(`<div class="card">
    <h2>${won ? (last ? 'The Founder is off the tonic' : 'All sorted') : early ? 'Closed early' : 'The door is off its hinges'}</h2>
    <p>${won ? (last ? `The pharmacist: “${world.lines.hero_win[0]}”` : clean ? 'Nobody got through the door. He straightened one pill, and nodded.' : 'The shop is still standing. At an angle, but standing.') : early ? 'He turned the sign over. It slid off the door and down the hill.' : world.pick('game_over')}</p>
    ${hired ? `<div class="meet"><img src="${portrait('intern', 'cured')}" alt=""><div><b>${fergus.name}, ${fergus.age}, joins</b><p>He adds 10% to every sale here. Smitten by: ${fergus.smitten_by.toLowerCase()}.</p></div></div>` : ''}
    <dl>
      <dt>Zombies cured</dt><dd>${done.cures}</dd>
      <dt>Longest chain reaction</dt><dd>${done.bestChain}</dd>
      <dt>Bottles rolled out the door</dt><dd>${done.bowled}</dd>
      <dt>Banked for the business${record ? ', a record' : ''}</dt><dd>$${done.till}</dd>
    </dl>
    ${last && first ? '<p>Late night trading is open. They will keep coming for as long as you like.</p>' : ''}
    ${look > before ? `<div class="meet look"><img src="assets/match/hero-${look}.webp" alt=""><div><b>${LOOKS[look].name}</b><p>${LOOKS[look].line}</p></div></div>` : ''}
    ${payLine(business, 'match')}
    <button class="go" id="next">${won ? (late ? 'Next night' : last ? 'Late night trading' : 'Next shift') : 'Try that again'}</button>
    <button class="go quiet" id="shifts">All shifts, and the stockroom</button>
    ${townLink()}
  </div>`, { next: () => introScreen(won ? index + 1 : index), shifts: shiftsScreen });
}

function pause() {
  if (paused || demo || !panel.matches(':empty')) return;
  paused = true;
  sound.hush();
  show(`<div class="card">
    <h2>Gone to lunch</h2>
    <p>“${world.pick('speaker')}”</p>
    <button class="go" id="resume">Back to work</button>
    ${howToButton('match')}
    <button class="go quiet" id="sound">${soundLabel()}</button>
    ${feel.button()}
    <button class="go quiet" id="again">Start this shift again</button>
    <button class="go quiet" id="quit">Leave the shop</button>
  </div>`, { resume, sound: toggleSound, feel: feel.toggle, again: () => { paused = false; startShift(index); }, quit: () => { if (game.cures) leave(); else { paused = false; shiftsScreen(); } } });
}
function resume() { paused = false; sound.unlock(); hide(); }
/** Stop here, and keep what has been earned so far. */
function leave() { paused = false; endScreen(game.phase === 'won'); }

// ---- Playing -------------------------------------------------------------------
const ready = () => !paused && !legend.busy && !demo && game?.phase === 'open' && !beats.length && wait <= 0;
function play(list) { beats.push(...list); view.hint = null; }
/** The rules are done and the last pills are rolling to a stop, so a quick
 *  player can already start the next swipe. */
const settled = () => !paused && !legend.busy && !demo && game?.phase === 'open' && beats.every((b) => b.type === 'climb');
let next = null; // a swipe made while things settle
let hurry = false; // touching the shelf mid-chain plays the rest of it quickly
function go(a, way) {
  view.held = null; drag = null; view.drag = null;
  if (!ready()) { if (settled()) next = { a, way }; else { next = null; hurry = true; } return; }
  next = null;
  play(swipe(game, a, way));
}
function arm(on) { armed = on; $('pestle').classList.toggle('on', on); $('pestle').setAttribute('aria-pressed', on); }
function whack(i) {
  if (!ready()) return;
  const list = pestle(game, i);
  if (list.length) { arm(false); play(list); } else banner('Tap an ordinary pill', 1200);
}
/** Have a good swipe ready to show if the player stops to think. */
function suggest() {
  if (demo) return;
  const best = moves(game).sort((a, b) => b.score - a.score)[0];
  view.hint = best ? { ...best, after: index === 0 && game.turn < 2 ? 1.2 : 9 } : null;
}

let drag = null;
canvas.addEventListener('pointerdown', (e) => {
  if (paused || legend.busy || demo || !game || e.button > 0) return;
  e.preventDefault();
  sound.unlock();
  view.cursor = null;
  const i = view.pick(e.clientX, e.clientY);
  if (i < 0) { view.held = null; arm(false); return; }
  if (armed) { whack(i); return; }
  if (!settled()) { hurry = true; return; }
  // Tap one, then the one beside it, works as well as swiping.
  const from = view.held, way = from !== null && Object.keys(WAYS).find((w) => beside(game, from, w) === i);
  if (way) { go(from, way); return; }
  drag = { i, id: e.pointerId, x: e.clientX, y: e.clientY };
  view.held = from === i ? null : i;
  try { canvas.setPointerCapture(e.pointerId); } catch { /* already gone */ }
});
canvas.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const { cell } = view.board, dx = (e.clientX - drag.x) / cell, dy = (e.clientY - drag.y) / cell;
  if (Math.max(Math.abs(dx), Math.abs(dy)) > 0.36) { go(drag.i, Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down'); return; }
  view.drag = game.cells[drag.i]?.kind === 'cone' ? null : { i: drag.i, x: Math.abs(dx) > Math.abs(dy) ? dx : 0, y: Math.abs(dy) >= Math.abs(dx) ? dy : 0 };
});
for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, () => { drag = null; view.drag = null; });
$('pestle').addEventListener('click', () => { sound.unlock(); if (game.charge < 1) return; arm(!armed); if (armed) banner('Tap a pill. Every one like it goes.', 2600); });
$('pause').addEventListener('click', pause);
$('hud').addEventListener('mousedown', (e) => e.preventDefault()); // nor does pressing one with the mouse take it
addEventListener('keydown', (e) => {
  if (legend.busy) return;
  // Enter or space presses a screen's main button, for browsers where Tab skips buttons
  if ((e.key === 'Enter' || e.key === ' ') && !e.repeat && panel.firstChild && (e.target === document.body || e.target === canvas)) { e.preventDefault(); panel.querySelector('.go:not(.quiet)')?.click(); return; }
  const key = e.key.toLowerCase(); // caps lock or not
  if (key === 'escape' && armed) { arm(false); return; }
  if (key === 'escape' || key === 'p') { paused ? resume() : pause(); return; }
  if (paused || demo || !game || !panel.matches(':empty') || e.target.closest?.('button')) return;
  const way = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }[e.key];
  if (way) {
    e.preventDefault();
    sound.unlock();
    if (view.cursor === null) view.cursor = game.open.indexOf(true, game.cols * 3 + 2);
    else if (view.held === view.cursor) { go(view.cursor, way); } else {
      // Step over any gap in the shelf.
      const [dx, dy] = WAYS[way];
      let x = view.cursor % game.cols, y = Math.floor(view.cursor / game.cols);
      do { x += dx; y += dy; } while (x >= 0 && y >= 0 && x < game.cols && y < game.rows && !game.open[y * game.cols + x]);
      if (x >= 0 && y >= 0 && x < game.cols && y < game.rows) view.cursor = y * game.cols + x;
    }
  }
  if ((e.key === 'Enter' || e.key === ' ') && view.cursor !== null) { e.preventDefault(); if (armed) whack(view.cursor); else view.held = view.held === view.cursor ? null : view.cursor; }
  if (key === 'g' && game.charge >= 1) $('pestle').click();
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
addEventListener('pagehide', () => { if (!demo && game.cures) leave(); });
document.addEventListener('contextmenu', (e) => e.preventDefault());
function layout() {
  view.resize();
  const { left, right, bottom, tray: h } = view.board;
  Object.assign(tray.style, { left: `${left}px`, width: `${right - left}px`, top: `${bottom + 10}px`, height: `${h - 14}px` });
  placeFlask();
  $('hud').style.right = view.board.wide ? `${innerWidth - view.board.scene.w}px` : '0';
}
/** The flask stands between the door and the pestle, or in the garden under the steps if that is full. */
function placeFlask() {
  const { scene } = view.board, door = $('hinges').lastElementChild?.getBoundingClientRect().right ?? 0, bench = $('pestle').getBoundingClientRect();
  const room = bench.left - Math.max(door, tray.firstElementChild.getBoundingClientRect().right) > 70, root = document.documentElement.style;
  root.setProperty('--l-left', room ? `${bench.left - 70}px` : `${scene.w - 76}px`);
  root.setProperty('--l-top', room ? `${bench.bottom - 65}px` : `${scene.h - 122}px`);
}
addEventListener('resize', layout);

// ---- HUD ------------------------------------------------------------------------------
let bannerTimer = 0;
function banner(text, ms = 1800) {
  $('banner').textContent = text;
  $('banner').classList.add('on');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => $('banner').classList.remove('on'), ms);
}
const shown = {};
function set(key, value, apply) { if (shown[key] !== value) { shown[key] = value; apply(value); } }
function drawHud() {
  set('till', now.till, (v) => { $('till').textContent = `$${v}`; });
  set('combo', now.combo, (v) => { $('combo').textContent = v > 1 ? `${v} in a row` : ''; });
  set('shift', index, (v) => { $('shift').textContent = v < SHIFTS.length ? `Shift ${v + 1}` : planFor(v).title; });
  set('left', now.left, (v) => { $('left').textContent = v === 1 ? '1 zombie to go' : `${v} zombies to go`; $('progress').style.width = `${(1 - v / game.total) * 100}%`; });
  set('charge', Math.round(now.charge * 100), (v) => { $('charge').style.width = `${v}%`; $('pestle').disabled = v < 100; });
  set('door', `${now.hinges},${now.braces}`, () => {
    $('hinges').innerHTML = `${'<i class="brace"></i>'.repeat(now.braces)}${'<i></i>'.repeat(now.hinges)}${'<i class="gone"></i>'.repeat(Math.max(0, game.maxHinges - now.hinges))}`;
    $('hinges').setAttribute('aria-label', `Can take ${now.hinges + now.braces} more`);
    placeFlask();
  });
}

// ---- Beats from the rules ------------------------------------------------------------------
const NOTES = [0, 2, 5, 7, 9, 12, 14, 17, 19, 21, 24]; // each link in a chain goes up a note
function cheer(q) {
  sound.play('cure', Math.min(q.streak, 12) / 2); sound.play('sale');
  if (q.tier) $('banner').classList.remove('on'); // the streak goes up in the same bit of sky
  if (FOLK[q.type].throws) sound.play('epic-boss');
  if (q.type === 'intern' && !progress.fergus) banner('Fergus is himself again!', 2400);
}
let tips = {};
function once(key, text) { if (tips[key]) return; tips[key] = true; banner(text, 3000); }
function act(e) {
  const wasReady = now.charge >= 1;
  now = e.now;
  // Several can be cured at once, and each has its own place in the streak.
  if (!demo) e.cured?.forEach((q, k) => { legend.cure(); q.streak = now.combo - e.cured.length + k + 1; q.tier = impact.streak(q.streak); q.last = now.left === 0 && k === e.cured.length - 1; });
  wait = view.act(e);
  if (demo) return;
  switch (e.type) {
    case 'no': sound.play('dose', -9); break;
    case 'whack': sound.play('slam'); break;
    case 'clear':
      sound.play('match-clear', NOTES[Math.min(e.chain - 1, NOTES.length - 1)]);
      if (e.chain >= 3) sound.play('epic-combo', Math.min(12, (e.chain - 3) * 2));
      if (e.lines.length) sound.play('fizz');
      if (e.bursts.length) sound.play('splash');
      if (e.sugar) sound.play('sting-cured');
      if (e.given.length) sound.play('dose', 4);
      else if (index === 0 && e.chain === 1) once('bubble', 'Match the pill in their bubble to cure them');
      e.cured.forEach(cheer);
      if (e.made.some((m) => m.power === 'fizz')) once('fizz', 'Shufflease! Swipe it any way you like.');
      if (e.made.some((m) => m.power === 'splash')) once('splash', 'Undeadine! Swipe it to set it off.');
      if (e.made.some((m) => m.power === 'sugar')) once('sugar', 'Placebolol! It goes with anything.');
      break;
    case 'legend': e.cured.forEach(cheer); break;
    case 'roll': if (e.moves.length + e.fresh.length > 2) sound.play('match-roll', Math.random() * 3 - 1); break;
    case 'out': sound.play('match-bottle'); banner(e.bottles.length > 1 ? 'Strike!' : 'Down the hill it goes', 1400); break;
    case 'climb':
      if (e.inside.length) { sound.play('raid'); banner(e.inside.every((i) => i.braced) ? 'The Paddington brace holds!' : `${called(e.inside[0].type)} got in`, 1700); }
      if (e.thrown.length) { sound.play('clink'); once('thrown', 'He keeps topping up the VivaGlug. Roll it out!'); }
      if (e.cones.length) { sound.play('thud'); once('cone', 'A cone. Match something beside it.'); }
      if (e.came && FOLK[e.came.type].throws) { sound.play('groan-hungry', -7); banner(called('founder'), 2400); }
      break;
    case 'jumble': banner('Nothing lines up. The house resettles.', 1800); sound.play('match-roll', -4); break;
    case 'won': sound.play('sting-wave-clear'); banner(game.hinges === game.maxHinges ? 'Nobody got in!' : 'Shop\'s clear', 2200); wait = 1.9; break;
    case 'lost': sound.play('sting-game-over'); wait = 1.5; break;
  }
  if (now.charge >= 1 && !wasReady) once(`charge${game.nextId}`, 'The pestle is ready');
}

// ---- Music and groans -------------------------------------------------------------------------
let groanIn = 6;
function soundtrack(dt) {
  if (demo || game.phase !== 'open') { sound.music(null); return; }
  const near = Math.max(-1, ...now.folk.map((z) => z.pos));
  if (now.folk.some((z) => FOLK[z.type].throws)) sound.music('boss');
  else if (near >= RULES.steps - 2) sound.music('match-frantic');
  else if (near < RULES.steps - 3) sound.music('match-calm');
  if (now.folk.length && (groanIn -= dt) <= 0) {
    groanIn = 8 + Math.random() * 9;
    sound.play(GROANS[Math.floor(Math.random() * GROANS.length)], Math.random() * 4 - 2);
  }
}

// ---- Loop -----------------------------------------------------------------------------------------
let last = performance.now();
function tick(real) {
  if (!beats.length && wait <= 0) hurry = false;
  const dt = impact.time(real) * (hurry ? 2.5 : 1);
  if (wait > 0) wait -= game.phase === 'open' ? dt : real;
  if (dosing && ready()) { dosing = false; next = null; legend.use(); return; }
  if (next && ready()) go(next.a, next.way);
  if (wait <= 0 && beats.length) { act(beats.shift()); if (!beats.length && game.phase === 'open') suggest(); }
  else if (wait <= 0 && game.phase !== 'open') {
    if (demo) backdropGame(); else endScreen(game.phase === 'won');
  } else if (demo && wait <= 0) {
    // Someone has to mind the shop while the menus are up.
    const all = moves(game), m = all.sort((a, b) => b.score - a.score)[0];
    if (m) play(swipe(game, m.a, m.way));
    wait = 1.2;
  }
  soundtrack(real);
  view.draw(dt, { armed, quiet: false });
  if (!demo) drawHud();
}
function frame(t) {
  const dt = Math.min(0.05, (t - last) / 1000);
  last = t;
  legend.update();
  if (!paused && !legend.busy) tick(dt);
  requestAnimationFrame(frame);
}
backdropGame();
titleScreen();
layout();
requestAnimationFrame(frame);
firstTime('match');

// For the browser test and for poking at in the console.
window.matchGame = { get beats() { return beats.length; }, get game() { return game; }, get ready() { return ready(); }, view, legend, tick, go, whack, startShift, endScreen, moves: () => moves(game) };
