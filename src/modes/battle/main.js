// Runs Pecking Order in the page: screens, input, and the order things happen
// in a turn. Opened by the town with ?rival=<id>&from=town.
import { openBusiness } from '../../shared/economy.js';
import { openRoster } from '../../shared/roster.js';
import { heroStage } from '../../shared/progress.js';
import { loadWorld } from '../../shared/world.js';
import { modeLinks, payLine } from '../../shared/modes.js';
import { firstTime, howToButton } from '../../shared/howto.js';
import { sound } from '../../shared/sound.js';
import { EPIC_SOUNDS, createLegend, feel, impact } from '../../shared/epic.js';
import { offerInstall } from '../../shared/install.js';
import { ATTITUDES, BEATS, RULES, RIVALS, FINAL, GRADES, TRAINING, BAG, PETS, isOpen, rivalFor, gradeOf } from './config.js';
import { createBattle, makePet, mine, power, choose, land, grade, useMedicine, canSwap, swap, cured, spoils, offerTraining, openOwed, legend as strike } from './sim.js';
import { createView, preload, wait, icon, mug, url, COLOURS, ART } from './view.js';

const $ = (id) => document.getElementById(id);
const panel = $('panel');
let storage = null;
try { storage = window.localStorage; } catch { /* blocked: play unsaved */ }

const business = openBusiness(storage);
const roster = openRoster(storage);
const owed = openOwed(storage, roster);
sound.names = ['squawk', 'clash-win', 'clash-lose', 'clash-tie', 'perfect', 'blister', 'smoko', 'signature', 'cure', 'sale', 'buy', 'dose', 'pop', 'sting-cured', 'sting-wave-clear', 'sting-game-over', 'battle-calm', 'battle-frantic', 'boss', ...EPIC_SOUNDS];
const world = await loadWorld();
const text = world.battler;
const petText = Object.fromEntries(text.pets.map((p) => [p.id, p]));
const rivalText = Object.fromEntries(text.rivals.map((r) => [r.id, r]));
const medText = Object.fromEntries(world.medicines.map((m) => [m.id, m]));
const bagText = Object.fromEntries(text.bag.map((m) => [m.medicine, m]));
const ATTITUDE = { brash: 'Brash', sly: 'Sly', cute: 'Cute', signature: 'Signature' };
const beatenBy = (a) => ATTITUDES.find((x) => BEATS[x] === a);

const view = createView();
const asked = new URLSearchParams(location.search);
const fromTown = asked.get('from') === 'town';
let b = null;         // the battle being fought
let run = 0;          // goes up whenever a battle starts or ends, so old turns stop
let busy = false;
let scratch = {};     // notes made since the rival's tells last changed
let tapped = null;    // resolves the timing ring
let hold = null;      // stops the timing ring, for a tea break
let resumed = null;   // starts it again
let rest = false;     // a tea break was asked for mid-turn
let healed = 0;       // how much of this queue has been cured so far
let row = 0;          // people cured in a row, over as many battles as we keep winning
let hot = 0;          // clashes won in a row
const legend = createLegend({
  id: 'battle', worth: 1 / 24, line: 'Everyone in that queue is my patient.',
  image: () => new URL(`hero-${heroStage(storage)}.webp`, ART),
  live: () => Boolean(b) && !busy && b.phase === 'choose' && panel.matches(':empty') && $('cutin').hidden,
  strike: () => { maximum(); },
});

const pickOne = (list) => list[Math.floor(Math.random() * list.length)];
const fill = (line, pet) => line.replaceAll('{PET}', petText[pet]?.name ?? '').replaceAll('{RIVAL}', b ? rivalText[b.rival.id].name : '');
const say = (group, pet) => fill(pickOne(text.lines[group]), pet);
const heroLine = () => pickOne(text.lines.hero.filter((l) => roster.active === 'repeat' || !/grams/.test(l)));

