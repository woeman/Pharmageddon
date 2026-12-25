// Runs Steep Dose in the page: input, screens and the frame loop.
import { openBusiness } from '../../shared/economy.js';
import { heroStage } from '../../shared/progress.js';
import { ZOMBIES } from '../../shared/zombies.js';
import { modeLinks, payLine, townLink } from '../../shared/modes.js';
import { firstTime, howToButton } from '../../shared/howto.js';
import { loadWorld } from '../../shared/world.js';
import { sound } from '../../shared/sound.js';
import { EPIC_SOUNDS, STREAKS, createLegend, feel, impact } from '../../shared/epic.js';
import { offerInstall } from '../../shared/install.js';
import { createHill, step, place, upgrade, upgrades, giveBack, refundFor, sendHero, slam, legend as strike, tapCone, tapBird, sendLot, lotPlan, readLot, zombies, priceOf, inReach, strideHero } from './sim.js';
import { SHIFTS, STREETS, GEAR, MEET, NOOR, SHED, LOOKS, RULES, closure } from './config.js';
import { openProgress } from './progress.js';
import { createView, gearArt, framesOf } from './view.js';

const $ = (id) => document.getElementById(id);
const panel = $('panel'), canvas = $('street'), tools = $('tools'), tip = $('tip');
let storage = null;
try { storage = window.localStorage; } catch { /* blocked: play unsaved */ }

const business = openBusiness(storage);
const progress = openProgress(storage);
const GROANS = ['groan-1', 'groan-2', 'groan-3', 'groan-hungry'];
sound.names = ['tower-spray', 'tower-place', 'tower-tumble', 'tower-bin', 'tower-piano', 'dose', 'cure', 'sale', 'buy', 'raid', 'slam', ...GROANS, 'sting-cured', 'sting-wave-clear', 'sting-game-over', 'tower-calm', 'tower-frantic', 'boss', ...EPIC_SOUNDS];
const world = await loadWorld();
const mode = world.mode('tower');
const view = createView(canvas, { look: heroStage(storage), curedLine: world.curedLine });

let game = null;
let shift = null;     // which shift is on, or the road closure
let demo = false;     // the hill behind the menus
let paused = false;
let fast = false;
let selected = null;  // the yard being looked at
let ghost = null;     // gear being considered for it
let choice = null;    // the upgrade being considered
let wait = 0;         // a beat between the end of a shift and its results
let counted = 0;      // how much of the run of cures has been cheered
const legend = createLegend({
  id: 'tower', worth: 1 / 235, line: 'The hill is steep. So is the dose.',
  image: () => new URL(`../../../assets/tower/poster-${heroStage(storage)}.webp`, import.meta.url),
  live: () => Boolean(game) && !demo && !paused && game.phase === 'hill' && game.lot > 0 && panel.matches(':empty'),
  can: () => game.folk.some((z) => z.kind === 'zombie'),
  strike: () => strike(game),
});
let banked = true;    // whether this shift's till has gone to the business
let keys = false;     // playing by keyboard, so screens start on their main button

/** Everything unlocked by the time a shift starts, plus whatever came since. */
const gearFor = (i) => SHIFTS.filter((s, k) => s.gear && (k <= Math.max(0, i) || progress.shift(SHIFTS[k - 1].id) > 0)).map((s) => s.gear);
const indexOf = (s) => SHIFTS.findIndex((x) => x.id === s.id);
const nameOf = (type) => (type === 'ibis' ? 'Bin chicken' : type === 'intern' ? 'Someone with a wrench' : world.zombieName(type));

/** A picture cut from one of the strips, as HTML. */
const pic = (name, frames = 1, i = 0) => `<i class="pic" style="background-image:url(assets/tower/${name}.webp);background-size:${frames * 100}% auto;background-position:${frames > 1 ? (i / (frames - 1)) * 100 : 0}% 50%"></i>`;
const folkPic = (type, i = 0) => (type === 'ibis' ? pic('ibis', 3) : pic(`folk-${type}`, type === 'tradie' ? 13 : type === 'piano' ? 8 : 9, i));
const gearPic = (kind, v = 1) => pic(`gear-${kind}-${v}`, framesOf(kind));

