// Rules for the texts that two programs need: the check of the finished website, and the form in admin/, which says no before anything
// is saved. Nothing in here may need Node.

const MONTH = 'Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember|January|February|March|May|June|July|October|December';
// What belongs into facts.json and never into the text of a page.
export const BY_HAND = [
  ['Uhrzeit', /\d{1,2}([:.]\d\d)? ?(Uhr|am|pm)\b/], ['E-Mail-Adresse', /[\w.-]+@[\w-]+\.\w+/], ['Adresse', /\b\d{5} [A-ZÄÖÜ]/], ['Adresse', /\b[A-ZÄÖÜ]\w+(straße|str\.) \d/],
  ['Kontonummer', /\bDE\d\d ?\d{4}|\b[a-z]{2} ?\d\d(?:[ .-]?\d){12,}/i], ['Telefonnummer', /\b0\d{2,4} ?[/ ] ?\d/], ['Telefonnummer', /\+49/], ['Datum', new RegExp(`\\d{1,2}\\.? (${MONTH})\\b`)],
  ['Preis', /\d ?(Euro|€)/], ['Internetadresse', /https?:\/\//i], ['Datum', /\d{4}-\d\d-\d\d/],
];
export const byHand = (line) => { for (const [what, re] of BY_HAND) { const m = re.exec(line); if (m) return { what, words: m[0] }; } return null; };

// The same in the words of facts.json. There an address, a day or a price can be right, but a link to somewhere else or a bank account never is.
export const outside = (s) => [['Internetadresse', /https?:\/\/|\bwww\.|\]\((?!\/|#|\{\{)/i], BY_HAND.find(([what]) => what === 'Kontonummer')].find(([, re]) => re.test(s))?.[0];

// Numbers of mobile phones, in any spelling, except those the church has released.
export const mobiles = (s, released = '') => {
  const plain = (x) => x.replace(/[\s\u00a0()/.\u2010-\u2015-]+/g, '');
  return [...plain(s).matchAll(/(?:\+|00)49(?:0)?1[5-7]\d{8,9}|(?<!\d)01[5-7]\d{8,9}/g)].map((m) => m[0]).filter((n) => !plain(released).replace(/\+490?/g, '0').includes(n.replace(/^(\+|00)490?/, '0')));
};

// Addresses and times that were right once. They stand in old flyers and come back by copying.
export const OLD = [/Breite Str/i, /Florastr/i, /Hadlichstr/i, /Berliner Str/i, /Postfach \d/i, /\b13187\b/, /cafeimpuls/i, /sonntags,? (um )?16/i];
export const outOfDate = (s) => OLD.map((re) => re.exec(s)?.[0]).find(Boolean);

// Two words grown together, because a space is missing: the spot, or undefined. Names that are written like that are none.
const NAMES = /Kirchehoch3|kirchehoch3|Kh3|GitHub|SharePoint|TelefonSeelsorge|YouTube|WhatsApp|PayPal|LinkedIn|TikTok|iPhones?|iPads?|iCloud|MStV|KdöR|StGB/g;
const GROWN = /\p{Ll}\p{Lu}\p{Ll}|\p{Ll}\d{1,2}\. ?\p{Lu}|\d{4}\p{Lu}|[.!?]\p{Lu}\p{Ll}|[.!?]\d|[.,;:!?]\p{L}{3,}/u;
export function grown(text) {
  const bare = text.replace(/[\w.+-]+@[\w.-]+|\b[\w-]+(\.[\w-]+)*\.(de|eu|berlin|com)\b(\/\w+)?/g, '').replace(/\d{1,2}:\d\d|e\.\s?V\.|o\.g\./g, '').replace(NAMES, '');
  const at = GROWN.exec(bare)?.index;
  return at === undefined ? undefined : bare.slice(Math.max(0, at - 25), at + 25);
}

// What a page exists for has to stand in one of its sentences, not only in a box: programs that read a page aloud leave the boxes out.
export const NEEDED = {
  start: ['gottesdienst.uhrzeit', 'gemeinde.strasse', 'gemeinde.telefon', 'kontakte.alles'], gottesdienst: ['gottesdienst.uhrzeit', 'gemeinde.strasse'], brunch: ['brunch.uhrzeit', 'gemeinde.strasse'],
  kinder: ['gottesdienst.uhrzeit', 'gemeinde.strasse'], kontakt: ['gottesdienst.uhrzeit', 'gemeinde.strasse'], english: ['gottesdienst.uhrzeit', 'gemeinde.strasse', 'kontakte.alles', 'kontakte.kinderschutz'],
  reden: ['personen.pastor', 'kontakte.alles'], paare: ['personen.paarberatung_1', 'personen.paarberatung_2'], taufe: ['personen.pastor', 'kontakte.leitung'], alphakurs: ['kontakte.alles', 'kontakte.alpha'],
  gruppen: ['kontakte.gruppen'], freizeit: ['freizeit.ende', 'freizeit.haus'],
};
