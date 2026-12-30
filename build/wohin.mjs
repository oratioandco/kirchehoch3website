// Where a finished page may lead. Inside the website anywhere (check.mjs looks whether the page is there), to the outside only to what stands
// in its place in facts.json: the links, the recordings, the mailboxes, the number of the church, the emergency numbers and the helplines the
// church has released. A link can get on a page in many ways. This is the one place they all have to pass.

const text = (v) => (v && typeof v === 'object' ? Object.values(v).flatMap(text) : typeof v === 'string' ? [v] : []);
const decode = (s) => s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const digits = (s) => s.replace(/[^\d+]/g, '');
const HERE = 'https://hier.invalid';
const full = (s) => { try { return new URL(s, `${HERE}/a/b/`); } catch { return null; } };
const HELPLINES = ['nachts', 'gewalt', 'hilfetelefon', 'vertrauen_telefon'];

export function places(facts, site) {
  const lines = text(HELPLINES.map((k) => facts.offen[k])).map(digits).join(' ');
  const numbers = new Set([...text(facts.notruf), facts.gemeinde.telefon_link].map(digits));
  return {
    web: new Set([...text(facts.links), ...text(facts.predigten), facts.anfahrt.bvg, facts.anfahrt.karte, facts.anfahrt.route].filter((s) => s.startsWith('https://')).map((s) => full(s)?.href)),
    own: [site.adresse, site.adresse_entwurf], mail: new Set(text(facts.kontakte)), number: (n) => numbers.has(n) || (n.length > 4 && lines.includes(n)),
  };
}
// The first link of a page that leads somewhere else, or nothing. The sentences for a later day stand in a script: there a tag begins
// with \u003c, and a stroke stands before the quotes.
export function strayLink(html, { web, own, mail, number }) {
  for (const [, raw] of html.replaceAll('\\u003c', '<').matchAll(/<(?:a|area|form|iframe|object|embed|base)\b[^>]*?\s(?:href|action|src|data)=\\?"((?:[^"\\]|\\(?!"))*)/gi)) {
    const target = decode(raw);
    if (/^mailto:/i.test(target)) { if (mail.has(target.slice(7))) continue; return target; }
    if (/^tel:/i.test(target)) { if (number(target.slice(4))) continue; return target; }
    const url = full(target);
    if (!url || !/^https?:$/.test(url.protocol) || /^\s*https?:(?!\/\/)/i.test(target)) return target;
    if (url.origin === HERE || web.has(url.href) || own.some((o) => url.href.startsWith(o))) continue;
    return target;
  }
  return null;
}
