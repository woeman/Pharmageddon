// Runs Herbs & Spite in the page: input, screens and the frame loop.
import { openBusiness } from '../../shared/economy.js';
import { heroStage } from '../../shared/progress.js';
import { ZOMBIES } from '../../shared/zombies.js';
import { modeLinks, payLine } from '../../shared/modes.js';
import { firstTime, howToButton } from '../../shared/howto.js';
import { loadWorld } from '../../shared/world.js';
import { sound } from '../../shared/sound.js';
import { EPIC_SOUNDS, createLegend, feel, impact } from '../../shared/epic.js';
import { offerInstall } from '../../shared/install.js';
import { createGarden, step, plant, pull, whyNot, golden, legend as strike, sendSione, tapBird, tapCone, tapCustomer, cellAt, colsOf } from './sim.js';
import { NIGHTS, HERBS, LOOKS, SHED, RULES, COLS, ROWS, overtime } from './config.js';
import { openProgress } from './progress.js';
import { createView } from './view.js';

const $ = (id) => document.getElementById(id);
const panel = $('panel'), canvas = $('street'), tray = $('tray');
let storage = null;
try { storage = window.localStorage; } catch { /* blocked: play unsaved */ }

const business = openBusiness(storage);
const progress = openProgress(storage);
const GROANS = ['groan-1', 'groan-2', 'groan-3', 'groan-hungry'];
sound.names = ['pop', 'foil', 'dose', 'cure', 'sale', 'buy', 'raid', 'slam', 'shoo', ...GROANS, 'sting-cured', 'sting-wave-clear', 'sting-game-over', 'garden-calm', 'garden-frantic', 'boss', ...EPIC_SOUNDS];
const world = await loadWorld();
const mode = world.mode('garden');
const view = createView(canvas, { look: heroStage(storage), curedLine: world.curedLine });

let game = null;
let index = 0;       // which night; NIGHTS.length and up is overtime
let demo = false;    // the garden behind the menus
let paused = false;
let armed = null;    // a herb, 'pull' or 'sione', waiting for a spot
let wait = 0;        // a beat between the end of a night and its results

const legend = createLegend({
  id: 'garden', worth: 1 / 66, line: 'Nothing grows here without a script.',
  image: () => new URL(`../../../assets/garden/hero-${heroStage(storage)}.webp`, import.meta.url),
  live: () => !demo && !paused && game?.phase === 'night' && panel.matches(':empty'),
  can: () => game.folk.some((z) => z.kind === 'zombie'),
  strike: () => { arm(null); strike(game); },
});

const planFor = (i) => NIGHTS[i] ?? overtime(i - NIGHTS.length);
/** Everything unlocked by the time a night starts, plus whatever was won since. */
const herbsBy = (i) => NIGHTS.filter((n, k) => n.herb && (k <= i || progress.night(NIGHTS[k - 1].id) > 0)).map((n) => n.herb);

// ---- Screens ----------------------------------------------------------------
// A double tap must not press whatever button the next screen puts there.
let shownAt = 0;
function show(html, actions = {}, dim = true) {
  shownAt = performance.now();
  panel.className = dim ? 'dim' : '';
  panel.innerHTML = html;
  for (const [id, run] of Object.entries(actions)) $(id)?.addEventListener('click', () => { if (performance.now() - shownAt < 300) return; sound.unlock(); run(); });
  panel.scrollTop = 0;
}
// The canvas takes the keyboard back, or space would press whatever button was used last.
function hide() { panel.innerHTML = ''; panel.className = ''; canvas.focus({ preventScroll: true }); }
const soundLabel = () => (sound.muted ? 'Sound is off' : 'Sound is on');
function toggleSound() { sound.muted = !sound.muted; $('sound').textContent = soundLabel(); if (paused) sound.hush(); }
function indoors() { $('hud').hidden = true; $('yard').hidden = true; tray.innerHTML = ''; arm(null); }

function titleScreen() {
  indoors();
  const begun = progress.night('n1') > 0;
  show(`<div class="title look-${heroStage(storage)}"><div class="card">
    <h1>Pharmageddon</h1>
    <h2>${mode.name}</h2>
    <p>Behind the Wynnum pharmacy there is a garden, and tonight it's all that stands between the mudflats and the back fence. Plant herbs. Cure whoever wanders in.</p>
    <button class="go" id="start">${begun ? 'Back to the garden' : 'Start planting'}</button>
    ${modeLinks('garden')}
  </div></div>`, { start: begun ? nightsScreen : () => introScreen(0) }, false);
  offerInstall($('start').parentElement);
}

