// Turns a content file into a tree. The format is described in content/FORMAT.txt.

import { BOX, unmarked } from './bereiche.mjs';
import { BuildError } from './error.mjs';

export function readPage(source, name) {
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(source.replace(/\r\n/g, '\n'));
  if (!m) throw new BuildError(`content/${name}: Ganz oben fehlt der Kopf der Datei. Er steht zwischen zwei Zeilen mit drei Strichen: ---`);
  const meta = {};
  for (const line of m[1].split('\n')) {
    const i = line.indexOf(':');
    const v = line.slice(i + 1).trim().replace(/^"(.*)"$/, '$1');
    meta[line.slice(0, i).trim()] = v === 'true' ? true : v === 'false' ? false : v;
  }
  return { name, meta, nodes: parse(m[2], `content/${name}`, m[0].slice(0, m[0].length - m[2].length).split('\n').length - 1) };
}

const PLAIN = new Set(['when', 'slot', 'each']);
export const LINK_LINE = /^\[[^\]]+\]\([^)]*\)$/;
// ![what is to be seen](name){Mitte 50 80, näher 1.3}: the brackets at the end say which point of the photo matters, in percent from the left
// and from above, and how much closer it is shown. Both may be missing.
export const PHOTO_LINE = /^!\[([^\]]*)\]\(([^)]+)\)(?:\{([^}]*)\})?$/;
const CUT = /^(?:Mitte (\d{1,3}) (\d{1,3}))?(?:, )?(?:näher (\d(?:[.,]\d+)?))?$/;
function cutOf(words, at) {
  const [all, x, y, near = '1'] = CUT.exec(words.trim()) ?? [];
  const scale = Number(near.replace(',', '.'));
  if (!all || x > 100 || y > 100 || scale < 1 || scale > 1.6) throw new BuildError(`${at}: Mit "{${words}}" ist nichts anzufangen. Hinter einem Foto steht zum Beispiel {Mitte 50 80, näher 1.3}: der Punkt, auf den es ankommt, in Prozent von links und von oben, und wie viel näher es gezeigt wird, von 1 bis 1.6.`);
  return { x: Number(x ?? 50), y: Number(y ?? 50), scale };
}

// above: how many lines of the file stand over this text.
export function parse(text, name = '', above = 0) {
  const lines = unmarked(text, (n, what) => new BuildError(`${name}, Zeile ${n + 1 + above}: ${what}`)).split('\n');
  let i = 0;

  function block(open) {
    const nodes = [];
    let para = null;
    const end = () => { para = null; };
    while (i < lines.length) {
      const line = lines[i].trim();
      const at = `${name}, Zeile ${i + 1 + above}`;
      if (!line) { end(); i += 1; continue; }
      if (line.startsWith('>')) { i += 1; continue; }
      if (line === ':::' || line === '::: else') {
        if (!open) throw new BuildError(`${at}: Zu "${line}" fehlt der Anfang, eine Zeile wie "::: rows".`);
        return { nodes, stop: line };
      }
      const box = BOX.exec(line);
      if (box) {
        i += 1;
        const node = { t: 'box', name: box[1], arg: box[2].trim(), body: [], other: null };
        let part = block(true);
        node.body = part.nodes;
        if (part.stop === '::: else') { i += 1; part = block(true); node.other = part.nodes; }
        if (part.stop !== ':::') throw new BuildError(`${at}: "${line}" hat kein Ende. Darunter fehlt eine Zeile mit drei Doppelpunkten: :::`);
        i += 1;
        // A remark whose line was taken out is no remark.
        if (node.name === 'photo-note' && !node.body.length) { end(); continue; }
        // Only words inside, and it touches the text around it: it belongs to that paragraph.
        const words = (list) => list.every((n) => n.t === 'p' || (n.t === 'box' && ['when', 'slot'].includes(n.name) && words(n.body) && words(n.other ?? [])));
        const isWords = words([node]);
        const next = (lines[i] ?? '').trim();
        const touchesBelow = next && !/^(:::|>|#|`|- |\d+\. |\||!\[)/.test(next);
        if (isWords && (para || touchesBelow)) {
          if (!para) { para = { t: 'p', parts: [] }; nodes.push(para); }
          para.parts.push(node);
        } else {
          end();
          nodes.push(node);
        }
        continue;
      }
      const h = /^(#{1,3}) (.*?)(?:\s*\{#([\w-]+)\})?$/.exec(line);
      const one = /^`([^`]+)`$/.exec(line);
      const img = PHOTO_LINE.exec(line);
      const include = /^\{\{block\.([\w-]+)\}\}$/.exec(line);
      // Right below a headline: what stands raised behind its word, always a When ("^ brunch", "^ seit {{gemeinde.seit}}").
      if (line.startsWith('^ ')) {
        if (nodes.at(-1)?.t !== 'h' || lines[i - 1].trim().startsWith('^ ')) throw new BuildError(`${at}: Eine Zeile mit ^ steht direkt unter einer Überschrift. Was in ihr steht, erscheint hochgestellt hinter dem Wort.`);
        nodes.at(-1).up = line.slice(2).trim(); i += 1; continue;
      }
      if (h) { end(); nodes.push({ t: 'h', level: h[1].length, text: h[2], id: h[3] ?? '' }); i += 1; continue; }
      // In the line right below a photo it is the caption of the photo.
      if (one && nodes.at(-1)?.t === 'img' && lines[i - 1].trim().startsWith('![')) { nodes.at(-1).caption = one[1]; i += 1; continue; }
      if (one) { end(); nodes.push({ t: 'fact', text: one[1] }); i += 1; continue; }
      if (img) { end(); nodes.push({ t: 'img', alt: img[1], id: img[2], ...(img[3] && { cut: cutOf(img[3], at) }) }); i += 1; continue; }
      if (include) { end(); nodes.push({ t: 'include', name: include[1] }); i += 1; continue; }
      if (/^(- |\d+\. )/.test(line)) {
        end();
        const ordered = !line.startsWith('- ');
        const items = [];
        while (i < lines.length && (ordered ? /^\d+\. / : /^- /).test(lines[i].trim())) {
          items.push(lines[i].trim().replace(/^(- |\d+\. )/, ''));
          i += 1;
        }
        nodes.push({ t: 'list', ordered, items });
        continue;
      }
      if (line.startsWith('|')) {
        end();
        const rows = [];
        while (i < lines.length && lines[i].trim().startsWith('|')) {
          rows.push(lines[i].trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|(?![^{}]*\}\})/).map((c) => c.trim().replace(/\\\|/g, '|')));
          i += 1;
        }
        nodes.push({ t: 'table', head: rows[0], rows: rows.slice(2) });
        continue;
      }
      if (!para) { para = { t: 'p', parts: [] }; nodes.push(para); }
      para.parts.push(line);
      i += 1;
    }
    return { nodes, stop: null };
  }
  const { nodes } = block(false);
  return nodes;
}

// The frame files: one group of nodes for every "## Name {#id}".
export function groups(nodes) {
  const out = {};
  let list = [];
  for (const n of nodes) {
    if (n.t === 'h' && n.level === 2) { list = []; out[n.id] = list; } else list.push(n);
  }
  return out;
}
export const tableOf = (nodes) => Object.fromEntries(nodes.find((n) => n.t === 'table').rows.map(([k, words, target]) => [k, { words, target }]));

export const contains = (nodes, test) => (nodes ?? []).some((n) => test(n) || (n.t === 'box' && PLAIN.has(n.name) && (contains(n.body, test) || contains(n.other, test))));
