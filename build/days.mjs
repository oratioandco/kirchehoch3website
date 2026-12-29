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
  const al = f.kurse.alpha;
  const conditions = {
    'ausfall': () => Boolean(near),
    'ausfall-weiter': () => Boolean(next),
    'danach': () => Boolean(after),
    'brunch-kommt': () => brunch.length > 0,
    'fruehpreis': () => day <= f.freizeit.fruehpreis_bis,
    'freizeit-vorbei': () => day > f.freizeit.ende,
    'besondere-kommt': () => coming(special, day).length > 0,
    'termine': (path) => coming(path.split('.').reduce((o, k) => o[k], f).termine, day).length > 0,
    'ehekurs-termin': () => Boolean(f.kurse.ehekurs.beginn) && day <= f.kurse.ehekurs.beginn,
    'alpha-termin': () => Boolean(al.beginn && al.uhrzeit && al.ort) && day <= al.beginn,
    'alpha-wann': () => !al.beginn && Boolean(al.wann) && day <= al.wann_gilt_bis,
    'gast': () => Boolean(f.gast.text) && day <= f.gast.bis,
    'predigtjahr': (year) => Boolean(f.predigten[year]?.thema && f.predigten[year]?.ganzes_jahr),
    'vertrauen-telefon-fehlt': () => !f.offen.vertrauen_telefon.text,
    'entwurf': () => draft,
  };
  // The opening: the earliest date wins, on the same day the special service.
  const first = [
    ...coming(special, day).filter((s) => gap(day, s.datum) <= 14).map((s) => ({ kind: 'special', datum: s.datum, rank: 0, entry: s })),
    ...(near ? [{ kind: 'off', datum: near.datum, rank: 1 }] : []),
    ...brunch.filter((b) => gap(day, b) <= 7).map((b) => ({ kind: 'brunch', datum: b, rank: 2 })),
  ].sort((a, b) => a.datum.localeCompare(b.datum) || a.rank - b.rank)[0];

  return {
    holds(name, arg) {
      if (!conditions[name]) throw new BuildError(`"::: when ${name ?? ''}" gibt es nicht. Alle Bedingungen stehen in content/FORMAT.txt.`);
      return conditions[name](arg);
    },
    off: off[0]?.datum ?? null,
    offNear: near?.datum ?? null,
    offNext: next?.datum ?? null,
    after: after ?? null,
    brunch: brunch[0] ?? null,
    opening: first ?? { kind: brunch.length ? 'usual' : 'rule' },
    specialOn: (d) => special.some((s) => s.datum === d),
  };
}