function nightsScreen() {
  indoors();
  const done = NIGHTS.every((n) => progress.night(n.id));
  const buttons = NIGHTS.map((n, i) => {
    const mark = progress.night(n.id);
    return `<button class="night ${mark ? 'done' : ''} ${mark > 1 ? 'clean' : ''}" id="night-${i}" ${progress.open(NIGHTS, i) ? '' : 'disabled'} aria-label="Night ${i + 1}, ${n.title}${mark ? ', done' : ''}${mark > 1 ? ', fence untouched' : ''}">${i + 1}</button>`;
  }).join('');
  const actions = Object.fromEntries(NIGHTS.map((_, i) => [`night-${i}`, () => introScreen(i)]));
  show(`<div class="card">
    <h2>Pick a night</h2>
    <p>Gold nights are done. A teal ring means the fence was never touched.</p>
    <div class="nights">${buttons}<button class="night long" id="overtime" ${done ? '' : 'disabled'}>Overtime<small>${progress.overtime ? `Best: ${progress.overtime}` : 'after night 10'}</small></button></div>
    <button class="go" id="shed">The shed, <span>$${business.cash}</span> to spend</button>
    <button class="go quiet" id="home">Back to the title</button>
  </div>`, { ...actions, overtime: () => introScreen(NIGHTS.length), shed: shedScreen, home: titleScreen });
}

function shedScreen() {
  const wares = Object.entries(SHED).map(([key, u]) => {
    const have = progress.shed[key] ?? 0, cost = u.cost[have];
    const full = have >= u.max;
    return `<button class="ware" id="buy-${key}" ${full || cost > business.cash ? 'disabled' : ''}><b>${u.name}</b><span>${u.blurb}</span><em>${full ? 'All bought' : `$${cost}`}${u.max > 1 ? ` (${have}/${u.max})` : ''}</em></button>`;
  }).join('');
  show(`<div class="card">
    <h2>The shed</h2>
    <p>The business has <span class="cash">$${business.cash}</span>. Whatever you buy here stays bought.</p>
    <div class="wares">${wares}</div>
    <button class="go" id="back">Back to the garden</button>
  </div>`, {
    back: nightsScreen,
    ...Object.fromEntries(Object.entries(SHED).map(([key, u]) => [`buy-${key}`, () => {
      if (business.spend(u.cost[progress.shed[key] ?? 0])) { progress.buy(key); sound.play('buy'); shedScreen(); }
    }])),
  });
}

function introScreen(i) {
  indoors();
  index = i;
  const plan = planFor(i), herb = plan.herb && HERBS[plan.herb];
  const med = world.medicines[(i * 3 + 1) % world.medicines.length];
  show(`<div class="card">
    <h2>${i < NIGHTS.length ? `Night ${i + 1}: ` : ''}${plan.title}</h2>
    ${herb ? `<div class="meet"><img src="assets/garden/herb-${plan.herb}.webp" alt=""><div><b>${herb.name}</b><p>${herb.blurb}</p></div></div>` : `<p class="quote">“${world.lines.hero[(i * 3) % world.lines.hero.length]}”</p>`}
    <p>${plan.tip ?? `On the back of the ${med.name}: “${med.label}”`}</p>
    <button class="go" id="go">Open the gate</button>
    <button class="go quiet" id="nights">All nights</button>
  </div>`, { go: () => startNight(i), nights: nightsScreen });
}

function startNight(i) {
  index = i;
  demo = false; paused = false; wait = 0;
  view.clear();
  legend.fresh();
  game = createGarden(planFor(i), { herbs: herbsBy(i), shed: progress.shed, sione: progress.sione });
  hide();
  buildTray();
  $('hud').hidden = $('yard').hidden = false;
  $('sione').hidden = !game.sione;
  for (const key of Object.keys(shown)) delete shown[key];
  layout();
  banner(planFor(i).title);
  if (i === 0) hint('Pick the mint, then tap the garden');
}

