// Block: steps (kh3-steps): what happens, in its true order. Each step has one word, its When raised behind it, a sentence and, if there is
// one, a photo that belongs to this very word. A photo keeps its own shape, and all of them stand on one line. A step without a photo, next
// to others that have one, has the light instead. Without any photo the words stand alone, and larger.
//
//   ::: steps               on an inner page: the first two stand side by side, the last one below them across the page
//   ::: sunday brunch       on the start page (page.mjs): the next Sunday. "::: sunday" is every other one

import { blocks, fact, inline, inlineText, photo } from './render.mjs';
import { em, raised } from './breite.mjs';
import { hoch, noLonger } from './hoch.mjs';
import { BuildError } from './error.mjs';

const WORD = 16; // letters
const TEXT = 260; // letters of the sentences below a word

export function readSteps(ctx, nodes) {
  const no = (words) => { throw new BuildError(`content/${ctx.file}: ${words}`); };
  const items = [];
  const before = [];
  const after = [];
  for (const n of nodes) {
    const now = items.at(-1);
    if (n.t === 'h') items.push({ word: n.text, up: n.up, rest: [] });
    else if (!now) before.push(n);
    else if (n.t === 'img') { if (now.photo) no(`Unter "${now.word}" stehen zwei Fotos. Zu jedem Wort gehört eines.`); now.photo = n; }
    else if (n.t === 'box' && n.name === 'photo-note') after.push(n);
    // A link that stands alone behind the last step belongs to all of them.
    else if (n.t === 'p' && n.parts.every((x) => typeof x === 'string' && /^\[[^\]]+\]\([^)]*\)$/.test(x))) after.push(n);
    else now.rest.push(n);
  }
  if (items.length < 2 || items.length > 4) no(`In diesem Baustein stehen zwei bis vier Worte mit ###, am besten drei. Jetzt sind es ${items.length}.`);
  for (const { word, rest } of items) {
    const bare = word.replace(/\*/g, '');
    if (bare.length > WORD) no(`"${bare}" ist zu lang. Ein Wort steht hier sehr groß und hat mit dem Punkt höchstens ${WORD} Zeichen.`);
    const long = rest.flatMap((n) => n.parts ?? []).filter((x) => typeof x === 'string').join(' ').length;
    if (long > TEXT) no(`Unter "${bare}" stehen ${long} Zeichen. Es sollen höchstens ${TEXT} sein. Mehr passt unter eine eigene Überschrift.`);
  }
  return { before, items, after };
}

const voiceOf = (word) => (/^\*/.test(word) ? 'italic' : 'upright');
const upOf = (ctx, item) => (item.up ? { text: noLonger(ctx, item.word, inlineText(inline(ctx, item.up))).replace(/ (?=\d)|(?<=\d) /g, '\u00a0') } : null);

export function steps(ctx, items, { large = false } = {}) {
  const photos = items.some((i) => i.photo);
  // The longest word, with its When, decides how large all of them stand.
  const words = items.map((i) => ({ word: i.word.replace(/\*/g, ''), voice: voiceOf(i.word), up: upOf(ctx, i)?.text }));
  const most = (f) => Math.max(...words.map(f), 2.4).toFixed(2);
  const one = (w) => Number(/--one:([\d.]+)/.exec(raised(w.word, w.up, w.voice))[1]);
  const sizes = large ? '(min-width:64em) 520px, (min-width:44em) 44vw, calc(100vw - 48px)' : '(min-width:90em) 432px, (min-width:44em) 31vw, calc(100vw - 48px)';
  const li = (item, i) => {
    const up = upOf(ctx, item);
    const lying = item.photo && ctx.photo(item.photo.id)?.upright === false;
    const caption = item.photo?.caption;
    const picture = item.photo ? photo(ctx, { ...item.photo, caption: undefined }, { sizes })
      : photos ? `<div class="figure light"><div class="pane field" aria-hidden="true"></div></div>` : '';
    return `<li class="${[item.photo ? (lying ? 'lying' : 'upright') : photos ? 'lying' : 'bare', !item.photo && 'without'].filter(Boolean).join(' ')}" style="--i:${i}">${picture}
<div class="words">${hoch(ctx, { tag: 'h3', text: item.word, up })}
<div class="text">${blocks(ctx, item.rest)}${caption ? `\n${fact(ctx, { text: caption }, 'kh3-small')}` : ''}</div></div></li>`;
  };
  const cls = ['kh3-steps', large && 'kh3-steps--large', !photos && 'kh3-steps--words'].filter(Boolean).join(' ');
  return `<ol class="${cls}" style="--n:${items.length};--both:${most(one)}">
${items.map(li).join('\n')}
</ol>`;
}

// Block: answers (kh3-answers): somebody asks, in the voice that asks, and the church answers in one word, as large as it is short.
export function answers(ctx, nodes) {
  const items = [];
  for (const n of nodes) {
    if (n.t === 'h') { items.push({ head: n, rest: [] }); continue; }
    if (!items.length) throw new BuildError(`content/${ctx.file}: In "::: answers" beginnt jede Frage mit einer Zeile wie "### Kann ich einfach kommen?".`);
    items.at(-1).rest.push(n);
  }
  return `<div class="kh3-answers">${items.map(({ head, rest }) => answer(ctx, `<h3>${inline(ctx, head.text)}</h3>`, rest)).join('\n')}</div>`;
}
const ANSWER = /^\*\*([^*]{2,16}[.!])\*\*$/;
export const isAnswered = (rest) => rest[0]?.t === 'p' && ANSWER.test(rest[0].parts[0] ?? '');
export function answer(ctx, question, [first, ...rest]) {
  const [, word] = ANSWER.exec(first?.parts?.[0] ?? '') ?? [];
  if (!word) throw new BuildError(`content/${ctx.file}: Unter "${inlineText(question)}" steht zuerst die Antwort in einem Wort, fett und mit Punkt: **Ja.** Sie hat höchstens 17 Zeichen.`);
  const more = [...(first.parts.length > 1 ? [{ ...first, parts: first.parts.slice(1) }] : []), ...rest];
  return `<div class="kh3-answer"><div class="asks">${question}</div>
<div class="says"><p class="word rise" style="--em:${Math.max(em(word), 1.6).toFixed(2)}">${inline(ctx, word)}</p>
<div class="text">${more.map((n) => { const v = n.t === 'p' && n.parts.length === 1 && /^\*([^*]+)\*$/.exec(n.parts[0]); return v ? `<p class="kh3-voice">${inline(ctx, v[1])}</p>` : blocks(ctx, [n]); }).join('\n')}</div></div></div>`;
}
