// Which sentence holds on which day. The only place where dates are compared.
// A date is over at midnight after the day. Dates are strings like 2027-01-03, so they compare as they are.

import { BuildError } from './error.mjs';

export const berlinToday = (now = new Date()) => now.toLocaleDateString('sv', { timeZone: 'Europe/Berlin' });

export const addDays = (d, n) => {
  const x = new Date(`${d}T00:00:00Z`);
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
};
const gap = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const dateOf = (x) => (typeof x === 'string' ? x : x.datum);
export const coming = (list, day) => list.filter((x) => dateOf(x) >= day);

// Every day after "from" on which any page can read differently.
export function changeDays(facts, from) {
  const days = new Set();
  const add = (d) => { for (const n of [-14, -8, -7, 0, 1]) days.add(addDays(d, n)); };
  JSON.stringify(facts, (k, v) => {
    if (typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v)) add(v);
    return v;
  });
  const year = Number(from.slice(0, 4));
  for (const y of [1, 2, 3]) days.add(`${year + y}-01-01`);
  return [...days].filter((d) => d > from).sort();
}

// Every service there is from one day to another, in its order: the Sundays, the brunches, the special ones. A cancelled Sunday is none.
// "until" is the moment from which the next one is named. How long a service lasts nobody has said yet, so it is three hours after it began,
// or midnight if that comes first: then its day is over everywhere else too.
const HOURS = 3;
export const overAt = (d, time) => {
  const x = new Date(`${d}T${time}:00Z`);
  x.setUTCHours(x.getUTCHours() + HOURS);
  const [day, hour] = [x.toISOString().slice(0, 10), x.toISOString().slice(11, 16)];
  return day > d ? day : `${day} ${hour}`;
};
const isSunday = (d) => new Date(`${d}T00:00:00Z`).getUTCDay() === 0;
// A Sunday as every Sunday is: the usual one, a brunch, or a special one at the usual hour and place, which only has a name of its own.
export const isOurSunday = (facts, s) => s.kind !== 'special' || (isSunday(s.datum) && s.uhrzeit === facts.gottesdienst.uhrzeit && !s.entry.ort);
export function services(facts, from, to) {
  const f = facts;
  const off = new Set(f.ausfaelle.map(dateOf));
  const list = f.besondere_gottesdienste.filter((s) => s.datum >= from && s.datum <= to).map((s) => ({ kind: 'special', datum: s.datum, uhrzeit: s.uhrzeit, entry: s }));
  const sunday = addDays(from, (7 - new Date(`${from}T00:00:00Z`).getUTCDay()) % 7);
  for (let d = sunday; d <= to; d = addDays(d, 7)) {
    if (off.has(d)) continue;
    const brunch = f.brunch.termine.includes(d);
    // A special name at the usual hour and place is the usual service, said once. And where nobody has said yet whether there is a service at
    // the usual hour as well (facts.mjs, ungewiss), none is named.
    if (list.some((s) => s.datum === d && (isOurSunday(f, s) || (s.entry.ungewiss && !brunch)))) continue;
    list.push({ kind: brunch ? 'brunch' : 'usual', datum: d, uhrzeit: brunch ? f.brunch.uhrzeit : f.gottesdienst.uhrzeit });
  }
  return list.map((s) => ({ ...s, until: overAt(s.datum, s.uhrzeit), file: `${s.datum}${s.kind === 'special' ? `-${s.uhrzeit.replace(':', '')}` : ''}` }))
    .sort((a, b) => (a.datum + a.uhrzeit).localeCompare(b.datum + b.uhrzeit));
}
// How far ahead a page built on a day knows the services by name: half a year, and past everything that stands in the facts.
export const horizon = (facts, day) => {
  const last = changeDays(facts, day).filter((d) => !d.endsWith('-01-01')).at(-1) ?? day;
  return [addDays(day, 182), addDays(last, 16)].sort().at(-1);
};

export function dayState(facts, day, draft = false) {
  const f = facts;
  const special = f.besondere_gottesdienste;
  const off = coming(f.ausfaelle, day);
  const brunch = coming(f.brunch.termine, day);
  const near = off.find((a) => gap(day, a.datum) <= 8);
  const next = near && off.find((a) => a.datum > near.datum && gap(near.datum, a.datum) <= 7);
  const named = [
    ...f.brunch.termine.map((d) => ({ datum: d, uhrzeit: f.brunch.uhrzeit, brunch: true })),
    ...special,
  ].sort((a, b) => (a.datum + a.uhrzeit).localeCompare(b.datum + b.uhrzeit));
  const after = near && named.find((n) => {
    const g = gap(near.datum, n.datum);
    return (g > 0 && g <= 7) || (g === 0 && !n.brunch);
  });
  // A Sunday at another hour or place, of which nobody has said yet what is with the usual one. The band names whichever comes first.
  const other = coming(special, day).find((s) => s.ungewiss && gap(day, s.datum) <= 8);
  const al = f.kurse.alpha;
  const conditions = {
    'ausfall': () => Boolean(near),
    'ausfall-weiter': () => Boolean(next),
    'danach': () => Boolean(after),
    'anders': () => Boolean(other),
    'brunch-kommt': () => brunch.length > 0,
    'fruehpreis': () => day <= f.freizeit.fruehpreis_bis,
    'freizeit-vorbei': () => day > f.freizeit.ende,
    'besondere-kommt': () => coming(special, day).length > 0,
    'termine': (path) => coming(path.split('.').reduce((o, k) => o[k], f).termine, day).length > 0,
    'ehekurs-termin': () => Boolean(f.kurse.ehekurs.beginn) && day <= f.kurse.ehekurs.beginn,
    'alpha-termin': () => Boolean(al.beginn && al.uhrzeit && al.ort) && day <= al.beginn,
    'alpha-wann': () => !al.beginn && Boolean(al.wann) && day <= al.wann_gilt_bis,
    'gast': (page) => Boolean(f.gast.text) && (!page || f.gast.seite === page) && day <= f.gast.bis,
    'predigtjahr': (year) => Boolean(f.predigten[year]?.thema && f.predigten[year]?.ganzes_jahr),
    'vertrauen-telefon-fehlt': () => !f.offen.vertrauen_telefon.text,
    'entwurf': () => draft,
  };
  return {
    holds(name, arg) {
      if (!conditions[name]) throw new BuildError(`"::: when ${name ?? ''}" gibt es nicht. Alle Bedingungen stehen in content/FORMAT.txt.`);
      return conditions[name](arg);
    },
    off: off[0]?.datum ?? null,
    offNear: near?.datum ?? null,
    other: other ?? null,
    notice: other && !(near && near.datum < other.datum) ? 'anders' : near ? 'ausfall' : null,
    offNext: next?.datum ?? null,
    after: after ?? null,
    brunch: brunch[0] ?? null,
    specialOn: (d) => special.some((s) => s.datum === d),
  };
}
