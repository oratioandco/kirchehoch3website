// What stands in the files but not in the form: the bank account, the links for giving, the people to trust, the emergency numbers, and how
// a page is built. The program that publishes refuses a change of these (umzug/server/), and "Letzte Änderungen" calls it by its name.

import { TABS } from './felder.mjs';
import { chipsOf, places } from './text.mjs';

// Not in the form, but it follows from what is: fakten.mjs works these out, and the build does the sum again.
const WORKED_OUT = ['stand', 'freizeit.ende', 'freizeit.spaeter_ab', 'freizeit.beispiel', 'gruppen.angaben_vom', 'gruppen.karow.angaben_vom'];
const offered = (fields, path = []) => fields.flatMap((f) => (f.widget === 'object' ? offered(f.fields, [...path, f.name]) : [[...path, f.name].join('.')]));
const OPEN = [...TABS.flatMap((t) => offered(t.fields)), ...WORKED_OUT];
const NAMES = [[/^konten/, 'Bankverbindung'], [/^links\.spenden/, 'Spendenlink'], [/^links/, 'Fester Link'], [/^kontakte\.kinderschutz/, 'E-Mail-Adresse der Vertrauenspersonen'], [/^personen\.vertrauen/, 'Vertrauenspersonen'],
  [/^(notruf|offen\.(nachts|gewalt|hilfetelefon|vertrauen_telefon|reden_vertraulich))/, 'Hilfe für Menschen in Not'], [/^(beratung|offen\.beratung)/, 'Angaben zur Beratung'], [/^gemeinde/, 'Angaben zur Gemeinde'], [/^predigten/, 'Ältere Predigten']];
const nameOf = (path) => NAMES.find(([re]) => re.test(path))?.[1] ?? 'Feste Angabe';

// Notes for people begin with an underscore, or say where something stands. They are on no page.
function leaves(v, path = '', out = new Map()) {
  if (path && OPEN.some((p) => path === p || path.startsWith(`${p}.`))) return out;
  if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (!k.startsWith('_') && k !== 'wo') leaves(x, path ? `${path}.${k}` : k, out); } else out.set(path, String(v ?? ''));
  return out;
}
// [[what it is called, before, after, its path], …]
export function fixedFacts(before, after) {
  const [a, b] = [leaves(before), leaves(after)];
  return [...new Set([...a.keys(), ...b.keys()])].filter((k) => a.get(k) !== b.get(k)).map((k) => [nameOf(k), a.get(k) ?? '', b.get(k) ?? '', k]);
}
// The fixed facts of one file, everything else of the other. For the owner, who changes them in the own folder.
export function withFixed(own, stored) {
  const f = structuredClone(stored);
  for (const [, , , path] of fixedFacts(stored, own)) {
    const keys = path.split('.');
    const last = keys.pop();
    const [from, to] = [own, f].map((o, i) => keys.reduce((x, k) => (i ? (x[k] ??= {}) : x?.[k]), o));
    if (from && last in from) to[last] = from[last]; else delete to[last];
  }
  return f;
}

// How a page is built: every line that is no text for the form, and inside the texts the facts and the places the links lead to.
function skeleton(source) {
  const lines = source.replace(/^updated: .*$/m, '').split('\n');
  const [firm, inside] = [[], []];
  const seen = new Set();
  for (const p of places(source)) {
    if (p.kind === 'foto') seen.add(p.line);
    else if (p.pre !== undefined || p.kind === 'wert') { seen.add(p.line); inside.push(...chipsOf(p.text), ...(`${p.text}${p.post ?? ''}`.match(/\]\([^)]*\)|\{#[^}]*\}/g) ?? [])); }
  }
  lines.forEach((l, i) => { if (l.trim() && !seen.has(i)) firm.push(l); });
  return { firm, inside };
}
const without = (list, gone) => { const left = [...gone]; return list.filter((x) => { const i = left.indexOf(x); if (i >= 0) left.splice(i, 1); return i < 0; }); };
// The form can take a sentence away with everything in it. It cannot bring a new link or fact, and it cannot touch the lines in between.
export function builtAnew(before, after) {
  const [a, b] = [skeleton(before), skeleton(after)];
  return a.firm.join('\n') !== b.firm.join('\n') || without(b.inside, a.inside).length > 0;
}
