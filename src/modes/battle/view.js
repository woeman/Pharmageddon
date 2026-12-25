// Everything that moves on the stage of Pecking Order: the pets, their owners,
// the queue outside, the timing ring, cut-ins and flying thread.
import { PETS } from './config.js';

const ART = new URL('../../../assets/battle/', import.meta.url);
export const POSES = ['ready', 'brash', 'sly', 'cute', 'tired', 'win'];
export const ICONS = ['brash', 'sly', 'cute', 'signature', 'nozombitol', 'calmadownadol', 'grrrglex', 'placebolol', 'factor5000'];
export const COLOURS = { // each rival's satin
  bulk: ['#f0601c', '#a3142e'], wellness: ['#5f9a5c', '#1d5136'], heritage: ['#a06cd0', '#5b2167'],
  app: ['#4b93d6', '#24406e'], night: ['#3b3f9c', '#1b1242'], franchise: ['#b8141f', '#200609'],
};
const THREADS = { brash: ['#e0342f', '#ff9a3c', '#ffd23c'], sly: ['#8a4fd0', '#c79bff', '#3d1f7a'], cute: ['#ff6fa8', '#ffd23c', '#fff'], signature: ['#ffd23c', '#fff', '#ff3d7f', '#2fd0c0'], heal: ['#2fd0c0', '#aef7ee'], gold: ['#f2c14e', '#fff3c4', '#b57feb'] };

export const url = (name) => `url("${new URL(`${name}.webp`, ART).href}")`;
export const icon = (key) => `<span class="icon" style="background-position-x:${ICONS.indexOf(key) * 12.5}%"></span>`;
/** Inline style that shows one pose of a pet, facing right unless `left`. */
export function mug(id, pose, left = false) {
  return `background-image:${url(`pet-${id}`)};background-position:${POSES.indexOf(pose) * 20}% 100%;${(PETS[id].faces === 1) === left ? 'transform:scaleX(-1);' : ''}`.replaceAll('"', "'");
}
const loaded = {};
/** Fetch pictures before they are needed, so nobody pops in late. */
export function preload(names) {
  return Promise.all(names.map((n) => (loaded[n] ??= new Promise((done) => {
    const img = new Image();
    img.onload = img.onerror = () => (img.decode ? img.decode().catch(() => {}).then(done) : done());
    img.src = new URL(`${n}.webp`, ART);
  }))));
}
export const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });

