// The pharmacist, in full colour on a blue drawing. He is a jointed figure with
// a coat of loose cloth, so every pose runs into the next. Units are metres,
// with his feet at (0, 0) and up being negative.

export const LOOKS = {
  1: { name: 'On the tools', line: 'All white, on a building site. He has never had a mark on it.' },
  2: { name: 'Site Pharmacist', line: 'Pinstripe waistcoat, tool harness, work boots. The coat stays.' },
  3: { name: 'Clerk of Works', line: 'Longer coat. Gold trim. The bridge has started calling him sir.' },
  4: { name: 'Load-Bearing', line: 'He no longer needs the bridge. The bridge needs him.' },
};
const WEAR = {
  1: { coat: '#ffffff', fold: '#c3cbe6', lining: '#a9b3d6', vest: '#f1f4ff', vestFold: '#c9d1ea', legs: '#e9edfb', legsFold: '#b9c3e2', boots: '#f7f8ff', sole: '#8d98bd', strap: '#e79a2b', long: 0.84 },
  2: { coat: '#ffffff', fold: '#c3cbe6', lining: '#0f9c93', vest: '#2b2f45', vestFold: '#171a2b', legs: '#363b55', legsFold: '#202439', boots: '#b9722e', sole: '#4a2a12', strap: '#ff9d2e', stripes: true, collar: '#ffffff', long: 0.88 },
  3: { coat: '#ffffff', fold: '#c3cbe6', lining: '#0f9c93', vest: '#1d2033', vestFold: '#0f111f', legs: '#23263b', legsFold: '#13152a', boots: '#15172a', sole: '#e9b23a', strap: '#c98a2a', stripes: true, collar: '#ffffff', trim: '#f0b92f', gloves: '#1a1c2e', long: 1 },
  4: { coat: '#ffffff', fold: '#c9c6ec', lining: '#12b3a6', vest: '#f8f3e4', vestFold: '#d9b24a', legs: '#f4f3fb', legsFold: '#bfc0df', boots: '#ffffff', sole: '#e9b23a', strap: '#e9b23a', collar: '#f0b92f', trim: '#f7c331', gold: true, flowers: true, long: 1.12 },
};
const INK = '#0a1033', SKIN = '#ffdcc0', SHADE = '#eeb594', HAIR = '#0d0f1c', SHINE = '#4b5f9c', GOLD = '#f6b823', GOLDEN = '#fff0a8', BRASS = '#a7650f';
const THIGH = 0.44, SHIN = 0.45, TORSO = 0.56, UPPER = 0.3, FORE = 0.29;

// Angles are from straight down, and positive is the way he faces.
// [lean, head, near thigh, near shin, far thigh, far shin, near arm, near fore, far arm, far fore, pestle]
const POSES = {
  idle: [0.03, 0, 0.2, -0.02, -0.2, -0.24, 0.3, 0.75, -0.3, 0.1, 0.02],
  rise: [0.14, -0.14, 1.5, 0.1, -0.5, -1.2, 3.45, 3.75, 1.3, 2.1, 4.6],
  fall: [0.08, 0.12, 0.95, 0.05, -0.1, -1, -2.1, -2.6, 1.7, 2, -3.4],
  windup: [-0.25, 0.3, 1.75, -0.3, 1.2, -1.1, 3.75, 4.2, 3.5, 4.1, 5],
  plunge: [0.42, 0.25, 1.45, -0.95, 0.6, -1.5, 0.75, 0.25, 0.9, 0.4, 0],
  kneel: [0.62, -0.35, 1.5, 0.02, 0.15, -1.5, 0.8, 0.3, -1.9, -1.5, 0.02],
  hit: [-0.5, 0.4, 1, 0.3, 0.5, -0.2, -1.8, -1.4, 2, 2.4, -2.2],
  hang: [0.5, -0.3, 0.35, 0, 0.1, -0.3, 0.45, 2.05, 0.35, 2.2, 0.5],
  sign: [0.3, 0.1, 0.5, 0.05, -0.4, -0.75, 1.2, 1.5, -0.5, 0.1, 0.4],
};
function running(p) {
  const s = Math.sin(p), c = Math.cos(p);
  const leg = (q, r) => { const thigh = 0.22 + 0.92 * q; return [thigh, thigh - 0.28 - 1.15 * Math.max(0, r)]; };
  return [0.4 + 0.03 * Math.cos(p * 2), -0.22, ...leg(s, c), ...leg(-s, -c), -1.05 + 0.18 * s, -0.75 + 0.18 * s, 0.1 + 1.05 * s, 1.15 + 0.8 * s, -1.75 + 0.1 * c];
}

