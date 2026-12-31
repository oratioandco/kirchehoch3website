// The closed areas of a page: "::: fest hilfe" above and ":::" below what nobody changes but the owner of the website. The marks are no
// part of the page, nothing on it looks different. The build, the form, the door of the store and the program that publishes all read
// them here, so that none of them can take for a mark what another one does not.

export const KINDS = ['hilfe', 'kinderschutz', 'geld', 'kontakt', 'recht'];
export const BOX = /^::: ([\w-]+)\s*(.*)$/;

// [{ kind, from, to }, …]: the lines of the two marks, counted from 0. An area without an end reaches to the last line.
export function areasOf(source) {
  const lines = source.split('\n');
  const [open, out] = [[], []];
  lines.forEach((raw, i) => {
    const line = raw.trim();
    if (line === '::: else') return;
    const box = BOX.exec(line);
    if (box) open.push(box[1] === 'fest' ? { kind: box[2].trim(), from: i } : null);
    else if (line === ':::') { const a = open.pop(); if (a) out.push({ ...a, to: i }); }
  });
  for (const a of open) if (a) out.push({ ...a, to: lines.length, endless: true });
  return out.sort((a, b) => a.from - b.from);
}

// The text without the marks. Their lines stay, empty, so that every other line keeps its number.
export function unmarked(text, fault) {
  const areas = areasOf(text);
  if (!areas.length) return text;
  const lines = text.split('\n');
  let end = -1;
  for (const a of areas) {
    const mark = lines[a.from].trim();
    if (!KINDS.includes(a.kind)) throw fault(a.from, `Hinter "::: fest" steht eines dieser Worte: ${KINDS.join(', ')}. Hier steht: "${mark}"`);
    if (a.endless) throw fault(a.from, `"${mark}" hat kein Ende. Darunter fehlt eine Zeile mit drei Doppelpunkten: :::`);
    if (a.from < end) throw fault(a.from, `"${mark}" steht in einem anderen Bereich dieser Art. Einer genügt.`);
    end = a.to;
  }
  for (const a of areas) lines[a.from] = lines[a.to] = '';
  return lines.join('\n');
}
