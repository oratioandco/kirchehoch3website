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
import { builtAnew, fixedFacts, onlyOffered } from '../../admin/js/fest.mjs';
import { plainPhoto } from './foto.mjs';
import { clean, reasonsOf } from './gruende.mjs';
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
const state = existsSync(stateFile) ? JSON.parse(readFileSync(stateFile, 'utf8')) : {};
function say(more) {
  Object.assign(state, more);
  writeFileSync(`${stateFile}.neu`, JSON.stringify(state));
  renameSync(`${stateFile}.neu`, stateFile);
}
const env = { PATH: process.env.PATH, HOME: work, TZ: 'Europe/Berlin', NUR_SEITEN: '1' };
const node = (args) => run(process.execPath, args, { cwd: work, env, timeout: 5 * 60e3, maxBuffer: 2 ** 26 });

class Refused extends Error { constructor(reasons) { super(reasons.join('\n')); this.reasons = reasons; } }
const BACK = 'Mach die Änderung unter „Letzte Änderungen“ rückgängig. Warst du es nicht, melde dich bei der Person, die eure Website betreut: Vielleicht kennt jemand ein Passwort, der es nicht kennen soll.';
const beyond = (what) => new Refused([`${what} Das geht im Formular nicht, und darum kommt es nicht online. ${BACK}`]);

// What the form does not offer inside a file is compared with the owner's own folder. The door of the store (tuer.mjs) has looked already.
// Gives back what goes on to the build: of the facts it is put together anew, so that nothing gets there which this comparison did not see.
function allowed(path, now) {
  const before = readFileSync(join(programm, path), 'utf8');
  if (path === 'content/facts.json') {
    let facts;
    try { facts = JSON.parse(now); } catch { return now; } // The build says what is wrong with it, and where.
    const names = [...new Set(fixedFacts(JSON.parse(before), facts).map(([name]) => `„${name}“`))];
    if (names.length) throw beyond(`In „Termine und Angaben“ ist etwas anders, das fest ist: ${names.join(', ')}.`);
    return write(onlyOffered(JSON.parse(before), facts));
  }
  if (builtAnew(before, now)) throw beyond(`Auf der ${clean(path)} ist etwas anders, das fest ist: der Aufbau, oder wohin ein Link führt.`);
  return now;
}
const filesAt = (sha, ...paths) => new Map(git('ls-tree', '-r', '-z', '--full-tree', sha, ...paths).toString().split('\0').filter(Boolean).map((l) => /^(\d+) \w+ (\w+)\t(.*)$/s.exec(l).slice(1)).filter(([mode]) => /^100(644|755)$/.test(mode)).map(([, blob, path]) => [path, blob]));
// A page nobody can take away in the form. Is it gone all the same, it stays online as it was last.
const lastOf = (sha, path) => { for (const c of git('log', '--format=%H', sha, '--', path).toString().split('\n').filter(Boolean)) { const blob = filesAt(c, path).get(path); if (blob) return blob; } throw new Error(`${path} war nie in der Ablage.`); };
function collect(sha) {
  rmSync(work, { recursive: true, force: true });
  cpSync(programm, work, { recursive: true, filter: (p) => !/\/(\.git|node_modules)$/.test(p) });
  const files = filesAt(sha, 'content', 'images');
  // Only what somebody can undo in the form is ever refused. Everything else in the store is left lying there and stops nobody.
  const strange = [...files].filter(([path, blob]) => path.startsWith('content/') && !OFFERED.includes(path) && !(existsSync(join(programm, path)) && git('cat-file', 'blob', blob).equals(readFileSync(join(programm, path))))).map(([path]) => path);
  if (strange.length) console.log(`Achtung, in der Ablage anders als im eigenen Ordner, und darum nicht genommen: ${strange.join(', ')}`);
  const texts = OFFERED.map((path) => { const text = allowed(path, git('cat-file', 'blob', files.get(path) ?? lastOf(sha, path)).toString()); writeFileSync(join(work, path), text); return text; });
  const photos = [...files].filter(([path]) => PHOTO.test(path)).map(([path, blob]) => [path, git('cat-file', 'blob', blob)]);
  // A photo that was exchanged goes offline too. Somebody may have changed their mind about being on it.
  const used = (path) => texts.some((t) => t.includes(`(${path.slice(7).replace(/-\d+\.\w+$/, '')})`));
  for (const n of readdirSync(join(work, 'images'))) if (PHOTO.test(`images/${n}`)) rmSync(join(work, 'images', n));
  for (const [path, bytes] of photos.filter(([p]) => used(p))) {
    const photo = plainPhoto(bytes);
    if (!photo) throw new Refused(['Eines der neuen Fotos lässt sich nicht zeigen: Die Datei ist kein Foto oder viel zu groß. Öffne die Seite, tipp unter dem Foto auf „Anderes Foto nehmen“ und wähl es noch einmal aus.']);
    writeFileSync(join(work, path), photo);
  }
}

