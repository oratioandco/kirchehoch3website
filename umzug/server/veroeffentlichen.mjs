// Veröffentlicht, was im Formular gespeichert wurde: node umzug/server/veroeffentlichen.mjs /srv/website/einstellungen.json
//
// Looks every few seconds whether something new was saved. Then: take only content/ and photos from there, put them beside the program
// from the owner's own folder, build, check, and only if everything is right change the website over, in one step.
// Whatever the volunteers' account can write to, it never changes a program that runs here.

import { execFile, execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { write } from '../../admin/js/fakten.mjs';
import { closedFault, closedWords, sameAreas, withAreas } from '../../admin/js/bereiche.mjs';
import { named, setCare } from '../../admin/js/betreuung.mjs';
import { builtAnew, fixedFacts, onlyOffered } from '../../admin/js/fest.mjs';
import { tooMuch } from '../../admin/js/mass.mjs';
import { labelOf, valueFaults } from '../../admin/js/werte.mjs';
import { wordFaults } from '../../admin/js/worte.mjs';
import { takeBack } from '../../admin/js/zurueck.mjs';
import { addAvif, canAvif, forgetAvif } from './avif.mjs';
import { plainPhoto } from './foto.mjs';
import { clean, reasonsOf } from './gruende.mjs';
import { textOf } from './lesen.mjs';
import { noteOnline } from './notiz.mjs';
import { OFFERED, PHOTO } from './wege.mjs';

const run = promisify(execFile);
const set = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const once = process.argv.includes('--einmal');
const { ablage, programm, ordner, zweig = 'main', alle = 5, behalten = 5 } = set;
const [releases, work, live, stateDir] = ['fassungen', 'arbeit', 'live', 'stand'].map((n) => resolve(ordner, n));
for (const d of [releases, stateDir]) mkdirSync(d, { recursive: true });

const git = (...a) => execFileSync('git', ['-c', 'safe.directory=*', '--git-dir', ablage, ...a], { maxBuffer: 2 ** 28 });
const berlin = () => new Date().toLocaleDateString('sv', { timeZone: 'Europe/Berlin' });
const stateFile = join(stateDir, 'stand.json');
// zustand, fassung, tag: what became of the newest version, and on which day. gut, gebaut: the last version that went online, and the day
// its pages were built for. gruende, von: why the newest one did not, and with which version each reason came. dazu: the changes after the last
// good version that are online all the same.
const state = existsSync(stateFile) ? JSON.parse(readFileSync(stateFile, 'utf8')) : {};
if (state.zustand === 'online') { state.gut ??= state.fassung; state.gebaut ??= state.tag; }
function say(more) {
  Object.assign(state, more);
  writeFileSync(`${stateFile}.neu`, JSON.stringify(state));
  renameSync(`${stateFile}.neu`, stateFile);
}
const env = { PATH: process.env.PATH, HOME: work, TZ: 'Europe/Berlin', NUR_SEITEN: '1' };
const node = (args) => run(process.execPath, args, { cwd: work, env, timeout: 5 * 60e3, maxBuffer: 2 ** 26 });

class Refused extends Error { constructor(reasons) { super(reasons.join('\n')); this.reasons = reasons; } }
// The reasons stand in the form, so they call whoever looks after the website by the name the form uses.
setCare(set.zugang?.betreuung);
const BACK = named('Mach die Änderung unter „Letzte Änderungen“ rückgängig. Warst du es nicht, kennt vielleicht jemand dein Passwort. Dann hilft euch {wer} weiter. Schreib {wem} kurz.');
const beyond = (what) => new Refused([`${what} Das geht im Formular nicht, und darum kommt es nicht online. ${BACK}`]);

// The owner has changed something fixed in the own folder, and the store does not have it yet. Nobody who uses the form could do anything
// about that. So it is taken from the own folder, as long as nobody has touched it in the store since the last version that went online.
const LAG = 'Achtung, in deinem eigenen Ordner anders als in der Ablage, und von dort genommen. Ruf auf: sh umzug/server/einrichten.sh abgleich.';
const lastGood = (path) => { if (!state.gut) return ''; try { return textOf(git('cat-file', 'blob', `${state.gut}:${path}`)).text; } catch { return ''; } };
const ownFacts = JSON.parse(readFileSync(join(programm, 'content/facts.json'), 'utf8'));
const parsed = (text) => { try { return JSON.parse(text); } catch { return {}; } };
// The same rules for values and sentences as in the form and at the door. What the owner has, or what is online already, is right as it is.
const five = (list) => { if (list.length) throw new Refused([...new Set(list)].slice(0, 5)); };
// What the form does not offer inside a file is compared with the owner's own folder. The door of the store (tuer.mjs) has looked already.
// Gives back what goes on to the build: of the facts it is put together anew, so that nothing gets there which this comparison did not see.
function allowed(path, now) {
  // The size before every other rule: none of them ever reads something endless.
  const big = tooMuch(path, now);
  if (big) throw new Refused([`${path.endsWith('.json') ? 'In „Termine und Angaben“' : `Auf der ${clean(path)}`}: ${big}`]);
  const before = readFileSync(join(programm, path), 'utf8');
  const last = lastGood(path);
  if (path === 'content/facts.json') {
    let facts;
    try { facts = JSON.parse(now); } catch { return now; } // The build says what is wrong with it, and where.
    const odd = valueFaults(facts, parsed(last), JSON.parse(before));
    five(odd.filter(([, , other]) => other).map(([key, text]) => `In „Termine und Angaben“, ${labelOf(key) || 'eine Angabe'}: ${text}`));
    const names = [...new Set(fixedFacts(JSON.parse(before), facts).map(([name]) => `„${name}“`))];
    const lag = names.length && last && !fixedFacts(JSON.parse(last), facts).length;
    if (lag) console.log(`${LAG} ${names.join(', ')}`);
    else if (names.length) throw beyond(`In „Termine und Angaben“ ist etwas anders, das fest ist: ${names.join(', ')}.`);
    five(odd.map(([key, text]) => `In „Termine und Angaben“, ${labelOf(key) || 'eine Angabe'}: ${text}`));
    return write(onlyOffered(JSON.parse(before), facts));
  }
  const words = (text) => five(wordFaults(text, [last, before], ownFacts).map(([, fault]) => `Auf der ${clean(path)}: ${fault}`));
  if (!builtAnew(before, now)) { words(now); return now; }
  const page = last && sameAreas(last, now) ? withAreas(before, now) : null;
  if (page && !builtAnew(before, page)) { console.log(`${LAG} ${path}`); words(page); return page; }
  const closed = closedFault(before, now);
  throw beyond(`Auf der ${clean(path)} ist etwas anders, das fest ist: ${closed ? `${closedWords(closed)}.` : 'der Aufbau, oder wohin ein Link führt.'}`);
}
// A sign for programs at the beginning of a file is left out: the form cannot show it, so nobody could take it away.
const stored = (path, v) => { try { return textOf(bytesOf(v)).text; } catch { throw beyond(`${path.endsWith('.json') ? '„Termine und Angaben“' : `Die ${clean(path)}`} lässt sich nicht lesen.`); } };
const filesAt = (sha, ...paths) => new Map(git('ls-tree', '-r', '-z', '--full-tree', sha, ...paths).toString().split('\0').filter(Boolean).map((l) => /^(\d+) \w+ (\w+)\t(.*)$/s.exec(l).slice(1)).filter(([mode]) => /^100(644|755)$/.test(mode)).map(([, blob, path]) => [path, blob]));
// A page nobody can take away in the form. Is it gone all the same, it stays online as it was last.
const lastOf = (sha, path) => { for (const c of git('log', '--format=%H', sha, '--', path).toString().split('\n').filter(Boolean)) { const blob = filesAt(c, path).get(path); if (blob) return blob; } throw new Error(`${path} war nie in der Ablage.`); };
const avifs = join(stateDir, 'avif');
const formPhotos = () => readdirSync(join(work, 'images')).filter((n) => PHOTO.test(`images/${n}`));
// files: path → a blob of the store, or the bytes themselves where a change was put on top of a version (onTop).
const bytesOf = (v) => (Buffer.isBuffer(v) ? v : git('cat-file', 'blob', v));
const filesOf = (sha) => filesAt(sha, 'content', 'images');
function collect(sha, files) {
  rmSync(work, { recursive: true, force: true });
  cpSync(programm, work, { recursive: true, filter: (p) => !/\/(\.git|node_modules)$/.test(p) });
  // Only what somebody can undo in the form is ever refused. Everything else in the store is left lying there and stops nobody.
  const strange = [...files].filter(([path, blob]) => path.startsWith('content/') && !OFFERED.includes(path) && !(existsSync(join(programm, path)) && bytesOf(blob).equals(readFileSync(join(programm, path))))).map(([path]) => path);
  if (strange.length) console.log(`Achtung, in der Ablage anders als im eigenen Ordner, und darum nicht genommen: ${strange.join(', ')}`);
  const texts = OFFERED.map((path) => { const text = allowed(path, stored(path, files.get(path) ?? lastOf(sha, path))); writeFileSync(join(work, path), text); return text; });
  const photos = [...files].filter(([path]) => PHOTO.test(path)).map(([path, blob]) => [path, bytesOf(blob)]);
  // A photo that was exchanged goes offline too. Somebody may have changed their mind about being on it.
  const used = (path) => texts.some((t) => t.includes(`(${path.slice(7).replace(/-\d+\.\w+$/, '')})`));
  for (const n of readdirSync(join(work, 'images'))) if (PHOTO.test(`images/${n}`)) rmSync(join(work, 'images', n));
  for (const [path, bytes] of photos.filter(([p]) => used(p))) {
    const photo = plainPhoto(bytes);
    if (!photo) throw new Refused(['Eines der neuen Fotos lässt sich nicht zeigen: Die Datei ist kein Foto oder viel zu groß. Öffne die Seite, tipp unter dem Foto auf „Anderes Foto nehmen“ und wähl es noch einmal aus.']);
    writeFileSync(join(work, path), photo);
  }
  const left = canAvif() ? addAvif(join(work, 'images'), formPhotos(), avifs) : [];
  if (left.length) console.log(`Diese Fotos gehen als JPG online, avifenc kommt mit ihnen nicht zurecht: ${left.join(', ')}`);
}

// The build and the checks end with an error in two cases: something in the texts is wrong, or something on this server.
const refusedByBuild = (e) => { if (!/Es wurde nichts geschrieben/.test(e.stderr ?? '')) throw e; throw new Refused(clean(e.stderr).split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 5)); };
const refusedByCheck = (e) => { console.log(e.stdout); if (!/code: 'ERR_ASSERTION'/.test(e.stdout ?? '')) throw e; throw new Refused(reasonsOf(e.stdout)); };
let tries = 0;
let again = 0;

