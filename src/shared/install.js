// Installing the game to a home screen or desktop, and playing it offline.
// Import this from every page, then call offerInstall() on its title screen.
let prompt = null; // the browser's own install prompt, once it offers one
let slot = null;

addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); prompt = e; draw(); });
addEventListener('appinstalled', () => { prompt = null; draw(); });

if ('serviceWorker' in navigator) {
  // Fails harmlessly in embedded previews: the game just needs internet there.
  navigator.serviceWorker.register(new URL('../../sw.js', import.meta.url)).catch(() => {});
}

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
