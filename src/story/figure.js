// Puts one painted person on the page, in the pose their gesture calls for.
import { feel } from '../shared/epic.js';
import { act, GESTURES, markArt } from '../shared/gesture.js';
import { inStyle } from '../shared/style.js';
import { portrait } from './cast.js';

export const pictureFor = (id, stage, gesture) => portrait(id, stage, GESTURES[gesture].looks);

/** `el` holds an <i> for the person and a .mark. `way` is 1 if they face right.
 *  `own` is the player's version of the hero, from own.js. Gives back the picture
 *  used, or null if nobody has drawn them. */
export function pose(el, id, stage, gesture, way, own = null) {
  const p = pictureFor(id, stage, gesture), i = el.querySelector('i'), { mark } = GESTURES[gesture];
  if (!p) return null;
  i.style.cssText = `background-image:url("${p.url}");aspect-ratio:${p.w}/${p.h};background-size:${p.cells * 100}% 100%;background-position:${p.cells > 1 ? (p.cell / (p.cells - 1)) * 100 : 50}% 50%;${p.flip ? 'scale:-1 1;' : ''}`;
  i.replaceChildren();
  const mine = id === 'hero' && own?.get(gesture);
  if (mine) {
    // Two layers, so that his head can tip on its own. Both are shared, so they are copied.
    i.style.backgroundImage = 'none'; i.classList.add('own');
    for (const from of [mine.body, mine.head].map(inStyle)) { const c = document.createElement('canvas'); c.width = from.width; c.height = from.height; c.getContext('2d').drawImage(from, 0, 0); i.append(c); }
    const head = i.lastElementChild, tip = `rotate(${mine.tilt}deg)`;
    head.style.transformOrigin = `${(mine.neck[0] / 720) * 100}% ${(mine.neck[1] / 1080) * 100}%`; head.style.transform = tip;
    if (!feel.calm) head.animate([{ transform: 'rotate(0deg)' }, { transform: `rotate(${mine.tilt * 1.3}deg)`, offset: 0.6 }, { transform: tip }], { duration: 420, easing: 'ease-out' });
  } else i.classList.remove('own');
  el.style.setProperty('--room', p.room);
  for (const m of i.getAnimations()) m.cancel();
  if (!feel.calm) act(i, gesture, way);
  el.querySelector('.mark').innerHTML = mark ? markArt(mark) : '';
  return p;
}
