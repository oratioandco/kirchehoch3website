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
// was: what this visit has seen there already. "can": it was open, so now it is saved or thrown away. "asks": the question was answered.
export function after(list, { here, can, asks, since, was = '' }) {
  if (!here) return list;
  if (can) return list.includes(here) ? list : [...list, here];
  // On opening, the editor needs a moment until it asks whether to go on with what was kept. The question before throwing away needs
  // a moment to disappear, and nobody waits for that.
  return was === 'can' || (!asks && since >= (was === 'asks' ? 1500 : 4000)) ? list.filter((n) => n !== here) : list;
}
// done: the page that has just been saved. Its button can still be used for a moment.
let [clean, visit, was, open, done] = [0, '', '', '', ''];
export function unsaved(now = Date.now()) {
  const here = placeOf(location.hash);
  if (here !== visit) [visit, was, clean, done] = [here, '', now, ''];
  const button = here && document.querySelector('[role=toolbar] button[data-label="Speichern"]');
  if (button?.disabled) done = '';
  const can = Boolean(button) && !button.disabled && here !== done;
  const asks = Boolean(document.querySelector('dialog[open], [role=dialog], [role=alertdialog]'));
  if (!button || can || asks) clean = now;
  if (can) [was, open] = ['can', here];
  else if (asks && !was) was = 'asks';
  const old = kept();
  const list = button ? after(old, { here, can, asks, since: now - clean, was }) : old;
  if (list !== old && list.join() !== old.join()) keep(list);
  // While the editor asks whether to go on, what was kept is not back yet.
  return { here: can, kept: list.filter((n) => (n !== here || asks) && nameOfPlace(n)) };
}
// After saving, the editor may already have gone on to the list. What was open last is what was saved.
export function saved() { done = placeOf(location.hash); keep(kept().filter((n) => n !== done && n !== open)); }
