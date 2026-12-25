// Everything that moves on the stage of Pecking Order: the pets, their owners,
// the queue outside, the timing ring, cut-ins and the stitching when things land.
import { feel, impact } from '../../shared/epic.js';
import { paintAhead } from '../../shared/style.js';
import { voice } from '../../shared/voice.js';
import { PETS } from './config.js';

export const ART = new URL('../../../assets/battle/', import.meta.url);
export const POSES = ['ready', 'brash', 'sly', 'cute', 'tired', 'win'];
export const ICONS = ['brash', 'sly', 'cute', 'signature', 'nozombitol', 'calmadownadol', 'grrrglex', 'placebolol', 'factor5000'];
export const COLOURS = { // each rival's satin
  bulk: ['#f0601c', '#a3142e'], wellness: ['#5f9a5c', '#1d5136'], heritage: ['#a06cd0', '#5b2167'],
  app: ['#4b93d6', '#24406e'], night: ['#3b3f9c', '#1b1242'], franchise: ['#b8141f', '#200609'],
};
const THREADS = { brash: ['#e0342f', '#ff9a3c', '#ffd23c'], sly: ['#8a4fd0', '#c79bff', '#3d1f7a'], cute: ['#ff6fa8', '#ffd23c', '#ffd3e4'], signature: ['#ffd23c', '#ff3d7f', '#fff0cc', '#2fd0c0'], heal: ['#2fd0c0', '#aef7ee', '#0e8f8a'], gold: ['#f2c14e', '#fff3c4', '#b57feb'] };
const INK = '#1c0a26';
// How each kind of hit is sewn: petals, how fat they are, how they lean, and
// how uneven they are.
const STITCH = {
  brash: { n: 12, fat: 1, lean: 0, rough: 0.34 }, sly: { n: 9, fat: 1.2, lean: 0.75, rough: 0.1 }, cute: { n: 6, fat: 1.35, lean: 0.12, rough: 0 },
  signature: { n: 14, fat: 1.15, lean: 0.3, rough: 0.22 }, heal: { n: 9, fat: 1.2, lean: 0.4, rough: 0.12 }, gold: { n: 10, fat: 1, lean: 0.2, rough: 0.15 },
};

export const url = (name) => `url("${new URL(`${name}.webp`, ART).href}")`;
export const icon = (key) => `<span class="icon" style="background-position-x:${ICONS.indexOf(key) * 12.5}%"></span>`;
/** Inline style that shows one pose of a pet, facing right unless `left`. */
export function mug(id, pose, left = false) {
  return `background-image:${url(`pet-${id}`)};background-position:${POSES.indexOf(pose) * 20}% 100%;${(PETS[id].faces === 1) === left ? 'transform:scaleX(-1);' : ''}`.replaceAll('"', "'");
}
const loaded = {};
/** Fetch pictures before they are needed, so nobody pops in late. */
export function preload(names) {
  const painted = paintAhead(names.map((n) => new URL(`${n}.webp`, ART).href));
  return Promise.all([painted, ...names.map((n) => (loaded[n] ??= new Promise((done) => {
    const img = new Image();
    img.onload = img.onerror = () => (img.decode ? img.decode().catch(() => {}).then(done) : done());
    img.src = new URL(`${n}.webp`, ART);
  })))]);
}
export const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });

