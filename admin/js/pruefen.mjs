// Says no in the form, before anything is saved, in words that also say the way out. What stands here once more in other words is the
// rule of the build (build/facts.mjs, check.mjs). The build itself has the last word, here and again on the server.

import { readFacts } from '../../build/facts.mjs';
import { NEEDED, byHand, grown, mobiles, outOfDate, outside } from '../../build/regeln.mjs';
import { PHONE } from './richten.mjs';
import { places, today } from './text.mjs';

const notAnyMore = (s) => `„${outOfDate(s)}“ gehört zu einer alten Adresse oder Uhrzeit der Gemeinde und kommt nicht auf die Website. Stimmt es doch wieder, melde dich bei der Person, die eure Website betreut.`;
const noSpace = (s) => `Fehlt hier ein Leerzeichen? „${grown(s).trim().split(/\s+/).find((w) => grown(w)) ?? grown(s).trim()}“`;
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

// Every fault of the facts as { 'brunch.termine.2': 'what is wrong, and what to do' }. old = the facts before, now = today.
export function factFaults(f, old = f, now = today()) {
  const out = {};
  const no = (key, text) => { out[key] ??= text; };
  const later = (v) => { const x = day(now); x.setUTCFullYear(x.getUTCFullYear() + 2); return v > iso(x); };
  // A new day must still come. What was there before may be over.
  const date = (key, v, known = []) => {
    if (!v) return no(key, 'Hier fehlt der Tag. Tipp in das Feld und such ihn aus. Brauchst du die Zeile nicht, entfern sie.');
    if (!DATE.test(v)) return no(key, 'Das ist kein Tag, den es gibt. Tipp in das Feld und such ihn aus.');
    if (known.includes(v)) return true;
    if (v < now) return no(key, `${say(v)} ist schon vorbei. Stimmt das Jahr?`);
    if (later(v)) return no(key, `${say(v)} ist mehr als zwei Jahre hin. Stimmt das Jahr?`);
    return true;
  };
  const time = (key, v) => { if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(v ?? '')) no(key, 'Hier fehlt die Uhrzeit. Tipp in das Feld und such sie aus, zum Beispiel 11:00.'); };
  const long = (key, v, most) => { if ((v ?? '').length > most) no(key, `Das ist zu lang: ${v.length} Zeichen, Platz ist für ${most}. Kürz es bitte.`); };
  const brand = (key, v) => { if (/lego/i.test(v ?? '')) no(key, 'LEGO ist eine Marke und darf hier nicht stehen. Schreib einfach: Brunch.'); };
  const twice = (key, list, i) => { if (list[i] && list.indexOf(list[i]) !== i) no(key, `${say(list[i])} steht schon in der Liste. Entfern eine der beiden Zeilen.`); };

  const off = (f.ausfaelle ?? []).map((a) => a.datum);
  off.forEach((d, i) => {
    const key = `ausfaelle.${i}.datum`;
    if (date(key, d, old.ausfaelle.map((a) => a.datum)) && day(d).getUTCDay() !== 0) no(key, `${say(d)} ist kein Sonntag. Meinst du ${say(sundays(d)[0])} oder ${say(sundays(d)[1])}?`);
    else twice(key, off, i);
  });
  const brunch = f.brunch.termine ?? [];
  brunch.forEach((d, i) => {
    const key = `brunch.termine.${i}`;
    if (date(key, d, old.brunch.termine) && day(d).getUTCDay() !== 0) no(key, `${say(d)} ist kein Sonntag. Meinst du ${say(sundays(d)[0])} oder ${say(sundays(d)[1])}?`);
    else twice(key, brunch, i);
  });
  time('brunch.uhrzeit', f.brunch.uhrzeit);
  time('gottesdienst.uhrzeit', f.gottesdienst.uhrzeit);
  (f.besondere_gottesdienste ?? []).forEach((s, i) => {
    const key = `besondere_gottesdienste.${i}`;
    if (!s.name) no(`${key}.name`, 'Hier fehlt der Name, zum Beispiel: Gottesdienst an Heiligabend.');
    else if (!/gottesdienst|andacht/i.test(s.name)) no(`${key}.name`, 'Schreib in den Namen, ob es ein Gottesdienst oder eine Andacht ist, zum Beispiel: Andacht zur Osternacht.');
    long(`${key}.name`, s.name, 60);
    long(`${key}.name_en`, s.name_en, 60);
    for (const k of ['name', 'name_en', 'text', 'text_en']) brand(`${key}.${k}`, s[k]);
    date(`${key}.datum`, s.datum, old.besondere_gottesdienste.map((x) => x.datum));
    time(`${key}.uhrzeit`, s.uhrzeit);
    if (DATE.test(s.datum) && day(s.datum).getUTCDay() === 0 && (s.uhrzeit !== f.gottesdienst.uhrzeit || s.ort) && !s.sonntag && !off.includes(s.datum)) no(`${key}.sonntag`, `Am ${say(s.datum)} ist um ${f.gottesdienst.uhrzeit} Uhr auch der gewöhnliche Gottesdienst. Such hier aus, ob er ausfällt oder auch stattfindet.`);
    long(`${key}.text`, s.text, 300);
  });
  const g = f.gast;
  if (g.text?.trim()) {
    long('gast.text', g.text, 140);
    brand('gast.text', g.text);
    if (!g.bis) no('gast.bis', 'Bis zu welchem Tag soll die Ankündigung zu sehen sein? Such ihn hier aus. Danach verschwindet sie von selbst.');
    else date('gast.bis', g.bis, [old.gast.bis]);
  }
  const z = f.freizeit;
  if (date('freizeit.beginn', z.beginn, [old.freizeit.beginn]) && day(z.beginn).getUTCDay() !== 4) no('freizeit.beginn', `${say(z.beginn)} ist kein Donnerstag. Die Freizeit beginnt an Himmelfahrt, und das ist immer ein Donnerstag.`);
  if (date('freizeit.fruehpreis_bis', z.fruehpreis_bis, [old.freizeit.fruehpreis_bis]) && z.fruehpreis_bis >= z.beginn) no('freizeit.fruehpreis_bis', 'Der Frühbucherpreis muss vor dem Beginn der Freizeit enden.');
  if (date('freizeit.bezahlt_bis', z.bezahlt_bis, [old.freizeit.bezahlt_bis]) && z.bezahlt_bis >= z.beginn) no('freizeit.bezahlt_bis', 'Dieser Tag muss vor dem Beginn der Freizeit liegen.');
  for (const k of ['anreise_bis', 'abreise_gegen']) time(`freizeit.${k}`, z[k]);
  for (const [name, p] of Object.entries(z.preise)) for (const k of ['frueh', 'spaeter']) if (!Number.isInteger(p[k]) || p[k] < 1) no(`freizeit.preise.${name}.${k}`, 'Hier fehlt der Preis in ganzen Euro, ohne Komma.');
  if (!PHONE.test(f.gemeinde.telefon)) no('gemeinde.telefon', 'Das ist keine ganze Telefonnummer. Sie beginnt mit der Vorwahl, zum Beispiel: 030 / 12 34 56');
  if (!/^\d{5}$/.test(f.gemeinde.plz)) no('gemeinde.plz', 'Eine Postleitzahl hat fünf Ziffern.');
  for (const [k, v] of Object.entries(f.kontakte)) if (!/^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(v)) no(`kontakte.${k}`, 'Das ist keine E-Mail-Adresse. Sie sieht so aus: name@kirchehoch3.berlin');
  for (const [k, one] of Object.entries(f.gruppen)) {
    if (typeof one !== 'object') continue;
    time(`gruppen.${k}.von`, one.von);
    if ('bis' in one) time(`gruppen.${k}.bis`, one.bis);
    (one.termine ?? []).forEach((d, i) => { date(`gruppen.${k}.termine.${i}`, d, old.gruppen[k].termine); });
  }
  const al = f.kurse.alpha;
  const filled = ['beginn', 'uhrzeit', 'ort'].filter((k) => al[k]);
  if (filled.length && filled.length < 3) for (const k of ['beginn', 'uhrzeit', 'ort']) if (!al[k]) no(`kurse.alpha.${k}`, 'Tag, Uhrzeit und Ort gehören zusammen. Füll alle drei aus oder lass alle drei leer.');
  if (al.beginn) date('kurse.alpha.beginn', al.beginn, [old.kurse.alpha.beginn]);
  if (f.kurse.ehekurs.beginn) date('kurse.ehekurs.beginn', f.kurse.ehekurs.beginn, [old.kurse.ehekurs.beginn]);
  for (const [year, p] of Object.entries(f.predigten)) {
    for (const [k, v] of Object.entries(typeof p === 'object' ? p : { [year]: p })) {
      if (v && !k.startsWith('_') && !['thema', 'satz'].includes(k) && !/^https:\/\/[^\s"]+\.[^\s"]+$/.test(v)) no(typeof p === 'object' ? `predigten.${year}.${k}` : `predigten.${k}`, 'Das ist kein Link. Öffne den Ordner im Browser und kopier die ganze Zeile oben, sie beginnt mit https://');
    }
  }
  const before = JSON.stringify(old);
  const walk = (o, path) => { for (const [k, v] of Object.entries(o ?? {})) { if (v && typeof v === 'object') walk(v, [...path, k]); else if (typeof v === 'string' && !k.startsWith('_') && !before.includes(JSON.stringify(v))) {
    const key = [...path, k].join('.');
    // Of the links that belong here only the look is checked, further up.
    if (/^(links|konten|predigten)\./.test(key) && !/\.(thema|satz)$/.test(key)) continue;
    if (outside(v)) no(key, outside(v) === 'Kontonummer' ? 'Kontonummern stehen nur auf der Seite „Spenden“. Nimm die Nummer hier bitte heraus und schreib zum Beispiel: Die Kontonummer steht auf der Seite Spenden.' : 'Eine Internetadresse kann hier nicht stehen. Nimm sie bitte heraus und sag in Worten, wie man euch erreicht. Soll ein Link auf die Website, melde dich bei der Person, die sie betreut.');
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

// The facts a page has lost from its sentences: they stood in one before, and now in none.
export function lost(source, old) {
  const inSentences = (t) => places(t).filter((p) => p.kind === 'absatz' && p.text.replace(/\{\{[^}]*\}\}/g, 'x'.repeat(10)).length > 60).map((p) => p.text).join(' ');
  const [now, then] = [inSentences(source), inSentences(old)];
  const name = Object.keys(NEEDED).find((n) => new RegExp(`^path: /${n === 'start' ? '' : `${n}/`}$`, 'm').test(source));
  return (NEEDED[name] ?? []).filter((f) => then.includes(`{{${f}`) && !now.includes(`{{${f}`));
}
export const stays = 'Hier stehen Angaben, die auf dieser Seite in einem ganzen Satz stehen müssen, damit sie auch vorgelesen werden. Schreib den Text um, statt ihn zu entfernen. Die farbigen Worte bleiben dabei von selbst stehen.';

const LONG = { ueberschrift: 60, klein: 60, gross: 60, punkt: 400, link: 80, absatz: 900 };
// The faults of a page, each with the line it stands in.
export function pageFaults(source, old = source) {
  const out = [];
  const before = new Set(places(old).map((p) => p.text));
  const brand = (s) => (s.match(/lego/gi) ?? []).length;
  for (const p of places(source)) {
    if (p.kind === 'foto' && (p.alt.length < 16 || p.alt.length > 200)) out.push([p.line, 'Beim Foto fehlt noch die Beschreibung: Was ist zu sehen? Ein kurzer Satz genügt, für alle, die das Bild nicht sehen können.']);
    if (!(p.kind in LONG) || before.has(p.text)) continue;
    const text = p.text.trim();
    if (!text) { out.push([p.line, p.kind === 'ueberschrift' ? 'Diese Überschrift ist leer. Schreib etwas hinein.' : 'Diese Stelle ist leer. Schreib etwas hinein oder entfern sie.']); continue; }
    const seen = text.replace(/\{\{[^}]*\}\}/g, '').replace(/\]\([^)]*\)/g, ']');
    const [size, most] = [p.most ? seen.replace(/\*/g, '').length : seen.length, p.most ?? LONG[p.kind]];
    if (size > most) out.push([p.line, `Das ist zu lang: ${size} Zeichen, Platz ist für ${most}. ${p.kind === 'absatz' ? 'Mach zwei Absätze daraus oder kürz den Text.' : 'Kürz es bitte.'}`]);
    if (/^Neuer Absatz\.$|^Neu$/.test(text)) out.push([p.line, 'Hier steht noch der Platzhalter. Schreib deinen Text hinein oder entfern die Stelle.']);
    if (mobiles(seen).length) out.push([p.line, 'Hier steht eine Handynummer. Auf die Website kommt nur die Nummer der Gemeinde.']);
    if (outOfDate(seen)) out.push([p.line, notAnyMore(seen)]);
    const hand = byHand(p.text);
    if (hand) out.push([p.line, `„${hand.words.trim()}“ bitte nicht in den Text schreiben, sonst steht es irgendwann falsch da. ${/Datum|Uhrzeit/.test(hand.what) ? 'Einen Termin trägst du unter „Termine und Angaben“ ein. Für etwas Einmaliges gibt es dort die Ankündigung.' : 'Das steht schon unter „Termine und Angaben“.'}`]);
    if (grown(seen)) out.push([p.line, noSpace(seen)]);
  }
  if (lost(source, old).length) out.push([places(source).find((p) => p.kind === 'absatz')?.line ?? 0, 'Auf dieser Seite fehlt jetzt ein ganzer Satz mit den farbigen Angaben, die vorher darin standen. Hol ihn über „Alle meine Änderungen verwerfen“ zurück und schreib ihn um, statt ihn zu entfernen oder stark zu kürzen.']);
  const lego = places(source).filter((p) => p.pre !== undefined && !before.has(p.text));
  if (brand(source) > brand(old)) out.push([lego.find((p) => /lego/i.test(p.text))?.line ?? 0, 'LEGO ist eine Marke und steht auf der Seite schon dort, wo es nötig ist. Schreib hier: Bausteine.']);
  if (brand(source) < brand(old)) out.push([lego[0]?.line ?? 0, 'Die Worte „LEGO® Steine“ müssen auf dieser Seite einmal stehen bleiben, so geschrieben. Darauf bezieht sich der Hinweis auf die Marke ganz unten.']);
  return out;
}