// ---- Screens ------------------------------------------------------------
let shownAt = 0;
function show(html, actions = {}, look = 'dim') {
  shownAt = performance.now();
  panel.className = look;
  panel.innerHTML = html;
  for (const [id, go] of Object.entries(actions)) $(id).addEventListener('click', () => { sound.unlock(); go(); });
  panel.scrollTop = 0;
}
// A double tap shouldn't press whatever turns up where the last button was.
panel.addEventListener('click', (e) => { if (performance.now() - shownAt < 350) { e.preventDefault(); e.stopPropagation(); } }, true);
function hide() { panel.innerHTML = ''; panel.className = ''; }
const townAddress = (result, rival) => `./?from=battle&rival=${rival}&result=${result}`;
const soundLabel = () => (sound.muted ? 'Sound is off' : 'Sound is on');
const tapLabel = () => (roster.handsFree ? 'Timed taps are off' : 'Timed taps are on');

function titleScreen() {
  run++; b = null; sound.music(null);
  $('hud').hidden = $('controls').hidden = true;
  const next = nextRival();
  show(`<div class="title">
    <div class="card"><h1><small>Pharmageddon</small>${text.name}</h1></div>
    <div class="card foot">
      <p>Rival pharmacy owners want your customers. Send in a pet intern to out-attitude theirs, and cure the queue outside.</p>
      <button class="go" id="start">${next === 'bulk' && !roster.beaten('bulk') ? 'Send in the parrot' : 'Choose a rival'}</button>
      ${modeLinks('battle')}
    </div>
  </div>`, { start: () => (next === 'bulk' && !roster.beaten('bulk') ? challengeScreen('bulk') : rivalsScreen()) }, '');
  offerInstall($('start').parentElement);
}
const nextRival = () => Object.keys(RIVALS).find((id) => !roster.beaten(id)) ?? FINAL;

function rivalsScreen() {
  const rows = Object.keys(RIVALS).map((id) => {
    const r = rivalText[id], wins = roster.beaten(id), open = isOpen(id, roster.beaten), [a, z] = COLOURS[id];
    return `<button class="row" id="go-${id}" style="--a:${a};--b:${z}" ${open ? '' : 'disabled'}>
      <div class="face" style='background-image:${url(`rival-${id}`)};background-size:460% auto;background-position:7% 9%'></div>
      <div><b>${r.name}</b><span>${open ? r.shop : 'Only meets people who have beaten the other five'}</span></div>
      <div class="end">${wins ? `Beaten${wins > 1 ? ` x${wins}` : ''}` : `Level ${RIVALS[id].level}`}<br>$${rivalFor(id, wins).prize}</div>
    </button>`;
  }).join('');
  const open = Object.keys(RIVALS).filter((id) => isOpen(id, roster.beaten));
  show(`<div class="card"><h2>Who wants a consultation?</h2><div class="list">${rows}</div>
    <button class="go quiet" id="back">Back</button></div>`,
  { back: titleScreen, ...Object.fromEntries(open.map((id) => [`go-${id}`, () => challengeScreen(id)])) });
}

function challengeScreen(id) {
  const r = rivalText[id], wins = roster.beaten(id);
  preload([`rival-${id}`, `place-${id}`, `pet-${RIVALS[id].pet}`, `pet-${roster.active}`, `hero-${heroStage(storage)}`, 'queue', 'icons']);
  if (!isOpen(id, roster.beaten)) {
    show(`<div class="card">${versus(id, 0)}<h2>${r.name}</h2><p class="quote">“${r.lines.greeting}”</p>
      <p>${r.name} only meets people who have beaten the other five owners.</p>
      <button class="go" id="others">See the other rivals</button>${leaveLink('left', id)}</div>`, { others: rivalsScreen });
    return;
  }
  const team = roster.pets.length > 1 ? `<p><b>Your team.</b> The one on call steps in at half puff.</p><div class="team">${[...new Set([roster.active, roster.onCall, ...roster.pets])].filter(Boolean).map(mate).join('')}</div>` : '';
  show(`<div class="card">${versus(id, wins ? 1 : 0)}
    <h2>${r.name}</h2><p>${r.shop}</p>
    <p class="quote">“${wins ? r.lines.rematch : r.lines.greeting}”</p>
    ${team}
    <div class="stuck"><button class="go" id="fight">${wins ? 'Give them a rematch' : 'Accept the challenge'}</button></div>
    ${fromTown ? leaveLink('left', id) : '<button class="go quiet" id="back">Someone else</button>'}
  </div>`, { fight: () => start(id), ...(fromTown ? {} : { back: rivalsScreen }) });
  for (const el of panel.querySelectorAll('[data-lead]')) el.addEventListener('click', () => { roster.lead(el.dataset.lead); redraw(); });
  for (const el of panel.querySelectorAll('[data-call]')) el.addEventListener('click', () => { roster.standBy(roster.onCall === el.dataset.call ? null : el.dataset.call); redraw(); });
  function redraw() { const y = panel.scrollTop; challengeScreen(id); panel.scrollTop = y; shownAt = 0; }
}
const versus = (id, frame) => `<div class="versus" style='background-image:${url(`place-${id}`)}'><div class="who" style='background-image:${url(`rival-${id}`)};background-position:${frame * 50}% 0'></div></div>`;
const leaveLink = (result, id) => `<a class="go quiet" href="${townAddress(result, id)}">Back to town</a>`;
function mate(id) {
  const p = roster.pet(id), g = gradeOf(p.xp), leads = roster.active === id, waits = roster.onCall === id;
  const next = GRADES[g + 1];
  return `<div class="mate ${leads || waits ? 'on' : ''}"><div class="mug" style="${mug(id, 'ready')}"></div>
    <div><b>${petText[id].name}</b><span>${GRADES[g].title}. ${makePet(id, p).max} puff.</span><span>${next ? `${next.xp - p.xp} experience to go` : 'Top of the ladder'}</span></div>
    <div><button class="chip ${leads ? 'on' : ''}" data-lead="${id}" aria-pressed="${leads}">${leads ? 'Leading' : 'Lead'}</button>
    ${leads ? '' : `<button class="chip ${waits ? 'on' : ''}" data-call="${id}" aria-pressed="${waits}">On call</button>`}</div></div>`;
}