function endScreen(won) {
  legend.save();
  const plan = planFor(index), clean = game.palings === game.maxPalings, early = game.phase === 'night';
  const first = won && index < NIGHTS.length && !progress.night(plan.id);
  if (won && index < NIGHTS.length) progress.clear(plan.id, clean);
  if (won && index >= NIGHTS.length) progress.overtime = index - NIGHTS.length + 1;
  const before = heroStage(storage);
  const record = business.bank('garden', { cash: game.till, cures: game.cures, takings: game.takings });
  const look = heroStage(storage);
  view.look = look;
  indoors();
  const last = index === NIGHTS.length - 1;
  show(`<div class="card">
    <h2>${won ? (last ? 'Meeting adjourned' : 'Dawn over Wynnum') : early ? 'Gone in for the night' : 'The fence is down'}</h2>
    <p>${won ? (last ? `The pharmacist: “${world.lines.hero_win[0]}”` : clean ? 'Nobody touched the fence. He noticed, and nodded.' : 'The garden held.') : early ? 'He told the mint to use its judgement. It hasn\'t any.' : world.pick('game_over')}</p>
    <dl>
      <dt>Zombies cured</dt><dd>${game.cures}</dd>
      <dt>Best run of cures</dt><dd>${game.bestCombo}</dd>
      <dt>Herbs trampled</dt><dd>${game.trampled}</dd>
      <dt>Palings standing</dt><dd>${game.palings} of ${game.maxPalings}</dd>
      <dt>Banked for the business${record ? ', a record' : ''}</dt><dd>$${game.till}</dd>
    </dl>
    ${payLine(business, 'garden')}
    ${last && first ? '<p>Overtime is open. They will keep coming for as long as you like.</p>' : ''}
    ${look > before ? `<div class="meet look"><img src="assets/garden/hero-${look}.webp" alt=""><div><b>${LOOKS[look].name}</b><p>${LOOKS[look].line}</p></div></div>` : ''}
    <button class="go" id="next">${won ? 'Next night' : 'Try that again'}</button>
    <button class="go quiet" id="nights">All nights, and the shed</button>
  </div>`, { next: () => introScreen(won ? index + 1 : index), nights: nightsScreen });
}

function pause() {
  if (paused || demo || game.phase !== 'night' || !panel.matches(':empty')) return;
  paused = true;
  sound.hush();
  show(`<div class="card">
    <h2>Gone to lunch</h2>
    <p>“${world.pick('speaker')}”</p>
    <button class="go" id="resume">Back to work</button>
    ${howToButton('garden')}
    <button class="go quiet" id="sound">${soundLabel()}</button>
    ${feel.button()}
    <button class="go quiet" id="again">Start this night again</button>
    <button class="go quiet" id="quit">Leave the garden</button>
  </div>`, { resume, sound: toggleSound, feel: feel.toggle, again: () => { paused = false; startNight(index); }, quit: () => { if (game.cures) leave(); else { paused = false; game = backdropGame(); nightsScreen(); } } });
}
function resume() { paused = false; sound.unlock(); hide(); }
/** Stop here, and keep what has been earned so far. */
function leave() { paused = false; wait = 0; endScreen(game.phase === 'won'); game = backdropGame(); }

/** A quiet garden to look at behind the menus. */
function backdropGame() {
  demo = true;
  return createGarden({ ...NIGHTS[1], send: { shuffler: 1 }, over: 1e6 }, { rng: () => 0.5 });
}

