// Runs Coat Tails in the page: input, screens and the frame loop.
import { openBusiness } from '../../shared/economy.js';
import { heroStage } from '../../shared/progress.js';
import { modeLinks, payLine, townLink } from '../../shared/modes.js';
import { firstTime, howToButton } from '../../shared/howto.js';
import { loadWorld } from '../../shared/world.js';
import { sound } from '../../shared/sound.js';
import { EPIC_SOUNDS, createLegend, feel, impact } from '../../shared/epic.js';
import { offerInstall } from '../../shared/install.js';
import { ROUNDS, ENDLESS, SHOP, LOOKS, LINES, JUNO, viewBonus } from './config.js';
import { createRun, step, goFold, legend as strike, progress as share, suburbName } from './sim.js';
import { openProgress } from './progress.js';
import { createPlayer } from './player.js';
import { createView } from './view.js';

const $ = (id) => document.getElementById(id);
const panel = $('panel'), canvas = $('street');
let storage = null;
try { storage = window.localStorage; } catch { /* blocked: play unsaved */ }

const business = openBusiness(storage), progress = openProgress(storage);
const TRACK = ['glide-calm', 'glide-frantic'];
const GROANS = ['groan-1', 'groan-2', 'groan-3'];
sound.names = ['cure', 'sale', 'buy', 'pop', 'raid', 'squawk', 'glide-swoop', 'glide-land', 'glide-lift', 'glide-dusk', 'glide-snip', ...GROANS, 'sting-cured', 'sting-wave-clear', 'sting-game-over', ...TRACK, ...EPIC_SOUNDS];
const world = await loadWorld();
await Promise.all(['400', '900'].map((w) => document.fonts.load(`${w} 20px "Londrina Solid"`).catch(() => {})));
const view = createView(canvas, { look: heroStage(storage) });
const mode = world.mode('glide');

let game = null, index = 0, demo = false, paused = false, ending = 0, autopilot = null;
const endless = () => index >= ROUNDS.length;
const roundFor = (i) => ROUNDS[i] ?? ENDLESS;
const legend = createLegend({
  id: 'glide', worth: 1 / 150, line: 'Hold on to the coat.',
  image: () => new URL(`../../../assets/glide/hero-${heroStage(storage)}.webp`, import.meta.url),
  live: () => Boolean(live()),
  strike: () => strike(game),
});

// ---- Screens ------------------------------------------------------------------
let shownAt = 0;
// A double tap shouldn't press whatever turns up where the last button was.
panel.addEventListener('click', (e) => { if (performance.now() - shownAt < 350) { e.preventDefault(); e.stopPropagation(); } }, true);
function show(html, actions = {}, dim = true) {
  panel.className = dim ? 'dim' : '';
  panel.innerHTML = html;
  shownAt = performance.now();
  for (const [id, run] of Object.entries(actions)) $(id)?.addEventListener('click', () => { sound.unlock(); run(); });
  panel.scrollTop = 0;
}
// The canvas takes the keyboard back, or space would press whatever button was used last.
function hide() { panel.innerHTML = ''; panel.className = ''; canvas.focus({ preventScroll: true }); }
const soundLabel = () => (sound.muted ? 'Sound is off' : 'Sound is on');
function toggleSound() { sound.muted = !sound.muted; $('sound').textContent = soundLabel(); }
function offDuty() { $('hud').hidden = true; for (const id of ['banner', 'sub', 'hint']) $(id).classList.remove('on'); if (!demo) outForAFly(); }
const him = () => `<div class="him look-${heroStage(storage)}" role="img" aria-label="The pharmacist, in cut paper"></div>`;

function titleScreen() {
  offDuty();
  const begun = Boolean(progress.round('g1'));
  show(`<div class="title">${him()}<div class="card">
    <h1>Pharmageddon</h1>
    <h2>${mode.name}</h2>
    <p>The delivery van is in the shop. The coat is not.</p>
    <button class="go" id="start">${begun ? 'Back in the air' : 'Take off'}</button>
    ${modeLinks('glide')}
  </div></div>`, { start: begun ? roundsScreen : () => introScreen(0) }, false);
  offerInstall($('start').parentElement);
}

