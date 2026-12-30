// Turns the tree of a content file into HTML for one day, and notes what will read differently on a later day.
//
// Such a place stands between two comments, <!--3-->…<!--/3-->. ctx.later[3] holds [[day, html], …]:
// from that day on this HTML takes its place. The browser only looks up its date, all thinking happens here.

import { parse, contains, LINK_LINE } from './parse.mjs';
import { coming } from './days.mjs';
import { answers, readSteps, steps } from './steps.mjs';
import { nextIs } from './naechster.mjs';
import { BuildError } from './error.mjs';

const MONTHS = {
  de: ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
};
export const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const attr = (s) => esc(s).replace(/"/g, '&quot;');
const NB = '\u00a0';
const months = [...MONTHS.de, ...MONTHS.en].join('|');

export function hardSpaces(s) {
  return s
    .replace(new RegExp(`(\\d{1,2}\\.?) (${months})`, 'g'), `$1${NB}$2`)
    .replace(new RegExp(`(${months}) (\\d{4})`, 'g'), `$1${NB}$2`)
    .replace(/(\d) (Uhr|Euro|am|pm|euros|Jahren?|years)\b/g, `$1${NB}$2`)
    .replace(/\b(\w+s) (um|at) (?=\d)/g, `$1${NB}$2${NB}`)
    .replace(/\b(um|at) (?=\d)/g, `$1${NB}`)
    .replace(/(\d\.?) bis (?=\d)/g, `$1${NB}bis${NB}`)
    .replace(/\bmit (?=Bad\b)/g, `mit${NB}`)
    .replace(/ – (?=\S)/g, `${NB}– `)
    .replace(/\b(Frühjahr|Sommer|Herbst|Winter|spring|summer|autumn|winter) (\d{4})/g, `$1${NB}$2`)
    .replace(/(Kapitel|Vers|Abs\.|§) (\d)/g, `$1${NB}$2`)
    .replace(/(§\u00a0\d+) (?=Abs\.)/g, `$1${NB}`)
    .replace(/(straße|Goltenkamp|Matthäus) (\d)/g, `$1${NB}$2`)
    .replace(/\b(kein) (Gottesdienst)\b/g, `$1${NB}$2`)
    .replace(/\be\. V\./g, `e.${NB}V.`)
    .replace(/\bDr\. /g, `Dr.${NB}`)
    .replace(/LEGO® /g, `LEGO®${NB}`)
    .replace(/(\+49|030 \/) [\d ]+\d/g, (m) => m.replace(/ /g, NB));
}

// In a headline and in a sentence spoken large, a small word never hangs at the end of a line: it goes with the next one,
// and "ich" stays with its verb before it, "I" with its verb behind it.
const SMALL = /^(der|die|das|den|dem|des|ein|eine|einen|einem|einer|in|im|am|an|auf|zu|zum|zur|bei|beim|für|mit|von|vom|nach|vor|um|über|unter|aus|ohne|durch|und|oder|euch|uns|eure|a|the|to|of|on|at|for|and|or)$/i;
const WHO = /^(ich|du|wir|ihr|es)\b/;
const WHO_EN = /^(I|we|you)$/;
// Such a group is a span that does not break (.tie), and not a row of hard spaces: with large type on a phone it is wider than the
// line, and then it has to break between its words. The marks become the span in inline().
const [TIE, END] = ['\uE002', '\uE003'];
// The end of a sentence behind a comma and a short sentence behind another stay whole too, up to 24 letters:
// "Du bist dir nicht sicher, | ob es schlimm genug ist? | Schreib trotzdem."
const PART = /(?<=[,.?!] )(?:[^\s,.:?!*[\]{}]+ )+[^\s,.:?!*[\]{}]+[.?!](?= |$)/g;
export function tie(s) {
  const whole = [];
  const rest = s.replace(PART, (x) => (x.length <= 24 ? `\uE004${whole.push(x) - 1}\uE005` : x));
  return tieWords(rest).replace(/\uE004(\d+)\uE005/g, (_, n) => `${TIE}${whole[n]}${END}`);
}
function tieWords(s) {
  const groups = [[]];
  const words = s.split(' ');
  words.forEach((w, i) => {
    const next = words[i + 1];
    const group = groups.at(-1);
    group.push(w);
    if (!next) return;
    // "Such dir einen Sonntag aus und …": before "und" the small word belongs to the verb. The same holds for "harmed you or a child".
    const small = (/^(und|oder|and|or)$/.test(next) ? false : SMALL.test(w) || WHO_EN.test(w)) || /^erst einmal$/.test(`${w} ${next}`) || (WHO.test(next) && /[\wäöüß]$/.test(w));
    if (!small || /\*/.test(w + next) || [...group, next].join(' ').length > 21) groups.push([]);
  });
  // The brackets of a link stay outside.
  return groups.map((g) => (g.length < 2 ? g[0] : g.join(' ').replace(/^(\[?)(.*?)(\]\(.*)?$/, `$1${TIE}$2${END}$3`))).join(' ');
}
// A sentence said large breaks where one takes a breath: behind a comma or a colon, where the voice changes, and before "und", if what stands
// before and behind is long enough for a line of its own. Each part is a span (.part) that begins a line of its own and only breaks where it is longer than one.
const breaths = (s) => {
  const out = [''];
  for (const w of s.split(/(?<=[,:]) | (?=(?:und|and) )/)) {
    const [before, least] = [out.at(-1), /^(und|and) /.test(w) ? 18 : 12];
    if (!before) out[out.length - 1] = w;
    else if (before.length >= least && w.length >= 12) out.push(w);
    else out[out.length - 1] = `${before} ${w}`;
  }
  return out;
};
export function inParts(s) {
  if (s.includes('{{')) return s;
  const parts = s.split(/(?<=[^*]) (?=\*)|(?<=\*) (?=[^*])/).flatMap((run) => { const voice = /^\*.*\*$/.test(run) ? '*' : ''; return breaths(run.replace(/^\*|\*$/g, '')).map((p) => [voice, p]); });
  if (parts.length < 2) return tie(s);
  // "kennen" is not to stand without its "sich".
  return parts.map(([voice, p]) => `\uE006${voice}${tie(p).replace(/(?<!\uE002[^\uE003]*)\bsich \p{L}+/u, `${TIE}$&${END}`)}${voice}\uE007`).join(' ');
}
// A long sentence said large: what belongs together in the sentence of the start page stays whole ("der in Jesus Christus"), and the last words of each voice stay together, up to 21 letters, so no line
// ends the sentence with a single word.
export const tieLong = (s) => s.replace(/(?:der in )?Jesus Christus|Berliner Rauschen|auf den Gott,/g, `${TIE}$&${END}`).split(/(?<=\*) /).map((part) => {
  const words = part.replace(/\*$/, '').split(' ');
  let n = 1;
  while (n < words.length - 1 && words.slice(-n - 1).join(' ').length <= 21 && !words.at(-n - 1).includes(END)) n += 1;
  return `${words.slice(0, -n).join(' ')} ${TIE}${words.slice(-n).join(' ')}${END}${/\*$/.test(part) ? '*' : ''}`;
}).join(' ');
const bare = (s) => s.replace(/[\uE002\uE003\uE006\uE007]/g, '');
// A name with a remark in brackets behind it: the brackets stay whole.
const tieName = (s) => { const [, name, remark] = /^(.*?)(?: (\([^()]+\)))?$/.exec(s); return tie(name) + (remark ? ` ${TIE}${remark}${END}` : ''); };

export function formatDate(d, lang, filter) {
  const [y, m, day] = d.split('-').map(Number);
  if (filter === 'wochentag') return new Intl.DateTimeFormat(lang, { weekday: 'long', timeZone: 'UTC' }).format(new Date(`${d}T00:00:00Z`));
  if (filter === 'tag') return lang === 'en' ? `${day}` : `${day}.`;
  const short = lang === 'en' ? `${day} ${MONTHS.en[m - 1]}` : `${day}. ${MONTHS.de[m - 1]}`;
  return filter === 'ohne_jahr' ? short : `${short} ${y}`;
}
export function formatTime(t, lang, filter) {
  const [h, m] = t.split(':').map(Number);
  const min = m ? `:${t.slice(3)}` : '';
  if (lang === 'en') return `${((h + 11) % 12) + 1}${min} ${h < 12 ? 'am' : 'pm'}`;
  return filter === 'zahl' ? `${h}${min}` : `${h}${min} Uhr`;
}
function format(v, lang, filter) {
  if (v === null || v === undefined) return null;
  if (Array.isArray(v)) {
    const years = new Map();
    for (const d of v) years.set(d.slice(0, 4), [...(years.get(d.slice(0, 4)) ?? []), formatDate(d, lang, 'ohne_jahr')]);
    // In a sentence: 3. Januar, 7. Februar und 7. März 2027
    if (filter === 'und') {
      const words = [...years].flatMap(([y, l]) => l.map((d, i) => (i === l.length - 1 ? `${d} ${y}` : d)));
      return words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} ${lang === 'en' ? 'and' : 'und'} ${words.at(-1)}`;
    }
    return [...years].map(([y, l]) => `${y}: ${l.join(', ')}`).join(' · ');
  }
  // Half of an odd sum: 260,50 Euro.
  const s = typeof v === 'number' && !Number.isInteger(v) ? v.toFixed(2).replace('.', lang === 'en' ? '.' : ',') : String(v);
  if (/^\d{4}-\d\d-\d\d$/.test(s)) return formatDate(s, lang, filter);
  if (/^\d\d:\d\d$/.test(s)) return formatTime(s, lang, filter);
  if (filter === 'und') return s.replace(/, (?=[^,]*$)/, lang === 'en' ? ' and ' : ' und ');
  // "15806 Zossen, Ortsteil Wünsdorf": the name people know the place by.
  if (filter === 'ort') return s.replace(/^\d{5}\s+/, '').replace(/^.*,\s*/, '').replace(/^Ortsteil\s+/, '');
  return filter === 'gross' ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

const DYNAMIC = /^(ausfall|danach|anders)\.|^brunch\.(kommend|regel)$|^Jahr$|^Year$/;

// What {{path}} says on one day: a text, or null when it says nothing on that day.
function lookUp(ctx, path, day, entry) {
  const st = ctx.stateOf(day);
  const { facts: f, lang } = ctx;
  const at11 = (d) => (st.specialOn(d) ? (lang === 'en' ? ` at ${formatTime(f.gottesdienst.uhrzeit, 'en')}` : `um ${formatTime(f.gottesdienst.uhrzeit, 'de')} `) : '');
  switch (path) {
    case 'Jahr': case 'Year': return day.slice(0, 4);
    case 'ausfall.datum': return st.off;
    case 'ausfall.um': return st.off && at11(st.off);
    case 'ausfall.weiterer': return st.offNext;
    case 'danach.datum': return st.after?.datum ?? null;
    case 'danach.uhrzeit': return st.after?.uhrzeit ?? null;
    case 'danach.name': return st.after && (st.after.brunch ? ctx.words['termin-brunch'] : field(st.after, 'name', lang));
    // Whether it is somewhere else. Where, stands on the page Gottesdienst: what somebody has typed never comes into the frame of the pages.
    case 'danach.woanders': return st.after && (st.after.ort ? ctx.words['anderer-ort'] : '');
    // A Sunday at another hour or place, while nobody has said yet what is with the usual one (days.mjs, dayState).
    case 'anders.datum': return st.other?.datum ?? null;
    case 'anders.uhrzeit': return st.other?.uhrzeit ?? null;
    case 'anders.name': return st.other && field(st.other, 'name', lang);
    case 'anders.woanders': return st.other && (st.other.ort ? ctx.words['anderer-ort'] : '');
    case 'brunch.kommend': return st.brunch;
    // In a sentence about the first Sunday stands a first Sunday, as long as there is one.
    case 'brunch.regel': return coming(f.brunch.termine, day).find((d) => sundayOf(d) === 1) ?? st.brunch;
    case 'eintrag.sonst': return sundayOf(entry) === 1 ? '' : `diesmal am ${['zweiten', 'dritten', 'vierten', 'fünften'][sundayOf(entry) - 2]} Sonntag im Monat`;
    case 'seite.stand': return ctx.meta.updated;
    case 'website.adresse': return ctx.address;
    case 'eintrag.woanders': return entry.ort ? ctx.words['anderer-ort'] : '';
    case 'eintrag': return entry;
    default:
  }
  if (path.startsWith('eintrag.')) return path === 'eintrag.um' ? at11(entry.datum) : field(entry, path.slice(8), lang);
  const keys = path.split('.');
  const last = keys.pop();
  const o = keys.reduce((x, k) => x?.[k], f);
  const v = o && field(o, last, lang);
  if (v === undefined || o === undefined) throw new BuildError(`content/${ctx.file}: {{${path}}} steht nicht in facts.json.`);
  return v;
}
const sundayOf = (d) => Math.ceil(Number(d.slice(8)) / 7);
const field = (o, key, lang) => (lang === 'en' && o[`${key}_en`] ? o[`${key}_en`] : o[key]);

// An address stays in one piece where the line is long enough for it. Otherwise it breaks after the @. With letters twice as large that is not
// always enough: then it may also break before its ending, and never inside a word (.grown in css/1-base.css).
const mailbox = (v) => `<a href="mailto:${v}" class="mail">${v.replace('@', '@<wbr>').replace(/\.(?=[a-z]+$)/, '<wbr class="e">.')}</a>`;
// The numbers of helplines and of people stand in sentences the church writes itself (facts.json, "offen").
const NUMBER = /(?<![\d./])(?:\+49|0)[1-9][\d /-]{4,}\d|\b116 ?\d{3}\b/g;
// Ordinary spaces: the style sheet keeps a number in one piece as long as a line has room for it.
const dial = (v, to = v) => `<a class="tel" href="tel:${to.replace(/[^\d+]/g, '')}">${v}</a>`;

const PLACEHOLDER = /\{\{([^}|]+)(?:\|(\w+))?\}\}|\{(Jahr|Year)\}/g;

// Plain words for titles, descriptions and addresses of links.
export function plain(ctx, text, entry) {
  return text.replace(PLACEHOLDER, (_, path, filter, year) => plain(ctx, format(lookUp(ctx, path ?? year, ctx.day, entry), ctx.lang, filter) ?? '', entry));
}

export const inlineText = (html) => html.replace(/<!--.*?-->/g, '').replace(/<[^>]+>/g, '');

export function inline(ctx, text) {
  const kept = [];
  const keep = (html) => `\uE000${kept.push(html) - 1}\uE001`;
  const links = (s) => s.replace(/\[([^\]]+)\]\(([^)]*)\)/g, (_, label, target) => keep(link(ctx, plain(ctx, target, ctx.entry), inline({ ...ctx, inLink: true }, label), /^[^{*]{1,20}$/.test(bare(label)) && label.includes(' ') ? ' class="nw"' : '')));
  const fill = (s) => s.replace(PLACEHOLDER, (all, path, filter, year) => {
    // A special service may be held somewhere else. All others are at the church's own address.
    const p = path === 'eintrag.platz' && !ctx.entry.ort ? 'gemeinde.strasse' : path ?? year;
    const value = (day) => format(p.endsWith('termine') ? coming(lookUp(ctx, p, day, ctx.entry), day) : lookUp(ctx, p, day, ctx.entry), ctx.lang, filter);
    const list = p.endsWith('termine');
    if (!ctx.flat && (DYNAMIC.test(p) || list)) return keep(later(ctx, (day) => { const v = value(day); return v === null || (list && !v) ? null : hardSpaces(esc(v)); }));
    const v = value(ctx.day);
    if (v === null) { ctx.empty = true; return ''; }
    if (!ctx.inLink && /^kontakte\./.test(p)) return keep(mailbox(v));
    if (!ctx.inLink && p === 'gemeinde.telefon') return keep(dial(v, ctx.facts.gemeinde.telefon_link));
    if (!ctx.inLink && /^notruf\./.test(p)) return keep(dial(v));
    // On the English page the name of the street stays German, for whoever has it read aloud and for the hyphen of a long word.
    if (!ctx.inLink && ctx.lang === 'en' && p === 'gemeinde.strasse') return keep(`<span lang="de">${hardSpaces(esc(v))}</span>`);
    if (ctx.timeTags && /^eintrag(\.datum)?$/.test(p)) return keep(`<time datetime="${ctx.entry.datum ?? ctx.entry}">${hardSpaces(v)}</time>`);
    return /\{\{|\]\(/.test(v) ? links(fill(v)) : v;
  });
  const numbers = (s) => (ctx.numbers && !ctx.inLink ? s.replace(NUMBER, (v) => keep(dial(v))) : s);
  const html = hardSpaces(esc(numbers(fill(links(text)))))
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/\d{5} Berlin(-Pankow)?|Berlin-Pankow|App-Store|E-Mail(?!-)|Himmelfahrt-Freizeit/g, '<span class="nw">$&</span>')
    .replaceAll(TIE, '<span class="tie">').replaceAll('\uE006', '<span class="part">').replace(/[\uE003\uE007]/g, '</span>');
  const back = (s) => s.replace(/\uE000(\d+)\uE001/g, (_, n) => back(kept[n]));
  return withMarks(back(html));
}
// A mail address takes its brackets and the mark behind it along, so no line begins with a comma.
const withMarks = (html) => html.replace(/(\(?)(<a [^>]*class="mail">(?:[^<]|<wbr(?: class="e")?>)*<\/a>)([.,;:!?)]*)/g,
  (all, before, piece, after) => (before || after ? `<span class="mail">${before}${piece.replace(' class="mail"', '')}${after}</span>` : all));

export function link(ctx, target, words, extra = '') {
  if (!target) throw new BuildError(`content/${ctx.file}: Der Link "${inlineText(words)}" hat kein Ziel. Es steht in runden Klammern hinter den Worten.`);
  // A web address in the words of a link never breaks at its hyphen.
  const label = words.includes('<') ? words : words.replace(/\(?[\w-]+(\.[\w-]+)*(\.(de|eu|berlin)\b|\.com\/[\w-]+)\)?/g, (x) => `<span class="nw">${x.replace('/', '/<wbr>')}</span>`);
  if (/^(https?:|mailto:|tel:)/.test(target)) return `<a href="${attr(target)}"${/^https?:/.test(target) ? ' rel="noopener"' : ''}${extra}>${label}</a>`;
  // Everything else is a way inside the website. Browsers read more than that as an address, so only the plain form counts.
  if (!/^(?:\/(?:[\w-]+\/)*(?:[\w-]+(?:\.[\w-]+)+)?)?(?:#[\w-]+)?$/.test(target)) throw new BuildError(`content/${ctx.file}: Der Link "${target}" führt an eine fremde Adresse oder auf keine Seite. In runden Klammern steht der Weg einer Seite, zum Beispiel /taufe/.`);
  return `<a href="${attr(ctx.url(target))}"${extra}>${label}</a>`;
}

// A place whose HTML depends on the day. make(day) returns HTML, or null for "says nothing, leave it".
export function later(ctx, make, firstDay = true) {
  if (ctx.flat) return make(ctx.day) ?? '';
  const now = make(ctx.day) ?? '';
  const steps = [];
  let last = now;
  for (const d of ctx.changeDays) {
    const v = make(d);
    if (v !== null && v !== last) { steps.push([d, v]); last = v; }
  }
  return steps.length ? mark(ctx, now, steps) : now;
}
export function mark(ctx, now, steps) {
  const n = ctx.later.push(steps) - 1;
  return `<!--${n}-->${now}<!--/${n}-->`;
}
export const flat = (ctx, day, more = {}) => ({ ...ctx, ...more, flat: true, day });

// ::: when … ::: else …
function when(ctx, node, draw) {
  // "when naechster brunch": the next service is one of this kind. Inside, {{eintrag}} is that service. It changes when the service is over.
  // "when naechster anders": a special one that is no Sunday like the others, at another hour or place.
  if (/^naechster\b/.test(node.arg)) return nextIs(ctx, node.arg.split(' ')[1], (c) => draw(c, node.body), () => (node.other ? draw(flat(ctx, ctx.day), node.other) : ''));
  // "when eintrag-offen", inside "each besondere_gottesdienste": nobody has said yet whether there is a service at the usual hour as well.
  if (node.arg === 'eintrag-offen') return ctx.entry?.ungewiss ? draw(ctx, node.body) : node.other ? draw(ctx, node.other) : '';
  const [name, arg] = [node.name === 'slot' ? 'slot' : node.arg.split(' ')[0], node.arg.split(' ')[1]];
  const yes = () => draw(ctx, node.body);
  const no = () => (node.other ? draw(ctx, node.other) : '');
  const holds = (day) => ctx.stateOf(day).holds(name, arg);
  if (ctx.flat) return holds(ctx.day) ? yes() : no();
  let last = holds(ctx.day);
  const html = {};
  const get = (b) => (html[b] ??= b ? yes() : no());
  const steps = [];
  for (const d of ctx.changeDays) {
    const b = holds(d);
    if (b !== last) { steps.push([d, get(b)]); last = b; }
  }
  const now = get(holds(ctx.day));
  return steps.length ? mark(ctx, now, steps) : now;
}

function each(ctx, node, draw) {
  const [path, only] = node.arg.split(' ');
  const list = path.split('.').reduce((o, k) => o[k], ctx.facts);
  // "each ausfaelle spaeter": only those the band at the top does not name yet.
  const named = (day, d) => only === 'spaeter' && [ctx.stateOf(day).offNear, ctx.stateOf(day).offNext].includes(d);
  return coming(list, ctx.day).map((entry) => {
    const until = typeof entry === 'string' ? entry : entry.datum;
    return later(ctx, (day) => (until >= day && !named(day, until) ? draw(flat(ctx, day, { entry }), node.body) : ''));
  }).join('');
}

function slot(ctx, node, draw) {
  const o = ctx.facts.offen[node.arg];
  if (!o) throw new BuildError(`content/${ctx.file}: Bei "offen" in facts.json gibt es keinen Eintrag "${node.arg}".`);
  const text = ctx.lang === 'en' ? o.text_en : o.text;
  if (text) return draw({ ...ctx, numbers: true }, parse(text, `offen.${node.arg}`));
  return node.other ? draw(ctx, node.other) : '';
}

export function open(ctx, node, draw) {
  if (node.name === 'when') return when(ctx, node, draw);
  if (node.name === 'each') return each(ctx, node, draw);
  return slot(ctx, node, draw);
}

// Lines of a paragraph. Neighbouring lines of text break, a "when" between them runs on.
const isLinkLine = (s) => LINK_LINE.test(s) || /^\{\{(kontakte\.\w+|gemeinde\.telefon)\}\}$/.test(s) || s.replace(NUMBER, '') === '';

export function paragraph(ctx, node, { cls = '', broken = false } = {}) {
  const out = [];
  let run = '';
  const c = (k) => { const s = [cls, k].filter(Boolean).join(' '); return s ? ` class="${s}"` : ''; };
  // A short invitation behind a colon at the very end stays in one piece: "Komm, wie du bist."
  const flush = (k = '') => { if (run) out.push(`<p${c(k)}>${run.replace(/(?<=: )[^<>:]{4,24}[.!]$/, '<span class="nw">$&</span>')}</p>`); run = ''; };
  let lastText = false;
  node.parts.forEach((part, i) => {
    if (typeof part === 'string') {
      const alone = isLinkLine(part) && typeof node.parts[i - 1] !== 'object';
      if (alone) { flush(); out.push(`<p${c('kh3-go')}>${inline(ctx, part)}</p>`); lastText = false; return; }
      const bold = /^\*\*([^*]+[^.?!:*])\*\*$/.exec(part);
      if (bold) { flush(); lastText = false; out.push(`<p${c('kh3-name')}>${inline(ctx, tieName(bold[1]))}</p>`); return; }
      const html = inline(ctx, part);
      if (!html) return;
      run += run ? (lastText || broken ? '<br>\n' : ' ') + html : html;
      lastText = true;
    } else {
      const words = (c2, nodes) => nodes.map((n) => {
        if (n.t === 'p') return n.parts.map((x) => (typeof x === 'string' ? inline(c2, x) : open(c2, x, words))).join(' ');
        if (n.t === 'box') return open(c2, n, words);
        throw new BuildError(`content/${ctx.file}: In facts.json, offen.${part.arg}, stehen nur Sätze, keine Liste und keine Überschrift.`);
      }).join(' ');
      const lead = run ? (broken ? '<br>\n' : ' ') : '';
      run += open(ctx, part, (c2, nodes) => { const s = words(c2, nodes); return s && lead + s; });
      lastText = false;
    }
  });
  flush();
  return out.join('\n');
}

export function fact(ctx, node, cls = 'kh3-fact') {
  const draw = (c) => {
    c.empty = false;
    const s = inline(c, node.text).replace(/[\wäöü]+-Gottesdienst/g, '<span class="nw">$&</span>');
    return { s, empty: c.empty };
  };
  const line = (c) => { const { s } = draw(c); return s ? `<p class="${cls}">${s}</p>` : ''; };
  const dynamic = [...node.text.matchAll(PLACEHOLDER)].some(([, p]) => p && DYNAMIC.test(p));
  if (!dynamic || ctx.flat) return line(ctx);
  return later(ctx, (day) => {
    const c = flat(ctx, day);
    const { s, empty } = draw(c);
    return empty ? null : s && `<p class="${cls}">${s}</p>`;
  });
}

export function list(ctx, node) {
  const tag = node.ordered ? 'ol' : 'ul';
  return `<${tag}>${node.items.map((x) => `<li${LINK_LINE.test(x) ? ' class="kh3-go"' : ''}>${inline(ctx, x)}</li>`).join('')}</${tag}>`;
}

export function table(ctx, node) {
  const [first, ...rest] = node.head;
  const cell = (x) => inline(ctx, x);
  return `<table class="kh3-prices"><thead><tr><th scope="col">${cell(first)}</th>${rest.map((x) => `<th scope="col">${cell(x).replace(/\u00a0(?=\d{4})/g, ' ').replace(/\b(bis|ab) (?=\d)/g, `$1${NB}`)}</th>`).join('')}</tr></thead>
<tbody>${node.rows.map(([a, ...b]) => `<tr><th scope="row">${cell(a)}</th>${b.map((x) => `<td>${cell(x)}</td>`).join('')}</tr>`).join('\n')}</tbody></table>`;
}

export function account(ctx, name) {
  const k = ctx.facts.konten[name];
  const w = ctx.words;
  const parts = k.iban.split(' ');
  const row = (a, b) => `<div><dt>${a}</dt><dd>${esc(b).replace(/Berlin-Pankow/, '<span class="nw">$&</span>')}</dd></div>`;
  return `<div class="kh3-account" data-iban="${k.iban.replace(/ /g, '')}">
<p class="kh3-fact">${esc(k.zweck)}</p>
<p class="iban"><span>${parts.slice(0, 3).join(NB)}</span> <span>${parts.slice(3).join(NB)}</span></p>
<p class="kh3-copy" hidden><button type="button" data-done="${attr(w['konto-kopiert'])}" data-fail="${attr(w['konto-kopieren-geht-nicht'])}">${w['konto-kopieren']}</button><span role="status"></span></p>
<dl>${row(w['konto-inhaber'], k.inhaber)}${row('BIC', ctx.facts.konten.bic)}${row(w['konto-bank'], ctx.facts.konten.bank)}</dl>
</div>`;
}

// How broad a photo is shown, for the browser that chooses a file: [window, width, frame], the frame as width by height. Without a frame it is
// the photo's own, 5:4 or 4:5. What the frame cuts off is loaded too: a photo of 4:3 that lies in an upright frame is shown 1.67 times as broad as the
// frame, and one that comes closer ({näher 1.3}) as much broader. So the browser is told the width of the whole photo, not of its frame.
const HALF = [['(min-width:90em)', '660px'], ['(min-width:44em)', '46vw']];
const PHONE = 'calc(100vw - 48px)';
const own = (ratio) => (ratio > 1 ? 1.25 : 0.8);
const square = (ratio) => Math.max(1, own(ratio));
const lower = (ratio) => (ratio > 1 ? 1.5 : 1.25);
const WIDE = [[...HALF[0], 1.5], ['(min-width:64em)', '46vw', 1.5], [...HALF[1], 1.25]];
export const SIZES = {
  figure: [[...HALF[0], square], ['(min-width:64em)', '46vw', square], ['(min-width:44em)', 'calc(100vw - 96px)', (ratio) => (ratio > 1 ? 1.5 : 1.25)], ['', PHONE]], // in a text
  head: [...WIDE, ['', PHONE, 1.25]], // of a page, and below a question
  step: [[...HALF[0], lower], ['(min-width:64em)', '46vw', lower], HALF[1], ['', PHONE]],
  one: [[...HALF[0], 1.25], [...HALF[1], 1.25], ['', PHONE]], // the only photo of a Sunday
  three: [['(min-width:90em)', '432px'], ['(min-width:44em)', '31vw'], ['', PHONE]],
  row: [['(min-width:44em)', '30vw', 0.8], ['', '288px', 0.8]],
  services: [['(min-width:64em)', '528px', 0.8], ['(min-width:44em)', '46vw', 0.8], ['', PHONE, 0.8]],
  // It fills the right half of the window from the header to its caption: at a common window it is a little broader than high.
  room: [['(min-width:44em) and (min-aspect-ratio:1/1)', (ratio) => `max(50vw,${Math.round(100 * ratio)}vh - ${Math.round(260 * ratio)}px)`], ['(min-width:44em)', '60vw'], ['', PHONE]],
};
// A phone with three pixels a point takes a smaller file than it could show: 2.2 pixels a point, more nobody sees there on a phone photo.
const SHARP = 2.2 / 3; // a photo of 4:3 as a phone takes it, 342 px broad in its frame of 5:4, is served by the file with 816 pixels
function sizesOf(sizes, ratio, near = 1) {
  const times = (width, k) => (k === 1 ? width : width.replace(/[\d.]+(?=vw|px|rem)/g, (n) => String(Math.round(n * k * 10) / 10)));
  return sizes.map(([media, width, frame = own]) => {
    const f = typeof frame === 'function' ? frame(ratio) : frame;
    const cut = Math.max(1, ratio / f) * near;
    const k = cut < 1.02 ? 1 : cut;
    const show = typeof width === 'function' ? width(ratio) : times(width, k);
    if (media) return `${media} ${show}`;
    const broad = width === PHONE ? 342 : parseFloat(width);
    return `(max-width:30em) and (min-resolution:2.5dppx) ${Math.round(broad * k * SHARP)}px, ${show}`;
  }).join(', ');
}

// The photo decides its frame: lying 5:4 or standing 4:5 (bilder.mjs). A photo from the form in admin/ comes as JPG only: no browser can
// write AVIF.
export function picture(ctx, id, alt, { sizes = SIZES.figure, first = false, cut } = {}) {
  const { avif, jpg, width, height } = ctx.photo(id) ?? { avif: [], jpg: [1088], width: 1088, height: 1360 };
  const src = (w, type) => ctx.asset(`images/${id}-${w}.${type}`);
  const wide = sizesOf(sizes, width / height, cut?.scale);
  const set = (type, widths) => `srcset="${widths.map((w) => `${src(w, type)} ${w}w`).join(', ')}" sizes="${wide}"`;
  const img = `<img${avif.length ? '' : ` ${set('jpg', jpg)}`} src="${src(jpg.at(-1), 'jpg')}" alt="${attr(alt)}" width="${width}" height="${height}"${cut ? ` style="--x:${cut.x}%;--y:${cut.y}%;--near:${cut.scale}"` : ''}${first ? ' fetchpriority="high"' : ' loading="lazy" fetchpriority="low" decoding="async"'}>`;
  return `<picture>${avif.length ? `<source type="image/avif" ${set('avif', avif)}>` : ''}${img}</picture>`;
}
// With what stands below it: its caption, what and when, and the remark that says an example is one.
export function photo(ctx, node, { cls = '', note, ...more } = {}) {
  const upright = ctx.photo(node.id)?.upright ?? true;
  const under = [node.caption && fact(ctx, { text: node.caption }, 'kh3-small'), note && blocks(ctx, [note])].filter(Boolean).join('\n');
  return `<figure${cls && ` class="${cls}"`}><div class="pane${upright ? ' upright' : ''}">${picture(ctx, node.id, node.alt, { ...more, cut: node.cut })}</div>${under ? `\n<figcaption>${under}</figcaption>` : ''}</figure>`;
}

// Rows between hairlines: each begins with ###, what follows belongs to it.
export function rows(ctx, nodes, kind = '') {
  // "rows days": the day as a large numeral, month and year raised behind it, as the day stands behind a word everywhere else.
  const figures = (html) => (kind === 'days' ? html.replace(/(<time[^>]*>)(\d+\.?)([ \u00a0])([^<]+)/, (_, open0, day, gap, rest) => `${open0}<span class="day">${day}</span>${gap}<span class="tag">${rest.replace(/\u00a0/g, ' ')}</span>`) : html);
  const items = (c, list0) => {
    const out = [];
    let item = null;
    const close = () => {
      if (!item) return;
      const body = (kind === 'large' ? verbatim : blocks)(c, item.rest);
      out.push(`<li><h3>${figures(inline({ ...c, timeTags: true }, tie(item.head.text)))}</h3>${body ? `<div class="text">${body}</div>` : ''}</li>`);
      item = null;
    };
    for (const n of list0) {
      if (n.t === 'h') {
        close();
        item = { head: n, rest: [] };
      } else if (isRowLevel(c, n)) {
        close();
        out.push(open(c, n, items));
      } else if (item) item.rest.push(n);
    }
    close();
    return out.join('\n');
  };
  return `<ul class="kh3-rows${kind && ` kh3-rows--${kind}`}">${items(ctx, nodes)}</ul>`;
}
// "each", or a "when" or a filled "slot" that brings rows of its own.
const isRowLevel = (ctx, n) => n.t === 'box' && (n.name === 'each'
  || (n.name === 'when' && contains([n], (x) => x.t === 'h'))
  || (n.name === 'slot' && /^###/.test((ctx.lang === 'en' ? ctx.facts.offen[n.arg].text_en : ctx.facts.offen[n.arg].text) ?? '')));

// The parts between "::: name" and ":::".
export function blocks(ctx, nodes, opts = {}) {
  return nodes.map((n) => {
    switch (n.t) {
      case 'p': {
        // A line of its own in *…* is spoken: the When of a group.
        const voice = n.parts.length === 1 && typeof n.parts[0] === 'string' && /^\*([^*]+)\*$/.exec(n.parts[0]);
        return voice ? `<p class="kh3-voice">${inline(ctx, voice[1])}</p>` : paragraph(ctx, n, opts);
      }
      case 'fact': return fact(ctx, n);
      case 'list': return list(ctx, n);
      case 'table': return table(ctx, n);
      case 'h': return `<h${n.level}${n.id ? ` id="${n.id}"` : ''}>${inline(ctx, tie(n.text))}</h${n.level}>`;
      case 'include': return ctx.include(ctx, n.name);
      case 'img': return photo(ctx, n, { cls: 'kh3-figure', sizes: SIZES.figure });
      case 'box': return box(ctx, n, opts);
      default: throw new BuildError(`content/${ctx.file}: Mit einem Teil dieser Datei ist nichts anzufangen (${n.t}).`);
    }
  }).filter(Boolean).join('\n');
}

function box(ctx, n, opts) {
  switch (n.name) {
    case 'when': case 'each': case 'slot': return open(ctx, n, (c, list0) => blocks(c, list0, opts));
    case 'contact': return `<div class="kh3-reach${n.arg && ` kh3-reach--${n.arg}`}">${blocks(ctx, n.body)}</div>`;
    case 'rows': return rows(ctx, n.body, n.arg);
    case 'steps': { const { before, items, note, after } = readSteps(ctx, n.body); return [blocks(ctx, before), steps(ctx, items, { large: true, note }), after.length && `<div class="kh3-steps-end">${blocks(ctx, after)}</div>`].filter(Boolean).join('\n'); }
    case 'answers': return answers(ctx, n.body);
    case 'large': return `<div class="kh3-large field kh3-light--rose">${opts.head ? `${opts.head}\n` : ''}<p>${inline(ctx, inParts(largeWords(ctx, n)))}</p></div>`;
    case 'jump': return `<nav class="kh3-jump" aria-label="${attr(ctx.words.sprungliste)}">${list(ctx, n.body[0])}</nav>`;
    case 'account': return account(ctx, n.arg);
    case 'button': { const [a, ...rest] = n.body[0].parts; return `<div class="kh3-button"><p>${inline(ctx, a)}</p><p class="kh3-small">${inline(ctx, rest.join(' '))}</p></div>`; }
    case 'next-step': return nextStep(ctx, n.body);
    case 'also-asked': return `<div class="kh3-also"><p class="kh3-label">${ctx.words['auch-gefragt']}</p>${list(ctx, n.body[0])}</div>`;
    case 'verbatim': return `<div class="kh3-verbatim">${verbatim(ctx, n.body)}</div>`;
    case 'photo-note': return `<p class="kh3-photo-note">${n.body.map((p) => p.parts.map((x) => inline(ctx, x)).join(' ')).join(' ')}</p>`;
    case 'lang': return `<div lang="${n.arg}">${blocks(ctx, n.body)}</div>`;
    default: throw new BuildError(`content/${ctx.file}: "::: ${n.name}" gibt es nicht. Alle Bausteine stehen in content/FORMAT.txt.`);
  }
}

// The one large sentence of a page. Longer than this it fills the window of a phone and is no single thought any more.
export const LARGE = 140;
function largeWords(ctx, n) {
  const s = n.body.flatMap((p) => p.parts).join(' ');
  const long = plain(ctx, s).replace(/\*/g, '').length;
  if (long > LARGE) throw new BuildError(`content/${ctx.file}: Der große Satz "${s.slice(0, 40)}…" ist zu lang: ${long} Zeichen, Platz ist für ${LARGE}.`);
  return s;
}
// One short sentence stands large, a longer one in the size of the text.
function nextStep(ctx, body) {
  const [head, ...rest] = body;
  const first = head.t === 'p' ? head.parts[0] : '';
  const long = first.length > 110;
  const spoken = first && !long ? [{ ...head, parts: [tie(first), ...head.parts.slice(1)] }, ...rest] : body;
  return `<div class="kh3-next${long ? ' kh3-next--long' : ''}">${blocks(ctx, spoken)}</div>`;
}

// The church's own words. A line all in italics or all in bold is spoken large.
export function verbatim(ctx, nodes) {
  return nodes.map((n) => {
    const only = n.t === 'p' && n.parts.length === 1 ? n.parts[0] : '';
    const voice = /^\*([^*].*[^*])\*$/.exec(only);
    const big = /^\*\*([^*]+)\*\*$/.exec(only);
    if (voice) return `<p class="kh3-voice">${inline(ctx, inParts(voice[1]))}</p>`;
    if (big) return `<p class="kh3-big">${inline(ctx, big[1])}</p>`;
    return blocks(ctx, [n]);
  }).join('\n');
}
