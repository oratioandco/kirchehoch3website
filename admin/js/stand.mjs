// Says at the lower edge what became of the last change: being checked, online, or refused, with the reason. The server writes it into
// stand.json. It holds no names, because anybody can read it.

import { el } from './satz.mjs';

const bar = document.getElementById('stand');
const clock = (s) => new Intl.DateTimeFormat('de', { timeZone: 'Europe/Berlin', weekday: 'short', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(s));
new ResizeObserver(() => document.documentElement.style.setProperty('--stand', `${bar.offsetHeight}px`)).observe(bar);
let timer = 0;
let until = 0;
let expected = '';
let last = null;
// Always in sight, because on the phone they are hidden behind a sign.
const ways = () => [['aenderungen', 'Letzte Änderungen'], ['so-gehts', 'So geht’s']].flatMap(([id, label]) => [' ', el('a', { href: `#/pages/${id}` }, label)]);
const show = (kind, ...parts) => { bar.hidden = false; bar.className = kind; bar.replaceChildren(...parts); };

export async function look() {
  const s = await fetch('stand.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (!s) { bar.hidden = true; return null; }
  if (expected && s.fassung === expected && s.zustand !== 'prueft') show('prueft', 'Gespeichert. Die Website wird gleich geprüft und neu gebaut …');
  else if (s.zustand === 'prueft') { expected = ''; show('prueft', 'Gespeichert. Die Website wird gerade geprüft und neu gebaut. Das dauert etwa eine Minute.'); } else if (s.zustand === 'online') {
    expected = '';
    show('online', `Alles ist online, Stand ${clock(s.seit)}. `, el('a', { href: '..', target: '_blank', rel: 'noopener' }, 'Website ansehen'), ...ways());
  } else if (s.zustand === 'stoerung') {
    expected = '';
    show('prueft', el('strong', {}, 'Deine Änderung ist gespeichert, aber noch nicht online.'), ' Auf dem Server klemmt gerade etwas. Er versucht es von selbst noch einmal. Steht das morgen immer noch hier, melde dich bei der Person, die eure Website betreut.', ...ways());
  } else {
    expected = '';
    show('abgelehnt', el('strong', {}, 'Die letzte Änderung ist gespeichert, aber nicht online.'), ` Auf der Website steht weiter die Fassung von ${clock(s.online)}.`,
      el('ul', {}, ...s.gruende.map((g) => el('li', {}, g))), 'Öffne die Stelle noch einmal, verbessere sie und speichere. Oder mach die Änderung rückgängig. Dann geht alles zusammen online.', ...ways());
  }
  last = s;
  return s;
}
// Whoever goes on to another place reads what is true now, also when somebody else has saved.
addEventListener('hashchange', () => { if (last) look(); });
// After something was undone the editor has to read everything anew. What was online before is remembered over that.
const KEY = 'kh3-warten';
export function afterReload() { sessionStorage.setItem(KEY, last?.fassung ?? ''); location.reload(); }
export function watch(saved = false) {
  const waiting = sessionStorage.getItem(KEY);
  sessionStorage.removeItem(KEY);
  if (saved || waiting) { expected = waiting || (last?.fassung ?? ''); until = Date.now() + 5 * 60e3; show('prueft', 'Gespeichert. Die Website wird gleich geprüft und neu gebaut …'); }
  clearTimeout(timer);
  const again = async () => { const s = await look(); timer = setTimeout(again, s?.zustand === 'prueft' || expected || Date.now() < until ? 3000 : 30000); };
  timer = setTimeout(again, saved || waiting ? 2000 : 0);
}
