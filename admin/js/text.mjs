// A page of content/ as the form shows it: a list of its places, in the order of the page. What a volunteer may not touch is marked,
// what is no text (notes, jump links) is left out. Every place knows its line, so a change touches this line and nothing else.

import { BOX, areasOf } from '../../build/bereiche.mjs';
import { seenOnly } from '../../build/regeln.mjs';
import { care } from './betreuung.mjs';
import { CLOSED } from './felder.mjs';

const WHEN = {
  ausfall: 'ein Sonntag ausfällt', 'eintrag-offen': 'noch nicht feststeht, was mit dem gewöhnlichen Gottesdienst ist', danach: 'danach etwas Besonderes kommt', 'brunch-kommt': 'ein Brunch-Termin eingetragen ist', fruehpreis: 'der Frühbucherpreis gilt',
  'freizeit-vorbei': 'die Freizeit vorbei ist', 'besondere-kommt': 'ein besonderer Gottesdienst eingetragen ist', 'ehekurs-termin': 'der Beginn des Ehekurses eingetragen ist',
  'alpha-termin': 'der Beginn des Alpha-Kurses eingetragen ist', 'alpha-wann': 'der Alpha-Kurs erst ungefähr feststeht', gast: 'eine Ankündigung eingetragen ist',
  'vertrauen-telefon-fehlt': 'noch keine Telefonnummer eingetragen ist', entwurf: 'die Website noch ein Entwurf ist', termine: 'Termine eingetragen sind', predigtjahr: 'das Jahr eingetragen ist', naechster: 'der nächste Gottesdienst kein gewöhnlicher ist',
};
const NOT = { 'brunch-kommt': 'kein Brunch-Termin eingetragen ist', fruehpreis: 'der Frühbucherpreis vorbei ist', 'freizeit-vorbei': 'die Freizeit noch kommt', 'alpha-termin': 'kein Beginn des Alpha-Kurses eingetragen ist', 'ehekurs-termin': 'kein Beginn des Ehekurses eingetragen ist' };
const LISTS = { 'brunch.termine': 'Hier stehen die Brunch-Termine:', ausfaelle: 'Hier stehen die Sonntage ohne Gottesdienst:', besondere_gottesdienste: 'Hier stehen die besonderen Gottesdienste:' };
// What stands on the page but not in the form for changing: it is named, so that nobody looks for it in vain, and its words can be read.
const FIRM = { band: 'Hier läuft ein Band mit diesen Worten über die ganze Seite.', jump: 'Hier stehen die Links zu den Teilen dieser Seite.', 'also-asked': 'Hier stehen Links zu Seiten, die dazu passen.' };
const SILENT = new Set([...Object.keys(FIRM), 'account']);
const CHIP = /\{\{[^}]*\}\}/g;
// Behind a photo may stand which part of it matters, {Mitte 50 80, näher 1.3}. A photo from the form is cut already and needs none.
const PHOTO = /^!\[([^\]]*)\]\(([^)]+)\)(?:\{[^}]*\})?$/;
const onlyChips = (s) => !/\p{L}{2}/u.test(s.replace(CHIP, ''));
const LINE = [
  ['ueberschrift', /^(#{2,3} \[)(.*)(\]\([^)]*\)(?:\s*\{#[\w-]+\})?)$/], ['ueberschrift', /^(#{2,3} )(.*?)(\s*\{#[\w-]+\})?$/], ['punkt', /^(- \[)([^\]]*)(\]\([^)]*\))$/], ['punkt', /^(- |\d+\. )(.*)()$/],
  ['klein', /^(`)([^`]*)(`)$/], ['klein', /^(\^ )(.*)()$/], ['gross', /^(\*\*)([^*]+)(\*\*)$/], ['gross', /^(\*)([^*]+)(\*)$/], ['link', /^(\[)([^\]]*)(\]\([^)]*\))$/],
];

// How many letters fit, where words stand very large or a sentence belongs to such a word (build/steps.mjs, build/hoch.mjs), and whether it is
// an answer, which ends like a sentence. Everywhere else there is as much room as for others of its kind (worte.mjs).
function roomFor(lines, i, kind, pre, word) {
  const above = lines.slice(0, i).filter(Boolean).at(-1) ?? '';
  if (pre === '^ ') return { most: 18 };
  if (pre === '**' && /^###? /.test(above)) return { most: 24, answer: true };
  if (pre === '### ' && word) return { most: 16 };
  if (pre === '## ' && /\{#(sonntag|menschen|gatherings)\}$/.test(lines[i])) return { most: 22 };
  const next = lines.findIndex((l, k) => k > i && /^(## |### |:::$)/.test(l));
  if (pre === '## ' && lines.slice(i + 1, next < 0 ? lines.length : next).some((l) => l.startsWith('::: sign'))) return { most: 140 };
  const head = lines.findLastIndex((l, k) => k < i && /^(## |### |::: )/.test(l));
  if (kind !== 'absatz' || !word || !lines[head].startsWith('### ')) return {};
  const others = lines.slice(head + 1, next < 0 ? lines.length : next).filter((l, k) => l && head + 1 + k !== i && !/^(\^ |!\[|>|\[[^\]]*\]\([^)]*\)$)/.test(l));
  return { most: Math.max(1, 260 - others.join(' ').length) };
}
// The room of the start page: its sentence is closed, and below the mark there is room for one photo of the church's own (bereiche.mjs).
export const roomBelow = (lines, a) => /^## .*\{#vision\}$/.test(lines[a.from + 1]?.trim() ?? '') && lines.slice(a.from + 2, a.to).every((l) => !l.trim() || l.trim().startsWith('>'));
// The lines of the photos between the end of an area and the next heading.
export const photosBelow = (lines, a) => { const end = lines.findIndex((l, k) => k > a.to && /^\s*## /.test(l)); return lines.flatMap((l, k) => (k > a.to && (end < 0 || k < end) && PHOTO.test(l.trim()) ? [k] : [])); };

export function places(source) {
  // The build does not see a blank before a line. So neither does this, or a sentence could be a mark for the one and not for the other.
  const lines = source.split('\n').map((l) => l.trim());
  const closed = areasOf(source);
  const out = [];
  const open = [];
  let from = lines.indexOf('---', 1) + 1;
  let table = false;
  const inside = (name) => open.some((b) => b.name === name);
  const when = () => open.filter((b) => ['when', 'slot', 'sunday'].includes(b.name)).map((b) => {
    const [cond] = b.arg.split(' ');
    if (b.name === 'sunday') return cond ? 'der nächste Sonntag ein Brunch ist' : 'der nächste Sonntag kein Brunch ist';
    if (b.name === 'slot') return b.other ? 'die Angabe noch fehlt' : null;
    return b.other ? NOT[cond] : WHEN[cond];
  }).filter(Boolean).at(-1) ?? '';
  const fixed = (line, what, form, list) => { if (out.at(-1)?.what !== what || out.at(-1).kind !== 'fest') out.push({ kind: 'fest', line, what, form, list, text: '' }); };
  for (let i = from; i < lines.length; i += 1) {
    const line = lines[i];
    // A closed area is one place. What stands in it can be read there, with the same lines.
    const area = closed.find((a) => a.from === i);
    if (area) {
      out.push({ kind: 'fest', line: i, what: `${CLOSED[area.kind] ?? 'Feste Stelle'}: ${care()}`, form: '', text: '', in: places(lines.map((l, k) => (k > i && k < area.to ? l : '')).join('\n')) });
      if (roomBelow(lines, area) && !photosBelow(lines, area).length) out.push({ kind: 'flaeche', line: area.to + 1, below: lines[i + 1].slice(3).replace(/\*|\s*\{#.*$/g, '') });
      i = area.to;
      table = false;
      continue;
    }
    if (!line.startsWith('|')) table = false;
    if (!line.trim() || line.startsWith('>')) continue;
    if (line === '::: else') { if (open.length) open.at(-1).other = true; continue; }
    if (line === ':::') {
      // A row of people has room for photos until there are six. The next one comes behind the last.
      const { name, line: first } = open.pop() ?? {};
      if (name === 'row') { const n = lines.slice(first, i).filter((l) => PHOTO.test(l)).length; if (n < 6) out.push({ kind: 'flaeche', line: i, row: n }); }
      continue;
    }
    const box = BOX.exec(line);
    if (box) {
      open.push({ name: box[1], arg: box[2], line: i });
      if (box[1] === 'each') { const [list] = box[2].split(' '); fixed(i, LISTS[list] ?? 'Diese Liste entsteht von selbst.', '', list in LISTS ? list : undefined); }
      if (box[1] === 'account') fixed(i, 'Hier steht die Kontonummer.', 'konto');
      if (box[1] in FIRM) { const end = lines.indexOf(':::', i); out.push({ kind: 'fest', line: i, what: `${FIRM[box[1]]} ${care()}`, form: '', text: lines.slice(i + 1, end).map((l) => l.replace(/^- /, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')).join('\n') }); }
      if (box[1] === 'plate') out.push({ kind: 'flaeche', line: i, ziel: 'kopf' });
      if (box[1] === 'verbatim') { const end = lines.indexOf(':::', i); out.push({ kind: 'fest', line: i, what: 'Das ist euer gemeinsam beschlossener Wortlaut. Er lässt sich hier nicht ändern.', form: '', text: lines.slice(i + 1, end).join('\n') }); }
      continue;
    }
    if (inside('verbatim') || inside('each') || inside('photo-note') || [...SILENT].some(inside)) continue;
    if (line.startsWith('|')) { if (!table) fixed(i, 'Hier steht eine Tabelle.', /freizeit/.test(lines[i + 2] ?? '') ? 'freizeit' : ''); table = true; continue; }
    if (/^\{\{block\./.test(line)) { fixed(i, line.includes('anfahrt') ? 'Hier stehen Adresse und Anfahrt.' : 'Hier steht der nächste Termin. Er kommt von selbst.', line.includes('anfahrt') ? 'zeiten' : 'termine'); continue; }
    if (inside('plate') && line.includes('{{eintrag.')) { fixed(i, 'Ist der nächste Gottesdienst ein Brunch oder ein besonderer, steht das von selbst hier.', '', 'besondere_gottesdienste'); continue; }
    if (inside('sunday') && line.includes('{{eintrag.')) { fixed(i, 'Kommt vor diesem Sonntag noch ein besonderer Gottesdienst, steht das von selbst hier.', '', 'besondere_gottesdienste'); continue; }
    const photo = PHOTO.exec(line);
    if (photo) { out.push({ kind: 'foto', line: i, alt: photo[1], id: photo[2] }); continue; }
    if (/^# /.test(line)) { out.push({ kind: 'titel', line: i, text: line.slice(2) }); continue; }
    // What stands raised behind a headline is a day that comes by itself. Behind a word further down it is a word of its own.
    if (out.at(-1)?.kind === 'titel' && line.startsWith('^ ')) { out.at(-1).up = 1; continue; }
    if (out.length === 1 && out[0].kind === 'titel' && i === out[0].line + 1 + (out[0].up ?? 0) && /^[*`]/.test(line)) { out[0].unter = line.slice(1, -1); continue; }
    if (/^LEGO® /.test(line)) { fixed(i, 'Hier steht der Hinweis auf die Marke LEGO. Er muss so bleiben.', ''); continue; }
    const [kind, m] = LINE.map(([k, re]) => [k, re.exec(line)]).find(([, x]) => x) ?? ['absatz', ['', '', line, '']];
    const word = ['steps', 'sunday'].some(inside);
    // The one fact in the light beside the headline: a line in the voice that says, and a small one below it. And the one large sentence of a page.
    const room = inside('plate') ? { most: m[1] === '*' ? 32 : 44 } : inside('large') ? { most: 140 } : roomFor(lines, i, kind, m[1], word);
    if (kind !== 'punkt' && onlyChips(m[2])) { out.push({ kind: 'wert', line: i, text: m[2], ...room }); continue; }
    out.push({ kind, line: i, pre: m[1], text: m[2], post: m[3] ?? '', when: when(), ...room });
    // Below every one of the large words, in the room of the start page and beside "Gottesdienste." there is room for a photo as long as none stands there.
    if (kind === 'ueberschrift' && (/\{#(vision|gatherings)\}/.test(line) || (m[1] === '### ' && word))) {
      const end = lines.findIndex((l, k) => k > i && /^(#{2,3} |:::)/.test(l));
      if (!lines.slice(i, end).some((l) => l.startsWith('!['))) out.push({ kind: 'flaeche', line: lines[i + 1]?.startsWith('^ ') ? i + 2 : i + 1, below: m[2].replace(/\*/g, '') });
    }
  }
  // The room for a photo comes after the When that belongs to the word.
  for (let i = 1; i < out.length; i += 1) if (out[i].pre === '^ ' && out[i - 1].below) [out[i - 1], out[i]] = [out[i], out[i - 1]];
  return out;
}

// The words of one place, taken apart: plain words, facts that come by themselves, links, bold and slanted words.
export function pieces(text) {
  const out = [];
  const re = /(\{\{[^}]*\}\})|\[([^\]]*)\]\(([^)]*)\)|\*\*([^*]+)\*\*|\*([^*]+)\*/g;
  let at = 0;
  for (const m of text.matchAll(re)) {
    if (m.index > at) out.push({ t: 'text', text: text.slice(at, m.index) });
    if (m[1]) out.push({ t: 'fact', raw: m[1] });
    else if (m[2] !== undefined) out.push({ t: 'link', to: m[3], in: pieces(m[2]) });
    else out.push({ t: m[4] !== undefined ? 'bold' : 'slant', in: pieces(m[4] ?? m[5]) });
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push({ t: 'text', text: text.slice(at) });
  return out;
}
const joinPieces = (list) => list.map((p) => {
  if (p.t === 'text') return clean(p.text);
  if (p.t === 'fact') return p.raw;
  const words = joinPieces(p.in);
  if (!words.trim()) return words;
  return p.t === 'link' ? `[${words}](${p.to})` : p.t === 'bold' ? `**${words}**` : `*${words}*`;
}).join('');
// Whether there is anything on the page that somebody can change in the form.
export const anyOpen = (source) => places(source).some((p) => p.pre !== undefined || ['foto', 'flaeche'].includes(p.kind));
// Signs that mean something in the files. Typed by a person they are only signs. What nobody can see comes along when somebody pastes.
export const clean = (s) => seenOnly(s.replace(/\[/g, '(').replace(/\]/g, ')').replace(/[*`{}|]/g, '').replace(/[\r\n\t]+/g, ' ')).replace(/ {2,}/g, ' ');
// At the beginning of a line a sign would turn the sentence into something else, or hide it.
const begin = (s) => s.replace(/^\s*(?:[>#^]+\s*|:::\s*|!(?=\[))+/, '').replace(/^\s*[-–•]\s+/, '– ').replace(/^(\d+\.) /, '$1\u00a0');
export const words = (list, kind = 'absatz') => { const s = joinPieces(list).trim(); return kind === 'absatz' ? begin(s) : s; };
export const chipsOf = (s) => s.match(CHIP) ?? [];

const at = (source, change) => { const lines = source.split('\n'); change(lines); return lines.join('\n'); };
export const change = (source, place, text) => at(source, (l) => { l[place.line] = `${place.pre}${text}${place.post}`; });
export const addAfter = (source, place) => at(source, (l) => (place.kind === 'punkt' ? l.splice(place.line + 1, 0, '- Neu') : l.splice(place.line + 1, 0, '', 'Neuer Absatz.')));
export const remove = (source, place) => at(source, (l) => {
  l.splice(place.line, 1);
  // Two empty lines in a row are one too many.
  if (!(l[place.line - 1] ?? '').trim() && !(l[place.line] ?? '').trim()) l.splice(place.line, 1);
});
// A photo goes with the line below it that says what it shows. What is said about an example photo goes by itself (build/fotos.mjs).
export const removePhoto = (source, place) => { const next = source.split('\n')[place.line + 1]?.trim() ?? ''; return remove(/^`[^`]*`$/.test(next) ? at(source, (l) => l.splice(place.line + 1, 1)) : source, place); };
export const today = (now = new Date()) => now.toLocaleDateString('sv', { timeZone: 'Europe/Berlin' });
export const stamp = (source, day = today()) => source.replace(/^updated: .*$/m, `updated: ${day}`);

// ----- photos

// Which cut and which sizes a photo needs, by the place it stands in. The room of the start page is the largest, the row of people the smallest. The size
// between is the one most phones load. In a "fixed" place the page shows every photo in one shape, whatever the photo is: it is cut to this shape
// here, in sight of the one who chooses it. Everywhere else a photo taken lying stays lying (foto.mjs).
export function shapeOf(source, line) {
  const lines = source.split('\n');
  const start = /^path: \/$/m.test(source);
  const above = lines.slice(0, line);
  const section = above.filter((l) => l.startsWith('## ')).at(-1) ?? '';
  // A question is a heading that is answered in one word, as **Ja.** (build/steps.mjs), whether the photo stands before the answer or behind it.
  const head = above.findLastIndex((l) => /^##/.test(l));
  const says = lines.slice(head + 1).find((l) => l.trim() && !/^(!\[|`|>|:::)/.test(l)) ?? '';
  if (start && section.includes('{#menschen}')) return { widths: [432, 640, 864], ratio: [4, 5], fixed: true };
  if (start && section.includes('{#gatherings}')) return { widths: [544, 816, 1088], ratio: [4, 5], fixed: true };
  if (start && section.includes('{#vision}')) return { widths: [544, 816, 1088, 1440], ratio: [4, 5] };
  if (!section || /^\*\*[^*]+[.!]\*\*$/.test(says)) return { widths: [544, 816, 1088], ratio: [5, 4], fixed: true };
  return { widths: [432, 864, 1088], ratio: [4, 5] };
}
export const setPhoto = (source, line, id, alt) => at(source, (l) => { l[line] = `![${clean(alt).trim()}](${id})`; });
// Before the field of colour. The build shows the photo in its place, and the field comes back when the photo goes.
export const addPhoto = (source, line, id, alt) => at(source, (l) => l.splice(line, 0, `![${clean(alt).trim()}](${id})`, ''));
