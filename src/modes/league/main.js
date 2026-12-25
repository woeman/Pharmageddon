// Runs Locum League in the page: hiring, dragging, screens, music and the frame loop.
import { openBusiness } from '../../shared/economy.js';
import { heroStage } from '../../shared/progress.js';
import { modeLinks, payLine, townLink } from '../../shared/modes.js';
import { firstTime, howToButton } from '../../shared/howto.js';
import { loadWorld } from '../../shared/world.js';
import { sound } from '../../shared/sound.js';
import { EPIC_SOUNDS, STREAKS, createLegend, feel, impact } from '../../shared/epic.js';
import { offerInstall } from '../../shared/install.js';
import { BAR, BPM, HOME, W, H, RULES, MEDICINES, HABITS, STEPS, LOCUMS, CROWD, TRACKS, GRADES, PRIZES, CLOAKROOM, LOOKS, LAST_NIGHT } from './config.js';
import { beat, slam, legend as strike, canSlam, countHabits, readCrowd } from './sim.js';
import { startSeason, floorOf, couchOf, bands, locumsOn, trackOf, nightOf, rivalOf, hire, hireInto, waveOn, move, canHandOver, afterHandOver, handOver, sendHome, draftRival, tonight, settle, takePrize, birdLeft, isHome, cashUp, bestSpot } from './run.js';
import { openProgress } from './progress.js';
import { createView, hueOf } from './view.js';

const $ = (id) => document.getElementById(id);
const panel = $('panel'), canvas = $('floor'), info = $('info'), ghost = $('ghost');
let storage = null;
try { storage = window.localStorage; } catch { /* blocked: play unsaved */ }

const business = openBusiness(storage);
const progress = openProgress(storage);
if (progress.takeSoft() && storage?.getItem('pharmageddon.calm') === null) feel.calm = true;
const GROANS = ['groan-1', 'groan-2', 'groan-3', 'groan-hungry'];
sound.names = ['dose', 'cure', 'sale', 'buy', 'raid', 'shoo', 'pop', 'league-drop', 'league-hire', 'league-handover', 'league-tired', ...GROANS, 'sting-cured', 'sting-wave-clear', 'sting-game-over', 'league-calm', 'league-frantic', ...EPIC_SOUNDS];
const world = await loadWorld();
const mode = world.mode('autochess');
const view = createView(canvas, { look: heroStage(storage) });

let run = null;       // the season
let game = null;      // tonight, once the doors are open
let screen = 'title'; // title, plan, night or menu
let rivals = [];      // the other team, on a derby
let selected = null;  // a unit from the roster
let picked = null;    // a place in the queue
let giving = null;    // whoever is about to hand over
let drag = null;
let hover = null;     // the tile under a drag
let paused = false, fast = false, wait = 0, clock = 0, birdAt = Infinity;
let streak = 0, counted = 0; // cures since one of ours last needed a sit down, and how many have been cheered
const legend = createLegend({
  id: 'autochess', worth: 1 / 250, line: 'I only need one bar.',
  image: () => new URL(`../../../assets/league/poster-${heroStage(storage)}.webp`, import.meta.url),
  live: () => screen === 'night' && game.phase === 'night' && beats > 0 && !rest && !paused && panel.matches(':empty'),
  strike: () => { strike(game); drain(); score(); },
});
let bird = 0;         // tokens tonight's bin chicken left or took, counted at closing so a replayed night can't pay twice
let keys = false;     // playing by keyboard, so screens start on their main button

const heroName = 'The pharmacist';
const who = (u) => (u.hero ? { name: heroName, line: world.lines.hero[(run.night * 3) % world.lines.hero.length], medicine: 'pestle' } : LOCUMS[u.who]);
const medName = (id) => (id === 'pestle' ? 'Golden pestle' : world.medicines.find((m) => m.id === id).name);
const strip = (u) => (u.hero ? `hero-${view.look}` : `locum-${u.who}`);
const pic = (name, frame = 0, frames = 4) => `<i class="pic" style="background-image:url(assets/league/${name}.webp);background-position:${(frame / (frames - 1)) * 100}% 0${name.startsWith('hero') ? ';aspect-ratio:210/275' : ''}"></i>`;
const stars = (n) => (n > 1 ? `<span class="stars">★${n}</span>` : '');
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const nameOf = (type) => (type === 'intern' ? 'Someone in a lanyard' : world.zombieName(type));
const rival = () => world.battler.rivals.find((r) => r.id === rivalOf(run));

// ---- Screens ----------------------------------------------------------------
let settling = 0;
function show(html, actions = {}, dim = true) {
  panel.className = `${dim ? 'dim ' : ''}settling`;
  panel.innerHTML = html;
  // A tap meant for the floor shouldn't press whatever just appeared under it.
  clearTimeout(settling); settling = setTimeout(() => panel.classList.remove('settling'), 300);
  for (const [id, go] of Object.entries(actions)) $(id)?.addEventListener('click', () => { sound.unlock(); go(); });
  if (keys) panel.querySelector('.go:not(:disabled), .choice:not(:disabled)')?.focus();
  panel.scrollTop = 0;
  info.hidden = true;
}
function hide() { panel.innerHTML = ''; panel.className = ''; }
const soundLabel = () => (sound.muted ? 'Sound is off' : 'Sound is on');
function menus() { screen = 'menu'; game = null; $('hud').hidden = $('tray').hidden = $('show').hidden = true; info.hidden = true; $('banner').classList.remove('on'); view.clear(); layout(); }