// ---- A battle -------------------------------------------------------------
async function start(id) {
  const token = ++run, r = rivalText[id], stage = heroStage(storage);
  const team = [roster.active, roster.onCall].filter(Boolean);
  busy = true; tapped = hold = resumed = null;
  restAfter(false);
  show('<div class="card"><h2>Warming up</h2><p>' + world.pick('loading') + '</p></div>');
  await preload([`rival-${id}`, `place-${id}`, `pet-${RIVALS[id].pet}`, ...team.map((p) => `pet-${p}`), `hero-${stage}`, 'queue', 'icons']);
  if (token !== run) return;
  b = createBattle({ rival: id, beaten: roster.beaten(id), pets: team.map((p) => makePet(p, roster.pet(p))), perks: business.perks() });
  scratch = {}; healed = hot = 0;
  legend.fresh();
  view.setStage({ rival: id, us: team[0], them: b.foe.id, queue: b.rival.queue, stage });
  hide();
  $('hud').hidden = false; $('controls').hidden = true;
  drawHud();
  sound.music(id === FINAL ? 'boss' : 'battle-calm');
  sound.play('signature', 3);
  await view.talk.rival(rivalText[id], 1, r.lines[roster.beaten(id) ? 'rematch' : 'challenge']);
  if (token !== run) return;
  await view.talk.hero(heroLine());
  if (token !== run) return;
  sound.play('squawk');
  if (petText[team[0]].enter_line) await view.talk.pet(team[0], petText[team[0]].name, 'brash', petText[team[0]].enter_line);
  if (token !== run) return;
  shout(say('start'));
  $('controls').hidden = false;
  ready();
}

/** Hand the turn to the player. */
function ready() {
  busy = false;
  $('controls').classList.remove('wait');
  drawTell(); drawMoves(); drawHud(); soundtrack();
  if (rest) { restAfter(false); pause(); }
}
function restAfter(on) { rest = on; $('pause').classList.toggle('on', on); }

const notes = (tell) => (b.shift ? scratch[tell] ?? [] : roster.note(b.foe.id, tell));
function tellLine(tell) {
  const t = petText[b.foe.id].tells;
  if (tell === 'signature') return `${petText[b.foe.id].name} is about to do something enormous.`;
  if (tell === 'blank') return t.blank;
  return t[tell.slice(0, -1)][Number(tell.at(-1))];
}
function drawTell() {
  const seen = notes(b.tell);
  let hint = 'You haven\'t seen this one before.';
  if (b.revealed && b.plan !== 'signature') hint = `The spray says: ${icon(b.plan)} ${ATTITUDE[b.plan]}`;
  else if (b.tell === 'signature') hint = 'It beats everything but your own signature. Tap in time to brace.';
  else if (b.tell === 'blank') hint = 'No clue at all. Trust your gut.';
  else if (seen.length) hint = `Last time${seen.length > 1 ? 's' : ''}: ${seen.map(icon).join('')} ${seen.length === 1 ? ATTITUDE[seen[0]] : ''}`;
  else if (b.turn === 1 && !roster.beaten('bulk')) hint = 'Brash, sly or cute? Guess, then pick what beats it.';
  $('tell').innerHTML = `<b>${tellLine(b.tell)}</b><small>${hint}</small>`;
}

