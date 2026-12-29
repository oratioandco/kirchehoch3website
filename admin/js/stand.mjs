// Says at the lower edge what became of the last change: being checked, online, or refused, with the reason. The server writes it into
// stand.json. It holds no names, because anybody can read it.

import { help } from './hilfe.mjs';
import { nameOfPlace, saved as forget, unsaved } from './offen.mjs';
import { el } from './satz.mjs';

const bar = document.getElementById('stand');
const clock = (s) => new Intl.DateTimeFormat('de', { timeZone: 'Europe/Berlin', weekday: 'short', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(s));
new ResizeObserver(() => document.documentElement.style.setProperty('--stand', `${bar.offsetHeight}px`)).observe(bar);
let timer = 0;
let until = 0;
let expected = '';
let last = null;
// The help opens over the form. So nobody leaves a change behind for it, and "Schließen" leads back to where one was.
function openHelp() {
  const close = () => { box.close(); box.remove(); };
  const box = el('dialog', { class: 'hilfe-fenster', 'aria-label': 'So geht’s' }, el('div', { class: 'kh3 hilfe' }, ...help(), el('button', { type: 'button', class: 'haupt', onclick: close }, 'Schließen')));
  box.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  document.body.append(box);
  box.showModal();
  box.scrollTop = 0;
}
// Always in sight, because on the phone they are hidden behind a sign.
const nav = el('nav', {}, el('a', { href: '..', target: '_blank', rel: 'noopener' }, 'Zur Website'), el('a', { href: '#/pages/aenderungen' }, 'Letzte Änderungen'), el('button', { type: 'button', onclick: openHelp }, 'So geht’s'));
const said = el('div', { class: 'gesagt' });
bar.append(said, nav);
let shown = '';
const show = (kind, ...parts) => {
  const now = `${kind}|${parts.map((p) => p.outerHTML ?? p).join('')}`;
  // Said once, not every half second, also to whoever has the page read aloud.
  if (now !== shown) { shown = now; bar.className = kind; said.replaceChildren(...parts); }
  bar.hidden = false;
};
const strong = (s) => el('strong', {}, s);

function draw() {
  const s = last;
  if (!s) { bar.hidden = true; return; }
  const open = unsaved();
  const reasons = () => el('ul', {}, ...s.gruende.map((g) => el('li', {}, g)));
  if (open.here) show('offen', strong('Noch nicht gespeichert.'), ' Tipp auf „Speichern“.', ...(s.zustand === 'abgelehnt' && !expected ? [reasons()] : []));
  else if (expected || s.zustand === 'prueft') show('prueft', strong('Gespeichert.'), ' In etwa einer Minute ist es online.');
  else if (open.kept.length) {
    const [name] = open.kept;
    show('offen', strong('Noch nicht online:'), ` „${nameOfPlace(name)}“ hast du geändert, aber nicht gespeichert. `, el('a', { href: `#/collections/_singletons/entries/${name}` }, 'Weitermachen'));
  } else if (s.zustand === 'online') show('online', `Alles ist online, Stand ${clock(s.seit)}.`);
  else if (s.zustand === 'stoerung') show('prueft', strong('Deine Änderung ist gespeichert, aber noch nicht online.'), ' Auf dem Server klemmt gerade etwas. Er versucht es von selbst noch einmal. Steht das morgen immer noch hier, melde dich bei der Person, die eure Website betreut.');
  else show('abgelehnt', strong('Die letzte Änderung ist gespeichert, aber nicht online.'), ` Auf der Website steht weiter die Fassung von ${clock(s.online)}.`, reasons(), 'Öffne die Stelle noch einmal, verbessere sie und speichere. Oder mach die Änderung rückgängig. Dann geht alles zusammen online.');
}

export async function look() {
  const s = await fetch('stand.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (s && !(expected && s.fassung === expected && s.zustand !== 'prueft')) expected = '';
  last = s;
  draw();
  return s;
}
// Whoever goes on to another place reads what is true now, also when somebody else has saved.
addEventListener('hashchange', () => { if (last) look(); });
setInterval(() => { if (last) draw(); }, 500);
// After something was undone the editor has to read everything anew. What was online before is remembered over that.
const KEY = 'kh3-warten';
export function afterReload() { sessionStorage.setItem(KEY, last?.fassung ?? ''); location.reload(); }
export function watch(saved = false) {
  const waiting = sessionStorage.getItem(KEY);
  sessionStorage.removeItem(KEY);
  if (saved) forget();
  if (saved || waiting) { expected = waiting || (last?.fassung ?? ''); until = Date.now() + 5 * 60e3; draw(); }
  clearTimeout(timer);
  const again = async () => { const s = await look(); timer = setTimeout(again, s?.zustand === 'prueft' || expected || Date.now() < until ? 3000 : 30000); };
  timer = setTimeout(again, saved || waiting ? 2000 : 0);
}
