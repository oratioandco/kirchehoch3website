// The frame around every page: head, header, menu, letterhead, notice, foot.

import { contains, tableOf, LINK_LINE } from './parse.mjs';
import { SIZES, attr, blocks, flat, inline, inlineText, later, link, list, open, paragraph, photo, rows, tie, tieLong, verbatim, formatDate } from './render.mjs';
import { NEXT, comingLine, invitation, onNext, wayTo } from './naechster.mjs';
import { em } from './breite.mjs';
import { pull, withDay } from './hoch.mjs';
import { answer, isAnswered, readSteps, steps } from './steps.mjs';
import { BuildError } from './error.mjs';

const isBox = (name) => (n) => n.t === 'box' && n.name === name;
const isSection = (n) => n.t === 'h' && n.level === 2;
const isClosing = (n) => isBox('next-step')(n) || isBox('also-asked')(n);
const isLogic = (n) => n.t === 'box' && ['when', 'slot', 'each'].includes(n.name);

export const LOGO = '<svg viewBox="0 0 305 243" aria-hidden="true"><use href="#kh3-zeichen"/></svg>';

/* ---- header, menu, foot -------------------------------------------------- */

// In a list of pages the one you are on is marked.
const marked = (ctx, html) => html.replaceAll(`<a href="${ctx.url(ctx.meta.path)}"`, '$& aria-current="page"');
const otherLanguage = (ctx, words) => {
  const other = ctx.lang === 'en' ? 'de' : 'en';
  const pairs = ctx.pairs && ` data-pairs="${attr(JSON.stringify(ctx.pairs))}"`;
  return link(ctx, ctx.meta.switch, words, ` lang="${other}" hreflang="${other}"${pairs || ''}`);
};

