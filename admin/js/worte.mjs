// What is wrong with the words of a page, sentence by sentence: too long for its place, a number or a mailbox that is not the church's, a time
// typed by hand, a sign nobody sees. The form says it while somebody writes. The door of the store and the program that publishes ask again.

import { asRead, byHand, mobiles, oddSign, outOfDate, strange } from '../../build/regeln.mjs';
import { rawFacts } from './angaben.mjs';
import { named } from './betreuung.mjs';
import { ownWords } from './fest.mjs';
import { tooLong } from './mass.mjs';
import { chipsOf, places } from './text.mjs';
import { SIGN, saysStrange } from './werte.mjs';

export const LONG = { ueberschrift: 60, klein: 60, gross: 60, punkt: 400, link: 80, absatz: 900, foto: 200 };
export const notAnyMore = (s) => named(`„${outOfDate(s)}“ gehört zu einer alten Adresse oder Uhrzeit der Gemeinde und kommt nicht auf die Website. Stimmt es doch wieder, macht das {wer} für euch. Schreib {wem} kurz.`);
// Right today, but nobody finds it again when it changes. So it comes by itself or stands in another place.
const LATER = ', sonst steht es irgendwann falsch da.';
const OWN = { 'E-Mail-Adresse': 'eure eigene E-Mail-Adresse', Telefonnummer: 'eure eigene Telefonnummer', Adresse: 'eure eigene Adresse' };
const typed = ({ what, words }) => named(what === 'Einmal' ? `„${words.trim()}“ stimmt nur für kurze Zeit, und dieser Satz bleibt stehen, bis ihn jemand löscht. Was nur einmal gilt, kündigst du unter „Termine und Angaben“ an, bei „Ankündigung auf der Startseite“. Danach verschwindet es von selbst.` : `„${words.trim()}“ bitte nicht in den Text schreiben${LATER} ${{
  Datum: 'Einen Termin trägst du unter „Termine und Angaben“ ein. Für etwas Einmaliges gibt es dort die Ankündigung.', Preis: 'Die Preise der Freizeit änderst du unter „Termine und Angaben“. Jeden anderen trägt {wer} für euch ein.',
  Adresse: 'Eine andere Adresse als eure eigene trägt {wer} für euch ein. Schreib {wem} kurz.' }[what === 'Uhrzeit' ? 'Datum' : what] ?? 'Soll es auf die Website, macht das {wer} für euch. Schreib {wem} kurz.'}`);
// The church's own: nobody has to look for a mistake in it.
const ours = ({ what, words }) => `„${words.trim()}“ ist ${OWN[what]}. Sie steht schon auf der Seite „Kontakt“. Tipp sie hier bitte nicht noch einmal ein${LATER}`;

// The words of one place without the facts and the ways of its links. A fact leaves a sign behind, so that nothing grows together.
const bare = (s) => s.replace(/\{\{[^}]*\}\}/g, '').replace(/\]\([^)]*\)/g, ']');
const filled = (s) => s.replace(/\{\{[^}]*\}\}/g, 'x').replace(/\]\([^)]*\)/g, ']');
function faultsOf({ kind, most, answer }, text, known, own) {
  // The length first: no other rule ever reads more than that. Where a place says how much room it has, the stars around a word do not count.
  const seen = bare(text);
  const size = most ? seen.replace(/\*/g, '').length : seen.length;
  const room = most ?? LONG[kind];
  if (size > room) return [`${tooLong(size, room)}${kind === 'absatz' && !most ? ' Oder mach zwei Absätze daraus.' : ''}`];
  if (answer && !/^.{2,}[.!]$/.test(text.trim())) return ['Diese Antwort steht sehr groß und endet mit einem Punkt oder einem Ausrufezeichen, zum Beispiel: Ja.'];
  if (oddSign(text)) return [SIGN];
  // A line of strokes, for instance, which means something in the file and nothing on the page.
  if (text.trim() && !/[\p{L}\p{N}\p{ExtPict}]/u.test(text)) return ['Hier stehen nur Zeichen und kein Wort. Schreib einen Satz oder entfern die Stelle.'];
  const out = [];
  if (mobiles(asRead(seen)).length) out.push('Hier steht eine Handynummer. Auf die Website kommt nur die Nummer der Gemeinde.');
  if (outOfDate(seen)) out.push(notAnyMore(seen));
  if (out.length) return out;
  const hand = byHand(text);
  const odd = strange(filled(text), known);
  const one = odd ?? hand;
  if (!one) return out;
  if (OWN[one.what] && own && (own.places.includes(one.words) || (one.what !== 'Adresse' && !strange(one.words, own.words)))) return [ours(one)];
  return [odd ? saysStrange(odd) : typed(hand)];
}

// source: the page. known: pages that count as they are, from before the change and of the owner, in this order. Which numbers and mailboxes may
// stand in a sentence, only the last of them says, and there only its words, not where its links lead. facts: to know the church's own.
// Gives back [[line, what is wrong and what to do], …].
export function wordFaults(source, known, facts = rawFacts()) {
  const pages = [known].flat().filter(Boolean);
  // A line without a word, such as a bare number, is a paragraph like any other.
  const kindOf = (p) => (p.kind === 'wert' && !chipsOf(p.text).length ? 'absatz' : p.kind);
  const wordsOf = (t) => places(t).flatMap((p) => (p.kind === 'foto' ? [p.alt] : kindOf(p) in LONG ? [p.text] : []));
  const old = new Set(pages.flatMap(wordsOf));
  const all = pages.length ? wordsOf(pages.at(-1)).map(filled).join('\n') : '';
  const g = facts?.gemeinde;
  const own = g && { words: asRead(ownWords(facts)), places: [g.strasse, `${g.plz} ${g.stadt}`, `${g.plz} ${g.ort}`] };
  return places(source).flatMap((p) => {
    const text = p.kind === 'foto' ? p.alt : p.text;
    return kindOf(p) in LONG && !old.has(text) ? faultsOf({ ...p, kind: kindOf(p) }, text, all, own).map((s) => [p.line, s]) : [];
  });
}
