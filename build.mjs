// Builds the website: node build.mjs
//
//   content/*.md + content/facts.json + css/*.css + js/today.js  ->  the finished pages, in this folder
//
//   node build.mjs --day=2027-02-01       as if it were that day
//   node build.mjs --out=../somewhere     into another folder, with everything the server needs and nothing else
//   node build.mjs --live                 the real website instead of the draft (the lasting switch is site.json)

import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BuildError } from './build/error.mjs';
import { readFacts } from './build/facts.mjs';
import { berlinToday, changeDays, coming, dayState, horizon, overAt, services } from './build/days.mjs';
import { groups, readPage, tableOf } from './build/parse.mjs';
import { attr, blocks, esc, formatDate, plain } from './build/render.mjs';
import * as page from './build/page.mjs';
import * as files from './build/files.mjs';
import { withPhotoNotes } from './build/fotos.mjs';
import { photosIn } from './build/bilder.mjs';
import { places, strayLink } from './build/wohin.mjs';
import { FONTS, SHARED, aboutOf, markOf, pictureHtml, pictureOf, shareOf, sumOf } from './build/teilen.mjs';

const ROOT = dirname(fileURLToPath(import.meta.url));
const ASSETS = ['fonts', 'images', 'js', 'admin', 'build'];
// The order of the menu: start first, legal pages last.
const ORDER = ['/', '/gottesdienst/', '/brunch/', '/kinder/', '/wer-wir-sind/', '/kontakt/', '/english/', '/reden/', '/paare/', '/alphakurs/', '/taufe/', '/kinder-schuetzen/', '/gruppen/', '/freizeit/', '/predigtarchiv/', '/spenden/', '/impressum/', '/datenschutz/'];
// Facts that grow old. A page that shows one of them also shows how old it is.
const AGEING = /\{\{(brunch|freizeit|gruppen|kurse|beratung|personen|predigten|konten|kontakte|anfahrt|block\.anfahrt)\b/;
// Pages that end without the invitation: whoever looks for help, for an account number or for a legal text is not invited to something else.
const QUIET = ['/kinder-schuetzen/', '/reden/', '/impressum/', '/datenschutz/', '/404.html'];
const UNINVITING = [...QUIET, '/paare/', '/spenden/'];
// Before the first paint: may the light of the opening turn like a door here? Then the room lies behind it (css, .opens). For somebody who
// wants no movement or has enlarged the words, in a low window (34 lines of 16 px, as in css/3-start.css) and without a script it stands below
// it instead. js/scroll.js asks again when the window changes.
const DOOR = "(window.kh3Door=function(r){var s=parseFloat(getComputedStyle(r).fontSize);r.classList.toggle('opens',!(matchMedia('(prefers-reduced-motion:reduce)').matches||innerHeight<544||s>20||!CSS.supports('overflow','clip')||!CSS.supports('container-type','size')))})(document.documentElement)";
// What js/scroll.js needs. On the start page both are fetched early, behind everything one sees, so the light can turn with the first scroll.
const GSAP = ['js/gsap.min.js', 'js/ScrollTrigger.min.js'];
const known = new Map();
let sums;
const typeSums = () => (sums ??= FONTS.map((p) => sumOf(readFileSync(join(ROOT, p)))));
const read = (p) => known.get(p) ?? known.set(p, readFileSync(join(ROOT, p), 'utf8')).get(p);

const squeezeCss = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/ ?([{};,>]) ?/g, '$1').replace(/: /g, ':').replace(/;}/g, '}').trim();
const squeezeJs = (s) => s.replace(/^\s*\/\/.*$/gm, '').replace(/^\s+/gm, '').replace(/\n+/g, '\n').trim();

const parsed = new Map();
const contentFiles = (texts) => readdirSync(join(ROOT, 'content')).filter((n) => n.endsWith('.md')).sort().map((n) => {
  if (texts[n]) return { ...readPage(texts[n], n), source: texts[n] };
  if (!parsed.has(n)) parsed.set(n, { ...readPage(read(`content/${n}`), n), source: read(`content/${n}`) });
  return parsed.get(n);
});