function stamps(r) {
  return `<i class="${r ? 'got' : ''}">Delivered</i><i class="${r?.dry ? 'got' : ''}">Bone dry</i><i class="${r?.whole ? 'got' : ''}">In one piece</i>`;
}
function roundsScreen() {
  offDuty();
  const done = ROUNDS.every((r) => progress.round(r.id));
  const buttons = ROUNDS.map((r, i) => {
    const mark = progress.round(r.id), open = progress.open(ROUNDS, i);
    return `<button class="round-card sky-${r.sky} ${mark ? 'done' : ''}" id="round-${i}" ${open ? '' : 'disabled'}><b>${r.title}</b><small>To ${r.to}</small><span class="stamps" aria-label="Stamps">${open ? stamps(mark) : 'Not yet'}</span></button>`;
  }).join('');
  show(`<div class="card">
    <h2>Deliveries</h2>
    <div class="rounds">${buttons}<button class="round-card long sky-golden" id="endless" ${done ? '' : 'disabled'}><b>${ENDLESS.title}</b><small>${progress.best ? `Furthest: ${progress.best} m` : done ? 'To the horizon, weather permitting' : 'Opens when everything is delivered'}</small></button></div>
    <button class="go" id="shop">Haberdasher, $${business.cash}</button>
    <button class="go quiet" id="home">Back to the title</button>
  </div>`, { ...Object.fromEntries(ROUNDS.map((_, i) => [`round-${i}`, () => introScreen(i)])), endless: () => introScreen(ROUNDS.length), shop: shopScreen, home: titleScreen });
}

function shopScreen() {
  offDuty();
  const wares = Object.entries(SHOP).map(([key, u]) => {
    const have = progress.shop[key] ?? 0, cost = u.cost[have], full = have >= u.max;
    return `<button class="ware" id="buy-${key}" ${full || cost > business.cash ? 'disabled' : ''}><b>${u.name}</b><span>${u.blurb}</span><em>${full ? 'All sewn in' : `$${cost}`} (${have}/${u.max})</em></button>`;
  }).join('');
  show(`<div class="card">
    <h2>The haberdasher</h2>
    <p>The business has <span class="cash">$${business.cash}</span>. Alterations are permanent.</p>
    <div class="wares">${wares}</div>
    <button class="go" id="back">Back to the deliveries</button>
  </div>`, {
    back: roundsScreen,
    ...Object.fromEntries(Object.entries(SHOP).map(([key, u]) => [`buy-${key}`, () => { if (business.spend(u.cost[progress.shop[key] ?? 0])) { progress.buy(key); sound.play('buy'); sound.play('glide-snip'); shopScreen(); } }])),
  });
}

function introScreen(i) {
  offDuty();
  index = i;
  const round = roundFor(i), keys = matchMedia('(hover: hover)').matches;
  const lesson = i === 0 ? `<div class="keys">
      <div><b>Hold going down</b>He tucks the coat in and drops like a sack of scripts${keys ? '. Space bar works too' : ''}</div>
      <div><b>Let go going up</b>The coat opens and he sails off the top</div>
    </div>
    <p>Fly close to zombies and the draught from his coat cures them. Then they grab hold of the coat tails, and so does the next one.</p>
    <p>He is made of paper, and there is a storm coming. Stay in front of it.</p>` : `<p>${round.tip}</p>`;
  show(`<div class="card">
    <h2>${round.title}</h2>
    <p class="to">Delivering to ${round.to}</p>
    ${lesson}
    <button class="go" id="go">Off he goes</button>
    <button class="go quiet" id="rounds">All deliveries</button>
  </div>`, { go: () => begin(i), rounds: roundsScreen });
}

function begin(i) {
  index = i; demo = false; paused = false; ending = 0; autopilot = null; holding.clear(); keysDown.clear();
  taught = { hold: progress.round('g1') ? 9 : 0, hint: '' };
  legend.fresh();
  game = createRun(roundFor(i), { shop: progress.shop, juno: progress.juno, perks: business.perks() });
  view.warm(game.route);
  view.reset(game);
  hide();
  $('hud').hidden = false;
  for (const key of Object.keys(shown)) delete shown[key];
  drawHud();
  banner(suburbName(game), 1600);
  sound.play('glide-lift');
}
/** He flies by himself behind the menus. */
function outForAFly() {
  demo = true; ending = 0;
  const round = ROUNDS[Math.min(index, ROUNDS.length - 1)];
  game = createRun({ ...ENDLESS, sky: round.sky, storm: 0, mix: { loungers: 4, tablets: 2, riders: 2, kiter: 1 }, first: ['loungers', 'riders'] });
  autopilot = createPlayer({ late: 0.03 });
  view.reset(game);
}

