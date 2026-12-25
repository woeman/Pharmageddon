// Runs Exact Change in the page: input, screens and the frame loop.
import { openBusiness } from '../../shared/economy.js';
import { heroStage } from '../../shared/progress.js';
import { modeLinks, payLine, townLink } from '../../shared/modes.js';
import { firstTime, howToButton } from '../../shared/howto.js';
import { loadWorld } from '../../shared/world.js';
import { sound } from '../../shared/sound.js';
import { EPIC_SOUNDS, createLegend, feel, impact } from '../../shared/epic.js';
import { offerInstall } from '../../shared/install.js';
import { createNight, step, act, context, throwCoin, putCoin, takeBack, stopCounting, leaveNote, countForMe, canPay, listDone, marks, pay, legend as strike } from './sim.js';
import { NIGHTS, MEET, LOOKS, STAFFROOM, COINS, LOUD, CHANGE, RULES, FOLK, money, lateNight } from './config.js';
import { openProgress } from './progress.js';
import { createView, drawCoin } from './view.js';

const $ = (id) => document.getElementById(id);
const panel = $('panel'), canvas = $('street'), pocket = $('pocket'), counter = $('counter');
let storage = null;
try { storage = window.localStorage; } catch { /* blocked: play unsaved */ }

const business = openBusiness(storage);
const progress = openProgress(storage);
const world = await loadWorld();
const mode = world.mode('stealth');
const zombieLines = world.lines.zombie;
const view = createView(canvas, { look: heroStage(storage), curedLine: (t) => (t === 'intern' ? 'You validated my parking.' : world.curedLine(t)), groan: () => zombieLines[Math.floor(Math.random() * zombieLines.length)] });
const called = (type) => ({ intern: 'Bao', camera: 'Security camera', ibis: 'Bin chicken' })[type] ?? world.zombieName(type);

const CALM = 'stealth-calm', FRANTIC = 'stealth-frantic';
const GROANS = ['groan-1', 'groan-2', 'groan-3', 'groan-hungry'];
sound.names = ['stealth-coin', 'stealth-pay', 'stealth-spotted', 'stealth-step-wet', 'stealth-alarm', 'squawk', 'dose', 'cure', 'buy', 'raid', ...GROANS, 'sting-cured', 'sting-wave-clear', 'sting-game-over', CALM, FRANTIC, ...EPIC_SOUNDS];

let game = null, index = 0, paused = false, live = false, tense = 0, over = 0, touchy = matchMedia('(pointer: coarse)').matches;
let row = 0; // people cured in a row, over any number of nights, until somebody grabs him
const legend = createLegend({
  id: 'stealth', worth: 1 / 8, line: 'I was never here.',
  image: () => new URL(`../../../assets/stealth/poster-${heroStage(storage)}.webp`, import.meta.url),
  live: () => playing() && !game.counting && game.folk.some((z) => z.type !== 'camera' && z.state !== 'cured'),
  strike: () => strike(game),
});
const planFor = (i) => NIGHTS[i] ?? lateNight(i - NIGHTS.length);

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
function hide() { panel.innerHTML = ''; panel.className = ''; }
const soundLabel = () => (sound.muted ? 'Sound is off' : 'Sound is on');
function toggleSound() { sound.muted = !sound.muted; $('sound').textContent = soundLabel(); }
function indoors() { live = false; $('hud').hidden = pocket.hidden = counter.hidden = true; $('banner').classList.remove('on'); $('hint').classList.remove('on'); disarm(); letGo(); }

function titleScreen() {
  indoors();
  const begun = Boolean(progress.night('n1'));
  show(`<div class="title look-${heroStage(storage)}"><div class="card">
    <h1>Pharmageddon</h1>
    <h2>${mode.name}</h2>
    <p>The plaza is shut, the staff are zombies, and the pharmacies are out of cotton balls. He will be in and out before anyone sees him. He will also be leaving the right money.</p>
    <button class="go" id="start">${begun ? 'Go back in' : 'Slip inside'}</button>
    ${modeLinks('stealth')}
  </div></div>`, { start: begun ? nightsScreen : () => introScreen(0) }, false);
  offerInstall($('start').parentElement);
}