function titleScreen() {
  menus(); screen = 'title'; run = null;
  payIn();
  const saved = progress.season;
  show(`<div class="title look-${heroStage(storage)}"><div class="card">
    <h1>Locum League</h1>
    <h2>Pharmageddon</h2>
    <p>It's a pharmacist fight club, in a shut nightclub in the Valley. There is no fighting. Hire a team, stand them in the light, and cure the crowd on the beat.</p>
    ${saved ? `<button class="go" id="on">Back to night ${saved.night}</button>` : ''}
    <button class="go ${saved ? 'quiet' : ''}" id="start">${saved ? 'New season' : 'Join the league'}</button>
    ${progress.best(0) ? '<button class="go quiet" id="cloak">The cloakroom</button>' : ''}
    ${modeLinks('autochess')}
  </div></div>`, { on: resumeSeason, start: () => (progress.won(0) || saved ? gradeScreen() : newSeason(0)), cloak: cloakScreen }, false);
  offerInstall($('start').parentElement);
}

function gradeScreen() {
  const saved = progress.season;
  show(`<div class="card"><h2>Which grade?</h2>
    ${saved ? '<p>This ends the season you\'re on. The business already has its money.</p>' : ''}
    <div class="pick">${GRADES.map((g, i) => `<button class="choice" id="grade-${i}" ${progress.open(i) ? '' : 'disabled'}><i class="big">${['🥉', '🥈', '🥇'][i]}</i><b>${g.name}</b><span>${progress.open(i) ? g.blurb : `Win ${GRADES[i - 1].name} first.`}</span><em>${progress.won(i) ? 'Won' : progress.best(i) ? `Night ${progress.best(i)}` : ''}</em></button>`).join('')}</div>
    <button class="go quiet" id="back">Never mind</button></div>`, { back: titleScreen, ...Object.fromEntries(GRADES.map((_, i) => [`grade-${i}`, () => { if (saved) bankSeason(saved); newSeason(i); }])) });
}

function cloakScreen() {
  const wares = Object.entries(CLOAKROOM).map(([key, w]) => {
    const have = progress.cloakroom[key] ?? 0, cost = w.cost[have], full = have >= w.max;
    return `<button class="choice" id="buy-${key}" ${full || cost > business.cash ? 'disabled' : ''}><i class="big">${{ float: '🪙', couch: '🛋️', queue: '🪢', mortar: '🥣' }[key]}</i><b>${w.name}</b><span>${w.blurb}</span><em>${full ? 'Got it' : `$${cost}`}</em></button>`;
  }).join('');
  show(`<div class="card"><h2>The cloakroom</h2><p>The business has <b>$${business.cash}</b>. Whatever you buy here counts from your next season on.</p>
    <div class="pick">${wares}</div><button class="go" id="back">Back</button></div>`, { back: titleScreen,
    ...Object.fromEntries(Object.entries(CLOAKROOM).map(([key, w]) => [`buy-${key}`, () => { if (business.spend(w.cost[progress.cloakroom[key] ?? 0])) { progress.buy(key); sound.play('buy'); cloakScreen(); } }])) });
}

function newSeason(grade) {
  run = startSeason({ grade, cloakroom: progress.cloakroom, tilly: progress.tilly, braces: business.perks().braces });
  progress.keep(run);
  legend.fresh();
  nightIntro();
}
function resumeSeason() { run = progress.season; if (run.offer) prizeScreen(); else nightIntro(); }

const crowdCount = () => { const count = {}; for (const t of readCrowd(nightOf(run).crowd)) if (t !== 'intern' || !run.tilly) count[t] = (count[t] ?? 0) + 1; return count; };
function nightIntro() {
  menus();
  const n = nightOf(run), track = TRACKS[trackOf(run)], count = crowdCount(), fresh = Object.keys(count).filter((t) => !progress.season?.seen?.includes(t)), r = rival();
  run.seen = [...new Set([...(run.seen ?? []), ...fresh])];
  const meet = fresh[0];
  show(`<div class="card">
    <h2>${n.derby ? `${n.name}: ${r.shop}` : n.name}</h2>
    <p>Night ${run.night}${run.night > LAST_NIGHT ? ', after hours' : ` of ${LAST_NIGHT}`}, ${GRADES[run.grade].name}. The DJ is playing “${track.name}”.</p>
    ${n.derby ? `<p class="quote">${r.name}: “${r.lines.challenge}”</p><p>Their team takes the far side. Whoever gives the last dose gets the customer. <b>Cure at least as many as they do.</b></p>` : ''}
    <div class="crowd">${Object.entries(count).map(([t, c]) => `<div title="${nameOf(t)}">${pic(`crowd-${t}`, 0)}<b>${c}</b></div>`).join('')}</div>
    ${meet ? `<p><b>${nameOf(meet)}.</b> ${CROWD[meet].does}${fresh[1] ? ` <b>${nameOf(fresh[1])}.</b> ${CROWD[fresh[1]].does}` : ''}</p>` : `<p class="quote">“${world.pick('speaker')}”</p>`}
    <button class="go" id="go">Pick the team</button>
    <button class="go quiet" id="home">Leave for now</button>
  </div>`, { go: planNight, home: titleScreen });
}

function planNight() {
  hide(); screen = 'plan'; game = null; wait = 0; bird = 0; birdAt = Infinity; view.clear();
  rivals = nightOf(run).derby ? draftRival(run).map((u, i) => ({ ...u, id: `r${i}`, side: 1 })) : [];
  clearPicks();
  $('hud').hidden = $('tray').hidden = false; $('show').hidden = true;
  progress.keep(run);
  refresh(); layout();
}

function prizeScreen() {
  menus();
  show(`<div class="card"><h2>Door prize</h2><p>Pick one. It's yours for the rest of the season.</p>
    <div class="pick">${run.offer.map((p) => `<button class="choice" id="prize-${p}"><i class="big">${PRIZES[p].icon}</i><b>${PRIZES[p].name}</b><span>${PRIZES[p].does}</span></button>`).join('')}</div></div>`,
  Object.fromEntries(run.offer.map((p) => [`prize-${p}`, () => { if (takePrize(run, p)) { sound.play('buy'); progress.keep(run); nightIntro(); } }])));
}

