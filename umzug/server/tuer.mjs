// The door of the store: git runs this before it takes in a change (hooks/pre-receive.d/formular, put there by einrichten.sh tuer).
//   node tuer.mjs KONTO-DER-BETREUUNG < "old new ref"
//
// The list in the Caddyfile sees method and path of a request. Which files a request saves stands inside it, so only the change itself can
// be judged. From everybody but the owner it takes what the form does, and nothing else: new words in a page or in the facts, a new photo.
// Whoever knows somebody's password can so do nothing here that the others could not undo in the form. When in doubt it says no.

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { builtAnew, fixedFacts } from '../../admin/js/fest.mjs';
import { setFacts } from '../../admin/js/angaben.mjs';
import { changesIn } from '../../admin/js/unterschied.mjs';
import { plainPhoto } from './foto.mjs';
import { PHOTO, isOffered } from './wege.mjs';

const git = (...a) => execFileSync('git', a, { maxBuffer: 2 ** 28 });
const no = (why) => { console.error(`Nicht angenommen: ${why}`); process.exit(1); };
const programm = resolve(import.meta.dirname, '../..');
const text = (blob) => new TextDecoder('utf-8', { fatal: true }).decode(git('cat-file', 'blob', blob));

function words(path, before, now) {
  const own = existsSync(join(programm, path)) ? readFileSync(join(programm, path), 'utf8') : before;
  // As it was here, or as the owner has it by now: both are right.
  const same = path.endsWith('.json') ? (old) => !fixedFacts(JSON.parse(old), JSON.parse(now)).length : (old) => !builtAnew(old, now);
  if (!same(before) && !same(own)) no(`${path} ist an einer Stelle anders, die im Formular nicht zu ändern ist.`);
  // What "Letzte Änderungen" cannot show, nobody could undo there.
  if (path.endsWith('.json')) setFacts(JSON.parse(before));
  changesIn(path, before, now);
}
function change(old, now, ref) {
  if (ref !== 'refs/heads/main' || [old, now].some((s) => /^0+$/.test(s))) no('nur der eine Zweig, aus dem die Website entsteht.');
  if (git('rev-parse', `${now}^@`).toString().trim() !== old) no('jede Änderung kommt einzeln, auf dem neuesten Stand.');
  if (!/^Im Formular (geändert|zurückgeholt): [^\n]+\n*$/.test(git('log', '-1', '--format=%B', now).toString())) no('die Änderung sagt nicht, dass sie aus dem Formular kommt.');
  const parts = git('diff-tree', '-r', '-z', '--raw', '--no-renames', old, now).toString().split('\0');
  for (let i = 0; i + 1 < parts.length; i += 2) {
    const [, mode, from, to, what] = parts[i].split(' ');
    const path = parts[i + 1];
    if (mode === '100644' && what === 'A' && PHOTO.test(path)) { if (!plainPhoto(git('cat-file', 'blob', to))) no(`${path} ist kein Foto oder viel zu groß.`); }
    else if (mode === '100644' && what === 'M' && isOffered(path)) words(path, text(from), text(to));
    else no(`${path} gehört nicht zu dem, was das Formular ändert.`);
  }
}

const owner = process.argv[2];
if (!owner) no('die Tür weiß nicht, wer die Betreuung ist.');
if (process.env.GITEA_PUSHER_NAME !== owner) {
  try { for (const line of readFileSync(0, 'utf8').split('\n').filter(Boolean)) change(...line.split(' ')); } catch (e) { no(e.message.split('\n')[0]); }
}