function drawMoves() {
  const me = mine(b), t = petText[me.id].moves;
  $('moves').innerHTML = ATTITUDES.map((a) => {
    const now = power(me, a);
    return `<button class="move" data-move="${a}" style="--c:var(--${a})" title="${t[a].joke}" aria-label="${ATTITUDE[a]}: ${t[a].name}, ${now} damage, beats ${BEATS[a]}">
      ${icon(a)}<em class="${now < me[a] ? 'stale' : ''}">${now}</em><b>${t[a].name}</b><small>${ATTITUDE[a]} beats ${icon(BEATS[a])}</small></button>`;
  }).join('');
  const full = me.grit >= RULES.grit, spare = b.pets[1 - b.at];
  $('extras').innerHTML = `<button class="extra sig" data-move="signature" ${full ? '' : 'disabled'} title="${t.signature.joke}">${icon('signature')}<span>${full ? t.signature.name : `${RULES.grit - me.grit} more grit`}</span></button>
    <button class="extra bag" id="bag" ${b.dosed || !b.bag.length ? 'disabled' : ''}>${icon('calmadownadol')}<span>Bag</span></button>
    <button class="extra" id="swap" ${canSwap(b) ? '' : 'disabled'}><span>${spare && spare.puff > 0 ? 'Swap' : 'No one on call'}</span></button>`;
  for (const el of $('controls').querySelectorAll('[data-move]')) el.addEventListener('click', () => turn(el.dataset.move));
  $('bag').addEventListener('click', bagScreen);
  $('swap').addEventListener('click', bringIn);
}

const drawn = {};
function drawHud() {
  for (const [slot, f] of [['ours', mine(b)], ['theirs', b.foe]]) {
    const el = $(slot), was = drawn[slot]?.f === f ? drawn[slot].puff : f.puff;
    // Puff comes in blister packs of 20. The top one empties first.
    const all = Math.ceil(f.max / 20), lost = f.max - f.puff;
    const at = Math.min(all - 1, Math.floor(lost / 20)), packs = all - at;
    const size = Math.min(20, f.max - at * 20), left = size - (lost - at * 20);
    const cells = Array.from({ length: 20 }, (_, i) => `<i class="${i >= size ? 'none' : i < left ? '' : `gone ${i < left + was - f.puff ? 'pop' : ''}`}"></i>`).join('');
    el.innerHTML = `<header><span>${petText[f.id].name}</span><em aria-label="${f.puff} puff left">${f.puff}</em></header>
      <div class="blisters ${['', '', 'two', 'three', 'four'][Math.min(4, packs)]}">${cells}</div>
      <div class="grit ${f.grit >= RULES.grit ? 'full' : ''}" title="Grit">${Array.from({ length: RULES.grit }, (_, i) => `<i class="${i < f.grit ? 'on' : ''}"></i>`).join('')}</div>`;
    drawn[slot] = { f, puff: f.puff };
  }
  view.mark('us', 'shiny', !!mine(b).shield);
  view.mark('us', 'charged', mine(b).grit >= RULES.grit && b.phase === 'choose');
  view.mark('them', 'charged', b.foe.grit >= RULES.grit && b.phase === 'choose');
}

/** Wait for a tap as the ring closes. Hands-free players always do well. */
async function timing(side, brace) {
  if (roster.handsFree) { await wait(250); return 'good'; }
  const seconds = b.rival.ring;
  for (;;) {
    const born = performance.now();
    view.ring(side, seconds, brace);
    const off = await new Promise((done) => {
      tapped = () => { if (performance.now() - born > 160) done((performance.now() - born) / 1000 - seconds); };
      hold = () => done(null);
      setTimeout(() => done(9), seconds * 1000 + 260);
    });
    tapped = hold = null;
    view.ringOff();
    if (off !== null) return grade(b, off);
    // Someone needed a tea break. The ring starts again when they are back.
    await new Promise((done) => { resumed = done; });
    resumed = null;
    await wait(600);
    if (roster.handsFree) return 'good'; // turned off during the break
  }
}