// ---- Screens ----------------------------------------------------------------
let shownAt = 0;
function show(html, actions = {}, dim = true) {
  shownAt = performance.now();
  panel.className = dim ? 'dim' : '';
  panel.innerHTML = html;
  for (const [id, run] of Object.entries(actions)) $(id)?.addEventListener('click', () => { sound.unlock(); run(); });
  if (keys) panel.querySelector('.go:not(:disabled)')?.focus();
  panel.scrollTop = 0;
}
// A double tap shouldn't press whatever turns up where the last button was.
panel.addEventListener('click', (e) => { if (performance.now() - shownAt < 350) { e.preventDefault(); e.stopPropagation(); } }, true);
function hide() { panel.innerHTML = ''; panel.className = ''; }
const soundLabel = () => (sound.muted ? 'Sound is off' : 'Sound is on');
function indoors() { $('hud').hidden = $('tray').hidden = true; choose(null); }

function titleScreen() {
  indoors();
  const begun = progress.shift('t1') > 0;
  show(`<div class="title look-${heroStage(storage)}"><div class="card">
    <h1>Pharmageddon</h1>
    <h2>${mode.name}</h2>
    <p>The Paddington pharmacy is at the top of a very steep hill. Borrow the neighbours' yards. Hose down whoever is coming up. Gravity is on your side.</p>
    <button class="go" id="start">${begun ? 'Back to the hill' : 'Put the kettle on'}</button>
    ${modeLinks('tower')}
  </div></div>`, { start: begun ? shiftsScreen : () => introScreen(SHIFTS[0]) }, false);
  offerInstall($('start').parentElement);
}

function shiftsScreen() {
  indoors();
  const done = SHIFTS.every((s) => progress.shift(s.id)), actions = {};
  const rows = Object.entries(STREETS).map(([id, street]) => {
    const buttons = SHIFTS.filter((s) => s.street === id).map((s) => {
      const i = indexOf(s), mark = progress.shift(s.id);
      actions[`shift-${i}`] = () => introScreen(s);
      return `<button class="lump ${mark ? 'done' : ''} ${mark > 1 ? 'clean' : ''}" id="shift-${i}" ${progress.open(SHIFTS, i) ? '' : 'disabled'} aria-label="Shift ${i + 1}, ${s.title}${mark ? ', done' : ''}${mark > 1 ? ', nobody got in' : ''}">${i + 1}</button>`;
    }).join('');
    return `<div class="way" style="background-image:linear-gradient(90deg,#3a2218aa,#3a221822),url(assets/tower/street-${id}.webp)"><span>${street.name}</span>${buttons}</div>`;
  }).join('');
  show(`<div class="card">
    <h2>Pick a street</h2>
    <p>Gold shifts are done. Teal means nobody got in.</p>
    <div class="streets">${rows}</div>
    <button class="go" id="closure" ${done ? '' : 'disabled'}>${done ? `Until further notice${progress.closure ? `, best ${progress.closure}` : ''}` : 'Finish all ten first'}</button>
    <button class="go quiet" id="shed">The shed, <span>$${business.cash}</span> to spend</button>
    <button class="go quiet" id="home">Back to the title</button>
  </div>`, { ...actions, closure: closureScreen, shed: shedScreen, home: titleScreen });
}

function closureScreen() {
  show(`<div class="card">
    <h2>Until further notice</h2>
    <p>They keep coming until the pharmacy falls down. Which street are we closing?</p>
    ${Object.entries(STREETS).map(([id, s]) => `<button class="go quiet" id="close-${id}">${s.name}</button>`).join('')}
    <button class="go" id="back">Never mind</button>
  </div>`, { back: shiftsScreen, ...Object.fromEntries(Object.keys(STREETS).map((id) => [`close-${id}`, () => startShift(closure(id))])) });
}

