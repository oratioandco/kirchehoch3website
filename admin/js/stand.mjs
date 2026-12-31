// Says at the lower edge what became of the last change: being checked, online, or refused, with the reason. The server writes it into
// stand.json. It holds no names, because anybody can read it.

import { help } from './hilfe.mjs';
import { changes, me, newest } from './ablage.mjs';
import { toSpot, wrong } from './nein.mjs';
import { saved as forget, unsaved } from './offen.mjs';
import { el } from './satz.mjs';
import { goOn } from './wege.mjs';
import { behind, sentence, whose } from './zeile.mjs';

const bar = document.getElementById('stand');
new ResizeObserver(() => document.documentElement.style.setProperty('--stand', `${bar.offsetHeight}px`)).observe(bar);
let timer = 0;
let until = 0;
let expected = false;
let last = null;
let theirs = '';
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
  if (now !== shown) { shown = now; bar.className = kind; said.replaceChildren(...parts); said.scrollTop = 0; }
  bar.hidden = false;
};
const part = (p) => (p.strong ? el('strong', {}, p.strong) : p.list ? el('ul', {}, ...p.list.map((g) => el('li', {}, g))) : p.row ? el('p', {}, ...p.row.map(part)) : p.to ? el('a', { href: `#/collections/_singletons/entries/${p.to}`, onclick: goOn }, p.text) : p.changes ? el('a', { href: '#/pages/aenderungen' }, p.changes) : p.spot ? el('button', { type: 'button', onclick: toSpot }, p.spot) : p);

function draw() {
  if (!last) { bar.hidden = true; return; }
  const [kind, ...parts] = sentence(last, { ...unsaved(), wrong: wrong(), theirs }, expected);
  show(kind, ...parts.map(part));
}
// Whoever throws something away and leaves at once must not read afterwards that it is still open.
document.addEventListener('click', () => { draw(); for (const ms of [50, 250]) setTimeout(draw, ms); }, true);

// Asked once for every answer of the server. Without a list nobody is told that it was somebody else.
let asked = '';
async function blame(s) {
  if (s?.zustand !== 'abgelehnt') { asked = theirs = ''; return; }
  const now = `${s.fassung} ${s.von}`;
  if (now === asked) return;
  const list = await changes(1, 50).catch(() => null);
  theirs = list ? whose(s, list, me()) : '';
  if (list) asked = now;
}

let round = 0;
export async function look() {
  const mine = round;
  const s = await fetch('stand.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  // Only the store knows whether something was saved after the version the server speaks of. Without an answer nothing is called online
  // that was saved here just now.
  const head = s && s.zustand !== 'prueft' ? await newest() : '';
  if (head && head === s.fassung) await blame(s);
  // Saved while this was on its way: the answer is about the time before.
  if (mine !== round) return last;
  if (head) expected = behind(s, head);
  last = s;
  draw();
  return s;
}
// Whoever goes on to another place reads what is true now, also when somebody else has saved.
addEventListener('hashchange', () => { if (last) look(); });
setInterval(() => { if (last) draw(); }, 500);
// After something was undone the editor has to read everything anew. That it was is remembered over that.
const KEY = 'kh3-warten';
export function afterReload() { sessionStorage.setItem(KEY, 'ja'); location.reload(); }
export function watch(saved = false) {
  const waiting = sessionStorage.getItem(KEY);
  sessionStorage.removeItem(KEY);
  if (saved) forget();
  if (saved || waiting) { expected = true; round += 1; until = Date.now() + 5 * 60e3; draw(); }
  clearTimeout(timer);
  const again = async () => { const s = await look(); timer = setTimeout(again, s?.zustand === 'prueft' || expected || Date.now() < until ? 3000 : 30000); };
  timer = setTimeout(again, saved || waiting ? 2000 : 0);
}
