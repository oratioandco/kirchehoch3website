// facts.json on its way into the form and back. The order of the file stays, so that one new date is one changed line.
// What follows from another fact is worked out here, so nobody can forget it.

import { addDays } from '../../build/days.mjs';
import { BRUNCH, GUEST, SERVICES } from './felder.mjs';
import { today } from './text.mjs';

const plain = (v) => v && typeof v === 'object' && !Array.isArray(v);
// A row of a list only takes over the order of its fields. What it leaves empty is empty: the row that stood in its place before may be gone, and its
// address or its answer must not come back in another service.
const inRow = (old, now) => (plain(now) && plain(old) ? Object.fromEntries([...Object.keys(old).filter((k) => k in now), ...Object.keys(now).filter((k) => !(k in old))].map((k) => [k, inOldOrder(old[k], now[k])])) : now);
export function inOldOrder(old, now) {
  if (Array.isArray(now)) return now.map((v, i) => inRow(old?.[i], v));
  if (!plain(now) || !plain(old)) return now;
  const keys = [...Object.keys(old), ...Object.keys(now).filter((k) => !(k in old))];
  return Object.fromEntries(keys.map((k) => [k, k in now ? inOldOrder(old[k], now[k]) : old[k]]));
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// The editor ties marks of its own to the rows of a list, to know them again when one is moved. Nobody typed them and no file holds them: they
// are gone before anything is looked at. In a file they stay what they are, something the form does not offer.
export const typed = (v) => (Array.isArray(v) ? v.map(typed) : plain(v) ? Object.fromEntries(Object.entries(v).filter(([k]) => !k.startsWith('__sc_')).map(([k, x]) => [k, typed(x)])) : v);

export function complete(old, value, day = today()) {
  const f = inOldOrder(old, value);
  for (const k of ['ausfaelle', 'besondere_gottesdienste']) f[k] ??= [];
  f.brunch.termine ??= [];
  for (const s of f.besondere_gottesdienste) { for (const k of ['name', 'name_en', 'datum', 'uhrzeit', 'ort', 'text', 'sonntag']) s[k] ??= ''; s.name_en = SERVICES[s.name] ?? s.name_en; }
  const z = f.freizeit;
  const real = (d) => /^\d{4}-\d\d-\d\d$/.test(d ?? '');
  if (real(z.beginn)) z.ende = addDays(z.beginn, 3);
  // The announcement leads where its sentence says, and goes when its day is over.
  const g = f.gast;
  for (const k of ['text', 'tag', 'uhrzeit']) g[k] ??= '';
  if (GUEST[g.text]) { g.seite = GUEST[g.text]; g.bis = g.text.includes('{{gast.tag') ? g.tag : z.ende; }
  if (real(z.fruehpreis_bis)) z.spaeter_ab = addDays(z.fruehpreis_bis, 1);
  for (const k of ['frueh', 'spaeter']) {
    const summe = 2 * z.preise.mehrbett_eigenes_bad[k] + z.preise.kinder_2_bis_5[k] + z.preise.kinder_6_bis_18[k];
    Object.assign(z.beispiel[k], { summe, anzahlung: summe / 2 });
  }
  const month = new Intl.DateTimeFormat('de', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${day}T00:00:00Z`));
  const groups = ['musikteam', 'hauskreis', 'psalmengebet', 'teenagerkreis'];
  if (groups.some((g) => !same(old.gruppen[g], f.gruppen[g]))) f.gruppen.angaben_vom = month;
  if (!same(old.gruppen.karow, f.gruppen.karow)) f.gruppen.karow.angaben_vom = month;
  // Words the owner has written there stay.
  const child = f.offen.kinder_brunch;
  if (!same(old.offen.kinder_brunch.text, child.text) || BRUNCH[child.text]) child.text_en = BRUNCH[child.text] ?? '';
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