export function createHero(look = 1) {
  const now = [...POSES.idle], cloth = [];
  let phase = 0, was = 'idle', life = 0, blink = 2;
  // Four hanging edges of the coat: near front, near back, far front, far back.
  const rows = 6;
  for (let i = 0; i < 4; i++) cloth.push(Array.from({ length: rows }, () => ({ x: 0, y: 0, px: 0, py: 0 })));
  let settled = false;

  const swing = (a, l) => [Math.sin(a) * l, Math.cos(a) * l];
  function bones() {
    const [lean, head, nt, ns, ft, fs, na, nf, fa, ff, p] = now;
    const at = (o, a, l) => { const [x, y] = swing(a, l); return [o[0] + x, o[1] + y]; };
    const far = Math.max(Math.cos(nt) * THIGH + Math.cos(ns) * SHIN, Math.cos(ft) * THIGH + Math.cos(fs) * SHIN);
    const hip = [0, -far - 0.07], neck = [hip[0] + Math.sin(lean) * TORSO, hip[1] - Math.cos(lean) * TORSO];
    const nk = at([hip[0] + 0.03, hip[1]], nt, THIGH), fk = at([hip[0] - 0.03, hip[1]], ft, THIGH);
    const nsh = [neck[0] - 0.05, neck[1] + 0.05], fsh = [neck[0] + 0.09, neck[1] + 0.06];
    const ne = at(nsh, na, UPPER), fe = at(fsh, fa, UPPER);
    return { lean, head, hip, neck, nk, nf: at(nk, ns, SHIN), ns, fk, ff: at(fk, fs, SHIN), fs, nsh, fsh, ne, nh: at(ne, nf, FORE), fe, fh: at(fe, ff, FORE), pestle: p };
  }

  return {
    setLook(n) { look = n; },
    get look() { return look; },
    reset() { settled = false; },
    /** Move the joints along. `h` is the hero from the rules, `t` seconds. */
    step(h, dt, signing = false) {
      life += dt;
      if ((blink -= dt) < -0.12) blink = 1.5 + (life * 7.3 % 1) * 3;
      const speed = Math.abs(h.vx);
      let pose = 'idle', rate = 16;
      if (signing) pose = signing === 2 ? 'kneel' : 'sign';
      else if (h.winch > 0) { pose = 'hang'; rate = 7; }
      else if (h.stun > 0) { pose = 'hit'; rate = 22; }
      else if (h.slam === 1) { pose = 'windup'; rate = 30; }
      else if (h.slam === 2) { pose = 'plunge'; rate = 40; }
      else if (h.rebound > 0.02 && h.ground) { pose = 'kneel'; rate = 60; }
      else if (!h.ground) { pose = h.vy < -1 ? 'rise' : 'fall'; rate = h.vy < 0 ? 18 : 9; }
      else if (speed > 0.8) { pose = 'run'; rate = 20; }
      if (pose === 'run') phase += dt * (4.5 + speed * 1.75);
      const want = pose === 'run' ? running(phase) : POSES[pose], k = 1 - Math.exp(-rate * dt);
      for (let i = 0; i < now.length; i++) now[i] += (want[i] - now[i]) * (was !== pose && rate >= 40 ? 0.75 : k);
      if (pose === 'idle') { now[0] += Math.sin(life * 2.2) * 0.0009; now[1] += Math.sin(life * 1.1) * 0.0008; }
      was = pose;
      // Loose cloth, in his own frame, blown about by how he is moving.
      const b = bones(), wear = WEAR[look], seg = wear.long / (rows - 1), f = h.face;
      const waist = [b.hip[0] + Math.sin(b.lean) * 0.1, b.hip[1] - Math.cos(b.lean) * 0.1];
      const pins = [[waist[0] + 0.13, waist[1]], [waist[0] - 0.15, waist[1]], [waist[0] + 0.17, waist[1] - 0.01], [waist[0] - 0.09, waist[1] - 0.02]];
      const wx = -h.vx * f * 1.15 - 0.5, wy = -Math.max(-5, Math.min(15, h.vy)) * 0.95;
      const steps = 2, d = Math.min(dt, 1 / 30) / steps;
      for (let it = 0; it < (settled ? steps : 60); it++) {
        cloth.forEach((edge, e) => {
          edge[0].x = pins[e][0]; edge[0].y = pins[e][1];
          for (let i = 1; i < rows; i++) {
            const n = edge[i], vx = (n.x - n.px) * 0.94, vy = (n.y - n.py) * 0.94;
            n.px = n.x; n.py = n.y;
            const flap = Math.sin(life * 13 + e * 1.7 + i * 1.1) * (2 + speed * 1.6 + Math.abs(h.vy) * 0.8);
            const splay = (e === 0 ? 2.4 : e === 1 ? -4.5 : e === 2 ? 3.4 : -2.5) * (h.ground && speed < 1 ? 1.1 : 0.5);
            n.x += vx + (wx * 4.6 * (0.6 + i * 0.12) + splay + flap * 0.35) * d * d * 6;
            n.y += vy + (17 + wy * 2.7 + flap * 0.8) * d * d * 6;
          }
          for (let pass = 0; pass < 3; pass++) for (let i = 1; i < rows; i++) {
            const a = edge[i - 1], n = edge[i]; let dx = n.x - a.x, dy = n.y - a.y; const far = Math.hypot(dx, dy) || 1, k2 = (far - seg) / far;
            n.x -= dx * k2; n.y -= dy * k2;
            if (h.ground && n.y > -0.03) n.y = -0.03;
          }
        });
        // Keep each panel spread: the back edge stays behind, or above when it flies.
        for (const [front, back, least] of [[cloth[0], cloth[1], 0.075], [cloth[2], cloth[3], 0.06]]) for (let i = 1; i < rows; i++) {
          const p = front[i], q = back[i], ux = (p.x + q.x) / 2 - (front[0].x + back[0].x) / 2, uy = (p.y + q.y) / 2 - (front[0].y + back[0].y) / 2, u = Math.hypot(ux, uy) || 1;
          const nx = -uy / u, ny = ux / u, gap = (q.x - p.x) * nx + (q.y - p.y) * ny, need = 0.24 + least * i * wear.long / 0.8;
          if (gap < need) { const m = (need - gap) * 0.35; q.x += nx * m; q.y += ny * m; p.x -= nx * m; p.y -= ny * m; }
          if (h.ground) { p.y = Math.min(p.y, -0.03); q.y = Math.min(q.y, -0.03); }
        }
        if (!settled) for (const edge of cloth) for (const n of edge) if (it === 0) { n.x = n.px = edge[0].x; n.y = n.py = edge[0].y + 0.1; }
      }
      settled = true;
    },
    draw(c, time = life) { paint(c, bones(), WEAR[look], cloth, { look, time, blink: blink < 0, phase }); },
    pestleTip() { const b = bones(); return [b.nh[0] + Math.sin(b.pestle) * 0.66, b.nh[1] + Math.cos(b.pestle) * 0.66]; },
  };
}

