// The facts as they were last read, for the values that stand in the sentences. The words are made by the build itself, so the form
// shows exactly what the page will say.

import { readFacts } from '../../build/facts.mjs';
import { dayState } from '../../build/days.mjs';
import { plain } from '../../build/render.mjs';
import { today } from './text.mjs';

let raw = null;
let facts = null;
export const setFacts = (value) => { raw = value; try { facts = readFacts(JSON.stringify(value)).facts; } catch { /* the last good ones stay */ } };
export const rawFacts = () => raw;
export function valueOf(chip, lang = 'de') {
  if (!facts) return '…';
  const day = today();
  try {
    const s = plain({ file: '', facts, lang, day, address: '', words: { 'termin-brunch': 'Brunch-Gottesdienst' }, meta: { updated: day }, stateOf: (d) => dayState(facts, d) }, chip);
    return s || 'noch leer';
  } catch { return 'kommt von selbst'; }
}
