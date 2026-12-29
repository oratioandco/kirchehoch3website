// What the line at the lower edge says. Drawn in stand.mjs, kept apart from it so that check-formular.mjs can read it without a browser.

import { nameOfPlace } from './offen.mjs';

export const clock = (s) => new Intl.DateTimeFormat('de', { timeZone: 'Europe/Berlin', weekday: 'short', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(s));

// s: stand.json. open: what is not saved (offen.mjs). expected: something was saved here just now and the server has not looked at it yet.
// Gives back the colour and the parts: a text, or { strong }, { list }, { to, text } for a way to a page, { row } for a line of its own.
export function sentence(s, open, expected) {
  const strong = (text) => ({ strong: text });
  const [left] = open.kept;
  const way = { to: left, text: 'Weitermachen' };
  // A change that was saved and did not get online comes first: nobody else notices it. What is open on this device is said below it.
  if (!expected && ['abgelehnt', 'stoerung'].includes(s.zustand)) {
    const also = open.here ? [{ row: ['Was du gerade schreibst, ist noch nicht gespeichert.'] }] : left ? [{ row: [`Auch „${nameOfPlace(left)}“ hast du geändert, aber nicht gespeichert. `, way] }] : [];
    if (s.zustand === 'stoerung') return ['prueft', strong('Die letzte Änderung ist gespeichert, aber noch nicht online.'), ' Auf dem Server klemmt gerade etwas. Er versucht es von selbst noch einmal. Steht das morgen immer noch hier, melde dich bei der Person, die eure Website betreut.', ...also];
    const now = open.here ? [] : [` Auf der Website steht weiter die Fassung von ${clock(s.online)}.`];
    const todo = open.here ? [] : ['Öffne die Stelle noch einmal, verbessere sie und speichere. Oder mach die Änderung rückgängig. Dann geht alles zusammen online.'];
    return [open.here ? 'abgelehnt kurz' : 'abgelehnt', strong('Die letzte Änderung ist gespeichert, aber nicht online.'), ...now, ...(open.here ? also : []), { list: s.gruende }, ...todo, ...(open.here ? [] : also)];
  }
  if (open.here) return ['offen', strong('Noch nicht gespeichert.'), ' Tipp auf „Speichern“.'];
  if (expected || s.zustand === 'prueft') return ['prueft', strong('Gespeichert.'), ' In etwa einer Minute ist es online.'];
  if (left) return ['offen', strong('Noch nicht online:'), ` „${nameOfPlace(left)}“ hast du geändert, aber nicht gespeichert. `, way];
  return ['online', `Alles ist online, Stand ${clock(s.seit)}.`];
}
