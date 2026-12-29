// When saving is refused: leads to the first spot that is not right, and keeps the reason for the line at the lower edge until it is.
// The checks of start.mjs tell what they found, on saving, and again after every change that follows a refusal.

import { placeOf } from './offen.mjs';

let [tried, place, faults] = ['', '', []];
const here = () => placeOf(location.hash);
// list: [the way to the field, what is wrong with it], …
export const judged = (name, list) => { [place, faults] = [name, list]; };

// The editor has checks of its own, for a field that is empty. What it says stands beside the field.
const shown = () => [...document.querySelectorAll('.field > .validation')].find((e) => e.innerText.trim());
const words = (e) => e.innerText.replace(/^\s*error\s*/, '').trim().split('\n')[0];
const first = () => (place === here() && faults.length ? faults[0] : shown() ? [shown().closest('.field').dataset.keyPath, words(shown())] : null);

export function toSpot() {
  const [path] = first() ?? [];
  if (!path) return;
  // On a page the sentence itself is marked, and the editor knows only the page as a whole.
  const mark = document.querySelector('.kh3 .stelle.falsch');
  if (mark) { mark.scrollIntoView({ block: 'center' }); mark.querySelector('.worte').focus({ preventScroll: true }); return; }
  // The editor opens the tab and the row, and goes there.
  window.postMessage({ type: 'highlight-editor-field', payload: { locale: '_default', keyPath: path } }, location.origin);
}
// The reason, or nothing: nobody has tried to save yet, or all is well again.
export function wrong() {
  if (tried !== here()) return '';
  return first()?.[1] ?? '';
}
document.addEventListener('click', (e) => {
  if (!e.target.closest?.('[role=toolbar] button[data-label="Speichern"]')) return;
  tried = here();
  // Is it saved, the button cannot be used any more. Until the checks are done, a moment goes by.
  setTimeout(() => { if (wrong()) toSpot(); }, 500);
}, true);
addEventListener('hashchange', () => { if (tried !== here()) tried = ''; });