function shedScreen() {
  const wares = Object.entries(SHED).map(([key, w]) => {
    const have = progress.shed[key] ?? 0, cost = w.cost[have], full = have >= w.max;
    return `<button class="ware" id="buy-${key}" ${full || cost > business.cash ? 'disabled' : ''}><b>${w.name}</b><span>${w.blurb}</span><em>${full ? 'All bought' : `$${cost}`} (${have}/${w.max})</em></button>`;
  }).join('');
  show(`<div class="card">
    <h2>The shed</h2>
    <p>The business has <span class="cash">$${business.cash}</span>. Whatever you buy here stays bought.</p>
    <div class="wares">${wares}</div>
    <button class="go" id="back">Back to the hill</button>
  </div>`, {
    back: shiftsScreen,
    ...Object.fromEntries(Object.entries(SHED).map(([key, w]) => [`buy-${key}`, () => {
      if (business.spend(w.cost[progress.shed[key] ?? 0])) { progress.buy(key); sound.play('buy'); shedScreen(); }
    }])),
  });
}

function introScreen(s) {
  indoors();
  view.fetchStreet(s.street);
  const i = indexOf(s), gear = s.gear && GEAR[s.gear], med = world.medicines[(i * 3 + 2) % world.medicines.length];
  show(`<div class="card">
    <h2>${s.title}</h2>
    <p>Shift ${i + 1}, ${STREETS[s.street].name}. ${s.lots.length} lots of them are on the way up.</p>
    ${gear ? `<div class="meet">${gearPic(s.gear)}<div><b>${gear.name}</b><p>${gear.blurb}</p></div></div>` : `<p class="quote">“${world.lines.hero[(i * 3) % world.lines.hero.length]}”</p>`}
    <p>${s.tip ?? `On the back of the ${med.name}: “${med.label}”`}</p>
    <button class="go" id="go">Up the hill</button>
    <button class="go quiet" id="all">All streets</button>
  </div>`, { go: () => startShift(s), all: shiftsScreen });
}

function startShift(s) {
  shift = s;
  demo = false; paused = false; wait = 0; counted = 0; banked = false;
  view.clear();
  legend.fresh();
  game = createHill(s, { gear: s.endless ? undefined : gearFor(indexOf(s)), shed: progress.shed, noor: progress.noor, perks: business.perks() });
  hide();
  for (const key of Object.keys(shown)) delete shown[key];
  $('hud').hidden = $('tray').hidden = false;
  choose(null);
  layout();
  drawHud();
  banner(STREETS[s.street].name);
  coach();
}
/** The first shift explains itself, one thing at a time. */
function coach() {
  if (game.lot === 0) say(shift.id === 't1' ? `<b>${game.yards.some((y) => y.gear) ? 'Good spot' : 'Tap a yard'}</b> <span>${game.yards.some((y) => y.gear) ? 'You can afford another. When you\'re ready, bring them up.' : 'The neighbours owe him favours. Spend them on gear.'}</span>` : '<b>Set up first</b> <span>Nobody comes up until you say so.</span>', shift.id === 't1' ? 0 : 4200);
}

/** Put the shift's till in the business, once. Returns true for a record. */
function bank() {
  if (banked) return false;
  banked = true;
  return game.cures > 0 && business.bank('tower', { cash: game.till, cures: game.cures, takings: game.takings });
}
/** Stop part way: he keeps whatever he has taken. */
function knockOff() {
  const won = game.phase === 'won';
  paused = false; wait = 0;
  if (game.cures) endScreen(won); else shiftsScreen();
  game = backdropGame(); view.clear();
}

