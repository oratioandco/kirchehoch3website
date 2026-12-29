// The whole manual: half a page, in the form itself.

import { el } from './satz.mjs';

const TEXT = [
  ['Einen Termin ändern', 'Öffne „Termine und Angaben“. Fällt ein Sonntag aus, trag ihn dort ein. Neue Brunch-Termine und besondere Gottesdienste auch. Vergangene Termine verschwinden von selbst.'],
  ['Einen Text ändern', 'Öffne die Seite und tipp auf den Satz. Farbig hinterlegte Worte wie die Uhrzeit kommen von selbst. Tipp darauf, dann steht da, wo du sie änderst. So stimmt sie überall.'],
  ['Ein Foto tauschen', 'Öffne die Seite, tipp unter dem Foto auf „Anderes Foto nehmen“, wähl eines vom Handy und schieb es zurecht. Alle, die man erkennt, müssen einverstanden sein, bei Kindern die Eltern. Wo das Foto aufgenommen wurde, wird nicht mit veröffentlicht.'],
  ['Speichern', 'Tipp oben auf „Speichern“. Unten siehst du dann, ob alles online ist. Das dauert etwa eine Minute. Stimmt etwas nicht, steht dort, was es ist. Die Website bleibt so lange, wie sie war. Kaputt machen kannst du nichts.'],
  ['Etwas rückgängig machen', 'Öffne die Stelle und dann den „Verlauf“: am Handy über die drei Punkte oben, am Computer über die kleine Uhr rechts. Such die frühere Fassung aus und tipp auf „Diese Fassung zurückholen“. Dann speichern.'],
  ['Zu zweit', 'Ändert jemand dieselbe Seite wie du, fragt dich das Formular beim Speichern. Brich dann ab, tipp oben auf „Eintrag neu laden“ und trag deine Änderung noch einmal ein. Sonst geht die andere verloren.'],
  ['Du kommst nicht weiter?', 'Melde dich bei der Person, die eure Website betreut. Sie kann jede frühere Fassung zurückholen.'],
];
export const help = () => [el('h2', {}, 'So geht’s'), ...TEXT.flatMap(([a, b]) => [el('h3', {}, a), el('p', {}, b)])];