// ---- The tray ------------------------------------------------------------------
function buildTray() {
  const fresh = index < NIGHTS.length && !progress.night(planFor(index).id) ? planFor(index).herb : null;
  tray.innerHTML = game.herbs.map((h) => `<button class="seed ${h === fresh ? 'new' : ''}" data-pick="${h}" aria-label="${HERBS[h].name}, ${HERBS[h].cost} spite"><img src="assets/garden/herb-${h}.webp" alt="" draggable="false"><b>${HERBS[h].cost}</b><i></i></button>`).join('')
    + '<button class="seed tool" data-pick="pull" aria-label="Secateurs: pull out a herb"><img src="assets/garden/secateurs.webp" alt="" draggable="false"><b>Pull out</b></button>';
}
function arm(what) {
  armed = what;
  for (const b of document.querySelectorAll('[data-pick], #sione')) {
    const on = (b.dataset.pick ?? 'sione') === what;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on);
  }
}
const planted = new Set();
// Tap a herb then a spot, or drag it straight there.
let drag = null;
tray.addEventListener('pointerdown', (e) => {
  const button = e.target.closest('[data-pick]');
  if (!button || paused || legend.busy || !game || demo) return;
  e.preventDefault();
  sound.unlock();
  const what = button.dataset.pick;
  drag = { what, id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
  arm(what);
  // Its name, until it's been planted once. After that it would only hide zombies.
  if (HERBS[what] && !planted.has(what)) hint(HERBS[what].name, 900);
  try { tray.setPointerCapture(e.pointerId); } catch { /* already gone */ }
});
tray.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 14) drag.moved = true;
  if (drag.moved) view.cursor = view.pick(e.clientX, e.clientY);
});
tray.addEventListener('pointerup', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const { moved } = drag;
  drag = null;
  const spot = view.pick(e.clientX, e.clientY);
  if (moved && spot) act(spot);
  view.cursor = null;
});
tray.addEventListener('pointercancel', () => { drag = null; view.cursor = null; });
// Keyboards and screen readers click without a pointer.
tray.addEventListener('click', (e) => { const b = e.target.closest('[data-pick]'); if (b && e.detail === 0) arm(armed === b.dataset.pick ? null : b.dataset.pick); });
$('sione').addEventListener('click', () => { sound.unlock(); if (game.sione?.rest > 0) hint('Sione is on his break'); else { arm(armed === 'sione' ? null : 'sione'); if (armed) hint('Which row should Sione block?'); } });
$('golden').addEventListener('click', () => { sound.unlock(); golden(game); });

const REFUSAL = { spite: 'Not enough spite yet', resting: 'That one needs a moment', flooded: 'Not under water', taken: 'Something is there already' };
function act({ c, r }) {
  if (armed === 'sione') { if (sendSione(game, c)) arm(null); return; }
  if (armed === 'pull') { if (pull(game, c, r)) arm(null); return; }
  // Planting over mint that planted itself weeds it first.
  const why = whyNot(game, armed, c, r);
  if (why === 'taken' && cellAt(game, c, r)?.wild) pull(game, c, r);
  if (plant(game, armed, c, r)) { planted.add(armed); arm(null); view.cursor = null; } else if (REFUSAL[why]) { hint(REFUSAL[why]); sound.play('dose', -9); }
}

// ---- Garden input -----------------------------------------------------------------
canvas.addEventListener('pointerdown', (e) => {
  if (paused || legend.busy || demo || !game || e.button > 0) return;
  e.preventDefault();
  sound.unlock();
  const bird = view.pickBird(game, e.clientX, e.clientY);
  if (bird) { tapBird(game, bird); return; }
  const spot = view.pick(e.clientX, e.clientY);
  const cone = spot && game.cones.find((k) => k.c === spot.c && k.r === spot.r);
  if (cone) { tapCone(game, cone); return; }
  if (armed) { if (spot) act(spot); else arm(null); return; }
  const buyer = view.pickCustomer(game, e.clientX, e.clientY);
  if (buyer) { tapCustomer(game, buyer); return; }
  if (spot && cellAt(game, spot.c, spot.r)?.wild) pull(game, spot.c, spot.r);
  else if (spot && !cellAt(game, spot.c, spot.r)) hint('Pick a herb first', 900);
});
canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') view.cursor = armed ? view.pick(e.clientX, e.clientY) : null; });
canvas.addEventListener('pointerleave', () => { view.cursor = null; });
$('pause').addEventListener('click', pause);
$('hud').addEventListener('mousedown', (e) => e.preventDefault()); // nor does pressing one with the mouse take it
addEventListener('keydown', (e) => {
  if (legend.busy || (e.repeat && !e.key.startsWith('Arrow'))) return;
  // Enter or space presses a screen's main button, for browsers where Tab skips buttons
  if ((e.key === 'Enter' || e.key === ' ') && !e.repeat && panel.firstChild && (e.target === document.body || e.target === canvas)) { e.preventDefault(); panel.querySelector('.go:not(.quiet)')?.click(); return; }
  if (e.key === 'Escape' && armed) { arm(null); view.cursor = null; return; }
  const key = e.key.toLowerCase(); // caps lock or not
  if (key === 'escape' || key === 'p') { paused ? resume() : pause(); return; }
  if (paused || demo || !game || !panel.matches(':empty')) return;
  const n = Number(e.key);
  if (n >= 1 && n <= game.herbs.length) { arm(game.herbs[n - 1]); view.cursor ??= { c: 2, r: ROWS - 2 }; }
  if (e.key === '0') { arm('pull'); view.cursor ??= { c: 2, r: ROWS - 2 }; }
  if (key === 'g') golden(game);
  const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (move && armed) {
    e.preventDefault();
    const at = view.cursor ?? { c: 2, r: ROWS - 2 };
    view.cursor = { c: Math.max(0, Math.min(COLS - 1, at.c + move[0])), r: Math.max(0, Math.min(ROWS - 1, at.r + move[1])) };
  }
  if ((e.key === 'Enter' || e.key === ' ') && armed && view.cursor) { e.preventDefault(); act(view.cursor); }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { pause(); sound.hush(); } else if (!demo && !paused) sound.unlock();
});
addEventListener('pagehide', () => { if (!demo && game.cures) leave(); });
document.addEventListener('contextmenu', (e) => e.preventDefault());
function layout() { view.resize(); const { left, right, yard } = view.board; Object.assign($('yard').style, { top: `${yard - $('yard').offsetHeight - 7}px`, left: `${left}px`, width: `${right - left}px` });
  // The flask stands in the yard, between him and Sione's button.
  const small = $('yard').offsetHeight < 60, root = document.documentElement.style;
  root.setProperty('--l-top', `${yard - (small ? 55 : 69)}px`); root.setProperty('--l-left', `${right - (small ? 178 : 218)}px`); }