function endScreen(won) {
  legend.save();
  const early = game.phase === 'hill', clean = game.stilts === game.maxStilts, i = indexOf(shift);
  const first = won && !progress.shift(shift.id);
  if (won) progress.clear(shift.id, clean);
  if (shift.endless) progress.closure = Math.max(0, game.lot - 1);
  const before = heroStage(storage);
  const record = bank();
  const look = heroStage(storage), last = i === SHIFTS.length - 1;
  view.look = look;
  indoors();
  show(`<div class="card">
    <h2>${won ? (last ? 'Return to sender' : 'Still standing') : shift.endless ? `${Math.max(0, game.lot - 1)} lots cured` : early ? 'Knocked off early' : 'It was the stilts'}</h2>
    <p>${won ? (last ? `The pharmacist: “${world.lines.hero_win[0]}”` : clean ? 'Nobody got past the letterbox.' : 'It leans a bit now. He says it always did.') : early ? 'The rest of them can wait at the bottom of the hill.' : world.pick('game_over')}</p>
    <dl>
      <dt>Zombies cured</dt><dd>${game.cures}</dd>
      <dt>Sent back down the hill</dt><dd>${game.tumbles}</dd>
      <dt>Best run of cures</dt><dd>${game.bestCombo}</dd>
      <dt>Stilts standing</dt><dd>${game.stilts} of ${game.maxStilts}</dd>
      <dt>Banked for the business${record ? ', a record' : ''}</dt><dd>$${game.till}</dd>
    </dl>
    ${payLine(business, 'tower')}
    ${last && first ? '<p>You can close any street now. They will keep coming for as long as you like.</p>' : ''}
    ${look > before ? `<div class="meet look">${pic(`hero-${look}`, 11, 10)}<div><b>${LOOKS[look].name}</b><p>${LOOKS[look].line}</p></div></div>` : ''}
    <button class="go" id="onward">${won && !last ? 'Next shift' : won ? 'All streets' : 'Try that again'}</button>
    ${won && last ? '' : '<button class="go quiet" id="all">All streets, and the shed</button>'}
    ${townLink()}
  </div>`, { onward: () => (won ? (last ? shiftsScreen() : introScreen(SHIFTS[i + 1])) : shift.endless ? startShift(shift) : introScreen(shift)), all: shiftsScreen });
}

function pause() {
  if (paused || demo || game.phase !== 'hill' || !panel.matches(':empty')) return;
  paused = true;
  sound.hush();
  show(`<div class="card">
    <h2>Gone to lunch</h2>
    <p>“${world.pick('speaker')}”</p>
    <button class="go" id="resume">Back to work</button>
    ${howToButton('tower')}
    <button class="go quiet" id="sound">${soundLabel()}</button>
    ${feel.button()}
    <button class="go quiet" id="again">Start this shift again</button>
    <button class="go quiet" id="quit">Leave the hill</button>
  </div>`, {
    resume, sound: () => { sound.muted = !sound.muted; $('sound').textContent = soundLabel(); }, feel: feel.toggle,
    again: () => { bank(); startShift(shift); }, quit: knockOff,
  });
}
function resume() { paused = false; sound.unlock(); hide(); }

/** A quiet street to look at behind the menus. */
function backdropGame() {
  demo = true;
  return createHill(SHIFTS[0], { rng: () => 0.5 });
}

// ---- The tray ------------------------------------------------------------------
let tipTimer = 0;
/** A line above the tray. `ms` of 0 keeps it there. */
function say(html, ms = 4200) {
  clearTimeout(tipTimer);
  tip.innerHTML = html; tip.hidden = !html;
  tip.classList.toggle('high', selected !== null && game.yards[selected].y > 11.8); // not over the yard it's about
  if (html && ms) tipTimer = setTimeout(() => { tip.hidden = true; if (selected !== null) explain(); }, ms);
}

function choose(i) {
  selected = i; choice = null;
  // Suggest something they can afford, so one more tap puts it there.
  ghost = i === null || game?.yards[i].gear ? null : ghost && game.favours >= priceOf(ghost) ? ghost : null;
  if (game && !demo) buildTray();
  if (game && !demo) { if (i === null) { say(''); coach(); } else explain(); }
}