/** Everything that happened, then on to the next night. */
function nightOver() {
  legend.save();
  const night = run.night, n = nightOf(run), r = rival(), res = game.result, stars_ = [...game.units].filter((u) => u.side === 0).sort((a, b) => b.gave - a.gave)[0];
  if (res.joined) progress.hireTilly();
  run.tokens += bird; bird = 0;
  const earned = settle(run, res), over = run.over, won = run.won && night === LAST_NIGHT;
  if (run.offer || !over) progress.keep(run);
  menus();
  if (!over) progress.score(run.grade, won ? LAST_NIGHT : run.night - 1, won);
  if (over) { seasonOver(false, res); return; }
  sound.play(res.lost ? 'raid' : 'sting-wave-clear');
  const headline = won ? 'He took a bow' : n.derby ? (res.us === res.them ? 'Dead heat' : res.won ? `Bad luck, ${r.name.split(' ')[0]}` : `${r.shop} wins`) : res.boss === false ? 'He\'s doing an encore' : res.clean ? 'Everybody\'s cured' : res.why === 'tired' ? 'Everyone\'s on break' : 'Lights up. Go home.';
  show(`<div class="card"><h2>${headline}</h2>
    ${n.derby ? `<p>You cured ${res.us}. They cured ${res.them}.</p><p class="quote">${r.name}: “${res.won ? r.lines.lose : r.lines.win}”</p>` : `<p>${res.boss === false ? 'The Headliner is still going, so he plays again tomorrow.' : res.clean ? `${plural(res.us, 'zombie')} cured, and nobody left on the floor.` : `${res.us} cured. ${plural(res.left, 'zombie')} still looking for brunch.`}</p>`}
    <ul class="sum"><li class="good">+${earned.pay} tokens</li>${earned.clean ? `<li class="good">+${earned.clean} for a clean floor</li>` : ''}${earned.hustle ? `<li class="good">+${earned.hustle} from candles</li>` : ''}${res.lost ? `<li class="bad">−${res.lost} off the licence</li>` : '<li class="good">Licence is safe</li>'}</ul>
    ${res.joined ? `<div class="reveal"><div class="face">${pic('locum-tilly', 3)}</div><div><b>Tilly joins</b><p>23, intern. Smitten by: ${world.interns.find((i) => i.name === 'Tilly').smitten_by.replace(/^How /, 'how ').replace(/^He /, 'he ')}. She can turn up in the queue from now on.</p></div></div>` : `<div class="reveal"><div class="face">${pic(strip(stars_), stars_.hero ? 0 : 3)}</div><div><b>Best on ground: ${stars_.hero ? 'him' : who(stars_).name}</b><p>${stars_.hero ? 'He didn\'t mention it. He stood near the scoreboard for a while.' : who(stars_).line}</p></div></div>`}
    <button class="go" id="next">${won ? 'See the season out' : run.offer ? 'Pick a prize' : 'Next night'}</button></div>`,
  { next: () => (won ? seasonOver(true, res) : run.offer ? prizeScreen() : nightIntro()) });
}

/** Leaving mid-season: the business gets what's been taken so far. */
function payIn() {
  const s = progress.season, due = s && cashUp(s);
  if (!due?.cures && !due?.cash) return;
  progress.keep(s);
  business.bank('autochess', { ...due, takings: due.cash });
}
function bankSeason(s) {
  const due = cashUp(s);
  progress.keep(null);
  return due !== null && business.bank('autochess', { ...due, takings: s.till });
}
function seasonOver(won) {
  menus();
  const done = run, before = heroStage(storage), nights = won ? LAST_NIGHT : done.night - 1;
  const card = (record, look) => `<div class="card"><h2>${won ? `${GRADES[done.grade].name} premiers` : done.night > LAST_NIGHT ? 'Last one out' : 'The licence is gone'}</h2>
    <p>${won ? `The pharmacist: “${world.lines.hero_win[0]}”` : world.pick('game_over')}</p>
    <dl><dt>Nights survived</dt><dd>${nights}</dd><dt>Zombies cured</dt><dd>${done.cures}</dd><dt>Derbies won</dt><dd>${done.derbies}</dd><dt>${won ? 'In the till' : 'Banked for the business'}${record ? ', a record' : ''}</dt><dd>$${done.till}</dd></dl>`;
  sound.play(won ? 'sting-cured' : 'sting-game-over');
  if (won) {
    // The season can carry on after hours, so the money waits until it really ends.
    show(`${card(false)}${done.grade + 1 < GRADES.length ? `<p>${GRADES[done.grade + 1].name} is open now.</p>` : '<p>There is no higher grade. The mascot has left the state.</p>'}
      <button class="go" id="bank">Finish the season</button><button class="go quiet" id="more">Keep going, after hours</button></div>`,
    { bank: () => finish(true), more: () => (run.offer ? prizeScreen() : nightIntro()) });
  } else finish(false);
  function finish(afterWin) {
    const record = bankSeason(done), look = heroStage(storage); view.look = look;
    show(`${card(record)}${payLine(business, 'autochess')}
      ${look > before ? `<div class="reveal"><div class="face">${pic(`hero-${look}`)}</div><div><b>${LOOKS[look].name}</b><p>${LOOKS[look].line}</p></div></div>` : ''}
      <button class="go" id="again">New season</button><button class="go quiet" id="cloak">The cloakroom</button><button class="go quiet" id="home">Title</button>${townLink()}</div>`,
    { again: () => (progress.won(0) ? gradeScreen() : newSeason(0)), cloak: cloakScreen, home: titleScreen });
    if (afterWin) sound.play('sale');
  }
}