// An example photo, known by its content: an own photo may be saved under the old name. As long as one of its files is the old one, it counts.
const examples = Object.entries(JSON.parse(read('images/beispielbilder.json')).bilder);
const isExample = (id) => examples.some(([n, sum]) => n.replace(/-\d+\.\w+$/, '') === id && existsSync(join(ROOT, 'images', n)) && createHash('sha256').update(readFileSync(join(ROOT, 'images', n))).digest('hex').startsWith(sum));

// Returns every file of the website as { path: text }. Writes nothing. The checks pass other facts, or other texts: { 'start.md': … }.
export function buildSite({ day = berlinToday(), live, factsText = read('content/facts.json'), texts = {}, ahead = true } = {}) {
  const site = JSON.parse(read('site.json'));
  const draft = live === undefined ? site.entwurf : !live;
  const base = draft ? site.adresse_entwurf : site.adresse;
  const { facts, warnings } = readFacts(factsText);
  const brunch = coming(facts.brunch.termine, day);
  if (!brunch.length) warnings.push('In facts.json steht kein Brunch-Termin mehr, der noch kommt. Die Seiten sagen nur noch "am ersten Sonntag im Monat". Trag bei brunch.termine neue ein.');
  if (brunch.length === 1) warnings.push(`In facts.json steht nur noch ein Brunch-Termin, der ${formatDate(brunch[0], 'de').replace(/\u00a0/g, ' ')}. Trag bei brunch.termine neue ein.`);
  const states = new Map();
  const stateOf = (d) => states.get(d) ?? states.set(d, dayState(facts, d, draft)).get(d);
  const later = ahead ? changeDays(facts, day) : [];
  // The next service changes at the hour, a few hours after the one of today began. Everything else changes at midnight.
  const next = services(facts, day, horizon(facts, day));
  const moments = ahead ? [...new Set([...later, ...next.map((s) => s.until), ...coming(facts.ausfaelle, day).map((a) => overAt(a.datum, facts.gottesdienst.uhrzeit))])].sort() : [];
  const photo = photosIn(join(ROOT, 'images'));
  const logo = { box: /viewBox="([^"]+)"/.exec(read('images/logo.svg'))[1], path: /<path[^>]*>/.exec(read('images/logo.svg'))[0].replace('<path', '<path fill="currentColor"') };

  const sources = contentFiles(texts);
  const frames = Object.fromEntries(sources.filter((s) => s.meta.kind === 'frame').map((s) => [s.meta.language,
    Object.fromEntries(Object.entries(groups(s.nodes)).map(([k, v]) => [k.replace('block-', ''), v]))]));
  const place = (s) => (ORDER.indexOf(s.meta.path) + ORDER.length + 1) % (ORDER.length + 1);
  const pages = withPhotoNotes(sources.filter((s) => s.meta.path).sort((a, b) => place(a) - place(b)), isExample, plainWords(frames.de));
  const css = squeezeCss(readdirSync(join(ROOT, 'css')).filter((n) => n.endsWith('.css')).sort().map((n) => read(`css/${n}`)).join('\n'));
  const today = squeezeJs(read('js/today.js'));
  const version = (p) => createHash('sha256').update(read(p)).digest('hex').slice(0, 8);
  // The date a page shows: when its words were last changed, or, if it holds facts that grow old, when these were last looked through.
  const dateOf = (p) => (AGEING.test(p.source) && facts.stand > p.meta.updated ? facts.stand : p.meta.updated);
  const updated = Object.fromEntries(pages.map((p) => [p.meta.path, dateOf(p)]));
  // From a part of the English page back to the German pages that link to it, in the order of the menu.
  const pairs = {};
  for (const path of ORDER) {
    const [to, hash = ''] = (pages.find((p) => p.meta.path === path)?.meta.switch ?? '').split('#');
    if (to === '/english/') (pairs[hash && `#${hash}`] ??= []).push(path);
  }
  const wordsOf = (lang) => ({ ...plainWords(frames.de), ...plainWords(frames[lang]) });

  function context(source) {
    const { meta } = source;
    const lost = meta.path === '/404.html';
    const up = lost ? new URL(base).pathname : '../'.repeat(meta.path.split('/').length - 2);
    const lang = meta.language;
    return {
      file: source.name, meta, lang, facts, day, draft, address: site.adresse, stateOf, changeDays: later, services: next, moments, photo, logo, invites: !UNINVITING.includes(meta.path), stand: updated[meta.path], frame: frames[lang], words: wordsOf(lang), later: [],
      url(target) {
        const [, path, hash] = /^([^#]*)(#.*)?$/.exec(target);
        if (!path || (path === meta.path && hash)) return hash;
        return `${up}${path.slice(1)}${hash ?? ''}` || './';
      },
      asset: (p) => `${up}${p}`,
      now: () => '<!--today-->',
      include(ctx, name) {
        if (name === 'seiten') return page.pageList(ctx, 'h2');
        return blocks(ctx, frames[lang][name]);
      },
    };
  }

  // The pictures for forwarded links: the page's own as long as it shows what the page says, otherwise that of the start page.
  const marks = JSON.parse(read('images/vorschau.json'));
  const shares = Object.fromEntries(pages.filter((p) => p.meta.path in SHARED).map((p) => {
    const ctx = context(p);
    const share = shareOf(ctx, p.nodes);
    const mark = markOf(ctx, share, read('css/1-base.css'), typeSums());
    return [p.meta.path, { ...share, mark, fits: marks[share.name] === mark && existsSync(join(ROOT, pictureOf(share.name))), get html() { return pictureHtml(ctx, share, css); } }];
  }));
  const shared = (path) => (shares[path]?.fits ? shares[path] : shares['/']);

  const out = {};
  const listed = [];
  for (const source of pages) {
    const ctx = context(source);
    const { meta } = source;
    const start = meta.path === '/';
    const lost = meta.path === '/404.html';
    const quiet = QUIET.includes(meta.path);
    const main = attempt(source, () => (start ? page.startPage(ctx, source.nodes) : page.innerPage(ctx, source.nodes)));
    if (ctx.lang === 'en') ctx.pairs = Object.fromEntries(Object.entries(pairs).map(([k, v]) => [k, v.map((p) => ctx.url(p))]));
    const top = page.header(ctx);
    const end = page.foot(ctx) + page.sheet(ctx);
    const title = plain(ctx, meta.title);
    const description = plain(ctx, meta.description);
    const image = `${base}${pictureOf(shared(meta.path).name)}`;
    const about = aboutOf(Object.values(frames[ctx.lang].vorschau).map((n) => n.parts?.[0] ?? '').join(' ').replace(/^.*?: /, ''), shared(meta.path));
    const canonical = !draft && !lost ? `\n<link rel="canonical" href="${base}${meta.path.slice(1)}">` : '';
    const pair = !draft && (start || meta.path === '/english/')
      ? `\n<link rel="alternate" hreflang="de" href="${base}">\n<link rel="alternate" hreflang="en" href="${base}english/">\n<link rel="alternate" hreflang="x-default" href="${base}">` : '';
    // What waits for a later day. The places of the first window come in the head, all others behind the page, so its words arrive first.
    const before = `${top}${main.split('<!--today-->')[0]}`;
    const [soon, rest] = parted(ctx.later, before);
    const steps = ctx.later.length ? `<script>${today}(${soon})</script>\n` : '';
    const fonts = ['kh3-serif-400', ...(main.includes('kh3-head--light') || start ? ['kh3-serif-400-italic'] : []), ...(start ? [] : ['inter-400'])];
    const style = css.replace(/url\((["']?)\.\.\//g, `url($1${ctx.asset('')}`);
    // The structured data comes last: only machines read it, and they read to the end. The first words of the page come earlier without it.
    const html = `<!doctype html>
<!-- Diese Datei baut build.mjs. Ändere sie nicht hier, sondern im Ordner content, sonst ist die Änderung nach dem nächsten Bau weg. -->
<html lang="${ctx.lang}" data-day="${day}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${attr(description)}">${draft || lost ? '\n<meta name="robots" content="noindex">' : ''}${canonical}${pair}
<meta property="og:type" content="website">
<meta property="og:site_name" content="${attr(facts.gemeinde.name)}">
<meta property="og:locale" content="${ctx.lang === 'en' ? 'en_US' : 'de_DE'}">
<meta property="og:title" content="${attr(`${draft ? 'Entwurf: ' : ''}${title}`)}">
<meta property="og:description" content="${attr(description)}">
<meta property="og:url" content="${base}${lost ? '' : meta.path.slice(1)}">
<meta property="og:image" content="${image}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${attr(about)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#f7f6f2">
<link rel="icon" href="${ctx.asset('images/icon.svg')}" type="image/svg+xml">
<link rel="icon" href="${ctx.asset('images/icon-32.png')}" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="${ctx.asset('images/icon-180.png')}">
${fonts.map((n) => `<link rel="preload" href="${ctx.asset(`fonts/${n}.woff2`)}" as="font" type="font/woff2" crossorigin>`).join('\n')}${start ? GSAP.map((n) => `\n<link rel="preload" href="${ctx.asset(n)}" as="script" fetchpriority="low" media="(prefers-reduced-motion:no-preference)">`).join('') : ''}
<style>${style}</style>
${start ? `<script>${DOOR}</script>\n` : ''}${steps}<script src="${ctx.asset('js/site.js')}?v=${version('js/site.js')}" defer></script>${start || ctx.invites ? `\n<script src="${ctx.asset('js/scroll.js')}?v=${version('js/scroll.js')}" defer${start ? ` onerror="document.documentElement.classList.remove('opens')"` : ''} data-gsap="${GSAP.map(ctx.asset).join(' ')}"></script>` : ''}
</head>
<body class="${start ? 'start' : `inner${quiet ? ' quiet' : ''}`}">
<svg width="0" height="0" class="kh3-sign" aria-hidden="true"><symbol id="kh3-zeichen" viewBox="0 0 305 243">${read('images/icon.svg').match(/<path[^>]*>/)[0].replace(/fill="[^"]*"/, 'fill="currentColor"')}</symbol></svg>
${top}
<main id="inhalt">
<article class="article content">
${main}
</article>
</main>
${end}
${files.structuredData(ctx, base, (path) => `${base}${pictureOf(shared(path).name)}`)}
<!--today-->
</body>
</html>
`;
    const half = /\{\{[\w.|]*/.exec(html);
    if (half) throw new BuildError(`content/${source.name}: Hier stünde "${half[0]}" auf der Seite. Vor und nach jedem Platzhalter stehen zwei geschweifte Klammern, zum Beispiel {{gemeinde.telefon}}.`);
    const file = lost ? '404.html' : `${meta.path.slice(1)}index.html`;
    const calls = ['kh3Today()', `kh3Today(${rest})`];
    out[file] = spaced(html.replace(/<!--today-->/g, () => { const call = calls.shift(); return steps ? `<script>${call}</script>` : ''; })).replace(/\n{2,}/g, '\n');
    if (!lost) listed.push({ path: meta.path, updated: updated[meta.path], title, description, language: ctx.lang });
  }

  listed.sort((a, b) => ORDER.indexOf(a.path) - ORDER.indexOf(b.path));
  const ctx = context(pages.find((p) => p.meta.path === '/'));
  const redirects = JSON.parse(read('umzug/weiterleitungen.json'));
  Object.assign(out, files.calendars(ctx, site, updated), {
    // A list of all pages cannot carry noindex. So only the real website has one, for search engines and for assistants.
    ...(draft ? {} : { 'sitemap.xml': files.sitemap(base, listed), 'llms.txt': files.llms(ctx, base, listed) }),
    'robots.txt': files.robots(!draft && base),
    'umzug/weiterleitungen.htaccess': files.htaccess(redirects),
    'umzug/weiterleitungen.caddy': files.caddy(redirects),
  });
  if (!draft) {
    for (const [from, to] of redirects) {
      if (from.endsWith('/')) out[`${from.slice(1)}index.html`] = files.forwarding(ctx, site, to);
    }
  }
  const known = places(facts, site);
  for (const [file, html] of Object.entries(out)) {
    const stray = file.endsWith('.html') && strayLink(html, known);
    if (stray) throw new BuildError(`${file}: Der Link „${stray}“ führt an eine fremde Adresse. Nach draußen führt nur, was bei links, predigten, kontakte und notruf in facts.json steht.`);
  }
  return { out, warnings, draft, day, base, pages: listed, later, shares: Object.values(shares) };
}
// The list of what waits, in two halves: the places that stand in this part of the page, with those inside them, and all others.
function parted(later, html) {
  const first = new Set();
  const look = (s) => { for (const [, n] of s.matchAll(/<!--(\d+)-->/g)) if (!first.has(n)) { first.add(n); for (const [, words] of later[n]) look(words); } };
  look(html);
  // Words that come back, a Sunday after a Sunday, are written once.
  const once = (steps) => steps.map(([day, words], i) => { const k = steps.findIndex((x) => x[1] === words); return [day, k < i ? k : words]; });
  const say = (test) => JSON.stringify(Object.fromEntries(later.map((steps, n) => [n, once(steps)]).filter(([n]) => test(String(n))))).replace(/</g, '\\u003c');
  return [say((n) => first.has(n)), say((n) => !first.has(n))];
}
// Whoever reads only the words of a page, a search engine or an assistant, must not find two of them grown together.
const spaced = (html) => html.replace(/(<\/(?:h[1-6]|p|li|dt|dd|th|td|tr|div|ul|ol|nav|section|figcaption)>|<\/a>(?=<(?:a|button)\b))(?=<)/g, '$1\n');
// Whatever goes wrong while a page is made, the message names the file it is about.
function attempt(source, make) {
  try {
    return make();
  } catch (e) {
    const file = `content/${source.name}`;
    if (e instanceof BuildError) throw e.message.includes('content/') && !e.message.startsWith('"') ? e : new BuildError(`${file}: ${e.message}`);
    throw new BuildError(`${file} lässt sich nicht bauen. Dort fehlt vermutlich eine Zeile oder ein Zeichen. Vergleiche die Datei mit der letzten Fassung.\n  (Für die Technik: ${e.message})`, { cause: e });
  }
}
const plainWords = (frame) => Object.fromEntries(Object.entries(tableOf(frame.worte)).map(([k, v]) => [k, v.words]));

// Files of an earlier build that this one no longer makes.
function stale(out) {
  const redirects = JSON.parse(read('umzug/weiterleitungen.json')).filter(([f]) => f.endsWith('/')).map(([f]) => `${f.slice(1)}index.html`);
  const dates = existsSync(join(ROOT, 'termine')) ? readdirSync(join(ROOT, 'termine')).map((n) => `termine/${n}`) : [];
  return [...redirects, ...dates, 'sitemap.xml', 'llms.txt'].filter((p) => !(p in out) && existsSync(join(ROOT, p)));
}

if (process.argv[1] && relative(process.argv[1], fileURLToPath(import.meta.url)) === '') {
  const arg = (n) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1];
  try {
    const { out, warnings, draft, day, base } = buildSite({ day: arg('day'), live: process.argv.includes('--live') || undefined });
    const target = arg('out') ? resolve(arg('out')) : ROOT;
    if (target === ROOT) for (const p of stale(out)) rmSync(join(ROOT, p.endsWith('/index.html') ? dirname(p) : p), { recursive: true });
    else for (const d of ASSETS) cpSync(join(ROOT, d), join(target, d), { recursive: true });
    for (const [p, text] of Object.entries(out)) {
      mkdirSync(dirname(join(target, p)), { recursive: true });
      writeFileSync(join(target, p), text);
    }
    for (const w of warnings) console.log(`Hinweis: ${w}`);
    console.log(`Fertig: ${Object.keys(out).length} Dateien, Stand ${formatDate(day, 'de')}, ${draft ? 'Entwurf (mit noindex)' : 'echte Website'}, Adresse ${base}`);
  } catch (e) {
    if (!(e instanceof BuildError)) throw e;
    console.error(`${e.message}\nEs wurde nichts geschrieben, die Website bleibt, wie sie ist.`);
    process.exitCode = 1;
  }
}