function buildTray() {
  const at = tools.contains(document.activeElement) ? { ...document.activeElement.dataset } : null;
  delete shown.tools;
  const yard = selected === null ? null : game.yards[selected];
  for (const key of Object.keys(shown)) if (/^(poor|charge|next|lot|who)/.test(key)) delete shown[key];
  if (!yard) {
    tools.innerHTML = `<button id="pestle" class="lump" disabled aria-label="Golden pestle"><i></i><img src="assets/tower/pestle.webp" alt="" draggable="false"><span>Pestle</span></button>
      <button id="next" class="lump"><i></i><b></b><div id="who"></div><small></small></button>
      <button id="speed" class="lump ${fast ? 'on' : ''}" aria-pressed="${fast}" aria-label="Double speed">×2</button>`;
  } else if (!yard.gear) {
    const fresh = !shift.endless && !progress.shift(shift.id) ? shift.gear : null;
    tools.innerHTML = game.gear.map((k) => `<button class="gear lump ${k === ghost ? 'on' : ''} ${k === fresh && !game.yards.some((y) => y.gear?.kind === k) ? 'fresh' : ''}" data-gear="${k}" aria-pressed="${k === ghost}" aria-label="${GEAR[k].name}, ${priceOf(k)} favours">${gearPic(k)}<b>${priceOf(k)}</b></button>`).join('');
  } else {
    const ups = upgrades(yard.gear);
    tools.innerHTML = ups.map((o) => `<button class="card2 lump ${ups.length > 1 ? 'two' : ''}" data-up="${o.fork ?? ''}">${gearPic(yard.gear.kind, o.fork ?? 2)}<b>${o.name}</b><em>${o.cost}</em></button>`).join('')
      + (ups.length ? '' : `<div class="card2 lump">${gearPic(yard.gear.kind, yard.gear.fork)}<b>${GEAR[yard.gear.kind].forks.find((f) => f.id === yard.gear.fork).name}</b><em>As good as it gets</em></div>`)
      + `<button class="back lump" data-back="1">Give it back<em>+${refundFor(yard.gear)}</em></button>`;
  }
  // Rebuilding the buttons shouldn't lose a keyboard's place among them.
  if (at) [...tools.querySelectorAll('button')].find((b) => b.dataset.gear === at.gear && b.dataset.up === at.up)?.focus();
}

/** What the thing being looked at does, above the tray. */
function explain() {
  const yard = game.yards[selected];
  if (!yard) return;
  const h = view.outlook(yard);
  if (yard.gear) {
    const o = upgrades(yard.gear).find((u) => u.fork && u.fork === choice);
    say(o ? `<b>${o.name}</b> <span>${o.blurb} ${game.favours >= o.cost ? 'Tap again to get it.' : 'Not enough favours yet.'}</span>` : `<b>${GEAR[yard.gear.kind].name}</b> <span>${GEAR[yard.gear.kind].blurb}</span>`, 0);
  } else if (ghost) say(`<b>${GEAR[ghost].name}</b> <span>${GEAR[ghost].blurb} ${ghost !== 'tank' && !inReach(game, yard, ghost) ? 'It can\'t reach the road from here.' : game.favours >= priceOf(ghost) ? 'Tap again to put it here.' : 'Not enough favours yet.'}</span>`, 0);
  else say(`<b>${yard.y > 7 ? 'Low yard' : 'High yard'}</b> <span>Gear here works ${h.pace}% faster and reaches ${h.reach}% further.</span>`, 0);
}

function pickGear(kind) {
  if (ghost !== kind) { ghost = kind; buildTray(); explain(); return; }
  if (place(game, selected, kind)) { ghost = null; choose(null); } else { sound.play('dose', -9); say('<b>Not enough favours</b> <span>Cure a few more. They\'ll owe you.</span>', 1800); }
}
function pickUpgrade(fork) {
  const o = upgrades(game.yards[selected].gear).find((u) => (u.fork ?? '') === fork);
  if (o.fork && choice !== fork) { choice = fork; for (const b of tools.querySelectorAll('[data-up]')) b.classList.toggle('on', b.dataset.up === fork); explain(); return; }
  if (upgrade(game, selected, o.fork)) choose(null); else { sound.play('dose', -9); say('<b>Not enough favours</b> <span>Cure a few more. They\'ll owe you.</span>', 1800); }
}
tools.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || paused || legend.busy || demo || !game) return;
  sound.unlock();
  if (e.detail) b.blur(); // so space is still the pestle after a click
  if (b.dataset.gear) pickGear(b.dataset.gear);
  else if (b.dataset.up !== undefined) pickUpgrade(b.dataset.up);
  else if (b.dataset.back) { giveBack(game, selected); choose(null); } else if (b.id === 'pestle') slam(game);
  else if (b.id === 'next') sendLot(game);
  else if (b.id === 'speed') { fast = !fast; b.classList.toggle('on', fast); b.setAttribute('aria-pressed', fast); }
});

