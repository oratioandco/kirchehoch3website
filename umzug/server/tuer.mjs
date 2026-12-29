// The door of the store: git runs this before it takes in a change (hooks/pre-receive.d/formular, put there by einrichten.sh tuer).
//   node tuer.mjs KONTO-DER-BETREUUNG [--sekunden=20] < "old new ref"
//
// The list in the Caddyfile sees method and path of a request. Which files a request saves stands inside it, so only the change itself can
// be judged. From everybody but the owner it takes what the form does, and nothing else: new words in a page or in the facts, a new photo.
// Whoever knows somebody's password can so do nothing here that the others could not undo in the form. When in doubt it says no.
// What no rule can see, whoever looks after the website reads in the note (notiz.mjs). So the name on a change must be the true one.

import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { closedFault, closedWords } from '../../admin/js/bereiche.mjs';
import { builtAnew, dayOf, fixedFacts, savedOn } from '../../admin/js/fest.mjs';
import { setFacts } from '../../admin/js/angaben.mjs';
import { tooMuch } from '../../admin/js/mass.mjs';
import { lost, stays } from '../../admin/js/pruefen.mjs';
import { changesIn, nameOf } from '../../admin/js/unterschied.mjs';
import { labelOf, valueFaults } from '../../admin/js/werte.mjs';
import { wordFaults } from '../../admin/js/worte.mjs';
import { readFacts } from '../../build/facts.mjs';
import { plainPhoto } from './foto.mjs';
import { textOf } from './lesen.mjs';
import { PHOTO, isOffered } from './wege.mjs';

const git = (...a) => execFileSync('git', a, { maxBuffer: 2 ** 28 });
const no = (why) => { console.error(`Nicht angenommen: ${why}`); process.exit(1); };
const programm = resolve(import.meta.dirname, '../..');
const sizeOf = (blob) => Number(git('cat-file', '-s', blob));
// A letter takes four bytes at most, so whatever is longer than this is too long without a look at it.
const MOST = 1e6;
const read = (blob) => textOf(git('cat-file', 'blob', blob));