export function header(ctx) {
  const k = tableOf(ctx.frame.kopf);
  const item = (key, cls = '') => {
    const { words, target } = k[key];
    const path = target.replace(/#.*/, '');
    const here = path && path === ctx.meta.path ? ' aria-current="page"' : path && path === ctx.meta.area ? ' aria-current="true"' : '';
    return link(ctx, target, words, `${cls ? ` class="${cls}"` : ''}${here}`);
  };
  return `<a class="kh3-skip" href="#inhalt">${k.sprungmarke.words}</a>
${notice(ctx)}
<header class="kh3-bar"><nav aria-label="${attr(k['navigation-name'].words)}">
<div>${otherLanguage(ctx, k.sprache.words)}
${['wort-1', 'wort-2', 'wort-3'].map((x) => item(x, 'wide')).join('\n')}</div>
<a class="logo" href="${ctx.url('/')}" aria-label="${attr(k.logo.words)}"${ctx.meta.path === '/' ? ' aria-current="page"' : ''}>${LOGO}</a>
<div>${['wort-4', 'wort-5'].map((x) => item(x, 'wide')).join('\n')}
<a class="menu" href="#seiten">${k.menue.words}</a></div>
</nav></header>`;
}

// The next service, in the opening and at the foot of the menu.
const coming = (ctx) => comingLine(ctx, (day) => [...noticeLines(ctx, day).second.matchAll(/<p[^>]*>(.*?)<\/p>/g)].map((m) => m[1]).join(', '), (day) => targetOf(ctx, day));

export function sheet(ctx) {
  const k = tableOf(ctx.frame.kopf);
  const lists = ctx.frame.menue.filter((n) => n.t === 'list');
  return `<dialog class="kh3-sheet" id="menue" aria-label="${attr(k['menue-name'].words)}">
<div class="top">${otherLanguage(ctx, k.sprache.words)}<a class="logo" href="${ctx.url('/')}" aria-label="${attr(k.logo.words)}">${LOGO}</a><button type="button">${k['menue-zu'].words}</button></div>
<nav aria-label="${attr(k['menue-name'].words)}"><div class="big">${marked(ctx, list(ctx, lists[0]))}</div>
<div class="small">${lists.slice(1).map((l) => marked(ctx, list(ctx, l))).join('')}</div></nav>
<div class="kh3-coming">${coming(ctx)}</div>
</dialog>`;
}

export function pageList(ctx, h = 'h3') {
  const nodes = ctx.frame.fuss;
  const from = nodes.findIndex((n) => n.id === 'seiten');
  const items = nodes.slice(from + 1).filter((n) => !(n.t === 'p' && n.parts[0].startsWith('©')));
  const groups = [];
  for (const n of items) {
    if (n.t === 'p') groups.push(`<div><${h}>${inline(ctx, n.parts[0].replace(/\*\*/g, ''))}</${h}>`);
    else if (groups.length) groups[groups.length - 1] += `${marked(ctx, list(ctx, n))}</div>`;
    else groups.push(`<div class="one">${marked(ctx, list(ctx, n))}</div>`);
  }
  return `<nav class="kh3-pages" id="seiten" aria-label="${attr(inlineText(inline(ctx, nodes[from].text)))}">${groups.join('\n')}</nav>`;
}

const onlyLinks = (nodes) => nodes.every((n) => n.t === 'p' && n.parts.every((x) => typeof x === 'string' && LINK_LINE.test(x)));
export function foot(ctx) {
  const nodes = ctx.frame.fuss;
  const [name, ...rest] = nodes[0].parts;
  const until = nodes.findIndex((n) => n.id === 'seiten');
  const cols = [];
  for (const n of nodes.slice(1, until)) {
    if (n.t === 'fact') cols.push({ label: n.text, body: [] }); else cols.at(-1).body.push(n);
  }
  const copyright = nodes.find((n) => n.t === 'p' && typeof n.parts[0] === 'string' && n.parts[0].startsWith('©'));
  const line = (n) => paragraph(ctx, n, { broken: true });
  return `<footer class="kh3-foot"${ctx.meta.path === '/' ? ' id="contact"' : ''}><div class="in">
<div class="ways"><div class="sign"><h2><img src="${ctx.asset('images/logo-hell.svg')}" alt="Logo: ${attr(name.replace(/\*\*/g, ''))}" width="96" height="95" loading="lazy"></h2>
<p class="who">${rest.map((x) => inline(ctx, x)).join(' ')}</p></div>
${cols.map((c) => `<div${onlyLinks(c.body) ? ' class="links"' : ''}><h3>${c.label}</h3>${c.body.map(line).join('\n')}</div>`).join('\n')}${ctx.draft ? `\n<p class="draft">${inline(ctx, ctx.frame.entwurf[0].parts[0])}</p>` : ''}</div>
${ctx.meta.path === '/404.html' ? '' : pageList(ctx)}
<p class="copyright">${copyright.parts[0].split(' · ').map((x) => `<span>${inline(ctx, x)}</span>`).join(' ')}</p>
</div></footer>`;
}

/* ---- letterhead and notice ------------------------------------------------ */

function letterhead(ctx) {
  const kind = ctx.meta.letterhead;
  if (kind === 'none') return '';
  const nodes = ctx.frame.briefkopf;
  const from = nodes.findIndex((n) => n.t === 'p' && n.parts[0] === `${kind === 'legal' ? 'full' : kind}:`);
  const to = nodes.findIndex((n, i) => i > from && n.t === 'p' && /^\w+:$/.test(n.parts[0]));
  // On a phone the first sentence, the name, steps back: the sign above and the first sentence of the page say it. A legal page keeps it.
  // Where the name stands alone, on the pages for a hard moment, its longer part steps back for large type on a phone.
  const words = blocks(ctx, nodes.slice(from + 1, to < 0 ? undefined : to));
  const parted = { full: [/^<p>(.*?<br>\n)/, '<p><span class="who">$1</span>'], name: [/^<p>([^,<]+)(,.*)<\/p>$/s, '<p>$1<span class="long">$2</span></p>'] }[kind];
  return `<div class="kh3-letterhead">${parted ? words.replace(...parted) : words}</div>`;
}

// Where the band and the first line of the opening lead to.
export const targetOf = (ctx, day) => {
  const { after, notice: what } = ctx.stateOf(day);
  return wayTo(ctx, what === 'anders' ? 'special' : !after ? 'usual' : after.brunch ? 'brunch' : 'special');
};
// The band says that a Sunday is cancelled, or that one is at another hour or place: in _rahmen the box "when ausfall" and the box "when anders".
export const noticeLines = (ctx, day, what = 'ausfall') => {
  const node = ctx.frame.hinweis.find((n) => isBox('when')(n) && n.arg === what);
  const c = flat(ctx, day);
  return { first: blocks(c, node.body.slice(0, 1)), second: blocks(c, node.body.slice(1)) };
};
function notice(ctx) {
  if (!ctx.meta.notice) return '';
  return later(ctx, (day) => {
    const what = ctx.stateOf(day).notice;
    if (!what) return '';
    const { first, second } = noticeLines(ctx, day, what);
    const target = targetOf(ctx, day);
    const [tag, href] = target === ctx.meta.path ? ['div', ''] : ['a', ` href="${ctx.url(target)}"`];
    // Underlined is the line that names where the link leads.
    const lines = `${first}\n${href ? second.replace('class="kh3-fact"', 'class="kh3-fact to"') : second}`;
    return `<aside class="kh3-notice"><${tag}${href}>${lines.replace(/<(\/?)p\b/g, '<$1span')}</${tag}></aside>`;
  });
}

/* ---- the body of an inner page -------------------------------------------- */

// The headline and the line below it: the voice that asks (*in asterisks*) or a fact.
function headline(ctx, node, second, onLight) {
  const voice = second?.t === 'p' && second.parts.length === 1 && /^\*([^*]+)\*$/.exec(second.parts[0]);
  const under = voice ? `<p class="kh3-voice"${pull(voice[1], 'italic')}>${inline(ctx, tie(voice[1]))}</p>` : second?.t === 'fact' ? `<p class="kh3-fact">${inline(ctx, second.text)}</p>` : '';
  const h1 = onLight || node.up ? withDay(ctx, node, { tag: 'h1', cls: 'hoch--title' }) : `<h1${pull(node.text, 'upright')}>${inline(ctx, tie(node.text))}</h1>`;
  return [h1, under];
}

// Is a section answered in two or three lines? Counted in the file, so it does not depend on the day.
const words = (nodes) => nodes.reduce((sum, n) => sum + (typeof n === 'string' ? n.replace(/\]\([^)]*\)/g, '').length
  : n.t === 'p' ? words(n.parts) : isLogic(n) ? Math.max(words(n.body), words(n.other ?? [])) : Infinity), 0);
