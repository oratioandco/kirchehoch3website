// facts.json on its way into the form and back. The order of the file stays, so that one new date is one changed line.
// What follows from another fact is worked out here, so nobody can forget it.

import { addDays } from '../../build/days.mjs';
import { today } from './text.mjs';

const plain = (v) => v && typeof v === 'object' && !Array.isArray(v);
export function inOldOrder(old, now) {
  if (Array.isArray(now)) return now.map((v, i) => inOldOrder(old?.[i], v));
  if (!plain(now) || !plain(old)) return now;
  const keys = [...Object.keys(old), ...Object.keys(now).filter((k) => !(k in old))];
  return Object.fromEntries(keys.map((k) => [k, k in now ? inOldOrder(old[k], now[k]) : old[k]]));
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function complete(old, value, day = today()) {
  const f = inOldOrder(old, value);
  for (const k of ['ausfaelle', 'besondere_gottesdienste']) f[k] ??= [];
  f.brunch.termine ??= [];
  for (const s of f.besondere_gottesdienste) for (const k of ['name', 'name_en', 'datum', 'uhrzeit', 'ort', 'text', 'text_en', 'sonntag']) s[k] ??= '';
  const z = f.freizeit;
  const real = (d) => /^\d{4}-\d\d-\d\d$/.test(d ?? '');
  if (real(z.beginn)) z.ende = addDays(z.beginn, 3);
  if (real(z.fruehpreis_bis)) z.spaeter_ab = addDays(z.fruehpreis_bis, 1);
  for (const k of ['frueh', 'spaeter']) {
    const summe = 2 * z.preise.mehrbett_eigenes_bad[k] + z.preise.kinder_2_bis_5[k] + z.preise.kinder_6_bis_18[k];
    Object.assign(z.beispiel[k], { summe, anzahlung: summe / 2 });
  }
  const month = new Intl.DateTimeFormat('de', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${day}T00:00:00Z`));
  const groups = ['musikteam', 'hauskreis', 'psalmengebet', 'teenagerkreis'];
  if (groups.some((g) => !same(old.gruppen[g], f.gruppen[g]))) f.gruppen.angaben_vom = month;
  if (!same(old.gruppen.karow, f.gruppen.karow)) f.gruppen.karow.angaben_vom = month;
  f.stand = day;
  return f;
}
// Sorted only on the way into the file. Until then every day stays in the row the form shows, and so does what is said about it.
export const inOrder = (f) => ({ ...f, ausfaelle: [...f.ausfaelle].sort((a, b) => a.datum.localeCompare(b.datum)), brunch: { ...f.brunch, termine: [...f.brunch.termine].sort() } });
// Written the way a person would: what fits on one line stays on one, and a blank line stands between the parts.
const flat = (v) => {
  if (Array.isArray(v)) return `[${v.map(flat).join(', ')}]`;
  if (plain(v)) return `{ ${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${flat(x)}`).join(', ')} }`;
  return JSON.stringify(v);
};
const deep = (v) => (Array.isArray(v) || plain(v) ? 1 + Math.max(0, ...Object.values(v).map(deep)) : 0);
function lines(v, tab, key) {
  if (!deep(v) || !Object.keys(v).length || (tab && deep(v) < 3 && !(Array.isArray(v) && deep(v) > 1) && flat(v).length + tab.length < 118 && !/_lies|_hinweis/.test(key))) return flat(v);
  const inner = `${tab}  `;
  if (Array.isArray(v)) return `[\n${v.map((x) => inner + lines(x, inner, '')).join(',\n')}\n${tab}]`;
  return `{\n${Object.entries(v).map(([k, x], i, all) => `${!tab && i && !all[i - 1][0].startsWith('_hinweis') && !k.startsWith('_beispiel') ? '\n' : ''}${inner}${JSON.stringify(k)}: ${lines(x, inner, k)}`).join(',\n')}\n${tab}}`;
}
export const write = (f) => `${lines(f, '', '')}\n`;
