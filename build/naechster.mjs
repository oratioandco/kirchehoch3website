// The next service in plain words: in the opening and at the foot of the menu, and as the closing invitation of every page that invites.
// It changes by itself, three hours after a service began (days.mjs, services). The words stand in content/_rahmen, the days in facts.json.

import { attr, flat, formatDate, formatTime, inline, mark } from './render.mjs';
import { tableOf } from './parse.mjs';
import { broad } from './breite.mjs';
import { isOurSunday, overAt } from './days.mjs';
import { BuildError } from './error.mjs';

const WAY = {
  de: { usual: '/gottesdienst/', brunch: '/brunch/', special: '/gottesdienst/#besondere' },
  en: { usual: '#sunday', brunch: '#brunch', special: '#special' },
};
export const wayTo = (ctx, kind) => WAY[ctx.lang][kind];

const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const dayOf = (moment) => moment.slice(0, 10);
// With the first Sunday of the month past, the page about the brunch still invites to a brunch.
const nextAt = (ctx, moment, only) => {
  const list = ctx.services.filter((s) => s.until > moment);
  return list.find((s) => s.kind === only) ?? list[0];
};
// A special service held somewhere else. Everywhere but on the page Gottesdienst it is only "an einem anderen Ort", and the way there leads to
// that page: what somebody has typed never comes into the frame of the pages, not even inside a link.
const elsewhere = (s) => Boolean(s?.entry?.ort);
// A service as "eintrag" of a line in _rahmen: {{eintrag.wann}}, {{eintrag.name}}, {{eintrag.zeit}}, {{eintrag.platz}}.
function entryOf(ctx, s) {
  const [day, date, time] = [formatDate(s.datum, ctx.lang, 'wochentag'), formatDate(s.datum, ctx.lang, 'ohne_jahr'), formatTime(s.uhrzeit, ctx.lang)];
  const name = s.entry ? (ctx.lang === 'en' && s.entry.name_en) || s.entry.name : ctx.words[`termin-${s.kind}`];
  return { datum: s.datum, wochentag: day, tag: date, zeit: time, wann: `${day}, ${date}, ${time}`, name: name[0].toUpperCase() + name.slice(1), ort: s.entry?.ort, platz: elsewhere(s) ? ctx.words['anderer-ort'] : '' };
}
const say = (ctx, moment, words, s) => inline(flat(ctx, dayOf(moment), s ? { entry: entryOf(ctx, s) } : {}), words);

// draw(service) for the next service that fits, null if none is known. It changes by itself, three hours after that service began.
export const onNext = (ctx, fits, draw) => through(ctx, (moment) => draw(ctx.services.find((s) => s.until > moment && fits(s)) ?? null));
// The next brunch, the next Sunday as every Sunday is, or the next service whatever it is.
export const NEXT = { brunch: () => (s) => s.kind === 'brunch', sonntag: (ctx) => (s) => isOurSunday(ctx.facts, s), gottesdienst: () => () => true };

// "::: when naechster brunch" (render.mjs): yes(context) while the next service is of this kind, no() otherwise.
export function nextIs(ctx, kind, yes, no) {
  if (!['brunch', 'usual', 'special', 'anders'].includes(kind)) throw new BuildError(`"::: when naechster ${kind ?? ''}" gibt es nicht. Dahinter steht brunch, usual, special oder anders.`);
  const fits = (s) => (kind === 'anders' ? !isOurSunday(ctx.facts, s) : s.kind === kind);
  const at = (moment) => { const s = nextAt(ctx, moment); return s && fits(s) ? yes(flat(ctx, dayOf(moment), { entry: entryOf(ctx, s) })) : no(); };
  return ctx.flat ? at(ctx.day) : through(ctx, at);
}

// make(moment) for every moment after which something reads differently. "delivered" is what stands there without a script.
function through(ctx, make, delivered) {
  const now = make(ctx.day);
  const steps = delivered === undefined ? [] : [[ctx.day, now]];
  let last = now;
  for (const t of ctx.moments) {
    const v = make(t);
    if (v !== last) { steps.push([t, v]); last = v; }
  }
  return steps.length ? mark(ctx, delivered ?? now, steps) : now;
}

// Lines break after a colon, before "am" or after the street, never inside a date or "Berlin-Pankow".
// The name of a special service may be long: then it breaks like any sentence.
const whole = (s) => s.split(/(?<=[:,]) (?=\D|\d{5})| (?=am )/).map((x) => (x.replace(/<[^>]+>/g, '').length > 28 ? x : `<span class="nw">${x}</span>`)).join(' ');

