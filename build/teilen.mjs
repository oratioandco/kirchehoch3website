// The picture somebody sees when a link is forwarded, for the pages people send each other. It is the head of the page itself, laid out for
// 1200 x 630: its word with its When raised behind it, its one line below, the light of the page out of the corner of the sign, and on the
// paper the one fact that does not grow old. A date never stands on it, and no photo: nothing there could say that it is not from the church.
//
// The build has no browser. It works out what a picture has to show and a mark for it. vorschau.mjs, beside build.mjs, takes the pictures and
// writes the marks into images/vorschau.json. The build names a picture only as long as its mark is right. Otherwise the page is forwarded
// with the picture of the start page, which holds no fact, and check.mjs says so.

import { createHash } from 'node:crypto';
import { em } from './breite.mjs';
import { hoch } from './hoch.mjs';
import { NEXT } from './naechster.mjs';
import { esc, flat, inline, inlineText } from './render.mjs';

export const SHARED = { '/': 'start', '/gottesdienst/': 'gottesdienst', '/brunch/': 'brunch', '/kinder/': 'kinder', '/reden/': 'reden', '/english/': 'english' };
export const pictureOf = (name) => `images/vorschau${name === 'start' ? '' : `-${name}`}.jpg`;

// Its own geometry, in px of the picture. Colours, light, grain and type come from the style sheets of the website.
const LAYOUT = `:root{--side:48px;--big:1104px;--logo:276px;--low:116px;--ox:calc(48px + 276px*.0142)}
html,body{margin:0;width:1200px;height:630px;overflow:hidden}
body{position:relative;background:var(--fibre),var(--paper);letter-spacing:0}
.sky{position:absolute;inset:0 0 var(--low);overflow:hidden;background:var(--mint)}
.sky .rays{--far:1500px;left:var(--ox);bottom:0}
.sky::after{content:"";position:absolute;inset:0;background:var(--grain),radial-gradient(circle at var(--ox) 100%,rgb(255 250 242/.5),rgb(255 250 242/.18) 312px,rgb(255 250 242/0) 744px)}
.sign{position:absolute;left:var(--side);bottom:calc(var(--low) - var(--logo)*.2128);width:var(--logo);height:auto}
.word{position:absolute;left:var(--side);top:44px}
.word .hoch{--room:var(--big);--most-size:216px}
.three{position:absolute;inset:26px var(--side) auto;margin:0 0 0 -.035em;font:400 1em/.98 var(--serif);letter-spacing:-.02em;white-space:nowrap}
.three span{display:block}.three em{letter-spacing:-.03em;text-align:end}
.voice{position:absolute;left:612px;top:330px;margin:0;font:italic 400 44px/1.2 var(--serif);white-space:nowrap}
.fact{position:absolute;left:612px;right:var(--side);bottom:0;height:var(--low);display:flex;flex-direction:column;justify-content:center;gap:2px;margin:0}
.fact b{font:italic 400 36px/1.2 var(--serif)}.fact span{font:400 23px/1.4 var(--sans)}`;
// The lines of the style sheets a picture is made of. Only when one of them changes, the pictures are out of date.
const SYSTEM = /^( *--paper:|:root\{--ray1|--ray[23]:|--grain:|--fibre:|@media\(min-width:44em\)\{:root\{--ray1|\.rays|\.kh3-light--rose \.rays|\.hoch[{> ])/;
const RAYS = '<span class="rays"><i></i><i></i><i></i></span>';

// What one page shows. nodes: the page as it was read.
export function shareOf(ctx0, nodes) {
  const ctx = flat(ctx0, ctx0.day);
  const [h1, below] = nodes;
  const say = (s) => inlineText(inline(ctx, s)).replace(/\s+/g, ' ').trim();
  const g = ctx.facts.gemeinde;
  const plate = nodes.find((n) => n.t === 'box' && n.name === 'plate');
  const line = (n) => (n?.t === 'fact' ? n.text : n?.t === 'p' && n.parts.length === 1 && /^\*[^*]+\*$/.test(n.parts[0]) ? n.parts[0].slice(1, -1) : '');
  const start = ctx.meta.path === '/';
  // "3. Januar" is right today and wrong on a picture somebody has in a chat for weeks.
  const up = h1.up && !Object.hasOwn(NEXT, h1.up) ? say(h1.up) : '';
  const voice = start ? '' : say(line(below));
  const facts = plate ? plate.body.slice(0, 2).map(line).filter(Boolean).map(say) : [start ? say(line(below)) : (ctx.lang === 'en' && g.zusatz_en) || g.zusatz];
  const light = plate ? plate.arg || 'both' : start ? 'both' : '';
  const word = say(h1.text);
  const words = [up ? `${word.replace(/\.$/, '')}, ${up}.` : word, voice].filter(Boolean).join(' ');
  return { name: SHARED[ctx.meta.path], lang: ctx.lang, light, word: h1.text, up, voice, facts, words };
}

const threeWords = (text) => {
  const [, upright, italic] = /^(.*?)\s*\*(.+)\*$/.exec(text);
  return `<h1 class="three" style="font-size:${Math.floor(1104 / Math.max(em(upright), em(italic, 'italic')))}px"><span>${esc(upright)}</span><span><em style="display:block">${esc(italic)}</em></span></h1>`;
};
// The page vorschau.mjs photographs.
export function pictureHtml(ctx, share, css) {
  const { word, up, voice, facts, light } = share;
  return `<!doctype html><html lang="${share.lang}"><meta charset="utf-8"><style>${css.replace(/\.\.\/fonts\//g, '/fonts/')}\n${LAYOUT}</style>
<body>${light ? `<div class="sky kh3-light--${light}">${RAYS}</div>` : ''}
${/ \*/.test(word) ? threeWords(word) : `<div class="word">${hoch(flat(ctx, ctx.day), { tag: 'h1', text: word, up: up ? { text: up } : null })}</div>`}
${voice ? `<p class="voice">${esc(voice)}</p>` : ''}
<svg class="sign" viewBox="${ctx.logo.box}">${ctx.logo.path}</svg>
<p class="fact">${facts.length > 1 ? `<b>${esc(facts[0])}</b><span>${esc(facts[1])}</span>` : `<span>${esc(facts[0])}</span>`}</p></body></html>`;
}

// The mark of a picture: everything that can be seen on it. type: the sums of the three fonts (sumOf).
export const FONTS = ['kh3-serif-400', 'kh3-serif-400-italic', 'inter-400'].map((n) => `fonts/${n}.woff2`);
export const sumOf = (bytes) => createHash('sha256').update(bytes).digest('hex').slice(0, 12);
export const markOf = (ctx, share, css, type) => sumOf([pictureHtml(ctx, share, ''), ...css.split('\n').filter((l) => SYSTEM.test(l)), ...type].join('\n'));

// What the picture shows, for whoever does not see it. The sentence stands in _rahmen, the words are those of the page.
export const aboutOf = (sentence, share) => sentence.replace('{Worte}', share.words).replace('{Angabe}', share.facts.join(', '));