function endScreen() {
  legend.save();
  const s = game, won = s.phase === 'won', round = roundFor(index), dry = won && s.peakWet === 0, whole = won && !s.torn;
  const last = index === ROUNDS.length - 1, first = won && last && !progress.round(round.id), metres = Math.round(s.x), further = endless() && metres > progress.best;
  if (won) progress.deliver(round.id, { dry, whole });
  if (endless()) progress.best = metres;
  const hired = won && s.got && !progress.juno;
  if (hired) progress.hireJuno();
  const before = heroStage(storage);
  const record = Boolean(s.cures || won) && business.bank('glide', { cash: s.till, cures: s.cures, takings: s.till }); // hopping straight off isn't a day's work
  const look = heroStage(storage);
  view.setLook(look);
  offDuty();
  const story = s.phase === 'run' ? 'He folded his coat over one arm and took the stairs. There were no stairs. He was very calm about it.' : won
    ? last ? 'The retreat has landed. Everyone feels much worse, which is to say, normal.' : whole && dry ? 'Not a crease on him, and nobody lost. The parcel was signed for.' : whole ? 'Everyone who took hold of that coat is still holding it.' : dry ? 'Delivered, and not a drop on him.' : 'Delivered. Slightly damp, entirely serious.'
    : endless() ? 'It rained. It was always going to.' : 'He has gone soggy. He will need an hour on the line and a warm iron.';
  show(`<div class="card">
    <h2>${won ? (last ? 'Down to earth' : 'Delivered') : endless() ? `${metres} metres` : s.phase === 'run' ? 'Grounded' : 'Rained off'}</h2>
    <p>${story}</p>
    ${won ? `<p class="stamps big">${stamps({ dry, whole })}</p>` : ''}
    ${look > before ? `<div class="newlook">${him()}<div><b>${LOOKS[look].name}</b><p>${LOOKS[look].line}</p></div></div>` : ''}
    ${hired ? `<p><b>${JUNO.name}, ${JUNO.age}, joins.</b> She presents the weather, and had gone up for a closer look. ${JUNO.ability}. Smitten by: ${JUNO.smitten_by.toLowerCase()}. Cured by: ${JUNO.cured_by.toLowerCase()}.</p>` : ''}
    <dl>
      <dt>Zombies cured</dt><dd>${s.cures}</dd>
      <dt>Longest chain</dt><dd>${s.longest}</dd>
      <dt>Crisp landings</dt><dd>${s.crisps}</dd>
      <dt>Highest</dt><dd>${Math.round(s.high)} m</dd>
      ${endless() ? `<dt>Furthest</dt><dd>${progress.best} m${further ? ', a record' : ''}</dd>` : ''}
      <dt>Banked for the business${record ? ', a record' : ''}</dt><dd>$${s.till}</dd>
    </dl>
    ${first ? `<p>${ENDLESS.title} is open. No address, no signature required.</p>` : ''}
    ${payLine(business, 'glide')}
    <button class="go" id="next-round">${won ? (last ? ENDLESS.title : 'Next delivery') : 'Try again'}</button>
    <button class="go quiet" id="rounds">Deliveries and haberdasher</button>
    ${townLink()}
  </div>`, { 'next-round': () => introScreen(won ? index + 1 : index), rounds: roundsScreen });
}

function pause() {
  if (paused || demo || !panel.matches(':empty')) return;
  paused = true; holding.clear(); keysDown.clear();
  sound.hush();
  show(`<div class="card">
    <h2>Hanging in the air</h2>
    <p>“${world.pick('speaker')}”</p>
    <button class="go" id="resume">Keep flying</button>
    ${howToButton('glide')}
    <button class="go quiet" id="sound">${soundLabel()}</button>
    ${feel.button()}
    <button class="go quiet" id="again">Start this delivery again</button>
    <button class="go quiet" id="quit">Come down</button>
  </div>`, { resume, sound: toggleSound, feel: feel.toggle, again: () => begin(index), quit: () => { paused = false; if (game.cures) endScreen(); else roundsScreen(); } });
}
function resume() { paused = false; sound.unlock(); hide(); }

