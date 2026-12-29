// The photos of the draft are examples and do not show the church. Each page that has one says so, and the Impressum names the source.
// Both sentences go away, page by page, as soon as the church's own photos stand there. Nobody has to think of it.

const isImg = (n) => n.t === 'img';
const isNote = (n) => n.t === 'box' && n.name === 'photo-note';
const say = (box, words) => ({ ...box, body: [{ t: 'p', parts: [words] }] });
const nameOf = (page) => (page.meta.path === '/' ? '' : page.nodes.find((n) => n.t === 'h' && n.level === 1).text.replace(/\.$/, ''));

// pages in the order of the menu. isExample(id) tells whether a photo is still one of the examples.
export function withPhotoNotes(pages, isExample, words) {
  const credit = [];
  const out = pages.map((page) => {
    let since = [];
    let before = 0;
    const walk = (nodes) => nodes.flatMap((n) => {
      if (isImg(n)) since.push(n.id);
      if (n.t === 'box' && !isNote(n)) return [{ ...n, body: walk(n.body), other: n.other && walk(n.other) }];
      if (!isNote(n)) return [n];
      const old = since.filter(isExample).length;
      const all = since.length;
      since = [];
      if (!old) return [];
      const also = /^Auch /.test(n.body[0]?.parts?.[0] ?? '');
      before += old;
      if (old === all) return [also && before === old ? say(n, words['foto-eines']) : n];
      return [say(n, words[old === 1 ? 'foto-eines-davon' : 'foto-einige'])];
    });
    const nodes = walk(page.nodes);
    if (before) credit.push([nameOf(page), before]);
    return { ...page, nodes };
  });
  const names = credit.map(([n]) => n).filter(Boolean);
  const list = names.length > 1 ? `den Seiten ${names.slice(0, -1).join(', ')} und ${names.at(-1)}` : names.length ? `der Seite ${names[0]}` : '';
  const where = [credit.some(([n]) => !n) ? 'der Startseite' : '', list].filter(Boolean).join(' und auf ');
  const count = credit.reduce((s, [, n]) => s + n, 0);
  const sentence = (words[count === 1 ? 'nachweis-eines' : 'nachweis-mehrere'] ?? '').replace('{Seiten}', where);
  return out.map((page) => ({ ...page, nodes: page.nodes.flatMap((n) => {
    if (n.t !== 'box' || n.name !== 'bildnachweis') return [n];
    return count ? n.body.map((x) => (x.t === 'p' ? { ...x, parts: x.parts.map((s) => (typeof s === 'string' ? s.replace('{Bildnachweis}', sentence) : s)) } : x)) : [];
  }) }));
}
