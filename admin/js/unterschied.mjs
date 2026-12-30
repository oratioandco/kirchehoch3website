// What a change changed, in the words of the page: rows of [where, before, after]. No line of the files is ever shown. For the note to whoever
// looks after the website (umzug/server/notiz.mjs) a row says a little more: photo: the file of a new photo; dry: only days, times and numbers.

import { PAGES, TABS } from './felder.mjs';
import { valueOf } from './angaben.mjs';
import { builtAnew, fixedFacts } from './fest.mjs';
import { pieces, places, shapeOf } from './text.mjs';

const flat = (list, lang) => list.map((p) => (p.t === 'text' ? p.text : p.t === 'fact' ? valueOf(p.raw, lang) : flat(p.in, lang))).join('');
export const inWords = (text, lang = 'de') => flat(pieces(text), lang);

// Pairs what is gone with what came at the same spot.
export function compare(a, b) {
  const n = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i -= 1) for (let j = b.length - 1; j >= 0; j -= 1) n[i][j] = a[i] === b[j] ? n[i + 1][j + 1] + 1 : Math.max(n[i + 1][j], n[i][j + 1]);
  const out = [];
  let [i, j, gone, come] = [0, 0, [], []];
  const flush = () => { for (let k = 0; k < Math.max(gone.length, come.length); k += 1) out.push([gone[k] ?? '', come[k] ?? '']); [gone, come] = [[], []]; };
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) { flush(); i += 1; j += 1; } else if (j >= b.length || (i < a.length && n[i + 1][j] >= n[i][j + 1])) { gone.push(a[i]); i += 1; } else { come.push(b[j]); j += 1; }
  }
  flush();
  return out;
}
export function pageChanges(before, after) {
  const lang = /^language: en$/m.test(after) ? 'en' : 'de';
  const [a, b] = [before, after].map((source) => { const all = places(source); return { texts: all.filter((p) => p.pre !== undefined).map((p) => p.text), photos: all.filter((p) => p.kind === 'foto') }; });
  const file = (id) => `${id}-${shapeOf(after, b.photos.find((p) => p.id === id).line).widths[1]}.jpg`;
  // A photo is compared with a photo, by its file: another one can have the same description.
  const photo = (s) => s.split('\u0000')[1] ?? '';
  const all = [
    ...compare(a.texts, b.texts).map(([x, y]) => ['', inWords(x, lang), inWords(y, lang)]),
    ...compare(...[a, b].map((x) => x.photos.map((p) => `${p.id}\u0000${p.alt}`))).map(([x, y]) => { const [was, is] = [x, y].map((s) => s.split('\u0000')[0]); const other = is && is !== was; return [other && was ? 'Anderes Foto' : 'Foto', photo(x), photo(y), other ? { photo: file(is) } : {}]; }),
  ];
  return builtAnew(before, after) ? [...all, ['Aufbau der Seite', '', 'Hier ist etwas anders, das im Formular nicht zu sehen ist, zum Beispiel wohin ein Link führt.']] : all;
}

const day = (s) => (/^\d{4}-\d\d-\d\d$/.test(s) ? new Intl.DateTimeFormat('de', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${s}T00:00:00Z`)) : s);
function said(field, v) {
  if (v === undefined || v === null || v === '') return '';
  if (field.type === 'date') return day(v);
  if (field.type === 'time') return `${v} Uhr`;
  if (field.options) return field.options.find((o) => o.value === v)?.label ?? '';
  if (field.fields) return field.fields.map((f) => said(f, v[f.name])).filter(Boolean).join(', ');
  return field.widget === 'satz' ? inWords(v, field.name.endsWith('_en') ? 'en' : 'de') : String(v);
}
function walk(fields, a, b, where, out) {
  for (const f of fields) {
    const [x, y] = [a?.[f.name], b?.[f.name]];
    if (JSON.stringify(x) === JSON.stringify(y)) continue;
    if (f.widget === 'list') {
      const one = f.field ?? { fields: f.fields };
      const rows = (l) => (l ?? []).map((v) => said(one, v));
      for (const [p, q] of compare(rows(x), rows(y))) out.push([[...where, f.label].join(', '), p, q, { dry: Boolean(f.field?.type) || f.fields?.every((g) => g.type) }]);
    } else if (f.widget === 'object') walk(f.fields, x, y, where.at(-1) === f.label ? where : [...where, f.label], out);
    else if (said(f, x) !== said(f, y)) out.push([[...where, f.label].join(', '), said(f, x), said(f, y), { dry: Boolean(f.type || f.options) || f.widget === 'number' }]);
  }
  return out;
}
export function factChanges(before, after) {
  const [a, b] = [before, after].map((s) => JSON.parse(s));
  // What the form does not offer comes first: nobody changed it by accident.
  return [...fixedFacts(a, b).map(([name, x, y]) => [name, x, y]), ...TABS.flatMap((t) => walk(t.fields, a, b, [], []))];
}

// The files a volunteer changes, and what they are called in the form.
export function nameOf(path) {
  if (path === 'content/facts.json') return 'Termine und Angaben';
  const page = PAGES.find(([name]) => path === `content/${name}.md`);
  return page ? `Seite „${page[1]}“` : '';
}
export const changesInFull = (path, before, after) => (path.endsWith('.json') ? factChanges : pageChanges)(before, after);
export const changesIn = (...a) => changesInFull(...a).map((row) => row.slice(0, 3));

// Only the spot that is different, with a few words around it, so that it is found in a long sentence: [before it, itself, after it].
const NEAR = 6;
export function spot(a, b) {
  const [x, y] = [a.split(' '), b.split(' ')];
  let from = 0;
  while (from < Math.min(x.length, y.length) && x[from] === y[from]) from += 1;
  let end = 0;
  while (end < Math.min(x.length, y.length) - from && x.at(-1 - end) === y.at(-1 - end)) end += 1;
  return [x, y].map((w) => {
    const [pre, post] = [w.slice(0, from), w.slice(w.length - end)];
    return [`${pre.length > NEAR ? '… ' : ''}${pre.slice(-NEAR).join(' ')}`, w.slice(from, w.length - end).join(' '), `${post.slice(0, NEAR).join(' ')}${post.length > NEAR ? ' …' : ''}`];
  });
}
