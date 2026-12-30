// How the checks read a finished page: its words, what waits in it for a later day, and what a browser shows on such a day.

import assert from 'node:assert/strict';

export const all = (re, s) => [...s.matchAll(re)];
export const decode = (s) => s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
export const noScripts = (html) => html.replace(/<(script|style)\b[\s\S]*?<\/\1>/g, '');
// The sign that ends a word stands at the word, also when the word is marked and the sign is not.
export const textOf = (html) => decode(noScripts(html).replace(/<!--[\s\S]*?-->/g, '').replace(/(?:<\/(?:span|a|em|strong|time)>)+(?=[.,:;!?])/g, '').replace(/<wbr[^>]*>/g, '').replace(/<[^>]+>/g, ' ')).replace(/[\s\u00a0]+/g, ' ');
// The sentences that wait for a later day: those of the first window in the head, all others at the end of the page. A number means the words
// of that step again.
export const laterOf = (html) => {
  const parts = [/\}\)\((\{"[\s\S]*?\]\]\})\)<\/script>/, /kh3Today\((\{"[\s\S]*?\]\]\})\)<\/script>/].map((re) => JSON.parse(re.exec(html)?.[1] ?? '{}'));
  for (const n of Object.keys(parts[0])) assert.ok(!(n in parts[1]), `place ${n} is written twice`);
  return Object.fromEntries(Object.entries({ ...parts[0], ...parts[1] }).map(([n, steps]) => [n, steps.map(([d, w]) => [d, typeof w === 'number' ? steps[w][1] : w])]));
};
export const waiting = (html) => Object.values(laterOf(html)).flat().map(([, h]) => h).join('\n');
// What a browser shows on a day: the same steps as js/today.js, without a browser.
export function onDay(html, day) {
  const later = laterOf(html);
  let s = noScripts(html).replace(/^[\s\S]*<body/, '<body');
  for (let m; (m = /<!--(\d+)-->/.exec(s));) {
    const end = s.indexOf(`<!--/${m[1]}-->`, m.index);
    const inside = s.slice(m.index + m[0].length, end);
    const step = later[m[1]].filter(([d]) => d <= day).at(-1);
    s = s.slice(0, m.index) + (step ? step[1] : inside) + s.slice(end + `<!--/${m[1]}-->`.length);
  }
  return s.replace(/<!--.*?-->/g, '').replace(/\s+/g, ' ').replace(/ ?(<[^>]+>) ?/g, '$1');
}
