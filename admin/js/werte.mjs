// What a value under "Termine und Angaben" may look like. What stands in a closed place of a page (build/bereiche.mjs) is a time, a day, a
// number or an answer to choose from; every other value there is only changed by the owner (readonly in felder.mjs). The open ones are short
// and hold no link, number or account of somebody else. Whether a name is a name no rule can tell, so none tries to: the note tells
// the owner what is new (umzug/server/notiz.mjs). The form asks before it saves, the door of the store and the program that publishes ask again.

import { LINK, oddSign, strange, targetsIn } from '../../build/regeln.mjs';
import { named } from './betreuung.mjs';
import { BRUNCH, GUEST, LOCKED, PAGES, SERVICES, TABS } from './felder.mjs';
import { oddDay, ownWords } from './fest.mjs';
import { tooLong } from './mass.mjs';
import { today } from './text.mjs';

const MONTH = 'Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember';
const words = (s) => s.split(' ');

// ----- times in words: only these

const SOON = new RegExp(`^(?:${MONTH}|voraussichtlich|vermutlich|wahrscheinlich|wohl|vielleicht|etwa|ungefähr|im|in|ab|am|an|Anfang|Mitte|Ende|nach|vor|zu|den|dem|der|des|bis|und|oder|Frühjahr|Frühling|Frühsommer|Sommer|Spätsommer|Herbst|Winter|Ostern|Pfingsten|Himmelfahrt|Weihnachten|Neujahr|Advent|(?:Winter|Oster|Pfingst|Sommer|Herbst|Weihnachts)?ferien|Jahr|Jahres|Jahreswechsel|Halbjahr|Monat|Monats|Woche|nächsten|nächstes|kommenden|ersten|zweiten|wieder|sofort|bald|(?:montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)s?)$`, 'i');
const SOON_EN = /^(?:January|February|March|April|May|June|July|August|September|October|November|December|probably|likely|perhaps|around|about|in|at|the|by|from|after|before|early|mid|late|beginning|middle|end|of|and|or|to|until|spring|summer|autumn|fall|winter|Easter|Pentecost|Ascension|Christmas|New|school|holidays|next|this|coming|year|years|month|week|half|first|second|again|soon|on|(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)days?)$/i;
const vague = (re) => (s) => words(s).every((w) => re.test(w.replace(/,$/, '')) || /^(?:\d{1,2}\.|\d{1,2}|20\d\d),?$/.test(w));

// ----- sentences

