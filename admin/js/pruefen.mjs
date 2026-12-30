// Says no in the form, before anything is saved, in words that also say the way out. What stands here once more in other words is the
// rule of the build (build/facts.mjs, check.mjs). The build itself has the last word, here and again on the server.

import { readFacts } from '../../build/facts.mjs';
import { NEEDED, grown, mobiles, outOfDate } from '../../build/regeln.mjs';
import { rawFacts, valueOf } from './angaben.mjs';
import { closedFault, closedWords } from './bereiche.mjs';
import { care } from './betreuung.mjs';
import { builtAnew, foreignSermons } from './fest.mjs';
import { tooMuch } from './mass.mjs';
import { places, today } from './text.mjs';
import { NO_DAY, NO_PRICE, NO_TIME, valueFaults } from './werte.mjs';
import { LONG, notAnyMore, wordFaults } from './worte.mjs';

// Ordinary spellings are no mistake of whoever writes them. They only look different here: the message says how, with their own numbers.
const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
function noSpace(s) {
  const spot = grown(s).trim().split(/\s+/).find((w) => grown(w)) ?? grown(s).trim();
  const [, d, m, y] = /(?<!\d)(\d{1,2})\.(1[0-2]|0?[1-9])\.(\d{4}|\d\d)?(?!\d)/.exec(spot) ?? [];
  if (d) return `Auf der Website steht der Monat als Wort. Schreib „${Number(d)}. ${MONTHS[m - 1]}${y ? ` ${y.length < 4 ? `20${y}` : y}` : ''}“ statt „${d}.${m}.${y ?? ''}“.`;
  const [time, h, min] = /(?<![\d.])([01]?\d|2[0-4])\.([0-5]\d)(?![\d.])/.exec(spot) ?? [];
  if (time) return `Auf der Website stehen Uhrzeiten mit Doppelpunkt. Schreib „${h}:${min}“ statt „${time}“.`;
  return `Fehlt hier ein Leerzeichen? „${spot}“`;
}
const DATE = /^\d{4}-\d\d-\d\d$/;
const day = (d) => new Date(`${d}T00:00:00Z`);
const say = (d) => new Intl.DateTimeFormat('de', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(day(d));
const iso = (d) => d.toISOString().slice(0, 10);
export function firstSunday(d) {
  const x = new Date(Date.UTC(day(d).getUTCFullYear(), day(d).getUTCMonth(), 1));
  x.setUTCDate(1 + ((7 - x.getUTCDay()) % 7));
  return iso(x);
}
function sundays(d) {
  const [a, b] = [day(d), day(d)];
  a.setUTCDate(a.getUTCDate() - a.getUTCDay());
  b.setUTCDate(a.getUTCDate() + 7);
  return [iso(a), iso(new Date(a.getTime() + 7 * 864e5))];
}

// New days for the brunch that are Sundays, but not the first of their month. That can be right, so the form asks.
export const otherSundays = (f, old) => (f.brunch.termine ?? []).filter((d) => DATE.test(d ?? '') && day(d).getUTCDay() === 0 && d !== firstSunday(d) && !(old.brunch.termine ?? []).includes(d));
export const askSunday = (d) => `${say(d)} ist nicht der erste Sonntag im Monat. Das wäre ${say(firstSunday(d))}.\n\nSoll der Brunch trotzdem am ${say(d)} sein?`;

// A new place for a special service without a street and its number: a guest could not find it. In the open there may be none, so the form asks.
export const vaguePlaces = (f, old) => (f.besondere_gottesdienste ?? []).map((s) => s.ort ?? '').filter((o) => o.trim() && !/\p{L}[^,\d]* \d{1,3} ?[a-z]?(?![\p{L}\d])/u.test(o) && !(old.besondere_gottesdienste ?? []).some((s) => s.ort === o));
export const askPlace = (o) => `„${o}“: Bei diesem Ort fehlen Straße und Hausnummer. Ein Gast, der euch nicht kennt, findet so nicht hin.\n\nSoll es trotzdem so auf die Website?`;

// Every fault of the facts as { 'brunch.termine.2': 'what is wrong, and what to do' }. old = the facts before, now = today. What a value may look
// like by itself stands in werte.mjs. Here stands what needs the calendar or more than one value.
export function factFaults(f, old = f, now = today()) {
  const out = {};
  const no = (key, text) => { out[key] ??= text; };
  const big = tooMuch('.json', JSON.stringify(f));
  if (big) return { '': big };
  const forms = valueFaults(f, old);
  // Something else than the field holds: nothing below could read it.
  if (forms.some(([, , odd]) => odd)) return Object.fromEntries(forms.filter(([, , odd]) => odd).map(([key, text]) => [key, text]));
  for (const [key, text] of forms) no(key, text);
  const later = (v) => { const x = day(now); x.setUTCFullYear(x.getUTCFullYear() + 2); return v > iso(x); };
  // A new day must still come. What was there before may be over.
  const date = (key, v, known = [], missing = NO_DAY) => {
    if (!v) return no(key, missing);
    if (out[key] || known.includes(v)) return !out[key];
    if (v < now) return no(key, `${say(v)} ist schon vorbei. Stimmt das Jahr?`);
    if (later(v)) return no(key, `${say(v)} ist mehr als zwei Jahre hin. Stimmt das Jahr?`);
    return true;
  };
  const time = (key, v) => { if (!v) no(key, NO_TIME); };
  const brand = (key, v) => { if (/lego/i.test(v ?? '')) no(key, 'LEGO ist eine Marke und darf hier nicht stehen. Schreib einfach: Brunch.'); };
  const twice = (key, list, i) => { if (list[i] && list.indexOf(list[i]) !== i) no(key, `${say(list[i])} steht schon in der Liste. Entfern eine der beiden Zeilen.`); };
  const sunday = (key, list, i, known) => {
    const d = list[i];
    if (date(key, d, known) && day(d).getUTCDay() !== 0) no(key, `${say(d)} ist kein Sonntag. Meinst du ${say(sundays(d)[0])} oder ${say(sundays(d)[1])}?`);
    else twice(key, list, i);
  };

  const off = (f.ausfaelle ?? []).map((a) => a.datum);
  off.forEach((_, i) => sunday(`ausfaelle.${i}.datum`, off, i, old.ausfaelle.map((a) => a.datum)));
  // A special service at the usual hour and place is this Sunday's service under a name of its own. Cancelled and named at once, the pages would say both.
  off.forEach((d, i) => {
    const s = (f.besondere_gottesdienste ?? []).find((x) => x.datum === d && x.uhrzeit === f.gottesdienst.uhrzeit && !x.ort);
    if (s) no(`ausfaelle.${i}.datum`, `Für ${say(d)} steht unten bei „Besondere Gottesdienste“ noch „${s.name}“. Fällt er aus? Dann entfern ihn dort. Findet er statt? Dann entfern den Sonntag hier.`);
  });
  const brunch = f.brunch.termine ?? [];
  brunch.forEach((_, i) => sunday(`brunch.termine.${i}`, brunch, i, old.brunch.termine));
  time('brunch.uhrzeit', f.brunch.uhrzeit);
  time('gottesdienst.uhrzeit', f.gottesdienst.uhrzeit);
  (f.besondere_gottesdienste ?? []).forEach((s, i) => {
    const key = `besondere_gottesdienste.${i}`;
    if (!s.name) no(`${key}.name`, 'Was feiert ihr? Such es hier aus.');
    brand(`${key}.text`, s.text);
    date(`${key}.datum`, s.datum, old.besondere_gottesdienste.map((x) => x.datum));
    time(`${key}.uhrzeit`, s.uhrzeit);
    if (DATE.test(s.datum) && day(s.datum).getUTCDay() === 0 && (s.uhrzeit !== f.gottesdienst.uhrzeit || s.ort) && !s.sonntag && !off.includes(s.datum)) no(`${key}.sonntag`, `Am ${say(s.datum)} ist um ${f.gottesdienst.uhrzeit} Uhr auch der gewöhnliche Gottesdienst. Such hier aus, ob er ausfällt oder auch stattfindet, oder dass es noch nicht feststeht.`);
  });
  const g = f.gast;
  if (/\{\{gast\.tag/.test(g.text)) date('gast.tag', g.tag, [old.gast.tag], 'An welchem Tag ist das? Such ihn hier aus. Danach verschwindet die Ankündigung von selbst.');
  if (/\{\{gast\.uhrzeit/.test(g.text)) time('gast.uhrzeit', g.uhrzeit);
  const z = f.freizeit;
  if (date('freizeit.beginn', z.beginn, [old.freizeit.beginn]) && day(z.beginn).getUTCDay() !== 4) no('freizeit.beginn', `${say(z.beginn)} ist kein Donnerstag. Die Freizeit beginnt an Himmelfahrt, und das ist immer ein Donnerstag.`);
  if (date('freizeit.fruehpreis_bis', z.fruehpreis_bis, [old.freizeit.fruehpreis_bis]) && z.fruehpreis_bis >= z.beginn) no('freizeit.fruehpreis_bis', 'Der Frühbucherpreis muss vor dem Beginn der Freizeit enden.');
  if (date('freizeit.bezahlt_bis', z.bezahlt_bis, [old.freizeit.bezahlt_bis]) && z.bezahlt_bis >= z.beginn) no('freizeit.bezahlt_bis', 'Dieser Tag muss vor dem Beginn der Freizeit liegen.');
  for (const k of ['anreise_bis', 'abreise_gegen']) time(`freizeit.${k}`, z[k]);
  for (const [name, p] of Object.entries(z.preise)) for (const k of ['frueh', 'spaeter']) if (!p[k]) no(`freizeit.preise.${name}.${k}`, NO_PRICE);
  for (const [k, one] of Object.entries(f.gruppen)) {
    if (typeof one !== 'object') continue;
    if ('tag' in one && !one.tag) no(`gruppen.${k}.tag`, 'An welchem Tag trifft sich die Gruppe? Such ihn hier aus.');
    time(`gruppen.${k}.von`, one.von);
    if ('bis' in one) time(`gruppen.${k}.bis`, one.bis);
    (one.termine ?? []).forEach((d, i) => { date(`gruppen.${k}.termine.${i}`, d, old.gruppen[k].termine); });
  }
  const al = f.kurse.alpha;
  const filled = ['beginn', 'uhrzeit', 'ort'].filter((k) => al[k]);
  if (filled.length && filled.length < 3) for (const k of ['beginn', 'uhrzeit', 'ort']) if (!al[k]) no(`kurse.alpha.${k}`, 'Tag, Uhrzeit und Ort gehören zusammen. Füll alle drei aus oder lass alle drei leer.');
  if (al.beginn) date('kurse.alpha.beginn', al.beginn, [old.kurse.alpha.beginn]);
  if (f.kurse.ehekurs.beginn) date('kurse.ehekurs.beginn', f.kurse.ehekurs.beginn, [old.kurse.ehekurs.beginn]);
  for (const path of foreignSermons(old, f)) no(path.join('.'), `Dieser Link führt nicht dorthin, wo eure Predigten bisher liegen. Öffne euren Ordner, tipp auf „Teilen“ und dann auf „Link kopieren“, und füg ihn hier ganz ein. Liegen die Predigten jetzt woanders: ${care()}`);
  const before = JSON.stringify(old);
  const walk = (o, path) => { for (const [k, v] of Object.entries(o ?? {})) { if (v && typeof v === 'object') walk(v, [...path, k]); else if (typeof v === 'string' && !k.startsWith('_') && !before.includes(JSON.stringify(v))) {
    const key = [...path, k].join('.');
    // Of the links that belong here only the look is checked (werte.mjs).
    if (/^(links|konten|predigten)\./.test(key) && !/\.(thema|satz)$/.test(key)) continue;
    if (outOfDate(v)) no(key, notAnyMore(v));
    const seen = v.replace(/\{\{[^}]*\}\}/g, '');
    if (grown(seen)) no(key, noSpace(seen));
  } } };
  walk(f, []);
  if (mobiles(JSON.stringify({ ...f, offen: { ...f.offen, vertrauen_telefon: '' } }), JSON.stringify(f.offen.vertrauen_telefon)).length) no('', 'Hier steht eine Handynummer. Auf die Website kommt nur die Nummer der Gemeinde. Nimm die Handynummer bitte wieder heraus.');
  if (Object.keys(out).length) return out;
  // The rule of the build itself. It knows more than the list above, but its words are for whoever opens the file.
  try { readFacts(JSON.stringify(f, null, 2)); } catch (e) { return { '': plainWords(e.message) }; }
  return out;
}
export const plainWords = (s) => s.replace(/^content\/facts\.json hat .*\n/, '').replace(/content\/facts\.json(, )?/g, 'Die Angaben ').replace(/Zeile \d+: /g, '').replace(/^\s+/gm, '').trim();

// The facts a page has lost from its sentences: they stood in one before, and now in none. A sentence is what check.mjs takes for one:
// more than 60 letters, as they stand on the page.
export function lost(source, old) {
  const lang = /^language: en$/m.test(source) ? 'en' : 'de';
  const seen = (s) => s.replace(/\]\([^)]*\)|[[*`]/g, '').replace(/\{\{[^}]*\}\}/g, (chip) => (rawFacts() ? valueOf(chip, lang) : 'x'.repeat(10)));
  const inSentences = (t) => places(t).flatMap((p) => p.in ?? [p]).filter((p) => p.kind === 'absatz' && seen(p.text).length > 60).map((p) => p.text).join(' ');
  const [now, then] = [inSentences(source), inSentences(old)];
  const name = Object.keys(NEEDED).find((n) => new RegExp(`^path: /${n === 'start' ? '' : `${n}/`}$`, 'm').test(source));
  return (NEEDED[name] ?? []).filter((f) => then.includes(`{{${f}`) && !now.includes(`{{${f}`));
}
export const stays = 'Hier stehen Angaben, die auf dieser Seite in einem ganzen Satz stehen müssen, damit sie auch vorgelesen werden. Schreib den Text um, statt ihn zu entfernen. Die farbigen Worte bleiben dabei von selbst stehen.';

const ANEW = 'Tipp auf „Alle meine Änderungen verwerfen“ und fang noch einmal an.';
// The faults of a page, each with the line it stands in.
export function pageFaults(source, old = source) {
  const big = tooMuch('.md', source);
  if (big) return [[0, big]];
  const out = [];
  // The same rule as at the door of the store. In the form itself there is no way to do this.
  const closed = closedFault(old, source);
  if (closed) out.push([closed.line, `${closedWords(closed)}. ${care()} ${ANEW}`]);
  else if (builtAnew(old, source)) out.push([0, `Auf dieser Seite ist etwas anders, das hier nicht zu ändern ist. ${ANEW}`]);
  const before = new Set(places(old).map((p) => p.text));
  const brand = (s) => (s.match(/lego/gi) ?? []).length;
  const words = wordFaults(source, old);
  for (const p of places(source)) {
    if (p.kind === 'foto' && (p.alt.length < 16 || p.alt.length > 200)) out.push([p.line, 'Beim Foto fehlt noch die Beschreibung: Was ist zu sehen? Ein kurzer Satz genügt, für alle, die das Bild nicht sehen können.']);
    if (p.kind === 'wert') out.push(...words.filter(([line]) => line === p.line));
    if (!(p.kind in LONG) || before.has(p.text)) continue;
    if (p.kind !== 'foto') {
      const text = p.text.trim();
      if (!text) { out.push([p.line, p.kind === 'ueberschrift' ? 'Diese Überschrift ist leer. Schreib etwas hinein.' : 'Diese Stelle ist leer. Schreib etwas hinein oder entfern sie.']); continue; }
      if (/^Neuer Absatz\.$|^Neu$/.test(text)) out.push([p.line, 'Hier steht noch der Platzhalter. Schreib deinen Text hinein oder entfern die Stelle.']);
      const seen = text.replace(/\{\{[^}]*\}\}/g, '').replace(/\]\([^)]*\)/g, ']');
      if (grown(seen)) out.push([p.line, noSpace(seen)]);
    }
    out.push(...words.filter(([line]) => line === p.line));
  }
  if (lost(source, old).length) out.push([places(source).find((p) => p.kind === 'absatz')?.line ?? 0, 'Auf dieser Seite fehlt jetzt ein ganzer Satz mit den farbigen Angaben, die vorher darin standen. Hol ihn über „Alle meine Änderungen verwerfen“ zurück und schreib ihn um, statt ihn zu entfernen oder stark zu kürzen.']);
  const lego = places(source).filter((p) => p.pre !== undefined && !before.has(p.text));
  if (brand(source) > brand(old)) out.push([lego.find((p) => /lego/i.test(p.text))?.line ?? 0, 'LEGO ist eine Marke und steht auf der Seite schon dort, wo es nötig ist. Schreib hier: Bausteine.']);
  if (brand(source) < brand(old)) out.push([lego[0]?.line ?? 0, 'Die Worte „LEGO® Steine“ müssen auf dieser Seite einmal stehen bleiben, so geschrieben. Darauf bezieht sich der Hinweis auf die Marke ganz unten.']);
  return out;
}