const isShort = ({ body }) => words(body) <= 300;

// Sections begin at ##. What closes the page (next step, neighbours, date) stands together at the end.
// Short sections that follow each other share one block, as rows between hairlines. On a legal page all of them do: there a heading
// must not grow with the length of what stands below it.
function sections(ctx, nodes, closing) {
  const isRow = (s) => ctx.meta.letterhead === 'legal' || (isShort(s) && !isAnswered(s.body) && !s.body.some(isBox('sign')));
  const out = [];
  let current = null;
  let last = [];
  let short = [];
  const row = (s) => `<section id="${s.head.id}">\n<h2>${inline(ctx, tie(s.head.text))}</h2>\n<div class="body">${blocks(ctx, s.body)}</div>\n</section>`;
  const endShort = (below = '') => {
    if (short.length === 1) out.push(section(ctx, short[0]));
    if (short.length > 1) out.push(`<div class="kh3-short"><div class="in">${short.map(row).join('\n')}${below && `\n${below}`}</div></div>`);
    short = [];
  };
  const end = (next, below) => {
    if (current && isRow(current)) short.push(current);
    else if (current) { endShort(); out.push(section(ctx, current)); }
    current = null;
    if (!next || last.length) endShort(below);
    if (last.length) out.push(`<div class="kh3-closing"><div class="in">${last.join('\n')}</div></div>`);
    last = [];
  };
  for (const n of nodes) {
    const page = isLogic(n) && contains([n], isSection);
    if (isSection(n)) { end(true); current = { head: n, body: [] }; } else if (page) {
      end();
      out.push(open(ctx, n, (c, l) => sections(c, l)));
    } else if (isClosing(n) || (isLogic(n) && contains([n], isClosing)) || last.length) {
      last.push(blocks(ctx, [n]));
    } else current.body.push(n);
  }
  // The date alone needs no part of its own below a list of short sections: it is the last line there.
  const below = closing && !last.length && current && isRow(current) && short.length ? closing : '';
  if (closing && !below) last.push(closing);
  end(false, below);
  return out.filter(Boolean).join('\n');
}

