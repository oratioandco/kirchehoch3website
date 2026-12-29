// The page "Letzte Änderungen": who changed what, in the words of the website, and one button to undo it.

import { changes, fileAt, markOf, putBack } from './ablage.mjs';
import { setFacts, rawFacts } from './angaben.mjs';
import { named } from './betreuung.mjs';
import { el } from './satz.mjs';
import { changesIn, nameOf, spot } from './unterschied.mjs';
import { takeBack } from './zurueck.mjs';

const BY_FORM = /^Im Formular /;
const MANY = 10;
const SHOWN = 4;
const time = (s) => new Intl.DateTimeFormat('de', { timeZone: 'Europe/Berlin', weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date(s));
const short = (s) => (s.length > 220 ? `${s.slice(0, 200).replace(/\s+\S*$/, '')} …` : s);
const marked = ([pre, mid, post]) => [pre && `${pre} `, mid && el('mark', {}, short(mid)), post && ` ${post}`].filter(Boolean);
// Before anything goes back, the question names it: what stands there afterwards, and what stays because it was changed once more since.
const LINES = 6;
export function question(path, now, back, stays) {
  const list = changesIn(path, now, back).map(([where, a, b]) => { const [x, y] = (a && b ? spot(a, b).map((w) => w.filter(Boolean).join(' ')) : [a, b]).map((s) => (s.length > 160 ? `${s.slice(0, 150).replace(/\s+\S*$/, '')} …` : s)); return `– ${where ? `${where}: ` : ''}${y ? `${y}${x ? `\n   statt: ${x}` : ' (wieder da)'}` : `${x} (kommt wieder weg)`}`; });
  if (!list.length) return '';
  return [`${nameOf(path)}. Zurückgenommen wird:`, ...list.slice(0, LINES), ...(list.length > LINES ? [`– und ${list.length - LINES} weitere`] : []),
    ...(stays.length ? ['', `Das bleibt, weil es danach noch einmal geändert wurde: ${stays.join('; ')}.`] : []), '', 'Alles andere bleibt, wie es ist. Zurücknehmen?'].join('\n');
}
const NOTHING = 'Hier gibt es nichts mehr zurückzunehmen: Was damals geändert wurde, ist danach schon wieder geändert worden. Schau weiter oben nach der späteren Änderung.';

export function lastChanges(root, { saved }) {
  const list = el('div', { class: 'aenderungen' });
  const say = el('p', { class: 'fehler', role: 'alert' });
  const more = el('button', { type: 'button', onclick: () => load() }, 'Ältere zeigen');
  const seen = [];
  let page = 0;
  // The newest change in the list, and every file as it was then. An undo holds for this state only.
  let newest;
  const marks = {};

  async function undo(path, before, after) {
    say.textContent = '';
    for (const c of seen) c.button.disabled = true;
    const stop = (why) => { say.textContent = why; for (const c of seen) c.button.disabled = false; if (why) say.scrollIntoView({ block: 'center' }); };
    try {
      const now = await fileAt(path, newest);
      const [back, stays] = takeBack(path, before, after, now);
      const ask = question(path, now, back, stays);
      if (!ask) { stop(NOTHING); return; }
      if (!window.confirm(ask)) { stop(''); return; }
      await putBack(path, await marks[path], back, `Im Formular zurückgeholt: ${path}`);
    } catch (e) {
      if (e.taken) anew('Gerade hat noch jemand hier etwas gespeichert. Darum ist nichts zurückgeholt worden. Unten steht jetzt der neue Stand. Schau noch einmal, was du zurückholen willst.');
      else stop(e.message);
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
    seen.push({ button });
    list.append(el('section', { class: 'aenderung' }, head, el('p', { class: 'klein' }, `${time(commit.commit.author.date)}, ${commit.commit.author.name}${/zurückgeholt/.test(commit.commit.message) ? ', etwas zurückgeholt' : ''}`), what, button));
    const [before, after] = await Promise.all([fileAt(path, commit.parents[0].sha), fileAt(path, commit.sha), marks[path]]);
    button.addEventListener('click', () => undo(path, before, after));
    // What cannot be put into words can still be taken back, and it must not take the rest of the list with it.
    let all;
    try { all = changesIn(path, before, after); } catch { all = [['', '', 'Hier ist etwas anders, das sich nicht in Worten zeigen lässt.']]; }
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
      if (end) list.append(el('p', { class: 'erklaerung' }, seen.length ? named('Weiter zurück geht es hier nicht. Das macht {wer} für euch. Schreib {wem} kurz.') : 'Hier hat noch niemand etwas geändert.'));
    } catch (e) { say.textContent = e.message; }
    more.disabled = false;
  }
  root.append(el('h2', {}, 'Letzte Änderungen'), el('p', { class: 'erklaerung' }, 'Hier siehst du, wer was geändert hat. Mit „Rückgängig machen“ nimmst du genau diese eine Änderung zurück. Vorher steht da, was sich dadurch ändert. Auch das lässt sich wieder rückgängig machen.'), say, list, more);
  load();
}
