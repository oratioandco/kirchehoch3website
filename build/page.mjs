// The frame around every page: head, header, menu, letterhead, notice, foot.

import { contains, tableOf, LINK_LINE } from './parse.mjs';
import { attr, blocks, esc, flat, inline, inlineText, later, link, list, mark, open, paragraph, picture, rows, tie, verbatim, formatDate } from './render.mjs';
import { BuildError } from './error.mjs';

const isBox = (name) => (n) => n.t === 'box' && n.name === name;
const isSection = (n) => n.t === 'h' && n.level === 2;
const isClosing = (n) => isBox('next-step')(n) || isBox('also-asked')(n);
const isLogic = (n) => n.t === 'box' && ['when', 'slot', 'each'].includes(n.name);

const FIELD = '<div class="field" aria-hidden="true"><div class="mesh"></div><div class="veil"></div></div>';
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
<header class="kh3-bar"><nav aria-label="${attr(k['navigation-name'].words)}">
<div>${otherLanguage(ctx, k.sprache.words)}
${['wort-1', 'wort-2', 'wort-3'].map((x) => item(x, 'wide')).join('\n')}</div>
<a class="logo" href="${ctx.url('/')}" aria-label="${attr(k.logo.words)}"${ctx.meta.path === '/' ? ' aria-current="page"' : ''}>${LOGO}</a>
<div>${['wort-4', 'wort-5'].map((x) => item(x, 'wide')).join('\n')}
<a class="menu" href="#seiten">${k.menue.words}</a></div>
</nav></header>`;
}

export function sheet(ctx) {
  const k = tableOf(ctx.frame.kopf);
  const nodes = ctx.frame.menue;
  const lists = nodes.filter((n) => n.t === 'list');
  const foot = nodes.slice(nodes.indexOf(lists.at(-1)) + 1).filter((n) => !(n.t === 'p' && /:$/.test(n.parts[0]) && n.parts.length === 1));
  return `<dialog class="kh3-sheet" id="menue" aria-label="${attr(k['menue-name'].words)}">
<div class="top">${otherLanguage(ctx, k.sprache.words)}<a class="logo" href="${ctx.url('/')}" aria-label="${attr(k.logo.words)}">${LOGO}</a><button type="button">${k['menue-zu'].words}</button></div>
<nav aria-label="${attr(k['menue-name'].words)}"><div class="big">${marked(ctx, list(ctx, lists[0]))}</div>
<div class="small">${lists.slice(1).map((l) => marked(ctx, list(ctx, l))).join('')}</div></nav>
<div class="kh3-reach"><div>${blocks(ctx, foot)}</div></div>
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

// Paragraphs that follow each other rise as one.
const together = (nodes) => {
  const text = (n) => n?.t === 'p' && !LINK_LINE.test(n.parts[0]);
  return nodes.reduce((groups, n, i) => (text(n) && text(nodes[i - 1]) ? groups.at(-1).push(n) : groups.push([n]), groups), []);
};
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
  return `<footer class="kh3-foot"${ctx.meta.path === '/' ? ' id="contact"' : ''}><div class="stroke rise"></div>
<h2 class="rise">${name.replace(/\*\*/g, '')}</h2>
<p class="who rise">${rest.map((x) => inline(ctx, x)).join(' ')}</p>${ctx.draft ? `\n<p class="draft">${inline(ctx, ctx.frame.entwurf[0].parts[0])}</p>` : ''}
<div class="columns">${cols.map((c) => `<div class="rise${onlyLinks(c.body) ? ' links' : ''}"><h3>${c.label}</h3>${c.body.map((n) => paragraph(ctx, n, { broken: true })).join('\n')}</div>`).join('\n')}</div>
${ctx.meta.path === '/404.html' ? '' : pageList(ctx)}
<p class="copyright">${copyright.parts[0].split(' · ').map((x) => `<span>${inline(ctx, x)}</span>`).join(' ')}</p>
</footer>`;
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
    return `<${tag} class="kh3-notice"${href}>${lines.replace(/<(\/?)p\b/g, '<$1span')}</${tag}>`;
  });
}

/* ---- the body of an inner page -------------------------------------------- */

// A big letter stands a little to the right of its left edge, and every letter by another width. So that headline and text
// begin on one line, the first line is moved by the width its first letter needs: upright and italic, in thousandths of the size.
const PULL = {
  upright: { A: 10, Ä: 10, B: -39, D: -39, F: -39, G: -50, I: -39, K: -39, P: -39, R: -39, S: -60, T: -28, W: 9 },
  italic: { A: 87, C: -50, K: 33, W: -86 },
};
const pull = (text, voice) => { const n = PULL[voice][text[0]]; return n ? ` style="--pull:${n / 1000}em"` : ''; };