// ---- Drawing --------------------------------------------------------------------
const LINE = 0.032;
function blob(c, pts, fill, line = LINE, ink = INK, shut = true) {
  c.beginPath();
  if (shut) {
    const n = pts.length, mid = (i) => [(pts[i % n][0] + pts[(i + 1) % n][0]) / 2, (pts[i % n][1] + pts[(i + 1) % n][1]) / 2];
    c.moveTo(...mid(n - 1));
    for (let i = 0; i < n; i++) c.quadraticCurveTo(...pts[i], ...mid(i));
    c.closePath();
  } else pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p)));
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (line) { c.lineWidth = line; c.strokeStyle = ink; c.lineJoin = 'round'; c.stroke(); }
}
/** A tapering limb from a to b. */
export function limb(c, a, b, wa, wb, fill, line = LINE, ink = INK) {
  const t = Math.atan2(b[1] - a[1], b[0] - a[0]), q = Math.PI / 2;
  c.beginPath();
  c.arc(a[0], a[1], wa, t + q, t - q); c.arc(b[0], b[1], wb, t - q, t + q); c.closePath();
  if (line) { c.lineWidth = line * 2; c.strokeStyle = ink; c.lineJoin = 'round'; c.stroke(); }
  c.fillStyle = fill; c.fill();
}
/** Several limbs as one shape: all the outlines first, then all the fills. */
function sleeve(c, parts, fill) {
  for (const [a, b, wa, wb] of parts) limb(c, a, b, wa, wb, INK, LINE);
  for (const [a, b, wa, wb] of parts) limb(c, a, b, wa, wb, fill, 0);
}
const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

