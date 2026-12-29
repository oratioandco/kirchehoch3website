// Veröffentlicht, was im Formular gespeichert wurde: node umzug/server/veroeffentlichen.mjs /srv/website/einstellungen.json
//
// Looks every few seconds whether something new was saved. Then: take only content/ and photos from there, put them beside the program
// from the owner's own folder, build, check, and only if everything is right change the website over, in one step.
// Whatever the volunteers' account can write to, it never changes a program that runs here.

import { execFile, execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const set = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const once = process.argv.includes('--einmal');
const { ablage, programm, ordner, zweig = 'main', alle = 5, behalten = 5 } = set;
const [releases, work, live, stateDir] = ['fassungen', 'arbeit', 'live', 'stand'].map((n) => resolve(ordner, n));
for (const d of [releases, stateDir]) mkdirSync(d, { recursive: true });

const ALLOWED = /^(content\/(facts\.json|FORMAT\.txt|[\w.-]+\.md)|images\/[\w.-]+\.(avif|jpe?g|png|webp))$/;
// Signs and lists belong to the program. They come from there, even if somebody has put others into the store.
const OWN = /^images\/[\w.-]+\.(svg|json)$/;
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
// Out of the messages of the build and the checks: the sentences for people. The rest stays in the log.
const { LOCKED, PAGES } = await import(pathToFileURL(resolve(programm, 'admin/js/felder.mjs')));
const label = Object.fromEntries([...PAGES, ...LOCKED].map(([name, words]) => [name, words]));
const byFile = Object.fromEntries([...PAGES, ...LOCKED].map(([, words, path]) => [`${path.slice(1)}index.html`, words]));
const clean = (s) => s.replace(/\\n/g, ' ').replace(/^([\w/-]*index\.html): /, (m, f) => (byFile[f] ? `Seite „${byFile[f]}“: ` : '')).replace(/content\/([\w-]+)\.md/g, (m, n) => (label[n] ? `Seite „${label[n]}“` : m)).replace(/“ gehört in facts\.json, nicht in den Text\..*/g, '“ steht im Text. Tage, Uhrzeiten und Preise gehören unter „Termine und Angaben“, dann stimmen sie überall.').replace(/\s*\(README[^)]*\)/g, '')
  .replace(/content\/facts\.json(,)? hat .*?Fehler\.\s*/g, '').replace(/(content\/)?facts\.json/g, '„Termine und Angaben“').replace(/Es wurde nichts geschrieben.*/g, '').replace(/Zeile \d+: /g, '').replace(/\b(\d{4})-(\d\d)-(\d\d)\b/g, (m, y, mo, d) => `${Number(d)}.${Number(mo)}.${y}`).replace(/bei ausfaelle\b/g, 'bei „Sonntage ohne Gottesdienst“').trim();
function reasonsOf(text) {
  const failed = [...text.matchAll(/^\s*error: (?:\|-\n([\s\S]*?)\n\s*(?:code|name):|'([\s\S]*?)'\n|"([\s\S]*?)"\n|(.*)\n)/gm)].map((m) => clean((m[1] ?? m[2] ?? m[3] ?? m[4]).replace(/^\s+/gm, '').replace(/''/g, "'").split('\n+ actual')[0]));
  const said = [...new Set(failed)].filter((s) => /[a-zäöü]{3} [a-zäöüA-ZÄÖÜ]/.test(s) && !/^(Expected|The |Cannot|Missing|\w*Error)/.test(s));
  return said.length ? said.slice(0, 5) : ['Die Prüfung hat etwas gefunden, das sich nicht in einem Satz sagen lässt. Bitte melde dich bei der Person, die eure Website betreut.'];
}

function collect(sha) {
  rmSync(work, { recursive: true, force: true });
  cpSync(programm, work, { recursive: true, filter: (p) => !/\/(\.git|node_modules)$/.test(p) });
  const files = git('ls-tree', '-r', '-z', '--full-tree', sha, 'content', 'images').toString().split('\0').filter(Boolean).map((l) => /^(\d+) (\w+) (\w+)\t(.*)$/s.exec(l).slice(1)).filter(([, , , path]) => !OWN.test(path));
  const odd = files.filter(([mode, , , path]) => !/^100(644|755)$/.test(mode) || !ALLOWED.test(path));
  if (odd.length) throw new Refused([`Diese Datei gehört nicht auf die Website: ${odd[0][3]}`]);
  for (const n of readdirSync(join(work, 'images'))) if (!OWN.test(`images/${n}`)) rmSync(join(work, 'images', n));
  rmSync(join(work, 'content'), { recursive: true });
  mkdirSync(join(work, 'content'));
  for (const [, , blob, path] of files) writeFileSync(join(work, path), git('cat-file', 'blob', blob));
  // A photo that was exchanged goes offline too. Somebody may have changed their mind about being on it.
  const texts = readdirSync(join(work, 'content')).map((n) => readFileSync(join(work, 'content', n), 'utf8')).join('\n');
  for (const n of readdirSync(join(work, 'images'))) if (/^foto-/.test(n) && !texts.includes(`(${n.replace(/-\d+\.\w+$/, '')})`)) rmSync(join(work, 'images', n));
}

async function publish(sha, day) {
  say({ zustand: 'prueft', geprueft: new Date().toISOString() });
  try {
    collect(sha);
    await node(['build.mjs']).catch((e) => { throw new Refused(clean(e.stderr || e.message).split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 5)); });
    await node(['--test', '--test-reporter=tap', 'check.mjs']).catch((e) => { console.log(e.stdout); throw new Refused(reasonsOf(e.stdout ?? '')); });
    const name = `${new Date().toISOString().replace(/[:.]/g, '-')}-${sha.slice(0, 8)}`;
    await node(['build.mjs', `--out=${join(releases, name)}`]);
    if (set.zugang) writeFileSync(join(releases, name, 'admin/zugang.json'), JSON.stringify(set.zugang));
    rmSync(`${live}.neu`, { force: true });
    symlinkSync(join(releases, name), `${live}.neu`);
    renameSync(`${live}.neu`, live);
    for (const old of readdirSync(releases).sort().slice(0, -behalten)) rmSync(join(releases, old), { recursive: true });
    const now = new Date().toISOString();
    say({ zustand: 'online', fassung: sha, tag: day, seit: now, online: now, gruende: [] });
    console.log(`Online: ${name}`);
  } catch (e) {
    say({ zustand: 'abgelehnt', fassung: sha, tag: day, seit: new Date().toISOString(), gruende: e.reasons ?? ['Beim Veröffentlichen ist auf dem Server etwas schiefgegangen. Bitte melde dich bei der Person, die eure Website betreut.'] });
    console.log(`Nicht online: ${sha.slice(0, 8)}\n${e.reasons ? e.message : e.stack}`);
  }
}

for (;;) {
  try {
    const sha = git('rev-parse', `refs/heads/${zweig}`).toString().trim();
    // Once a day too, so that search engines read the next date and not the last.
    if (sha !== state.fassung || berlin() !== state.tag || state.zustand === 'prueft') await publish(sha, berlin());
  } catch (e) { console.log(`Die Ablage ist nicht zu lesen: ${e.message}`); }
  if (once) break;
  await new Promise((ok) => { setTimeout(ok, alle * 1000); });
}
