// The rule for the closed places of a page (build/bereiche.mjs): a place is closed, not a word. An area holds whole sections, from one heading
// to the next, wherever a page is about help for people in need, the protection of children, mailboxes, money or legal text. Nobody but the
// owner changes a letter there, and no text, photo or heading comes to it. One place has room for a photo of the church's own and for nothing
// else: below the sentence of the room on the start page (roomBelow in text.mjs). One rule, three readers: the form before it saves, the door of
// the store, the program that publishes. They all come here by builtAnew (fest.mjs); the form asks once more to say it in a sentence.

import { areasOf } from '../../build/bereiche.mjs';
import { CLOSED } from './felder.mjs';
import { addAfter, photosBelow, places, roomBelow } from './text.mjs';

const about = (kind) => CLOSED[kind] ?? 'feste Stelle';

// The areas to the letter, and how much stands beside them in the same sections: today nothing (check-geschlossen.mjs), and it stays so.
function read(source) {
  const lines = source.split('\n');
  const areas = areasOf(source).map((a) => ({ ...a, text: lines.slice(a.from, a.to + 1).join('\n') }));
  let n = 0;
  const section = lines.map((l) => { if (l.trim().startsWith('## ')) n += 1; return n; });
  // The mark above a heading still belongs to the section before it, and closes nothing there.
  const shut = new Map(areas.flatMap((a) => section.slice(a.from + 1, a.to).map((k) => [k, a])));
  const room = new Set(areas.filter((a) => roomBelow(lines, a)).map((a) => photosBelow(lines, a)[0]));
  const beside = places(source).filter((p) => !['fest', 'flaeche', 'titel'].includes(p.kind) && !room.has(p.line) && shut.has(section[p.line]));
  return { areas, beside, areaAt: (p) => shut.get(section[p.line]) };
}

// before: the page to go by. Nothing, or { kind, line, what }: what is wrong, and where it stands in the page of now.
export function closedFault(before, now) {
  const [a, b] = [read(before), read(now)];
  if (!a.areas.length && !b.areas.length) return null;
  const i = Array.from({ length: Math.max(a.areas.length, b.areas.length) }, (_, k) => k).find((k) => a.areas[k]?.text !== b.areas[k]?.text);
  if (i !== undefined) return { kind: (a.areas[i] ?? b.areas[i]).kind, line: b.areas[i]?.from ?? 0, what: 'anders' };
  if (b.beside.length <= a.beside.length) return null;
  const { kind, from } = b.areaAt(b.beside.at(-1));
  return { kind, line: from, what: 'neu' };
}
// For whoever reads it: in the form, at the door, and as the reason why something does not get online.
export const closedWords = ({ kind, what }) => (what === 'neu' ? `Im Abschnitt „${about(kind)}“ steht etwas Neues. Dort kommt nichts dazu` : `Die Stelle „${about(kind)}“ ist anders`);
export const mayAdd = (first, text, place) => !closedFault(first, addAfter(text, place));

// ----- for the owner, who changes the areas in the own folder

const content = (source) => areasOf(source).map((a) => source.split('\n').slice(a.from, a.to + 1).join('\n'));
export const sameAreas = (a, b) => JSON.stringify(content(a)) === JSON.stringify(content(b));
// The stored page with the closed areas of the own one, the whole area each time, in their order. Nothing if they do not pair up.
export function withAreas(own, stored) {
  const [mine, theirs] = [own, stored].map(areasOf);
  const from = own.split('\n');
  let lines = stored.split('\n');
  const block = (a) => from.slice(a.from, a.to + 1);
  if (mine.map((a) => a.kind).join() === theirs.map((a) => a.kind).join()) {
    for (const [i, a] of [...theirs.entries()].reverse()) lines.splice(a.from, a.to - a.from + 1, ...block(mine[i]));
    return lines.join('\n');
  }
  // One side has marks the other does not have: then the words themselves say where an area begins and ends. They must be there, once.
  const marks = new Set(theirs.flatMap((a) => [a.from, a.to]));
  lines = lines.filter((_, i) => !marks.has(i));
  let next = 0;
  for (const a of mine) {
    const inner = block(a).slice(1, -1);
    const found = lines.flatMap((_, i) => (inner.every((l, k) => lines[i + k] === l) ? [i] : []));
    if (found.length !== 1 || found[0] < next) return null;
    lines.splice(found[0], inner.length, ...block(a));
    next = found[0] + inner.length + 2;
  }
  return lines.join('\n');
}