const isWide = (n) => isBox('steps')(n) || isBox('large')(n);

// "content" here and "text" in the rows are no styles. The reading view of a browser goes by such names: without them it takes a section
// with several links for a menu and leaves it out. For the same reason no block is called "contact".
function section(ctx, { head, body }) {
  if (body.some(isBox('sign'))) return horizon(ctx, { head, body });
  if (body.some(isBox('row'))) return photoRow(ctx, { head, body });
  if (isAnswered(body)) return `<section class="kh3-section kh3-section--answer" id="${head.id}"><div class="in content">\n${answer(ctx, `<h2>${inline(ctx, tie(head.text))}</h2>`, body, { lit: ctx.lit === head })}\n</div></section>`;
  const figure = body.filter((n) => n.t === 'img');
  const note = figure.length ? body.find(isBox('photo-note')) : undefined;
  const rest = body.filter((n) => n.t !== 'img' && n !== note);
  const h2 = head.up ? withDay(ctx, head) : head.text ? `<h2>${inline(ctx, tie(head.text))}</h2>` : '<div></div>';
  const pictures = figure.length ? `\n<div class="kh3-figures${figure.length > 1 ? ' several' : ''}">${figure.map((n) => photo(ctx, n, { cls: 'kh3-figure', sizes: SIZES.figure, note: figure.length > 1 ? undefined : note })).join('\n')}${figure.length > 1 && note ? `\n${blocks(ctx, [note])}` : ''}</div>` : '';
  // What happens at the same time, and one sentence said large, take the whole width. What stands behind them stands below.
  const at = rest.findIndex(isWide);
  if (at < 0) return `<section class="kh3-section"${head.id ? ` id="${head.id}"` : ''}><div class="in content">\n${h2}\n<div class="body">${blocks(ctx, rest)}</div>${pictures}\n</div></section>`;
  const last = rest.findLastIndex(isWide);
  const [before, wide, after] = [rest.slice(0, at), rest.slice(at, last + 1), rest.slice(last + 1)];
  // A heading with nothing below it but that sentence goes with it into the light.
  const joined = !before.length && !head.up && isBox('large')(wide[0]);
  return `<section class="kh3-section kh3-section--wide" id="${head.id}">${joined ? '' : `<div class="in content">
${h2}${before.length ? `\n<div class="body">${blocks(ctx, before)}</div>` : ''}
</div>`}
${joined ? [blocks(ctx, wide.slice(0, 1), { head: h2 }), blocks(ctx, wide.slice(1))].filter(Boolean).join('\n') : blocks(ctx, wide)}${after.length || figure.length || !isBox('large')(rest[last]) ? `
<div class="in content${figure.length ? ' has-photo' : ''}">
<div class="body">${blocks(ctx, after)}</div>${pictures}
</div>` : ''}</section>`;
}

// Block: row (kh3-row), "::: row": three to six photos of people in frames of one shape, over the whole window and cut at both edges. js/scroll.js
// lets them pass while the section does; on a phone a thumb moves them. With fewer than three photos the whole section is left out.
const [ROW_LEAST, ROW_MOST] = [3, 6];
function photoRow(ctx, { head, body }) {
  const box = body.find(isBox('row'));
  const photos = box.body.filter((n) => n.t === 'img');
  if (photos.length > ROW_MOST) throw new BuildError(`content/${ctx.file}: In "::: row" stehen ${photos.length} Fotos. Mehr als ${ROW_MOST} sind zu viele, eine Reihe hat drei bis sechs.`);
  if (photos.length < ROW_LEAST) return '';
  const rest = [...body.filter((n) => n !== box), ...box.body.filter((n) => n.t !== 'img')];
  const frame = (n) => photo(ctx, n, { sizes: SIZES.row }).replace('class="pane"', 'class="pane upright"');
  return `<section class="kh3-row" id="${head.id}">
<div class="in">${withDay(ctx, large(ctx, head), { cls: 'hoch--big' })}</div>
<div class="scroller" role="group" tabindex="0" aria-label="${attr(inlineText(inline(ctx, head.text)).replace(/[.!]$/, ''))}"><ul>
${photos.map((n) => `<li>${frame(n)}</li>`).join('\n')}
</ul></div>${rest.length ? `\n<div class="in">${blocks(ctx, rest)}</div>` : ''}
</section>`;
}

