// One page as one field of the form: it reads like the page, and whoever taps a sentence can change it.

import { mayAdd } from './bereiche.mjs';
import { care, named, onlyBy } from './betreuung.mjs';
import { addAfter, addPhoto, anyOpen, change, places, remove, removePhoto, setPhoto, shapeOf } from './text.mjs';
import { lost, pageFaults, stays } from './pruefen.mjs';
import { askPhoto } from './foto.mjs';
import { chip, el, hintFor, wordBox } from './satz.mjs';
import { listOf } from './angaben.mjs';
import { pieces } from './text.mjs';
import { wayTo } from './wege.mjs';
import { photo as stored } from './ablage.mjs';
import { LONG } from './worte.mjs';

export const photoId = (name) => `foto-${name}-${[...crypto.getRandomValues(new Uint8Array(8))].map((n) => String.fromCharCode(97 + (n % 26))).join('')}`;
const CLASS = { link: 'link', bold: 'fett', slant: 'schraeg' };
const draw1 = (list, lang) => list.map((p) => (p.t === 'text' ? p.text : p.t === 'fact' ? chip(p.raw, lang) : el('span', { class: CLASS[p.t] }, ...draw1(p.in, lang))));
// How much room a place has, said before somebody has written too much, and not only afterwards.
export function roomWords(p) {
  const room = p.most ?? LONG[p.kind];
  if (p.pre === '^ ') return `Ein kurzes Wann, höchstens ${room} Zeichen.`;
  if (p.answer) return `Hier steht die kurze Antwort, sehr groß: höchstens ${room} Zeichen, mit einem Punkt oder Ausrufezeichen am Ende.`;
  if (p.pre === '### ' && p.most) return `Ein Wort mit einem Punkt dahinter, höchstens ${room} Zeichen.`;
  return `Platz ist für ${room} Zeichen.`;
}
const show = (text, lang) => draw1(pieces(text), lang);
// The first words of a place. With them its box and its buttons have a name of their own for whoever hears the form read aloud, and not
// twenty times "Text".
export const startOf = (s) => { const w = plainOf(s).split(' '); return `${w.slice(0, 5).join(' ')}${w.length > 5 ? ' …' : ''}`; };
const plainOf = (s) => s.replace(/\{\{[^}]*\}\}/g, '…').replace(/\]\([^)]*\)/g, '').replace(/[[\]*`]/g, '').trim();
let hints = 0;

export function pageField(root, { value, onChange, addFile, name, path, reason: given }) {
  let { text, neu = {} } = value;
  const first = text;
  // A page that is closed as a whole says it once, and everything on it can be read.
  const reason = given ? named(given) : anyOpen(text) ? '' : `${onlyBy('Diese Seite')} Lesen kannst du sie hier.`;
  const lang = /^language: en$/m.test(text) ? 'en' : 'de';
  const locked = Boolean(reason);
  const emit = (again) => { onChange({ text, neu }); if (again) draw(again); };
  const src = (id, w) => neu[id]?.[w] ?? `../images/${id}-${w}.jpg`;

  // Its place does not say which sizes a photo has: an earlier one may have others. So one after the other is tried, the largest first. A photo that is
  // saved but not online yet comes from where it was saved.
  function picture(p, sizes) {
    const own = Object.keys(neu[p.id] ?? {}).map(Number);
    const widths = [...new Set(own.length ? own : [...sizes, 1088, 930, 864])].sort((a, b) => b - a);
    const img = el('img', { alt: p.alt, loading: 'lazy' });
    const ways = [...widths.map((w) => () => src(p.id, w)), ...widths.map((w) => async () => { const b = await stored(`${p.id}-${w}.jpg`).catch(() => null); return b && URL.createObjectURL(b); })];
    const next = async () => { while (ways.length) { const from = await ways.shift()(); if (from) { img.src = from; return; } } };
    img.addEventListener('error', next);
    next();
    return img;
  }
  async function photo(place, isNew) {
    const shape = shapeOf(text, place.line);
    // The window stays until the photo is in the form. Whoever leaves the page sooner would lose it without a word.
    await askPhoto({ shape, first: isNew, use: async ({ alt, files }) => {
      // Letters only: the checks of the site take digits in a text for a date typed by hand.
      const id = photoId(name);
      const urls = {};
      for (const [w, blob] of files) urls[w] = await addFile(blob, { name: `${id}-${w}.jpg`, replace: true });
      neu = { ...neu, [id]: urls };
      text = isNew ? addPhoto(text, place.line, id, alt) : setPhoto(text, place.line, id, alt);
      emit(place.line);
    } });
  }

  // shut: it stands in a closed area. Everything there can be read, nothing can be tapped.
  function one(p, shut = false) {
    const still = locked || shut === true;
    const hint = el('div', { class: 'hinweis', role: 'status', id: `hinweis-${hints += 1}` });
    const tell = (...s) => hint.replaceChildren(...s);
    const button = (label, onclick, of) => el('button', { type: 'button', class: 'leise', onclick, ...(of ? { 'aria-label': `${label}: ${startOf(of)}` } : {}) }, label);
    // A value that comes by itself says where it is changed, wherever it stands.
    const tapped = (box) => { box.addEventListener('click', (e) => { const c = e.target.closest('.angabe'); if (c) tell(...hintFor(c.dataset.raw, lang)); }); return box; };
    if (p.kind === 'titel') return el('div', {}, tapped(el('div', { class: 'titel' }, el('strong', {}, p.text.replace(/\*/g, '')), p.unter ? el('div', {}, ...show(p.unter, lang)) : null)), hint);
    if (p.in) return el('div', locked ? {} : { class: 'fest zu' }, locked ? null : el('p', { class: 'warum' }, p.what), ...p.in.map((x) => one(x, true)).filter(Boolean));
    if (p.kind === 'fest') return el('div', { class: 'fest' }, `${p.what} ${p.form === 'konto' ? care() : ''}`, ...(p.list ? [el('p', { class: 'jetzt' }, listOf(p.list, lang))] : []), wayTo(p.list ?? p.form), p.text ? el('details', {}, el('summary', {}, 'Lesen'), ...p.text.split('\n').filter(Boolean).map((l) => el('p', {}, l.replace(/\*/g, '')))) : null);
    if (p.kind === 'wert') return el('div', {}, tapped(el('div', { class: 'fest wert' }, ...show(p.text, lang))), hint);
    // The field is there until a photo stands in the same part of the page.
    if (p.kind === 'flaeche' && p.row !== undefined) return still ? null : el('div', { class: 'fest' }, `Hier ist Platz für eine Reihe mit eigenen Fotos von euch, drei bis sechs. ${p.row < 3 ? 'Zu sehen ist sie ab drei Fotos. ' : ''}`, button('Eigenes Foto dazu', () => photo(p, true)));
    if (p.kind === 'flaeche' && p.below) return still ? null : el('div', { class: 'fest' }, `Unter „${p.below}“ passt ein eigenes Foto, das genau das zeigt. `, button('Eigenes Foto zeigen', () => photo(p, true), p.below));
    if (p.kind === 'flaeche') return still || places(text).some((x) => x.kind === 'foto' && !text.split('\n').slice(Math.min(x.line, p.line), Math.max(x.line, p.line)).some((l) => l.startsWith('## '))) ? null
      : el('div', { class: 'fest' }, 'Hier steht eine farbige Fläche. Schöner ist ein eigenes Foto. ', button('Eigenes Foto zeigen', () => photo(p, true)));
    if (p.kind === 'foto') {
      return el('figure', { class: 'foto' }, picture(p, shapeOf(text, p.line).widths), el('figcaption', {}, p.alt, ...(still ? [] : [button('Anderes Foto nehmen', () => photo(p, false), p.alt), button('Foto weglassen', () => {
        if (!window.confirm('Dieses Foto von der Seite nehmen?')) return;
        text = removePhoto(text, p);
        emit(p.line);
      }, p.alt)])));
    }
    const box = wordBox({ text: p.text, kind: p.kind, lang, label: `${p.kind === 'ueberschrift' ? 'Überschrift' : 'Text'}: ${startOf(p.text)}`, hintId: hint.id, locked: still, onHint: tell,
      onChange: (s) => { text = change(text, p, s); tell(); emit(); mark(); } });
    if (!still) box.addEventListener('focusin', () => { if (!hint.textContent) tell(roomWords(p)); });
    const more = still || !['absatz', 'punkt'].includes(p.kind) ? null : el('div', { class: 'mehr' }, mayAdd(first, text, p) ? button('Absatz dazu', () => { text = addAfter(text, p); emit(p.line + (p.kind === 'punkt' ? 1 : 2)); }, p.text) : null, button('Entfernen', () => {
      if (lost(remove(text, p), text).length) { tell(stays); return; }
      if (!window.confirm('Diesen Text von der Seite nehmen?')) return;
      text = remove(text, p);
      emit(p.line);
    }, p.text));
    return el('div', { class: 'stelle', 'data-line': p.line }, p.when ? el('p', { class: 'wann' }, `Nur zu sehen, wenn ${p.when}${/\{\{(ausfall|danach)/.test(p.text) ? ', zum Beispiel so' : ''}:`) : null, box, el('p', { class: 'fehler', role: 'alert' }), hint, more);
  }
  function mark() {
    const faults = locked ? [] : pageFaults(text, first);
    for (const d of root.querySelectorAll('.stelle')) { const f = faults.find(([line]) => String(line) === d.dataset.line); d.querySelector('.fehler').textContent = f?.[1] ?? ''; d.classList.toggle('falsch', Boolean(f)); }
  }
  function draw(focus) {
    root.replaceChildren(
      reason ? el('p', { class: 'gesperrt' }, reason) : el('p', { class: 'erklaerung' }, 'Tipp auf einen Text, um ihn zu ändern. Was farbig hinterlegt ist, kommt von selbst: Tipp darauf, dann kommst du dorthin, wo du es änderst.'),
      el('p', {}, el('a', { href: `..${path}`, target: '_blank', rel: 'noopener' }, 'Die Seite ansehen, wie sie jetzt online ist')),
      !locked && !places(text).some((p) => ['absatz', 'punkt'].includes(p.kind) && mayAdd(first, text, p)) ? el('p', { class: 'erklaerung' }, 'Neue Absätze gibt es auf dieser Seite nicht. Die offenen Texte kannst du ändern.') : '',
      ...places(text).map((p) => one(p)).filter(Boolean),
      ...(lang === 'de' && !reason ? [el('p', { class: 'erklaerung' }, 'Die englische Seite ändert sich nicht mit. Ist die Änderung auch dort wichtig, ändere sie unter „English“.')] : []));
    mark();
    if (typeof focus === 'number') { const d = root.querySelector(`[data-line="${focus}"] .worte`); d?.focus(); if (d && /^Neu(er Absatz\.)?$/.test(d.textContent)) getSelection().selectAllChildren(d); d?.scrollIntoView({ block: 'center' }); }
  }
  draw();
  return { update(v) { if (v && v.text !== text) { ({ text, neu = {} } = v); draw(); } } };
}
