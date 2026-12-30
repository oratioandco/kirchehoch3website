// The frame around every page: head, header, menu, letterhead, notice, foot.

import { contains, tableOf, LINK_LINE } from './parse.mjs';
import { attr, blocks, flat, inline, inlineText, later, link, list, open, paragraph, photo, rows, tie, verbatim, formatDate } from './render.mjs';
import { comingLine, invitation } from './naechster.mjs';
import { broad } from './breite.mjs';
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
const coming = (ctx) => comingLine(ctx, (day) => /<p[^>]*>(.*?)<\/p>/.exec(noticeLines(ctx, day).second)[1], (day) => targetOf(ctx, day));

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
  const { after } = ctx.stateOf(day);
  if (ctx.lang === 'en') return !after ? '#sunday' : after.brunch ? '#brunch' : '#sunday';
  return !after ? '/gottesdienst/' : after.brunch ? '/brunch/' : '/gottesdienst/#besondere';
};
export const noticeLines = (ctx, day) => {
  const node = ctx.frame.hinweis.find(isBox('when'));
  const c = flat(ctx, day);
  return { first: blocks(c, node.body.slice(0, 1)), second: blocks(c, node.body.slice(1)) };
};
function notice(ctx) {
  if (!ctx.meta.notice) return '';
  return later(ctx, (day) => {
    if (!ctx.stateOf(day).holds('ausfall')) return '';
    const { first, second } = noticeLines(ctx, day);
    const target = targetOf(ctx, day);
    const [tag, href] = target === ctx.meta.path ? ['div', ''] : ['a', ` href="${ctx.url(target)}"`];
    // Underlined is the line that names where the link leads.
    const lines = `${first}\n${href ? second.replace('class="kh3-fact"', 'class="kh3-fact to"') : second}`;
    return `<aside class="kh3-notice"><${tag}${href}>${lines.replace(/<(\/?)p\b/g, '<$1span')}</${tag}></aside>`;
  });
}

/* ---- the body of an inner page -------------------------------------------- */

// A big letter stands a little to the right of its left edge, and every letter by another width. So that headline and text
// begin on one line, the first line is moved by the width its first letter needs: upright and italic, in thousandths of the size.
const PULL = {
  upright: { A: 15, Ä: 15, B: -34, C: -43, D: -34, E: -34, F: -34, G: -43, H: -34, I: -34, J: 23, K: -34, L: -34, M: -35, N: -35, O: -43, P: -34, R: -34, S: -55, T: -25, U: -19, V: 12, W: 12, Z: -39 },
  italic: { A: 87, B: 33, C: -51, D: 30, F: 35, G: -50, I: 33, J: 144, K: 33, S: 18, W: -86 },
};
const pull = (text, voice, more = '') => { const n = PULL[voice][text[0]]; const css = [n && `--pull:${n / 1000}em`, more].filter(Boolean).join(';'); return css && ` style="${css}"`; };

function headline(ctx, node, second) {
  const voice = second?.t === 'p' && /^\*([^*]+)\*$/.exec(second.parts[0]);
  const h1 = (more = '') => `<h1${pull(node.text, 'upright', broad([node.text]))}>${inline(ctx, tie(node.text))}${more}</h1>`;
  if (second?.t === 'fact') return [`${h1()}\n<p class="kh3-fact">${inline(ctx, second.text)}</p>`, true];
  if (voice && second.parts.length === 1) return [h1(` <em${pull(voice[1], 'italic')}>${inline(ctx, tie(voice[1]))}</em>`), true];
  return [h1(), false];
}

// Is a section answered in two or three lines? Counted in the file, so it does not depend on the day.
const words = (nodes) => nodes.reduce((sum, n) => sum + (typeof n === 'string' ? n.replace(/\]\([^)]*\)/g, '').length
  : n.t === 'p' ? words(n.parts) : isLogic(n) ? Math.max(words(n.body), words(n.other ?? [])) : Infinity), 0);