const MARKS = { exact: 'Paid in full, to the cent', unseen: 'Never seen', everyone: 'Everybody cured' };
const badges = (m) => `<span class="badges" role="img" aria-label="${Object.keys(MARKS).filter((k) => m?.[k]).length} of 3 marks">${Object.keys(MARKS).map((k) => `<i class="${m?.[k] ? 'on' : ''}"></i>`).join('')}</span>`;

function nightsScreen() {
  indoors();
  const done = NIGHTS.every((n) => progress.night(n.id));
  show(`<div class="card">
    <h2>Pick a night</h2>
    <p>Three gold coins each: pay to the cent, never be seen, and cure everybody.</p>
    <div class="nights">${NIGHTS.map((n, i) => `<button class="night" id="night-${i}" ${progress.open(NIGHTS, i) ? '' : 'disabled'}><em>${i + 1}</em><span>${n.title}<small>${n.place}</small></span>${badges(progress.night(n.id))}</button>`).join('')}
    <button class="night" id="late" ${done ? '' : 'disabled'}><em>+</em><span>Late night shopping<small>${progress.late ? `Best: night ${progress.late}` : 'After night 10. It never ends.'}</small></span></button></div>
    <button class="go" id="staff">Staff room, $${business.cash} to spend</button>
    <button class="go quiet" id="home">Back to the title</button>
  </div>`, { ...Object.fromEntries(NIGHTS.map((_, i) => [`night-${i}`, () => introScreen(i)])), late: () => introScreen(NIGHTS.length + progress.late), staff: staffScreen, home: titleScreen });
}

function staffScreen() {
  const wares = Object.entries(STAFFROOM).map(([key, u]) => {
    const have = progress.gear[key] ?? 0, cost = u.cost[have], full = have >= u.max;
    return `<button class="ware" id="buy-${key}" ${full || cost > business.cash ? 'disabled' : ''}><b>${u.name}</b><span>${u.blurb}</span><em>${full ? 'All bought' : `$${cost}`}${u.max > 1 ? ` (${have}/${u.max})` : ''}</em></button>`;
  }).join('');
  show(`<div class="card">
    <h2>The staff room</h2>
    <p>The business has <span class="cash">$${business.cash}</span>. Whatever you buy here stays bought.</p>
    <div class="wares">${wares}</div>
    <button class="go" id="back">Back to the nights</button>
  </div>`, { back: nightsScreen, ...Object.fromEntries(Object.entries(STAFFROOM).map(([key, u]) => [`buy-${key}`, () => { if (business.spend(u.cost[progress.gear[key] ?? 0])) { progress.buy(key); sound.play('buy'); staffScreen(); } }])) });
}

function castOf(plan) { const cast = [...new Set(plan.folk.map((z) => z.type))]; if (plan.map.some((r) => r.includes('*'))) cast.push('ibis'); return cast; }
function introScreen(i) {
  indoors();
  index = i;
  const plan = planFor(i), fresh = castOf(plan).filter((t) => !progress.met(t)).slice(0, 2);
  const line = (!touchy && plan.keysTip) || plan.tip || `“${world.lines.hero[i % world.lines.hero.length]}”`;
  show(`<div class="card">
    <h2>${i < NIGHTS.length ? `${i + 1}. ` : ''}${plan.title}</h2>
    <p>${line}</p>
    <ul class="needs">${plan.needs.map((n) => `<li>${n}</li>`).join('')}</ul>
    ${fresh.map((t) => `<div class="meet"><img src="assets/stealth/meet-${t}.webp" alt=""><div><b>${called(t)}</b><p>${MEET[t]}</p></div></div>`).join('')}
    <button class="go" id="go">Slip inside</button>
    <button class="go quiet" id="nights">All nights</button>
  </div>`, { go: () => { fresh.forEach(progress.meet); startNight(i); }, nights: nightsScreen });
}

