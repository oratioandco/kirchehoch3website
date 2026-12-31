// Who looks after the website. The name stands in the settings on the server only (einstellungen.json, zugang.betreuung) and comes to the form
// with zugang.json. Without one the sentences speak of "die Person, die eure Website betreut".

const NOBODY = { name: 'die Person, die eure Website betreut,', wem: 'ihr' };
let who = NOBODY;
// name: as the church calls them. wem: "ihm" or "ihr". Without it the name is said once more.
export function setCare({ name, wem } = {}) {
  const short = (s) => (typeof s === 'string' && s.trim().length <= 40 ? s.trim() : '');
  who = short(name) ? { name: short(name), wem: short(wem) || short(name) } : NOBODY;
}
// The name in a text of the form: {wer} changes it, {wem} one writes to.
export const named = (s) => s.replaceAll('{wer}', who.name).replaceAll('{wem}', who.wem);
export const care = (what = 'Das') => named(`${what} ändert {wer} für euch. Schreib {wem} kurz.`);
// A page nobody else can change at all.
export const onlyBy = (what) => (who === NOBODY ? named(`${what} kann nur ${NOBODY.name.slice(0, -1)} ändern.`) : named(`${what} kann nur {wer} ändern.`));
// The parts of the form with the name in their hints.
export const withName = (v) => (Array.isArray(v) ? v.map(withName) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'hint' && typeof x === 'string' ? named(x) : withName(x)])) : v);