// The head of a page that has the light: the word of the page across its line, its When raised behind it, and the light that goes up from the
// lower left corner. The light ends where the photo of the page begins, beside the words. ::: plate mint, both or rose says how far the light
// has gone up, and holds the one fact of the page.
const LIGHT = ['mint', 'both', 'rose'];
const lightOf = (ctx, box, what) => {
  if (box.arg && !LIGHT.includes(box.arg)) throw new BuildError(`content/${ctx.file}: Hinter "::: ${what}" steht mint, both oder rose.`);
  return box.arg || 'both';
};
const besideWords = (n) => n.t === 'img' || isBox('photo-note')(n) || isBox('plate')(n);
// The one fact of the page is a line with something from facts.json in it. On a phone with a photo it alone stays above the photo (.stays).
const isFact = (n) => n.t === 'p' && n.parts.length === 1 && /^\*[^*]*\{\{[^*]*\*$/.test(n.parts[0]);
// Here the room is small: a line in the voice that says, and small ones below it. The form says the same numbers (admin/js/text.mjs).
const PLATE = { voice: 32, small: 44 };
const fits = (ctx, s, most) => {
  const own = s.replace(/\{\{[^}]*\}\}|\*/g, '');
  if (own.length > most) throw new BuildError(`content/${ctx.file}: "${own}" ist zu lang. Neben der großen Überschrift hat die Zeile höchstens ${most} Zeichen.`);
};
const plate = (ctx, nodes) => nodes.map((n) => {
  if (n.t === 'fact') fits(ctx, n.text, PLATE.small);
  for (const s of n.t === 'p' ? n.parts : []) if (typeof s === 'string') fits(ctx, s.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1'), /^\*[^*]+\*$/.test(s) ? PLATE.voice : PLATE.small);
  const html = verbatim(ctx, [n]);
  return isFact(n) ? html.replace('class="kh3-voice"', 'class="kh3-voice stays"') : html;
}).join('\n');

const isPages = (n) => n.t === 'include' && n.name === 'seiten';

export function innerPage(ctx, nodes) {
  const [h1, ...after] = nodes;
  const cut = after.findIndex((n) => isSection(n) || isClosing(n) || (isLogic(n) && contains([n], (x) => isSection(x) || isClosing(x))));
  const all = cut < 0 ? after : after.slice(0, cut);
  const rest = cut < 0 ? [] : after.slice(cut);
  const box = all.find(isBox('plate'));
  const img = all.find((n) => n.t === 'img');
  const onLight = Boolean(box || img);
  const [title, under] = headline(ctx, h1, all[0], onLight);
  const top = (under ? all.slice(1) : all).filter((n) => !besideWords(n));
  const { stand: since } = ctx;
  // Light instead of a photo that is not there: on a page that invites, the first question answered in one word stands on it. One is enough.
  const bodyOf = (i) => { const end = rest.findIndex((n, j) => j > i && isSection(n)); return rest.slice(i + 1, end < 0 ? undefined : end); };
  const asked = ctx.invites ? rest.findIndex((n, i) => isSection(n) && isAnswered(bodyOf(i))) : -1;
  if (asked >= 0 && !bodyOf(asked).some((n) => n.t === 'img')) ctx.lit = rest[asked];
  const stand = ctx.meta.show_date
    ? `<p class="kh3-stand">${ctx.words.stand.replace('{{seite.stand}}', `<time datetime="${since}">${inline(ctx, formatDate(since, ctx.lang))}</time>`)}</p>` : '';
  const jump = top.find((n) => isBox('jump')(n) || (isLogic(n) && contains([n], isBox('jump'))));
  // Beside a photo the question comes first. Without one the fact stands below the name, and the question right above its answer.
  const facts = [`<div>${under}</div>`, box && `<div class="fact">${plate(ctx, box.body)}</div>`].filter(Boolean);
  const asks = !img && facts.length > 1 && under.startsWith('<p class="kh3-voice"');
  if (asks) facts.reverse();
  const head = onLight ? `<div class="kh3-head kh3-head--light kh3-light--${box ? lightOf(ctx, box, 'plate') : 'both'}${img ? ' has-photo' : ''}"><div class="field" aria-hidden="true"></div>
<div class="in">
${[letterhead(ctx), title, `<div class="facts${asks ? ' asks' : ''}">${facts.join('\n')}</div>`,
    img && photo(ctx, img, { cls: 'kh3-plate', sizes: SIZES.head, first: true, note: all.find(isBox('photo-note')) }),
    `<div class="words">\n${blocks(ctx, top.filter((n) => n !== jump))}\n</div>`, jump && blocks(ctx, [jump])].filter(Boolean).join('\n')}
</div></div>`
    : `<div class="kh3-head"><div class="in">
${[letterhead(ctx), `<div class="title">${title}${under ? `\n${under}` : ''}</div>`, `<div class="words">\n${blocks(ctx, top.filter((n) => !isPages(n)))}\n</div>`, blocks(ctx, top.filter(isPages))].filter(Boolean).join('\n')}
</div></div>`;
  return `${head}
${ctx.now()}
${sections(ctx, rest, stand)}${ctx.invites ? `\n${invitation(ctx)}` : ''}`;
}

/* ---- the light with the church's sign -------------------------------------------- */

const RAYS = '<span class="rays" aria-hidden="true"><i></i><i></i><i></i></span>';
// The church's own file, whole and unchanged.
const logo = (ctx, cls = 'kh3-logo') => `<svg class="${cls}" viewBox="${ctx.logo.box}" role="img" aria-label="${attr(ctx.facts.gemeinde.name)}">${ctx.logo.path}</svg>`;

// Block: horizon (kh3-horizon), "::: sign" in a section. The heading stands on the light, the sign on the edge of the paper as in the opening,
// and what the box holds stands beside its name. js/scroll.js lets the three beams go up together, each at the angle of its line in the sign.
function horizon(ctx, { head, body }) {
  const box = body.find(isBox('sign'));
  const rest = body.filter((n) => n !== box);
  const long = inlineText(inline(ctx, head.text)).length > 40;
  return `<section class="kh3-horizon kh3-light--${lightOf(ctx, box, 'sign')}" id="${head.id}">
<div class="sky">${RAYS}<div class="in"><h2${long ? ' class="long"' : ''}>${inline(ctx, (long ? tieLong : tie)(head.text))}</h2></div></div>
<div class="ground"><div class="in">${logo(ctx)}
<div class="text">${blocks(ctx, box.body)}</div></div></div>
</section>${rest.length ? `\n${section(ctx, { head: { ...head, id: '', text: '' }, body: rest })}` : ''}`;
}

/* ---- the start page: parts, and their order ------------------------------------ */

// A heading that stands as large as its line is broad. The form says the same number (admin/js/text.mjs, roomFor).
export const HEAD = 22; // letters
const large = (ctx, head) => {
  const words = inlineText(inline(ctx, head.text)).replace(/\u00a0/g, ' ');
  if (words.length > HEAD) throw new BuildError(`content/${ctx.file}: Die Überschrift "${words}" ist zu lang. Sie steht hier sehr groß und hat mit dem Punkt höchstens ${HEAD} Zeichen.`);
  return head;
};

const PARTS = {
  // The sheet of light hangs above the ground line of the sign and is hinged at the corner where its three lines begin. Behind it lies the
  // room (the first section of the file) with its photo. js/scroll.js turns the sheet up, and it never stops half way.
  opening(ctx, { h1, name }) {
    const [, upright, italic] = /^(.*?)\s*\*(.+)\*$/.exec(h1.text) ?? [];
    if (!italic) throw new BuildError(`content/${ctx.file}: Von der großen Überschrift steht das letzte Wort zwischen zwei Sternchen, zum Beispiel "# Glaube. Liebe. *Hoffnung.*".`);
    const words = upright.split(/(?<=\.) /);
    const [first, last] = [em(upright), em(italic, 'italic')];
    const style = `--em:${Math.max(...words.map((w) => em(w)), last).toFixed(2)};--wide:${Math.max(first, last).toFixed(2)};--last:${last.toFixed(2)};--lines:${words.length + 1}`;
    return `<section class="kh3-opening" style="${style}">
<div class="sky"><div class="sheet">${RAYS}<div class="still">
<h1>${[...words, `<em>${italic}</em>`].map((x) => `<span class="line"><span>${x}</span></span>`).join(' ')}</h1></div></div><span class="trail" aria-hidden="true"></span></div>
<div class="ground">${logo(ctx, 'logo-whole')}
${coming(ctx)}
<p class="name">${name ? inline(ctx, name.text) : ''}</p></div>
</section>
${ctx.now()}`;
  },
  // The room behind the light: one large sentence and, if there is one, a photo. Each line of the sentence may break once, in its middle.
  room(ctx, { head, body }) {
    const img = body.find((n) => n.t === 'img');
    const rest = body.filter((n) => !besideWords(n));
    const bare = (x) => x.replace(/\*/g, '');
    const voice = (x) => (/^\*/.test(x) ? 'italic' : 'upright');
    const lines = head.text.split(/ (?=\*)/);
    const halves = lines.map((l) => {
      const words = bare(l).split(' ');
      const cuts = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]);
      const broad = (c) => Math.max(...c.map((x) => em(x, voice(l))));
      return cuts.sort((x, y) => broad(x) - broad(y))[0] ?? [bare(l)];
    });
    const most = (list) => Math.max(...list.map((x) => em(...x))).toFixed(2);
    const size = `--em:${most(lines.map((l) => [bare(l), voice(l)]))};--half:${most(halves.flatMap((h, i) => h.map((x) => [x, voice(lines[i])])))};--n:${halves.flat().length}`;
    const words = halves.map((h, i) => { const x = h.map((t) => `<span class="half">${inline(ctx, t)}</span>`).join(' '); return `<span class="line">${voice(lines[i]) === 'italic' ? `<em>${x}</em>` : x}</span>`; }).join(' ');
    const shape = img && (ctx.photo(img.id)?.upright === false ? 'lying' : 'upright');
    return `<section class="kh3-room ${shape ?? 'bare'}" id="${head.id}" style="${size}">
<h2>${words}</h2>${img ? `\n${photo(ctx, img, { sizes: SIZES.room, note: body.find(isBox('photo-note')) })}` : ''}${rest.length ? `\n<div class="text">${blocks(ctx, rest)}</div>` : ''}
</section>`;
  },

  band: (ctx, b) => `<div class="kh3-band kh3-band--${b.arg || 'schlicht'}"><p><span>${inline(ctx, b.body[0].parts[0])}</span></p></div>`,

  // The next Sunday: a brunch, or an ordinary one. It changes by itself (naechster.mjs). A special service is named in the opening and below
  // "Gottesdienste"; here stands what happens on a Sunday.
  sunday(ctx, boxes) {
    const read = (b) => {
      const at = b.body.findIndex((n) => n.t === 'h' && n.level === 2);
      if (at !== 0) throw new BuildError(`content/${ctx.file}: "::: sunday" beginnt mit einer Überschrift aus einem Wort, zum Beispiel "## Brunch.".`);
      return { head: b.body[0], ...readSteps(ctx, b.body.slice(1)) };
    };
    const [brunch, usual] = [boxes.find((b) => b.arg === 'brunch'), boxes.find((b) => b.arg !== 'brunch')].map((b) => b && read(b));
    const make = ({ head, before, items, note, after }) => {
      const photos = items.filter((i) => i.photo).length;
      return `<section class="kh3-sunday kh3-light--mint${photos ? ' has-photos' : ''}${photos === 1 ? ' has-one' : ''}" id="${head.id || 'sonntag'}" style="--n:${items.length}"><div class="field" aria-hidden="true"></div>
<div class="in">${withDay(ctx, { ...large(ctx, head), up: head.up || 'sonntag' }, { cls: 'hoch--big' })}
<div class="when-where">${blocks(ctx, before)}</div>
${steps(ctx, items, { note })}
<div class="below">${blocks(ctx, after)}</div>
</div></section>`;
    };
    // Which Sunday it is changes here, and everything inside for itself. So each of the two is drawn once, however often they take turns.
    const drawn = new Map();
    const draw = (which) => drawn.get(which) ?? drawn.set(which, make(which)).get(which);
    return onNext(ctx, NEXT.sonntag(ctx), (s) => draw(s?.kind === 'brunch' && brunch ? brunch : usual ?? brunch));
  },

  questions: (ctx, { head, body }) => `<section class="kh3-questions" id="${head.id}">
<h2>${inline(ctx, tie(head.text))}</h2>
${blocks(ctx, body)}
</section>`,

  services(ctx, { head, body }) {
    const img = body.find((n) => n.t === 'img');
    const words = body.filter((n) => !besideWords(n));
    const at = words.findIndex(isBox('contact'));
    const end = words.findLastIndex(isBox('contact')) + 1;
    return `<section class="kh3-services${img ? ' has-photo' : ''}" id="${head.id}"><div class="in">
${withDay(ctx, large(ctx, head), { cls: 'hoch--big' })}${img ? `\n${photo(ctx, img, { cls: 'kh3-plate', sizes: SIZES.services, note: body.find(isBox('photo-note')) })}` : ''}
<div class="words">
${verbatim(ctx, words.slice(0, at))}${end < words.length ? `\n${blocks(ctx, words.slice(end))}` : ''}</div>
<div class="where">
${blocks(ctx, words.slice(at, end))}</div>
</div></section>`;
  },
};

