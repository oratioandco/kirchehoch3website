// How much a file may hold. Asked before every other rule, so that none of them ever reads something endless. The longest page of today has
// about 11,000 letters, facts.json about 21,000.

const MOST = { page: 40_000, rows: 1_000, row: 2_000, facts: 100_000 };
const say = (what, n, most) => `${what}: ${n}, Platz ist für ${most}. Kürz es bitte.`;
// '' if it fits.
export function tooMuch(path, text) {
  if (path.endsWith('.json')) return text.length > MOST.facts ? say('Unter „Termine und Angaben“ sind zu viele Zeichen', text.length, MOST.facts) : '';
  if (text.length > MOST.page) return say('Auf dieser Seite sind zu viele Zeichen', text.length, MOST.page);
  const rows = text.split('\n');
  if (rows.length > MOST.rows) return say('Auf dieser Seite sind zu viele Zeilen', rows.length, MOST.rows);
  const long = Math.max(...rows.map((l) => l.length));
  return long > MOST.row ? say('Ein Text auf dieser Seite ist zu lang', long, MOST.row) : '';
}
export const tooLong = (n, most) => `Das ist zu lang: ${n} Zeichen, Platz ist für ${most}. Kürz es bitte.`;
