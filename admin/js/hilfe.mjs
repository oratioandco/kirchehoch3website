// The whole manual: half a page, in the form itself.

import { named } from './betreuung.mjs';
import { el } from './satz.mjs';

const TEXT = [
  ['Einen Termin ändern', 'Öffne „Termine und Angaben“. Fällt ein Sonntag aus, trag ihn dort ein. Neue Brunch-Termine auch. Vergangene Termine verschwinden von selbst.'],
  ['Ein Sonntag zu einer anderen Uhrzeit', 'Trag ihn unter „Termine und Angaben“ bei „Besondere Gottesdienste“ ein und such dort aus, dass der gewöhnliche Gottesdienst ausfällt.'],
  ['Einen Text ändern', 'Öffne die Seite und tipp auf den Satz. Farbig hinterlegte Worte wie die Uhrzeit kommen von selbst. Tipp darauf, dann kommst du dorthin, wo du sie änderst. So stimmt sie überall.'],
  ['Texte, die sich nicht ändern lassen', 'Grau hinterlegt sind Hilfe für Menschen in Not, der Schutz von Kindern, Geld und alles, womit man euch erreicht: Telefon, Adresse und E-Mail. Dort muss jedes Wort stimmen. Das ändert {wer} für euch. Schreib {wem} kurz. Uhrzeiten und Termine änderst du immer selbst.'],
  ['Ein Foto tauschen', 'Öffne die Seite, tipp unter dem Foto auf „Anderes Foto nehmen“, wähl eines vom Handy und tipp auf das Wichtigste. Nimm das Original aus der Kamera, nicht das aus WhatsApp. Ist das Licht zu gelb oder zu dunkel, steht daneben ein Vorschlag „Für die Website“. Alle, die man erkennt, müssen einverstanden sein, bei Kindern die Eltern. Wo das Foto aufgenommen wurde, wird nicht mit veröffentlicht.'],
  ['Speichern', 'Tipp oben auf „Speichern“. Unten steht immer, ob etwas noch nicht gespeichert ist und ob alles online ist. Online ist es nach etwa einer Minute. Stimmt etwas nicht, steht dort, was es ist. Die Website bleibt so lange, wie sie war. Kaputt machen kannst du nichts.'],
  ['Etwas ankündigen', 'Unter „Termine und Angaben“ bei „Ankündigung auf der Startseite“ suchst du aus, was ihr ankündigt, und den Tag dazu. Danach verschwindet sie von selbst. Fehlt dort etwas, ergänzt es {wer} für euch.'],
  ['Etwas rückgängig machen', 'Öffne „Letzte Änderungen“. Dort steht, wer was geändert hat, und bei jeder Änderung „Rückgängig machen“. Das nimmt nur diese eine zurück. Was danach kam, bleibt.'],
  ['Zu zweit', 'Hat jemand dieselbe Seite geändert, während du schreibst, sagt es dir das Formular. Merk dir deine Worte, tipp oben auf „Neu laden“ und trag sie noch einmal ein. So geht nichts verloren.'],
  ['Du kommst nicht weiter?', 'Dann hilft dir {wer} weiter. Schreib {wem} kurz. Jede frühere Fassung lässt sich zurückholen.'],
];
export const help = () => [el('h2', {}, 'So geht’s'), ...TEXT.flatMap(([a, b]) => [el('h3', {}, a), el('p', {}, named(b))])];
