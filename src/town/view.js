// Draws the town in whichever look is on. Everything is placed in art pixels.
// The pixel look draws one canvas pixel to each, which the page then scales up in
// whole steps so every pixel stays square. The other looks draw up to three.
import { feel } from '../shared/epic.js';
import { MARKS } from '../shared/gesture.js';
import { WORLD, BUILDINGS, PROPS, BRIDGES, PLACES, RIVER, RIVAL_SPOTS, INTERN_SPOTS, SIGN_SPOTS } from './layout.js';
import { CHUNK } from './ground.js';
import { quickSampler, GRASS } from './terrain.js';

const CELL_W = 48, CELL_H = 64, FRAMES = 8;
const PET_W = 31, PET_H = 28, PETS = ['echidna', 'platypus', 'wombat', 'bluetongue', 'quokka']; // the pets sheet, left to right
const TAU = Math.PI * 2;

/** Which row of a walking sheet faces this way, and whether to mirror it. */
export function facing(angle) {
  // Rows run from facing us (0) round to facing away (4).
  const turn = Math.round(((Math.PI / 2 - angle + TAU * 2) % TAU) / (Math.PI / 4)) % 8;
  return turn <= 4 ? { row: turn, flip: false } : { row: 8 - turn, flip: true };
}

export function createView(canvas, { atlas, trees }) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const view = { w: 0, h: 0, x: 0, y: 0, z: 1, css: 1 };
  let look = null, paint = null, ground = null, zoom = 1;
  const spot = atlas.things;
  let time = 0;
  const sparks = [], shots = [];
  const snap = (v) => Math.round(v * zoom) / zoom; // to a whole canvas pixel

  /** Where a sprite's picture is, in the look's own sheet or else the first one. */
  const art = (name) => {
    const [bx, by, w, h] = spot[name], at = look.spots[name];
    return at ? { img: look.things, x: at[0], y: at[1], w, h, k: look.res, pad: look.pad } : { img: look.plain, x: bx, y: by, w, h, k: 1, pad: 0 };
  };
  const put = (c, a, x, y) => c.drawImage(a.img, a.x - a.pad, a.y - a.pad, a.w * a.k + a.pad * 2, a.h * a.k + a.pad * 2, x - a.pad / a.k, y - a.pad / a.k, a.w + (a.pad * 2) / a.k, a.h + (a.pad * 2) / a.k);

  // Sprites a look tints: `lift` ones by name, and trees with another in front.
  // Each is painted once, when first needed.
  const tinted = new Map();
  function tint(name, [mode, colour, alpha]) {
    if (tinted.has(name)) return tinted.get(name);
    const a = art(name), c = document.createElement('canvas'), x = c.getContext('2d');
    const w = c.width = a.w * a.k + a.pad * 2, h = c.height = a.h * a.k + a.pad * 2;
    x.drawImage(a.img, a.x - a.pad, a.y - a.pad, w, h, 0, 0, w, h);
    x.globalCompositeOperation = mode; x.globalAlpha = alpha; x.fillStyle = colour; x.fillRect(0, 0, w, h);
    x.globalCompositeOperation = 'destination-in'; x.globalAlpha = 1; x.drawImage(a.img, a.x - a.pad, a.y - a.pad, w, h, 0, 0, w, h);
    const made = { ...a, img: c, x: a.pad, y: a.pad };
    tinted.set(name, made);
    return made;
  }
  const dressed = (o) => { const t = paint.lift?.[o.img] ?? (o.behind ? paint.behind : null); return t ? tint(o.img, t) : art(o.img); };

  // Long shadows, thrown to the right. Each is made once, when first needed.
  const shadows = new Map();
  function shadowOf(name) {
    if (shadows.has(name)) return shadows.get(name);
    const a = art(name), { lean, squash, colour } = paint.shadow, long = Math.round(a.h * lean), k = Math.min(2, a.k), c = document.createElement('canvas');
    c.width = (a.w + long) * k; c.height = Math.round(a.h * squash) * k;
    const x = c.getContext('2d');
    x.setTransform(k, 0, (-long / a.h) * k, c.height / a.h, long * k, 0);
    x.drawImage(a.img, a.x, a.y, a.w * a.k, a.h * a.k, 0, 0, a.w, a.h);
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = colour; x.fillRect(0, 0, c.width, c.height);
    const made = { c, w: c.width / k, h: c.height / k };
    shadows.set(name, made);
    return made;
  }
  let glow = null;
  function makeGlow() {
    if (!paint.glow) return null;
    const c = document.createElement('canvas');
    c.width = c.height = 96;
    const x = c.getContext('2d'), g = x.createRadialGradient(48, 48, 2, 48, 48, 48);
    for (const [at, colour] of paint.glow.stops) g.addColorStop(at, colour);
    x.fillStyle = g; x.fillRect(0, 0, 96, 96);
    return c;
  }

  const still = [
    ...BUILDINGS.map((b) => ({ ...b, img: b.id, big: true, fade: 1 })),
    ...[...PROPS, ...trees].map(([img, x, y]) => ({ img, x, y, fade: 1, big: spot[img][3] > 100 })),
  ].map((o) => ({ ...o, w: spot[o.img][2], h: spot[o.img][3] }));
  // Leafy trees with another one's leaves over them.
  const leafy = still.filter((o) => ['jaca', 'jaca2', 'fig'].includes(o.img));
  for (const o of leafy) o.behind = leafy.some((q) => q.y > o.y && q.y - q.h * 0.95 < o.y - o.h * 0.4 && Math.abs(q.x - o.x) < (q.w + o.w) * 0.42);

  const spans = BRIDGES.filter((b) => b.across).map((b) => ({ ...b, fade: 1 }));

  function resize() {
    const dpr = window.devicePixelRatio || 1, W = Math.round(innerWidth * dpr), H = Math.round(innerHeight * dpr);
    // Whole steps only. Phones see about 215 art pixels across, desktops more.
    const scale = Math.max(1, Math.round(Math.min(W / 215, H / 300)));
    zoom = view.z = Math.min(look.res, scale);
    view.css = scale / dpr;
    view.w = Math.ceil(W / scale); view.h = Math.ceil(H / scale);
    canvas.width = view.w * zoom; canvas.height = view.h * zoom;
    canvas.style.width = `${view.w * view.css}px`;
    canvas.style.height = `${view.h * view.css}px`;
    canvas.style.imageRendering = look.res === 1 ? 'pixelated' : 'auto';
    ctx.imageSmoothingEnabled = look.res > 1;
    ctx.imageSmoothingQuality = 'high';
    ground.zoom = zoom;
  }
  /** Put on a look: its pictures and the hand that paints with them. */
  function wear(next, floor) {
    look = next; paint = next.paint; ground = floor;
    shadows.clear(); tinted.clear();
    glow = makeGlow();
    resize();
  }

  const sprite = (name, x, y, flip = false, dy = 0, a = art(name)) => {
    const px = snap(x - a.w / 2 - view.x), py = snap(y - a.h + dy - view.y);
    if (px > view.w + 4 || py > view.h + 4 || px + a.w < -4 || py + a.h < -4) return;
    if (flip) { ctx.save(); ctx.translate(px + a.w, py); ctx.scale(-1, 1); put(ctx, a, 0, 0); ctx.restore(); } else put(ctx, a, px, py);
  };
  const petArt = (id) => { const k = look.pets.height / PET_H; return { img: look.pets, x: PETS.indexOf(id) * PET_W * k, y: 0, w: PET_W, h: PET_H, k, pad: 0 }; };
  const walker = (sheet, top, p, frame) => {
    const { row, flip } = facing(p.face), k = sheet.width / (CELL_W * FRAMES);
    const px = snap(p.x - CELL_W / 2 - view.x), py = snap(p.y - CELL_H + 3 - view.y);
    if (px > view.w || py > view.h || px + CELL_W < 0 || py + CELL_H < 0) return;
    ctx.save();
    ctx.translate(px + (flip ? CELL_W : 0), py);
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(sheet, frame * CELL_W * k, (top + row * CELL_H) * k, CELL_W * k, CELL_H * k, 0, 0, CELL_W, CELL_H);
    ctx.restore();
  };
  const inks = Object.fromEntries(Object.entries(MARKS).map(([name, [path, colour]]) => [name, [new Path2D(path), colour]]));
  /** Draw someone mid-gesture: `a` is what manners.js says they are doing, `way` is
   *  1 if they face right, and `high` is how tall they stand. */
  function posed(a, x, y, way, high, run) {
    if (!a) { run(); return; }
    const px = snap(x - view.x), py = snap(y - view.y);
    ctx.save();
    ctx.translate(px + snap(a.x * way * high * 0.01), py - snap(a.y * high * 0.01));
    ctx.rotate((a.tilt * way * Math.PI) / 180); ctx.scale(a.wide, a.tall); ctx.translate(-px, -py);
    run();
    ctx.restore();
    if (!a.mark) return;
    const [path, colour] = inks[a.mark], pop = Math.min(1, a.age / 0.16), k = 0.5 * pop * (a.age < 0.3 ? 1 + Math.sin(a.age * 10) * 0.3 : 1);
    ctx.save();
    ctx.translate(px + way * high * 0.1, py - high * 1.12); ctx.scale(k, k); ctx.translate(-12, -12);
    ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.strokeStyle = '#1d1026'; ctx.stroke(path); ctx.fillStyle = colour; ctx.fill(path);
    ctx.restore();
  }
  /** Someone from the story, who is drawn from their portrait. */
  const person = (img, pose, x, y, h) => { const w = (h * 580) / 660; if (seenAt(x, y, w, h) && img.naturalWidth) ctx.drawImage(img, pose * 580, 0, 580, 660, snap(x - w / 2 - view.x), snap(y - h - view.y), w, h); };
  const seenAt = (x, y, w, h) => x + w > view.x && x - w < view.x + view.w && y + 20 > view.y && y - h < view.y + view.h;
  /** Foam where he stands in the river. */
  function wash(x, y) {
    ctx.fillStyle = '#e6fff6';
    for (let i = 0; i < 17; i++) { const bob = feel.calm ? 0 : Math.sin(time * 2 + i) * 2; ctx.beginPath(); ctx.ellipse(snap(x - 104 + i * 13 - view.x), snap(y + ((i * 5) % 4) + bob - view.y), 11, 5 + (i % 3), 0, 0, TAU); ctx.fill(); }
  }
  /** A torn bit of label, with a twinkle. */
  function scrap({ x, y }) {
    const px = snap(x - view.x), py = snap(y - view.y), k = 1 / zoom;
    ctx.fillStyle = '#2a1434'; ctx.fillRect(px - 6, py - 8, 12, 9);
    ctx.fillStyle = '#fff6e6'; ctx.fillRect(px - 5, py - 7, 10, 7);
    ctx.fillStyle = '#18a999'; ctx.fillRect(px - 5, py - 7, 10, 2);
    ctx.fillStyle = '#6a5570'; ctx.fillRect(px - 3, py - 4, 6, k); ctx.fillRect(px - 3, py - 2, 4, k);
    const s = feel.calm ? 3 : Math.max(0, Math.sin(time * 3 + x)) * 6;
    if (s > 1) { ctx.fillStyle = '#fff'; ctx.fillRect(px + 5 - s / 2, py - 11, s, 1); ctx.fillRect(px + 4.5, py - 10.5 - s / 2, 1, s); }
  }
  const shade = (x, y, r) => paint.foot(ctx, snap(x - view.x), snap(y - view.y), r);

  // The ferry potters up and down the river.
  const riverAt = (x) => { const l = RIVER.line; for (let i = 0; i < l.length - 1; i++) if (x >= l[i][0] && x <= l[i + 1][0]) { const t = (x - l[i][0]) / (l[i + 1][0] - l[i][0]); return l[i][1] + (l[i + 1][1] - l[i][1]) * t; } return 900; };

  function draw(s, dt) {
    time += dt;
    const drift = feel.calm ? 0 : time;
    ctx.setTransform(zoom, 0, 0, zoom, 0, 0);
    const { hero, folk, heroSheet, pet, near } = s;
    const wantX = Math.max(0, Math.min(WORLD.w - view.w, hero.x - (view.w >> 1))), wantY = Math.max(0, Math.min(WORLD.h - view.h, hero.y - 26 - (view.h >> 1))); // whole halves, or he shivers against the street
    view.x = view.w >= WORLD.w ? (WORLD.w - view.w) / 2 : snap(wantX);
    view.y = view.h >= WORLD.h ? (WORLD.h - view.h) / 2 : snap(wantY);
    canvas.camera = { x: view.x * view.css, y: view.y * view.css }; // for an art style, so its marks travel with the picture

    paint.water(ctx, view, drift);
    for (let cy = Math.floor(view.y / CHUNK); cy * CHUNK < view.y + view.h; cy++) for (let cx = Math.floor(view.x / CHUNK); cx * CHUNK < view.x + view.w; cx++) {
      if (cx >= 0 && cy >= 0 && cx * CHUNK < WORLD.w && cy * CHUNK < WORLD.h) ctx.drawImage(ground.get(cx, cy), cx * CHUNK - view.x, cy * CHUNK - view.y, CHUNK, CHUNK);
    }

    const seen = (x, y, w, h) => x + w > view.x && x - w < view.x + view.w && y + 20 > view.y && y - h < view.y + view.h;
    if (paint.shadow) {
      ctx.globalAlpha = paint.shadow.alpha;
      for (const o of paint.shadow.all ? still : BUILDINGS) {
        const [, , w, h] = spot[o.img ?? o.id];
        if (!seen(o.x, o.y, w, h)) continue;
        const { c, w: sw, h: sh } = shadowOf(o.img ?? o.id);
        ctx.drawImage(c, snap(o.x - w / 2 + (o.big === false ? 1 : 6) - view.x), snap(o.y - sh - view.y), sw, sh);
      }
      ctx.globalAlpha = 1;
    }
    // A soft ring under whatever the action button would use.
    if (near?.mark) {
      const r = near.mark.r + Math.sin(time * 5) * 1.5;
      paint.ring(ctx, snap(near.mark.x - view.x), snap(near.mark.y - 1 - view.y), r, near.type, time);
    }

    const list = [];
    for (const o of still) {
      if (!seen(o.x, o.y, o.w / 2, o.h)) continue;
      const hidden = o.big && hero.y < o.y - 2 && hero.y > o.y - o.h + 10 && Math.abs(hero.x - o.x) < o.w / 2 - 6;
      o.fade += ((hidden ? 0.42 : 1) - o.fade) * Math.min(1, dt * 9);
      list.push([o.y, () => { ctx.globalAlpha = o.fade > 0.98 ? 1 : o.fade; sprite(o.img, o.x, o.y, false, 0, dressed(o)); ctx.globalAlpha = 1; }]);
    }
    // A girder stands on each edge of the deck. The near one goes faint while he's behind it.
    for (const b of spans) {
      const x = (b.x0 + b.x1) / 2, behind = hero.x > b.x0 - 12 && hero.x < b.x1 + 12 && hero.y > b.y0 - 8 && hero.y < b.y1;
      b.fade += ((behind ? 0.42 : 1) - b.fade) * Math.min(1, dt * 9);
      list.push([b.y0 + 2, () => sprite('truss', x, b.y0 + 3)]);
      list.push([b.y1, () => { ctx.globalAlpha = b.fade > 0.98 ? 1 : b.fade; sprite('truss', x, b.y1 + 3); ctx.globalAlpha = 1; }]);
    }
    const fx = 330 + Math.sin(time * 0.045) * 210;
    list.push([riverAt(fx) + 22, () => sprite('ferry', fx, riverAt(fx) + 26, Math.cos(time * 0.045) < 0, Math.sin(time * 1.6) * 1.4)]);

    const frame = (p, rate) => (p.going ? Math.floor((time * rate + (p.phase ?? 0)) % FRAMES) : 0);
    for (const p of folk.folk) {
      if (!seen(p.x, p.y, 24, 60)) continue;
      list.push([p.y, () => {
        shade(p.x, p.y - 1, 11);
        const top = atlas.folk.indexOf(`${p.kind === 'zombie' ? 'z' : 'c'}-${p.look}`) * CELL_H * 5;
        posed(s.acting(p), p.x, p.y, Math.cos(p.face) < 0 ? -1 : 1, 56, () => walker(look.folk, top, { ...p, x: p.x + (p.hit ? Math.sin(time * 60) * 2 : 0) }, frame(p, p.kind === 'zombie' ? 6 : 10)));
        if (p.kind === 'zombie' && p.maxDoses > 1 && p.doses < p.maxDoses) for (let i = 0; i < p.maxDoses; i++) { ctx.fillStyle = paint.doses[i < p.maxDoses - p.doses ? 0 : 1]; ctx.fillRect(snap(p.x - view.x) - p.maxDoses * 2 + i * 4, snap(p.y - view.y) - 58, 3, 3); }
      }]);
    }
    for (const b of folk.birds) {
      if (!seen(b.x, b.y, 20, 80)) continue;
      const pose = b.state === 'fly' ? 4 + (Math.floor(time * 9 + b.id) % 2) : b.state === 'walk' ? 1 + (Math.floor(time * 5) % 2) : b.state === 'peck' ? (Math.floor(time * 4 + b.id) % 2 ? 3 : 0) : 0;
      list.push([b.y, () => { shade(b.x, b.y - 1, 7); sprite(`ibis${pose}`, b.x, b.y - b.lift, b.face > 0); }]);
    }
    for (const g of s.things) {
      if (!seen(g.x, g.y, 14, 60)) continue;
      if (g.kind === 'scrap') list.push([g.y, () => scrap(g)]);
      else if (g.kind === 'founder') { if (s.founder?.complete) list.push([g.y, () => { shade(g.x, g.y - 1, 11); posed(s.acting('founder'), g.x, g.y, -1, 58, () => person(s.founder, 2, g.x, g.y, 58)); }]); } else list.push([g.y + 1, () => paint.pin(ctx, snap(g.x - view.x), snap(g.y - 22 - view.y + Math.sin(time * 4) * 2), true)]);
    }
    if (s.giant?.complete) list.push([1040, () => { person(s.giant, 1, 1010, 1040 + (feel.calm ? 0 : Math.sin(time * 0.8) * 3), 250); wash(1010, 1036); }]);
    for (const [name, [x, y]] of Object.entries(INTERN_SPOTS)) list.push([y, () => { const a = s.acting(name.toLowerCase()); shade(x, y - 1, 10); posed(a, x, y, hero.x < x ? -1 : 1, 56, () => sprite(name.toLowerCase(), x, y, false, a || s.rescued(name) ? 0 : Math.round(Math.abs(Math.sin(time * 9)) * -2))); }]);
    for (const [id, [x, y]] of Object.entries(RIVAL_SPOTS)) if (s.rivalOut(id)) list.push([y, () => { const a = s.acting(`r-${id}`); shade(x, y - 1, 11); posed(a, x, y, hero.x < x ? -1 : 1, 58, () => sprite(`r-${id}`, x, y, false, !a && Math.sin(time * 2 + x) > 0.4 ? 1 : 0)); }]);
    SIGN_SPOTS.forEach(([x, y]) => list.push([y, () => paint.post(ctx, snap(x - view.x), snap(y - view.y))]));
    list.push([pet.y, () => {
      shade(pet.x, pet.y - 1, 6);
      const lift = pet.flies ? 25 + Math.sin(time * 4) * 3 : Math.abs(Math.sin(time * 8)) * (pet.going ? 4 : 0);
      const name = pet.id === 'repeat' ? (pet.shout > 0 ? 'repeat5' : `repeat${[0, 1, 2, 1][Math.floor(time * 11) % 4]}`) : `p-${pet.id}`;
      posed(s.acting(pet), pet.x, pet.y - lift, pet.left ? -1 : 1, 26, () => sprite(name, pet.x, pet.y - lift, pet.left, 0, PETS.includes(pet.id) ? petArt(pet.id) : art(name)));
    }]);
    list.push([hero.y, () => { shade(hero.x, hero.y - 1, 12); posed(s.acting(hero), hero.x, hero.y, Math.cos(hero.face) < -0.01 ? -1 : 1, 60, () => walker(heroSheet, hero.running ? CELL_H * 5 : 0, hero, hero.going ? Math.floor(hero.stride % FRAMES) : 0)); }]);
    list.sort((a, b) => a[0] - b[0]);
    for (const [, run] of list) run();

    // Lamps and windows glow in the dusk.
    if (glow) {
      ctx.globalCompositeOperation = 'lighter';
      for (const o of still) {
        if (!seen(o.x, o.y, o.w, o.h + 40)) continue;
        if (o.img === 'lamp') { ctx.globalAlpha = paint.glow.lamps + (feel.calm ? 0 : Math.sin(time * 3 + o.x) * 0.06); ctx.drawImage(glow, snap(o.x - 48 - view.x), snap(o.y - 122 - view.y)); } else if (o.solid !== undefined || o.id === 'cafe') { ctx.globalAlpha = paint.glow.windows; ctx.drawImage(glow, snap(o.x - 60 - view.x), snap(o.y - 74 - view.y), 120, 96); }
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }

    // Bouncing pins over doors: gold is open, plum isn't built yet.
    for (const p of PLACES) {
      if (!seen(p.x, p.y, 12, 40) || (Math.abs(hero.x - p.x) < 24 && hero.y > p.y - 24 && hero.y < p.y + 40)) continue; // never over his face
      paint.pin(ctx, snap(p.x - view.x), snap(p.y - 46 - view.y + Math.sin(time * 4 + p.x) * 2), s.open(p));
    }

    for (let i = shots.length - 1; i >= 0; i--) {
      const q = shots[i];
      q.t += dt / q.time;
      if (q.t >= 1) { shots.splice(i, 1); q.land(); continue; }
      const x = q.x + (q.to.x - q.x) * q.t, y = q.y + (q.to.y - 26 - q.y) * q.t - Math.sin(q.t * Math.PI) * 26;
      paint.dose(ctx, snap(x - view.x), snap(y - view.y), time);
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const q = sparks[i];
      q.t -= dt;
      if (q.t <= 0) { sparks.splice(i, 1); continue; }
      q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 90 * dt;
      paint.spark(ctx, snap(q.x - view.x), snap(q.y - view.y), q.c, q.t);
    }
    paint.weather?.(ctx, view, drift);
  }

  const burst = (x, y, colours, count = 16) => { for (let i = 0; i < count; i++) { const a = Math.random() * TAU, v = 20 + Math.random() * 60; sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, t: 0.4 + Math.random() * 0.5, c: colours[i % colours.length] }); } };

  return {
    view, draw, resize, burst, wear,
    throwDose(from, to, land) { const d = Math.hypot(to.x - from.x, to.y - from.y); shots.push({ x: from.x, y: from.y - 34, to, t: 0, time: 0.16 + d / 420, land }); },
    toWorld: (px, py) => ({ x: px / view.css + view.x, y: py / view.css + view.y }),
    toScreen: (x, y) => ({ x: (x - view.x) * view.css, y: (y - view.y) * view.css }),
    /** The whole town at quarter size, for the map. */
    map() {
      const c = document.createElement('canvas'), k = 4, w = c.width = WORLD.w / k, h = c.height = WORLD.h / k, x = c.getContext('2d'), image = x.createImageData(w, h), g = quickSampler();
      const tone = (kind, tuft) => (kind === GRASS ? paint.tones[GRASS][tuft ? 1 : 0] : paint.tones[kind]);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const [r, gr, b] = tone(g.at(i * k + 2, j * k + 2), (i * 7 + j * 5) % 11 < 2); image.data.set([r, gr, b, 255], (j * w + i) * 4); }
      x.putImageData(image, 0, 0);
      for (const o of [...still].filter((q) => q.h > 60 || q.img === 'shrub').sort((a, b) => a.y - b.y)) { const a = art(o.img); x.drawImage(a.img, a.x, a.y, a.w * a.k, a.h * a.k, Math.round((o.x - a.w / 2) / k), Math.round((o.y - a.h) / k), Math.round(a.w / k), Math.round(a.h / k)); }
      return c;
    },
  };
}
