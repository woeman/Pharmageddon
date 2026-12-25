// Puts Barnaby together from his paintings in assets/finale (the README there
// says how they fit), or draws him in ink until they have loaded.
import { drawArm, drawBody, drawBottle, drawHand, drawHead } from './giant.js';
import { oval, shape } from './stamps.js';

const FIT = 0.42;                       // units to one of the paintings' pixels
const MOUTH = { x: 550, y: -35 };       // in the body's own coordinates, like all of these
const LAYERS = {
  body: { at: [0, 0], pivot: [550, 1000] },
  'arm-palm': { at: [-410, -610], pivot: [200, 295], hold: [-55, -88] },
  'arm-bottle': { at: [680, -520], pivot: [900, 295], hold: [1055, -23] },
};
for (const mood of ['bliss', 'shout', 'puff', 'realise']) LAYERS[`head-${mood}`] = { at: [230, -540], pivot: [550, 100] };
const FLASK = 0.29, LIME = '#c6ff3d';

export function createGiant(repaint) {
  const art = {}, small = new Map();
  let fetched = 0;
  const names = [...Object.keys(LAYERS), 'bottle-0', 'bottle-1', 'bottle-2', 'bottle-3'];
  const sky = innerWidth > innerHeight ? 'sky-wide' : 'sky-tall';
  for (const name of [...names, sky]) {
    const img = new Image();
    img.onload = () => { art[name] = img; if (names.includes(name)) fetched++; if (name === sky) repaint(); };
    img.src = new URL(`../../../assets/finale/${name}.webp`, import.meta.url);
  }
  /** A painting cut down to the size it is shown at: his ink is too fine to shrink on the fly. */
  function fitted(name, scale) {
    const key = `${name} ${scale.toFixed(3)}`;
    if (!small.has(key)) {
      for (const old of small.keys()) if (old.startsWith(`${name} `)) small.delete(old);
      const img = art[name], canvas = document.createElement('canvas');
      canvas.width = Math.ceil(img.width * Math.min(1, scale)); canvas.height = Math.ceil(img.height * Math.min(1, scale));
      const c = canvas.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(img, 0, 0, canvas.width, canvas.height);
      small.set(key, canvas);
    }
    return small.get(key);
  }

  function painted(c, { x, y, size, keptSize = size, pixels, turn, mouth, full, bottle, away, strips, time, calm, wince, mood, menu }) {
    const sharp = FIT * keptSize * pixels, breathe = Math.sin(time * 1.3) * 9;
    const layer = (name, angle = 0, dx = 0, dy = 0) => {
      const { at, pivot } = LAYERS[name], img = art[name];
      c.save(); c.translate(pivot[0] + dx, pivot[1] + dy); c.rotate(angle); c.drawImage(fitted(name, sharp), at[0] - pivot[0], at[1] - pivot[1], img.width, img.height); c.restore();
    };
    /** Turn an arm so that its hand is over a spot, and let the sleeve make up the rest. */
    const reach = (name, to) => {
      const { pivot, hold } = LAYERS[name], arm = [hold[0] - pivot[0], hold[1] - pivot[1]], want = [to.x - pivot[0], to.y - pivot[1]];
      const angle = Math.max(-0.75, Math.min(0.75, Math.atan2(want[1], want[0]) - Math.atan2(arm[1], arm[0])));
      const hx = arm[0] * Math.cos(angle) - arm[1] * Math.sin(angle), hy = arm[0] * Math.sin(angle) + arm[1] * Math.cos(angle);
      layer(name, angle, (want[0] - hx) * 0.8, (want[1] - hy) * 0.8);
    };
    c.save(); c.translate(x, y); c.scale(size * FIT, size * FIT); c.translate(-MOUTH.x, -MOUTH.y);
    layer('body', turn * 0.3, 0, breathe * 0.5);
    const local = (p) => ({ x: (p.x - x) / (size * FIT) + MOUTH.x, y: (p.y - y) / (size * FIT) + MOUTH.y });
    const palm = local({ x: x - away, y: y - 30 });
    reach('arm-palm', { x: palm.x + Math.sin(time * 0.9) * 26, y: palm.y + Math.cos(time * 1.1) * 30 });
    if (bottle && menu) reach('arm-bottle', { ...local(bottle) });
    else {
      // The other hand is the same hand, looking the other way
      const at = local(bottle ?? { x: x + away, y: y - 30 });
      c.save(); c.translate(MOUTH.x * 2, 0); c.scale(-1, 1);
      reach('arm-palm', { x: MOUTH.x * 2 - at.x - (bottle ? -40 : 0), y: at.y + (bottle ? 40 : Math.cos(time * 1.2) * 30) });
      c.restore();
    }
    // His face goes in front of his hands, or he would be all fingers on a phone
    layer(`head-${mood}`, turn, 0, breathe + wince * 7);
    if (mouth === 'open' || mouth === 'spit') { c.save(); c.translate(LAYERS['head-shout'].pivot[0], 100 + breathe + wince * 7); c.rotate(turn); gargle(c, mouth, time); c.restore(); }
    c.restore();
    if (!bottle || menu) return;
    // It floats over his palm. He says it prefers that.
    const name = `bottle-${3 - strips.filter((s) => s > 0).length}`, img = art[name], kept = fitted(name, FLASK * pixels);
    const bob = calm ? 0 : Math.sin(time * 1.9) * 4, tip = bottle.lift ? -bottle.lift * 0.6 : Math.sin(time * 1.4) * 0.04;
    c.save(); c.translate(bottle.x, bottle.y + bob); c.rotate(tip); c.drawImage(kept, -img.width * FLASK / 2, -img.height * FLASK / 2, img.width * FLASK, img.height * FLASK); c.restore();
  }
  /** What is sloshing about in there. Around the neck, in the paintings' pixels. */
  function gargle(c, mouth, time) {
    const my = -112;
    c.save(); c.beginPath(); c.ellipse(0, my, 92, 62, 0, 0, Math.PI * 2); c.clip();
    shape(c, LIME, (p) => { p.moveTo(-110, 60); p.lineTo(-110, my); for (let x = -110; x <= 110; x += 20) p.lineTo(x, my - 8 + Math.sin(x * 0.05 + time * 7) * 12); p.lineTo(110, 60); p.closePath(); }, 8, '#f4ffd0');
    if (mouth === 'open') for (let i = 0; i < 5; i++) { const k = (time * 0.9 + i / 5) % 1; shape(c, 'rgba(255,255,255,.5)', oval(-60 + i * 30, my + 60 - k * 100, 8 + (i % 3) * 4), 5, '#fff'); }
    c.restore();
  }

  function inked(c, { x, y, size, turn, mouth, full, bottle, away, strips, time, calm, wince }) {
    const breathe = Math.sin(time * 1.3) * 4;
    c.save(); c.translate(x, y); c.scale(size, size);
    c.save(); c.translate(0, breathe); drawBody(c); c.restore();
    const wave = { x: -away / size, y: 20 + Math.sin(time * 1.1) * 22 }, hand = bottle && { x: (bottle.x - x) / size, y: (bottle.y - y) / size };
    drawArm(c, { x: -170, y: 190 + breathe }, wave); drawHand(c, wave.x, wave.y);
    c.save(); c.translate(0, breathe * 0.5 + wince * 3); c.rotate(turn); drawHead(c, { mouth, full, time, calm }); c.restore();
    if (hand) {
      drawArm(c, { x: 170, y: 190 + breathe }, { x: hand.x + 30, y: hand.y + 40 });
      c.save(); c.translate(hand.x, hand.y); c.scale(1 / size, 1 / size); drawBottle(c, strips); c.restore();
      drawHand(c, hand.x + 40, hand.y + 34);
    }
    c.restore();
  }
  return {
    sky: () => art[sky],
    draw(c, him) { if (fetched === names.length) painted(c, him); else inked(c, him); },
  };
}