function pause() {
  if (paused || !panel.matches(':empty') || (screen !== 'plan' && screen !== 'night')) return;
  paused = true; endDrag();
  sound.hush();
  show(`<div class="card"><h2>Smoke machine break</h2><p class="quote">“${world.pick('speaker')}”</p>
    <button class="go" id="resume">Back to it</button>
    ${howToButton('autochess')}
    <button class="go quiet" id="sound">${soundLabel()}</button>
    ${feel.button()}
    ${screen === 'night' ? '<p>If you leave now, tonight starts again from the queue.</p>' : ''}
    <button class="go quiet" id="quit">Leave, and keep my season</button></div>`, {
    resume, sound: () => { sound.muted = !sound.muted; $('sound').textContent = soundLabel(); },
    feel: feel.toggle,
    quit: () => { paused = false; titleScreen(); },
  });
}
function resume() { paused = false; sound.unlock(); hide(); if (screen === 'plan') card(); }

// ---- Planning -------------------------------------------------------------------
function clearPicks() { selected = null; picked = null; giving = null; endDrag(); info.hidden = true; }
let tipHold = 0;
function say(html, ms = 0) { $('tip').innerHTML = html; clearTimeout(tipHold); tipHold = ms ? setTimeout(coach, ms) : 0; }
/** One line on what to do next. */
function coach() {
  tipHold = 0;
  if (screen !== 'plan') return;
  const on = locumsOn(run), max = bands(run), sat = couchOf(run).length, first = run.night <= 2 && !progress.best(0);
  let text = `${on} of ${plural(max, 'wristband')} used`;
  if (giving) text = `<b>Tap who learns from ${who(giving).name}</b>`;
  else if (on < max && sat) text = `<b>Room on the floor.</b> Drag someone off the couch.`;
  else if (first && on === 0) text = '<b>Hire from the queue.</b> The front is cheapest. Tap someone, or drag them to the floor.';
  else if (first && on < max && run.tokens) text = `${text}. <b>Dots show how often a tile lights up.</b> Lit locums work twice as fast.`;
  else if (on < max && run.tokens) text = `${text}. Room for ${max - on} more.`;
  else if (run.night === 2 && first) text = '<b>Floor full?</b> Drag one locum onto another to hand over their notes. One goes home, the other levels up.';
  else if (run.tokens >= 3 && on >= max) text = `${text}. Spend spare tokens on handovers.`;
  $('tip').innerHTML = text;
}

function refresh() {
  const n = nightOf(run), counts = countHabits(floorOf(run));
  $('night').innerHTML = `<b>${n.derby ? `${n.name} v ${rival().shop.split(',')[0]}` : n.name}</b><small>Night ${run.night} ♫ ${TRACKS[trackOf(run)].name}</small>`;
  hudNumbers();
  if (screen !== 'plan') return;
  $('habits').innerHTML = Object.entries(counts).sort((a, b) => b[1].n - a[1].n).map(([h, c]) => `<button class="habit ${c.step ? 'on' : ''}" data-habit="${h}">${HABITS[h].icon} ${HABITS[h].name} <em>${c.step === STEPS.length ? c.n : `${c.n}/${STEPS[c.step]}`}</em></button>`).join('');
  $('couch').innerHTML = Array.from({ length: run.seats }, (_, i) => { const u = couchOf(run).find((q) => q.seat === i); return u ? `<button class="seat full ${selected === u ? 'picked' : ''}" data-seat="${i}" aria-label="${who(u).name}, on the couch">${pic(strip(u), 0)}${stars(u.level)}</button>` : `<button class="seat" data-seat="${i}" aria-label="Empty seat">Couch</button>`; }).join('');
  $('queue').style.setProperty('--n', run.queue.length);
  $('queue').innerHTML = run.queue.map((id, i) => {
    const l = LOCUMS[id], price = RULES.prices[i], pair = counts[l.habit] && STEPS.includes(counts[l.habit].n + 1);
    return `<button class="person ${price > run.tokens ? 'poor' : ''} ${picked === i ? 'picked' : ''} ${pair ? 'pair' : ''}" data-queue="${i}" style="--hue:${hueOf(l.medicine)}" aria-label="${l.name}, ${medName(l.medicine)}, ${HABITS[l.habit].name}, ${plural(price, 'token')}">${pic(`locum-${id}`)}<span class="hab">${HABITS[l.habit].icon}</span><span class="tok">${price}</span><span class="name">${l.name}</span></button>`;
  }).join('');
  $('wave').disabled = run.tokens < RULES.wave;
  $('open').disabled = false;
  if (!tipHold) coach();
}
function hudNumbers() {
  $('tokens').lastElementChild.textContent = run.tokens + bird;
  const lic = $('licence'); lic.style.setProperty('--cols', Math.ceil(run.fullLicence / 2));
  lic.innerHTML = Array.from({ length: run.fullLicence }, (_, i) => `<i class="${i < run.licence ? '' : 'gone'}"></i>`).join('');
  lic.setAttribute('aria-label', `Licence: ${run.licence} of ${run.fullLicence}`);
}

const habitLine = (h, counts, extra = 0) => { const c = counts[h] ?? { n: 0, step: 0 }, n = c.n + extra, step = STEPS.filter((s) => n >= s).length; return `<div>${HABITS[h].icon} <b>${HABITS[h].name}</b> ${step ? HABITS[h].says(HABITS[h].at[step - 1]) : `Needs ${STEPS[0] - n} more on the floor. ${HABITS[h].says(HABITS[h].at[0])}`}</div>`; };

