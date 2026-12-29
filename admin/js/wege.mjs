// The ways through the form: from a fact in a sentence to the place where it is changed, and back from "Letzte Änderungen".

import { TABS, homeOf } from './felder.mjs';
import { nameOfPlace, placeOf } from './offen.mjs';

const FACTS = '#/collections/_singletons/entries/angaben';
const until = async (find, tries = 60) => { for (let i = 0; i < tries; i += 1) { const e = find(); if (e) return e; await new Promise((ok) => { setTimeout(ok, 100); }); } return null; };
const tabOf = (label) => document.querySelector(`[role=tab][data-label="${label}"]`);
// The parts of the dates screen that belong to the values the build works out.
const PART = [[/^(ausfall|eintrag|danach)/, 'ausfaelle'], [/^besondere/, 'besondere_gottesdienste'], [/^brunch\.(termine|kommend|regel)/, 'brunch']];
export const partOf = (path) => PART.find(([re]) => re.test(path))?.[1] ?? path;

let wanted = null;
async function show(name, path) {
  const tab = await until(() => tabOf(TABS.find((t) => t.name === name).label));
  if (!tab) return;
  if (tab.getAttribute('aria-selected') !== 'true') tab.click();
  if (!path) return;
  const keys = partOf(path).split('.');
  const find = () => { for (let n = keys.length; n; n -= 1) { const e = document.querySelector(`section.field[data-key-path="${keys.slice(0, n).join('.')}"]`); if (e) return e; } return null; };
  const part = await until(find, 20);
  part?.scrollIntoView({ block: 'start' });
}
export function goTo(name, path = '') {
  if (location.hash.startsWith(FACTS)) { show(name, path); return; }
  wanted = [name, path];
  location.hash = FACTS;
}
const button = (tab, path) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'weg'; b.textContent = `${tab.label} ändern`; b.addEventListener('click', () => goTo(tab.name, path)); return b; };
// The button for a fact, or for a tab. Nothing when the form does not offer it.
export const wayTo = (path) => { const tab = homeOf(path) ?? TABS.find((t) => t.name === path); return tab ? button(tab, tab.name === path ? '' : path) : null; };

// Whoever has tapped "Weitermachen" is not asked again whether to go on.
export async function goOn() { (await until(() => document.querySelector('[role=dialog] button[data-label="Zurückholen"], dialog[open] button[data-label="Zurückholen"]'), 100))?.click(); }

// A row that opens low on the screen would show its fields behind the line at the lower edge. It keeps its day in the row above them.
const FOLD = ':is(.item, .field-wrapper > .wrapper) > .header .start button';
function unfold(e) {
  const b = e.target.closest?.(FOLD);
  if (!b) return;
  const row = b.closest('.item, .wrapper');
  const said = row.querySelector('.summary')?.innerText.trim();
  if (said) b.dataset.kurz = said;
  setTimeout(() => { if (b.getAttribute('aria-expanded') === 'true' && row.getBoundingClientRect().bottom > document.getElementById('stand').getBoundingClientRect().top) row.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 200);
}

// The name of what is open, for the row with the arrow (stil.css).
const name = () => document.documentElement.style.setProperty('--ort', JSON.stringify(nameOfPlace(placeOf(location.hash))));

export function ways() {
  let before = '#/';
  let last = location.hash;
  const come = () => {
    name();
    if (!/^#\/pages\//.test(last)) before = last || '#/';
    last = location.hash;
    // Always the dates first, not the tab somebody used last time.
    if (last.startsWith(FACTS)) { const [name, path] = wanted ?? ['termine', '']; wanted = null; show(name, path); }
  };
  addEventListener('hashchange', come);
  document.addEventListener('click', unfold, true);
  // Another day, and the row does not call it by the old one.
  document.addEventListener('input', (e) => { const b = e.target.closest?.('.item, .field-wrapper > .wrapper')?.querySelector(':scope > .header .start button'); if (b) delete b.dataset.kurz; }, true);
  name();
  if (last.startsWith(FACTS)) show('termine');
  // The arrow on "Letzte Änderungen" leads back to where one was, not to a menu nobody has seen before.
  document.addEventListener('click', (e) => {
    if (!/^#\/pages\//.test(location.hash) || !e.target.closest?.('button.back')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    location.hash = before;
  }, true);
}