// Puts a version together, builds and checks it. Whatever is wrong with it ends in an error, and the website stays as it was.
async function judge(sha, files) {
  collect(sha, files);
  await node(['build.mjs']).catch(refusedByBuild);
  await node(['--test', '--test-reporter=tap', 'check.mjs']).catch(refusedByCheck);
}
async function put(sha, files, day) {
  await judge(sha, files);
  const name = `${new Date().toISOString().replace(/[:.]/g, '-')}-${sha.slice(0, 8)}`;
  await node(['build.mjs', `--out=${join(releases, name)}`]);
  if (set.zugang) writeFileSync(join(releases, name, 'admin/zugang.json'), JSON.stringify(set.zugang));
  rmSync(`${live}.neu`, { force: true });
  symlinkSync(join(releases, name), `${live}.neu`);
  renameSync(`${live}.neu`, live);
  for (const old of readdirSync(releases).sort().slice(0, -behalten)) rmSync(join(releases, old), { recursive: true });
  state.gebaut = day;
  forgetAvif(join(work, 'images'), formPhotos(), avifs);
  console.log(`Online: ${name}`);
}
// A whole version of the store: the last good one from now on.
const putWhole = async (sha, day) => { await put(sha, filesOf(sha), day); Object.assign(state, { gut: sha, dazu: [] }); };