function headline(ctx, node, second) {
  const voice = second?.t === 'p' && /^\*([^*]+)\*$/.exec(second.parts[0]);
  const h1 = (more = '') => `<h1${pull(node.text, 'upright')}>${inline(ctx, tie(node.text))}${more}</h1>`;
  if (second?.t === 'fact') return [`${h1()}\n<p class="kh3-label">${inline(ctx, second.text)}</p>`, true];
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

// "content" here and "text" in the rows are no styles. The reading view of a browser goes by such names: without them it takes a section
// with several links for a menu and leaves it out. For the same reason no block is called "contact".
function section(ctx, { head, body }) {
  const figure = body.filter((n) => n.t === 'img');
  const rest = body.filter((n) => n.t !== 'img');
  return `<section class="kh3-section" id="${head.id}"><div class="in content">
<h2>${inline(ctx, tie(head.text))}</h2>
<div class="body">${blocks(ctx, rest)}</div>${figure.length ? `\n${blocks(ctx, figure)}` : ''}
</div></section>`;
}

// The picture beside the head: a photo that stands before the first section, with its remark. Until there is one, the field of colour
// of the opening, with the one fact of the page set large in it (::: plate mint, rose or both).
function plate(ctx, nodes) {
  const photo = nodes.find((n) => n.t === 'img');
  if (photo) {
    const note = nodes.find(isBox('photo-note'));
    return `<figure class="kh3-plate"><div class="pane">${picture(ctx, photo.id, photo.alt, { widths: [544, 1088], ratio: [4, 5], sizes: '(min-width:80em) 478px, (min-width:64em) 36vw, calc(100vw - 48px)', first: true })}</div>${note ? `\n<figcaption>${blocks(ctx, [note])}</figcaption>` : ''}</figure>`;
  }
  const field = nodes.find(isBox('plate'));
  if (!field) return '';
  if (!['mint', 'rose', 'both'].includes(field.arg)) throw new BuildError(`content/${ctx.file}: Hinter "::: plate" steht mint, rose oder both.`);
  return `<div class="kh3-plate kh3-plate--field kh3-plate--${field.arg}"><div class="pane">${FIELD}\n${verbatim(ctx, field.body)}</div></div>`;
}

export function innerPage(ctx, nodes) {
  const [h1, ...after] = nodes;
  const [title, used] = headline(ctx, h1, after[0]);
  const content = used ? after.slice(1) : after;
  const cut = content.findIndex((n) => isSection(n) || isClosing(n) || (isLogic(n) && contains([n], (x) => isSection(x) || isClosing(x))));
  const head = cut < 0 ? content : content.slice(0, cut);
  const beside = plate(ctx, head);
  const top = head.filter((n) => n.t !== 'img' && !isBox('photo-note')(n) && !isBox('plate')(n));
  const rest = cut < 0 ? [] : content.slice(cut);
  const { stand: since } = ctx;
  const stand = ctx.meta.show_date
    ? `<p class="kh3-stand">${ctx.words.stand.replace('{{seite.stand}}', `<time datetime="${since}">${inline(ctx, formatDate(since, ctx.lang))}</time>`)}</p>` : '';
  return `${notice(ctx)}
<div class="kh3-head${beside ? ' kh3-head--plate' : ''}"><div class="words">
${letterhead(ctx)}
${title}
${blocks(ctx, top)}
</div>
${beside}
</div>
${ctx.now()}
${sections(ctx, rest, stand)}`;
}

/* ---- the opening of the start page ----------------------------------------- */

// Three lines, one link. The table in _rahmen says which words hold in which situation.
export function date(ctx) {
  const t = ctx.frame.termin.find((n) => n.t === 'table').rows;
  const [delivered, off, brunch, usual, rule, special] = t;
  const target = (row) => row[3];
  const place = (day, entry) => (entry?.ort ? ctx.words['anderer-ort'] : inline(flat(ctx, day), '{{gemeinde.strasse}}, {{gemeinde.plz}} {{gemeinde.ort}}'));
  // Underlined is the line that names where the link leads: the first, on the days before a cancelled Sunday the second.
  const draw = (href, first, second, third, off0 = false) => `<a class="when" href="${ctx.url(href)}">${[
    `<strong><span${off0 ? '' : ' class="to"'}>${first}</span></strong>`,
    ...second.map((s, i) => `<span>${off0 && !i ? `<span class="to">${keepTogether(s)}</span>` : keepTogether(s)}</span>`),
    `<span>${keepTogether(third)}</span>`].join('\n')}</a>`;
  const say = (row, day, entry) => {
    const c = flat(ctx, day, { entry });
    return [inline(c, row[1]), row[2].split(' / ').map((s) => inline(c, s))];
  };
  const on = (day) => {
    const { opening } = ctx.stateOf(day);
    if (opening.kind === 'off') {
      const lines = [...noticeLines(ctx, day).second.matchAll(/<p[^>]*>(.*?)<\/p>/g)].map((m) => m[1]).slice(0, 1);
      return draw(targetOf(ctx, day), say(off, day)[0], lines, place(day, ctx.stateOf(day).after), true);
    }
    const row = { brunch, usual, rule, special }[opening.kind];
    const [first, second] = say(row, day, opening.entry);
    return draw(target(row), first, second, place(day, opening.entry));
  };
  // The delivered lines stay true for months: only what is still to come, no "in a few days".
  const st = ctx.stateOf(ctx.day);
  const [first, both] = say(delivered, ctx.day);
  const second = [...(st.off ? [both[0]] : []), st.brunch ? both[1] : say(rule, ctx.day)[1][0]];
  const steps = [[ctx.day, on(ctx.day)]];
  for (const d of ctx.changeDays) { const v = on(d); if (v !== steps.at(-1)[1]) steps.push([d, v]); }
  return mark(ctx, draw(target(delivered), first, second, place(ctx.day)), steps);
}
// Lines break after a colon, before "am" or after the street, never inside a date or "Berlin-Pankow".
const keepTogether = (s) => s.split(/(?<=[:,]) (?=\D|\d{5})| (?=am )/).map((x) => `<span class="nw">${x}</span>`).join(' ');

/* ---- the start page --------------------------------------------------------- */

const band = (ctx, n) => `<div class="kh3-band kh3-band--${n.arg}"><p><span>${esc(n.body[0].parts[0])}</span></p></div>`;

export function startPage(ctx, nodes) {
  const at = (id) => nodes.findIndex((n) => n.id === id);
  const part = (a, b) => nodes.slice(at(a), b ? at(b) : undefined);
  const [h1, name] = nodes;
  const [line1, line2] = /^(.*?)\s*\*(.+)\*$/.exec(h1.text).slice(1);
  const bands = nodes.filter(isBox('band'));
  const w = ctx.words;

  const vision = part('vision', 'community');
  const [q1, q2] = /^(.*?)\s*\*(.+)\*$/.exec(vision[0].text)?.slice(1) ?? [vision[0].text, ''];
  const people = part('community', 'gatherings').filter((n) => !isBox('band')(n));
  const frames = people.filter((n) => n.t === 'img' || isBox('frame')(n));
  const below = people.slice(people.indexOf(frames.at(-1)) + 1);
  const services = part('gatherings');
  const img = services.find((n) => n.t === 'img');
  const note = services.find(isBox('photo-note'));
  const words = services.slice(1).filter((n) => n !== img && n !== note);
  const figure = img ? `<figure class="rise">${picture(ctx, img.id, img.alt, { widths: [544, 1088], ratio: [4, 5], sizes: '(min-width:64em) 40vw, calc(100vw - 48px)' })}${note ? `\n<figcaption>${blocks(ctx, [note])}</figcaption>` : ''}</figure>` : '';

  return `<section class="kh3-opening">
${FIELD}
<div class="middle">${LOGO}
<h1><span class="line"><span>${line1}</span></span> <span class="line"><em>${line2}</em></span></h1>
<p class="kh3-label">${inline(ctx, name.text)}</p></div>
${date(ctx)}
</section>
${ctx.now()}
${band(ctx, bands[0])}
<section class="kh3-questions" id="vision">
<p class="kh3-still" hidden><button type="button" data-on="${attr(w['bewegung-an'])}">${w['bewegung-aus']}</button></p>
<h2 class="rise">${q1} <em>${q2}</em></h2>
<div class="rise">${blocks(ctx, vision.filter((n) => n.t === 'p' && !LINK_LINE.test(n.parts[0])))}</div>
${vision.filter((n) => n.t === 'p' && LINK_LINE.test(n.parts[0])).map((n) => `<p class="kh3-more rise">${inline(ctx, n.parts[0])}</p>`).join('')}
<p class="kh3-label rise">${inline(ctx, vision.find((n) => n.t === 'fact').text)}</p>
${rows(ctx, vision.find(isBox('rows')).body, 'whole').replace(/<li>/g, '<li class="rise">')}
</section>
<section class="kh3-people" id="community">
<div class="rise"><h2>${inline(ctx, people[0].text)}</h2><p class="kh3-label">${inline(ctx, people[1].text)}</p></div>
<div class="strip" role="region" aria-label="${attr(w.bilderreihe)}" tabindex="0"><ul>
${frames.map((n) => (n.t === 'img'
    ? `<li>${picture(ctx, n.id, n.alt, { sizes: '(min-width:64em) 30vw, (min-width:48em) 45vw, 80vw' })}</li>`
    : `<li class="words">${blocks(ctx, n.body)}</li>`)).join('\n')}
</ul></div>
<div class="below">${blocks(ctx, below)}</div>
</section>
${band(ctx, bands[1])}
<section class="kh3-services" id="gatherings"><div class="in">
<div class="words"><h2 class="rise">${inline(ctx, services[0].text)}</h2>
${together(words).map((group) => `<div class="rise">${blocks(ctx, group)}</div>`).join('\n')}</div>
${figure}
</div></section>`;
}
