// The story, as the town tells it: what to do next, the scenes either side of
// each game, favours for the rivals, scraps of the label, and the case file.
// Where the player is up to is kept by src/shared/story.js.
import { openStory, SCRAPS } from '../shared/story.js';
import { storyDoors } from '../shared/modes.js';
import { howToButton, sticker } from '../shared/howto.js';
import { sound } from '../shared/sound.js';
import { playScene, scenePlaying, readLine, gesturesOf } from '../story/scene.js';
import { ownHero } from '../story/own.js';
import { PLACES, RIVAL_SPOTS } from './layout.js';
import { nearestFree } from './walk.js';

const $ = (id) => document.getElementById(id);
const REACH = 30;
/** Where Barnaby Glugg sweeps, once he has a job. */
const FOUNDER = { x: 942, y: 690 };

/** `t` is the town: its things and the few things the story asks it to do. */
export function createTownStory(t) {
  const story = openStory(t.storage), { data } = t;
  const chapter = (id = story.chapter) => data.chapters.find((c) => c.id === id);
  const mode = (id) => t.world.mode(id) ?? { name: 'Pecking Order', setup: '' };
  const place = (id) => PLACES.find((p) => p.id === id);
  const spots = new Map();
  const spot = (at) => { const key = at.join(); if (!spots.has(key)) spots.set(key, nearestFree(t.grid, ...at) ?? { x: at[0], y: at[1] }); return spots.get(key); };
  const names = () => ({ ...data.cast, ...(story.finished ? { hero: 'Do Se-on', founder: 'Barnaby Glugg' } : {}) });
  let tune = null, chats = 0, drawing = false;

  // ---- Scenes ---------------------------------------------------------------
  const scene = async (beats, heading = null) => {
    sound.also([...new Set(beats.flatMap((b) => (b.sfx ? [b.sfx] : [])))]);
    // The scene doesn't wait long for him to be drawn.
    drawing = true;
    const own = await Promise.race([ownHero(t.storage, gesturesOf(beats, 'hero')), new Promise((r) => { setTimeout(r, 2500, null); })]);
    drawing = false;
    return playScene(beats, {
      own,
      cast: names(), stage: t.heroStage(), heading, answers: story.flags,
      holds: (w) => story.holds(w), choose: (flag, value) => story.choose(flag, value), music: (name) => { tune = name; },
    });
  };
  const heading = (c) => ({ title: c.title, sub: `Chapter ${data.chapters.indexOf(c) + 1}`, paper: c.headline });
  /** Small scenes happen in the town's own talking box. */
  const lines = (beats) => beats.map(readLine).map(({ who, gesture, text }) => ({ who: names()[who], text, gesture, face: who in RIVAL_SPOTS ? `r-${who}` : who === 'repeat' ? 'repeat-shout' : who }));

  /** Tell whatever part of the chapter is waiting. */
  async function tell() {
    const c = chapter();
    if (story.beat === 'open') {
      await scene(c.open, heading(c));
      story.opened();
      if (!t.met()) { t.welcomed(); t.talk.say(t.tips, goalScreen); } else goalScreen();
    } else if (story.beat === 'close') {
      await scene(c.close);
      story.closed();
      sound.play('sting-cured');
      t.changed();
      // Beryl gave him the card herself at the end, so there is nothing left to post.
      if (story.finished) { if (!story.holds('posted')) story.befriend('heritage'); await secret(); }
      goalScreen();
    }
  }
  async function secret() {
    if (!story.finished || story.secret || story.scraps.length < SCRAPS) return;
    await scene(data.secret);
    story.sawSecret();
  }

  // ---- What to do next --------------------------------------------------------
  function doorFor(c) {
    if (c.id === 'battle') { const rival = t.nextRival(); return `battle.html?rival=${rival}&from=town`; }
    return storyDoors(c.id);
  }
  function goalScreen() {
    const c = chapter(), unread = news(), file = `<button class="button quiet" id="case">Case file${unread ? ` (${unread} new)` : ''}</button>`;
    if (!c) {
      const left = SCRAPS - story.scraps.length;
      t.show('goal', t.card('The end, for now', `<p>Brisbane is cured. Mostly. Every game is still open, and there will always be a queue.</p>
        ${left ? `<p>There ${left === 1 ? 'is a scrap' : `are ${left} scraps`} of the label still blowing about town. Somebody would rather you didn't find ${left === 1 ? 'it' : 'them'}.</p>` : ''}${file}`), { close: t.hide, case: caseFile });
      return;
    }
    const { beat } = story, done = beat === 'play' && c.id !== 'finale' && t.business.best(c.id) > 0;
    const act = beat === 'open' ? `<button class="button" id="tell">${story.number === 1 ? 'Start the story' : 'Start the chapter'}</button>`
      : beat === 'close' ? '<button class="button" id="tell">See what happens</button>'
        : `<button class="button" id="play">Play ${mode(c.id).name}</button>${sticker(c.id)}<p class="small">${mode(c.id).setup}. ${howToButton(c.id, 'how')}</p>`;
    t.show('goal', t.card(c.title, `<p class="part">Part ${c.act}: ${data.parts[c.act - 1]}. Chapter ${story.number} of ${data.chapters.length}</p>
      <p class="todo">${beat === 'close' ? 'That went about as well as it could have.' : `${c.goal}.`}</p>${act}
      ${beat === 'close' ? '' : `<button class="button quiet" id="walk">Walk there</button>`}
      ${done ? `<button class="button quiet" id="skip">He's already done this one. What happens next?</button>` : ''}
      ${file}<p class="small">No rush. Every game stays open from the Games button, whatever the story is up to.</p>`), {
      close: t.hide, case: caseFile,
      tell: () => { t.hide(); tell(); }, play: () => t.go(doorFor(c)),
      walk: () => { const p = place(c.place); t.hide(); t.walkTo(p, () => arrive(p)); },
      skip: () => { story.skipGame(); t.hide(); tell(); },
    });
  }
  /** Stepping up to the chapter's own door. True if the story took over. */
  function arrive(p) {
    const c = chapter();
    if (!c || p.id !== c.place) { t.visitPlace(p, true); return true; }
    if (story.beat === 'open' || story.beat === 'close') { tell(); return true; }
    goalScreen();
    return true;
  }

  // ---- Rivals and their favours ---------------------------------------------
  const errand = (id) => data.errands[id];
  const step = (id) => { const n = story.errand(id); return n === undefined ? null : errand(id).steps[n] ?? null; };
  /** What a rival says in the street now, as { text, gesture }, or null for their usual line. */
  const rivalLine = (id) => { const said = data.rivals[id]?.filter(([after, , , when]) => story.done.includes(after) && (!when || story.holds(when))).at(-1); return said ? { text: said[1], gesture: said[2] } : null; };
  function ask(id) {
    const e = errand(id);
    t.talk.say([{ who: names()[id], face: `r-${id}`, text: e.start, gesture: e.gesture, choices: [
      [`"${e.accept}"`, () => { story.startErrand(id); sound.play('buy'); t.talk.say([{ text: `New favour: ${e.title}. ${step(id).goal}.` }]); }], ['Another time', null]] }]);
  }
  async function thank(id) {
    await scene([{ bg: id, music: 'town-indoors' }, ...errand(id).end, { splash: 'New ally', sub: names()[id], sfx: 'sting-wave-clear' }]);
    story.befriend(id);
    t.changed();
  }
  /** Extra things to say to a rival, or null if the favour has just been finished. */
  function rivalChoices(id) {
    const s = step(id);
    if (s?.kind === 'back') { thank(id); return null; }
    if (s) return [['About that favour', () => t.talk.say([{ text: `${errand(id).title}: ${s.goal}.` }])]];
    return errand(id) && !story.ally(id) && story.done.includes(errand(id).after) ? [["What's wrong?", () => ask(id)]] : [];
  }
  function advance(id) {
    story.nextStep(id);
    const next = step(id);
    return next ? [{ text: `Next: ${next.goal}.` }] : [];
  }
  /** A cured customer had a chat. */
  function chatted() {
    const id = Object.keys(data.errands).find((r) => step(r)?.kind === 'chat');
    if (!id || (chats += 1) < step(id).count) return;
    chats = 0;
    const said = lines(step(id).beats);
    sound.play('sting-cured');
    t.talk.say([...said, ...advance(id)]);
  }

  // ---- Things lying about -----------------------------------------------------
  /** Everything the story has put in the street: { x, y, kind, label, run }. */
  function things() {
    const list = [];
    data.scraps.forEach((s, i) => {
      if (story.done.includes(s.after) && !story.scraps.includes(i)) list.push({ ...spot(s.at), kind: 'scrap', label: 'Pick up', run: () => pickUp(i) });
    });
    for (const id of Object.keys(data.errands)) {
      const s = step(id);
      if (s?.kind === 'spot') list.push({ ...spot(s.at), kind: 'favour', label: s.label, run: () => { const said = lines(s.beats); sound.play('buy'); t.talk.say([...said, ...advance(id)]); } });
    }
    if (story.finished) list.push({ ...FOUNDER, kind: 'founder', label: 'Talk', run: () => t.talk.say(lines(data.after.founder)) });
    return list;
  }
  function pickUp(i) {
    story.find(i);
    sound.play('match-bottle'); sound.play('buy');
    const n = story.scraps.length;
    t.talk.say([
      { text: `A torn scrap of the VivaGlug label. ${data.scraps[i].text}` },
      { text: n < SCRAPS ? `On the back, one bit of the missing warning: ${data.scraps[i].part} That's ${n} of ${SCRAPS}. They're in the case file.` : 'That is the whole label, at last. He reads it twice. Somebody went to a lot of trouble to tear this up.' },
    ], secret);
  }
  function nearby(offer, far) {
    for (const g of things()) offer(far(g.x, g.y), REACH, { type: 'story', label: g.label, mark: { x: g.x, y: g.y, r: 13 }, run: g.run });
  }

  // ---- The town's talk ----------------------------------------------------------
  const gossip = (id) => { const set = data.gossip[story.part]; return story.done.length && id % 2 ? set[(id >> 1) % set.length] : null; };
  const sign = (i) => (story.done.length || story.beat !== 'open' ? data.signs[story.part][i / 3] : undefined);

  // ---- The case file --------------------------------------------------------------
  const reached = (list, kind) => list.filter((m) => story.done.includes(m.after)).map((m, i) => ({ ...m, key: `${kind}:${m.after}:${i}` })).reverse();
  const post = () => ({ mum: reached(data.voicemails, 'mum'), chat: reached(data.chat, 'chat'), letters: reached(data.letters, 'letter') });
  const news = () => Object.values(post()).flat().filter((m) => !story.hasRead(m.key)).length;

  function caseFile() {
    const { mum, chat, letters } = post(), at = story.done.length;
    const fold = (m, title, body) => `<details data-key="${m.key}"><summary>${title}${story.hasRead(m.key) ? '' : ' <em>new</em>'}</summary>${body}</details>`;
    const section = (title, list, none) => `<h3>${title}</h3>${list.length ? list.join('') : `<p class="small">${none}</p>`}`;
    const rows = data.chapters.slice(0, at + 1).map((c, i) => `<div class="chapter ${i < at ? 'done' : ''}"><b>${i + 1}. ${c.title}</b><span>${i < at ? c.headline : `${c.goal}.`}</span>
      ${i < at || story.beat !== 'open' ? `<button class="chip" data-scene="${c.id}:open">Opening</button>` : ''}${i < at ? `<button class="chip" data-scene="${c.id}:close">Ending</button>` : ''}</div>`);
    const allies = Object.keys(data.errands).filter((id) => story.done.includes(errand(id).after)).map((id) => {
      const s = step(id), about = story.ally(id) ? 'Ally. Will turn up when it counts.' : s ? `${s.goal}.` : `Something is bothering ${names()[id].split(' ')[0]}. Find out what.`;
      return `<div class="chapter ${story.ally(id) ? 'done' : ''}"><b>${names()[id]}: ${errand(id).title}</b><span>${about}</span></div>`;
    });
    const label = data.scraps.map((s, i) => `<i class="${story.scraps.includes(i) ? 'found' : ''}">${story.scraps.includes(i) ? s.part : '&nbsp;'}</i>`).join('');
    t.show('case', t.card('Case file', `
      <h3>The story so far</h3><div class="chapters">${rows.join('')}</div>
      ${story.secret ? '<button class="chip" data-scene="secret">One last thing</button>' : ''}
      <h3>The missing half of the label</h3><p class="label" aria-label="${story.scraps.length} of ${SCRAPS} scraps found"><span>IMPORTANT. THIS PRODUCT IS</span>${label}</p>
      <p class="small">${story.scraps.length} of ${SCRAPS} scraps found. ${story.scraps.length < SCRAPS ? `They twinkle, out in the streets. More blow in as the story goes on.` : ''}</p>
      ${section('Favours', allies, 'Nobody has asked for anything. Yet.')}
      ${section('Missed calls from Mum', mum.map((m) => fold(m, m.title, m.text.map((p) => `<p>${p}</p>`).join(''))), 'None. She must be busy.')}
      ${section('Staff chat (he is not in this chat)', chat.map((m) => fold(m, chapter(m.after).title, `<dl class="chat">${m.lines.map(([who, text]) => (who ? `<div><dt>${who === 'hero' ? 'boss' : who}</dt><dd>${text}</dd></div>` : `<p>${text}</p>`)).join('')}</dl>`)), 'Quiet, for now.')}
      ${section('Letters', letters.map((m) => fold(m, m.from, `<p>${m.text}</p>`)), 'No post today.')}`, 'wide'), { close: goalScreen }, 'case-open');
    const panel = $('panel');
    for (const d of panel.querySelectorAll('details')) d.addEventListener('toggle', () => { if (d.open) { story.markRead(d.dataset.key); d.querySelector('em')?.remove(); } });
    for (const b of panel.querySelectorAll('[data-scene]')) b.addEventListener('click', async () => {
      const [id, half] = b.dataset.scene.split(':');
      t.hide();
      await scene(id === 'secret' ? data.secret : chapter(id)[half], half === 'open' ? heading(chapter(id)) : null);
      caseFile();
    });
  }

  // ---- On screen, every frame -------------------------------------------------------
  const chip = $('goal'), mark = $('goal-mark');
  chip.addEventListener('click', () => { if (!t.busy()) { sound.unlock(); goalScreen(); } });
  let was = '';
  function draw(view, busy) {
    const c = chapter(), fresh = news(), text = c ? `${story.beat === 'close' ? 'See what happens' : c.title}` : 'Case file', now = `${text}|${fresh}`;
    if (now !== was) { was = now; chip.innerHTML = `<small>${c ? `Chapter ${story.number}` : 'The end'}</small><b>${text}</b>${fresh ? `<i aria-label="${fresh} new messages">${fresh}</i>` : ''}`; }
    if (!c || busy || story.beat === 'close') { mark.hidden = true; return; }
    // An arrow over the door, or at the edge of the screen when it's far away.
    const p = place(c.place), at = view.toScreen(p.x, p.y - 74), edge = 34, x = Math.max(edge, Math.min(innerWidth - edge, at.x)), y = Math.max(150, Math.min(innerHeight - 130, at.y));
    const off = Math.hypot(x - at.x, y - at.y) > 4, turn = off ? Math.atan2(at.y - y, at.x - x) - Math.PI / 2 : 0;
    mark.hidden = Math.hypot(t.hero.x - p.x, t.hero.y - p.y) < 46;
    mark.classList.toggle('far', off);
    mark.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) rotate(${turn.toFixed(2)}rad)`;
  }
  /** The sky over town gets worse before it gets better. */
  const weather = () => { document.documentElement.dataset.part = story.done.length ? story.part : 0; };
  weather();

  return {
    story, tell, goalScreen, caseFile, arrive, rivalLine, rivalChoices, chatted, things, nearby, gossip, sign, draw, weather, secret,
    get busy() { return drawing || scenePlaying(); },
    get tune() { return tune; },
    get waiting() { return story.beat === 'close' || (story.beat === 'open' && story.number === 1); },
    /** Is this place the chapter's, with a scene waiting there? */
    wants: (p) => chapter()?.place === p.id && story.beat === 'open',
    goalPlace: () => chapter()?.place,
    sterling: () => story.done.includes('platform'),
    /** Did he get to the last boss? Then it joins the list of games. */
    lastBoss: () => story.done.length >= 13,
    giant: () => story.done.length === 13,
  };
}
