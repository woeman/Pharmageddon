// The pharmacist as the player has made him in the mirror, for anywhere he talks.
// His arms stay put, so his face, the tilt of his head and how he moves do the work.
import { changed, heroPortrait } from '../shared/look/hero.js';

/** Gesture to [the face he pulls, how far his head tips in degrees]. */
const MOODS = {
  calm: ['calm', 0], nod: ['calm', 6], shake: ['think', -5], lean: ['point', 5], think: ['think', 7], shrug: ['shrug', -7], point: ['point', 3], show: ['calm', 9], laugh: ['laugh', -8], cheer: ['shout', -7],
  proud: ['proud', -7], shout: ['shout', -4], gasp: ['shout', -8], bow: ['bow', 15], wave: ['proud', -5], warm: ['proud', 6], sorry: ['bow', 11], plead: ['plead', 6], cry: ['bow', 14],
};
export const isMood = (gesture) => Object.hasOwn(MOODS, gesture);

/** Draw him for these gestures. Gives back a Map of gesture to { body, head, neck, tilt },
 *  or null if the player hasn't changed him or a picture couldn't be fetched. */
export async function ownHero(storage, gestures = Object.keys(MOODS)) {
  if (!changed(storage)) return null;
  const faces = new Map(), out = new Map();
  try {
    for (const g of new Set(['calm', ...gestures])) {
      const [face, tilt] = MOODS[g];
      if (!faces.has(face)) faces.set(face, await heroPortrait(storage, face));
      out.set(g, { ...faces.get(face), tilt });
    }
  } catch { return null; }
  return out;
}
