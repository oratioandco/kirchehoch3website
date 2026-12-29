// What was changed and is not saved. The line at the lower edge says so, otherwise "Alles ist online" stands below a change that is not.
// The button "Speichern" of the editor knows it: it can be used as long as something is open. Whoever leaves the form without saving
// finds the change again later, because the editor keeps it on this device. That is remembered here under the name of the page.

import { LOCKED, PAGES } from './felder.mjs';

const KEY = 'kh3-offen';
const kept = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? []; } catch { return []; } };
const keep = (list) => { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* then the line says it only while the form is open */ } };
export const nameOfPlace = (name) => (name === 'angaben' ? 'Termine und Angaben' : [...PAGES, ...LOCKED].find(([n]) => n === name)?.[1] ?? '');
export const placeOf = (hash) => /^#\/collections\/_singletons\/entries\/([\w-]+)/.exec(hash)?.[1] ?? '';

// here: the page that is open. can: whether it can be saved. asks: the editor is just asking something. since: how long nothing is open.
export function after(list, { here, can, asks, since }) {
  if (!here) return list;
  if (can) return list.includes(here) ? list : [...list, here];
  // On opening, the editor needs a moment until it asks whether to go on with what was kept.
  return !asks && since > 4000 ? list.filter((n) => n !== here) : list;
}
let clean = 0;
export function unsaved(now = Date.now()) {
  const here = placeOf(location.hash);
  const button = here && document.querySelector('[role=toolbar] button[data-label="Speichern"]');
  const can = Boolean(button) && !button.disabled;
  if (!button || can) clean = now;
  const old = kept();
  const list = button ? after(old, { here, can, asks: Boolean(document.querySelector('dialog[open], [role=dialog], [role=alertdialog]')), since: now - clean }) : old;
  if (list !== old && list.join() !== old.join()) keep(list);
  return { here: can, kept: list.filter((n) => n !== here && nameOfPlace(n)) };
}
export const saved = () => keep(kept().filter((n) => n !== placeOf(location.hash)));
