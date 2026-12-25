// The talking box: one line at a time, with a face and sometimes a choice.
import { feel } from '../shared/epic.js';

export function createTalk(box, { faces, spots, onLetter = () => {} }) {
  const face = box.querySelector('canvas'), who = box.querySelector('b'), text = box.querySelector('p'), choices = box.querySelector('.choices'), more = box.querySelector('i');
  // Every look lays its faces out the same way, some of them larger.
  const sheetWidth = () => Math.max(...Object.values(spots).map(([x, , w]) => x + w)) + 1;
  let queue = [], line = null, shown = 0, timer = 0, done = null;

  function next() {
    line = queue.shift();
    if (!line) { close(); return; }
    who.textContent = line.who ?? '';
    who.hidden = !line.who;
    const at = spots[line.face];
    face.hidden = !at;
    if (at) { const c = face.getContext('2d'); const k = faces.width / sheetWidth(); c.imageSmoothingEnabled = false; face.width = face.height = 72 * k; c.drawImage(faces, ...at.map((n) => n * k), 0, 0, 72 * k, 72 * k); }
    text.textContent = '';
    choices.replaceChildren();
    more.hidden = true;
    shown = feel.calm ? line.text.length : 0;
    clearInterval(timer);
    timer = setInterval(type, 22);
    type();
  }
  function type() {
    shown = Math.min(line.text.length, shown + 1);
    text.textContent = line.text.slice(0, shown);
    if (shown % 3 === 1 && shown < line.text.length) onLetter(line);
    if (shown === line.text.length) finish();
  }
  function finish() {
    clearInterval(timer);
    text.textContent = line.text;
    shown = line.text.length;
    if (!line.choices) { more.hidden = false; return; }
    if (choices.childElementCount) return;
    for (const [label, run] of line.choices) {
      const b = document.createElement('button');
      b.textContent = label;
      b.addEventListener('click', (e) => { e.stopPropagation(); queue = []; const after = done; done = null; close(); run?.(); after?.(); });
      choices.append(b);
    }
    choices.firstElementChild.focus({ preventScroll: true });
  }
  function close() { clearInterval(timer); line = null; box.hidden = true; const after = done; done = null; after?.(); }
  /** Skip to the end of the line, or on to the next. */
  function tap() {
    if (!line) return;
    if (shown < line.text.length) finish();
    else if (!line.choices) next();
  }
  box.addEventListener('click', tap);
  return {
    get open() { return !!line; },
    tap,
    set faces(sheet) { faces = sheet; },
    /** Lines are { who, face, text, choices: [[label, run], …] }. */
    say(lines, after) { queue = [...lines]; done = after ?? null; box.hidden = false; next(); },
  };
}
