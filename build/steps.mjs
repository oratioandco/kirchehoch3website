// Block: steps (kh3-steps): what happens, in its true order. Each step has one word, its When raised behind it, a sentence and, if there is
// one, a photo that belongs to this very word. A photo keeps its own shape, and all of them stand on one line. A step without a photo, next
// to others that have one, sets its word in the place of the photo, as large as the place is broad. If only one of them has a photo, that one
// stands large at the left and all words beside it. Without any photo the words stand alone, and larger.
//
//   ::: steps               on an inner page: the first two stand side by side, the last one below them across the page
//   ::: sunday brunch       on the start page (page.mjs): the next Sunday. "::: sunday" is every other one

import { SIZES, blocks, fact, inline, inlineText, photo } from './render.mjs';
import { em, raised } from './breite.mjs';
import { hoch, noLonger } from './hoch.mjs';
import { BuildError } from './error.mjs';

const WORD = 16; // letters
const TEXT = 260; // letters of the sentences below a word
const isNote = (n) => n.t === 'box' && n.name === 'photo-note';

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
    else if (isNote(n)) after.push(n);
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
  // With one photo, what is said about it belongs to it. What is said about several stands below all of them.
  const note = items.filter((i) => i.photo).length === 1 ? after.find(isNote) : undefined;
  return { before, items, note, after: after.filter((n) => n !== note) };
}

const voiceOf = (word) => (/^\*/.test(word) ? 'italic' : 'upright');
const upOf = (ctx, item) => (item.up ? { text: noLonger(ctx, item.word, inlineText(inline(ctx, item.up))).replace(/ (?=\d)|(?<=\d) /g, '\u00a0') } : null);

// note: that a photo is an example. It stands right below the photo it speaks of, as its caption.
export function steps(ctx, items, { large = false, note } = {}) {
  const count = items.filter((i) => i.photo).length;
  const photos = count > 0;
  // The longest word, with its When, decides how large all of them stand.
  const words = items.map((i) => ({ word: i.word.replace(/\*/g, ''), voice: voiceOf(i.word), up: upOf(ctx, i)?.text }));
  const most = (f) => Math.max(...words.map(f), 2.4).toFixed(2);
  const one = (w) => Number(/--one:([\d.]+)/.exec(raised(w.word, w.up, w.voice))[1]);
  const sizes = SIZES[count === 1 ? 'one' : large ? 'step' : 'three'];
  const li = (item, i) => {
    const up = upOf(ctx, item);
    const lying = item.photo && ctx.photo(item.photo.id)?.upright === false;
    const caption = item.photo?.caption;
    const picture = item.photo ? photo(ctx, { ...item.photo, caption: undefined }, { sizes, note }) : '';
    return `<li class="${[item.photo ? (lying ? 'lying' : 'upright') : !photos && 'bare', !item.photo && 'without'].filter(Boolean).join(' ')}" style="--i:${i}">${picture}
<div class="words">${hoch(ctx, { tag: 'h3', text: item.word, up })}
<div class="text">${blocks(ctx, item.rest)}${caption ? `\n${fact(ctx, { text: caption }, 'kh3-small')}` : ''}</div></div></li>`;
  };
  const cls = ['kh3-steps', large && 'kh3-steps--large', !photos && 'kh3-steps--words', count === 1 && 'kh3-steps--one'].filter(Boolean).join(' ');
  return `<ol class="${cls}" style="--n:${items.length};--both:${most(one)}">
${items.map(li).join('\n')}
</ol>`;
}

// Block: answers (kh3-answers): somebody asks, in the voice that asks, and the church answers in one word, as large as it is short, or in
// up to three words on two lines. A photo stands behind the words, before or behind the answer in the file: on a phone one reads the question and
// its answer first, on a wide screen the photo fills the place below the question.
export function answers(ctx, nodes) {
  const items = [];
  for (const n of nodes) {
    if (n.t === 'h') { items.push({ head: n, rest: [] }); continue; }
    if (!items.length) throw new BuildError(`content/${ctx.file}: In "::: answers" beginnt jede Frage mit einer Zeile wie "### Kann ich einfach kommen?".`);
    items.at(-1).rest.push(n);
  }
  return `<div class="kh3-answers">${items.map(({ head, rest }) => answer(ctx, `<h3>${inline(ctx, head.text)}</h3>`, rest)).join('\n')}</div>`;
}
const ANSWER = /^\*\*([^*]{2,23}[.!])\*\*$/;
const LINE = 13; // letters of an answer that still stand on one line
// "Ihr eigenes Programm." breaks where both lines are about as long. A number stays with the word before it: "Eichenstraße 61."
const linesOf = (word) => {
  const words = word.split(/ (?!\d)/);
  if (word.length <= LINE || words.length < 2) return [word];
  const broad = (c) => Math.max(...c.map((x) => em(x)));
  return words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]).sort((a, b) => broad(a) - broad(b))[0];
};
const says = (nodes) => nodes.find((n) => n.t !== 'img' && !isNote(n));
export const isAnswered = (nodes) => { const first = says(nodes); return first?.t === 'p' && ANSWER.test(first.parts[0] ?? ''); };
// lit: question and answer stand on the light, and the words below them on paper (page.mjs, section).
export function answer(ctx, question, nodes, { lit = false } = {}) {
  const first = says(nodes);
  const rest = nodes.filter((n) => n !== first);
  const [, raw] = ANSWER.exec(first?.parts?.[0] ?? '') ?? [];
  // An answer from facts.json, such as the street, is measured by its value, not by its name.
  const word = raw?.includes('{{') ? inlineText(inline(ctx, raw)).replace(/\u00a0/g, ' ') : raw;
  if (!word) throw new BuildError(`content/${ctx.file}: Unter "${inlineText(question)}" steht zuerst die Antwort in einem Wort oder in wenigen, fett und mit Punkt: **Ja.** Sie hat höchstens 24 Zeichen.`);
  const img = rest.find((n) => n.t === 'img');
  const note = img && rest.find(isNote);
  const more = [...(first.parts.length > 1 ? [{ ...first, parts: first.parts.slice(1) }] : []), ...rest.filter((n) => n !== img && n !== note)];
  const lines = linesOf(word);
  const picture = img ? `\n${photo(ctx, img, { cls: 'kh3-plate', sizes: SIZES.head, note })}` : '';
  return `<div class="kh3-answer${img ? ' has-photo' : ''}${lit ? ' lit' : ''}">${lit ? '<div class="field" aria-hidden="true"></div>\n' : ''}<div class="asks">${question}</div>
<div class="says"><p class="word rise${lines.length > 1 ? ' two' : ''}" style="--em:${Math.max(...lines.map((l) => em(l)), 1.6).toFixed(2)}">${lines.length > 1 ? lines.map((l) => `<span class="line">${inline(ctx, l)}</span>`).join(' ') : inline(ctx, word)}</p>
<div class="text">${more.map((n) => { const v = n.t === 'p' && n.parts.length === 1 && /^\*([^*]+)\*$/.exec(n.parts[0]); return v ? `<p class="kh3-voice">${inline(ctx, v[1])}</p>` : blocks(ctx, [n]); }).join('\n')}</div></div>${picture}</div>`;
}
