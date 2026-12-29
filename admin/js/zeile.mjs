// What the line at the lower edge says. Drawn in stand.mjs, kept apart from it so that check-formular.mjs can read it without a browser.

import { nameOfPlace } from './offen.mjs';

export const clock = (s) => new Intl.DateTimeFormat('de', { timeZone: 'Europe/Berlin', weekday: 'short', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(s));

// s: stand.json, with the version the server is done with. newest: the version of the store. As long as they differ, something is on its way,
// however many were saved one after the other. saved: something was saved here just now, and the store has not been asked since.
export const behind = (s, newest, saved = false) => saved || Boolean(newest && s.fassung !== newest);

// s: stand.json. open: what is not saved (offen.mjs), and why it cannot be (nein.mjs). expected: something is on its way (behind).
// Gives back the colour and the parts: a text, or { strong }, { list }, { to, text } for a way to a page, { spot } for the way to a fault, { row } for a line of its own.
export function sentence(s, open, expected) {
  const strong = (text) => ({ strong: text });
  const [left] = open.kept;
  const way = { to: left, text: 'Weitermachen' };
  // The nearest fault is the one somebody has in front of them.
  if (open.here && open.wrong) return ['offen', strong('Noch nicht gespeichert.'), ` ${open.wrong} `, { spot: 'Zur Stelle' }];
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