// What is wrong with a version. An error that says nothing about the texts can be the fault of this server. If the last good version can still
// be built here, it is not, and the change is what the build stumbles over: then that is refused, and nobody else has to wait for it.
const STUMBLES = `Mit etwas in dieser Änderung kommt die Website nicht zurecht. ${BACK}`;
async function reasons(work) {
  const once = () => work().then(() => [], (e) => { if (e instanceof Refused) return e.reasons; throw e; });
  try { return await once(); } catch (e) {
    if (!state.gut) throw e;
    try { await judge(state.gut, filesOf(state.gut)); } catch (last) { if (!(last instanceof Refused)) throw e; }
    console.log(`Der Bau bricht ab, mit der letzten guten Fassung nicht:\n${e.stack}`);
    return once().catch(() => [STUMBLES]);
  }
}

// One change on top of a version, and nothing of what others have in the same files: the undo of the form (zurueck.mjs), the other way round.
// Nothing if it sits on words that are not in that version.
const same = (a, b) => a === b || Boolean(a && b && bytesOf(a).equals(bytesOf(b)));
// back: the change is taken out again instead.
function onTop(files, sha, back = false) {
  const [before, after] = (back ? [sha, `${sha}^`] : [`${sha}^`, sha]).map(filesOf);
  const out = new Map(files);
  for (const path of git('diff-tree', '-r', '-z', '--name-only', '--no-commit-id', `${sha}^`, sha, '--', 'content', 'images').toString().split('\0').filter(Boolean)) {
    const [old, now, here] = [before.get(path), after.get(path), files.get(path)];
    if (same(here, now)) continue;
    if (same(here, old)) { if (now) out.set(path, now); else out.delete(path); continue; }
    if (!OFFERED.includes(path) || !old || !now || !here) return null;
    try {
      const [text, stays] = takeBack(path, ...[now, old, here].map((v) => textOf(bytesOf(v)).text));
      if (stays.length) return null;
      out.set(path, Buffer.from(text));
    } catch { return null; }
  }
  return out;
}
// The newest version was refused, for the reasons in no. Several people may have saved since the last good one. Every change is looked at by
// itself, on top of the good ones before it: the good ones can go online, the others wait to be put right. Every reason is kept with the change
// it came with, so that nobody is told that somebody else's fault is theirs. von: that change for every reason. dazu: the good changes after
// the first fault. files: the last good version with them.
const seen = new Map();
async function sort(sha, day, no) {
  const from = new Map();
  const dazu = [];
  let files = null;
  let waits = false;
  let list = [];
  try { list = git('rev-list', '--reverse', '--first-parent', `${state.gut}..${sha}`).toString().split('\n').filter(Boolean); } catch { /* the store is a new one */ }
  for (const c of list) {
    if (!files) {
      const found = seen.get(c) ?? (c === sha ? no : await reasons(() => putWhole(c, day)));
      if (!found.length) { say({ online: new Date().toISOString() }); continue; }
      seen.set(c, found);
      files = filesOf(state.gut);
    } else {
      const next = onTop(files, c);
      waits ||= !next;
      if (next && !seen.has(c)) seen.set(c, await reasons(() => judge(c, next)));
      if (next && !seen.get(c).length) { files = next; dazu.push(c); }
    }
    for (const g of seen.get(c) ?? []) if (!from.has(g)) from.set(g, c);
  }
  const von = no.map((g) => from.get(g) ?? sha);
  // Somebody has put their own fault right, and it is still another one that stops the newest version: then all goes but that.
  if (waits) {
    let rest = filesOf(sha);
    for (const c of [...new Set(von)].sort((a, b) => list.indexOf(b) - list.indexOf(a))) rest &&= onTop(rest, c, true);
    if (rest && !(await reasons(() => judge(sha, rest))).length) return { von, dazu: list.filter((c) => !von.includes(c) && list.indexOf(c) > list.indexOf(state.gut)), files: rest };
  }
  return { von, dazu, files };
}
// The good changes go online, and on a new day the pages have other dates, also while a change waits to be put right.
async function putRest(sha, day, no) {
  for (const last of [false, true]) {
    const found = await sort(sha, day, no);
    if (state.gebaut === day && found.dazu.join() === (state.dazu ?? []).join()) return found;
    const again = await reasons(() => put(state.gut, found.files ?? filesOf(state.gut), day));
    if (!again.length) { if (found.dazu.length) say({ online: new Date().toISOString() }); return found; }
    // What was right yesterday need not be today.
    console.log(`Auch die letzte gute Fassung geht heute nicht: ${again.join(' ')}`);
    if (last) return { ...found, dazu: [] };
    seen.clear();
  }
}