/** Who is picked, across the top of the floor. */
function card() {
  if (screen !== 'plan' || !panel.matches(':empty')) { info.hidden = true; return; }
  const counts = countHabits(floorOf(run));
  if (picked !== null && run.queue[picked]) {
    const l = LOCUMS[run.queue[picked]], price = RULES.prices[picked], room = locumsOn(run) < bands(run) || couchOf(run).length < run.seats;
    fill({ face: pic(`locum-${run.queue[picked]}`), l, medicine: l.medicine, habs: habitLine(l.habit, counts, 1), hue: hueOf(l.medicine) },
      `<button class="go" id="do-hire" ${price > run.tokens || !room ? 'disabled' : ''}>${price > run.tokens ? 'Too dear' : room ? 'Hire' : 'No room'}<span class="tok">${price}</span></button>`, { 'do-hire': () => doHire(picked) });
    if (keys) $('do-hire').focus();
  } else if (selected) {
    const l = who(selected), giver = giving === selected;
    fill({ face: pic(strip(selected)), l, level: selected.level, medicine: selected.medicine, habs: selected.habits.map((h) => habitLine(h, counts, selected.seat !== undefined ? 1 : 0)).join(''), hue: hueOf(selected.medicine) },
      selected.hero || selected.side === 1 ? '' : `<button class="go quiet" id="do-give">${giver ? 'Never mind' : 'Hand over notes'}</button><button class="go quiet" id="do-home">Send home, <b>+${selected.level}</b></button>`,
      { 'do-give': () => { giving = giver ? null : selected; tipHold = 0; coach(); if (giving) info.hidden = true; else card(); }, 'do-home': () => { const u = selected; clearPicks(); sendHome(run, u); sound.play('sale'); say(`${who(u).name} left with a glowing reference.`, 2600); changed(); } });
  } else info.hidden = true;
}
function fill({ face, l, level = 1, medicine, habs, hue }, buttons, actions) {
  info.style.setProperty('--hue', hue);
  info.innerHTML = `<button class="x" id="do-close" aria-label="Close">✕</button><div class="top"><div class="face">${face}${stars(level)}</div><div><h3>${l.name}${l.age ? ` <small>${l.age}</small>` : ''}</h3><p class="line">${l.line}</p><p><span class="med">${medName(medicine)}.</span> ${MEDICINES[medicine].does}</p></div></div>${habs ? `<div class="habs">${habs}</div>` : ''}${buttons ? `<div class="btns">${buttons}</div>` : ''}`;
  info.hidden = false;
  for (const [id, go] of Object.entries({ ...actions, 'do-close': () => { clearPicks(); refresh(); } })) $(id)?.addEventListener('click', () => { sound.unlock(); go(); });
}
/** Ask before a handover, because it can't be taken back. */
function askHandOver(from, to, index = null) {
  const next = afterHandOver(from, to), a = who(from).name, b = who(to).name, gains = next.habits.filter((h) => !to.habits.includes(h)), price = index === null ? 0 : RULES.prices[index];
  info.style.setProperty('--hue', '#d4ff3a');
  info.innerHTML = `<div class="swap"><div class="face">${pic(strip(from))}${stars(from.level ?? 1)}</div><span>➜</span><div class="face">${pic(strip(to), 3)}${stars(next.level)}</div></div>
    <p><b>${a} hands over to ${b}.</b> ${a} goes home. ${b} goes up to level ${next.level}${gains.length ? ` and becomes ${gains.map((h) => `${HABITS[h].icon} ${HABITS[h].name}`).join(' and ')}` : ''}, and keeps ${medName(to.medicine)}.</p>
    <div class="btns"><button class="go" id="do-over" ${price > run.tokens ? 'disabled' : ''}>Hand over${price ? `<span class="tok">${price}</span>` : ''}</button>${index === null ? '<button class="go quiet" id="do-swap">Swap places</button>' : ''}<button class="go quiet" id="do-no">Cancel</button></div>`;
  info.hidden = false;
  if (keys) $('do-over').focus();
  const done = () => { clearPicks(); changed(); };
  $('do-over').addEventListener('click', () => { if (index === null ? handOver(run, from, to) : hireInto(run, index, to)) { sound.play('league-handover'); if (to.seat === undefined) view.pop(to.x, to.y - 0.4, `Level ${to.level}`, '#ffe14a', 20); } done(); });
  $('do-swap')?.addEventListener('click', () => { move(run, from, to.seat === undefined ? { x: to.x, y: to.y } : { seat: to.seat }); done(); });
  $('do-no').addEventListener('click', () => { clearPicks(); refresh(); });
}
function changed() { progress.keep(run); refresh(); }

function doHire(i, spot = null) {
  const price = RULES.prices[i], u = hire(run, i, spot);
  if (!u) { say(price > run.tokens ? '<b>Not enough tokens.</b> Whoever is further forward costs less.' : locumsOn(run) >= bands(run) && spot?.seat === undefined ? '<b>No wristbands left.</b> Try the couch, or a handover.' : '<b>No room there.</b>', 2600); sound.play('dose', -9); clearPicks(); refresh(); return; }
  sound.play('league-hire'); clearPicks(); selected = null; changed();
}
/** Put a person from the roster or the queue somewhere. */
function drop(from, spot) {
  const target = spot.seat !== undefined ? couchOf(run).find((u) => u.seat === spot.seat) : floorOf(run).find((u) => u.x === spot.x && u.y === spot.y);
  if (from.queue !== undefined) {
    if (!target) return doHire(from.queue, spot);
    const u = { who: run.queue[from.queue] };
    if (canHandOver(u, target)) { picked = null; return askHandOver(u, target, from.queue); }
    say(target.hero ? '<b>He already knows everything.</b> He says so himself.' : `<b>${who(target).name} can't learn any more.</b>`, 2600); clearPicks(); return refresh();
  }
  const unit = from.unit;
  if (target === unit) return undefined;
  if (target && canHandOver(unit, target)) return askHandOver(unit, target);
  if (move(run, unit, spot)) { sound.play('pop', -6); clearPicks(); return changed(); }
  say(unit.hero ? '<b>He doesn\'t sit.</b>' : spot.seat === undefined && !isHome(spot.x, spot.y) ? '<b>Your side is the three rows nearest you.</b>' : locumsOn(run) >= bands(run) ? '<b>No wristbands left.</b> Swap someone, or hand over their notes.' : '<b>Can\'t go there.</b>', 2600);
  clearPicks();
  return refresh();
}

