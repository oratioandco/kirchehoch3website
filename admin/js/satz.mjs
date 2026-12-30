// A box for words. A fact that comes by itself stands in it as one piece: it shows its value and cannot be changed or lost.
// Links stay links, only their words change. Pasted text comes in as plain words.

import { chipsOf, pieces, words } from './text.mjs';
import { valueOf } from './angaben.mjs';
import { care } from './betreuung.mjs';
import { homeOf } from './felder.mjs';
import { wayTo } from './wege.mjs';

export const el = (tag, props = {}, ...children) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v !== false && v !== undefined) e.setAttribute(k, v === true ? '' : v); }
  e.append(...children.filter((c) => c !== null && c !== undefined));
  return e;
};
const pathOf = (raw) => raw.replace(/^\{\{|\}\}$/g, '').split('|')[0];
export const chip = (raw, lang) => el('span', { class: 'angabe', contenteditable: 'false', 'data-raw': raw, title: 'Kommt von selbst' }, valueOf(raw, lang));
// What a fact is, and the way to the place where it is changed.
export function hintFor(raw, lang) {
  const path = pathOf(raw);
  const value = valueOf(raw, lang);
  return [`${value ? `„${value}“` : 'Das'} kommt von selbst. ${homeOf(path) ? 'Hier änderst du es für alle Seiten zugleich:' : care()}`, ...[wayTo(path)].filter(Boolean)];
}

const toNodes = (list, lang) => list.map((p) => {
  if (p.t === 'text') return document.createTextNode(p.text);
  if (p.t === 'fact') return chip(p.raw, lang);
  const props = { link: { class: 'link', 'data-to': p.to }, bold: { class: 'fett' }, slant: { class: 'schraeg' } }[p.t];
  return el('span', { ...props, 'data-t': p.t }, ...toNodes(p.in, lang));
});
const toPieces = (node) => [...node.childNodes].flatMap((n) => {
  if (n.nodeType === 3) return [{ t: 'text', text: n.data }];
  if (n.nodeName === 'BR') return [{ t: 'text', text: ' ' }];
  if (n.dataset?.raw) return [{ t: 'fact', raw: n.dataset.raw }];
  if (n.dataset?.t) return [{ t: n.dataset.t, to: n.dataset.to, in: toPieces(n) }];
  return toPieces(n);
});

export function wordBox({ text, kind = 'absatz', lang = 'de', label, hintId, lines = false, locked = false, onChange, onHint }) {
  const fill = (s) => (lines ? s.split('\n') : [s]).flatMap((l, i) => [...(i ? [document.createTextNode('\n')] : []), ...toNodes(pieces(l), lang)]);
  const read = (box) => (lines ? words3(box) : words(toPieces(box), kind));
  // Several lines: every line by itself, so that a break stays a break.
  const words3 = (box) => {
    const rows = [[]];
    for (const p of toPieces(box)) {
      if (p.t !== 'text') rows.at(-1).push(p);
      else p.text.split('\n').forEach((s, i) => { if (i) rows.push([]); rows.at(-1).push({ t: 'text', text: s }); });
    }
    return rows.map((r) => words(r)).join('\n').trimEnd();
  };
  let last = text;
  const box = el('div', { class: `worte ${kind}`, contenteditable: locked ? 'false' : 'true', role: 'textbox', 'aria-label': label, 'aria-multiline': 'true', ...(hintId ? { 'aria-describedby': hintId } : {}), lang, spellcheck: 'true', tabindex: '0' }, ...fill(text));
  const needed = chipsOf(text).sort().join();
  box.addEventListener('beforeinput', (e) => {
    if (/^format/.test(e.inputType)) e.preventDefault();
    if (/^insert(Paragraph|LineBreak)$/.test(e.inputType)) { e.preventDefault(); if (lines) document.execCommand('insertText', false, '\n'); }
  });
  box.addEventListener('paste', (e) => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain').replace(lines ? /\r/g : /\s+/g, lines ? '' : ' ')); });
  box.addEventListener('drop', (e) => e.preventDefault());
  box.addEventListener('input', () => {
    const now = read(box);
    if (chipsOf(now).sort().join() !== needed) {
      const gone = chipsOf(last).find((c) => !chipsOf(now).includes(c)) ?? chipsOf(last)[0];
      box.replaceChildren(...fill(last));
      onHint?.('Das bleibt stehen: ', ...hintFor(gone, lang));
      return;
    }
    last = now;
    onChange?.(now);
  });
  box.addEventListener('click', (e) => { const c = e.target.closest?.('.angabe'); if (c) onHint?.(...hintFor(c.dataset.raw, lang)); });
  return box;
}
