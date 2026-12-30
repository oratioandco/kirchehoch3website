// "Hoch" (hoch): a word on its line, and raised behind it its When, as one says the 3 in "Kirche hoch drei". Raised is always a When, never
// anything else: "Brunch." with the next real day, "Essen." with "gleichzeitig", "Wer wir sind." with the year.
//
// In a content file it is one line below the headline, "^ brunch" or "^ seit {{gemeinde.seit}}". The size follows from the letters
// (breite.mjs), so whatever somebody writes fills its line and never breaks inside a word.

import { esc, formatDate, inline, inlineText, tie } from './render.mjs';
import { raised } from './breite.mjs';
import { onNext } from './naechster.mjs';
import { BuildError } from './error.mjs';

const MOST = 18; // letters of a When: more would no longer be a small thing behind a large one
export function noLonger(ctx, word, up) {
  if (up.length > MOST) throw new BuildError(`content/${ctx.file}: Hinter "${word}" steht hochgestellt "${up}". Das ist zu lang. Es sind höchstens ${MOST} Zeichen und immer ein Wann.`);
  return up;
}

// A big letter stands a little to the right of its left edge, and every letter by another width. So that headline and text begin on one
// line, the first line is moved by the width its first letter needs: upright and italic, in thousandths of the size.
const PULL = {
  upright: { A: 15, Ä: 15, B: -34, C: -43, D: -34, E: -34, F: -34, G: -43, H: -34, I: -34, J: 23, K: -34, L: -34, M: -35, N: -35, O: -43, P: -34, R: -34, S: -55, T: -25, U: -19, V: 12, W: 12, Z: -39, 1: -20, 2: -40, 3: -40, 4: -20, 5: -45, 6: -45, 7: -30, 8: -45, 9: -40 },
  italic: { A: 87, B: 33, C: -51, D: 30, F: 35, G: -50, H: 62, I: 33, J: 144, K: 33, S: 18, W: -86, 1: -20, 2: 20, 3: 45, 7: -60 },
};
const pullOf = (text, voice) => { const n = PULL[voice][text[0]]; return n ? `--pull:${n / 1000}em` : ''; };
export const pull = (text, voice, more = '') => { const css = [pullOf(text, voice), more].filter(Boolean).join(';'); return css && ` style="${css}"`; };

// One word (or a short headline) with its When. up: { text, date } or null.
export function hoch(ctx, { tag = 'h2', text, up, cls = '', more = '' }) {
  const voice = /^\*[^*]+\*$/.test(text) ? 'italic' : 'upright';
  const word = inlineText(inline(ctx, text)).replace(/\u00a0/g, ' ');
  const when = up && (up.date ? `<time datetime="${up.date}">${esc(up.text)}</time>` : esc(up.text));
  return `<div class="hoch${cls && ` ${cls}`}" style="${[pullOf(word, voice), raised(word, up?.text, voice)].filter(Boolean).join(';')}"><${tag}>${inline(ctx, tie(text))}${more}</${tag}>${when ? `\n<p class="tag"><span>${when}</span></p>` : ''}</div>`;
}
const NB = '\u00a0';
const dayOf = (s, lang) => ({ text: formatDate(s.datum, lang, 'ohne_jahr').replace(' ', NB), date: s.datum });

// The headline with the line below it that begins with ^. "brunch", "sonntag" and "gottesdienst" are the next one of its kind and change by
// themselves; everything else stands as it is written.
export function withDay(ctx, head, how = {}) {
  const draw = (up) => hoch(ctx, { text: head.text, up, ...how });
  if (!head.up) return draw(null);
  const only = { brunch: ['brunch'], sonntag: ['usual', 'brunch'], gottesdienst: ['usual', 'brunch', 'special'] }[head.up];
  if (only) return onNext(ctx, only, (s) => draw(s ? dayOf(s, ctx.lang) : null));
  return draw({ text: noLonger(ctx, head.text, inlineText(inline(ctx, head.up))) });
}