/** What is under the pointer. */
function under(x, y) {
  const el = document.elementFromPoint(x, y);
  const seat = el?.closest?.('.seat'), person = el?.closest?.('.person');
  if (seat) { const i = Number(seat.dataset.seat); return { seat: i, unit: couchOf(run).find((u) => u.seat === i), el: seat }; }
  if (person) return { queue: Number(person.dataset.queue), el: person };
  if (el !== canvas) return {};
  // For a drop the tile counts. For a tap, so does whoever is drawn there.
  const unit = view.pickUnit([...floorOf(run), ...rivals], x, y), tile = view.pickTile(x, y);
  return { unit, tile };
}
function startDrag(e, from) {
  drag = { from, x: e.clientX, y: e.clientY, live: false, id: e.pointerId };
}
function endDrag() { drag = null; hover = null; ghost.hidden = true; for (const el of document.querySelectorAll('.drop')) el.classList.remove('drop'); }
addEventListener('pointerdown', (e) => {
  keys = false;
  if (e.button > 0 || paused || legend.busy || drag) return; // one finger at a time
  if (screen === 'night' && e.target === canvas) { if (view.onBird(e.clientX, e.clientY) && !view.bird.gone) { view.shooBird(); sound.play('shoo'); bird += birdLeft(run, true); hudNumbers(); } return; }
  if (screen !== 'plan' || !panel.matches(':empty')) return;
  sound.unlock();
  const t = under(e.clientX, e.clientY);
  if (e.target === canvas) e.preventDefault();
  if (t.queue !== undefined) startDrag(e, { queue: t.queue }); else if (t.unit && t.unit.side !== 1) startDrag(e, { unit: t.unit, seat: t.seat }); else if (t.unit || t.tile || t.seat !== undefined) startDrag(e, { ...t, still: true });
});
addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id || drag.from.still) return;
  if (!drag.live) {
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
    drag.live = true; info.hidden = true; giving = null; picked = null; selected = null;
    const name = drag.from.queue !== undefined ? `locum-${run.queue[drag.from.queue]}` : strip(drag.from.unit);
    ghost.style.backgroundImage = `url(assets/league/${name}.webp)`; ghost.style.aspectRatio = drag.from.unit?.hero ? '210/275' : '170/212'; ghost.hidden = false;
  }
  ghost.style.left = `${e.clientX}px`; ghost.style.top = `${e.clientY}px`;
  const t = under(e.clientX, e.clientY);
  for (const el of document.querySelectorAll('.drop')) if (el !== t.el) el.classList.remove('drop');
  if (t.seat !== undefined) t.el.classList.add('drop');
  hover = t.tile ? { ...t.tile, bad: !isHome(t.tile.x, t.tile.y) } : null;
});
addEventListener('pointerup', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag, t = under(e.clientX, e.clientY); endDrag();
  if (d.live) { if (t.seat !== undefined) drop(d.from, { seat: t.seat }); else if (t.tile) drop(d.from, t.tile); else refresh(); return; }
  tap(d.from);
});
addEventListener('pointercancel', () => { if (drag) { endDrag(); if (screen === 'plan') refresh(); } });
function tap(t) {
  if (giving) {
    const from = giving, to = t.unit; giving = null; tipHold = 0;
    if (to && to.side !== 1 && canHandOver(from, to)) { selected = null; askHandOver(from, to); } else { clearPicks(); refresh(); }
    return;
  }
  if (t.queue !== undefined) { if (picked === t.queue) { clearPicks(); refresh(); return; } clearPicks(); picked = t.queue; refresh(); card(); return; }
  if (t.unit) { const again = selected === t.unit; clearPicks(); if (!again) selected = t.unit; refresh(); card(); return; }
  const spot = t.seat !== undefined ? { seat: t.seat } : t.tile;
  if (picked !== null) drop({ queue: picked }, spot); else if (selected && selected.side !== 1) drop({ unit: selected }, spot); else { clearPicks(); refresh(); }
}
// Keyboards press buttons with a click that has no pointer behind it.
$('tray').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b || paused || screen !== 'plan') return;
  if (b.dataset.habit) { const counts = countHabits(floorOf(run)), h = b.dataset.habit; say(habitLine(h, counts).replace(/<\/?div>/g, ''), 4500); return; }
  if (e.detail === 0) { keys = true; if (b.dataset.queue !== undefined) tap({ queue: Number(b.dataset.queue) }); else if (b.dataset.seat !== undefined) { const i = Number(b.dataset.seat); tap({ seat: i, unit: couchOf(run).find((u) => u.seat === i) }); } }
});
$('wave').addEventListener('click', () => { if (screen !== 'plan') return; sound.unlock(); const gone = run.queue[0]; if (waveOn(run)) { clearPicks(); sound.play('shoo', -4); say(`${LOCUMS[gone].name} is off to get a kebab. Everyone moves up.`, 2400); changed(); } });
$('open').addEventListener('click', () => { if (screen !== 'plan') return; sound.unlock(); openNight(); });
$('pause').addEventListener('click', pause);
$('slam').addEventListener('click', () => { if (screen === 'night' && !paused && !legend.busy) slam(game); });
$('speed').addEventListener('click', (e) => { if (e.detail) $('speed').blur(); /* so space is still the pestle */ fast = !fast; $('speed').setAttribute('aria-pressed', fast); });