// Gitea tells the door which account is signed in. The change itself can say anything about who wrote it, and when.
function whose(sha) {
  if (!process.env.GITEA_PUSHER_ID) return;
  const plain = (s) => (s ?? '').replace(/^[\s.,:;<>"'\\]+|[\s.,:;<>"'\\]+$|[<>\n]/g, '');
  const [name, mail] = ['NAME', 'EMAIL'].map((k) => plain(process.env[`GIT_AUTHOR_${k}`]));
  const said = git('log', '-1', '--format=%an%n%ae%n%cn%n%ce', sha).toString().split('\n').slice(0, 4).map(plain);
  if (!mail || said.join('\n') !== [name, mail, name, mail].join('\n')) no('die Änderung trägt einen anderen Namen als das Konto, das sie speichert.');
  const times = git('log', '-1', '--format=%at %ct', sha).toString().trim().split(' ');
  if (times.some((t) => Math.abs(Date.now() / 1000 - t) > 3600)) no('die Änderung trägt eine andere Zeit als die, zu der sie gespeichert wird.');
}

function words(path, before, now) {
  // The size before every other rule: none of them ever reads something endless.
  const big = tooMuch(path, now);
  if (big) no(`${nameOf(path)}: ${big}`);
  const mine = (p) => (existsSync(join(programm, p)) ? readFileSync(join(programm, p), 'utf8') : null);
  const own = mine(path) ?? before;
  // As it was here, or as the owner has it by now: both are right.
  const same = path.endsWith('.json') ? (old) => !fixedFacts(JSON.parse(old), JSON.parse(now)).length : (old) => !builtAnew(old, now);
  if (!same(before) && !same(own)) {
    const closed = path.endsWith('.json') ? null : closedFault(before, now) ?? closedFault(own, now);
    no(closed ? `${nameOf(path)}: ${closedWords(closed)}.` : `${nameOf(path)}: Hier ist etwas anders, das im Formular nicht zu ändern ist.`);
  }
  // The day of the change is the day it is saved, or it stays as it was.
  const dayIn = path.endsWith('.json') ? (s) => JSON.parse(s).stand : dayOf;
  if (![before, own].map(dayIn).includes(dayIn(now)) && !savedOn(dayIn(now))) no(`${nameOf(path)}: Der Tag der letzten Änderung stimmt nicht.`);
  // Whatever the form or the build would refuse is refused here already. So hardly anything gets into the store that then waits there.
  if (path.endsWith('.json')) {
    const facts = JSON.parse(now);
    const [no1] = valueFaults(facts, JSON.parse(before), JSON.parse(own));
    if (no1) no(`${nameOf(path)}, ${labelOf(no1[0]) || 'eine Angabe'}: ${no1[1]}`);
    readFacts(now);
  } else {
    const facts = JSON.parse(mine('content/facts.json') ?? 'null');
    if (facts) setFacts(facts);
    const [no1] = wordFaults(now, [before, own], facts);
    if (no1) no(`${nameOf(path)}: ${no1[1]}`);
    if (lost(now, before).length) no(`${nameOf(path)}: ${stays}`);
  }
  // What "Letzte Änderungen" cannot show, nobody could undo there.
  if (path.endsWith('.json')) setFacts(JSON.parse(before));
  changesIn(path, before, now);
}
function change(old, now, ref) {
  if (ref !== 'refs/heads/main' || [old, now].some((s) => /^0+$/.test(s))) no('nur der eine Zweig, aus dem die Website entsteht.');
  if (git('rev-parse', `${now}^@`).toString().trim() !== old) no('jede Änderung kommt einzeln, auf dem neuesten Stand.');
  if (!/^Im Formular (geändert|zurückgeholt): [^\n]+\n*$/.test(git('log', '-1', '--format=%B', now).toString())) no('die Änderung sagt nicht, dass sie aus dem Formular kommt.');
  whose(now);
  const parts = git('diff-tree', '-r', '-z', '--raw', '--no-renames', old, now).toString().split('\0');
  for (let i = 0; i + 1 < parts.length; i += 2) {
    const [, mode, from, to, what] = parts[i].split(' ');
    const path = parts[i + 1];
    if (parts.length > 100) no('so viel auf einmal ändert das Formular nicht.');
    if (what !== 'D' && sizeOf(to) > 2 * MOST) no(`${path} ist viel zu groß.`);
    if (mode === '100644' && what === 'A' && PHOTO.test(path)) { if (!plainPhoto(git('cat-file', 'blob', to))) no(`${path} ist kein Foto oder viel zu groß.`); }
    else if (mode === '100644' && what === 'M' && isOffered(path)) {
      if (sizeOf(to) > MOST) no(`${nameOf(path)}: Das ist viel zu lang. Kürz es bitte.`);
      const now = read(to);
      if (now.mark) no(`${path} beginnt mit einem Zeichen, das man nicht sieht.`);
      words(path, read(from).text, now.text);
    }
    else no(`${path} gehört nicht zu dem, was das Formular ändert.`);
  }
}

const [owner, ...how] = process.argv.slice(2);
if (!owner) no('die Tür weiß nicht, wer die Betreuung ist.');
// The door looks in a program of its own that has a few seconds. Whatever keeps it busy for longer is no ordinary change, and nobody waits.
if (process.env.GITEA_PUSHER_NAME !== owner && !how.includes('--pruefen')) {
  const seconds = Number(/^--sekunden=([\d.]+)$/.exec(how[0] ?? '')?.[1] ?? 20);
  const { status, signal, error } = spawnSync(process.execPath, [import.meta.filename, owner, '--pruefen'], { stdio: 'inherit', timeout: seconds * 1000, killSignal: 'SIGKILL' });
  if (error || signal) no('das zu prüfen dauert zu lange. Mach die Änderung bitte kleiner.');
  process.exitCode = status;
} else if (process.env.GITEA_PUSHER_NAME !== owner) {
  try { for (const line of readFileSync(0, 'utf8').split('\n').filter(Boolean)) change(...line.split(' ')); } catch (e) { no(e.message.replace(/^content\/facts\.json hat .*\n\s*/, '').split('\n')[0]); }
}
