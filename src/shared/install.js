// Installing the game to a home screen or desktop, and playing it offline.
// Import this from every page, then call offerInstall() on its title screen.
let prompt = null; // the browser's own install prompt, once it offers one
let slot = null;

addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); prompt = e; draw(); });
addEventListener('appinstalled', () => { prompt = null; draw(); });

// ---- Playing offline ------------------------------------------------------
// Saving the game waits until this page has everything it needs. The installed
// game and computers save the lot, bit by bit. A phone in a browser tab saves
// the town and the games it opens, since the lot is about 70 MB of someone's data.
const installed = () => navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
const roomy = () => !matchMedia('(pointer: coarse)').matches && !navigator.connection?.saveData;
let wants = installed() || roomy() ? 'all' : 'page', saved = null;

const first = [];
/** Hold off saving until this promise is settled too, for a page with a few very big files. */
export const saveAfter = (promise) => { first.push(promise); };
/** Resolves once nothing new has finished downloading for a few seconds. */
async function settled() {
  for (let before = -1, now = 0; before !== now || document.readyState !== 'complete';) {
    before = now;
    await new Promise((done) => { setTimeout(done, 4000); });
    now = performance.getEntriesByType('resource').length;
  }
}
async function keepSaving() {
  await settled();
  await Promise.allSettled(first);
  await navigator.serviceWorker.register(new URL('../../sw.js', import.meta.url));
  const ask = async () => {
    if (saved === wants || document.hidden) return;
    const worker = (await navigator.serviceWorker.ready).active;
    worker?.postMessage({ save: wants, loaded: performance.getEntriesByType('resource').map((r) => r.name) });
  };
  navigator.serviceWorker.addEventListener('message', (e) => { saved = e.data?.saved ?? saved; });
  addEventListener('appinstalled', () => { wants = 'all'; ask(); });
  ask();
  setInterval(ask, 60e3); // browsers stop a long download when they feel like it
}
// Fails harmlessly in embedded previews: the game just needs internet there.
if ('serviceWorker' in navigator) keepSaving().catch(() => {});

/** Add an install button to `parent`, if this browser can install the game. */
export function offerInstall(parent) {
  slot = document.createElement('div');
  parent.append(slot);
  draw();
}

function draw() {
  if (!slot) return;
  slot.replaceChildren();
  if (prompt) {
    const button = document.createElement('button');
    button.className = 'go quiet';
    button.textContent = 'Install the game';
    button.addEventListener('click', () => {
      prompt?.prompt(); // each prompt works once; the browser may offer another
      prompt = null;
      draw();
    });
    slot.append(button);
  } else if (navigator.standalone === false && self === top) {
    // iPhones and iPads have no install prompt, so say where to find it.
    const p = document.createElement('p');
    p.textContent = 'To install the game, tap Share, then Add to Home Screen.';
    slot.append(p);
  }
}