// ---- The night --------------------------------------------------------------------
function openNight() {
  clearPicks(); progress.keep(run);
  game = tonight(run, business.perks().charge); screen = 'night'; view.clear();
  $('tray').hidden = true; $('show').hidden = false;
  // Doors open on the next bar line, so the floor and the music agree.
  const m = sound.beat(); clock = m === null ? -4 : -(((BAR - (m % BAR)) % BAR) + (m % BAR > BAR - 2 ? BAR : 0));
  beats = 0; wait = 0; streak = counted = 0; rest = null; impact.clear();
  birdAt = run.night > 1 && run.night % 2 === 0 ? 14 + ((run.seed >>> 3) % 20) : Infinity;
  banner(game.derby ? `Against ${rival().shop}` : 'Doors!');
  score(); layout();
}
let beats = 0;
function score() {
  const [us, them] = game.cured, all = Math.max(1, game.total), left = Math.max(0, Math.ceil((game.lastBeat - game.beat) / BAR));
  $('score').innerHTML = game.derby ? `<span>You ${us}</span><div class="bar"><i style="width:${(us / all) * 100}%"></i><i style="width:${(them / all) * 100}%"></i></div><span>${them} them</span>` : `<span>Cured ${us} of ${all}</span><div class="bar"><i style="width:${(us / all) * 100}%"></i></div><span>${plural(left, 'bar')} left</span>`;
  const b = $('slam'), ready = canSlam(game), hero = game.units.find((u) => u.hero);
  b.disabled = !ready;
  b.firstElementChild.style.width = `${game.slams > 0 ? game.charge * 100 : 0}%`;
  b.lastElementChild.textContent = hero.tired ? 'He\'s having a tea' : game.beat < game.dropUntil || game.dropAsked ? 'Everybody!' : game.slams < 1 ? 'Done for tonight' : ready ? 'Drop the pestle!' : 'Pestle';
}
const lastPlayed = {};
/** Play a sound, but not on top of itself. */
function play(name, gap, pitch = 0) { const now = performance.now() / 1000; if (now - (lastPlayed[name] ?? -9) < gap) return; lastPlayed[name] = now; sound.play(name, pitch); }
function drain() {
  for (const e of game.events.splice(0)) handle(e);
  // Several cures can land on one beat, so look for the biggest step passed.
  const step = STREAKS.filter((n) => n > counted && n <= streak).at(-1);
  counted = streak;
  if (step) view.streak(step, impact.streak(step));
}
function handle(e) {
  if (e.type === 'cure' && e.unit.side === 0) { legend.cure(); streak++; }
  if (e.type === 'tired' && e.unit.side === 0) streak = counted = 0;
  view.react(e, game);
  switch (e.type) {
    case 'act': if (e.unit.side === 0) play('dose', 0.09, Math.random() * 4 - 2); break;
    case 'cure': play('cure', 0.06, Math.min(12, game.cured[0] / 2)); if (e.z.kind.boss) sound.play('epic-boss'); if (e.z.kind.joins) banner('Tilly\'s awake!'); else if (e.z.kind.boss) banner(`“${world.curedLine('headliner')}”`, 2600); break;
    case 'tired': if (e.unit.side === 0) sound.play('league-tired'); break;
    case 'drop': sound.play('league-drop'); banner(world.lines.hero[(run.night + game.slams) % world.lines.hero.length], 1900); break;
    case 'track': banner('He changed the track', 1300); refreshTrack(); break;
    case 'lastDrinks': banner('Last drinks', 1500); break;
    case 'over': wait = 1.7; break;
  }
}
function refreshTrack() { $('night').lastElementChild.textContent = `Night ${run.night} ♫ ${TRACKS[game.track].name}`; }

let bannerTimer = 0;
function banner(text, ms = 1500) { $('banner').textContent = text; $('banner').classList.toggle('long', text.length > 24); $('banner').classList.add('on'); clearTimeout(bannerTimer); bannerTimer = setTimeout(() => $('banner').classList.remove('on'), ms); }

addEventListener('keydown', (e) => {
  keys = true;
  if (e.key === 'Enter' && e.repeat) { e.preventDefault(); return; } // a held key shouldn't run through the screens
  if (legend.busy || e.ctrlKey || e.metaKey || e.altKey) return;
  const key = e.key.toLowerCase();
  if (key === 'escape' && screen === 'plan' && !info.hidden) { clearPicks(); refresh(); return; }
  if ((key === 'escape' || key === 'p') && !e.repeat) { if (paused) resume(); else pause(); return; }
  if (paused || !panel.matches(':empty')) return;
  if (screen === 'night') { if ((key === ' ' && !e.target.closest?.('button')) || key === 's') { e.preventDefault(); slam(game); } else if (key === 'f') $('speed').click(); else if (key === 'b' && view.bird && !view.bird.gone) { view.shooBird(); sound.play('shoo'); bird += birdLeft(run, true); hudNumbers(); } return; }
  if (screen !== 'plan' || e.repeat && !key.startsWith('arrow')) return;
  const n = Number(key);
  if (n >= 1 && n <= run.queue.length) tap({ queue: n - 1 });
  else if (key === 'h' && picked !== null) doHire(picked);
  else if (key === 'w') $('wave').click();
  else if (key === 'g') $('do-give')?.click();
  else if (key === 'enter' && giving && selected && !e.target.closest?.('button')) { e.preventDefault(); tap({ unit: selected }); }
  else if (key === 'o') openNight();
  else if (key.startsWith('arrow')) {
    e.preventDefault();
    const team = floorOf(run), [dx, dy] = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[key];
    if (giving) { // step through whoever could learn
      const others = run.units.filter((u) => canHandOver(giving, u)), i = others.indexOf(selected);
      if (!others.length) return;
      selected = others[(i + (dx + dy > 0 ? 1 : others.length - (i < 0 ? 0 : 1))) % others.length]; refresh(); say(`<b>${who(giving).name} to ${who(selected).name}?</b> Enter to see what they'd learn.`); return;
    }
    if (selected?.seat !== undefined) { // off the couch, to the best spot going
      const spot = bestSpot(run, selected);
      if (spot && move(run, selected, spot)) { sound.play('pop', -6); changed(); card(); } else say('<b>No wristbands left.</b> Send someone home, or hand over their notes.', 2600);
      return;
    }
    if (!selected || selected.seat !== undefined || selected.side === 1) { picked = null; selected = team[0]; refresh(); card(); return; }
    if (e.shiftKey) { const i = team.indexOf(selected); selected = team[(i + (dx + dy > 0 ? 1 : team.length - 1)) % team.length]; card(); return; }
    const spot = { x: selected.x + dx, y: selected.y + dy };
    if (isHome(spot.x, spot.y) && move(run, selected, spot)) { changed(); card(); }
  }
});
addEventListener('pagehide', payIn);
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
document.addEventListener('contextmenu', (e) => e.preventDefault());