async function turn(move) {
  if (busy || legend.busy || !b || b.phase !== 'choose') return;
  const clash = choose(b, move);
  if (!clash) return;
  const token = run;
  busy = true; sound.unlock(); $('shout').classList.remove('on');
  $('controls').classList.add('wait');
  const us = mine(b).id, them = b.foe.id;
  $('tell').innerHTML = `<b>${petText[us].moves[clash.mine].name}</b><small>against ${icon(clash.theirs)} ${petText[them].moves[clash.theirs].name}</small>`;
  if (/\d$/.test(clash.tell)) {
    if (b.shift) scratch[clash.tell] = [clash.theirs, ...(scratch[clash.tell] ?? [])].slice(0, 3);
    else roster.jot(them, clash.tell, clash.theirs);
  }

  // A signature gets the full treatment first.
  if (clash.mine === 'signature') { sound.play('signature'); await view.talk.pet(us, petText[us].name, 'win', petText[us].moves.signature.joke); }
  if (token !== run) return;
  if (clash.theirs === 'signature') { sound.play('signature', -4); view.owner('rival', 1); await view.talk.pet(them, petText[them].name, 'win', petText[them].moves.signature.joke, false, COLOURS[b.rival.id]); view.owner('rival', 0); }
  if (token !== run) return;

  view.patches(clash.mine, clash.theirs, clash.outcome);
  sound.play('squawk', PETS[us].faces === 1 ? Math.random() * 3 : -5);
  await Promise.all([view.approach('us', clash.mine), view.approach('them', clash.theirs)]);
  if (token !== run) return;
  sound.play({ won: 'clash-win', lost: 'clash-lose', tie: 'clash-tie' }[clash.outcome]);
  const target = clash.outcome === 'lost' ? 'us' : 'them';
  if (!roster.beaten('bulk') && !roster.handsFree) $('tell').lastChild.textContent = 'Tap when the dashed ring meets the white one.';
  const tap = await timing(target, clash.outcome === 'lost');
  if (token !== run) return;
  land(b, tap);
  const events = b.events.splice(0);

  if (tap === 'perfect') { shout(clash.outcome === 'lost' ? 'Perfect brace!' : 'Perfect!'); sound.play('perfect'); view.command('hero'); if (!feel.calm) navigator.vibrate?.(25); }
  else if (clash.outcome === 'won') shout(say('clash_won'));
  else if (clash.outcome === 'lost') shout(say('clash_lost'));
  else shout(say('clash_tie'));
  hot = clash.outcome === 'won' ? hot + 1 : 0;
  await playOut(events, { ...clash, perfect: tap === 'perfect' }, token);
  if (token !== run) return;
  if (b.phase === 'won' || b.phase === 'lost') return finish(token);
  ready();
}

/** Maximum Daily Dose. It doesn't use up the turn. */
async function maximum() {
  const token = run;
  busy = true; $('shout').classList.remove('on');
  $('controls').classList.add('wait');
  strike(b);
  view.command('hero');
  view.wave();
  await wait(620); // for the wave to reach them
  if (token !== run) return;
  await playOut(b.events.splice(0), { mine: 'heal', legend: true }, token);
  if (token !== run) return;
  if (b.phase === 'won') return finish(token);
  ready();
}

/** People in the queue come good one after another, and fill the flask. */
function treat(count) {
  const token = run, from = healed;
  healed = Math.max(healed, count);
  for (let i = from; i < healed; i++) {
    legend.cure();
    setTimeout(() => {
      if (token !== run) return;
      row++;
      const tier = impact.streak(row);
      view.cure(i, Math.min(1, row / 40));
      sound.play('cure', Math.min(row, 24) / 3);
      if (tier) { $('shout').classList.remove('on'); view.milestone(`${row} cured in a row`, tier); }
    }, (i - from) * 85);
  }
}