export function createView({ calm }) {
  const $ = (id) => document.getElementById(id);
  const game = $('game'), els = { us: $('us'), them: $('them') };
  const who = { us: null, them: null };
  const canvas = $('threads'), c = canvas.getContext('2d');
  let look = 1;

  // ---- Pets ---------------------------------------------------------------
  function pose(side, name) {
    els[side].firstElementChild.style.backgroundPosition = `${POSES.indexOf(name) * 20}% 0`;
    els[side].classList.toggle('done', name === 'tired');
  }
  function cast(side, id) {
    who[side] = id;
    const el = els[side], i = el.firstElementChild;
    i.style.backgroundImage = url(`pet-${id}`);
    // The strip is mirrored, not the box, so moves can use plain left and right.
    i.style.scale = (PETS[id].faces === 1) === (side === 'us') ? '1 1' : '-1 1';
    pose(side, 'ready');
  }
  function move(side, frames, options) {
    const dir = side === 'us' ? 1 : -1;
    const turned = frames.map((f) => ({ ...f, transform: `translate(${(f.x ?? 0) * dir}cqw, ${f.y ?? 0}cqh) rotate(${(f.r ?? 0) * dir}deg) scale(${f.sx ?? f.s ?? 1}, ${f.sy ?? f.s ?? 1})` }));
    for (const f of turned) for (const k of ['x', 'y', 'r', 's', 'sx', 'sy']) delete f[k];
    return els[side].animate(turned, { fill: 'forwards', easing: 'ease-out', ...options, duration: calm ? Math.min(options.duration, 180) : options.duration }).finished;
  }
  const spot = (side) => ({ x: side === 'us' ? 27 : 73, y: 48 }); // middle of a pet, in percent

  // Each attitude has its own way of getting across the stage.
  const APPROACH = {
    brash: [{}, { x: -9, r: -8, sx: 1.12, sy: 0.88, offset: 0.4 }, { x: 14, r: 6 }],
    sly: [{}, { x: -6, y: 1, offset: 0.25, opacity: 0.35 }, { x: 5, y: -5, offset: 0.65, opacity: 0.35 }, { x: 13, opacity: 1 }],
    cute: [{}, { y: -6, r: 7, offset: 0.3 }, { x: 5, y: 0, r: -7, offset: 0.55 }, { x: 8, y: -5, r: 5, offset: 0.8 }, { x: 11 }],
    signature: [{}, { x: -11, sx: 1.2, sy: 0.78, offset: 0.3 }, { x: -2, y: -17, r: -14, s: 1.25, offset: 0.7 }, { x: 13, s: 1.18 }],
  };
  function approach(side, attitude) {
    pose(side, attitude === 'signature' ? 'win' : attitude);
    els[side].style.zIndex = 2;
    return move(side, APPROACH[attitude], { duration: attitude === 'signature' ? 760 : 520 });
  }
  function strike(side, attitude) {
    return move(side, [{ x: 13 }, { x: attitude === 'cute' ? 19 : 29, s: 1.12, r: attitude === 'brash' ? 10 : 0 }, { x: 13 }], { duration: 260 });
  }
  function recoil(side, attitude, amount) {
    const far = Math.min(18, 7 + amount);
    burst(side, attitude, 12 + amount * 4);
    if (!calm) game.animate([{ transform: 'none' }, { transform: `translate(${far / 3}px, -${far / 3}px)` }, { transform: `translate(-${far / 3}px, ${far / 4}px)` }, { transform: 'none' }], { duration: 170 });
    return move(side, [{ x: 0, sx: 0.78, sy: 1.16, filter: 'brightness(2.6)' }, { x: -far, r: -13, offset: 0.4, filter: 'none' }, { x: -3, r: 4, offset: 0.75 }, {}], { duration: 460 });
  }
  function home(side) {
    els[side].style.zIndex = '';
    pose(side, 'ready');
    return move(side, [{}], { duration: 200 });
  }
  async function smoko(side) {
    await move(side, [{}, { y: -5, r: 9, offset: 0.35 }, { y: 0, sx: 1.12, sy: 0.85, offset: 0.7 }, {}], { duration: 620 });
    pose(side, 'tired');
  }
  async function enter(side, id) {
    await move(side, [{}, { x: -62 }], { duration: 300, easing: 'ease-in' });
    cast(side, id);
    await move(side, [{ x: -62 }, { x: 4, y: -9, offset: 0.7 }, { sx: 1.13, sy: 0.86, offset: 0.88 }, {}], { duration: 520 });
  }
  function cheer(side) {
    pose(side, 'win');
    return move(side, [{}, { y: -8, offset: 0.25 }, { sx: 1.08, sy: 0.9, offset: 0.5 }, { y: -8, offset: 0.75 }, {}], { duration: 900 });
  }

  // ---- Owners -------------------------------------------------------------
  const owner = (side, n) => {
    const el = $(side), last = side === 'hero' ? 1 : 2;
    el.style.backgroundPosition = `${(n / last) * 100}% 0`;
  };
  async function command(side) { // a shove of support from behind
    owner(side, 1);
    await wait(700);
    owner(side, 0);
  }

  // ---- Queue --------------------------------------------------------------
  function lineUp(count) {
    $('queue').innerHTML = Array.from({ length: count }, (_, i) => {
      const at = ((i + 0.5) / count) * 100;
      return `<i data-who="${(i * 7 + 2) % 4}" style="left:calc(${at}% - 3.3cqh);background-image:${url('queue').replaceAll('"', "'")};background-position:${(((i * 7 + 2) % 4) / 7) * 100}% 0;animation-delay:-${(i * 0.37) % 1.6}s;z-index:${i % 3}"></i>`;
    }).join('');
  }
  function cure(count) {
    [...$('queue').children].slice(0, count).forEach((el, i) => {
      if (el.classList.contains('cured')) return;
      el.classList.add('cured');
      el.style.backgroundPosition = `${((Number(el.dataset.who) + 4) / 7) * 100}% 0`;
      const at = ((i + 0.5) / $('queue').children.length) * 100;
      spray(at, 64, THREADS.heal, 9);
    });
  }

  // ---- Flying thread -------------------------------------------------------
  let bits = [], running = false;
  function spray(x, y, colours, n) {
    if (calm) return;
    const w = canvas.width, h = canvas.height;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = (0.25 + Math.random()) * h * 0.55;
      bits.push({ x: (x / 100) * w, y: (y / 100) * h, vx: Math.cos(a) * v, vy: Math.sin(a) * v - h * 0.22, a: Math.random() * 6, va: (Math.random() - 0.5) * 16, len: h * (0.012 + Math.random() * 0.022), curl: (Math.random() - 0.5) * 1.6, life: 0.55 + Math.random() * 0.5, colour: colours[i % colours.length] });
    }
    if (!running) { running = true; last = performance.now(); requestAnimationFrame(fly); }
  }
  let last = 0;
  function fly(now) {
    const dt = Math.min(0.04, (now - last) / 1000); last = now;
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.lineCap = 'round'; c.lineWidth = canvas.height * 0.0042;
    bits = bits.filter((b) => (b.life -= dt) > 0);
    for (const b of bits) {
      b.vy += canvas.height * 1.5 * dt; b.vx *= 0.985; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt;
      const dx = Math.cos(b.a) * b.len, dy = Math.sin(b.a) * b.len;
      c.globalAlpha = Math.min(1, b.life * 4); c.strokeStyle = b.colour;
      c.beginPath(); c.moveTo(b.x - dx, b.y - dy);
      c.quadraticCurveTo(b.x - dy * b.curl, b.y + dx * b.curl, b.x + dx, b.y + dy); c.stroke();
    }
    c.globalAlpha = 1;
    if (bits.length) requestAnimationFrame(fly); else running = false;
  }
  function burst(side, kind, n) { const p = spot(side); spray(p.x, p.y, THREADS[kind] ?? THREADS.gold, n); }
  function resize() {
    const r = $('stage').getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
    canvas.width = r.width * d; canvas.height = r.height * d;
  }

  // ---- Numbers and patches --------------------------------------------------
  function pop(side, text, className = '') {
    const el = document.createElement('b'), p = spot(side);
    el.textContent = text; el.className = className;
    el.style.left = `${p.x + (className ? 9 : 0)}%`; el.style.top = `${p.y - 12}%`;
    $('pops').append(el);
    el.animate([{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1.35)', opacity: 1, offset: 0.2 }, { transform: 'scale(1)', offset: 0.35 }, { transform: 'translateY(-5cqh)', opacity: 1, offset: 0.8 }, { transform: 'translateY(-7cqh)', opacity: 0 }], { duration: 1000 }).finished.then(() => el.remove());
  }
  /** The two attitudes meet in the middle, and the winner flattens the loser. */
  function patches(mine, theirs, outcome) {
    for (const [side, key, from] of [['us', mine, 27], ['them', theirs, 73]]) {
      const el = document.createElement('div'), dir = side === 'us' ? 1 : -1;
      const wins = outcome === 'tie' ? null : (outcome === 'won') === (side === 'us');
      el.className = 'patch'; el.innerHTML = icon(key);
      Object.assign(el.firstChild.style, { width: '100%', height: '100%' });
      el.style.left = `${from}%`; el.style.top = '19%'; el.style.zIndex = wins ? 2 : 1;
      $('pops').append(el);
      const meet = `translateX(${dir * 14}cqw)`;
      el.animate([
        { transform: 'scale(0)' }, { transform: 'scale(1.1)', offset: 0.2 }, { transform: 'scale(1)', offset: 0.35 },
        { transform: `${meet} scale(1)`, offset: 0.5, opacity: 1 },
        wins === false ? { transform: `${meet} scale(1.5, .1)`, offset: 0.62, opacity: 0 } : { transform: `translateX(${dir * (wins ? 23 : 9)}cqw) scale(${wins ? 1.45 : 1})`, offset: 0.64, opacity: 1 },
        wins === false ? { transform: `${meet} scale(1.5, .1)`, opacity: 0 } : { transform: `translateX(${dir * (wins ? 23 : 9)}cqw) scale(${wins ? 1.2 : 0.9})`, opacity: 0 },
      ], { duration: 1250, easing: 'ease-out' }).finished.then(() => el.remove());
    }
  }

  // ---- Timing ring ----------------------------------------------------------
  let closing = null;
  /** Close the ring on a pet over `seconds`. The perfect moment is the end. */
  function ring(side, seconds, brace) {
    const el = $('ring'); // the pets have met in the middle by now
    el.style.left = side === 'us' ? '39%' : '61%'; el.style.bottom = '48%';
    el.className = brace ? 'on brace' : 'on';
    closing = el.lastElementChild.animate([{ transform: 'scale(2.2) rotate(0)' }, { transform: 'scale(1) rotate(60deg)', offset: 0.8 }, { transform: 'scale(.75) rotate(75deg)' }], { duration: seconds * 1250, fill: 'forwards' });
  }
  function ringOff() { $('ring').className = ''; closing?.cancel(); closing = null; }

  // ---- Cut-ins ---------------------------------------------------------------
  /** A band of satin with someone on it, saying something. Tap to move on. */
  function cutin({ side, art, frame, frames, ratio, name, text, colours, hold = 2600, flip = false }) {
    const el = $('cutin');
    el.hidden = false; el.className = side;
    el.innerHTML = '<div class="band"></div><div class="who"></div><blockquote><cite></cite><span></span></blockquote>';
    const [band, person, quote] = el.children;
    band.style.setProperty('--a', colours[0]); band.style.setProperty('--b', colours[1]);
    Object.assign(person.style, { aspectRatio: ratio, backgroundImage: url(art), backgroundSize: `${frames * 100}% 100%`, backgroundPosition: `${(frame / (frames - 1)) * 100}% 0`, scale: flip ? '-1 1' : '1 1' });
    quote.firstChild.textContent = name; quote.lastChild.textContent = text;
    const from = side === 'left' ? -1 : 1, quick = { duration: calm ? 1 : 300, easing: 'cubic-bezier(.2,.9,.3,1.15)', fill: 'backwards' };
    band.animate([{ transform: `translateX(${-from * 110}%)` }, { transform: 'none' }], quick);
    person.animate([{ transform: `translateX(${from * 100}cqw)` }, { transform: 'none' }], { ...quick, delay: calm ? 0 : 90 });
    quote.animate([{ opacity: 0, transform: 'translateY(20px)' }, { opacity: 1, transform: 'none' }], { ...quick, delay: calm ? 0 : 240 });
    return new Promise((done) => {
      const born = performance.now();
      const end = () => {
        if (performance.now() - born < 280) return; // the tap that opened it
        clearTimeout(timer); el.removeEventListener('pointerdown', end); removeEventListener('keydown', end);
        el.hidden = true; done();
      };
      const timer = setTimeout(end, Math.max(hold, 1100 + text.length * 48));
      el.addEventListener('pointerdown', end); addEventListener('keydown', end);
    });
  }
  const talk = {
    rival: (r, frame, text) => cutin({ side: 'right', art: `rival-${r.id}`, frame, frames: 3, ratio: '580 / 660', name: r.name, text, colours: COLOURS[r.id] }),
    hero: (text) => cutin({ side: 'left', art: `hero-${look}`, frame: 1, frames: 2, ratio: '680 / 660', name: 'The pharmacist', text, colours: ['#6b2c86', '#c0307a'] }),
    pet: (id, name, pose_, text, left = true, colours = ['#ffb02e', '#e02c78']) => cutin({ side: left ? 'left' : 'right', art: `pet-${id}`, frame: POSES.indexOf(pose_), frames: 6, ratio: '560 / 500', name, text, colours, flip: (PETS[id].faces === 1) !== left }),
  };

  return {
    setStage({ rival, us, them, queue, stage }) {
      look = stage;
      $('place').style.backgroundImage = url(`place-${rival}`);
      $('rival').style.backgroundImage = url(`rival-${rival}`); owner('rival', 0);
      $('hero').style.backgroundImage = url(`hero-${stage}`); owner('hero', 0);
      for (const el of Object.values(els)) { el.getAnimations().forEach((a) => a.cancel()); el.className = 'pet'; el.style.zIndex = ''; }
      cast('us', us); cast('them', them); lineUp(queue); $('pops').replaceChildren(); ringOff(); resize();
    },
    pose, approach, strike, recoil, home, smoko, enter, cheer, owner, command, cure, burst, spray, pop, patches, ring, ringOff, talk, resize, THREADS,
    mark: (side, name, on) => els[side].classList.toggle(name, on),
  };
}