// ---- The street -----------------------------------------------------------------
canvas.addEventListener('pointerdown', (e) => {
  if (paused || legend.busy || demo || !game || e.button > 0 || !panel.matches(':empty')) return;
  e.preventDefault();
  sound.unlock();
  const bird = view.pickBird(game, e.clientX, e.clientY);
  if (bird) { tapBird(game, bird); return; }
  const yard = view.pickYard(game, e.clientX, e.clientY);
  if (yard?.gear?.coned) { tapCone(game, yard.i); return; }
  if (yard) { choose(selected === yard.i ? null : yard.i); return; }
  if (selected !== null) { choose(null); return; }
  const spot = view.pickRoad(e.clientX, e.clientY);
  if (spot) sendHero(game, spot.x, spot.y);
});
$('pause').addEventListener('click', pause);
const STRIDES = { w: [0, -1], a: [-1, 0], s: [0, 1], d: [1, 0] };
addEventListener('pointerdown', () => { keys = false; }, true);
addEventListener('keydown', (e) => {
  keys = true;
  if (legend.busy || e.ctrlKey || e.metaKey || e.altKey) return;
  const key = e.key.toLowerCase();
  if (e.repeat && !e.key.startsWith('Arrow') && !STRIDES[key]) { if (key === 'enter') e.preventDefault(); return; }
  if (e.key === 'Escape' && selected !== null) { choose(null); return; }
  if (e.key === 'Escape' || key === 'p') { paused ? resume() : pause(); return; }
  if (paused || demo || !game || !panel.matches(':empty')) return;
  const n = Number(e.key);
  if (e.key.startsWith('Arrow')) {
    // Move to the nearest yard in that direction.
    e.preventDefault();
    const [dx, dy] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], from = game.yards[selected] ?? { x: 4.5, y: 14 * (dy < 0) };
    const best = game.yards.filter((y) => y !== from).map((y) => { const ax = y.x - from.x, ay = y.y - from.y; return { y, along: ax * dx + ay * dy, off: Math.abs(ax * dy) + Math.abs(ay * dx) }; }).filter((o) => o.along > 0.2).sort((a, b) => a.along + a.off * 1.6 - b.along - b.off * 1.6)[0];
    if (best) choose(best.y.i);
  } else if (n >= 1 && selected !== null) {
    if (!game.yards[selected].gear) { if (game.gear[n - 1]) pickGear(game.gear[n - 1]); } else { const o = upgrades(game.yards[selected].gear)[n - 1]; if (o) pickUpgrade(o.fork ?? ''); }
  } else if (STRIDES[key]) strideHero(game, ...STRIDES[key]);
  else if (key === 'n') sendLot(game);
  else if (key === 'f') { if (selected !== null) choose(null); $('speed').click(); } else if (key === 'x' && selected !== null) tools.querySelector('[data-back]')?.click();
  else if (key === 'c') { const y = game.yards.find((o) => o.gear?.coned); if (y) tapCone(game, y.i); const b = game.birds.find((o) => o.state !== 'away'); if (b) tapBird(game, b); } else if (e.key === ' ' && !e.target.closest?.('button')) { e.preventDefault(); slam(game); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
// Leaving the page closes up like the pause screen's button does, so the till isn't lost.
addEventListener('pagehide', () => { if (!banked && game.cures) knockOff(); });
document.addEventListener('contextmenu', (e) => e.preventDefault());
const layout = () => view.resize();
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
function whoIsNext() {
  if (game.lot >= game.lots) return '';
  const plan = lotPlan(shift, game.lot), count = {};
  for (const q of readLot(plan.send, plan.more)) count[q.type] = (count[q.type] ?? 0) + 1;
  return Object.entries(count).slice(0, 4).map(([type, n]) => `<span>${folkPic(type)}${n}</span>`).join('');
}
function drawHud() {
  set('favours', game.favours, (v) => { $('favours').textContent = v; });
  set('shift', game.lot, (v) => { $('shift').textContent = shift.endless ? `Lot ${Math.max(1, v)}` : `Lot ${Math.max(1, v)} of ${game.lots}`; });
  set('stilts', `${game.stilts}/${game.braces}`, () => {
    $('stilts').innerHTML = Array.from({ length: game.maxStilts }, (_, i) => `<i class="${i < game.stilts ? '' : 'gone'}"></i>`).join('') + '<i class="brace"></i>'.repeat(game.braces);
    $('stilts').setAttribute('aria-label', `${game.stilts} of ${game.maxStilts} stilts standing`);
  });
  if (selected === null && $('next')) {
    set('charge', Math.round(game.charge * 100), (v) => { $('pestle').firstElementChild.style.height = `${v}%`; $('pestle').disabled = v < 100; });
    const arriving = game.lot > 0 && game.rest === Infinity, over = game.lot >= game.lots;
    set('next', arriving || over, (v) => { $('next').disabled = v; });
    set('lot', `${game.lot}/${arriving}/${over}`, () => {
      $('next').querySelector('b').textContent = over ? 'That\'s the lot' : arriving ? 'Here they come' : game.lot ? 'Next lot' : 'Bring them up';
      $('who').innerHTML = whoIsNext();
    });
    const early = game.lot && !arriving && !over ? Math.ceil((game.rest / RULES.rest) * RULES.earlyFavours) : 0;
    set('next-early', early, (v) => { $('next').querySelector('small').textContent = v ? `+${v} ${v > 1 ? 'favours' : 'favour'} for not waiting` : ''; });
    set('next-bar', arriving || over || !game.lot ? 0 : Math.round((1 - game.rest / RULES.rest) * 100), (v) => { $('next').firstElementChild.style.width = `${v}%`; });
  }
  for (const b of tools.querySelectorAll('[data-gear]')) set(`poor-${b.dataset.gear}`, game.favours < priceOf(b.dataset.gear), (v) => b.classList.toggle('poor', v));
  if (selected !== null && game.yards[selected].gear) for (const o of upgrades(game.yards[selected].gear)) set(`poor-up-${o.fork}`, game.favours < o.cost, (v) => tools.querySelector(`[data-up="${o.fork ?? ''}"]`)?.classList.toggle('poor', v));
}

// ---- Events from the rules ---------------------------------------------------------------
const lastPlayed = {};
/** Play a sound, but not on top of itself. */
function play(name, gap, pitch = 0) { if (clock - (lastPlayed[name] ?? -9) < gap) return; lastPlayed[name] = clock; sound.play(name, pitch); }
/** Cheer a run of cures. Several can land at once, so look for the biggest step passed. */
function streak() {
  const step = STREAKS.filter((n) => n > counted && n <= game.combo).at(-1);
  counted = game.combo;
  if (step) view.streak(step, impact.streak(step));
}
function handle(e) {
  if (e.type === 'cure') e.last = !demo && game.lot >= game.lots && !game.queue.length && !zombies(game).length;
  view.react(e, game);
  if (demo) return;
  switch (e.type) {
    case 'arrive': if (progress.meet(e.z.type)) say(`${folkPic(e.z.type)}<span><b>${nameOf(e.z.type)}</b><br>${MEET[e.z.type]}</span>`, 6500); break;
    case 'place': case 'upgrade': sound.play('tower-place', e.type === 'upgrade' ? 4 : 0); break;
    case 'giveBack': sound.play('tower-place', -5); break;
    case 'spray': play('tower-spray', 0.12, Math.random() * 5 - 2); break;
    case 'spin': play('tower-spray', 0.12, -5); break;
    case 'lob': play('tower-place', 0.2, 9); break;
    case 'splat': play('tower-place', 0.12, -3); break;
    case 'throw': play('dose', 0.1); break;
    case 'clonk': play('clink', 0.25); break;
    case 'hatOff': sound.play('clink', 3); break;
    case 'cure': legend.cure(); play('cure', 0.05, Math.min(game.combo, 24) / 3); if (ZOMBIES[e.z.type].boss) sound.play('epic-boss'); break;
    case 'sale': play('sale', 0.08); break;
    case 'tumble': play('tower-tumble', 0.25, Math.random() * 4 - 2); break;
    case 'bin': sound.play('tower-bin'); break;
    case 'piano': sound.play('tower-piano'); banner('Mind the piano!', 2200); break;
    case 'crash': if (e.kind === 'bin') play('thud', 0.2); break;
    case 'slam': sound.play('slam'); break;
    case 'charge': play('groan-hungry', 1, -5); break;
    case 'raid': sound.play('raid'); break;
    case 'braced': sound.play('thud'); banner('The brace held'); break;
    case 'cone': play('thud', 0.2); if (progress.meet('cone')) say('<b>A cone!</b> <span>Your gear has stopped. Tap the cone to get rid of it.</span>', 5000); break;
    case 'coneGone': sound.play('pop', -10); break;
    case 'ibis': sound.play('groan-hungry', 9); if (progress.meet('ibis')) say(`${folkPic('ibis')}<span><b>Bin chicken</b><br>${MEET.ibis}</span>`, 5500); break;
    case 'shoo': sound.play('shoo'); break;
    case 'stolen': sound.play('raid', 4); break;
    case 'lot': {
      const last = game.lot === game.lots;
      if (!tip.hidden && selected === null) say('');
      banner(last ? world.lines.hero_last_wave[0] : e.early ? `Lot ${e.n}, and +${e.early}` : `Lot ${e.n}`, last ? 2400 : 1300);
      sound.play('groan-hungry', -4);
      if (shift.id === 't1' && e.n === 1) say('<b>Tap the road</b> <span>He goes there and throws medicine at whoever is close.</span>', 6000);
      if (shift.id === 't1' && e.n === 3) say('<b>Tap your gear</b> <span>You can make it better with spare favours.</span>', 6000);
      break;
    }
    case 'boss': banner('The Removalists'); sound.play('groan-hungry', -7); break;
    case 'internJoins': if (!progress.noor) { progress.hireNoor(); banner(`${NOOR.name}, ${NOOR.age}, joins. Smitten by: ${NOOR.smitten_by}`, 5000); sound.play('sting-cured'); } break;
    case 'closed': sound.play('sting-game-over'); wait = 1.6; choose(null); break;
    case 'won': sound.play('sting-wave-clear'); banner(e.clean ? 'Nobody got in!' : 'That\'s the lot'); wait = 2.2; choose(null); break;
  }
}

// ---- Music and groans -------------------------------------------------------------------------
let groanIn = 4;
function soundtrack(dt) {
  if (demo || game.phase !== 'hill') { sound.music(null); return; }
  const zs = zombies(game);
  if (zs.some((z) => ZOMBIES[z.type].boss)) sound.music('boss');
  else if (zs.length > 11 || zs.some((z) => z.y < 4)) sound.music('tower-frantic');
  else if (zs.length < 6) sound.music('tower-calm');
  if (zs.length && (groanIn -= dt) <= 0) { groanIn = 4 + Math.random() * 5; sound.play(GROANS[Math.floor(Math.random() * GROANS.length)], Math.random() * 4 - 2); }
}

// ---- Loop -----------------------------------------------------------------------------------------
let clock = 0, last = performance.now();
function tick(real) {
  const dt = impact.time(real);
  clock += real;
  for (let i = 0; i < (fast && !demo ? 2 : 1); i++) step(game, dt);
  for (const e of game.events.splice(0)) handle(e);
  if (!demo) streak();
  if (wait > 0 && (wait -= real) <= 0) { const won = game.phase === 'won'; endScreen(won); game = backdropGame(); view.clear(); }
  soundtrack(real);
  // The inside of a bend, where a sprinkler reaches the most road.
  const suggest = !demo && shift?.id === 't1' && game.lot === 0 && !game.yards.some((y) => y.gear) ? 4 : null;
  view.draw(game, dt, { selected: demo ? null : selected, ghost, demo, suggest });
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
firstTime('tower');

// For the browser test and for poking at in the console.
window.towerGame = { get game() { return game; }, view, tick, startShift, SHIFTS, closure, choose, legend };
