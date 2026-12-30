import { named } from '../../admin/js/betreuung.mjs';
import { LOCKED, PAGES } from '../../admin/js/felder.mjs';

// Out of the messages of the build and the checks: the sentences for people. The rest stays in the log.
const label = Object.fromEntries([...PAGES, ...LOCKED].map(([name, words]) => [name, words]));
const byFile = Object.fromEntries([...PAGES, ...LOCKED].map(([, words, path]) => [`${path.slice(1)}index.html`, words]));
export const clean = (s) => s.replace(/\\n/g, ' ').replace(/^([\w/-]*index\.html): /, (m, f) => (byFile[f] ? `Seite „${byFile[f]}“: ` : '')).replace(/content\/([\w-]+)\.md/g, (m, n) => (label[n] ? `Seite „${label[n]}“` : m)).replace(/“ gehört in facts\.json, nicht in den Text\..*/g, '“ steht im Text. Tage, Uhrzeiten und Preise gehören unter „Termine und Angaben“, dann stimmen sie überall.').replace(/\s*\(README[^)]*\)/g, '')
  .replace(/content\/facts\.json(,)? hat .*?Fehler\.\s*/g, '').replace(/(content\/)?facts\.json/g, '„Termine und Angaben“').replace(/Es wurde nichts geschrieben.*/g, '').replace(/Zeile \d+: /g, '').replace(/\b(\d{4})-(\d\d)-(\d\d)\b/g, (m, y, mo, d) => `${Number(d)}.${Number(mo)}.${y}`).replace(/bei ausfaelle\b/g, 'bei „Sonntage ohne Gottesdienst“').trim();
// A check of the program itself speaks English. Nobody in the church can do anything with that. Words quoted from the English page are no sign.
const german = (s) => !/\b(the|is|says|should|does|of|and|missing|belongs?|needs?|loads|has|wrong|size|after|no such)\b/.test(s.replace(/"[^"]*"|„[^“]*“|“[^”]*”/g, ''));
export function reasonsOf(text) {
  const failed = [...text.matchAll(/^\s*error: (?:\|-\n([\s\S]*?)\n\s*(?:code|name):|'([\s\S]*?)'\n|"([\s\S]*?)"\n|(.*)\n)/gm)].map((m) => clean((m[1] ?? m[2] ?? m[3] ?? m[4]).replace(/^\s+/gm, '').replace(/''/g, "'").split('\n+ actual')[0]));
  // A list of faults comes as the difference between two lists. Every fault stands in it on a line of its own.
  const listed = [...text.matchAll(/^\s*\+\s+[\'"](.*?)[\'"],?$/gm)].map((m) => clean(m[1].replace(/\\'/g, "'")));
  // A whole page is no sentence either: some checks give back what they have read.
  const said = [...new Set([...failed, ...listed])].filter((s) => s.length < 400 && /[a-zäöü]{3} [a-zäöüA-ZÄÖÜ]/.test(s) && !/^(Expected|The |Cannot|Missing|\w*Error)/.test(s) && german(s));
  return said.length ? said.slice(0, 5) : [named('Die Prüfung hat etwas gefunden, das sich nicht in einem Satz sagen lässt. Da hilft euch {wer} weiter. Schreib {wem} kurz.')];
}