// The build and the checks end with an error in two cases: something in the texts is wrong, or something on this server.
const refusedByBuild = (e) => { if (!/Es wurde nichts geschrieben/.test(e.stderr ?? '')) throw e; throw new Refused(clean(e.stderr).split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 5)); };
const refusedByCheck = (e) => { console.log(e.stdout); if (!/code: 'ERR_ASSERTION'/.test(e.stdout ?? '')) throw e; throw new Refused(reasonsOf(e.stdout)); };
let tries = 0;
let again = 0;

async function publish(sha, day) {
  say({ zustand: 'prueft', geprueft: new Date().toISOString() });
  try {
    collect(sha);
    await node(['build.mjs']).catch(refusedByBuild);
    await node(['--test', '--test-reporter=tap', 'check.mjs']).catch(refusedByCheck);
    const name = `${new Date().toISOString().replace(/[:.]/g, '-')}-${sha.slice(0, 8)}`;
    await node(['build.mjs', `--out=${join(releases, name)}`]);
    if (set.zugang) writeFileSync(join(releases, name, 'admin/zugang.json'), JSON.stringify(set.zugang));
    rmSync(`${live}.neu`, { force: true });
    symlinkSync(join(releases, name), `${live}.neu`);
    renameSync(`${live}.neu`, live);
    for (const old of readdirSync(releases).sort().slice(0, -behalten)) rmSync(join(releases, old), { recursive: true });
    const now = new Date().toISOString();
    tries = 0;
    say({ zustand: 'online', fassung: sha, tag: day, seit: now, online: now, gruende: [] });
    console.log(`Online: ${name}`);
  } catch (e) {
    const fault = !(e instanceof Refused);
    // After a fault of the server the same change is tried again: after one minute, two, four, and at most an hour.
    if (fault) { again = Date.now() + Math.min(60, 2 ** tries) * 60e3; tries += 1; }
    say({ zustand: fault ? 'stoerung' : 'abgelehnt', fassung: sha, tag: day, seit: new Date().toISOString(), gruende: fault ? [] : e.reasons });
    console.log(`${fault ? 'Störung auf dem Server, neuer Versuch folgt' : 'Nicht online'}: ${sha.slice(0, 8)}\n${fault ? e.stack : e.message}`);
  }
}

if (set.zugang && !existsSync(join(ablage, 'hooks/pre-receive.d/formular'))) console.log('Achtung, vor der Ablage fehlt die Tür. Ruf auf: sh umzug/server/einrichten.sh tuer');
// Files that lie on the server only (umzug/BEARBEITEN.md). A page links to them, and nothing else would notice that one is missing.
const own = JSON.parse(readFileSync(join(programm, 'site.json'), 'utf8')).adresse;
for (const u of Object.values(JSON.parse(readFileSync(join(programm, 'content/facts.json'), 'utf8')).links)) if (u.startsWith(own) && !existsSync(join(ordner, 'dateien', decodeURIComponent(u.slice(own.length))))) console.log(`Achtung, diese Datei fehlt: ${join(ordner, 'dateien', decodeURIComponent(u.slice(own.length)))}`);

// The first time always: the program itself may be new.
for (let first = true; ; first = false) {
  try {
    const sha = git('rev-parse', `refs/heads/${zweig}`).toString().trim();
    // Once a day too, so that search engines read the next date and not the last.
    if (first || sha !== state.fassung || berlin() !== state.tag || (state.zustand === 'stoerung' && Date.now() > again)) await publish(sha, berlin());
  } catch (e) { console.log(`Die Ablage ist nicht zu lesen: ${e.message}`); }
  if (once) break;
  await new Promise((ok) => { setTimeout(ok, alle * 1000); });
}