/** Show what the rules decided, one thing after another. */
async function playOut(events, clash, token) {
  const hits = events.filter((e) => e.type === 'hit');
  const blows = [];
  for (const e of hits) {
    const [from, to] = e.foe ? ['us', 'them'] : ['them', 'us'];
    const kind = e.foe ? clash.mine : clash.theirs;
    if (!clash.legend) blows.push(view.strike(from, kind));
    const weight = clash.legend || kind === 'signature' ? 1 : Math.min(0.75, 0.24 + e.amount * 0.025 + (e.foe ? (clash.perfect ? 0.14 : 0) + Math.min(hot, 5) * 0.03 : 0));
    blows.push(view.recoil(to, kind, e.amount, weight));
    view.pop(to, `-${e.amount}`, '', weight);
    for (let i = 0; i < Math.min(e.amount, 7); i++) setTimeout(() => sound.play('blister', Math.random() * 4 - 1), i * 55);
  }
  if (events.some((e) => e.type === 'blocked')) { view.pop('us', 'Blocked', 'heal'); view.burst('us', 'heal', 24); sound.play('pop', 5); blows.push(view.strike('them', clash.theirs)); }
  drawHud();
  if (b.phase === 'choose') treat(cured(b));
  await Promise.all(blows);
  if (token !== run) return;
  for (const e of events) if (e.type === 'heal') { view.pop(e.foe ? 'them' : 'us', `+${e.amount}`, 'heal'); view.burst(e.foe ? 'them' : 'us', 'heal', 14); sound.play('dose', 4); }
  if (events.some((e) => e.type === 'pinch')) view.pop('us', 'Grit pinched', 'heal');

  const ko = events.filter((e) => e.type === 'smoko');
  if (!ko.some((e) => e.foe)) view.home('them');
  if (!ko.some((e) => !e.foe)) view.home('us');
  for (const e of ko) {
    sound.play('smoko'); shout(say('smoko', e.pet), 1900);
    if (e.foe) { sound.play('epic-boss'); impact.slow(0.9, 0.3); }
    await view.smoko(e.foe ? 'them' : 'us');
    await wait(1000);
    if (token !== run) return;
  }
  for (const e of events) {
    if (e.type === 'enter') { await view.enter('us', e.pet); sound.play('squawk', -3); drawHud(); }
    if (e.type === 'shuffle') {
      scratch = {};
      sound.play('signature', -6); view.owner('rival', 1);
      await view.talk.pet(b.foe.id, petText[b.foe.id].name, 'sly', 'New poker face. Everything you\'ve learned about my body language is now wrong.', false, COLOURS[b.rival.id]);
      view.owner('rival', 0);
    }
    if (token !== run) return;
  }
  await wait(hits.length ? 260 : 420);
}

function bagScreen() {
  if (busy || legend.busy || b.dosed) return;
  const me = mine(b).id;
  show(`<div class="card"><h2>The bag</h2><p>One a turn, and it doesn't use up your move.</p><div class="pick">${Object.keys(BAG).map((id) => `<button id="take-${id}" ${b.bag.includes(id) ? '' : 'disabled'}>${icon(id)}<b>${medText[id].name}</b><span>${BAG[id].blurb}</span></button>`).join('')}</div>
    <button class="go quiet" id="back">Back to the battle</button></div>`, { back: hide, ...Object.fromEntries(b.bag.map((id) => [`take-${id}`, () => medicine(id, me)])) });
}
function medicine(id, me) {
  hide();
  if (busy || !useMedicine(b, id)) return;
  const events = b.events.splice(0), worked = events.find((e) => e.type === 'medicine').worked;
  sound.play(worked ? 'sting-cured' : 'dose');
  view.burst('us', 'heal', 34);
  for (const e of events) if (e.type === 'heal') view.pop('us', `+${e.amount}`, 'heal');
  shout(id === 'placebolol' && !worked ? 'Nothing happened. As advertised.' : fill(bagText[id].side_effect, me), 2600);
  ready();
}
async function bringIn() {
  if (busy || legend.busy || !swap(b)) return;
  const token = run;
  b.events.length = 0; busy = true;
  $('controls').classList.add('wait');
  await view.enter('us', mine(b).id);
  if (token !== run) return;
  sound.play('squawk', PETS[mine(b).id].faces === 1 ? 0 : -5);
  ready();
}