addEventListener('resize', layout);

// ---- HUD ------------------------------------------------------------------------------
let bannerTimer = 0;
function banner(text, ms = 1800) {
  $('banner').textContent = text;
  $('banner').classList.add('on');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => $('banner').classList.remove('on'), ms);
}
const hint = (text, ms = 1500) => banner(text, ms);
const shown = {};
function set(key, value, apply) { if (shown[key] !== value) { shown[key] = value; apply(value); } }
function drawHud() {
  set('spite', Math.floor(game.spite), (v) => { $('spite').textContent = v; });
  set('till', game.till, (v) => { $('till').textContent = `$${v}`; });
  set('night', index, (v) => { $('night').textContent = v < NIGHTS.length ? `Night ${v + 1} of ${NIGHTS.length}` : planFor(v).title; });
  const left = game.queue.filter((q) => !ZOMBIES[q.type].steals).length + game.folk.filter((z) => z.kind === 'zombie').length;
  set('progress', Math.round((1 - left / game.total) * 100), (v) => { $('progress').style.width = `${v}%`; });
  for (const b of tray.children) {
    const herb = b.dataset.pick;
    if (!HERBS[herb]) continue;
    set(`rest-${herb}`, Math.round((game.rest[herb] / HERBS[herb].rest) * 40), (v) => { b.querySelector('i').style.height = `${v * 2.5}%`; });
    set(`poor-${herb}`, game.spite < HERBS[herb].cost, (v) => { b.classList.toggle('poor', v); });
  }
  set('charge', Math.round(game.charge * 100), (v) => { $('golden').firstElementChild.style.height = `${v}%`; $('golden').disabled = v < 100; });
  if (game.sione) set('sione', Math.round((game.sione.rest / RULES.sioneRests) * 50), (v) => { $('sione').lastElementChild.style.height = `${v * 2}%`; });
}