function boot(c, at, angle, w) {
  c.save(); c.translate(at[0], at[1]); c.rotate(-Math.max(-1.2, Math.min(0.5, angle)) * 0.8);
  c.beginPath(); c.moveTo(-0.075, -0.13); c.lineTo(0.07, -0.13); c.quadraticCurveTo(0.09, -0.04, 0.2, 0); c.quadraticCurveTo(0.225, 0.055, 0.19, 0.07); c.lineTo(-0.085, 0.07); c.closePath();
  c.fillStyle = w.boots; c.fill(); c.lineWidth = LINE; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke();
  c.fillStyle = w.sole; c.fillRect(-0.085, 0.042, 0.28, 0.028);
  if (w.trim) { c.fillStyle = w.trim; c.fillRect(-0.075, -0.135, 0.147, 0.03); }
  c.restore();
}
function leg(c, hip, knee, foot, angle, w, far) {
  const fill = far ? w.legsFold : w.legs;
  sleeve(c, [[hip, knee, 0.105, 0.078], [knee, mix(knee, foot, 0.93), 0.078, 0.06]], fill);
  if (!far) {
    c.lineWidth = 0.02; c.strokeStyle = w.legsFold; c.lineCap = 'round';
    c.beginPath(); c.moveTo(...mix(hip, knee, 0.2)); c.lineTo(...mix(hip, knee, 0.95)); c.lineTo(...mix(knee, foot, 0.8)); c.stroke();
    if (w.stripes) { c.lineWidth = 0.008; c.strokeStyle = '#98a2cc'; for (const o of [-0.045, 0.045]) { c.beginPath(); c.moveTo(hip[0] + o, hip[1]); c.lineTo(knee[0] + o, knee[1]); c.lineTo(foot[0] + o * 0.8, foot[1] - 0.1); c.stroke(); } }
  }
  boot(c, foot, angle, w);
}
function skirt(c, front, back, fill, w, near) {
  c.beginPath();
  c.moveTo(front[0].x, front[0].y);
  for (let i = 1; i < front.length; i++) c.lineTo(front[i].x, front[i].y);
  const a = front.at(-1), b = back.at(-1);
  // The hem hangs in points between the two edges.
  c.quadraticCurveTo(a.x * 0.72 + b.x * 0.28 + 0.02, Math.max(a.y, b.y) * 0.6 + (a.y + b.y) * 0.2 + 0.09, a.x * 0.5 + b.x * 0.5, (a.y + b.y) / 2 + 0.01);
  c.quadraticCurveTo(a.x * 0.25 + b.x * 0.75, (a.y + b.y) / 2 + 0.11, b.x, b.y);
  for (let i = back.length - 1; i >= 0; i--) c.lineTo(back[i].x, back[i].y);
  c.closePath();
  c.fillStyle = fill; c.fill();
  c.save(); c.clip();
  if (near) {
    for (const k of [0.3, 0.52, 0.78]) {
      c.beginPath();
      front.forEach((p, i) => { const q = back[i], s = (i / front.length) * 0.05; const x = p.x + (q.x - p.x) * (k - s), y = p.y + (q.y - p.y) * (k - s); i ? c.lineTo(x, y) : c.moveTo(x, y); });
      for (let i = front.length - 1; i >= 0; i--) { const p = front[i], q = back[i], s = (i / front.length) * 0.09; c.lineTo(p.x + (q.x - p.x) * (k + s), p.y + (q.y - p.y) * (k + s)); }
      c.fillStyle = w.fold; c.fill();
    }
    if (w.flowers) for (let i = 1; i < front.length; i++) for (const k of [0.16, 0.42, 0.66, 0.9]) {
      const p = front[i], q = back[i], x = p.x + (q.x - p.x) * k, y = p.y + (q.y - p.y) * k + (k * 7 % 1) * 0.06;
      c.fillStyle = (i + k * 10) % 2 < 1 ? '#8a63e0' : '#b698f5';
      for (let j = 0; j < 4; j++) { c.beginPath(); c.arc(x + Math.cos(j * 1.57) * 0.024, y + Math.sin(j * 1.57) * 0.024, 0.021, 0, 7); c.fill(); }
      c.fillStyle = GOLD; c.beginPath(); c.arc(x, y, 0.012, 0, 7); c.fill();
    }
    if (w.trim) { c.strokeStyle = w.trim; c.lineWidth = 0.075; c.lineJoin = 'round'; c.beginPath(); c.moveTo(front[0].x, front[0].y); for (const p of front) c.lineTo(p.x, p.y); c.quadraticCurveTo(a.x * 0.72 + b.x * 0.28 + 0.02, Math.max(a.y, b.y) * 0.6 + (a.y + b.y) * 0.2 + 0.09, a.x * 0.5 + b.x * 0.5, (a.y + b.y) / 2 + 0.01); c.quadraticCurveTo(a.x * 0.25 + b.x * 0.75, (a.y + b.y) / 2 + 0.11, b.x, b.y); c.stroke(); }
  }
  c.restore();
  c.lineWidth = LINE; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke();
}
export function pestle(c, hand, angle, size = 1) {
  c.save(); c.translate(hand[0], hand[1]); c.rotate(-angle); c.scale(size, size);
  c.beginPath(); c.moveTo(-0.032, -0.3); c.quadraticCurveTo(0, -0.36, 0.032, -0.3); c.lineTo(0.04, 0.26); c.quadraticCurveTo(0.13, 0.4, 0.125, 0.54); c.quadraticCurveTo(0.11, 0.66, 0, 0.67); c.quadraticCurveTo(-0.11, 0.66, -0.125, 0.54); c.quadraticCurveTo(-0.13, 0.4, -0.04, 0.26); c.closePath();
  c.lineWidth = LINE * 2; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(); c.fillStyle = GOLD; c.fill();
  c.save(); c.clip();
  c.fillStyle = BRASS; c.beginPath(); c.ellipse(0.12, 0.42, 0.07, 0.4, 0, 0, 7); c.fill();
  c.fillStyle = GOLDEN; c.beginPath(); c.ellipse(-0.055, 0.5, 0.025, 0.1, 0.1, 0, 7); c.fill(); c.fillRect(-0.02, -0.3, 0.014, 0.56);
  c.fillStyle = BRASS; c.fillRect(-0.06, 0.24, 0.12, 0.03);
  c.restore(); c.restore();
}
function hand(c, at, w) { c.beginPath(); c.arc(at[0], at[1], 0.058, 0, 7); c.fillStyle = w.gloves ?? SKIN; c.fill(); c.lineWidth = LINE * 0.85; c.strokeStyle = INK; c.stroke(); }