// ---- After a battle ----------------------------------------------------------
async function finish(token) {
  const id = b.rival.id, r = rivalText[id], won = b.phase === 'won', first = won && !roster.beaten(id);
  treat(cured(b));
  if (!won) row = 0;
  legend.save();
  const pay = spoils(b), team = b.pets.map((p) => p.id);
  const record = business.bank('battle', { cash: pay.cash, cures: pay.cures, takings: pay.cash });
  for (const p of team) {
    const was = gradeOf(roster.pet(p).xp);
    roster.earn(p, pay.xp);
    for (let g = was + 1; g <= gradeOf(roster.pet(p).xp); g++) owed.add(p, g);
  }
  const recruit = first ? b.rival.pet : null;
  if (won) roster.win(id);
  if (recruit) roster.recruit(recruit, Math.max(...team.map((p) => roster.pet(p).xp)));
  $('controls').hidden = true;
  sound.music(null);
  sound.play(won ? 'sting-wave-clear' : 'sting-game-over');
  view.owner('rival', won ? 2 : 1);
  if (won) { view.cheer('us'); view.triumph(); }
  else view.cheer('them');
  await wait(1500);
  if (token !== run) return;
  await view.talk.rival(r, won ? 2 : 0, r.lines[won ? 'lose' : 'win']);
  if (token !== run) return;
  const lead = petText[mine(b).id];
  if (won && lead.win_line) await view.talk.pet(lead.id, lead.name, 'win', lead.win_line);
  if (token !== run) return;
  resultScreen({ id, won, pay, record, recruit });
}

function resultScreen(done) {
  const { id, won, pay, record, recruit } = done;
  const next = () => (recruit ? recruitScreen(done) : trainScreen(() => overScreen(done)));
  show(`<div class="card">
    <div class="big" style="${mug(mine(b).id, won ? 'win' : 'tired')}"></div>
    <h2>${won ? say('won') : 'Out-dispensed'}</h2>
    ${won ? '' : `<p>${say('lost')}</p>`}
    <dl><dt>Zombies cured</dt><dd>${pay.cures}</dd>
      <dt>Clashes won</dt><dd>${b.won} of ${b.clashes}</dd>
      <dt>Perfect taps</dt><dd>${b.perfects}</dd>
      <dt>Experience</dt><dd>+${pay.xp}</dd>
      <dt>Banked for the business${record ? ', your best yet' : ''}</dt><dd>$${pay.cash}</dd></dl>
    ${payLine(business, 'battle')}
    <button class="go" id="next">${recruit || owed.next() ? 'Next' : won ? 'Carry on' : 'Right then'}</button>
  </div>`, { next: () => { sound.play('sale'); next(); } });
}

function recruitScreen(done) {
  const p = petText[done.recruit];
  show(`<div class="card">
    <div class="big" style="${mug(p.id, 'cute')}"></div>
    <h2>${p.name} wants a placement</h2>
    <div class="paper"><h3>Intern agreement</h3>
      <p><b>Name:</b> ${p.name}. <b>Species:</b> ${p.species}.</p><p>${p.bio}</p>
      <p class="sign">${p.signing_line}</p></div>
    <button class="go" id="next">Welcome to ${world.chain.name}</button>
  </div>`, { next: () => { sound.play('buy'); trainScreen(() => overScreen(done)); } });
}

/** Hand out any training that is owed, then move on. */
function trainScreen(onward) {
  const up = owed.next();
  if (!up) { onward(); return; }
  const { pet, grade: g, offer } = up;
  sound.play('sting-cured');
  show(`<div class="card">
    <div class="big" style="${mug(pet, 'win')}"></div>
    <h2>${petText[pet].name} is now ${/^[AI]/.test(GRADES[g].title) ? 'an' : 'a'} ${GRADES[g].title.toLowerCase()}</h2>
    <p>That's 2 more puff. Pick some training, too.</p>
    <div class="pick">${offer.map((k) => `<button id="train-${k}">${icon(TRAINING[k].icon)}<b>${TRAINING[k].name}</b><span>${TRAINING[k].blurb}</span></button>`).join('')}</div>
  </div>`, Object.fromEntries(offer.map((k) => [`train-${k}`, () => { owed.settle(); roster.train(pet, k); sound.play('buy'); trainScreen(onward); }])));
}

