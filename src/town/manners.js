// Who is in the middle of a gesture in the street, for their little sprite to act out.
import { feel } from '../shared/epic.js';
import { GESTURES, sample } from '../shared/gesture.js';

/** How each rival says their usual lines. */
export const RIVAL_MANNERS = {
  bulk: { greeting: 'shout', challenge: 'point', win: 'proud', lose: 'shrug', rematch: 'cheer', after: 'warm' },
  wellness: { greeting: 'calm', challenge: 'show', win: 'proud', lose: 'sorry', rematch: 'point', after: 'warm' },
  heritage: { greeting: 'point', challenge: 'nod', win: 'shake', lose: 'warm', rematch: 'laugh', after: 'think' },
  app: { greeting: 'wave', challenge: 'show', win: 'proud', lose: 'shrug', rematch: 'laugh', after: 'gasp' },
  night: { greeting: 'gasp', challenge: 'think', win: 'show', lose: 'sorry', rematch: 'point', after: 'shrug' },
  franchise: { greeting: 'think', challenge: 'proud', win: 'laugh', lose: 'gasp', rematch: 'show', after: 'plead' },
};

export function createManners(clock = () => performance.now() / 1000) {
  const acting = new Map();
  return {
    /** Someone does a gesture, and holds the end of it for `seconds` in all. */
    start(who, name, seconds = 2.6) { if (who) acting.set(who, { name, at: clock(), until: clock() + seconds }); },
    stop(who) { acting.delete(who); },
    /** What they are doing now: { x, y, tilt, wide, tall, mark, age }, or nothing. */
    of(who) {
      const a = acting.get(who);
      if (!a) return null;
      const now = clock(), age = now - a.at, left = a.until - now;
      if (left <= 0) { acting.delete(who); return null; }
      const { mark } = GESTURES[a.name];
      if (feel.calm) return { x: 0, y: 0, tilt: 0, wide: 1, tall: 1, mark, age: 9 };
      // Ease back to standing over the last moment.
      const m = sample(a.name, age), k = Math.min(1, left / 0.2);
      return { x: m.x * k, y: m.y * k, tilt: m.tilt * k, wide: 1 + (m.wide - 1) * k, tall: 1 + (m.tall - 1) * k, mark, age };
    },
  };
}