const PAGE = new Set(['/', ...[...PAGES, ...LOCKED].map(([, , path]) => path)]);
const VALUE = /^\{\{((?:gemeinde|gottesdienst|brunch|freizeit|gruppen|kurse|anfahrt|kontakte|personen|ausfall|danach)\.[\w.]+)(?:\|\w+)?\}\}$/;
const WORKED = /^(?:ausfall|danach)\.\w+$|^brunch\.(?:kommend|regel)$/;
const plain = (s) => !/[[\]{}|*\\`<>\n]/.test(s);
const WHO = 'Soll das auf die Website, macht das {wer} für euch. Schreib {wem} kurz.';
const STRANGE = {
  Kontonummer: 'Kontonummern stehen nur auf der Seite „Spenden“. Nimm die Nummer hier bitte heraus und schreib zum Beispiel: Die Kontonummer steht auf der Seite Spenden.',
  'E-Mail-Adresse': `Hier steht eine E-Mail-Adresse, die nicht zu eurer Gemeinde gehört. Nimm sie bitte heraus. ${WHO}`, Telefonnummer: `Hier steht eine Telefonnummer, die nicht zu eurer Gemeinde gehört. Nimm sie bitte heraus. ${WHO}`,
  Internetadresse: 'Eine Internetadresse kann hier nicht stehen. Nimm sie bitte heraus und sag in Worten, wie man euch erreicht. Soll ein Link auf die Website, macht das {wer} für euch. Schreib {wem} kurz.',
  Zeichenfolge: 'Hier steht eine lange Folge aus Buchstaben und Ziffern, wie bei einem Konto oder einem Link. Das ist kein Wort. Nimm sie bitte heraus.',
};
export const saysStrange = ({ what, words: said }) => (what === 'Leerzeichen' ? `Fehlt hier ein Leerzeichen? „${said}“` : named(STRANGE[what]));
export const SIGN = 'Hier steckt ein Zeichen, das man nicht sieht oder das aus einer anderen Schrift kommt. Lösch die Stelle und tipp sie neu ein.';
const at = (f, path) => path.reduce((x, k) => (x && typeof x === 'object' && Object.hasOwn(x, k) ? x[k] : undefined), f);
// Words with facts, bold words and links in them, line by line. most: how many letters in a line.
function free(s, most, f, lines) {
  const rows = s.split('\n');
  const long = rows.find((l) => l.length > most);
  if (long) return tooLong(long.length, most);
  if (rows.length > lines) return lines === 1 ? 'Hier ist Platz für eine Zeile. Schreib alles hintereinander.' : `Das sind zu viele Zeilen: ${rows.length}, Platz ist für ${lines}. Kürz es bitte.`;
  if (targetsIn(s).some((t) => !LINK.test(t) || (t.startsWith('/') && !PAGE.has(t.replace(/#.*$/, '')))) || /\]\([^)]*$/.test(s)) return saysStrange({ what: 'Internetadresse' });
  if (rows.some((l) => /^\s*(?::::|[#>|`]|!\[|- |\d+\. )/.test(l))) return 'Hier stehen nur Sätze. Nimm die Zeichen am Anfang der Zeile bitte weg.';
  const values = (s.replace(/\]\([^)]*\)/g, ']').match(/\{\{[^}]*\}\}/g) ?? []).map((v) => VALUE.exec(v)?.[1]);
  const here = (path) => { const v = at(f, path.split('.')); return typeof v === 'number' || (typeof v === 'string' && !/\{\{/.test(v)) || (Array.isArray(v) && path.endsWith('.termine')); };
  if (values.some((v) => !v || !(WORKED.test(v) || here(v))) || /[{}`|\\]/.test(s.replace(/\{\{[^}]*\}\}/g, ''))) return 'Mit einem der Zeichen { } | ` kommt die Website hier nicht zurecht. Nimm es bitte heraus.';
  return '';
}

// ----- the forms: how long it may be, what fits, and what to say if it does not

const sample = (say, example) => `${say}, zum Beispiel: ${example}. Für einen Satz ist hier kein Platz.`;
const NAME = /^[\p{L}\p{M} .,'’()&/–-]+$/u;
const PLACE = /^[\p{L}\p{M}\d .,'’"„“()&/:+–-]+$/u;
const FORMS = {
  name: [60, (s) => NAME.test(s), 'Hier steht nur ein Name, ohne Ziffern, zum Beispiel: Anna und Ben Muster'],
  names: [300, (s) => NAME.test(s) && s.split(', ').every((x) => x.length <= 60), 'Hier stehen nur Namen, ohne Ziffern und mit Komma dazwischen, zum Beispiel: Anna Muster, Ben Muster und Eva Beispiel'],
  place: [80, (s) => PLACE.test(s), 'Hier steht nur ein Ort, zum Beispiel: Gemeindehaus, Musterstraße 1'],
  month: [60, (s) => new RegExp(`^(?:${MONTH}) 20\\d\\d$`).test(s), sample('Hier stehen nur Monat und Jahr', 'September 2026')], years: [60, (s) => /^(?:20\d\d bis |seit )?20\d\d$/.test(s), sample('Hier stehen nur die Jahre', '2026 bis 2028')],
  soon: [60, vague(SOON), sample('Hier steht nur, wann es ungefähr ist', 'voraussichtlich im Frühjahr 2027')], soonEn: [60, vague(SOON_EN), sample('Hier steht nur auf Englisch, wann es ungefähr ist', 'probably in spring 2027')],
  lines: [100, (s) => /^[A-Z]{0,2}\d{1,3}(?:, [A-Z]{0,2}\d{1,3}){0,19}$/.test(s), sample('Hier stehen nur die Nummern der Linien, mit Komma dazwischen', 'M1, 50')],
  title: [60, plain, 'Hier ist Platz für einen kurzen Namen, ohne * [ ] { } und |.'], line: [300, plain, 'Hier ist Platz für einen Satz, ohne * [ ] { } und |.'],
  link: [500, (s) => !/\s/.test(s), 'Das ist kein Link. Öffne den Ordner im Browser, tipp auf „Teilen“ und dann auf „Link kopieren“. Er beginnt mit https://'],
  text: [11_000],
};
// These hold a time or a number and nothing else. Only they, days, hours and answers to choose from may stand in a closed place.
export const TYPED = ['month', 'years', 'soon', 'soonEn', 'lines'];
const all = (form, ...paths) => paths.map((p) => [p, form]);
export const FORM = Object.fromEntries([
  ...all('name', 'personen.aelteste_1', 'personen.aelteste_2'), ...all('names', 'personen.gemeinderat'), ...all('years', 'personen.gemeinderat_zeit'),
  ...all('month', 'gruppen.angaben_vom', 'gruppen.karow.angaben_vom'), ...all('soon', 'freizeit.anmeldung_ab', 'kurse.alpha.wann'), ...all('soonEn', 'kurse.alpha.wann_en'), ...all('lines', 'anfahrt.tram', 'anfahrt.bus'),
  ...all('place', 'freizeit.haus', 'freizeit.haus_strasse', 'freizeit.haus_ort', 'kurse.alpha.ort', 'besondere_gottesdienste.ort', ...['musikteam', 'hauskreis', 'psalmengebet', 'karow'].map((g) => `gruppen.${g}.ort`)),
  ...all('title', 'predigten.2027.thema'), ...all('line', 'besondere_gottesdienste.text', 'predigten.2027.satz'),
  ...all('link', 'predigten.letzte_drei', 'predigten.2027.ganzes_jahr'), ...all('text', ...['brunch_praktisch', 'sprache', 'dauer_kollekte', 'buechertisch'].map((k) => `offen.${k}.text`)),
]);

// ----- the kinds of fields

const isPlain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isDay = (s) => { const d = new Date(`${s}T00:00:00Z`); return /^\d{4}-\d\d-\d\d$/.test(s) && !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s; };
// So many rows a list may have that are still to come, and so many in all. More would make the pages too heavy.
const [MANY, ALL] = [20, 60];
export const NO_DAY = 'Hier fehlt der Tag. Tipp in das Feld und such ihn aus. Brauchst du die Zeile nicht, entfern sie.';
export const NO_TIME = 'Hier fehlt die Uhrzeit. Tipp in das Feld und such sie aus, zum Beispiel 11:00.';
export const NO_PRICE = 'Hier fehlt der Preis in ganzen Euro, ohne Komma.';
const NO_KIND = 'Hier steht etwas, das nicht in dieses Feld passt. Lösch es und füll das Feld neu aus.';
// '' if the value fits its field.
function fault(field, path, v, f, known) {
  if (field.widget === 'number') return Number.isInteger(v) && v > 0 && v < 10000 ? '' : NO_PRICE;
  if (field.widget === 'datetime' && v === '' ) return '';
  if (field.type === 'date') return typeof v === 'string' && isDay(v) ? '' : v ? 'Das ist kein Tag, den es gibt. Tipp in das Feld und such ihn aus.' : NO_DAY;
  if (field.type === 'time') return typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? '' : NO_TIME;
  if (field.options) return v === '' || field.options.some((o) => o.value === v) ? '' : named('Such hier eine der Antworten aus. Soll dort etwas anderes stehen, macht das {wer} für euch. Schreib {wem} kurz.');
  if (typeof v !== 'string') return NO_KIND;
  const form = FORM[path];
  const [most = 500, fits, says] = FORMS[form] ?? [];
  // The length first: no other rule ever sees more than that.
  if (v.length > most) return tooLong(v.length, most);
  if (!v.trim()) return '';
  if (oddSign(v)) return SIGN;
  const no = form === 'text' ? free(v, 900, f, 12) : '';
  if (no) return no;
  const seen = v.replace(/\]\([^)]*\)/g, ']').replace(/\{\{[^}]*\}\}/g, 'x');
  // In several lines a number could go on in the next one. On the page it reads as one all the same.
  const odd = form === 'link' ? null : strange(seen, known()) ?? (/\n/.test(seen) ? strange(seen.replace(/\s*\n\s*/g, ' '), known()) : null);
  if (odd) return saysStrange(odd);
  return !fits || fits(v) ? '' : says;
}
// Follows from other values and is not in the form (fakten.mjs). It comes with every change all the same.
const SUM = { widget: 'sum' };
const list = (...values) => ({ options: values.map((value) => ({ value })) });
const FOLLOWS = [['stand', { type: 'date' }], ['gast.seite', list(...Object.values(GUEST))], ['gast.bis', { widget: 'datetime', type: 'date' }], ['freizeit.ende', { type: 'date' }], ['freizeit.spaeter_ab', { type: 'date' }], ['freizeit.beispiel', SUM], ['gruppen.angaben_vom', {}], ['gruppen.karow.angaben_vom', {}], ['offen.kinder_brunch.text_en', list(...Object.values(BRUNCH))]];
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// f: the facts to look at. known: facts that count as they are, from before the change and of the owner, in this order. What stands there is right
// as it is, at its own place. Which numbers and mailboxes are the church's own, only the last of them says, and there only what is fixed.
// Gives back [[way to the value, what is wrong with it and what to do, whether it is something else than the field holds], …].
export function valueFaults(f, ...known) {
  if (!isPlain(f)) return [['', NO_KIND, true]];
  const out = [];
  const old = (path) => known.map((k) => at(k, path));
  let all;
  const file = () => { all ??= known.length ? ownWords(known.at(-1)) : ''; return all; };
  const check = (field, path, v, more = []) => {
    if (v === undefined || [...old(path), ...more].some((x) => x !== undefined && same(x, v)) || (v === null && field.required === false && field.widget !== 'list')) return;
    const key = path.join('.');
    if (field.widget === 'object') { if (!isPlain(v)) out.push([key, NO_KIND, true]); else for (const x of field.fields) if (!x.readonly) check(x, [...path, x.name], v[x.name]); return; }
    if (field.widget === 'list') {
      if (!Array.isArray(v)) { out.push([key, NO_KIND, true]); return; }
      const still = v.filter((row) => !((row?.datum ?? row) < today()));
      if (still.length > MANY) { out.push([key, `Das sind zu viele Zeilen: ${still.length}, die noch kommen. Platz ist für ${MANY}. Trag die späteren ein, wenn die ersten vorbei sind.`, true]); return; }
      if (v.length > ALL) { out.push([key, `Das sind zu viele Zeilen: ${v.length}, Platz ist für ${ALL}. Was vorbei ist, kannst du entfernen.`, true]); return; }
      const rows = old(path).filter(Array.isArray).flat();
      v.forEach((row, i) => {
        if (rows.some((x) => same(x, row))) return;
        if (field.field) { const no = fault(field.field, key, row ?? '', f, file); if (no || !row) out.push([`${key}.${i}`, no || NO_DAY, typeof row !== 'string']); return; }
        if (!isPlain(row) || Object.keys(row).some((k) => !field.fields.some((x) => x.name === k) && !(k === 'name_en' && row[k] === (SERVICES[row.name] ?? rows.find((r) => r?.name === row.name)?.name_en ?? '')))) { out.push([`${key}.${i}`, NO_KIND, true]); return; }
        for (const x of field.fields) if (row[x.name] !== undefined && !rows.some((r) => same(r?.[x.name], row[x.name])) && !(row[x.name] === null && x.required === false)) { const no = fault(x, `${key}.${x.name}`, row[x.name], f, file); if (no) out.push([`${key}.${i}.${x.name}`, no, typeof row[x.name] !== 'string']); }
      });
      return;
    }
    const no = fault(field, key, v, f, file);
    if (no) out.push([key, no, typeof v !== 'string' && field.widget !== 'number']);
  };
  for (const t of TABS) for (const x of t.fields) check(x, [x.name], f[x.name]);
  for (const [key, field] of FOLLOWS) {
    const path = key.split('.');
    const v = at(f, path);
    if (key === 'stand' && typeof v === 'string' && isDay(v) && !old(path).includes(v) && oddDay(v)) out.push([key, 'Der Tag der letzten Änderung stimmt nicht.']);
    if (field === SUM) { if (!isPlain(v) || !['frueh', 'spaeter'].every((k) => isPlain(v[k]) && Object.values(v[k]).every((n) => typeof n === 'number'))) out.push([key, NO_KIND, true]); } else check(field, path, v);
  }
  return out;
}
// The name of a value for whoever reads it, by the labels of the form. Rows of a list have none of their own.
export function labelOf(path) {
  let fields = TABS.flatMap((t) => t.fields);
  const out = [];
  for (const k of String(path).split('.')) { if (/^\d+$/.test(k) && !fields?.some((x) => x.name === k)) continue; const f = fields?.find((x) => x.name === k); if (!f) break; if (out.at(-1) !== f.label) out.push(f.label); fields = f.fields; }
  return out.join(', ');
}