let starting = false;
async function startNight(i) {
  if (starting) return;
  starting = true;
  const plan = planFor(i), button = $('go') ?? $('next');
  if (button) button.textContent = 'Picking the lock';
  view.setLook(heroStage(storage));
  try { await view.loadFor(plan); } catch { starting = false; if (button) button.textContent = 'That didn\'t load. Try again'; return; }
  starting = false; index = i; paused = false; over = 0; tense = 0; hints.clear();
  game = createNight(plan, { gear: progress.gear, perks: business.perks(), bao: progress.bao });
  hide();
  legend.fresh();
  $('hud').hidden = pocket.hidden = false;
  live = true;
  for (const k of Object.keys(shown)) delete shown[k];
  layout();
  view.reset(game);
  hud();
  banner(plan.title);
  if (i === 0) hint(touchy ? 'Drag anywhere to move. Head for the teal glow.' : 'Arrow keys or WASD to walk, Shift to sneak. Head for the teal glow.', 7);
  if (i === 1) hint(touchy ? 'Tap a coin below, then tap the floor to throw it.' : 'Press a coin\'s number, then click where to throw it. Enter throws it straight ahead.', 7);
}

/** Put the night on the books, once, however it ended. */
let settled = null;
function settle() {
  if (!game || settled === game) return false;
  settled = game;
  legend.save();
  const won = game.phase === 'won', total = pay(game);
  if (won && index < NIGHTS.length) progress.clear(planFor(index).id, marks(game));
  if (won && index >= NIGHTS.length) progress.late = index - NIGHTS.length + 1;
  if (game.hired && !progress.bao) progress.hireBao();
  // Walking straight in and out isn't a day's work.
  return (game.cures || total) ? business.bank('stealth', { cash: total, cures: game.cures, takings: total }) : false;
}
addEventListener('pagehide', () => { if (live) settle(); });
// The Back button can bring back a night that is already on the books.
addEventListener('pageshow', (e) => { if (e.persisted && live && settled === game) location.reload(); });

function endScreen(won) {
  const plan = planFor(index), done = game, m = marks(game), total = pay(game), late = index >= NIGHTS.length, last = index === NIGHTS.length - 1;
  const first = won && !late && !progress.night(plan.id), hired = game.hired && !progress.bao;
  const before = heroStage(storage), record = settle(), look = heroStage(storage);
  const bao = world.interns.find((p) => p.name === 'Bao'), notes = done.supplies.filter((s) => s.iou).length;
  indoors();
  show(`<div class="card">
    <h2>${won ? (last ? 'The Centre Manager has been managed' : 'In, out, and paid for') : 'Escorted from the premises'}</h2>
    <p>${won ? (last ? `The pharmacist: “${world.lines.hero_win[0]}”` : notes ? 'He left a note. He will not sleep until it is settled.' : m.unseen ? 'Nobody saw a thing. The till is up by exactly the right amount.' : 'He was seen, briefly, looking magnificent.') : 'They kept the basket. He has been asked to reflect on his behaviour.'}</p>
    ${hired ? `<div class="meet"><img src="assets/stealth/meet-intern-cured.webp" alt=""><div><b>Bao, ${bao.age}, joins</b><p>One more dose here every night. Smitten by: ${bao.smitten_by.toLowerCase()}.</p></div></div>` : ''}
    ${won ? `<ul class="earned">${Object.entries(MARKS).map(([k, t]) => `<li class="${m[k] ? 'on' : ''}"><i></i>${t}${m[k] ? `, +${RULES.mark * 100}%` : ''}</li>`).join('')}</ul>` : ''}
    <dl>
      <dt>Zombies cured</dt><dd>${done.cures}/${done.total}</dd>
      <dt>Supplies paid for</dt><dd>${done.supplies.filter((s) => s.paid && !s.iou).length}/${done.supplies.length}</dd>
      <dt>Banked for the business${record ? ', a record' : ''}</dt><dd>$${total}</dd>
    </dl>
    ${last && first ? '<p>Late night shopping is open. New lists, quicker staff, no end to it.</p>' : ''}
    ${look > before ? `<div class="meet look"><img src="assets/stealth/poster-${look}.webp" alt=""><div><b>${LOOKS[look].name}</b><p>${LOOKS[look].line}</p></div></div>` : ''}
    ${payLine(business, 'stealth')}
    <button class="go" id="next">${won ? (last ? 'Late night shopping' : 'Next night') : 'Try that again'}</button>
    <button class="go quiet" id="nights">All nights, and the staff room</button>
    ${townLink()}
  </div>`, { next: () => (won ? introScreen(index + 1) : startNight(index)), nights: nightsScreen });
}

