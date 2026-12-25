// Puts one painted person on the page, in the pose their gesture calls for.
import { feel } from '../shared/epic.js';
import { act, GESTURES, markArt } from '../shared/gesture.js';
import { portrait } from './cast.js';

export const pictureFor = (id, stage, gesture) => portrait(id, stage, GESTURES[gesture].looks);

/** `el` holds an <i> for the person and a .mark. `way` is 1 if they face right.
 *  Gives back the picture used, or null if nobody has drawn them. */
export function pose(el, id, stage, gesture, way) {
  const p = pictureFor(id, stage, gesture), i = el.querySelector('i'), { mark } = GESTURES[gesture];
  if (!p) return null;
  i.style.cssText = `background-image:url("${p.url}");aspect-ratio:${p.w}/${p.h};background-size:${p.cells * 100}% 100%;background-position:${p.cells > 1 ? (p.cell / (p.cells - 1)) * 100 : 50}% 50%;${p.flip ? 'scale:-1 1;' : ''}`;
  el.style.setProperty('--room', p.room);
  for (const m of i.getAnimations()) m.cancel();
  if (!feel.calm) act(i, gesture, way);
  el.querySelector('.mark').innerHTML = mark ? markArt(mark) : '';
  return p;
}