// So many days before, a special service is named that is not the next one.
const NEAR = 14;
// secondLine(day): what the notice says below "kein Gottesdienst", and targetOff(day): where it leads.
export function comingLine(ctx, secondLine, targetOff) {
  if (ctx.comingLine) return ctx.comingLine;
  const row = tableOf(ctx.frame.termin);
  // The place is a link of its own: it opens the map, everything else leads to the page about that service. "In another place" is no place on
  // the map: it stands in the same line, and that page says where it is.
  const [two, place] = row.naechster.target.split(/,\s*(?=\{\{eintrag\.platz)/);
  const open = row['ohne-datum'].target.split(' / ');
  // also: lines about another day, below all of it, each { words, to }: a special service leads to the place that says where it is. Its day is
  // underlined, like the one above. said: the words of the first line on the day it speaks of. They decide how large it stands:
  // what is written in the file are those of the day it was built.
  const another = ({ words, to }) => {
    if (!to) return `\n<span class="also">${whole(words)}</span>`;
    const [, day, rest] = /^(.*?)(: .*)$/.exec(words) ?? ['', words, ''];
    return `\n<a class="also" href="${ctx.url(to)}"><span class="to">${whole(day)}</span>${rest && `: ${whole(rest.slice(2))}`}</a>`;
  };
  const draw = (href, first, line, { said = first, under = false, where = '', also = [] } = {}) => {
    const words = line && `\n<span>${under ? `<span class="to">${whole(line)}</span>` : whole(where ? `${line},` : line)}</span>`;
    return `<div class="when${`${said}${line}`.replace(/<[^>]+>/g, '').length > 74 ? ' when--long' : ''}"><a href="${ctx.url(href)}"><strong>${under ? first : `<span class="to">${first}</span>`}</strong>${words}</a>${where && `\n<a class="place" href="${attr(ctx.facts.anfahrt.karte)}" rel="noopener"><span class="to">${whole(where)}</span></a>`}${also.filter(Boolean).map(another).join('')}</div>`;
  };
  // Day and hour change every week, the words around them seldom: so they are a place of their own.
  const when = through(ctx, (t) => { const s = nextAt(ctx, t); return s ? say(ctx, t, row.naechster.words, s) : ''; });
  const other = (moment, s) => ({ words: say(ctx, moment, row.dazu.words, s), to: wayTo(ctx, 'special') });
  const standing = (day) => {
    const st = ctx.stateOf(day);
    const special = ctx.services.find((s) => s.kind === 'special' && days(day, s.datum) <= NEAR);
    const also = [[st.off, open[1]], [special?.datum, row.dazu.words, special], [st.brunch, open[2]]].filter(([d]) => d).sort(([a], [b]) => a.localeCompare(b));
    return draw(wayTo(ctx, 'usual'), say(ctx, day, row['ohne-datum'].words), '', { where: say(ctx, day, open[0]), also: also.map(([, words, s]) => (s ? other(day, s) : { words: say(ctx, day, words) })) });
  };
  const at = (t) => {
    const day = dayOf(t);
    const { offNear, specialOn } = ctx.stateOf(day);
    const s = nextAt(ctx, t);
    // A cancelled Sunday is past when its service would be, and one with a special service in its place when that is.
    const off = offNear && t < overAt(offNear, ctx.facts.gottesdienst.uhrzeit) && !(s && offNear < s.datum && specialOn(offNear)) ? offNear : null;
    // Underlined is the line that names where the link leads.
    if (off && (!s || off < s.datum)) return draw(targetOff(day), say(ctx, t, row.ausfall.words), secondLine(day), { under: true });
    if (!s) return standing(day);
    const more = ctx.services.find((x) => x.kind === 'special' && x.until > s.until && days(day, x.datum) <= NEAR);
    const rest = { said: say(ctx, t, row.naechster.words, s), also: [more ? other(t, more) : off && { words: say(ctx, t, row.ausfall.words) }] };
    return elsewhere(s) ? draw(wayTo(ctx, s.kind), when, say(ctx, t, `${two}, ${place}`, s), rest) : draw(wayTo(ctx, s.kind), when, say(ctx, t, two, s), { ...rest, where: say(ctx, t, place, s) });
  };
  // Without a script it says only what stays true for months.
  ctx.comingLine = through(ctx, at, standing(ctx.day));
  return ctx.comingLine;
}

/* ---- the closing invitation -------------------------------------------------- */

export function invitation(ctx) {
  const t = tableOf(ctx.frame.einladung);
  const only = ctx.meta.path === '/brunch/' ? 'brunch' : undefined;
  const next = (moment) => nextAt(ctx, moment, only);
  const route = (s) => (elsewhere(s) ? `<a class="kh3-cta" href="${ctx.url(wayTo(ctx, s.kind))}">${t.woanders.words}</a>`
    : `<a class="kh3-cta" href="${attr(ctx.facts.anfahrt.route)}" rel="noopener">${t.route.words}<span class="vh"> (Google Maps)</span></a>`);
  const day = through(ctx, (m) => {
    const s = next(m);
    if (!s) return '';
    const e = entryOf(ctx, s);
    return `<span class="date" style="${broad([`${e.wochentag},`], [e.tag, 'italic'])}"><span class="weekday">${e.wochentag},</span> <time datetime="${s.datum}">${inline(flat(ctx, dayOf(m), { entry: e }), '{{eintrag.tag}}')}</time></span>`;
  });
  const calendar = through(ctx, (m) => { const s = next(m); return s ? `<a class="kh3-cta kh3-cta--second" href="${ctx.asset(`termine/${s.file}.ics`)}">${t.kalender.words}</a>` : ''; });
  const draw = (head, line, buttons) => `<h2>${head}</h2>\n<div class="way"><p>${line.split(/(?<=\.) /).map((x) => `<span>${x}</span>`).join(' ')}</p>\n<p class="kh3-buttons">${buttons}</p></div>`;
  const standing = (d) => draw(`<span class="date" style="${broad([t.tag.words])}">${t.tag.words}</span>`, say(ctx, d, t['ohne-datum'].words), route());
  const words = through(ctx, (m) => {
    const s = next(m);
    return s ? draw(day, say(ctx, m, t[s.kind === 'usual' ? 'gottesdienst' : s.kind === 'brunch' ? 'brunch' : 'besonderer'].words, s), `${route(s)} ${calendar}`) : standing(dayOf(m));
  }, standing(ctx.day));
  return `<section class="kh3-invite field"><span class="rays" aria-hidden="true"><i></i><i></i><i></i></span><div class="in">${words}</div></section>`;
}