// ---- Events from the rules ---------------------------------------------------------------
let doseAt = 0, thrownAt = 0;
function handle(e) {
  if (e.type === 'cure' && !demo) {
    legend.cure();
    e.tier = impact.streak(e.streak);
    e.last = game.phase === 'night' && !game.folk.some((z) => z.kind === 'zombie') && !game.queue.some((q) => !ZOMBIES[q.type].steals);
  }
  view.react(e, demo);
  if (demo) return;
  switch (e.type) {
    case 'plant': sound.play('foil', -4); if (index === 0 && game.cells.filter(Boolean).length === 1) hint('Spite grows back. Plant the other rows too.', 3000); break;
    case 'pull': sound.play('foil', -8); break;
    case 'throw': if (clock - thrownAt > 0.09) { thrownAt = clock; sound.play('pop', -6 + Math.random() * 3); } break;
    case 'dose': if (clock - doseAt > 0.07) { doseAt = clock; sound.play('dose', Math.random() * 3); } break;
    case 'clonk': if (clock - doseAt > 0.07) { doseAt = clock; sound.play('clink'); } break;
    case 'hatOff': sound.play('clink', 3); break;
    case 'cure': sound.play('cure', Math.min(e.streak, 24) / 3); if (ZOMBIES[e.z.type].boss) sound.play('epic-boss'); break;
    case 'sale': case 'raid': case 'shoo': case 'upsell': sound.play(e.type); break;
    case 'trample': sound.play('raid', 6); break;
    case 'splat': sound.play('splash'); break;
    case 'thyme': case 'golden': sound.play('slam'); if (e.type === 'golden') banner('Resurrectalol!'); break;
    case 'charged': banner('Golden capsule ready', 1400); sound.play('sting-cured'); break;
    case 'coneGone': sound.play('pop', -10); break;
    case 'cone': sound.play('thud'); if (game.cones.length === 1) hint('A cone! Tap it away.'); break;
    case 'ibis': sound.play('groan-hungry', 9); hint('Bin chicken! Tap it.'); break;
    case 'stolen': sound.play('raid'); break;
    case 'tideIn': banner('The tide is coming in'); sound.play('splash'); break;
    case 'tideOut': banner('The tide is going out'); break;
    case 'rush': banner(index === NIGHTS.length - 1 ? world.lines.hero_last_wave[0] : 'Here come the rest of them', 2200); sound.play('groan-hungry', -4); break;
    case 'boss': banner(world.zombieName('bodycorp')); sound.play('groan-hungry', -7); break;
    case 'moved': banner(`Motion: ban all ${HERBS[e.herb].name}. Any seconders?`, 3600); sound.play('slam', 5); break;
    case 'carried': banner(`Carried! No ${HERBS[e.herb].name} for ${RULES.motionLasts} seconds.`, 2600); sound.play('slam'); break;
    case 'lapsed': banner('Nobody seconds it. Motion lapses.', 2400); sound.play('sting-cured'); break;
    case 'internJoins': {
      if (progress.sione) break;
      progress.hireSione();
      const i = world.interns.find((p) => p.name === 'Sione');
      banner(`${i.name}, ${i.age}, joins. Smitten by: ${i.smitten_by}`, 4200); sound.play('sting-cured');
      game.sione = { rest: 0, col: null, left: 0 }; $('sione').hidden = false;
      break;
    }
    case 'sione': banner('Sione: “Let\'s do this alphabetically.”', 2200); sound.play('sting-cured'); break;
    case 'closed': sound.play('sting-game-over'); wait = 1.4; break;
    case 'dawn': sound.play('sting-wave-clear'); banner(e.clean ? 'Fence untouched!' : 'Dawn'); wait = 1.7; break;
  }
}

// ---- Music and groans -------------------------------------------------------------------------
let groanIn = 4;
function soundtrack(dt) {
  if (demo || game.phase !== 'night') { sound.music(null); return; }
  const zombies = game.folk.filter((z) => z.kind === 'zombie');
  if (zombies.some((z) => ZOMBIES[z.type].boss)) sound.music('boss');
  else if (game.rushed || zombies.some((z) => z.y > 4)) sound.music('garden-frantic');
  else if (zombies.length < 6) sound.music('garden-calm');
  if (zombies.length && (groanIn -= dt) <= 0) {
    groanIn = 4 + Math.random() * 5;
    sound.play(GROANS[Math.floor(Math.random() * GROANS.length)], Math.random() * 4 - 2);
  }
}

// ---- Loop -----------------------------------------------------------------------------------------
let clock = 0, last = performance.now();
function tick(real) {
  const dt = impact.time(real);
  clock += real;
  step(game, dt);
  const events = game.events.splice(0);
  // Several can be cured at once, and each has its own place in the streak.
  let after = events.filter((e) => e.type === 'cure').length;
  for (const e of events) { if (e.type === 'cure') e.streak = Math.max(1, game.combo - --after); handle(e); }
  if (wait > 0 && (wait -= real) <= 0) { const won = game.phase === 'won'; endScreen(won); game = backdropGame(); }
  soundtrack(real);
  view.draw(game, dt, { armed, demo });
  if (!demo) drawHud();
}
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  legend.update();
  if (!paused && !legend.busy) tick(dt);
  requestAnimationFrame(frame);
}
game = backdropGame();
titleScreen();
layout();
requestAnimationFrame(frame);
firstTime('garden');

// For the browser test and for poking at in the console.
window.gardenGame = { get game() { return game; }, view, legend, tick, startNight, colsOf };