// ---- Layout and the loop --------------------------------------------------------------
function layout() {
  const wide = innerWidth >= innerHeight, bar = screen === 'plan' ? $('tray') : screen === 'night' ? $('show') : null, head = $('hud').hidden ? 0 : $('hud').offsetHeight;
  if (!bar) { view.resize({ x: 0, y: innerHeight * 0.1, w: innerWidth, h: innerHeight * 0.86 }); return; }
  const box = bar.getBoundingClientRect();
  view.resize(wide ? { x: 0, y: head, w: box.left + 8, h: innerHeight - head - 8 } : { x: 0, y: head, w: innerWidth, h: box.top - head });
}
addEventListener('resize', layout);
document.fonts?.ready.then(layout);

/** Keep our beats on the music's, whatever the phone does with its timers. */
function keepTime(dt) {
  const speed = fast ? 2 : 1; clock += (dt * BPM * speed) / 60;
  const m = sound.beat(); if (m === null) return;
  const off = m * speed - clock, err = off - Math.round(off);
  clock += err * Math.min(1, dt * 4);
}
/** Maximum Daily Dose takes exactly one bar of the music, scene and all. The night
 *  waits, the music doesn't, and we come back in on the same beat of the bar we
 *  left on: no beat is skipped or played twice, and the lights still fit the song. */
let rest = null, heard = null; // heard: where the music was, last time we looked
function sitOut(dt) {
  const m = sound.beat(), speed = fast ? 2 : 1;
  rest ??= { beats: 0, bars: 0 };
  rest.beats += m !== null && heard !== null && m >= heard ? (m - heard) * speed : (dt * BPM * speed) / 60;
  heard = m;
  if (legend.busy) return;
  rest.bars ||= Math.max(1, Math.ceil(rest.beats / BAR)) * BAR;
  if (rest.beats < rest.bars) return;
  clock += rest.beats - rest.bars;
  rest = null;
}
let groanIn = 4;
function tick(dt) {
  impact.time(dt); // only so that shakes die down: nothing here may slow or stop
  if (screen === 'night') {
    if (rest) sitOut(dt);
    else if (game.phase === 'night') {
      keepTime(dt); heard = sound.beat();
      while (beats <= Math.floor(clock) && game.phase === 'night') {
        beat(game); beats++;
        drain();
        if (beats === birdAt) { view.sendBird(); sound.play('groan-hungry', 9); if (progress.meet('ibis')) banner('Bin chicken! Tap it!', 2200); }
        score();
      }
      if ((groanIn -= dt) <= 0) { groanIn = 4 + Math.random() * 5; if (game.crowd.some((z) => !z.cured)) sound.play(GROANS[Math.floor(Math.random() * 4)], Math.random() * 4 - 2); }
    } else { clock += (dt * BPM) / 60; if ((wait -= dt) <= 0) { nightOver(); return; } }
    const b = view.bird;
    if (b && !b.gone && b.x > W + 0.6 && !b.took) { b.took = true; const lost = birdLeft(run, false); bird += lost; if (lost) { sound.play('raid', 4); banner('It got a token', 1200); } hudNumbers(); }
    view.draw({ track: game.track, beatTime: Math.max(0, clock) + (rest?.beats ?? 0), solo: Boolean(rest), units: game.units, crowd: game.crowd, fizz: game.fizz, game, prizes: run.prizes, cheer: game.phase === 'over' && game.result.won }, dt);
  } else {
    const m = sound.beat(); if (m === null) clock += (dt * BPM) / 60; else clock = m;
    if (clock < 0) clock = 0;
    if (screen === 'plan') {
      const spot = run.night === 1 && picked !== null && !locumsOn(run) ? { x: 3, y: HOME + 1 } : null;
      view.draw({ track: trackOf(run), beatTime: clock, units: [...floorOf(run), ...rivals], planning: true, prizes: run.prizes, selected, target: hover, suggest: spot && !floorOf(run).some((u) => u.x === spot.x && u.y === spot.y) ? spot : null, dragging: drag?.live ? drag.from.unit : null }, dt);
    } else view.draw({ track: 'conga', beatTime: clock, units: [] }, dt);
  }
}
function soundtrack() { sound.music(screen === 'night' && game.phase === 'night' ? 'league-frantic' : screen === 'title' || paused ? null : 'league-calm'); }
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  legend.update();
  if (!paused) { soundtrack(); if (legend.busy) sitOut(dt); else if (screen !== 'title') tick(dt); }
  requestAnimationFrame(frame);
}
titleScreen();
requestAnimationFrame(frame);
firstTime('autochess');

// For the browser test and for poking at in the console.
if (new URLSearchParams(location.search).has('debug')) window.league = { get run() { return run; }, set run(r) { run = r; }, get game() { return game; }, get screen() { return screen; }, tick, view, planNight, openNight, nightIntro, refresh, prizeScreen, seasonOver, legend, get clock() { return clock; }, get beats() { return beats; }, get rest() { return rest; }, sit: sitOut };