function head(c, b, w, o) {
  c.save(); c.translate(b.neck[0], b.neck[1]); c.rotate(b.lean * 0.45 - b.head * 0.8); c.scale(1.1, 1.1);
  // Neck, then a lean face turned three-quarters.
  c.fillStyle = SHADE; c.beginPath(); c.moveTo(-0.055, 0.06); c.lineTo(-0.05, -0.1); c.lineTo(0.06, -0.1); c.lineTo(0.065, 0.06); c.closePath(); c.fill(); c.lineWidth = LINE * 0.7; c.strokeStyle = INK; c.stroke();
  c.beginPath(); c.moveTo(-0.095, -0.26); c.lineTo(-0.085, -0.15); c.quadraticCurveTo(-0.05, -0.075, 0.045, -0.045); c.quadraticCurveTo(0.09, -0.055, 0.105, -0.1); c.lineTo(0.12, -0.155); c.lineTo(0.143, -0.172); c.lineTo(0.122, -0.225); c.lineTo(0.125, -0.3); c.lineTo(-0.05, -0.34); c.closePath();
  c.fillStyle = SKIN; c.fill(); c.lineWidth = LINE * 0.8; c.stroke();
  c.fillStyle = SHADE; c.beginPath(); c.moveTo(-0.085, -0.17); c.quadraticCurveTo(-0.05, -0.08, 0.045, -0.05); c.lineTo(0.055, -0.075); c.quadraticCurveTo(-0.01, -0.1, -0.03, -0.18); c.closePath(); c.fill();
  c.beginPath(); c.ellipse(-0.065, -0.2, 0.026, 0.04, 0.1, 0, 7); c.fillStyle = SKIN; c.fill(); c.lineWidth = 0.014; c.stroke();
  // Straight heavy brows, narrow eyes, and no expression whatsoever.
  c.strokeStyle = HAIR; c.lineCap = 'round'; c.lineWidth = 0.024; c.beginPath(); c.moveTo(-0.005, -0.252); c.lineTo(0.062, -0.234); c.moveTo(0.092, -0.232); c.lineTo(0.122, -0.244); c.stroke();
  if (o.blink) { c.lineWidth = 0.012; c.beginPath(); c.moveTo(0.012, -0.2); c.lineTo(0.06, -0.197); c.stroke(); } else {
    const glow = o.look === 4;
    c.lineWidth = 0.013; c.beginPath(); c.moveTo(0.004, -0.205); c.quadraticCurveTo(0.03, -0.222, 0.066, -0.203); c.moveTo(0.096, -0.203); c.lineTo(0.12, -0.211); c.stroke();
    c.fillStyle = glow ? '#25f0dc' : '#1b1420'; c.beginPath(); c.ellipse(0.043, -0.2, 0.0135, 0.0145, 0, 0, 7); c.ellipse(0.107, -0.2, 0.008, 0.013, 0, 0, 7); c.fill();
  }
  c.lineWidth = 0.011; c.strokeStyle = '#a1573f'; c.beginPath(); c.moveTo(0.046, -0.1); c.lineTo(0.092, -0.104); c.stroke();
  // Swept black hair, wilder the grander he gets.
  const wild = o.look >= 3 ? 1.35 : 1, blow = Math.sin(o.time * 9) * 0.012 * wild;
  const tufts = [[-0.075, -0.13], [-0.125, -0.16], [-0.12, -0.21], [-0.19 * wild, -0.225 + blow], [-0.135, -0.28], [-0.215 * wild, -0.335 + blow], [-0.12, -0.355], [-0.15 * wild, -0.44 * (wild * 0.12 + 0.88) + blow], [-0.05, -0.405], [-0.02, -0.475 * (wild * 0.12 + 0.88)], [0.04, -0.41], [0.11, -0.445], [0.115, -0.375], [0.175, -0.36 + blow], [0.14, -0.31], [0.16, -0.255 - blow], [0.105, -0.29], [0.085, -0.245], [0.055, -0.3], [0.02, -0.252], [0, -0.305], [-0.04, -0.23], [-0.052, -0.19]];
  c.beginPath(); tufts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath();
  c.fillStyle = HAIR; c.fill(); c.lineWidth = 0.014; c.strokeStyle = HAIR; c.lineJoin = 'miter'; c.stroke();
  c.strokeStyle = SHINE; c.lineWidth = 0.017; c.lineCap = 'round'; c.beginPath(); c.moveTo(-0.1, -0.31); c.quadraticCurveTo(-0.04, -0.385, 0.05, -0.375); c.moveTo(-0.075, -0.265); c.lineTo(-0.05, -0.31); c.stroke();
  c.restore();
}