// ---- Playing ----------------------------------------------------------------------
const live = () => game && !legend.busy && !paused && !demo && game.phase === 'run' && panel.matches(':empty');
const holding = new Set(), keysDown = new Set(); // fingers and keys that are down
canvas.addEventListener('pointerdown', (e) => {
  if (!live() || e.button > 0) return;
  e.preventDefault(); sound.unlock();
  holding.add(e.pointerId);
  try { canvas.setPointerCapture(e.pointerId); } catch { /* already gone */ }
});
for (const end of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(end, (e) => holding.delete(e.pointerId));
// A finger put down during the hero's big scene counts as soon as it is over.
addEventListener('pointerdown', (e) => { if (legend.busy && e.button <= 0) holding.add(e.pointerId); }, true);
for (const end of ['pointerup', 'pointercancel']) addEventListener(end, (e) => holding.delete(e.pointerId));
const fold = () => { sound.unlock(); if (live()) goFold(game); };
// On the way down, because a tap while another finger is held may never become a click
for (const kind of ['pointerdown', 'click']) $('slam').addEventListener(kind, fold);
$('pause').addEventListener('click', pause);
$('hud').addEventListener('mousedown', (e) => e.preventDefault()); // and pressing one with the mouse doesn't take it

const HOLD = new Set([' ', 'ArrowDown', 's']);
const key = (e) => (e.key.length === 1 ? e.key.toLowerCase() : e.key);
addEventListener('keydown', (e) => {
  const k = key(e);
  if (legend.busy) { if (HOLD.has(k)) keysDown.add(k); return; }
  if (k === 'Escape' || k === 'p') { if (!e.repeat) paused ? resume() : pause(); return; }
  // Enter or space presses a screen's main button, for browsers where Tab skips buttons
  if ((k === 'Enter' || k === ' ') && !e.repeat && (e.target === document.body || e.target === canvas) && panel.firstChild) { e.preventDefault(); panel.querySelector('#start, #go, #resume, #next-round')?.click(); return; }
  if (!live() || (e.target.closest?.('button') && (k === ' ' || k === 'Enter'))) return;
  if (HOLD.has(k)) keysDown.add(k); else if (k === 'f' || k === 'g' || k === 'Enter') { if (!e.repeat) fold(); } else return;
  e.preventDefault(); sound.unlock();
});
addEventListener('keyup', (e) => keysDown.delete(key(e)));
addEventListener('blur', () => { holding.clear(); keysDown.clear(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
// Leaving the page ends the flight like the pause screen's button does, so the takings aren't lost.
addEventListener('pagehide', () => { if (!demo && game.cures) { paused = false; endScreen(); } });
document.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('resize', () => view.resize());

// ---- HUD ------------------------------------------------------------------------------
let bannerTimer = 0, subTimer = 0;
function banner(text, ms = 1300) {
  $('banner').textContent = text; $('banner').classList.add('on');
  clearTimeout(bannerTimer); bannerTimer = setTimeout(() => $('banner').classList.remove('on'), ms);
}
function sub(line, ms = 2200) {
  if (demo) return;
  const list = LINES[line];
  $('sub').textContent = list ? list[Math.floor(Math.random() * list.length)] : line; $('sub').classList.add('on');
  clearTimeout(subTimer); subTimer = setTimeout(() => $('sub').classList.remove('on'), ms);
}
const shown = {};
function set(name, value, apply) { if (shown[name] !== value) { shown[name] = value; apply(value); } }
function drawHud() {
  const s = game, many = s.chain.length, gap = Math.round(s.x - s.storm);
  set('till', s.till, (v) => { $('till').textContent = `$${v}`; });
  set('chain', many, (v) => { $('combo').innerHTML = v ? `${v} holding on<br>Views x${viewBonus(v).toFixed(1)}` : 'Nobody yet'; });
  set('gap', gap > 0 ? Math.round(gap / 5) * 5 : 0, (v) => { $('gap').textContent = v ? `${v} m` : 'Raining'; $('gap').parentElement.classList.toggle('late', v < 35); });
  set('place', gap <= 0 ? 'Get out from under it' : s.retreat ? `${s.retreat.left} still up there` : endless() ? `${Math.floor(s.x / 10) * 10} m flown` : 'ahead of the storm', (v) => { $('place').textContent = v; });
  set('track', s.route.long !== Infinity, (v) => { $('track').hidden = !v; });
  if (s.route.long !== Infinity) {
    set('bar', Math.round(share(s) * 200), (v) => { $('progress').style.width = `${v / 2}%`; });
    set('storm', Math.round(Math.max(0, s.storm / s.route.long) * 200), (v) => { $('rain').style.width = `${v / 2}%`; });
  }
  set('wet', Math.round(s.wet * 20), (v) => { $('wet').hidden = !v; $('damp').style.width = `${v * 5}%`; });
  set('charge', Math.round(s.fold ? (s.fold / 4.2) * 100 : s.charge * 100), (v) => { $('charge').style.height = `${v}%`; $('slam').disabled = Boolean(s.fold) || v < 100; });
  coach(s);
}
/** On the first round, say when to hold and when to let go, until he has the hang of it. */
let taught = { hold: 0, hint: '' };
function coach(s) {
  let hint = '';
  if (taught.hold < 5 && s.phase === 'run' && !s.fold) {
    const falling = s.ground ? game.vy < -1.5 : s.vy < 0;
    hint = falling ? 'Hold' : 'Let go';
    if (s.tuck === falling) { taught.good = (taught.good ?? 0) + 1; if (taught.good > 40 && falling && hint !== taught.hint) taught.hold++; } else taught.good = 0;
    taught.hint = hint;
  }
  set('hint', hint, (v) => { $('hint').classList.toggle('on', Boolean(v)); if (v) $('hint').textContent = v; $('hint').classList.toggle('down', v === 'Hold'); });
}

// ---- What the rules say happened ---------------------------------------------------------
const told = {};
function once(name, text) { if (told[name]) return false; told[name] = true; banner(text, 1900); return true; }
let cureAt = 0;
function hear(e) {
  if (e.type === 'cure' && !demo) {
    legend.cure();
    // Five is only news once. A chain that keeps tearing would say it all day
    e.tier = e.chain === 5 && taught.five ? 0 : impact.streak(e.chain);
    if (e.tier) { taught.five = true; $('banner').classList.remove('on'); }
  }
  view.react(e, game, { hush: demo });
  if (demo) return;
  const s = game;
  switch (e.type) {
    case 'cure':
      if (s.time - cureAt > 0.05) sound.play('cure', Math.min(e.chain, 24) / 2);
      cureAt = s.time;
      if (Math.random() < 0.14) sub(`“${world.curedLine(e.one.type)}”`);
      break;
    case 'tablet': sound.play('pop', 5 + Math.random() * 3); break;
    case 'crisp': sound.play('glide-swoop', Math.min(12, (e.streak - 1) * 2)); view.say(e.streak > 1 ? `Crisp x${e.streak}` : LINES.crisp[Math.floor(Math.random() * LINES.crisp.length)], e.x, e.y + 4, { size: 21 }); break;
    case 'lift': sound.play('glide-lift', Math.random() * 3 - 1); break;
    case 'land': if (e.hit > 6) sound.play('glide-land', 5); break;
    case 'crumple': sound.play('glide-land'); sub('crumple'); break;
    case 'braced': sub('The Paddington stitching holds. Nobody let go.'); break;
    case 'torn': sound.play('shoo'); break;
    case 'bounced': sound.play('raid', 4); sub('bounced'); break;
    case 'forward': sound.play('raid', -3); sub('forward'); break;
    case 'juno': sound.play('sting-cured'); sub(`${JUNO.name}, ${JUNO.age}, from the weather report, has hold of a sleeve. Get her down safely.`, 3600); break;
    case 'ready': sound.play('buy', 4); if (!once('ready', matchMedia('(hover: hover)').matches ? 'Press F to fold' : 'Ready to fold')) sub('Ready to fold.'); break;
    case 'fold': sound.play('glide-snip'); sound.play('glide-lift', -4); banner('Paper dart!'); sub('fold'); break;
    case 'unfold': sound.play('glide-land', 3); break;
    case 'barbie': sound.play('glide-lift', 3); sub('barbie'); break;
    case 'maggie': sound.play('squawk', -3); once('maggie', 'Magpie! Tuck in!'); break;
    case 'dodged': sound.play('squawk', -9); sub('maggie'); break;
    case 'swooped': sound.play('raid'); sub('swooped'); break;
    case 'rain': sound.play('glide-dusk'); sub('wet'); break;
    case 'dry': sub('dry'); break;
    case 'guru': sound.play('sting-cured'); sound.play('epic-boss'); banner(e.left ? `${e.left} to go` : 'Coming down!', 1500); sub('guru', 3000); break;
    case 'suburb':
      sound.play('glide-snip');
      for (let i = 0; i < Math.min(6, e.chain); i++) setTimeout(() => sound.play('sale', i * 1.5), 120 + i * 80);
      if (!e.last) banner(e.name, 1500);
      if (e.pay) sub(`${LINES.toll[Math.floor(Math.random() * LINES.toll.length)]} $${e.pay}.`, 2600);
      break;
    case 'won': sound.play('sting-wave-clear'); if (!s.retreat) banner('Delivered', 2200); break;
    case 'lost': sound.play('sting-game-over'); banner('Soggy', 2200); break;
  }
}

// ---- Music and groans ---------------------------------------------------------------------
let groanIn = 5, hot = 0, duskAt = -99;
function soundtrack(dt) {
  if (demo || game.phase !== 'run') { sound.music(null); return; }
  const s = game, gap = s.x - s.storm;
  if (s.fold > 0 || s.crisp >= 3 || gap < 45 || (s.retreat && s.retreat.left === 1)) hot = 5; else hot -= dt;
  sound.music(hot > 0 ? TRACK[1] : TRACK[0]);
  if (gap < 45 && gap > 5 && s.time - duskAt > 14) { duskAt = s.time; sound.play('glide-dusk'); }
  if (gap > 80 && s.time < duskAt) duskAt = -99;
  if ((groanIn -= dt) <= 0) { groanIn = 7 + Math.random() * 9; sound.play(GROANS[Math.floor(Math.random() * 3)], Math.random() * 4 - 2); }
}

// ---- Loop -----------------------------------------------------------------------------------
let last = performance.now(), typical = 16, owed = 0;
const TICK = 1 / 120;
function tick(real) {
  const dt = impact.time(real);
  if (autopilot && demo) { autopilot(game, dt); game.storm = game.x - 400; game.wet = 0; game.fold = 0; game.charge = 0; } else if (!window.glideGame.robot) game.tuck = (holding.size > 0 || keysDown.size > 0) && game.phase === 'run';
  // Small, equal steps, so a jump goes as far on a slow phone as on a fast one
  for (owed += dt; owed >= TICK; owed -= TICK) step(game, TICK);
  for (const e of game.events.splice(0)) hear(e);
  if (game.phase !== 'run') { ending += real; if (ending > (demo ? 0.4 : 2.6)) { if (demo) outForAFly(); else endScreen(); } }
  soundtrack(real);
  view.draw(game, dt, { menu: demo });
  if (!demo) drawHud();
}
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  // If frames keep coming late, draw fewer pixels. Not on a still picture, as it wipes the canvas
  if (now - last < 200) typical += (now - last - typical) * 0.02;
  if (typical > 27 && !paused && !legend.busy) { view.lighten(); typical = 16; }
  last = now;
  legend.update();
  if (!paused && !legend.busy && !window.glideGame.held) tick(dt);
  requestAnimationFrame(frame);
}

// For the browser test and for poking at in the console.
window.glideGame = { held: false, robot: false, get game() { return game; }, view, legend, tick, begin, endScreen, titleScreen, show: (i) => introScreen(i) };
view.warm(ROUNDS[0]);
outForAFly();
titleScreen();
requestAnimationFrame(frame);
firstTime('glide');
