// Puts a style on the page: draws over the game's canvas, live, and restyles its
// buttons, panels and pictures.
import { createStyler } from './engine.js';
import { createPictures } from './pictures.js';

/** `calm()` says whether the player wants things to keep still. */
export function wear(style, { calm }) {
  const root = document.documentElement, css = document.createElement('style');
  css.textContent = style.css;
  document.head.append(css);
  root.dataset.restyle = style.id;
  root.dataset.game = location.pathname.split('/').pop().replace('.html', '') || 'index';
  const pictures = createPictures(style), src = document.querySelector('#town, #street, #river, #floor, #threads');
  const off = [() => pictures.stop(), () => css.remove(), () => { delete root.dataset.restyle; }];
  if (src) off.push(cover(src, style, calm));
  return { ready: pictures.ready, ahead: pictures.ahead, canvas: pictures.canvas, stop: () => off.forEach((undo) => undo()) };
}

function cover(src, style, calm) {
  // Only the battle's canvas is see-through, as the rest of its stage is pictures.
  const clear = src.id === 'threads', over = document.querySelector('#over');
  const out = document.createElement('canvas'), frames = new MessageChannel();
  out.id = 'restyled';
  out.setAttribute('aria-hidden', 'true');
  (over ?? src).after(out);
  const styler = createStyler(out, style, { clear }), start = performance.now();
  let alive = true, scale = 1, last = 0, gaps = [], drawn = -1e9, spot = '';
  // The next frame is asked for after this one is over, so the game always paints first.
  frames.port1.onmessage = () => { if (alive) requestAnimationFrame(tick); };
  function tick(now) {
    if (!alive) return;
    frames.port2.postMessage(0);
    // A look can ask for stop-motion: fewer redraws a second, held in between.
    if (style.fps && now - drawn < 1000 / style.fps - 4) return;
    drawn = now;
    const pixels = Math.min(devicePixelRatio, 2);
    // A slow device gets fewer pixels rather than fewer frames.
    if (!style.fps && last && now - last < 200) {
      gaps.push(now - last);
      if (gaps.length === 60) { if (gaps.reduce((a, b) => a + b) / 60 > 24 && pixels * scale > 1.1) scale -= 0.2; gaps = []; }
    }
    last = now;
    const w = src.offsetWidth, h = src.offsetHeight, px = pixels * scale;
    const at = `position:absolute;left:${src.offsetLeft}px;top:${src.offsetTop}px;width:${w}px;height:${h}px;pointer-events:none;z-index:${getComputedStyle(src).zIndex};margin:0;`;
    if (at !== spot) out.style.cssText = spot = at;
    if (clear) { const blank = 'blank' in src.dataset; out.hidden = blank; if (blank) return; }
    if (w && h) styler(over ? [src, over] : [src], Math.round(w * px), Math.round(h * px), px, calm() ? 0 : (now - start) / 1000, src.camera);
    out.dataset.frames = Number(out.dataset.frames ?? 0) + 1; // for the browser test
  }
  requestAnimationFrame(tick);
  if (clear) src.style.opacity = 0;
  return () => { alive = false; frames.port1.close(); styler.free(); out.remove(); src.style.opacity = ''; };
}
