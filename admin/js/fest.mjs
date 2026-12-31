// What stands in the files and nobody changes in the form: the bank account, the telephone, the mailboxes, the links, the people to turn to,
// the emergency numbers, and how a page is built. The program that publishes refuses a change of these (umzug/server/), and "Letzte Änderungen" calls it by its name.

import { closedFault } from './bereiche.mjs';
import { TABS } from './felder.mjs';
import { chipsOf, places } from './text.mjs';

// Not in the form, but it follows from what is: fakten.mjs works these out, and the build does the sum again.
export const WORKED_OUT = ['stand', 'freizeit.ende', 'freizeit.spaeter_ab', 'freizeit.beispiel', 'gruppen.angaben_vom', 'gruppen.karow.angaben_vom', 'offen.kinder_brunch.text_en', 'gast.seite', 'gast.bis'];
const offered = (fields, path = []) => fields.filter((f) => !f.readonly).flatMap((f) => (f.widget === 'object' ? offered(f.fields, [...path, f.name]) : [[...path, f.name]]));
const OPEN = [...TABS.flatMap((t) => offered(t.fields)), ...WORKED_OUT.map((p) => p.split('.'))];
const NAMES = [[/(^|\.)_|^offen\.\w+\.wo$/, 'Hinweis für die Betreuung'], [/^konten/, 'Bankverbindung'], [/^links\.spenden/, 'Spendenlink'], [/^links/, 'Fester Link'], [/^kontakte\.kinderschutz/, 'E-Mail-Adresse der Vertrauenspersonen'], [/^kontakte/, 'E-Mail-Adresse'], [/^personen\.vertrauen/, 'Vertrauenspersonen'],
  [/^(notruf|offen\.(nachts|gewalt|hilfetelefon|vertrauen_telefon|reden_vertraulich))/, 'Hilfe für Menschen in Not'], [/^(beratung|offen\.beratung|personen\.(paarberatung|ehekurs))/, 'Angaben zur Beratung'], [/^gemeinde\.(telefon|strasse|plz|ort)/, 'Adresse und Telefon'], [/^gemeinde/, 'Angaben zur Gemeinde'], [/^gruppen\.teenagerkreis/, 'Ort des Teenagerkreises'], [/^offen\.tuer/, 'Der Eingang'], [/^offen\.kinder/, 'Kinderprogramm'], [/^predigten/, 'Ältere Predigten']];
const nameOf = (path) => NAMES.find(([re]) => re.test(path))?.[1] ?? 'Feste Angabe';

// Every fact under the way to it. The way stays a list of names: joined to one word, a name with a dot in it could pose as another fact.
// The notes for people in the file, which begin with an underscore, are as fixed as the rest: the form never writes them.
function leaves(v, path = [], out = new Map()) {
  if (path.length && OPEN.some((p) => p.every((k, i) => path[i] === k))) return out;
  const parts = v && typeof v === 'object' ? Object.entries(v) : [];
  if (parts.length) for (const [k, x] of parts) leaves(x, [...path, k], out); else out.set(JSON.stringify(path), v);
  return out;
}
const words = (v) => (v && typeof v === 'object' ? JSON.stringify(v) : String(v ?? ''));
// The words of the church's own fixed facts: its mailboxes, its number, its address, and the websites it links to. Whatever else of that kind
// somebody types is not the church's. Only what the owner alone changes counts, so nobody can make a number known by saving it first.
export const ownWords = (f) => [...leaves(f)].map(([k, v]) => [JSON.parse(k), v]).filter(([path, v]) => typeof v === 'string' && path[0] !== 'konten' && !path.some((k) => k.startsWith('_')) && path.at(-1) !== 'wo').map(([, v]) => (/^https:/.test(v) ? new URL(v).host : v)).join('\n');
// The links to the sermons are in the form, but only to where the sermons lie already: the same server, the same account, the same folder above.
// Anywhere else they could send visitors to strangers. New is only the last part, and the key that goes with it.
const SERMONS = OPEN.filter(([part, ...more]) => part === 'predigten' && !['thema', 'satz'].includes(more.at(-1)));
const at = (f, path) => path.reduce((x, k) => (x && typeof x === 'object' && Object.hasOwn(x, k) ? x[k] : undefined), f);
// The way of a link without its last part. The sign for the kind of a link (":f:/g/" for a folder) can be there or not.
const LINK = /^https:\/\/([a-z\d.-]{1,100})((?:\/[\w.:~-]{1,100}){1,12})(?:\?((?:e|share)=[\w-]{1,200}(?:&(?:e|share)=[\w-]{1,200})?))?$/;
function wayOf(v) {
  const m = typeof v === 'string' && v.length <= 500 ? LINK.exec(v) : null;
  const parts = m?.[2].split('/').slice(1) ?? [];
  if (!m || parts.some((x) => /^\.+$/.test(x))) return null;
  const last = parts.pop();
  if (/^:[a-z]:$/.test(parts[0] ?? '')) parts.splice(0, 2);
  return parts.length ? { folder: [m[1], ...parts].join('/'), program: last.includes('.') ? last : '' } : null;
}
export function foreignSermons(before, after) {
  const known = [...leaves({ predigten: before.predigten, ...Object.fromEntries(SERMONS.map((p) => [p.join('/'), at(before, p)])) }).values()].map(wayOf).filter(Boolean);
  const own = (v) => { const w = wayOf(v); return Boolean(w) && known.some((k) => k.folder === w.folder && k.program === w.program); };
  return SERMONS.filter((p) => { const v = at(after, p); return v !== undefined && v !== '' && v !== at(before, p) && !own(v); });
}
// [[what it is called, before, after, the way to it], …]
export function fixedFacts(before, after) {
  const [a, b] = [leaves(before), leaves(after)];
  const links = foreignSermons(before, after).map((path) => ['Link zu den Predigten', words(at(before, path)), words(at(after, path)), path]);
  return [...new Set([...a.keys(), ...b.keys()])].filter((k) => a.has(k) !== b.has(k) || JSON.stringify(a.get(k)) !== JSON.stringify(b.get(k))).map((k) => { const path = JSON.parse(k); return [nameOf(path.join('.')), words(a.get(k)), words(b.get(k)), path]; }).concat(links);
}
// What may go online: the owner's facts, and of the stored ones only those the form offers. Whatever else stands in the store stays there.
export function onlyOffered(own, stored) {
  const f = structuredClone(own);
  const foreign = foreignSermons(own, stored);
  for (const path of OPEN.filter((p) => !foreign.includes(p))) {
    const [from, to] = [stored, f].map((o) => at(o, path.slice(0, -1)));
    if (from && to && Object.hasOwn(from, path.at(-1))) to[path.at(-1)] = from[path.at(-1)];
  }
  return f;
}
// The fixed facts of one file, everything else of the other. For the owner, who changes them in the own folder.
export function withFixed(own, stored) {
  const f = structuredClone(stored);
  // Both ways round: a link of the store can lead to where the sermons of the own folder no longer lie.
  for (const [, , , path] of [...fixedFacts(stored, own), ...fixedFacts(own, stored)]) {
    const keys = [...path];
    const last = keys.pop();
    const [from, to] = [own, f].map((o, i) => keys.reduce((x, k) => (i ? (x[k] ??= {}) : x?.[k]), o));
    if (from && last in from) to[last] = from[last]; else delete to[last];
  }
  return f;
}

