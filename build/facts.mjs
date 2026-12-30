// Reads content/facts.json and refuses to go on when something in it cannot be right.
// The messages are German, because the people who edit the file are.

import { addDays } from './days.mjs';
import { BuildError } from './error.mjs';
import { outside } from './regeln.mjs';

export class FactsError extends BuildError {}

const isDate = (s) => {
  if (!/^\d{4}-\d\d-\d\d$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};
const isTime = (s) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
const weekday = (s) => new Date(`${s}T00:00:00Z`).getUTCDay();

export function ibanOk(iban) {
  const s = iban.replace(/\s/g, '');
  if (!/^DE\d{20}$/.test(s)) return false;
  const digits = (s.slice(4) + s.slice(0, 4)).replace(/[A-Z]/g, (c) => c.charCodeAt(0) - 55);
  return [...digits].reduce((r, c) => (r * 10 + Number(c)) % 97, 0) === 1;
}

function parse(raw) {
  try {
    return JSON.parse(raw);
  } catch {
    const [pos, hint] = fault(raw);
    const line = raw.slice(0, pos).split('\n').length;
    throw new FactsError(`content/facts.json lässt sich nicht lesen. Der Fehler steht in Zeile ${line}:\n  ${raw.split('\n')[line - 1].trim()}\n  ${hint}`);
  }
}

// Walks through the file word by word and says where it stops making sense, and why.
function fault(raw) {
  const token = /\s*(?:([{}[\],:])|("(?:[^"\\\n]|\\.)*")|(-?\d+(?:\.\d+)?|true|false|null)(?![\w.-]))/y;
  const open = [];
  let end = 0;
  let before = '';
  while (raw.slice(end).trim()) {
    token.lastIndex = end;
    const m = token.exec(raw);
    const at = end + /^\s*/.exec(raw.slice(end))[0].length;
    if (!m) {
      if (/[„“”‚‘’«»]/.test(raw[at])) return [at, 'Dort stehen runde Anführungszeichen. Nimm die geraden, wie in den anderen Zeilen: "'];
      if (raw[at] === '"') return [at, 'Dort fehlt das zweite Anführungszeichen: "'];
      return [at, `Mit "${raw.slice(at, at + 12).split('\n')[0]}" ist dort nichts anzufangen. Worte stehen zwischen geraden Anführungszeichen: "`];
    }
    const [, sign] = m;
    const isEnd = sign === '}' || sign === ']';
    if (before === 'value' && (!sign || sign === '{' || sign === '[')) return [end, 'Am Ende dieser Zeile oder nach diesem Eintrag fehlt ein Komma.'];
    if (before === ',' && (isEnd || sign === ',')) return [end - 1, 'Dort steht ein Komma zu viel. Nach dem letzten Eintrag kommt keines.'];
    if (before === ':' && (isEnd || sign === ',' || sign === ':')) return [end - 1, 'Dort fehlt der Eintrag nach dem Doppelpunkt. Soll nichts dastehen, schreib zwei Anführungszeichen: ""'];
    if (isEnd && open.pop() !== (sign === '}' ? '{' : '[')) return [at, `Die Klammer ${sign} passt dort nicht.`];
    if (sign === '{' || sign === '[') open.push(sign);
    before = !sign || isEnd ? 'value' : sign;
    end = token.lastIndex;
  }
  return [raw.trimEnd().length, open.length ? `Am Ende der Datei fehlt eine Klammer: ${open.at(-1) === '{' ? '}' : ']'}` : 'Dort stimmt etwas nicht.'];
}

// Everything whose name begins with an underscore is a note for people.
const strip = (v) => {
  if (Array.isArray(v)) return v.map(strip);
  if (v && typeof v === 'object') {
    return Object.fromEntries(Object.entries(v).filter(([k]) => !k.startsWith('_')).map(([k, x]) => [k, strip(x)]));
  }
  return v;
};

// What stands in the middle of a sentence or behind a link must be filled in. Only these may be empty: the page then says something else.
const MAY_BE_EMPTY = /^kurse\.(alpha\.(beginn|uhrzeit|ort|wann|wann_en|wann_gilt_bis)|ehekurs\.beginn)$/;
function* gaps(f) {
  function* walk(o, path) {
    for (const [k, v] of Object.entries(o)) {
      const at = `${path}.${k}`;
      if (v && typeof v === 'object') yield* walk(v, at);
      else if (v === '' && !MAY_BE_EMPTY.test(at)) yield [at, k];
    }
  }
  for (const name of ['gemeinde', 'gottesdienst', 'freizeit', 'gruppen', 'kurse', 'anfahrt', 'konten', 'kontakte', 'personen', 'beratung', 'notruf', 'links', 'website']) if (f[name]) yield* walk(f[name], name);
  // A year that has series of its own is always shown. A new one waits until it is filled in.
  for (const [year, p] of Object.entries(f.predigten)) {
    if (typeof p === 'object' && Object.keys(p).some((k) => !['thema', 'satz', 'ganzes_jahr'].includes(k))) yield* walk(p, `predigten.${year}`);
  }
}

// Everything that is said in words. Links and accounts have parts of their own.
function* sentences(o, path = '') {
  for (const [k, v] of Object.entries(o)) {
    const at = path ? `${path}.${k}` : k;
    if (/^(links|konten|anfahrt\.bvg|predigten\.(letzte_drei|\d+\.(?!thema$|satz$)\w+))$/.test(at)) continue;
    if (v && typeof v === 'object') yield* sentences(v, at);
    else if (typeof v === 'string') yield [at, k, v];
  }
}

export function readFacts(raw) {
  const f = strip(parse(raw));
  const errors = [];
  const warnings = [];
  const lines = raw.split('\n');
  const where = (value, key) => {
    const v = JSON.stringify(value);
    const i = lines.findIndex((l) => !/"_/.test(l) && l.includes(v) && (!key || l.includes(`"${key}"`)));
    const j = i >= 0 ? i : lines.findIndex((l) => !/"_/.test(l) && key && l.includes(`"${key}"`));
    return j >= 0 ? `Zeile ${j + 1}: ` : '';
  };
  const stop = (value, key, text) => errors.push(where(value, key) + text);
  const need = (o, path) => {
    const v = path.split('.').reduce((x, k) => x?.[k], o);
    if (v === undefined) errors.push(`Der Eintrag "${path}" fehlt.`);
    return v;
  };
  const date = (v, key, name) => {
    if (isDate(v)) return true;
    stop(v, key, `"${v}" bei ${name} ist kein Datum. Ein Datum sieht so aus: 2027-01-03 (Jahr-Monat-Tag).`);
    return false;
  };
  const time = (v, key, name) => {
    if (isTime(v)) return true;
    stop(v, key, `"${v}" bei ${name} ist keine Uhrzeit. Eine Uhrzeit sieht so aus: 11:00.`);
    return false;
  };

  for (const k of ['stand', 'gemeinde', 'gottesdienst', 'ausfaelle', 'brunch', 'besondere_gottesdienste', 'gast', 'freizeit',
    'gruppen', 'kurse', 'anfahrt', 'konten', 'kontakte', 'personen', 'notruf', 'predigten', 'links', 'website', 'offen']) need(f, k);
  if (errors.length) throw new FactsError(message(errors));

  date(f.stand, 'stand', 'stand');
  for (const [path, key] of gaps(f)) stop('', key, `${path} ist leer. Auf der Website stünde dort eine Lücke. Trag etwas ein.`);
  if (errors.length) throw new FactsError(message(errors));
  const links = [...Object.entries(f.links).map(([k, v]) => [`links.${k}`, k, v]), ['anfahrt.bvg', 'bvg', f.anfahrt.bvg], ['predigten.letzte_drei', 'letzte_drei', f.predigten.letzte_drei],
    ...Object.entries(f.predigten).filter(([, p]) => typeof p === 'object').flatMap(([y, p]) => Object.entries(p).filter(([k, v]) => v && !['thema', 'satz'].includes(k)).map(([k, v]) => [`predigten.${y}.${k}`, k, v]))];
  for (const [path, key, v] of links) if (!/^https:\/\/[^\s"]+\.[^\s"]+$/.test(v ?? '')) stop(v, key, `"${v ?? ''}" bei ${path} ist kein Link. Ein Link beginnt mit https:// und hat keine Leerzeichen.`);
  for (const [path, key, v] of sentences(f)) if (outside(v)) stop(v, key, `Bei ${path} steht eine ${outside(v)}: "${v}". Links stehen nur bei links und predigten, Kontonummern nur bei konten.`);
  const g = f.gemeinde;
  if (!/^0[1-9]\d+ \/ \d[\d ]+\d$/.test(g.telefon)) stop(g.telefon, 'telefon', `"${g.telefon}" bei gemeinde.telefon ist keine Telefonnummer. Sie sieht so aus: 030 / 12 34 56.`);
  if (!/^\d{5}$/.test(g.plz)) stop(g.plz, 'plz', `"${g.plz}" bei gemeinde.plz ist keine Postleitzahl. Sie hat fünf Ziffern.`);
  for (const [k, v] of Object.entries(f.kontakte)) {
    if (!/^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(v)) stop(v, k, `"${v}" bei kontakte.${k} ist keine E-Mail-Adresse.`);
  }
  time(f.gottesdienst.uhrzeit, 'uhrzeit', 'gottesdienst');
  time(f.brunch.uhrzeit, 'uhrzeit', 'brunch');
  for (const a of f.ausfaelle) {
    if (date(a.datum, 'datum', 'ausfaelle') && weekday(a.datum) !== 0) {
      stop(a.datum, 'datum', `Der ${a.datum} bei ausfaelle ist kein Sonntag.`);
    }
  }
  for (const b of f.brunch.termine) {
    if (date(b, 'termine', 'brunch.termine') && weekday(b) !== 0) {
      stop(b, 'termine', `Der ${b} bei brunch.termine ist kein Sonntag.`);
    }
  }
  const cancelled = new Set(f.ausfaelle.map((a) => a.datum));
  // At the usual hour and place it is the usual service under a name of its own, and nothing is cancelled.
  const instead = (s) => isDate(s.datum ?? '') && weekday(s.datum) === 0 && (s.uhrzeit !== f.gottesdienst.uhrzeit || s.ort);
  for (const s of f.besondere_gottesdienste) {
    if (!['', 'entfaellt', 'bleibt', 'offen'].includes(s.sonntag ?? '')) stop(s.sonntag, 'sonntag', `"${s.sonntag}" bei sonntag gibt es nicht. Schreib entfaellt oder bleibt, und offen, solange es noch nicht feststeht.`);
    if (!s.name) stop(s.datum ?? '', 'datum', 'Ein besonderer Gottesdienst hat keinen Namen.');
    if (!s.datum) stop(s.name ?? '', 'name', `Beim Gottesdienst "${s.name}" fehlt das Datum.`);
    else date(s.datum, 'datum', `"${s.name}"`);
    if (!s.uhrzeit) stop(s.name ?? '', 'name', `Beim Gottesdienst "${s.name}" fehlt die Uhrzeit.`);
    else time(s.uhrzeit, 'uhrzeit', `"${s.name}"`);
    // Cancelled and named at once, the pages would say both.
    if (cancelled.has(s.datum) && weekday(s.datum) === 0 && !instead(s)) stop(s.datum, 'datum', `Der ${s.datum} steht bei ausfaelle, und zugleich ist da um ${s.uhrzeit} "${s.name}". Beides kann nicht stimmen: Entfern den Tag bei ausfaelle oder den besonderen Gottesdienst.`);
    // Until somebody has said it, the pages name neither a service at the usual hour on this day nor that there is none.
    s.ungewiss = instead(s) && ['', 'offen'].includes(s.sonntag ?? '') && !cancelled.has(s.datum);
    if (s.ungewiss) {
      warnings.push(`${where(s.datum, 'datum')}"${s.name}" liegt auf einem Sonntag. Findet der Gottesdienst um ${Number(f.gottesdienst.uhrzeit.slice(0, 2))} Uhr trotzdem statt? Bis das feststeht, sagt die Website, wen man fragen kann. Schreib dann bei sonntag: entfaellt oder bleibt.`);
    }
    if (s.name && !s.name_en) warnings.push(`Beim Gottesdienst "${s.name}" fehlt der englische Name (name_en).`);
  }
  for (const o of [...f.besondere_gottesdienste, f.gast]) {
    for (const [k, v] of Object.entries(o)) {
      if (/lego/i.test(String(v))) stop(v, k, `"${v}": LEGO ist eine Marke und darf nicht in einem Namen oder einer Ankündigung stehen. Schreib Brunch.`);
    }
  }
  if (f.gast.text) {
    const [day, hour] = ['tag', 'uhrzeit'].map((k) => f.gast.text.includes(`{{gast.${k}`));
    if (day && !f.gast.tag) stop('', 'tag', 'Bei der Ankündigung auf der Startseite fehlt der Tag.'); else if (day) date(f.gast.tag, 'tag', 'gast');
    if (hour && !f.gast.uhrzeit) stop('', 'uhrzeit', 'Bei der Ankündigung auf der Startseite fehlt die Uhrzeit.'); else if (hour) time(f.gast.uhrzeit, 'uhrzeit', 'gast');
    if (!f.gast.bis) { if (!day) stop('', 'bis', 'Die Ankündigung auf der Startseite hat keinen letzten Tag. Trag bei bis ein Datum ein.'); } else date(f.gast.bis, 'bis', 'gast');
  }
  const z = f.freizeit;
  for (const k of ['beginn', 'ende', 'fruehpreis_bis', 'spaeter_ab', 'bezahlt_bis']) date(z[k], k, `freizeit.${k}`);
  for (const k of ['anreise_bis', 'abreise_gegen']) time(z[k], k, `freizeit.${k}`);
  if (isDate(z.beginn) && isDate(z.ende)) {
    if (weekday(z.beginn) !== 4) stop(z.beginn, 'beginn', `Die Freizeit beginnt am ${z.beginn}. Das ist kein Donnerstag, aber Himmelfahrt ist immer einer.`);
    if (addDays(z.beginn, 3) !== z.ende) stop(z.ende, 'ende', `Die Freizeit dauert vom ${z.beginn} bis ${z.ende}. Im Text stehen vier Tage und drei Nächte. Stimmt das Datum, dann ändere den Text in content/freizeit.md und diese Prüfung in build/facts.mjs.`);
  }
  if (isDate(z.fruehpreis_bis) && isDate(z.spaeter_ab) && addDays(z.fruehpreis_bis, 1) !== z.spaeter_ab) stop(z.spaeter_ab, 'spaeter_ab', `Der spätere Preis der Freizeit gilt ab ${z.spaeter_ab}, der frühe bis ${z.fruehpreis_bis}. Dazwischen darf kein Tag liegen.`);
  for (const k of ['frueh', 'spaeter']) {
    const p = z.preise;
    const sum = 2 * p.mehrbett_eigenes_bad[k] + p.kinder_2_bis_5[k] + p.kinder_6_bis_18[k];
    if (z.beispiel[k].summe !== sum || z.beispiel[k].anzahlung * 2 !== sum) {
      stop(z.beispiel[k].summe, k, `Das Rechenbeispiel der Freizeit stimmt nicht mehr: bei beispiel, ${k}, muss die Summe ${sum} und die Anzahlung ${sum / 2} sein.`);
    }
  }
  for (const [name, one] of Object.entries(f.gruppen)) {
    if (typeof one !== 'object') continue;
    if (one.von) time(one.von, 'von', `gruppen.${name}`);
    if (one.bis) time(one.bis, 'bis', `gruppen.${name}`);
    for (const t of one.termine ?? []) date(t, 'termine', `gruppen.${name}.termine`);
  }
  const al = f.kurse.alpha;
  const filled = ['beginn', 'uhrzeit', 'ort'].filter((k) => al[k]);
  if (filled.length && filled.length < 3) stop('', 'beginn', 'Beim Alpha-Kurs gehören Tag, Uhrzeit und Ort zusammen. Füll alle drei aus oder lass alle drei leer.');
  if (al.beginn) date(al.beginn, 'beginn', 'kurse.alpha');
  if (al.uhrzeit) time(al.uhrzeit, 'uhrzeit', 'kurse.alpha');
  if (al.wann_gilt_bis) date(al.wann_gilt_bis, 'wann_gilt_bis', 'kurse.alpha');
  if (f.kurse.ehekurs.beginn) date(f.kurse.ehekurs.beginn, 'beginn', 'kurse.ehekurs');
  for (const [name, k] of Object.entries(f.konten)) {
    if (k.iban && !ibanOk(k.iban)) stop(k.iban, 'iban', `Die Kontonummer "${k.iban}" bei ${name} hat eine falsche Prüfziffer. Bitte noch einmal abschreiben.`);
  }
  for (const [name, o] of Object.entries(f.offen)) {
    if (o.text && 'text_en' in o && !o.text_en) warnings.push(`offen.${name}: text ist ausgefüllt, text_en ist leer. Die englische Seite bittet weiter darum nachzufragen.`);
  }
  for (const [year, p] of Object.entries(f.predigten)) {
    if (typeof p === 'object' && Boolean(p.thema) !== Boolean(p.ganzes_jahr)) {
      warnings.push(`predigten.${year}: thema und ganzes_jahr gehören zusammen. Das Jahr erscheint erst, wenn beide ausgefüllt sind.`);
    }
  }
  if (errors.length) throw new FactsError(message(errors));

  // What follows from street, town and phone number is worked out, so nobody can forget it.
  const abroad = g.telefon.replace(/^0/, '+49 ').replace(' / ', ' ');
  Object.assign(g, { telefon_en: abroad, telefon_link: abroad.replace(/ /g, '') });
  const home = `${g.strasse}, ${g.plz} ${g.stadt}`;
  // karte shows the place, route the way there from wherever somebody is, by bus and tram.
  Object.assign(f.anfahrt, { karte: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(home)}`, route: `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(home)}&travelmode=transit` });

  // A special service in place of the usual one on a Sunday: the usual one is cancelled, with everything that follows from it.
  for (const s of f.besondere_gottesdienste) if (s.sonntag === 'entfaellt' && instead(s) && !cancelled.has(s.datum)) { cancelled.add(s.datum); f.ausfaelle.push({ datum: s.datum }); }
  // A brunch whose date also stands in "ausfaelle" is cancelled and named nowhere.
  f.brunch.termine = f.brunch.termine.filter((b) => !cancelled.has(b)).sort();
  f.ausfaelle.sort((a, b) => a.datum.localeCompare(b.datum));
  f.besondere_gottesdienste.sort((a, b) => (a.datum + a.uhrzeit).localeCompare(b.datum + b.uhrzeit));
  return { facts: f, warnings };
}

const message = (errors) => `content/facts.json hat ${errors.length === 1 ? 'einen Fehler' : `${errors.length} Fehler`}.\n  ${errors.join('\n  ')}`;