function overScreen({ id, won }) {
  const r = rivalText[id], next = nextRival(), all = Object.keys(RIVALS).every((x) => roster.beaten(x));
  show(`<div class="card">${versus(id, won ? 2 : 0)}
    <h2>${won ? (all && id === FINAL ? 'Top of the pecking order' : 'Your customers now') : 'They\'ll keep'}</h2>
    ${won ? `<p class="quote">${r.name}: “${r.lines.after}”</p>` : ''}
    ${won ? '' : '<p>Your notes on their body language are saved, so the next go will be easier.</p>'}
    ${won ? '' : '<button class="go" id="again">Try again</button>'}
    ${leaveLink(won ? 'won' : 'lost', id)}
    <button class="go ${won && !fromTown ? '' : 'quiet'}" id="rivals">${won && !all ? `Next up: ${rivalText[next].name}` : 'See all the rivals'}</button>
  </div>`, { ...(won ? {} : { again: () => challengeScreen(id) }), rivals: () => (won && !all ? challengeScreen(next) : rivalsScreen()) });
}

function pause() {
  if (!b || !panel.matches(':empty')) return;
  if (hold) hold(); else if (busy || legend.busy) { restAfter(true); return; } // as soon as this turn is over
  sound.hush();
  const id = b.rival.id;
  const resume = () => { sound.unlock(); hide(); resumed?.(); };
  show(`<div class="card"><h2>Tea break</h2>
    <p>Brash beats cute. Cute beats sly. Sly beats brash. Watch their body language, then pick what beats it. Tap when the dashed ring meets the white one.</p>
    <button class="go" id="resume">Back to work</button>
    ${howToButton('battle')}
    <button class="go quiet" id="sound">${soundLabel()}</button>
    <button class="go quiet" id="taps">${tapLabel()}</button>
    ${feel.button()}
    <button class="go quiet" id="quit">Walk away from this battle</button></div>`, {
    resume,
    sound: () => { sound.muted = !sound.muted; $('sound').textContent = soundLabel(); sound.hush(); },
    taps: () => { roster.handsFree = !roster.handsFree; $('taps').textContent = tapLabel(); sound.hush(); },
    feel: feel.toggle,
    quit: () => { sound.unlock(); legend.save(); row = 0; if (fromTown) location.href = townAddress('left', id); else titleScreen(); },
  });
}

// ---- Odds and ends -------------------------------------------------------------
let shoutTimer = 0;
function shout(line, ms = 1300) {
  $('shout').textContent = line; $('shout').classList.add('on');
  clearTimeout(shoutTimer);
  shoutTimer = setTimeout(() => $('shout').classList.remove('on'), ms);
}
function soundtrack() {
  if (b.rival.id === FINAL) { sound.music('boss'); return; }
  const close = [mine(b), b.foe].some((f) => f.puff < f.max * 0.35);
  sound.music(close ? 'battle-frantic' : 'battle-calm');
}

$('game').addEventListener('pointerdown', (e) => { if (tapped && e.target !== $('pause')) { e.preventDefault(); tapped(); } });
$('pause').addEventListener('click', pause);
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (tapped && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); tapped(); return; }
  // Enter or space presses a screen's main button, for browsers where Tab skips buttons
  if ((e.key === 'Enter' || e.key === ' ') && !e.repeat && panel.firstChild && (e.target === document.body || e.target === $('game'))) { e.preventDefault(); panel.querySelector('.go:not(.quiet)')?.click(); return; }
  if (e.key === 'Escape' || e.key.toLowerCase() === 'p') { if ($('resume')) $('resume').click(); else pause(); }
  if (!busy && b && panel.matches(':empty') && $('cutin').hidden) {
    const move = { 1: 'brash', 2: 'sly', 3: 'cute', 4: 'signature' }[e.key];
    if (move) turn(move);
    if (e.key === '5') $('bag').click(); else if (e.key === '6') $('swap').click();
  }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); sound.hush(); } else if (!$('resume')) sound.unlock(); });
document.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('resize', view.resize);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  legend.update();
  if (!legend.busy) view.draw(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

const wanted = asked.get('rival');
// Training that was owed when the page last closed comes first.
trainScreen(() => { if (Object.hasOwn(RIVALS, wanted ?? '')) challengeScreen(wanted); else titleScreen(); });
firstTime('battle');

// For the browser test and for poking at in the console.
window.battleGame = { get b() { return b; }, get busy() { return busy; }, get waiting() { return !!tapped; }, roster, business, beatenBy, view, legend };