// The day of the last change, which the form writes into every page and into the facts: a day there is, not one still to come, and none from
// before there was this website. A clock may be a little ahead. When a change is saved, it is that very day (savedOn, at the door).
const DAY = /^updated: (.*)$/m;
const FIRST = '2026-01-01';
export const dayOf = (source) => DAY.exec(source)?.[1] ?? '';
export const oddDay = (d) => { const t = new Date(`${d}T00:00:00Z`); return !/^\d{4}-\d\d-\d\d$/.test(d) || Number.isNaN(t.getTime()) || t.toISOString().slice(0, 10) !== d || d < FIRST || t.getTime() > Date.now() + 2 * 864e5; };
export const savedOn = (d) => !oddDay(d) && Math.abs(Date.now() - Date.parse(`${d}T12:00:00Z`)) < 1.6 * 864e5;
// How a page is built: every line that is no text for the form, how many headings there are and where one can jump to, and inside the texts
// the facts and the places the links lead to.
function skeleton(source) {
  const lines = source.replace(DAY, '').split('\n');
  const [firm, inside, photos] = [[], [], []];
  const seen = new Set();
  const heads = new Map();
  // A line that is only a value, such as the mailbox of a group, is firm: nobody can take it away or put it elsewhere. A sentence of which
  // somebody has left no word, only a heart or a number, looks alike, and is still a sentence.
  for (const p of places(source)) {
    if (p.kind === 'ueberschrift') heads.set(p.line, `${p.pre}${p.post}`);
    if (p.kind === 'foto') { seen.add(p.line); photos.push(p.id); } else if (p.pre !== undefined || (p.kind === 'wert' && !chipsOf(p.text).length)) { seen.add(p.line); inside.push(...chipsOf(p.text), ...(`${p.text}${p.post ?? ''}`.match(/\]\([^)]*\)|\{#[^}]*\}/g) ?? [])); }
  }
  lines.forEach((l, i) => { if (/^\s*#/.test(l) && seen.has(i)) firm.push(heads.get(i) ?? l); else if (l.trim() && !seen.has(i)) firm.push(l); });
  return { firm, inside, photos };
}
// Whether all of list stands in whole, in the same order: things can go, but nothing comes and nothing changes places.
const within = (list, whole) => { let i = 0; for (const x of whole) if (x === list[i]) i += 1; return i === list.length; };
// The names the form gives to its photos (seite.mjs). Every other one must have stood there before.
const OWN_PHOTO = /^foto-[\w-]+$/;
// The form can take a sentence away with everything in it. It cannot bring a new link, fact or heading, and it cannot touch the lines in
// between. Nor a closed place, and nothing new comes into it (bereiche.mjs).
export function builtAnew(before, after) {
  if (dayOf(after) !== dayOf(before) && oddDay(dayOf(after))) return true;
  const [a, b] = [skeleton(before), skeleton(after)];
  return a.firm.join('\n') !== b.firm.join('\n') || !within(b.inside, a.inside) || b.photos.some((id) => !OWN_PHOTO.test(id) && !a.photos.includes(id)) || closedFault(before, after) !== null;
}
