// The whole manual: half a page, in the form itself.

import { el } from './satz.mjs';

const TEXT = [
  ['Einen Termin ändern', 'Öffne „Termine und Angaben“. Fällt ein Sonntag aus, trag ihn dort ein. Neue Brunch-Termine auch. Vergangene Termine verschwinden von selbst.'],
  ['Ein Sonntag zu einer anderen Uhrzeit', 'Trag ihn unter „Termine und Angaben“ bei „Besondere Gottesdienste“ ein und such dort aus, dass der gewöhnliche Gottesdienst ausfällt.'],
  ['Einen Text ändern', 'Öffne die Seite und tipp auf den Satz. Farbig hinterlegte Worte wie die Uhrzeit kommen von selbst. Tipp darauf, dann kommst du dorthin, wo du sie änderst. So stimmt sie überall.'],
  ['Ein Foto tauschen', 'Öffne die Seite, tipp unter dem Foto auf „Anderes Foto nehmen“, wähl eines vom Handy und schieb es zurecht. Alle, die man erkennt, müssen einverstanden sein, bei Kindern die Eltern. Wo das Foto aufgenommen wurde, wird nicht mit veröffentlicht.'],
  ['Speichern', 'Tipp oben auf „Speichern“. Unten steht immer, ob etwas noch nicht gespeichert ist und ob alles online ist. Das dauert etwa eine Minute. Stimmt etwas nicht, steht dort, was es ist. Die Website bleibt so lange, wie sie war. Kaputt machen kannst du nichts.'],
  ['Etwas rückgängig machen', 'Öffne „Letzte Änderungen“. Dort steht, wer was geändert hat, und bei jeder Änderung „Rückgängig machen“. Das nimmt nur diese eine zurück. Was danach kam, bleibt.'],
  ['Zu zweit', 'Hat jemand dieselbe Seite geändert, während du schreibst, sagt es dir das Formular. Merk dir deine Worte, tipp oben auf „Neu laden“ und trag sie noch einmal ein. So geht nichts verloren.'],
  ['Du kommst nicht weiter?', 'Melde dich bei der Person, die eure Website betreut. Sie kann jede frühere Fassung zurückholen.'],
];
export const help = () => [el('h2', {}, 'So geht’s'), ...TEXT.flatMap(([a, b]) => [el('h3', {}, a), el('p', {}, b)])];
