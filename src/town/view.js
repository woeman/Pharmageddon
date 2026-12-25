// Draws the town at true pixel size on a small canvas, which the page then
// scales up in whole steps so every pixel stays square.
import { WORLD, BUILDINGS, PROPS, BRIDGES, PLACES, RIVER, RIVAL_SPOTS, INTERN_SPOTS, SIGN_SPOTS } from './layout.js';
import { CHUNK } from './ground.js';
import { sampler, WATER, ROAD, KERB, PATH, DECK, SAND_ } from './terrain.js';

const CELL_W = 48, CELL_H = 64, FRAMES = 8;
const TAU = Math.PI * 2;

/** Which row of a walking sheet faces this way, and whether to mirror it. */
export function facing(angle) {
  // Rows run from facing us (0) round to facing away (4).
  const turn = Math.round(((Math.PI / 2 - angle + TAU * 2) % TAU) / (Math.PI / 4)) % 8;
  return turn <= 4 ? { row: turn, flip: false } : { row: 8 - turn, flip: true };
}

export function createView(canvas, { atlas, things, folkSheet, ground, trees, swatches, calm }) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const view = { w: 0, h: 0, x: 0, y: 0, scale: 1, css: 1 };
  const spot = atlas.things;
  let time = 0;
  const sparks = [], shots = [];
  const petals = Array.from({ length: calm ? 0 : 26 }, () => ({ x: Math.random() * 600, y: Math.random() * 600, s: Math.random() }));

  // Water: one tile, drawn twice at different speeds.
  const water = document.createElement('canvas');
  water.width = swatches.water.w; water.height = swatches.water.h;
  water.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(swatches.water.px), swatches.water.w, swatches.water.h), 0, 0);

  // Long evening shadows, thrown to the right by each building.
  const shadows = {};
  for (const { id } of BUILDINGS) {
    if (shadows[id]) continue;
    const [sx, sy, w, h] = spot[id], c = document.createElement('canvas'), long = Math.round(h * 0.34);
    c.width = w + long; c.height = Math.round(h * 0.3);
    const x = c.getContext('2d');
    x.setTransform(1, 0, -long / c.height, c.height / h, long, 0);
    x.drawImage(things, sx, sy, w, h, 0, 0, w, h);
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = '#2c1050'; x.fillRect(0, 0, c.width, c.height);
    shadows[id] = c;
  }
  const glow = document.createElement('canvas');
  glow.width = glow.height = 96;
  { const x = glow.getContext('2d'), g = x.createRadialGradient(48, 48, 2, 48, 48, 48); g.addColorStop(0, 'rgba(255,190,90,.55)'); g.addColorStop(0.4, 'rgba(255,150,60,.2)'); g.addColorStop(1, 'rgba(255,120,60,0)'); x.fillStyle = g; x.fillRect(0, 0, 96, 96); }

  const still = [
    ...BUILDINGS.map((b) => ({ ...b, img: b.id, big: true, fade: 1 })),
    ...[...PROPS, ...trees].map(([img, x, y]) => ({ img, x, y, fade: 1, big: spot[img][3] > 100 })),
  ].map((o) => ({ ...o, w: spot[o.img][2], h: spot[o.img][3] }));

  function resize() {
    const dpr = window.devicePixelRatio || 1, W = Math.round(innerWidth * dpr), H = Math.round(innerHeight * dpr);
    // Whole steps only. Phones see about 215 art pixels across, desktops more.
    view.scale = Math.max(1, Math.round(Math.min(W / 215, H / 300)));
    view.css = view.scale / dpr;
    view.w = canvas.width = Math.ceil(W / view.scale);
    view.h = canvas.height = Math.ceil(H / view.scale);
    canvas.style.width = `${view.w * view.css}px`;
    canvas.style.height = `${view.h * view.css}px`;
    ctx.imageSmoothingEnabled = false;
  }

  const sprite = (name, x, y, flip = false, dy = 0) => {
    const [sx, sy, w, h] = spot[name];
    const px = Math.round(x - w / 2 - view.x), py = Math.round(y - h + dy - view.y);
    if (px > view.w || py > view.h || px + w < 0 || py + h < 0) return;
    if (flip) { ctx.save(); ctx.translate(px + w, py); ctx.scale(-1, 1); ctx.drawImage(things, sx, sy, w, h, 0, 0, w, h); ctx.restore(); } else ctx.drawImage(things, sx, sy, w, h, px, py, w, h);
  };
  const walker = (sheet, top, p, frame) => {
    const { row, flip } = facing(p.face);
    const px = Math.round(p.x - CELL_W / 2 - view.x), py = Math.round(p.y - CELL_H + 3 - view.y);
    if (px > view.w || py > view.h || px + CELL_W < 0 || py + CELL_H < 0) return;
    ctx.save();
    ctx.translate(px + (flip ? CELL_W : 0), py);
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(sheet, frame * CELL_W, top + row * CELL_H, CELL_W, CELL_H, 0, 0, CELL_W, CELL_H);
    ctx.restore();
  };
  const shade = (x, y, r) => { ctx.fillStyle = 'rgba(38,12,66,.38)'; ctx.beginPath(); ctx.ellipse(Math.round(x - view.x), Math.round(y - view.y), r, r * 0.42, 0, 0, TAU); ctx.fill(); };

  // The ferry potters up and down the river.
  const riverAt = (x) => { const l = RIVER.line; for (let i = 0; i < l.length - 1; i++) if (x >= l[i][0] && x <= l[i + 1][0]) { const t = (x - l[i][0]) / (l[i + 1][0] - l[i][0]); return l[i][1] + (l[i + 1][1] - l[i][1]) * t; } return 900; };

  function draw(s, dt) {
    time += dt;
    const { hero, folk, heroSheet, pet, near } = s;
    const wantX = Math.max(0, Math.min(WORLD.w - view.w, hero.x - view.w / 2)), wantY = Math.max(0, Math.min(WORLD.h - view.h, hero.y - 26 - view.h / 2));
    view.x = view.w >= WORLD.w ? (WORLD.w - view.w) / 2 : Math.round(wantX);
    view.y = view.h >= WORLD.h ? (WORLD.h - view.h) / 2 : Math.round(wantY);

    for (const [alpha, vx, vy] of [[1, 5, 1.5], [0.4, -7, 3]]) {
      ctx.globalAlpha = alpha;
      const slide = calm ? 0 : time, ox = (((view.x + slide * vx) % water.width) + water.width) % water.width, oy = (((view.y + slide * vy) % water.height) + water.height) % water.height;
      for (let y = -oy; y < view.h; y += water.height) for (let x = -ox; x < view.w; x += water.width) ctx.drawImage(water, Math.round(x), Math.round(y));
    }
    ctx.globalAlpha = 1;
    for (let cy = Math.floor(view.y / CHUNK); cy * CHUNK < view.y + view.h; cy++) for (let cx = Math.floor(view.x / CHUNK); cx * CHUNK < view.x + view.w; cx++) {
      if (cx >= 0 && cy >= 0 && cx * CHUNK < WORLD.w && cy * CHUNK < WORLD.h) ctx.drawImage(ground.get(cx, cy), cx * CHUNK - view.x, cy * CHUNK - view.y);
    }

    ctx.globalAlpha = 0.34;
    for (const b of BUILDINGS) { const c = shadows[b.id], [, , w] = spot[b.id]; ctx.drawImage(c, Math.round(b.x - w / 2 + 6 - view.x), Math.round(b.y - c.height - view.y)); }
    ctx.globalAlpha = 1;
    // A soft ring under whatever the action button would use.
    if (near?.mark) {
      const r = near.mark.r + Math.sin(time * 5) * 1.5;
      ctx.strokeStyle = near.type === 'cure' ? '#5effe2' : '#ffe45c'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(Math.round(near.mark.x - view.x), Math.round(near.mark.y - 1 - view.y), r, r * 0.45, 0, 0, TAU); ctx.stroke();
    }

    const list = [];
    const seen = (x, y, w, h) => x + w > view.x && x - w < view.x + view.w && y + 20 > view.y && y - h < view.y + view.h;
    for (const o of still) {
      if (!seen(o.x, o.y, o.w / 2, o.h)) continue;
      const hidden = o.big && hero.y < o.y - 2 && hero.y > o.y - o.h + 10 && Math.abs(hero.x - o.x) < o.w / 2 - 6;
      o.fade += ((hidden ? 0.42 : 1) - o.fade) * Math.min(1, dt * 9);
      list.push([o.y, () => { ctx.globalAlpha = o.fade > 0.98 ? 1 : o.fade; sprite(o.img, o.x, o.y); ctx.globalAlpha = 1; }]);
    }
    for (const b of BRIDGES) if (b.across) { list.push([b.y0 + 2, () => sprite('truss', (b.x0 + b.x1) / 2, b.y0 + 3)]); list.push([b.y1 + 8, () => sprite('truss', (b.x0 + b.x1) / 2, b.y1 + 40)]); }
    const fx = 330 + Math.sin(time * 0.045) * 210;
    list.push([riverAt(fx) + 22, () => sprite('ferry', fx, riverAt(fx) + 26, Math.cos(time * 0.045) < 0, Math.sin(time * 1.6) * 1.4)]);

    const frame = (p, rate) => (p.going ? Math.floor((time * rate + (p.phase ?? 0)) % FRAMES) : 0);
    for (const p of folk.folk) {
      if (!seen(p.x, p.y, 24, 60)) continue;
      list.push([p.y, () => {
        shade(p.x, p.y - 1, 11);
        const top = atlas.folk.indexOf(`${p.kind === 'zombie' ? 'z' : 'c'}-${p.look}`) * CELL_H * 5;
        walker(folkSheet, top, { ...p, x: p.x + (p.hit ? Math.sin(time * 60) * 2 : 0) }, frame(p, p.kind === 'zombie' ? 6 : 10));
        if (p.kind === 'zombie' && p.maxDoses > 1 && p.doses < p.maxDoses) for (let i = 0; i < p.maxDoses; i++) { ctx.fillStyle = i < p.maxDoses - p.doses ? '#5effe2' : '#2c1050'; ctx.fillRect(Math.round(p.x - view.x) - p.maxDoses * 2 + i * 4, Math.round(p.y - view.y) - 58, 3, 3); }
      }]);
    }
    for (const b of folk.birds) {
      if (!seen(b.x, b.y, 20, 80)) continue;
      const pose = b.state === 'fly' ? 4 + (Math.floor(time * 9 + b.id) % 2) : b.state === 'walk' ? 1 + (Math.floor(time * 5) % 2) : b.state === 'peck' ? (Math.floor(time * 4 + b.id) % 2 ? 3 : 0) : 0;
      list.push([b.y, () => { shade(b.x, b.y - 1, 7); sprite(`ibis${pose}`, b.x, b.y - b.lift, b.face > 0); }]);
    }
    for (const [name, [x, y]] of Object.entries(INTERN_SPOTS)) list.push([y, () => { shade(x, y - 1, 10); sprite(name.toLowerCase(), x, y, false, s.rescued(name) ? 0 : Math.round(Math.abs(Math.sin(time * 9)) * -2)); }]);
    for (const [id, [x, y]] of Object.entries(RIVAL_SPOTS)) if (s.rivalOut(id)) list.push([y, () => { shade(x, y - 1, 11); sprite(`r-${id}`, x, y, false, Math.sin(time * 2 + x) > 0.4 ? 1 : 0); }]);
    SIGN_SPOTS.forEach(([x, y]) => list.push([y, () => post(x, y)]));
    list.push([pet.y, () => {
      shade(pet.x, pet.y - 1, 6);
      const lift = pet.flies ? 25 + Math.sin(time * 4) * 3 : Math.abs(Math.sin(time * 8)) * (pet.going ? 4 : 0);
      const name = pet.id === 'repeat' ? (pet.shout > 0 ? 'repeat5' : `repeat${[0, 1, 2, 1][Math.floor(time * 11) % 4]}`) : `p-${pet.id}`;
      sprite(name, pet.x, pet.y - lift, pet.left);
    }]);
    list.push([hero.y, () => { shade(hero.x, hero.y - 1, 12); walker(heroSheet, hero.running ? CELL_H * 5 : 0, hero, hero.going ? Math.floor((time * (hero.running ? 13 : 9)) % FRAMES) : 0); }]);
    list.sort((a, b) => a[0] - b[0]);
    for (const [, run] of list) run();

    // Lamps and windows glow in the dusk.
    ctx.globalCompositeOperation = 'lighter';
    for (const o of still) {
      if (!seen(o.x, o.y, o.w, o.h + 40)) continue;
      if (o.img === 'lamp') { ctx.globalAlpha = 0.75 + Math.sin(time * 3 + o.x) * 0.06; ctx.drawImage(glow, Math.round(o.x - 48 - view.x), Math.round(o.y - 122 - view.y)); } else if (o.solid !== undefined || o.id === 'cafe') { ctx.globalAlpha = 0.4; ctx.drawImage(glow, Math.round(o.x - 60 - view.x), Math.round(o.y - 74 - view.y), 120, 96); }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';

    // Bouncing pins over doors: gold is open, plum isn't built yet.
    for (const p of PLACES) {
      if (!seen(p.x, p.y, 12, 40) || (Math.abs(hero.x - p.x) < 24 && hero.y > p.y - 24 && hero.y < p.y + 40)) continue; // never over his face
      const y = Math.round(p.y - 46 - view.y + Math.sin(time * 4 + p.x) * 2), x = Math.round(p.x - view.x), open = s.open(p);
      ctx.fillStyle = '#2a1434'; ctx.fillRect(x - 6, y - 1, 13, 7); ctx.fillRect(x - 4, y + 6, 9, 2); ctx.fillRect(x - 2, y + 8, 5, 2); ctx.fillRect(x, y + 10, 1, 1);
      ctx.fillStyle = open ? '#ffd23c' : '#8d6aa8'; ctx.fillRect(x - 5, y, 11, 5); ctx.fillRect(x - 3, y + 5, 7, 2); ctx.fillRect(x - 1, y + 7, 3, 2);
      ctx.fillStyle = open ? '#fff6e6' : '#b79acb'; ctx.fillRect(x - 5, y, 11, 1);
    }

    for (let i = shots.length - 1; i >= 0; i--) {
      const q = shots[i];
      q.t += dt / q.time;
      if (q.t >= 1) { shots.splice(i, 1); q.land(); continue; }
      const x = q.x + (q.to.x - q.x) * q.t, y = q.y + (q.to.y - 26 - q.y) * q.t - Math.sin(q.t * Math.PI) * 26;
      const px = Math.round(x - view.x), py = Math.round(y - view.y);
      ctx.fillStyle = 'rgba(94,255,226,.35)'; ctx.fillRect(px - 5, py - 5, 10, 10);
      ctx.fillStyle = '#2a1434'; ctx.fillRect(px - 3, py - 4, 6, 8);
      ctx.fillStyle = '#5effe2'; ctx.fillRect(px - 2, py - 2, 4, 5); ctx.fillStyle = '#fff'; ctx.fillRect(px - 2, py - 3, 2, 2);
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const q = sparks[i];
      q.t -= dt;
      if (q.t <= 0) { sparks.splice(i, 1); continue; }
      q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 90 * dt;
      ctx.fillStyle = q.c;
      const size = q.t > 0.3 ? 2 : 1;
      ctx.fillRect(Math.round(q.x - view.x), Math.round(q.y - view.y), size, size);
    }
    for (const q of petals) {
      const x = (((q.x - view.x + time * (14 + q.s * 12)) % (view.w + 20)) + view.w + 20) % (view.w + 20) - 10;
      const y = (((q.y - view.y + time * (9 + q.s * 9) + Math.sin(time * 2 + q.s * 9) * 6) % (view.h + 20)) + view.h + 20) % (view.h + 20) - 10;
      ctx.fillStyle = q.s < 0.5 ? '#b57bf0' : '#e2b6ff';
      ctx.fillRect(Math.round(x), Math.round(y), Math.sin(time * 5 + q.s * 20) > 0 ? 3 : 2, 2);
    }
  }

  function post(x, y) {
    const px = Math.round(x - view.x), py = Math.round(y - view.y);
    ctx.fillStyle = 'rgba(38,12,66,.38)'; ctx.fillRect(px - 5, py - 2, 14, 3);
    ctx.fillStyle = '#2a1434'; ctx.fillRect(px - 11, py - 25, 22, 14); ctx.fillRect(px - 2, py - 12, 4, 12);
    ctx.fillStyle = '#c98a50'; ctx.fillRect(px - 10, py - 24, 20, 12); ctx.fillStyle = '#f0c088'; ctx.fillRect(px - 10, py - 24, 20, 2);
    ctx.fillStyle = '#7a4630'; for (const [dy, w] of [[-20, 15], [-17, 12], [-14, 14]]) ctx.fillRect(px - 8, py + dy, w, 1);
    ctx.fillRect(px - 1, py - 11, 2, 10);
  }

  const burst = (x, y, colours, count = 16) => { for (let i = 0; i < count; i++) { const a = Math.random() * TAU, v = 20 + Math.random() * 60; sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, t: 0.4 + Math.random() * 0.5, c: colours[i % colours.length] }); } };

  return {
    view, draw, resize, burst,
    throwDose(from, to, land) { const d = Math.hypot(to.x - from.x, to.y - from.y); shots.push({ x: from.x, y: from.y - 34, to, t: 0, time: 0.16 + d / 420, land }); },
    toWorld: (px, py) => ({ x: px / view.css + view.x, y: py / view.css + view.y }),
    toScreen: (x, y) => ({ x: (x - view.x) * view.css, y: (y - view.y) * view.css }),
    /** The whole town at quarter size, for the map. */
    map() {
      const c = document.createElement('canvas'), k = 4, w = c.width = WORLD.w / k, h = c.height = WORLD.h / k, x = c.getContext('2d'), image = x.createImageData(w, h), g = sampler();
      const tone = { [WATER]: [62, 44, 150], [ROAD]: [92, 70, 104], [KERB]: [226, 178, 132], [PATH]: [240, 188, 116], [DECK]: [130, 112, 160], [SAND_]: [226, 176, 110] };
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const [r, gr, b] = tone[g.at(i * k + 2, j * k + 2)] ?? ((i * 7 + j * 5) % 11 < 2 ? [134, 160, 44] : [122, 148, 38]); image.data.set([r, gr, b, 255], (j * w + i) * 4); }
      x.putImageData(image, 0, 0);
      for (const o of [...still].filter((q) => q.h > 60 || q.img === 'shrub').sort((a, b) => a.y - b.y)) { const [sx, sy, sw, sh] = spot[o.img]; x.drawImage(things, sx, sy, sw, sh, Math.round((o.x - sw / 2) / k), Math.round((o.y - sh) / k), Math.round(sw / k), Math.round(sh / k)); }
      return c;
    },
  };
}
