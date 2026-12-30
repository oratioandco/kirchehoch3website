// The next service in plain words: in the opening and at the foot of the menu, and as the closing invitation of every page that invites.
// It changes by itself, three hours after a service began (days.mjs, services). The words stand in content/_rahmen, the days in facts.json.

import { attr, flat, formatDate, formatTime, inline, mark } from './render.mjs';
import { tableOf } from './parse.mjs';
import { broad } from './breite.mjs';

const WAY = {
  de: { usual: '/gottesdienst/', brunch: '/brunch/', special: '/gottesdienst/#besondere' },
  en: { usual: '#sunday', brunch: '#brunch', special: '#sunday' },
};
export const wayTo = (ctx, kind) => WAY[ctx.lang][kind];

const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const dayOf = (moment) => moment.slice(0, 10);
// With the first Sunday of the month past, the page about the brunch still invites to a brunch.
const nextAt = (ctx, moment, only) => {
  const list = ctx.services.filter((s) => s.until > moment);
  return list.find((s) => s.kind === only) ?? list[0];
};
// A service as "eintrag" of a line in _rahmen: {{eintrag.wann}}, {{eintrag.name}}, {{eintrag.zeit}}, {{eintrag.platz}}.
function entryOf(ctx, s) {
  const [day, date, time] = [formatDate(s.datum, ctx.lang, 'wochentag'), formatDate(s.datum, ctx.lang, 'ohne_jahr'), formatTime(s.uhrzeit, ctx.lang)];
  const name = s.entry ? (ctx.lang === 'en' && s.entry.name_en) || s.entry.name : ctx.words[`termin-${s.kind}`];
  return { datum: s.datum, wochentag: day, tag: date, zeit: time, wann: `${day}, ${date}, ${time}`, name: name[0].toUpperCase() + name.slice(1), ort: s.entry?.ort, platz: s.entry?.ort };
}
const say = (ctx, moment, words, s) => inline(flat(ctx, dayOf(moment), s ? { entry: entryOf(ctx, s) } : {}), words);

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
const whole = (s) => s.split(/(?<=[:,]) (?=\D|\d{5})| (?=am )/).map((x) => `<span class="nw">${x}</span>`).join(' ');

// secondLine(day): what the notice says below "kein Gottesdienst", and targetOff(day): where it leads.
export function comingLine(ctx, secondLine, targetOff) {
  if (ctx.comingLine) return ctx.comingLine;
  const row = tableOf(ctx.frame.termin);
  const [two, open] = [row.naechster.target, row['ohne-datum'].target.split(' / ')];
  const draw = (href, first, lines, under = 0) => `<a class="when" href="${ctx.url(href)}">${[`<strong>${under ? first : `<span class="to">${first}</span>`}</strong>`,
    ...lines.filter(Boolean).map((l, i) => `<span>${under === i + 1 ? `<span class="to">${whole(l)}</span>` : whole(l)}</span>`)].join('\n')}</a>`;
  // Day and hour change every week, the words around them seldom: so they are a place of their own.
  const when = through(ctx, (t) => { const s = nextAt(ctx, t); return s ? say(ctx, t, row.naechster.words, s) : ''; });
  const standing = (day) => {
    const st = ctx.stateOf(day);
    return draw(wayTo(ctx, 'usual'), say(ctx, day, row['ohne-datum'].words), [say(ctx, day, open[0]), st.off && say(ctx, day, open[1]), st.brunch && say(ctx, day, open[2])]);
  };
  const at = (t) => {
    const day = dayOf(t);
    const { offNear } = ctx.stateOf(day);
    const s = nextAt(ctx, t);
    // Underlined is the line that names where the link leads.
    if (offNear && (!s || offNear < s.datum)) return draw(targetOff(day), say(ctx, t, row.ausfall.words), [secondLine(day)], 1);
    if (!s) return standing(day);
    const more = ctx.services.find((x) => x.kind === 'special' && x.until > s.until && days(day, x.datum) <= 14);
    const also = more ? say(ctx, t, row.dazu.words, more) : offNear ? say(ctx, t, row.ausfall.words) : '';
    return draw(wayTo(ctx, s.kind), when, [say(ctx, t, two, s), also]);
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
  const map = ctx.facts.anfahrt.karte;
  const route = (s) => `<a class="kh3-cta" href="${attr(s?.entry?.ort ? map.replace(/query=.*/, `query=${encodeURIComponent(s.entry.ort)}`) : map)}" rel="noopener">${t.route.words}<span class="vh"> (Google Maps)</span></a>`;
  const day = through(ctx, (m) => {
    const s = next(m);
    if (!s) return '';
    const e = entryOf(ctx, s);
    return `<span class="date" style="${broad([`${e.wochentag},`], [e.tag, 'italic'])}">${e.wochentag}, <time datetime="${s.datum}">${inline(flat(ctx, dayOf(m), { entry: e }), '{{eintrag.tag}}')}</time></span>`;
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