const isShort = ({ body }) => words(body) <= 300;

// Sections begin at ##. What closes the page (next step, neighbours, date) stands together at the end.
// Short sections that follow each other share one block, as rows between hairlines. On a legal page all of them do: there a heading
// must not grow with the length of what stands below it.
function sections(ctx, nodes, closing) {
  const isRow = (s) => ctx.meta.letterhead === 'legal' || isShort(s);
  const out = [];
  let current = null;
  let last = [];
  let short = [];
  const row = (s) => `<section id="${s.head.id}">\n<h2>${inline(ctx, tie(s.head.text))}</h2>\n<div class="body">${blocks(ctx, s.body)}</div>\n</section>`;
  const endShort = () => {
    if (short.length === 1) out.push(section(ctx, short[0]));
    if (short.length > 1) out.push(`<div class="kh3-short"><div class="in">${short.map(row).join('\n')}</div></div>`);
    short = [];
  };
  const end = (next) => {
    if (current && isRow(current)) short.push(current);
    else if (current) { endShort(); out.push(section(ctx, current)); }
    current = null;
    if (!next || last.length) endShort();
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
  if (closing) last.push(closing);
  end();
  return out.filter(Boolean).join('\n');
}

const IN_TEXT = '(min-width:90em) 660px, (min-width:64em) 46vw, calc(100vw - 48px)';
const isWide = (n) => isBox('at-once')(n) || isBox('large')(n);

// "content" here and "text" in the rows are no styles. The reading view of a browser goes by such names: without them it takes a section
// with several links for a menu and leaves it out. For the same reason no block is called "contact".
function section(ctx, { head, body }) {
  const figure = body.filter((n) => n.t === 'img');
  const note = figure.length ? body.find(isBox('photo-note')) : undefined;
  const rest = body.filter((n) => n.t !== 'img' && n !== note);
  const h2 = `<h2>${inline(ctx, tie(head.text))}</h2>`;
  const pictures = figure.length ? `\n<div class="kh3-figures${figure.length > 1 ? ' several' : ''}">${figure.map((n) => photo(ctx, n, { cls: 'kh3-figure', sizes: IN_TEXT, note: figure.length > 1 ? undefined : note })).join('\n')}${figure.length > 1 && note ? `\n${blocks(ctx, [note])}` : ''}</div>` : '';
  // What happens at the same time, and one sentence said large, take the whole width. What stands behind them stands below.
  const at = rest.findIndex(isWide);
  if (at < 0) return `<section class="kh3-section" id="${head.id}"><div class="in content">\n${h2}\n<div class="body">${blocks(ctx, rest)}</div>${pictures}\n</div></section>`;
  const last = rest.findLastIndex(isWide);
  const [before, wide, after] = [rest.slice(0, at), rest.slice(at, last + 1), rest.slice(last + 1)];
  return `<section class="kh3-section kh3-section--wide" id="${head.id}"><div class="in content">
${h2}${before.length ? `\n<div class="body">${blocks(ctx, before)}</div>` : ''}
</div>
${blocks(ctx, wide)}
<div class="in content${figure.length ? ' has-photo' : ''}">
<div class="body">${blocks(ctx, after)}</div>${pictures}
</div></section>`;
}

// The picture beside the head: a photo that stands before the first section, with its remark. Until there is one, the light with the one
// fact of the page set large in it (::: plate mint, rose or both).
function plate(ctx, nodes, sizes = '(min-width:90em) 660px, (min-width:64em) 46vw, 100vw', first = true) {
  const img = nodes.find((n) => n.t === 'img');
  if (img) return photo(ctx, img, { cls: 'kh3-plate', sizes, first, note: nodes.find(isBox('photo-note')) });
  const field = nodes.find(isBox('plate'));
  if (!field) return '';
  if (!['mint', 'rose', 'both'].includes(field.arg)) throw new BuildError(`content/${ctx.file}: Hinter "::: plate" steht mint, rose oder both.`);
  return `<div class="kh3-plate kh3-plate--field kh3-plate--${field.arg}"><div class="pane field">${verbatim(ctx, field.body)}</div></div>`;
}
const besideWords = (n) => n.t === 'img' || isBox('photo-note')(n) || isBox('plate')(n);

export function innerPage(ctx, nodes) {
  const [h1, ...after] = nodes;
  const [title, used] = headline(ctx, h1, after[0]);
  const content = used ? after.slice(1) : after;
  const cut = content.findIndex((n) => isSection(n) || isClosing(n) || (isLogic(n) && contains([n], (x) => isSection(x) || isClosing(x))));
  const head = cut < 0 ? content : content.slice(0, cut);
  const beside = plate(ctx, head);
  const top = head.filter((n) => !besideWords(n));
  const rest = cut < 0 ? [] : content.slice(cut);
  const { stand: since } = ctx;
  const stand = ctx.meta.show_date
    ? `<p class="kh3-stand">${ctx.words.stand.replace('{{seite.stand}}', `<time datetime="${since}">${inline(ctx, formatDate(since, ctx.lang))}</time>`)}</p>` : '';
  const words = beside ? `<div class="title">\n${letterhead(ctx)}\n${title}\n</div>\n<div class="words">\n${blocks(ctx, top)}\n</div>\n${beside}`
    : `<div class="words">\n${letterhead(ctx)}\n${title}\n${blocks(ctx, top)}\n</div>`;
  return `<div class="kh3-head${beside ? ' kh3-head--plate' : ''}">${words}
</div>
${ctx.now()}
${sections(ctx, rest, stand)}${ctx.invites ? `\n${invitation(ctx)}` : ''}`;
}

/* ---- the start page: parts, and their order ------------------------------------ */

const RAYS = '<span class="rays" aria-hidden="true"><i></i><i></i><i></i></span>';
// The sign without its name, out of the church's own file: the name lies below the edge of this window.
const sign = (ctx) => `<svg class="sign" viewBox="0 0 305.42 242" aria-hidden="true">${ctx.logo.path}</svg>`;

const PARTS = {
  // The sheet of light hangs above the ground line of the sign and is hinged at the corner where its three lines begin. Below that line
  // the paper of the page starts, with the next service. js/scroll.js turns the sheet up while the page moves on underneath.
  opening(ctx, { h1, name }) {
    const [, upright, italic] = /^(.*?)\s*\*(.+)\*$/.exec(h1.text);
    const lines = [...upright.split(/(?<=\.) /), `<em>${italic}</em>`];
    return `<section class="kh3-opening">
<div class="sky"><div class="sheet">${RAYS}<div class="still">
<h1>${lines.map((x) => `<span class="line"><span>${x}</span></span>`).join(' ')}</h1>
${sign(ctx)}</div></div></div>
<div class="ground"><svg class="logo-whole" viewBox="${ctx.logo.box}" role="img" aria-label="${attr(ctx.facts.gemeinde.name)}">${ctx.logo.path}</svg>
${coming(ctx)}
<p class="name">${inline(ctx, name.text)}</p></div>
</section>
${ctx.now()}`;
  },

  band(ctx, { bands }, n) {
    const b = bands[n];
    return `<div class="kh3-band kh3-band--${b.arg}"><p><span>${inline(ctx, b.body[0].parts[0])}</span></p></div>`;
  },

  // The room behind the light: one large sentence, a photo if there is one, and who we are in one breath.
  welcome(ctx, { vision: [head, ...rest] }) {
    const img = rest.find((n) => n.t === 'img');
    const beside = img && photo(ctx, img, { sizes: '(min-width:90rem) 660px, (min-width:64em) 46vw, (min-width:48em) 60vw, calc(100vw - 48px)', note: rest.find(isBox('photo-note')) });
    return `<section class="kh3-welcome${img ? ' has-photo' : ''}" id="${head.id}">
<h2>${inline(ctx, tie(head.text))}</h2>
<div class="text">${blocks(ctx, rest.filter((n) => !besideWords(n)))}</div>${img ? `\n${beside}` : ''}
</section>`;
  },

  // Photos and fields of light on one ground line. A line of facts right below a photo is its caption.
  row(ctx, { community: [head, ...rest] }) {
    const isFrame = (n) => n.t === 'img' || isBox('frame')(n);
    const frames = rest.filter(isFrame);
    const from = rest.indexOf(frames[0]);
    const to = rest.indexOf(frames.at(-1)) + 1;
    // In the first field the light is still low, in the last it has gone up far.
    const fields = frames.filter((n) => n.t !== 'img');
    const step = (n) => (n === fields[0] ? ' class="low"' : n === fields.at(-1) ? ' class="high"' : '');
    const frame = (n) => (n.t === 'img'
      ? `<li${ctx.photo(n.id)?.upright === false ? '' : ' class="upright"'}>${photo(ctx, n, { sizes: ctx.photo(n.id)?.upright === false ? '(min-width:48em) 540px, 82vw' : '(min-width:48em) 432px, 68vw' })}</li>`
      : `<li${step(n)}><div class="pane field">${blocks(ctx, n.body)}</div></li>`);
    return `<section class="kh3-people" id="${head.id}">
<div class="title"><h2 class="rise"${pull(head.text, 'upright', broad([head.text]))}>${inline(ctx, head.text)}</h2>${from > 0 ? `\n${blocks(ctx, rest.slice(0, from))}` : ''}</div>
<div class="strip" role="region" aria-label="${attr(ctx.words.bilderreihe)}" tabindex="0"><ul>
${frames.map(frame).join('\n')}
</ul></div>
<div class="below">${blocks(ctx, rest.slice(to))}</div>
</section>`;
  },

  questions(ctx, { fragen: [head, ...rest] }) {
    return `<section class="kh3-questions" id="${head.id}">
<h2>${inline(ctx, tie(head.text))}</h2>
${blocks(ctx, rest)}
</section>`;
  },

  services(ctx, { gatherings: [head, ...rest] }) {
    const beside = plate(ctx, rest, '(min-width:90em) 660px, (min-width:64em) 46vw, calc(100vw - 48px)', false);
    const words = rest.filter((n) => !besideWords(n));
    const at = words.findIndex(isBox('contact')); // when and where: below the words beside a photo, beside the words without one
    return `<section class="kh3-services" id="${head.id}"><div class="in">
<h2 class="rise"${pull(head.text, 'upright', broad([head.text]))}>${inline(ctx, head.text)}</h2>
<div class="words">
${verbatim(ctx, at < 0 ? words : words.slice(0, at))}</div>${at < 0 ? '' : `
<div class="where">
${verbatim(ctx, words.slice(at))}</div>`}${beside ? `\n${beside}` : ''}
</div></section>`;
  },

  invitation,
};

// One line for each part, from the top of the page to its end.
export function startPage(ctx, nodes) {
  const [h1, name] = nodes;
  const bands = nodes.filter(isBox('band'));
  const s = { h1, name, bands };
  let list = [];
  for (const n of nodes) {
    if (isSection(n)) { list = [n]; s[n.id] = list; } else if (!bands.includes(n)) list.push(n);
  }
  return [
    `<div class="kh3-entrance">\n${PARTS.opening(ctx, s)}\n${PARTS.welcome(ctx, s)}\n</div>`,
    PARTS.band(ctx, s, 0),
    PARTS.row(ctx, s),
    PARTS.band(ctx, s, 1),
    PARTS.questions(ctx, s),
    PARTS.services(ctx, s),
    PARTS.invitation(ctx),
  ].join('\n');
}
