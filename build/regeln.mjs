// Rules for the texts that two programs need: the check of the finished website, and the form in admin/, which says no before anything
// is saved. Nothing in here may need Node.

const MONTH = 'Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember|January|February|March|May|June|July|October|December';
// The text the way somebody reads it: every kind of space is a space, letters in another width are plain ones, and what nobody sees is gone.
export const asRead = (s) => s.normalize('NFKC').replace(/[\p{Cf}\p{DI}\u20e3]|(?<=\p{Nd})\p{M}+/gu, '').replace(/[\p{Zs}\u2028\u2029\t]/gu, ' ');

// Signs nobody can see, and signs of a script this website is not written in. Letters are Latin ones, with whatever stands above or below them;
// ordinary signs and emoji stay. The signs between the parts of an emoji are part of it.
const EMOJI = /[\d#*]\ufe0f?\u20e3|\p{ExtPict}[\ufe0e\ufe0f\p{EMod}]{0,2}(?:\u200d\p{ExtPict}[\ufe0e\ufe0f\p{EMod}]{0,2}){0,9}/gu;
const UNSEEN = /(?!\n)[\p{DI}\p{C}\p{Zl}\p{Zp}\u2800]/u;
const FOREIGN = /[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]|(?!\d)\p{Nd}|(?![\u02b0-\u02ff])(?=\p{Script=Common})\p{L}|[\u0334-\u0338\p{Me}]|\p{M}{3}/u;
export const oddSign = (s) => { const rest = s.replace(EMOJI, ''); return UNSEEN.test(rest) || FOREIGN.test(rest); };
// The same text without what nobody can see: pasted words bring it along, and nobody means it.
export const seenOnly = (s) => { let at = 0; let out = ''; const plain = (x) => x.replace(new RegExp(UNSEEN, 'gu'), ''); for (const m of s.matchAll(EMOJI)) { out += plain(s.slice(at, m.index)) + m[0]; at = m.index + m[0].length; } return out + plain(s.slice(at)); };

// Rows of seven digits and more, however they are divided, and pairs of digits with nothing but spaces between them. A span of days, hours or years is none, nor is a house number before a postcode.
const DAY = '(?:0?[1-9]|[12]\\d|3[01])\\. ?(?:0?[1-9]|1[0-2])\\.(?: ?(?:19|20)?\\d\\d)?';
const HOUR = '(?:[01]?\\d|2[0-3])[.:][0-5]\\d';
const YEAR = '(?:19|20)\\d\\d';
const SPAN = new RegExp(`(?<![\\d+][-–./]? ?)(?:${DAY}(?: ?[-–] ?${DAY})?|${HOUR} ?[-–] ?${HOUR}|${YEAR} ?[-–/] ?${YEAR})(?! ?[-–./]? ?\\d)`, 'g');
const ROW = /(?:\+ ?)?\(?\d(?:[^\p{L}\p{N},;:%€\n]{0,3}\d){6,}|(?<!\d ?)\d\d(?: \d\d){2,}(?! ?\d)|\b11[68] ?-?\d{3}\b|\b0(?:900|700|190|180|18[0-9]|137|138)\b/gu;
// An O between digits is read as a zero, an l as a one.
const asDigits = (s) => s.replace(/[\p{L}\d|]+/gu, (w) => (/\d/.test(w) && /^[\doOlI|]+$/.test(w) ? w.replace(/o/gi, '0').replace(/[lI|]/g, '1') : w)).replace(/(?<=\d ?)(?:[oOlI|] ?)+(?=\d)/g, (w) => w.replace(/o/gi, '0').replace(/[lI|]/g, '1'));
// Digits with any signs between them, also a comma. Days, hours and verses of the Bible come out first. What is left is a list if it rises, and then no number
// anybody could call: "3., 10., 17." or "Größe 104, 110, 116". A number to call begins a part with a zero, an account has twelve digits or more.
const TIMES = new RegExp(`(?<!\\d)(?:${DAY}|(?:[01]?\\d|2[0-3]):[0-5]\\d|[1-9]\\d{0,2}, ?[1-9]\\d{0,2} ?[-–] ?[1-9]\\d{0,2})(?!\\d)`, 'g');
const LOOSE = /(?:\+ ?)?\(?\d(?:[^\p{L}\p{N}\n]{0,3}\d){6,}/gu;
function isNumber(row) {
  const parts = row.replace(TIMES, ' ').match(/\d+/g) ?? [];
  const n = parts.join('').length;
  return (n >= 7 && parts.some((x) => x.startsWith('0'))) || (n >= 12 && parts.some((x, i) => i && Number(x) <= Number(parts[i - 1])));
}
const bareDigits = (words) => words.replace(/^\D*(?:49|0049)(?=\D*\d)/, (m) => (/\+|00/.test(m) ? '0' : m)).replace(/\D/g, '').replace(/^00(?=[1-9])/, '0');
export function numbersIn(s) {
  const split = asDigits(asRead(s)).replace(SPAN, 'x').replace(/(?<=\p{L}\.? [1-9]\d{0,2}[a-z]?),? (?=\d{5} \p{Lu})/gu, ' x ');
  const strict = [...split.matchAll(ROW)].map(([w]) => w);
  const loose = [...split.matchAll(LOOSE)].map(([w]) => w).filter(isNumber);
  return [...strict, ...loose].map((words) => ({ words, digits: bareDigits(words) }));
}
// Every @ is somebody's address, also without an ending. Both sides are cut at what an address can hold, so that no word is ever read twice.
const MAIL = /[\p{L}\d._+-]{0,64} ?(?:@|[([{] ?(?:at|ät) ?[)\]}]) ?[\p{L}\d.-]{0,100}/giu;
// The same said in words: "at", and "punkt" before a well-known ending.
const SPOKEN = /(?<![\p{L}\d])(?:at|ät) [\p{L}\d.-]{1,60} (?:punkt|dot) (?:de|com|net|org|eu|info|berlin)(?!\p{L})/giu;
const mailsIn = (s) => [...(s.toLowerCase().match(MAIL) ?? []), ...(s.toLowerCase().match(SPOKEN) ?? [])].map((m) => m.replace(/[.\s-]+$/, '').trim());
// Words with a dot between them and no space: an address in the internet, or a sentence that begins too early.
const DOTTED = /(?<![\p{L}\d@._-])(?:[\p{L}\d-]+\.)+\p{L}{2,}(?![\p{L}\d-])/giu;
const ENDING = /\.(?:de|com|net|org|eu|berlin|info|io|app|link|online|site|shop|me|tv|to|ru|at|ch|ly|gl|cc)$/i;
const sitesIn = (s) => (s.replace(MAIL, ' ').match(DOTTED) ?? []).filter((m) => ENDING.test(m) || /\p{L}[\p{L}\d-]+\.\p{L}+$/u.test(m));
const ACCOUNT = /\bDE[^\p{L}\d]{0,3}\d\d[^\p{L}\d]{0,3}\d{4}|(?<![\p{L}\d])[a-z]{2}[^\p{L}\d]{0,3}\d\d(?:[^\p{L}\d]{0,3}\d){12,}/iu;

const SAID = 'eins?|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn|elf|zwölf';
const WEEKDAY = 'Montag|Dienstag|Mittwoch|Donnerstag|Freitag|Samstag|Sonnabend|Sonntag';
// What belongs into facts.json and never into the text of a page.
export const BY_HAND = [
  ['Uhrzeit', /\d{1,2}([:.]\d\d)? ?(Uhr|am|pm)\b/], ['E-Mail-Adresse', /[\p{L}\d]{1,64} ?(?:@|[([] ?(?:at|ät) ?[)\]]) ?[\p{L}\d]/iu], ['Adresse', /\b\d{5} [A-ZÄÖÜ][\p{L}-]*/u], ['Adresse', /(?<!\p{L})[A-ZÄÖÜ][\p{L}\d-]+(?:straße|str\.) \d+(?: ?[a-z](?!\p{L}))?/u],
  ['Kontonummer', ACCOUNT], ['Telefonnummer', /\b0\d{2,4} ?[/ ] ?\d/], ['Telefonnummer', /\+49/], ['Datum', new RegExp(`\\d{1,2}\\.? (${MONTH})\\b`)],
  ['Preis', /\d ?(Euro|€)/], ['Internetadresse', /https?:\/\/|\bwww\./i], ['Datum', /\d{4}-\d\d-\d\d/],
  // The same as somebody types it in a hurry: "am 13. januar erst um halb acht, nur diesmal". Such a sentence stayed online for weeks.
  ['Datum', /\b\d{1,2}\. ?(?:januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember)(?!\p{L})/iu],
  ['Uhrzeit', new RegExp(`(?<!\\p{L})(?:(?:halb|viertel (?:vor|nach)|dreiviertel) (?:${SAID})|(?:${SAID}) Uhr)(?!\\p{L})`, 'iu')],
  ['Einmal', new RegExp(`(?<!\\p{L})(?:nur (?:diesmal|dieses Mal|heute)|heute Abend|morgen Abend|(?:heute|morgen) (?:kein(?:e[nr]?)?(?! Christ)|leider|ausnahmsweise|erst um|fällt|fallen|entfällt)|(?:fällt|fallen|entfällt) (?:heute|morgen)|(?:nächsten|kommenden|diesen) (?:${WEEKDAY})|(?:nächste|kommende|diese) Woche|(?:nächstes|kommendes|dieses) Wochenende)(?!\\p{L})`, 'iu')],
];
// The name of the file of a photo has digits of its own, and so has the point that matters in it.
export const byHand = (raw) => {
  const line = asRead(raw).replace(/^(!\[[^\]]*\])\([\w-]+\)(?:\{(?:Mitte \d{1,3} \d{1,3})?(?:, )?(?:näher \d(?:\.\d+)?)?\})?$/, '$1');
  for (const [what, re] of BY_HAND) { const m = re.exec(line); if (m) return { what, words: m[0] }; }
  const [row] = numbersIn(line);
  return row ? { what: 'Telefonnummer', words: row.words } : null;
};

// Something that leads people away from the church: an account, a mailbox, a number or a website that does not stand in known, which is the
// text or the file as it was. Gives back what it is and the words.
// A long row of letters with digits in between is no word: it is what a wallet or the end of a link looks like.
const ROWS = /[\p{L}\p{N}]{20,}/gu;
const rowIn = (s) => (s.match(ROWS) ?? []).find((w) => (w.match(/\p{N}+/gu) ?? []).length > 1);
const MEMORY = new Map();
function knownIn(known) {
  if (!MEMORY.has(known)) {
    if (MEMORY.size > 20) MEMORY.clear();
    const s = asRead(known);
    MEMORY.set(known, { mails: new Set(mailsIn(s)), numbers: new Set(numbersIn(s).map((n) => n.digits)), sites: new Set(sitesIn(s.replace(/@/g, ' ')).map((m) => m.toLowerCase()).flatMap((m) => [m, m.replace(/^www\./, '')])) });
  }
  return MEMORY.get(known);
}
export function strange(raw, known = '') {
  const s = asRead(raw);
  const account = ACCOUNT.exec(asDigits(s));
  if (account) return { what: 'Kontonummer', words: account[0] };
  const long = rowIn(s);
  if (long) return { what: 'Zeichenfolge', words: long };
  const old = knownIn(known);
  const mail = mailsIn(s).find((m) => !old.mails.has(m));
  if (mail) return { what: 'E-Mail-Adresse', words: mail };
  const row = numbersIn(s).find((n) => !old.numbers.has(n.digits));
  if (row) return { what: 'Telefonnummer', words: row.words };
  const site = sitesIn(s).find((m) => !old.sites.has(m.toLowerCase()));
  // A new sentence right after the dot: nobody means an address by that.
  if (site && !ENDING.test(site) && /^[\p{L}\d-]+\.\p{Lu}\p{Ll}+$/u.test(site)) return { what: 'Leerzeichen', words: site };
  return site || /https?:\/\/|\bwww\./i.test(s) ? { what: 'Internetadresse', words: site ?? 'www' } : null;
}

// The same in the words of facts.json. There an address, a day or a price can be right, but a link to somewhere else or a bank account never is.
// A link leads to a page of this website, by its whole way, or to one of the links that have a place of their own.
export const LINK = /^(?:\/(?:[\w-]+\/)?(?:#[\w-]+)?|#[\w-]+|\{\{(?:links|predigten|anfahrt)\.[\w.]+\}\})$/;
export const targetsIn = (s) => [...s.matchAll(/\]\(([^)]*)\)?/g)].map((m) => m[1]);
export const outside = (raw) => {
  const s = asRead(raw);
  if (/https?:\/\/|\bwww\./i.test(s) || targetsIn(raw).some((t) => !LINK.test(t))) return 'Internetadresse';
  return ACCOUNT.test(s) ? 'Kontonummer' : undefined;
};

// Numbers of mobile phones, in any spelling, except those the church has released.
export const mobiles = (s, released = '') => {
  const plain = (x) => x.replace(/[\s\u00a0()/.\u2010-\u2015-]+/g, '');
  return [...plain(s).matchAll(/(?:\+|00)49(?:0)?1[5-7]\d{8,9}|(?<!\d)01[5-7]\d{8,9}/g)].map((m) => m[0]).filter((n) => !plain(released).replace(/\+490?/g, '0').includes(n.replace(/^(\+|00)490?/, '0')));
};

// Addresses and times that were right once. They stand in old flyers and come back by copying. The old postcode is still one of Pankow: behind
// another street and its number it is right.
export const OLD = [/Breite Str/i, /Florastr/i, /Hadlichstr/i, /Berliner Str/i, /Postfach \d/i, /(?<!\d ?[a-z]?, ?)\b13187\b/, /cafeimpuls/i, /sonntags,? (um )?16/i];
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
  reden: ['kontakte.alles'], paare: ['personen.paarberatung_1', 'personen.paarberatung_2'], taufe: ['kontakte.leitung'], alphakurs: ['kontakte.alles', 'kontakte.alpha'],
  gruppen: ['kontakte.gruppen'], freizeit: ['freizeit.ende', 'freizeit.haus'],
};
