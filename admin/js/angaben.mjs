// The facts as they were last read, for the values that stand in the sentences. The words are made by the build itself, so the form
// shows exactly what the page will say.

import { readFacts } from '../../build/facts.mjs';
import { addDays, coming, dayState } from '../../build/days.mjs';
import { formatDate, plain } from '../../build/render.mjs';
import { today } from './text.mjs';

let raw = null;
let facts = null;
export const setFacts = (value) => { raw = value; try { facts = readFacts(JSON.stringify(value)).facts; } catch { /* the last good ones stay */ } };
export const rawFacts = () => raw;
// The entries of one list of days that are not over, as one line for people.
export function listOf(path, lang = 'de') {
  const list = coming(path.split('.').reduce((o, k) => o?.[k], facts) ?? [], today());
  return list.map((x) => (typeof x === 'string' ? formatDate(x, lang) : `${formatDate(x.datum, lang)}${x.name ? `, ${x.name}` : ''}`)).join(' · ') || 'Gerade ist keiner eingetragen.';
}
// A sentence for a cancelled Sunday stands in the form all year. Without one it is shown with next Sunday as the example.
const example = (day) => { const d = [1, 2, 3, 4, 5, 6, 7].map((n) => addDays(day, n)).find((x) => new Date(`${x}T00:00:00Z`).getUTCDay() === 0); return { ...facts, ausfaelle: [{ datum: d }] }; };
export function valueOf(chip, lang = 'de', now = facts) {
  if (!facts) return '…';
  const day = today();
  try {
    const s = plain({ file: '', facts: now, lang, day, address: '', words: { 'termin-brunch': 'Brunch-Gottesdienst', 'anderer-ort': 'an einem anderen Ort' }, meta: { updated: day }, stateOf: (d) => dayState(now, d) }, chip);
    if (/^\{\{(ausfall|danach)\./.test(chip)) return s || (now === facts ? valueOf(chip, lang, example(day)) : '');
    return s || 'noch leer';
  } catch { return 'kommt von selbst'; }
}
