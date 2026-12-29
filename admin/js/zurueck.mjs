// Takes one change back and leaves alone what was changed after it. before and after: the file around that change. now: as it is today.
// Gives back what the file says then, and the names of what stays as it is, because somebody has changed it once more since.

import { TABS } from './felder.mjs';
import { complete, inOrder, write } from './fakten.mjs';
import { builtAnew } from './fest.mjs';
import { stamp } from './text.mjs';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const plain = (v) => v && typeof v === 'object' && !Array.isArray(v);

// Where the lines of a stand in b, as far as both have them in the same order.
function matched(a, b) {
  const n = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i -= 1) for (let j = b.length - 1; j >= 0; j -= 1) n[i][j] = a[i] === b[j] ? n[i + 1][j + 1] + 1 : Math.max(n[i + 1][j], n[i][j + 1]);
  const at = new Map();
  for (let [i, j] = [0, 0]; i < a.length && j < b.length;) { if (a[i] === b[j]) { at.set(i, j); i += 1; j += 1; } else if (n[i + 1][j] >= n[i][j + 1]) i += 1; else j += 1; }
  return at;
}
// The lines of a page. A spot goes back only as a whole, and only where it still stands the way the change left it.
export function linesBack(before, after, now) {
  const [old, today] = [matched(after, before), matched(after, now)];
  const todo = [];
  let stays = 0;
  let [i0, j0] = [-1, -1];
  for (const [i1, j1] of [...old, [after.length, before.length]]) {
    const [gone, back] = [i1 - i0 - 1, before.slice(j0 + 1, j1)];
    if (gone || back.length) {
      const from = i0 < 0 ? 0 : today.has(i0) ? today.get(i0) + 1 : today.has(i1) ? today.get(i1) - gone : i1 === after.length ? now.length - gone : -1;
      const whole = from >= 0 && Array.from({ length: gone }, (_, k) => today.get(i0 + 1 + k)).every((at, k) => at === from + k);
      if (whole) todo.push([from, gone, back]); else if (!same(now.slice(from, from + back.length), back)) stays += 1;
    }
    [i0, j0] = [i1, j1];
  }
  const out = [...now];
  for (const [from, gone, back] of todo.reverse()) out.splice(from, gone, ...back);
  return [out, stays];
}
// The rows of a list have no fixed place, so each goes back by itself.
function rowsBack(before, after, now) {
  const [b, a, out] = [before, after, now].map((l) => l.map((x) => JSON.stringify(x)));
  const [came, went] = [a.filter((x) => !b.includes(x)), b.filter((x) => !a.includes(x))];
  let stays = false;
  for (let k = 0; k < Math.max(came.length, went.length); k += 1) {
    const at = came[k] === undefined ? out.length : out.indexOf(came[k]);
    if (at < 0) { stays ||= !out.includes(went[k]); continue; }
    out.splice(at, came[k] === undefined ? 0 : 1, ...(went[k] === undefined || out.includes(went[k]) ? [] : [went[k]]));
  }
  return [out.map((s) => JSON.parse(s)), stays];
}
function named(path) {
  let fields = TABS.flatMap((t) => t.fields);
  const out = [];
  for (const k of path) { const f = fields?.find((x) => x.name === k); if (!f) break; if (out.at(-1) !== f.label) out.push(f.label); fields = f.fields; }
  return out.join(', ');
}
function factsBack(b, a, n, path, stays) {
  if (same(b, a) || same(n, b)) return n;
  if (same(n, a)) return b;
  if ([b, a, n].every(Array.isArray)) { const [list, left] = rowsBack(b, a, n); if (left) stays.push(named(path)); return list; }
  if ([b, a, n].every(plain)) return Object.fromEntries([...new Set([...Object.keys(n), ...Object.keys(b)])].map((k) => [k, factsBack(b[k], a[k], n[k], [...path, k], stays)]).filter(([, v]) => v !== undefined));
  stays.push(named(path));
  return n;
}
export function takeBack(path, before, after, now) {
  if (path.endsWith('.json')) {
    const stays = [];
    const f = factsBack(...[before, after, now].map((s) => JSON.parse(s)), [], stays);
    return [write(inOrder(complete(f, f))), [...new Set(stays)].filter(Boolean)];
  }
  // The day of the change stands in every page, and every change touches it.
  const [b, a, n] = [before, after, now].map((s) => stamp(s, '').split('\n'));
  const [lines, stays] = linesBack(b, a, n);
  const text = stamp(lines.join('\n'));
  return builtAnew(before, text) && builtAnew(now, text) ? [now, ['Diese Seite']] : [text, stays ? [stays === 1 ? 'Eine Stelle' : `${stays} Stellen`] : []];
}