function paint(c, b, w, cloth, o) {
  const [nf, nb, ff, fb] = cloth;
  c.save(); c.lineCap = 'round';
  if (o.look === 4) flames(c, b, o.time);
  skirt(c, ff, fb, w.lining, w, false);
  // The inside of the near panel shows behind his legs.
  c.beginPath(); c.moveTo(nf[0].x, nf[0].y); for (const p of nf) c.lineTo(p.x, p.y); for (let i = fb.length - 1; i >= 0; i--) c.lineTo(fb[i].x, fb[i].y); c.closePath(); c.fillStyle = w.lining; c.fill();
  sleeve(c, [[b.fsh, b.fe, 0.078, 0.064], [b.fe, mix(b.fe, b.fh, 0.86), 0.064, 0.058]], w.fold);
  hand(c, b.fh, w);
  leg(c, [b.hip[0] - 0.03, b.hip[1]], b.fk, b.ff, b.fs, w, true);
  leg(c, [b.hip[0] + 0.03, b.hip[1]], b.nk, b.nf, b.ns, w, false);
  torso(c, b, w);
  skirt(c, [nb[0], ...nb.slice(1)].map((p, i) => ({ x: p.x + (nf[i].x - p.x) * 0.5, y: p.y + (nf[i].y - p.y) * 0.5 })), nb, w.coat, w, true);
  collar(c, b, w);
  head(c, b, w, o);
  pestle(c, b.nh, b.pestle);
  sleeve(c, [[b.nsh, b.ne, 0.088, 0.068], [b.ne, mix(b.ne, b.nh, 0.86), 0.068, 0.062]], w.coat);
  c.strokeStyle = w.fold; c.lineWidth = 0.022; c.beginPath(); c.moveTo(...mix(b.nsh, b.ne, 0.35)); c.lineTo(...mix(b.nsh, b.ne, 0.9)); c.moveTo(...mix(b.ne, b.nh, 0.15)); c.lineTo(...mix(b.ne, b.nh, 0.6)); c.stroke();
  if (w.trim) limb(c, mix(b.ne, b.nh, 0.72), mix(b.ne, b.nh, 0.82), 0.066, 0.066, w.trim, 0.014);
  if (w.gold) { limb(c, [b.nsh[0] - 0.03, b.nsh[1] - 0.02], mix(b.nsh, b.ne, 0.28), 0.1, 0.092, GOLD); c.strokeStyle = GOLDEN; c.lineWidth = 0.02; c.beginPath(); c.arc(b.nsh[0], b.nsh[1], 0.07, 3.4, 5.2); c.stroke(); }
  hand(c, b.nh, w);
  c.restore();
}
function torso(c, b, w) {
  c.save(); c.translate(b.hip[0], b.hip[1]); c.rotate(b.lean);
  const T = TORSO;
  // What he wears underneath.
  c.beginPath(); c.moveTo(-0.1, 0.03); c.lineTo(0.125, 0.03); c.lineTo(0.21, -T + 0.17); c.lineTo(0.17, -T + 0.05); c.lineTo(0.05, -T - 0.01); c.lineTo(-0.08, -T); c.closePath();
  c.fillStyle = w.vest; c.fill(); c.lineWidth = LINE; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke();
  c.save(); c.clip();
  if (w.stripes) { c.strokeStyle = '#98a2cc'; c.lineWidth = 0.007; for (let x = -0.05; x < 0.2; x += 0.04) { c.beginPath(); c.moveTo(x, 0.05); c.lineTo(x + 0.03, -T); c.stroke(); } }
  c.fillStyle = w.vestFold; c.beginPath(); c.moveTo(-0.1, 0.05); c.lineTo(0.02, 0.05); c.lineTo(0, -T); c.lineTo(-0.1, -T); c.fill();
  if (w.collar) { c.fillStyle = w.collar; c.beginPath(); c.moveTo(0.02, -T - 0.02); c.lineTo(0.15, -T + 0.05); c.lineTo(0.09, -T + 0.17); c.closePath(); c.fill(); }
  c.fillStyle = w.gold || w.trim ? GOLD : INK; for (const y of [-0.1, -0.19, -0.28]) { c.beginPath(); c.arc(0.095 + (-y) * 0.07, y, 0.012, 0, 7); c.fill(); }
  c.restore();
  // The tool harness: this is what catches him.
  c.strokeStyle = INK; c.lineWidth = 0.062; c.beginPath(); c.moveTo(-0.1, -0.02); c.lineTo(0.13, -0.02); c.moveTo(0.02, -0.03); c.lineTo(0.12, -T + 0.06); c.stroke();
  c.strokeStyle = w.strap; c.lineWidth = 0.034; c.stroke();
  c.fillStyle = '#d7dcef'; c.beginPath(); c.arc(0.1, -0.02, 0.026, 0, 7); c.fill(); c.lineWidth = 0.012; c.strokeStyle = INK; c.stroke();
  // The back and side of the coat over the top.
  c.beginPath(); c.moveTo(-0.16, 0.05); c.quadraticCurveTo(-0.24, -0.34, -0.15, -T + 0.02); c.lineTo(-0.02, -T - 0.04); c.lineTo(0.03, -T + 0.04); c.lineTo(-0.005, -0.28); c.lineTo(0.015, 0.06); c.closePath();
  c.fillStyle = w.coat; c.fill(); c.lineWidth = LINE; c.stroke();
  c.fillStyle = w.fold; c.beginPath(); c.moveTo(-0.145, 0.03); c.quadraticCurveTo(-0.17, -0.2, -0.13, -0.36); c.lineTo(-0.085, -0.12); c.closePath(); c.fill();
  if (w.trim) { c.strokeStyle = w.trim; c.lineWidth = 0.026; c.beginPath(); c.moveTo(0.02, -T + 0.05); c.lineTo(-0.018, -0.28); c.lineTo(0, 0.05); c.stroke(); }
  c.restore();
}
function collar(c, b, w) {
  c.save(); c.translate(b.neck[0], b.neck[1]); c.rotate(b.lean);
  c.beginPath(); c.moveTo(-0.12, 0.05); c.lineTo(-0.155, -0.125); c.lineTo(-0.02, -0.05); c.lineTo(0.06, 0.05); c.lineTo(0.035, 0.2); c.lineTo(-0.02, 0.09); c.closePath();
  c.fillStyle = w.coat; c.fill(); c.lineWidth = LINE * 0.9; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke();
  if (w.trim) { c.strokeStyle = w.trim; c.lineWidth = 0.018; c.beginPath(); c.moveTo(-0.135, -0.09); c.lineTo(-0.02, -0.03); c.lineTo(0.045, 0.055); c.lineTo(0.03, 0.15); c.stroke(); }
  c.restore();
}
function flames(c, b, t) {
  c.save();
  const cy = (b.hip[1] + b.neck[1]) / 2, g = c.createRadialGradient(0, cy, 0.2, 0, cy, 1.15);
  g.addColorStop(0, '#16d6c4aa'); g.addColorStop(1, '#16d6c400'); c.fillStyle = g; c.fillRect(-1.2, cy - 1.2, 2.4, 2.4);
  for (const [fill, size] of [['#12c7b8', 1], ['#a6fff2', 0.5]]) {
    c.fillStyle = fill; c.beginPath();
    for (let i = 0; i < 13; i++) {
      const a = -Math.PI * (0.02 + (i / 12) * 0.96), lick = 0.2 + 0.13 * Math.sin(t * 11 + i * 2.3) + 0.08 * Math.sin(t * 17 + i), rx = 0.4, ry = 0.95;
      const x = Math.cos(a) * rx + b.neck[0] * 0.5, y = b.hip[1] + 0.15 + Math.sin(a) * ry, w = 0.085 * size, long = lick * size * 1.5;
      c.moveTo(x - w, y + 0.1); c.quadraticCurveTo(x - w * 1.2, y - long * 0.4, x + Math.sin(t * 9 + i) * 0.05, y - long); c.quadraticCurveTo(x + w * 1.3, y - long * 0.3, x + w, y + 0.1); c.quadraticCurveTo(x, y + 0.14, x - w, y + 0.1);
    }
    c.fill();
  }
  c.restore();
}
