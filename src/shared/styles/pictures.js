// Repaints the page's own pictures to match a style: title pictures, portraits,
// the pet battle's stage. Each is painted here, once, the first time it shows,
// so a style needs no pictures of its own to download.
import { createStyler } from './engine.js';

const OURS = /\/assets\/(?!town\/looks\/[^/]+\.webp|icons\/|looks\/)[^"')]+\.webp$/; // not the pictures you pick a style or clothes from
const URLS = /url\(\s*["']?([^"')]+)["']?\s*\)/g;
const LARGEST = 4096;

export function createPictures(style) {
  const kept = new Map(); // address -> its painted copy
  const undo = new Map(); // element or rule -> how to put it back
  const sheets = new Map(); // stylesheet -> its rules that show pictures
  const queue = [], copies = new WeakMap();
  let alive = true, working = false, tool = null, resting = 0;

  // ---- Painting ------------------------------------------------------------
  function brush(from, w, h) {
    if (!tool) { const canvas = document.createElement('canvas'); tool = { canvas, draw: createStyler(canvas, style, { clear: true, still: true }) }; }
    // Pictures are drawn at about twice the size they show, and small ones at less.
    tool.draw([from], w, h, Math.max(0.8, Math.min(2.2, Math.min(w, h) / 420)), 0);
    return tool.canvas;
  }
  function paint(img) {
    const fit = Math.min(1, LARGEST / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.round(img.naturalWidth * fit), h = Math.round(img.naturalHeight * fit);
    brush(img, w, h);
    return new Promise((done, fail) => tool.canvas.toBlob((blob) => (blob ? done(URL.createObjectURL(blob)) : fail(new Error('No picture'))), 'image/webp', 0.9));
  }
  /** The painted copy of a picture, or the picture itself if it can't be painted.
   *  What is on show goes ahead of what is only wanted `later`. */
  function painted(address, later = false) {
    let one = kept.get(address);
    if (!one) {
      one = { address, url: null };
      one.wait = new Promise((done) => { one.done = done; });
      one.img = new Image();
      one.img.src = address;
      kept.set(address, one);
      queue.push(one);
    }
    if (!later && !one.url) one.now = true;
    work();
    return one;
  }
  async function work() {
    if (working) return;
    working = true;
    clearTimeout(resting);
    for (let one = next(); one && alive; one = next()) {
      let url = one.address;
      try { await one.img.decode(); if (alive) url = await paint(one.img); } catch { /* show the picture as it is */ }
      one.img = null;
      one.url = url;
      one.done(url);
    }
    working = false;
    if (alive) resting = setTimeout(rest, 5000); else rest();
  }
  const next = () => queue.splice(Math.max(0, queue.findIndex((one) => one.now)), 1)[0];
  /** A canvas the game keeps, such as the player's own hero, painted at once. */
  function canvas(from) {
    let to = copies.get(from);
    if (to) return to;
    clearTimeout(resting);
    to = document.createElement('canvas');
    to.width = from.width; to.height = from.height;
    to.getContext('2d').drawImage(brush(from, from.width, from.height), 0, 0);
    copies.set(from, to);
    if (!working) resting = setTimeout(rest, 5000);
    return to;
  }
  /** Nothing to paint for a while: give the memory back. */
  function rest() { tool?.draw.free(); tool = null; }

  /** Swap every picture in some CSS. `set` is called again if any had to be painted first. */
  function swap(css, base, set) {
    const waits = [];
    const now = () => css.replace(URLS, (all, address) => {
      const whole = new URL(address, base).href;
      if (!OURS.test(whole)) return address.startsWith('data:') || address.startsWith('#') ? all : `url("${whole}")`;
      const one = painted(whole);
      if (!one.url) waits.push(one.wait);
      return one.url ? `url("${one.url}")` : 'linear-gradient(#0000, #0000)';
    });
    set(now());
    if (waits.length) return Promise.all(waits).then(() => { if (alive) set(now()); });
    return null;
  }

  // ---- Finding them --------------------------------------------------------
  const shows = (css, base) => [...css.matchAll(URLS)].some(([, address]) => OURS.test(new URL(address, base).href));
  function gather(rules, base, found) {
    for (const rule of rules) {
      if (rule instanceof CSSStyleRule) { if (shows(rule.style.cssText, base)) found.push({ rule, base }); } else if (rule.cssRules) gather(rule.cssRules, base, found);
    }
    return found;
  }
  function rules() {
    const waits = [];
    for (const sheet of document.styleSheets) {
      if (!sheets.has(sheet)) { try { sheets.set(sheet, gather(sheet.cssRules, sheet.href ?? document.baseURI, [])); } catch { continue; } }
      for (const { rule, base } of sheets.get(sheet)) {
        if (undo.has(rule)) continue;
        const who = rule.selectorText.replace(/::?(before|after)/g, '') || '*';
        if (!document.querySelector(who)) continue;
        const css = rule.style.cssText;
        undo.set(rule, () => { rule.style.cssText = css; });
        waits.push(swap(css, base, (next) => { rule.style.cssText = next; }));
      }
    }
    return waits;
  }
  function look(el) {
    if (el instanceof HTMLImageElement) {
      if (!OURS.test(el.src) || el.closest('.styles')) return null;
      const from = el.src, one = painted(from);
      const set = (url) => { if (el.src !== from) return; undo.set(el, () => { if (el.src === url) el.src = from; }); el.src = url; };
      if (one.url) { if (one.url !== from) set(one.url); return null; }
      if (!from.includes('/howto/')) el.style.opacity = 0; // instructions show straight away, in the game's own colours
      return one.wait.then((url) => { if (alive && url !== from) set(url); el.style.opacity = ''; });
    }
    const css = el.style?.backgroundImage;
    if (!css || !css.includes('assets/') || !css.includes('.webp')) return null;
    let mine = null; // stop if the game has changed it since
    return swap(css, document.baseURI, (next) => {
      if (mine !== null && el.style.backgroundImage !== mine) return;
      el.style.backgroundImage = next;
      mine = el.style.backgroundImage;
      undo.set(el, () => { if (el.style.backgroundImage === mine) el.style.backgroundImage = css; });
    });
  }
  const within = (el) => [look(el), ...[...el.querySelectorAll('img, [style*="url("]')].map(look)];

  const watch = new MutationObserver((changes) => {
    let page = false;
    for (const { type, target, addedNodes, attributeName } of changes) {
      if (type === 'attributes') { look(target); page ||= attributeName === 'class'; } else for (const el of addedNodes) if (el.nodeType === 1) { within(el); page = true; }
    }
    if (page) rules();
    if (undo.size > 300) for (const el of undo.keys()) if (el instanceof Element && !el.isConnected) undo.delete(el);
  });

  const ready = Promise.all([...rules(), ...within(document.documentElement)]);
  watch.observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['src', 'style', 'class'] });
  return {
    /** Everything on show now has been painted. */
    ready,
    canvas,
    /** Paint some pictures before they are needed. */
    ahead: (addresses) => Promise.all(addresses.map((a) => new URL(a, document.baseURI).href).filter((a) => OURS.test(a)).map((a) => painted(a, true).wait)),
    stop() {
      alive = false;
      watch.disconnect();
      clearTimeout(resting);
      for (const back of undo.values()) back();
      for (const { url } of kept.values()) if (url?.startsWith('blob:')) URL.revokeObjectURL(url);
      if (!working) rest();
    },
  };
}
