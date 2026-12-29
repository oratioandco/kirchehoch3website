// The page "Letzte Änderungen": who changed what, in the words of the website, and one button to undo it.

import { changes, fileAt, markOf, putBack } from './ablage.mjs';
import { complete, inOrder, write } from './fakten.mjs';
import { setFacts, rawFacts } from './angaben.mjs';
import { el } from './satz.mjs';
import { stamp } from './text.mjs';
import { changesIn, nameOf, spot } from './unterschied.mjs';

const BY_FORM = /^Im Formular /;
const MANY = 10;
const SHOWN = 4;
const time = (s) => new Intl.DateTimeFormat('de', { timeZone: 'Europe/Berlin', weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date(s));
const short = (s) => (s.length > 220 ? `${s.slice(0, 200).replace(/\s+\S*$/, '')} …` : s);
const marked = ([pre, mid, post]) => [pre && `${pre} `, mid && el('mark', {}, short(mid)), post && ` ${post}`].filter(Boolean);
// Undoing is a change like any other. Facts go through the form once more, so that what follows from them is right again.
export const asBefore = (path, before) => (path.endsWith('.json') ? write(inOrder(complete(JSON.parse(before), JSON.parse(before)))) : stamp(before));

export function lastChanges(root, { saved }) {
  const list = el('div', { class: 'aenderungen' });
  const say = el('p', { class: 'fehler', role: 'alert' });
  const more = el('button', { type: 'button', onclick: () => load() }, 'Ältere zeigen');
  const seen = [];
  let page = 0;
  // The newest change in the list, and every file as it was then. An undo holds for this state only.
  let newest;
  const marks = {};

  async function undo(path, before, button) {
    const later = seen.filter((c) => c.path === path).findIndex((c) => c.button === button);
    const also = later ? ` ${later === 1 ? 'Eine spätere Änderung geht' : `${later} spätere Änderungen gehen`} damit auch zurück.` : '';
    if (!window.confirm(`${nameOf(path)}: Soll alles wieder so sein wie vor dieser Änderung?${also}`)) return;
    say.textContent = '';
    for (const c of seen) c.button.disabled = true;
    try { await putBack(path, await marks[path], asBefore(path, before), `Im Formular zurückgeholt: ${path}`); } catch (e) {
      if (e.taken) { anew('Gerade hat noch jemand hier etwas gespeichert. Darum ist nichts zurückgeholt worden. Unten steht jetzt der neue Stand. Schau noch einmal, was du zurückholen willst.'); return; }
      say.textContent = e.message;
      for (const c of seen) c.button.disabled = false;
      return;
    }
    saved();
  }
  function anew(why) {
    list.replaceChildren();
    seen.length = page = 0;
    newest = undefined;
    for (const k of Object.keys(marks)) delete marks[k];
    load(why);
    say.scrollIntoView({ block: 'center' });
  }
  async function card(commit, path) {
    marks[path] ??= markOf(path, newest);
    const head = el('h3', {}, nameOf(path));
    const what = el('dl', {});
    const button = el('button', { type: 'button', class: 'leise' }, 'Rückgängig machen');
    seen.push({ path, button });
    list.append(el('section', { class: 'aenderung' }, head, el('p', { class: 'klein' }, `${time(commit.commit.author.date)}, ${commit.commit.author.name}${/zurückgeholt/.test(commit.commit.message) ? ', etwas zurückgeholt' : ''}`), what, button));
    const [before, after] = await Promise.all([fileAt(path, commit.parents[0].sha), fileAt(path, commit.sha), marks[path]]);
    button.addEventListener('click', () => undo(path, before, button));
    const all = changesIn(path, before, after);
    for (const [where, a, b] of all.slice(0, SHOWN)) {
      if (where) what.append(el('dt', {}, where));
      const [x, y] = a && b ? spot(a, b).map(marked) : [[short(a)], [short(b)]];
      if (a) what.append(el('dd', { class: 'vorher' }, el('span', {}, b ? 'Vorher: ' : 'Entfernt: '), ...x));
      if (b) what.append(el('dd', {}, el('span', {}, a ? 'Jetzt: ' : 'Neu: '), ...y));
    }
    if (all.length > SHOWN) what.append(el('dd', {}, `Und ${all.length - SHOWN === 1 ? 'eine weitere Stelle' : `${all.length - SHOWN} weitere Stellen`}.`));
    if (!all.length) what.append(el('dd', {}, 'Gespeichert, ohne dass sich Worte oder Angaben geändert haben.'));
  }
  async function load(why = '') {
    say.textContent = why;
    more.disabled = true;
    try {
      // The words of the facts are needed for the sentences, also if no page was opened yet.
      if (!rawFacts()) setFacts(JSON.parse(await fileAt('content/facts.json')));
      const got = await changes(page + 1, MANY, newest);
      newest ??= got[0]?.sha;
      page += 1;
      let end = got.length < MANY;
      for (const c of got) {
        // Further back lie the changes of whoever looks after the website. They are not undone here.
        if (!BY_FORM.test(c.commit.message) || !c.parents.length) { end = true; break; }
        for (const f of c.files ?? []) if (nameOf(f.filename)) await card(c, f.filename);
      }
      more.hidden = end;
      if (end) list.append(el('p', { class: 'erklaerung' }, seen.length ? 'Weiter zurück geht es hier nicht. Das kann die Person, die eure Website betreut.' : 'Hier hat noch niemand etwas geändert.'));
    } catch (e) { say.textContent = e.message; }
    more.disabled = false;
  }
  root.append(el('h2', {}, 'Letzte Änderungen'), el('p', { class: 'erklaerung' }, 'Hier siehst du, wer was geändert hat. Mit „Rückgängig machen“ steht alles wieder so da wie vorher. Auch das lässt sich wieder rückgängig machen.'), say, list, more);
  load();
}