// The parts of the start page in the order of the file. What a section holds says how it is drawn: "::: answers" are questions, "::: contact" is
// when and where, "::: sign" is the light with the sign, and everything else is a section as on any other page. So a section can be added, moved
// or taken out, and nothing is ever left out without a word.
export function startPage(ctx, nodes) {
  const [h1, ...after] = nodes;
  const name = after[0]?.t === 'fact' ? after[0] : null;
  const parts = [];
  for (const n of name ? after.slice(1) : after) {
    if (isSection(n)) parts.push({ head: n, body: [] });
    else if (isBox('band')(n)) parts.push({ band: n });
    else if (isBox('sunday')(n)) { if (parts.at(-1)?.sunday) parts.at(-1).sunday.push(n); else parts.push({ sunday: [n] }); } else if (parts.at(-1)?.head) parts.at(-1).body.push(n);
    else throw new BuildError(`content/${ctx.file}: Hier steht etwas, das zu keiner Überschrift mit ## gehört. Setz es unter eine.`);
  }
  const draw = (p) => {
    if (p.band) return PARTS.band(ctx, p.band);
    if (p.sunday) return PARTS.sunday(ctx, p.sunday);
    const has = (name0) => p.body.some(isBox(name0));
    return has('sign') ? horizon(ctx, p) : has('answers') ? PARTS.questions(ctx, p) : has('contact') ? PARTS.services(ctx, p) : section(ctx, p);
  };
  const opening = PARTS.opening(ctx, { h1, name });
  const behind = parts[0]?.head && !parts[0].body.some((n) => isBox('sign')(n) || isBox('answers')(n) || isBox('contact')(n));
  const room = behind ? PARTS.room(ctx, parts.shift()) : '';
  return [`<div class="kh3-entrance"><div class="door">\n${opening}\n${room}\n</div></div>`, ...parts.map(draw), invitation(ctx)].filter(Boolean).join('\n');
}