async function publish(sha, day) {
  say({ zustand: 'prueft', geprueft: new Date().toISOString() });
  try {
    const no = await reasons(() => putWhole(sha, day));
    const { von, dazu } = no.length && state.gut ? await putRest(sha, day, no) : { von: no.map(() => sha), dazu: [] };
    const now = new Date().toISOString();
    tries = 0;
    say({ zustand: no.length ? 'abgelehnt' : 'online', fassung: sha, tag: day, seit: now, ...(no.length ? {} : { online: now }), gruende: no, von, dazu });
    if (no.length) console.log(`Nicht online: ${sha.slice(0, 8)}\n${no.join('\n')}`);
  } catch (e) {
    // After a fault of the server the same change is tried again: after one minute, two, four, and at most an hour.
    again = Date.now() + Math.min(60, 2 ** tries) * 60e3;
    tries += 1;
    say({ zustand: 'stoerung', fassung: sha, tag: day, seit: new Date().toISOString(), gruende: [], von: [], dazu: [] });
    console.log(`Störung auf dem Server, neuer Versuch folgt: ${sha.slice(0, 8)}\n${e.stack}`);
  }
}

if (set.zugang && !existsSync(join(ablage, 'hooks/pre-receive.d/formular'))) console.log('Achtung, vor der Ablage fehlt die Tür. Ruf auf: sh umzug/server/einrichten.sh tuer');
if (!canAvif()) console.log('Das Programm avifenc fehlt. Fotos aus dem Formular gehen als JPG online und laden langsamer. Es steckt im Paket libavif-bin.');
// Files that lie on the server only (umzug/BEARBEITEN.md). A page links to them, and nothing else would notice that one is missing.
const own = JSON.parse(readFileSync(join(programm, 'site.json'), 'utf8')).adresse;
for (const u of Object.values(JSON.parse(readFileSync(join(programm, 'content/facts.json'), 'utf8')).links)) if (u.startsWith(own) && !existsSync(join(ordner, 'dateien', decodeURIComponent(u.slice(own.length))))) console.log(`Achtung, diese Datei fehlt: ${join(ordner, 'dateien', decodeURIComponent(u.slice(own.length)))}`);

// Every change that is online by now goes into a note (notiz.mjs). Whatever goes wrong with that, the website goes on.
let silent = '';
function note() {
  try { noteOnline({ state, ordner, notiz: set.notiz, git, site: own }); silent = ''; } catch (e) {
    if (e.message !== silent) console.log(`Achtung, die Notiz lässt sich nicht schreiben: ${e.message}`);
    silent = e.message;
  }
}

// The first time always: the program itself may be new.
for (let first = true; ; first = false) {
  try {
    const sha = git('rev-parse', `refs/heads/${zweig}`).toString().trim();
    // Once a day too, so that search engines read the next date and not the last.
    if (first || sha !== state.fassung || berlin() !== state.tag || (state.zustand === 'stoerung' && Date.now() > again)) await publish(sha, berlin());
    note();
  } catch (e) { console.log(`Die Ablage ist nicht zu lesen: ${e.message}`); }
  if (once) break;
  await new Promise((ok) => { setTimeout(ok, alle * 1000); });
}
