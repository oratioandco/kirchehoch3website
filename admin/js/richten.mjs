// What the form puts right by itself instead of sending somebody back: a service that is only called by its day, and a telephone number
// written another way. Everything else stays as it was typed, and pruefen.mjs says what is wrong with it.

const AN = /^(karfreitag|gründonnerstag|palmsonntag|oster(n|sonntag|montag)|pfingst(en|sonntag|montag)|(christi )?himmelfahrt|heilig(er )?abend|weihnachten|silvester|neujahr|erntedank|epiphanias)$/i;
const AM = /^(reformationstag|buß- und bettag|volkstrauertag|ewigkeitssonntag|totensonntag|[1-4]\. advent|[12]\. weihnachts(feier)?tag)$/i;
export function service(name) {
  const s = (name ?? '').trim();
  return AN.test(s) ? `Gottesdienst an ${s}` : AM.test(s) ? `Gottesdienst am ${s}` : name;
}

export const PHONE = /^0[1-9]\d+ \/ \d[\d ]+\d$/;
export function phone(number) {
  if (PHONE.test(number ?? '')) return number;
  const plain = String(number ?? '').trim().replace(/^(\+|00)49\s*(\(0\)|0)?\s*/, '0').replace(/[()]/g, ' ').trim();
  // Berlin has the only short one. Every other area ends where the first space or stroke stands.
  const m = /^(030|0[1-9]\d{2,4}(?=\D))([\d\s/.\u2010-\u2015-]*)$/.exec(plain);
  const rest = m?.[2].replace(/\D/g, '') ?? '';
  return rest.length < 4 ? number : `${m[1]} / ${rest.replace(/\B(?=(\d\d)+$)/g, ' ')}`;
}

export const putRight = (f) => ({
  ...f,
  ...(f.besondere_gottesdienste ? { besondere_gottesdienste: f.besondere_gottesdienste.map((s) => ({ ...s, name: service(s.name) })) } : {}),
  ...(f.gemeinde ? { gemeinde: { ...f.gemeinde, telefon: phone(f.gemeinde.telefon) } } : {}),
});
