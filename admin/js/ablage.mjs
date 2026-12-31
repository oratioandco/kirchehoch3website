// What was saved, as the signed-in person may see it: the list of changes, a file as it was on a day, and putting a file back.
// The editor signs in and keeps the sign-in; this file only uses it.

import { named } from './betreuung.mjs';

let place = null;
let fresh = '';
export const setPlace = (p) => { place = p; };
const user = () => { try { return JSON.parse(localStorage.getItem('sveltia-cms.user')) ?? {}; } catch { return {}; } };

const SAID = {
  401: 'Deine Anmeldung ist abgelaufen. Lade die Seite neu und melde dich noch einmal an.',
  403: 'Dein Konto darf das nicht ändern. Das macht {wer} für euch. Schreib {wem} kurz.',
  409: 'Gerade hat noch jemand gespeichert. Lade die Seite neu und versuch es noch einmal.',
};
const net = (url, options) => fetch(url, { cache: 'no-store', ...options }).catch(() => { throw new Error('Der Server antwortet nicht. Prüf dein Internet und versuch es dann noch einmal.'); });
async function renew() {
  const { refreshToken } = user();
  if (!refreshToken) return false;
  const r = await net(`${place.server}/login/oauth/access_token`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ client_id: place.kennung, grant_type: 'refresh_token', refresh_token: refreshToken }) });
  if (r.ok) fresh = (await r.json()).access_token;
  return r.ok;
}
async function ask(path, options = {}, again = true) {
  const r = await net(`${place.server}/api/v1/repos/${place.ablage}${path}`, { ...options, headers: { Authorization: `Bearer ${fresh || user().token}`, 'Content-Type': 'application/json' } });
  if (r.status === 401 && again && await renew()) return ask(path, options, false);
  if (!r.ok) throw Object.assign(new Error(named(SAID[r.status === 422 ? 409 : r.status] ?? 'Das hat nicht geklappt. Versuch es in einer Minute noch einmal.')), { taken: [409, 422].includes(r.status) });
  return r;
}
const branch = () => encodeURIComponent(place.zweig ?? 'main');

// from: the newest change the list shows. So the pages behind the first fit to it, also if somebody saves in between.
export const changes = async (page, limit, from) => (await ask(`/commits?sha=${from ?? branch()}&page=${page}&limit=${limit}&stat=false&verification=false&files=true`)).json();
// The name of the account that is signed in.
export const me = () => user().login ?? '';
// The version saved last, whoever saved it. Nothing when nobody is signed in or the store does not answer.
export const newest = async () => (user().token ? ask(`/branches/${branch()}`).then((r) => r.json()).then((b) => b.commit.id).catch(() => '') : '');
export const fileAt = async (path, ref = place.zweig ?? 'main') => (await ask(`/raw/${path}?ref=${ref}`)).text();
export const photo = async (name) => (await ask(`/raw/images/${name}?ref=${branch()}`)).blob();
export const markOf = async (path, ref) => (await (await ask(`/contents/${path}?ref=${ref}`)).json()).sha;
// The editor only forgets who was here. Without this the next person at the same computer would come in without a password.
export const signOut = () => fetch(`${place.server}/user/logout`, { keepalive: true, redirect: 'manual' }).catch(() => {});
// Only if the file is still the one that was seen: seen is its mark from then. Otherwise the server says no, and the error is marked as taken.
export async function putBack(path, seen, text, message) {
  const bytes = new TextEncoder().encode(text);
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  await ask(`/contents/${path}`, { method: 'PUT', body: JSON.stringify({ sha: seen, branch: place.zweig ?? 'main', message, content: btoa(s) }) });
}