function pause() {
  if (paused || !live || !panel.matches(':empty')) return;
  paused = true; letGo();
  sound.hush();
  show(`<div class="card">
    <h2>Behind a pot plant</h2>
    <p>“${world.pick('speaker')}”</p>
    <button class="go" id="resume">Carry on</button>
    ${howToButton('stealth')}
    <button class="go quiet" id="sound">${soundLabel()}</button>
    ${feel.button()}
    <button class="go quiet" id="again">Start this night again</button>
    <button class="go quiet" id="quit">Leave the plaza</button>
  </div>`, { resume, sound: toggleSound, feel: feel.toggle, again: () => { settle(); paused = false; startNight(index); }, quit: () => { settle(); paused = false; nightsScreen(); } });
}
function resume() { paused = false; sound.unlock(); hide(); }

// ---- Moving about -----------------------------------------------------------------
let drag = null, aimer = null, armed = null; // the pointer that walks, the one that aims, and the coin in his hand
function letGo() { keys.clear(); drag = aimer = null; view.stick = null; }
const keys = new Set(), playing = () => live && !paused && !legend.busy && game?.phase === 'sneaking' && panel.matches(':empty');
function arm(d) {
  if (!playing() || !game.purse.includes(d) || game.hero.posing) return;
  if (armed === d) { disarm(); return; }
  armed = d; game.aiming = true;
  view.aim = { d, range: RULES.throwRange + (progress.gear.arm ? 2 : 0), loud: LOUD[d], to: null };
  hint(touchy ? `${money(d)}. Tap where to throw it.` : `${money(d)}. Click where to throw it, or press Enter.`, 9);
  drawCoins(true);
}
function disarm() { armed = null; view.aim = null; if (game) game.aiming = false; $('hint').classList.remove('on'); if (live) drawCoins(true); }
function aimAt(e) {
  const p = view.spot(e.clientX, e.clientY), h = game.hero, d = Math.hypot(p.x - h.x, p.y - h.y), k = Math.min(1, view.aim.range / d);
  view.aim.to = { x: h.x + (p.x - h.x) * k, y: h.y + (p.y - h.y) * k };
}
canvas.addEventListener('pointerdown', (e) => {
  if (!playing() || e.button > 0) return;
  e.preventDefault(); sound.unlock(); touchy = e.pointerType !== 'mouse';
  if (armed ? aimer !== null : drag !== null) return;
  try { canvas.setPointerCapture(e.pointerId); } catch { /* already gone */ }
  // One thumb can keep walking while the other throws.
  if (armed) { aimer = e.pointerId; aimAt(e); } else { drag = e.pointerId; view.stick = { x: e.clientX, y: e.clientY, dx: 0, dy: 0, r: 58 }; }
});
canvas.addEventListener('pointermove', (e) => {
  if (!playing()) return;
  if (armed && (aimer === e.pointerId || (aimer === null && e.pointerType === 'mouse'))) { aimAt(e); return; }
  const s = view.stick; if (!s || e.pointerId !== drag) return;
  s.dx = (e.clientX - s.x) / s.r; s.dy = (e.clientY - s.y) / s.r;
  const far = Math.hypot(s.dx, s.dy); // the ring trails after a thumb that wanders
  if (far > 1.25) { s.x += s.dx * s.r * (1 - 1.25 / far); s.y += s.dy * s.r * (1 - 1.25 / far); s.dx *= 1.25 / far; s.dy *= 1.25 / far; }
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(type, (e) => {
  if (e.pointerId === drag) { drag = null; view.stick = null; }
  if (e.pointerId !== aimer) return;
  aimer = null;
  if (armed && type === 'pointerup' && playing()) { aimAt(e); throwCoin(game, armed, view.aim.to.x, view.aim.to.y); disarm(); }
});
addEventListener('contextmenu', (e) => { if (live) e.preventDefault(); });
/** A button that works at once under a second thumb. Phones only make clicks for the first. */
function press(b, run) {
  b.addEventListener('click', run);
  b.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false }); // so no click follows
  b.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') { touchy = true; run(); } });
}
press($('do'), () => { sound.unlock(); if (playing() && !game.counting) act(game); });
$('pause').addEventListener('click', pause);
const WAYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1] };
const keyOf = (e) => (e.key.length === 1 ? e.key.toLowerCase() : e.key);
addEventListener('keydown', (e) => {
  const k = keyOf(e), onButton = e.target.closest?.('button');
  if (e.ctrlKey || e.metaKey || e.altKey) return; // a Mac never says when a key held with Cmd is let go
  if (k === 'Shift') keys.add(k);
  if (legend.busy) return;
  if (k === 'Escape' && game?.counting && live) { stopCounting(game); return; }
  if (k === 'Escape' && armed) { disarm(); return; }
  if (k === 'Escape' || k === 'p') { if (!e.repeat) paused ? resume() : pause(); return; }
  if (!playing()) return;
  if (WAYS[k]) { e.preventDefault(); sound.unlock(); keys.add(k); }
  if (onButton && (k === ' ' || k === 'Enter')) return; // that presses the button
  if (k === ' ') { e.preventDefault(); sound.unlock(); if (!game.counting && !e.repeat) act(game); }
  // The number of a coin along the row. By key, as Shift turns 1 into something else.
  const n = /^(?:Digit|Numpad)([1-6])$/.exec(e.code)?.[1], d = n && !e.repeat && tally(game.purse)[n - 1]?.[0];
  if (d) { if (game.counting) { putCoin(game, d); drawCounter(true); } else arm(d); }
  if (k === 'Enter' && game.counting && !e.repeat) $('auto')?.click();
  if (k === 'Enter' && armed) { e.preventDefault(); const h = game.hero, to = view.aim.to ?? { x: h.x + Math.cos(h.face) * 4, y: h.y + Math.sin(h.face) * 4 }; throwCoin(game, armed, to.x, to.y); disarm(); }
});
addEventListener('keyup', (e) => keys.delete(keyOf(e)));
addEventListener('blur', () => { keys.clear(); pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
function heading() {
  if (view.stick) { const { dx, dy } = view.stick, m = Math.hypot(dx, dy); return m < 0.16 ? { x: 0, y: 0 } : { x: dx / Math.max(1, m), y: dy / Math.max(1, m) }; }
  let x = 0, y = 0;
  for (const k of keys) if (WAYS[k]) { x += WAYS[k][0]; y += WAYS[k][1]; }
  const m = Math.hypot(x, y) || 1, pace = keys.has('Shift') ? 0.45 : 1;
  return { x: (x / m) * pace, y: (y / m) * pace };
}

// ---- What the page shows --------------------------------------------------------------
const shown = {};
const put = (id, html) => { if (shown[id] !== html) { shown[id] = html; $(id).innerHTML = html; } };
function coinButton(d, n, { on = false, off = false, label = '' } = {}) {
  const b = document.createElement('button'), c = document.createElement('canvas');
  b.className = `coin${on ? ' on' : ''}`; b.disabled = off; b.setAttribute('aria-label', label || `${money(d)}${n > 1 ? `, ${n} of them` : ''}`);
  c.width = 108; c.height = 88; drawCoin(c.getContext('2d'), d, 54, 44, 38, 1);
  b.append(c); if (n > 1) { const t = document.createElement('b'); t.textContent = `×${n}`; b.append(t); }
  return b;
}
const tally = (list) => COINS.map((d) => [d, list.filter((c) => c === d).length]).filter(([, n]) => n);
function drawCoins(force = false) {
  const now = `${game.purse.join()}|${armed}`;
  if (!force && shown.coins === now) return;
  shown.coins = now;
  $('coins').replaceChildren(...tally(game.purse).map(([d, n]) => { const b = coinButton(d, n, { on: armed === d, label: `Throw ${money(d)}, ${n} left` }); press(b, () => { sound.unlock(); arm(d); }); return b; }));
}
function drawCounter(force = false) {
  const c = game.counting;
  if (!c) { if (!counter.hidden) { counter.hidden = true; pocket.hidden = !live; shown.counter = ''; } return; }
  const now = `${c.kind}|${game.purse.join()}|${c.down.join()}|${Boolean(c.auto)}`;
  if (!force && shown.counter === now) return;
  if (counter.hidden) { counter.hidden = false; pocket.hidden = true; letGo(); disarm(); }
  shown.counter = now;
  if (c.kind === 'change') {
    counter.innerHTML = '<h3>Change machine</h3><p>Which coin should it break up? It is not a quiet machine.</p><div class="purse"></div><div class="choices"><button id="step-back">Step back</button></div>';
    counter.querySelector('.purse').append(...tally(game.purse).map(([d, n]) => { const b = coinButton(d, n, { off: !CHANGE[d], label: `Break up ${money(d)}` }); b.addEventListener('click', () => { putCoin(game, d); drawCounter(); }); return b; }));
  } else {
    const down = c.down.reduce((a, b) => a + b, 0), short = !canPay(game);
    counter.innerHTML = `<h3><span>${c.s.name}</span><span>${money(c.s.price)}</span></h3>
      <div class="down"><span>${down ? `${money(c.s.price - down)} to go` : 'Exact money only'}</span></div>
      <p>${c.auto ? 'He is counting it out. The world is not waiting.' : short ? 'He is short. Cured customers drop coins, or he can leave a note.' : 'Tap coins to put them down. Time crawls while you count.'}</p>
      <div class="purse"></div>
      <div class="choices"><button id="step-back">Step back</button><button id="note">Leave an IOU</button><button class="main" id="auto" ${c.auto ? 'disabled' : ''}>Let him count</button></div>`;
    counter.querySelector('.down').prepend(...c.down.map((d, i) => { const b = coinButton(d, 1, { label: `Take back ${money(d)}`, off: Boolean(c.auto) }); b.addEventListener('click', () => { takeBack(game, i); drawCounter(); }); return b; }));
    counter.querySelector('.purse').append(...tally(game.purse).map(([d, n]) => { const b = coinButton(d, n, { off: Boolean(c.auto) || down + d > c.s.price, label: `Put down ${money(d)}` }); b.addEventListener('click', () => { putCoin(game, d); drawCounter(); }); return b; }));
    $('note').addEventListener('click', () => { leaveNote(game); drawCounter(); });
    $('auto').addEventListener('click', () => { if (!countForMe(game)) { counter.classList.remove('shake'); void counter.offsetWidth; counter.classList.add('shake'); hint('He hasn\'t the right coins for that.', 3); } drawCounter(true); });
  }
  $('step-back').addEventListener('click', () => { stopCounting(game); drawCounter(); });
}
function hud() {
  put('till', `$${game.takings}`);
  put('chances', Array.from({ length: game.maxComposure }, (_, i) => `<i class="${i < game.composure ? '' : 'gone'}"></i>`).join('') + '<i class="brace"></i>'.repeat(game.braces));
  $('chances').setAttribute('aria-label', `${game.composure} chances left`);
  put('list', listDone(game) ? '<li class="go">Get to the way out</li>' : game.supplies.map((s) => `<li class="${s.iou ? 'owed' : s.paid ? 'done' : ''}">${s.name}</li>`).join('') + (game.plan.mustCure && game.supplies.every((s) => s.paid) ? '<li class="go">Cure the Centre Manager</li>' : ''));
  const c = context(game), b = $('do');
  put('verb', c?.label ?? (game.hero.moving > RULES.sneak ? 'Loud' : 'Quiet'));
  if (c && !touchy && !game.counting) once('space', `Press space: ${c.label.toLowerCase()}.`);
  put('doses', '<i></i>'.repeat(Math.min(12, game.doses)));
  $('doses').setAttribute('aria-label', `${game.doses} doses left`);
  b.className = c ? (c.sure || c.kind === 'pay' ? 'sure' : 'ready') : ''; b.disabled = !c;
  drawCoins();
  drawCounter();
}
let bannerOff = 0, hintOff = 0;
const hints = new Set();
function banner(text, time = 1700) { $('banner').textContent = text; $('banner').classList.add('on'); clearTimeout(bannerOff); bannerOff = setTimeout(() => $('banner').classList.remove('on'), time); }
function hint(text, seconds = 5) { $('hint').textContent = text; $('hint').classList.add('on'); clearTimeout(hintOff); hintOff = setTimeout(() => $('hint').classList.remove('on'), seconds * 1000); }
/** Say something helpful the first time it matters tonight. */
function once(key, text) { if (index > 3 || hints.has(key)) return; hints.add(key); hint(text); }

function react(e) {
  if (e.type === 'cured') { legend.cure(); e.row = ++row; e.tier = impact.streak(row); }
  if (e.type === 'grabbed' || e.type === 'braced') row = 0;
  view.hear(e);
  if (e.type === 'noise') { if (e.kind === 'coin') sound.play('stealth-coin', { 5: 7, 10: 5, 20: 2, 50: -4, 100: 0, 200: 3 }[game.coins.findLast((c) => c.thrown)?.d] ?? 0); if (e.kind === 'squeak') sound.play('stealth-step-wet', Math.random() * 4); if (e.kind === 'machine') sound.play('buy', -5); }
  if (e.type === 'alarm') sound.play('stealth-alarm');
  if (e.type === 'camera') { sound.play('stealth-alarm', 5); banner('On camera'); }
  if (e.type === 'glimpse') once('glimpse', 'You are in the light. Get out of it before the ring fills.');
  if (e.type === 'spotted') { sound.play('stealth-spotted'); sound.play(GROANS[Math.floor(Math.random() * 4)]); once('run', 'Seen! Break the line of sight and keep going.'); }
  if (e.type === 'heard') once('heard', 'They heard that. Walking is noisy, and so is a pocket full of coins.');
  if (e.type === 'coin') sound.play('blister', 4);
  if (e.type === 'over') { counter.classList.remove('shake'); void counter.offsetWidth; counter.classList.add('shake'); }
  if (e.type === 'bagged') { sound.play('stealth-pay'); if (e.last) banner('Now get out'); else if (index === 0) once('next', 'Paid. One more to go, and lighter pockets are quieter.'); }
  if (e.type === 'picked') sound.play('sale', 5);
  if (e.type === 'cured') { sound.play('dose'); sound.play('cure', Math.min(12, game.cures * 2)); if (e.z.type === 'manager') { sound.play('sting-cured'); sound.play('epic-boss'); } }
  if (e.type === 'lost') sound.play('dose', -7);
  if (e.type === 'halfway') { sound.play('dose'); sound.play('stealth-spotted', 4); banner(`${e.left} to go`); }
  if (e.type === 'spat') { sound.play('dose', -5); once('spat', 'Face to face, they spit it out. It buys you two seconds.'); }
  if (e.type === 'grabbed' || e.type === 'braced') { sound.play('raid'); disarm(); once('grab', 'He straightened his collar. Run while they are dizzy.'); }
  if (e.type === 'pose') { sound.play(e.fooled ? 'sting-cured' : 'raid', e.fooled ? 5 : -4); hint(e.fooled ? 'Hold it. He is a mannequin.' : 'They watched him climb up. Nobody is fooled.', 3); }
  if (e.type === 'swoop') once('swoop', 'The bin chicken has seen your coin.');
  if (e.type === 'stolen' || e.type === 'shoo') sound.play('squawk');
  if (e.type === 'won') { over = 0.9; sound.play('sting-wave-clear'); banner('Gone'); }
  if (e.type === 'thrownOut') { over = 1.6; sound.play('sting-game-over'); banner('Caught'); }
  if (e.type === 'refill') hint('Out of doses. Someone has left one by the way out.', 5);
  if (e.type === 'dose') sound.play('sale', 7);
}

function layout() {
  const row = document.querySelector('#hud .row');
  view.insets.top = (row?.getBoundingClientRect().bottom || 56) + 6;
  view.insets.bottom = Math.min(150, innerHeight * 0.24);
  view.resize();
}
addEventListener('resize', layout);

let before = performance.now();
function frame(now) {
  let dt = Math.min(0.05, (now - before) / 1000); before = now;
  legend.update();
  if (live && !paused && game && !legend.busy) {
    const real = dt;
    dt = impact.time(dt);
    step(game, dt, playing() ? heading() : { x: 0, y: 0 });
    for (const e of game.events.splice(0)) react(e);
    tense = game.folk.some((z) => z.state === 'chase') ? 2.5 : Math.max(0, tense - real);
    hud();
    if (over > 0 && (over -= real) <= 0) { view.draw(dt); endScreen(game.phase === 'won'); }
  }
  if (live && view.ready && !legend.busy) view.draw(paused ? 0 : dt);
  sound.music(paused ? null : tense > 0 && live ? FRANTIC : CALM);
  requestAnimationFrame(frame);
}
titleScreen();
layout();
document.fonts?.load('400 20px Limelight').then(() => { if (view.ready && live) view.reset(game); }).catch(() => {});
requestAnimationFrame(frame);
firstTime('stealth');

/** For tests and screenshots. */
if (new URLSearchParams(location.search).has('debug')) window.exact = { get game() { return game; }, view, start: startNight, progress, business, FOLK, legend };