export function createView() {
  const $ = (id) => document.getElementById(id);
  const game = $('game'), els = { us: $('us'), them: $('them') };
  const who = { us: null, them: null };
  const canvas = $('threads'), stage = $('stage'), c = canvas.getContext('2d');
  canvas.dataset.blank = ''; // nothing on it, so an art style can rest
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
    return els[side].animate(turned, { fill: 'forwards', easing: 'ease-out', ...options, duration: feel.calm ? Math.min(options.duration, 180) : options.duration }).finished;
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
  /** Somebody was hit. `weight` is 0 to 1. Our side coming off worse looks torn, not sewn. */
  function recoil(side, attitude, amount, weight = 0.3) {
    const far = Math.min(24, 7 + amount * (0.8 + weight * 0.4)), at = spot(side), ours = side === 'us';
    impact.hit(weight, { at });
    if (attitude === 'signature') needle(ours ? 'them' : 'us', side, ours ? THREADS.sly : THREADS.signature);
    if (ours) { tear(at.x, at.y, 17 + weight * 20); hurt(weight); spray(at.x, at.y, ['#2a0f3d', '#6b2c86', '#b57feb'], 8 + amount * 2, 0.7); }
    else {
      if (attitude !== 'heal') rosette(at.x, at.y, 14 + weight * 15, attitude, 0.45 + weight * 0.4);
      burst(side, attitude, Math.round(8 + weight * 44));
      if (weight === 1) wash(0.55, attitude === 'heal' ? '#b8fff2' : '#fff3c4');
    }
    const bright = feel.calm ? 'none' : 'brightness(1.9)';
    return move(side, [{ x: 0, sx: 0.78, sy: 1.16, filter: bright }, { x: -far, r: -13 - weight * 10, offset: 0.4, filter: 'none' }, { x: -3, r: 4, offset: 0.75 }, {}], { duration: 420 + weight * 160 });
  }
  function home(side) {
    els[side].style.zIndex = '';
    pose(side, 'ready');
    return move(side, [{}], { duration: 200 });
  }
  async function smoko(side) {
    const at = spot(side);
    if (side === 'them') { impact.hit(1, { at, quiet: true }); hoop(at.x, at.y + 2); burst(side, 'gold', 60); wash(0.5, '#fff3c4'); }
    else { impact.hit(0.8, { at }); hurt(1); }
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
  /** One more person in the queue comes good. `hot` is 0 to 1, as the row grows. */
  function cure(i, hot = 0) {
    const el = $('queue').children[i];
    if (!el || el.classList.contains('cured')) return;
    el.classList.add('cured');
    el.style.backgroundPosition = `${((Number(el.dataset.who) + 4) / 7) * 100}% 0`;
    const x = ((i + 0.5) / $('queue').children.length) * 100;
    if (!feel.calm) el.animate([{ scale: '1' }, { scale: '1.7 1.45', offset: 0.25 }, { scale: '.9 1.1', offset: 0.6 }, { scale: '1' }], { duration: 380, easing: 'ease-out' });
    impact.hit(0.16 + hot * 0.12, { at: { x, y: 64 } });
    posy(x, 64, 8.5 + hot * 4);
    spray(x, 63, THREADS.heal, 7 + Math.round(hot * 6), 0.6);
  }

  // ---- Stitching -----------------------------------------------------------
  // Everything here is thread on one canvas: a dark line, a coloured one on top
  // and a thin bright one, in as few strokes as will do. Places are in percent
  // of the stage, sizes in percent of its height.
  let bits = [], sewn = [], blank = true;
  function spray(x, y, colours, n, power = 1) {
    const w = canvas.width, h = canvas.height;
    if (feel.calm) { n = Math.ceil(n / 3); power *= 0.3; }
    n = Math.min(n, 200 - bits.length);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = (0.25 + Math.random()) * h * 0.55 * power;
      bits.push({ x: (x / 100) * w, y: (y / 100) * h, vx: Math.cos(a) * v, vy: Math.sin(a) * v - h * 0.22 * power, fall: power < 0.5 ? 0.25 : 1.5, a: Math.random() * 6, va: (Math.random() - 0.5) * 16 * power, len: h * (0.012 + Math.random() * 0.022), curl: (Math.random() - 0.5) * 1.6, life: 0.55 + Math.random() * 0.5, colour: colours[i % colours.length] });
    }
  }
  function burst(side, kind, n) { const p = spot(side); spray(p.x, p.y, THREADS[kind] ?? THREADS.gold, n); }
  const sew = (life, paint) => { if (sewn.length < 26) sewn.push({ life, paint, t: 0 }); };
  const thread = (width, colour, on = c) => { on.lineWidth = width; on.strokeStyle = colour; on.stroke(); };
  const out = (t) => 1 - (1 - t) ** 3;

  /** A flower in satin stitch, sewn from the middle and then unpicked. */
  function rosette(x, y, r, kind, life, hollow = 0.3) {
    const turn = Math.random() * 6;
    sew(life, (t, u, w) => {
      const gone = feel.calm ? 0 : Math.max(0, (t - 0.55) / 0.45) ** 2;
      c.globalAlpha = Math.min(1, (1 - t) * 3) * (feel.calm ? 0.75 * Math.min(1, t * 6) : 1);
      flower(c, kind, (x / 100) * w, y * u, r * u, u, turn, feel.calm ? 1 : out(Math.min(1, t * 3.6)), hollow + (1 - hollow) * gone);
    });
  }
  /** The small one for a cure is drawn once and kept, as a whole queue can come good at once. */
  let small = null;
  function posy(x, y, r) {
    const turn = Math.random() * 6;
    sew(0.5, (t, u, w) => {
      const R = r * u * (feel.calm ? 1 : 0.35 + 0.75 * out(Math.min(1, t * 2.4)));
      c.save(); c.translate((x / 100) * w, y * u); c.rotate(turn + (feel.calm ? 0 : t * 0.7));
      c.globalAlpha = Math.min(1, (1 - t) * 2.5) * (feel.calm ? 0.75 * Math.min(1, t * 6) : 1);
      c.drawImage(small, -R * 1.1, -R * 1.1, R * 2.2, R * 2.2); c.restore();
    });
  }
  function flower(c, kind, X, Y, R, u, turn, grown, from) {
    const { n, fat, lean, rough } = STITCH[kind] ?? STITCH.gold, colours = THREADS[kind] ?? THREADS.gold, half = (Math.PI / n) * fat * 0.62;
    // Each petal is a leaf round a bent rib, `v` along it and `side` across it.
    const place = (i, v, side) => {
      const far = R * grown * (1 - ((i * 5) % 4) * 0.3 * rough), near = R * from, d = near + (far - near) * v;
      const a = turn + (i / n) * Math.PI * 2 + lean * v * v, wide = side * R * half * grown * Math.sin(Math.PI * v ** 0.75) * 0.72;
      return [X + Math.cos(a) * d - Math.sin(a) * wide, Y + Math.sin(a) * d + Math.cos(a) * wide];
    };
    const leaves = (each) => {
      c.beginPath();
      for (let i = each ?? 0; i < n; i += each === undefined ? 1 : colours.length) {
        c.moveTo(...place(i, 0, 0));
        for (let v = 1; v <= 7; v++) c.lineTo(...place(i, v / 8, 1));
        c.lineTo(...place(i, 1, 0));
        for (let v = 7; v >= 1; v--) c.lineTo(...place(i, v / 8, -1));
        c.closePath();
      }
    };
    if (from >= grown) return;
    leaves(); thread(u * 1.5, INK, c);
    for (let i = 0; i < colours.length; i++) { leaves(i); c.fillStyle = colours[i]; c.fill(); }
    for (const [shift, colour] of [[0, '#1c0a264d'], [0.045, '#ffffff66']]) { // the threads, laid from the rib out
      c.beginPath();
      for (let i = 0; i < n; i++) for (let v = 1; v <= 8; v++) for (const side of [-1, 1]) { const at = v * 0.1 + shift; c.moveTo(...place(i, at, 0)); c.lineTo(...place(i, Math.min(1, at + 0.14), side * 0.95)); }
      thread(Math.max(1, R * 0.018), colour, c);
    }
    leaves(); thread(u * 0.45, '#ffe9b0', c);
  }

  /** A signature is sewn on: a gold needle loops across, trailing thread. */
  function needle(from, to, colours) {
    if (feel.calm) return;
    const a = spot(from), z = spot(to), dir = Math.sign(z.x - a.x), far = Math.abs(z.x - a.x) + 46;
    const at = (p, u, w) => { const s = p * Math.PI * 5; return [((a.x + dir * (p * far - 12 - Math.sin(s) * 9)) / 100) * w, (a.y - 3 + Math.cos(s) * 11 - Math.sin(p * 3) * 7) * u]; };
    sew(0.85, (t, u, w) => {
      const head = Math.min(1, t * 2.1), tail = Math.max(0, (t - 0.6) / 0.4);
      const line = () => { c.beginPath(); for (let i = 0; i <= 60; i++) { const p = tail + ((head - tail) * i) / 60; c.lineTo(...at(p, u, w)); } };
      if (head > tail) { line(); thread(u * 2.7, INK); thread(u * 1.7, colours[0]); thread(u * 0.4, '#fffc'); }
      if (head >= 1) return;
      const [x, y] = at(head, u, w), [bx, by] = at(head - 0.01, u, w);
      c.save(); c.translate(x, y); c.rotate(Math.atan2(y - by, x - bx));
      c.beginPath(); c.moveTo(-u * 2, -u * 0.8); c.lineTo(u * 11, 0); c.lineTo(-u * 2, u * 0.8); c.closePath();
      thread(u * 0.9, INK); c.fillStyle = '#fff3c4'; c.fill(); c.restore();
    });
  }

  /** A split seam, with the threads hanging out. */
  function tear(x, y, wide) {
    const n = 9, jag = Array.from({ length: n + 1 }, (_, i) => (i % 2 ? 1 : -1) * (0.5 + Math.random() * 0.5));
    sew(0.75, (t, u, w) => {
      const open = (feel.calm ? 1 : out(Math.min(1, t * 5))) * (1 - Math.max(0, (t - 0.5) / 0.5) ** 2), X = (x / 100) * w, Y = y * u;
      const side = (i, up) => { const k = i / n, gap = Math.sin(k * Math.PI) * 4.6 * open; return [X + (k - 0.5) * wide * 1.6 * u, Y + (jag[i] * 1.5 + (0.5 - k) * 13 + up * gap) * u]; };
      c.globalAlpha = Math.min(1, (1 - t) * 3) * (feel.calm ? 0.6 : 1);
      c.beginPath();
      for (let i = 0; i <= n; i++) c.lineTo(...side(i, -1));
      for (let i = n; i >= 0; i--) c.lineTo(...side(i, 1));
      c.closePath(); c.fillStyle = INK; c.fill(); thread(u * 0.7, '#d9b8ff');
      c.beginPath();
      for (let i = 1; i < n; i++) for (const up of [-1, 1]) { const [a, b] = side(i, up); c.moveTo(a, b); c.quadraticCurveTo(a + jag[i] * u * 2, b + u * 2, a + jag[i] * u, b + (3 + Math.abs(jag[i]) * 3) * u * open); }
      thread(u * 0.42, '#b57feb');
    });
  }

  /** The rival's pet is done: a wooden hoop drops round it, like finished work. */
  function hoop(x, y) {
    sew(2.1, (t, u, w) => {
      const drop = Math.min(1, t * 5.5), k = feel.calm ? 1 : drop < 1 ? 2.3 - 1.3 * drop * drop : 1 + 0.07 * Math.sin((t - 0.18) * 60) * Math.max(0, 1 - (t - 0.18) * 6);
      const X = (x / 100) * w, Y = y * u, R = Math.min(18.5 * u, w * 0.25) * k;
      c.globalAlpha = Math.min(1, t * 9, (1 - t) * 4);
      c.beginPath(); c.arc(X, Y, R, 0, 7); c.fillStyle = '#12817a'; c.fill();
      c.beginPath(); // its cloth, in rows of running stitch
      for (let i = -4; i <= 4; i++) { const v = (i / 5) * R, half = Math.sqrt(R * R - v * v) * 0.93; c.moveTo(X - half, Y + v); c.lineTo(X + half, Y + v); }
      c.setLineDash([u * 1.7, u * 1.2]); thread(u * 0.5, '#5effe2'); c.setLineDash([]);
      c.fillStyle = '#f2c14e'; c.strokeStyle = INK; c.lineWidth = u * 0.6;
      c.beginPath(); c.rect(X - u * 1.6, Y - R - u * 3.6, u * 3.2, u * 3.4); c.fill(); c.stroke(); // the screw
      c.beginPath(); c.arc(X, Y, R, 0, 7); thread(u * 3.2, INK); thread(u * 2, '#d99a3c'); thread(u * 0.5, '#ffe9b0');
    });
  }

  /** Maximum Daily Dose: a wave in teal satin stitch rolls over the whole stage. */
  function wave() {
    const tones = ['#0b6f6c', '#17a99f', '#2fd0c0', '#8ff5ea', '#1fb5a6'], N = 34;
    wash(0.6, '#b8fff2');
    sew(1.25, (t, u, w) => {
      const front = feel.calm ? 2 : t * 2.15, step = (w * 1.3) / N;
      const rows = (width, colour, each) => {
        c.beginPath();
        for (let i = 0; i < N; i++) {
          if (each !== undefined && i % tones.length !== each) continue;
          const age = front - (i / N) * 1.12;
          if (age <= 0) continue;
          const up = Math.min(1, age * 4), away = feel.calm ? 0 : Math.max(0, (age - 0.42) / 0.5);
          if (away >= 1) continue;
          const x = i * step - w * 0.1, crest = 34 + Math.sin(i * 0.56) * 6 + Math.sin(i * 1.9) * 2, foot = 77;
          const y0 = foot - (foot - crest) * out(up), y1 = foot - (foot - crest) * away * away;
          if (y1 <= y0) continue;
          c.moveTo(x + step * 2.6 * up, y0 * u);
          c.bezierCurveTo(x + step * 4.4, (y0 + 7) * u, x - step, (y0 + y1) * 0.5 * u, x, y1 * u);
        }
        thread(width, colour);
      };
      c.globalAlpha = feel.calm ? Math.sin(t * Math.PI) * 0.55 : Math.min(1, (1 - t) * 4);
      rows(step * 1.9, INK);
      tones.forEach((tone, i) => rows(step * 1.25, tone, i));
      rows(Math.max(1, step * 0.1), '#ffffff80');
      if (feel.calm) return;
      c.beginPath(); // the foam, in gold knots
      for (let i = 0; i < N; i++) {
        const age = front - (i / N) * 1.12;
        if (age < 0.08 || age > 0.75) continue;
        const x = (i + 2.5) * step - w * 0.1, y = 33.5 + Math.sin(i * 0.56) * 6 + Math.sin(i * 1.9) * 2, r = u * (0.75 + (i % 3) * 0.3);
        for (const [dx, dy] of [[0, 0], [(i % 2 ? 1 : -1) * 1.6, -1.6 - age * 6]]) { c.moveTo(x + dx * u + r, (y + dy) * u); c.arc(x + dx * u, (y + dy) * u, r, 0, 7); }
      }
      thread(u * 0.9, INK); c.fillStyle = '#ffd23c'; c.fill();
    });
  }
  function triumph() {
    const p = spot('us');
    impact.hit(0.7, { at: p });
    rosette(p.x, p.y - 2, 27, 'signature', 1.3, 0.55);
    spray(50, 30, THREADS.signature, 60);
  }

  // ---- Every frame ----------------------------------------------------------
  let rate = 1, moved = false;
  function draw(dt) {
    const now = dt ? impact.time(dt) / dt : rate;
    // Hit-stop and slow motion reach everything on the stage but the timing ring.
    if (now !== 1 || rate !== 1) for (const a of stage.getAnimations({ subtree: true })) if (a !== closing && a.playbackRate !== now) a.playbackRate = now;
    rate = now;
    const { x, y, zoom } = impact.kick;
    if (x || y || zoom !== 1) { stage.style.transform = `translate(${x * 9}px, ${y * 9}px) scale(${zoom + Math.hypot(x, y) * 0.03})`; moved = true; } else if (moved) { stage.style.transform = ''; moved = false; }
    dt *= rate;
    if (!bits.length && !sewn.length) { if (!blank) { c.clearRect(0, 0, canvas.width, canvas.height); canvas.dataset.blank = ''; } blank = true; return; }
    if (blank) delete canvas.dataset.blank;
    blank = false;
    const w = canvas.width, h = canvas.height;
    c.clearRect(0, 0, w, h);
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (const s of sewn) { s.t += dt / s.life; if (s.t < 1) { s.paint(s.t, h / 100, w); c.globalAlpha = 1; } }
    sewn = sewn.filter((s) => s.t < 1);
    c.lineWidth = h * 0.0042;
    bits = bits.filter((b) => (b.life -= dt) > 0);
    for (const b of bits) {
      b.vy += h * b.fall * dt; b.vx *= 0.985; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt;
      const dx = Math.cos(b.a) * b.len, dy = Math.sin(b.a) * b.len;
      c.globalAlpha = Math.min(1, b.life * 4); c.strokeStyle = b.colour;
      c.beginPath(); c.moveTo(b.x - dx, b.y - dy);
      c.quadraticCurveTo(b.x - dy * b.curl, b.y + dx * b.curl, b.x + dx, b.y + dy); c.stroke();
    }
    c.globalAlpha = 1;
  }
  function resize() {
    const d = Math.min(2, devicePixelRatio || 1);
    canvas.width = stage.offsetWidth * d; canvas.height = stage.offsetHeight * d;
    small = document.createElement('canvas');
    const u = canvas.height / 100, R = u * 11, g = small.getContext('2d');
    small.width = small.height = Math.max(1, Math.ceil(R * 2.2));
    g.lineCap = g.lineJoin = 'round';
    flower(g, 'heal', small.width / 2, small.width / 2, R, u, 0, 1, 0.45);
  }
  /** The one full-screen flash. It keeps to the shared limit. */
  function wash(strength, colour) {
    const v = impact.flash(strength);
    if (!v) return;
    $('wash').className = ''; $('wash').style.background = colour;
    $('wash').animate([{ opacity: v }, { opacity: 0 }], { duration: 320, easing: 'ease-out' });
  }
  /** Coming off worse draws the light out of the stage instead. */
  function hurt(weight) {
    $('wash').className = 'hurt'; $('wash').style.background = '';
    $('wash').animate([{ opacity: 0 }, { opacity: 0.45 + weight * 0.5, offset: feel.calm ? 0.4 : 0.08 }, { opacity: 0 }], { duration: 700 + weight * 400 });
  }

  // ---- Numbers and patches --------------------------------------------------
  function pop(side, text, className = '', weight = 0) {
    const el = document.createElement('b'), p = spot(side);
    el.textContent = text; el.className = className;
    if (weight) el.style.fontSize = `${8 + weight * 8}cqh`;
    el.style.left = `${p.x + (className ? 9 : 0)}%`; el.style.top = `${p.y - 12}%`;
    $('pops').append(el);
    el.animate([{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1.35)', opacity: 1, offset: 0.2 }, { transform: 'scale(1)', offset: 0.35 }, { transform: 'translateY(-5cqh)', opacity: 1, offset: 0.8 }, { transform: 'translateY(-7cqh)', opacity: 0 }], { duration: 1000 }).finished.then(() => el.remove());
  }
  /** A satin ribbon across the stage, for a long row of cures. */
  function milestone(text, tier) {
    const el = document.createElement('div');
    el.className = 'ribbon'; el.innerHTML = '<b></b>'; el.firstChild.textContent = text;
    el.style.setProperty('--big', Math.min(1.3, 0.94 + tier * 0.06));
    $('pops').querySelector('.ribbon')?.remove();
    $('pops').append(el);
    impact.hit(0.55, { quiet: true });
    spray(50, 27, THREADS.gold, 24 + tier * 5);
    const frames = feel.calm ? [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }]
      : [{ transform: 'scaleX(0) rotate(-3deg)' }, { transform: 'scaleX(1.08) rotate(-3deg)', offset: 0.13 }, { transform: 'rotate(-3deg)', offset: 0.2 }, { transform: 'rotate(-3deg)', offset: 0.86 }, { transform: 'scaleX(0) rotate(-3deg)' }];
    el.animate(frames, { duration: 1500, easing: 'ease-out' }).finished.then(() => el.remove());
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
  function cutin({ side, voice: who, art, frame, frames, ratio, name, text, colours, hold = 2600, flip = false }) {
    const el = $('cutin');
    el.hidden = false; el.className = side;
    el.innerHTML = '<div class="band"></div><div class="who"></div><blockquote><cite></cite><span></span></blockquote>';
    const [band, person, quote] = el.children;
    band.style.setProperty('--a', colours[0]); band.style.setProperty('--b', colours[1]);
    Object.assign(person.style, { aspectRatio: ratio, backgroundImage: url(art), backgroundSize: `${frames * 100}% 100%`, backgroundPosition: `${(frame / (frames - 1)) * 100}% 0`, scale: flip ? '-1 1' : '1 1' });
    quote.firstChild.textContent = name; quote.lastChild.textContent = text;
    voice.say(who, text);
    const from = side === 'left' ? -1 : 1, quick = { duration: feel.calm ? 1 : 300, easing: 'cubic-bezier(.2,.9,.3,1.15)', fill: 'backwards' };
    band.animate([{ transform: `translateX(${-from * 110}%)` }, { transform: 'none' }], quick);
    person.animate([{ transform: `translateX(${from * 100}cqw)` }, { transform: 'none' }], { ...quick, delay: feel.calm ? 0 : 90 });
    quote.animate([{ opacity: 0, transform: 'translateY(20px)' }, { opacity: 1, transform: 'none' }], { ...quick, delay: feel.calm ? 0 : 240 });
    return new Promise((done) => {
      const born = performance.now();
      const end = () => {
        if (performance.now() - born < 280) return; // the tap that opened it
        clearTimeout(timer); el.removeEventListener('pointerdown', end); removeEventListener('keydown', end);
        el.hidden = true; voice.stop(); done();
      };
      const timer = setTimeout(end, Math.max(hold, 1100 + text.length * 48));
      el.addEventListener('pointerdown', end); addEventListener('keydown', end);
    });
  }
  const talk = {
    rival: (r, frame, text) => cutin({ side: 'right', voice: r.id, art: `rival-${r.id}`, frame, frames: 3, ratio: '580 / 660', name: r.name, text, colours: COLOURS[r.id] }),
    hero: (text) => cutin({ side: 'left', voice: 'hero', art: `hero-${look}`, frame: 1, frames: 2, ratio: '680 / 660', name: 'The pharmacist', text, colours: ['#6b2c86', '#c0307a'] }),
    pet: (id, name, pose_, text, left = true, colours = ['#ffb02e', '#e02c78']) => cutin({ side: left ? 'left' : 'right', voice: id, art: `pet-${id}`, frame: POSES.indexOf(pose_), frames: 6, ratio: '560 / 500', name, text, colours, flip: (PETS[id].faces === 1) !== left }),
  };

  return {
    setStage({ rival, us, them, queue, stage }) {
      look = stage;
      $('place').style.backgroundImage = url(`place-${rival}`);
      $('rival').style.backgroundImage = url(`rival-${rival}`); owner('rival', 0);
      $('hero').style.backgroundImage = url(`hero-${stage}`); owner('hero', 0);
      for (const el of Object.values(els)) { el.getAnimations().forEach((a) => a.cancel()); el.className = 'pet'; el.style.zIndex = ''; }
      cast('us', us); cast('them', them); lineUp(queue); $('pops').replaceChildren(); bits = []; sewn = []; ringOff(); resize();
    },
    pose, approach, strike, recoil, home, smoko, enter, cheer, owner, command, cure, triumph, milestone, wave, burst, pop, patches, ring, ringOff, talk, resize, draw,
    mark: (side, name, on) => els[side].classList.toggle(name, on),
  };
}
