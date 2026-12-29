// The note for the person who looks after the website. No rule can tell whether an ordinary sentence is true. So every change that goes online
// is written down at once: what, where, by whom, and how to take it back. One file for every time something went online, a finished e-mail:
// /srv/website/notizen/2026-12-29T22-31-05.eml. notiz-senden.sh gives it to the mail program of the server a few minutes later. No web server
// gives it out.

import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setFacts } from '../../admin/js/angaben.mjs';
import { complete } from '../../admin/js/fakten.mjs';
import { WORKED_OUT } from '../../admin/js/fest.mjs';
import { changesInFull, nameOf, spot } from '../../admin/js/unterschied.mjs';
import { textOf } from './lesen.mjs';
import { PHOTO } from './wege.mjs';

const WIDE = 90;
const zone = { timeZone: 'Europe/Berlin' };
const time = (s) => new Intl.DateTimeFormat('de', { ...zone, weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date(s));
const line = (s) => String(s).replace(/[\p{C}\p{Zl}\p{Zp}]+/gu, ' ').trim();
// A mail has short lines. Every further one stands under the first. Only a link stays in one piece.
function wrap(s, first = '', rest = first) {
  const out = [];
  let row = first;
  for (const w of line(s).split(' ').flatMap((x) => (/^https?:/.test(x) ? [x.slice(0, 500)] : x.match(/.{1,80}/gsu) ?? []))) { if (row.length + w.length > WIDE && row.trim()) { out.push(row.trimEnd()); row = rest; } row += `${w} `; }
  return [...out, row.trimEnd()].join('\n');
}
const head = ({ von, an }, [day, hour], site) => [
  ...(von ? [`From: ${line(von)}`] : []), ...(an ? [`To: ${line(an)}`] : []), `Subject: Website: neu online am ${day}, ${hour} Uhr`, `Date: ${new Date().toUTCString().replace('GMT', '+0000')}`,
  'MIME-Version: 1.0', 'Content-Type: text/plain; charset=utf-8', 'Content-Transfer-Encoding: 8bit', '',
  wrap(`Das ist am ${day} online gegangen. Lies jeden Satz, jeden Namen, jede Nummer, jede Uhrzeit und jedes Foto. Ob etwas stimmt, kann kein Programm prüfen.`), '',
  wrap(`Zurücknehmen: Öffne im Formular „Letzte Änderungen“ (${site}admin/#/pages/aenderungen), such die Änderung an Name und Uhrzeit und tipp auf „Rückgängig machen“. Nach einer Minute ist sie weg.`), '',
  wrap('Kommt dir etwas seltsam vor, frag zuerst die Person. War sie es nicht, kennt jemand ihr Passwort: Schließ das Konto (umzug/BEARBEITEN.md, „Was nur du änderst“).'), '',
].join('\n');

// What the form works out by itself (fakten.mjs), and here says something else than the form would have said.
function byHand(before, after) {
  const [a, b] = [before, after].map((s) => JSON.parse(s));
  const by = complete(a, b, b.stand);
  const at = (o, path) => JSON.stringify(path.split('.').reduce((x, k) => x?.[k], o));
  return WORKED_OUT.filter((p) => at(a, p) !== at(b, p) && at(by, p) !== at(b, p)).map((p) => [`Von Hand geändert, rechnet sonst das Formular aus: ${p}`, at(a, p) ?? '', at(b, p) ?? '']);
}
// One change in words, and nothing of it is left out: a new text in full, the words before the days and numbers. git: runs git in the store and
// gives back bytes.
function inWords(sha, git, site, wasRefused) {
  const [at, who, mail, ...said] = git('log', '-1', '--format=%aI%n%an%n%ae%n%s', sha).toString().split('\n');
  const account = /^\d+\+([\w.-]+)@/.exec(mail)?.[1];
  const out = [`--- ${time(at)}, ${line(who).slice(0, 80)}${account && account !== who ? ` (Konto ${account})` : ''}`];
  if (wasRefused) out.push(wrap('Das war so nicht online, erst zusammen mit einer späteren Änderung.'));
  const form = /^Im Formular /.test(said[0]);
  if (!form) out.push(wrap(`Nicht aus dem Formular: ${line(said[0])}`));
  const file = (rev, path) => { try { return textOf(git('cat-file', 'blob', `${rev}:${path}`)).text; } catch { return ''; } };
  try { setFacts(JSON.parse(file(sha, 'content/facts.json'))); } catch { /* the last ones will do */ }
  const paths = git('diff-tree', '-r', '-z', '--name-only', '--no-commit-id', `${sha}^`, sha).toString().split('\0').filter(Boolean);
  for (const path of paths.filter((p) => nameOf(p))) {
    const [before, after] = [file(`${sha}^`, path), file(sha, path)];
    const way = path.endsWith('.json') ? '' : ` (${site}${(/^path: \/(.*)$/m.exec(after)?.[1] ?? '').slice(0, 60)})`;
    out.push(wrap(`${nameOf(path)}${way}`));
    let all;
    try { all = changesInFull(path, before, after); if (path.endsWith('.json')) all.push(...byHand(before, after)); } catch { all = [['', '', 'Hier ist etwas anders, das sich nicht in Worten sagen lässt. Bitte ansehen.']]; }
    for (const [where, a, b, { photo } = {}] of [...all.filter(([, , , x]) => !x?.dry), ...all.filter(([, , , x]) => x?.dry)]) {
      const [x, y] = a && b ? spot(a, b).map((w) => w.filter(Boolean).join(' ')) : [a, b];
      if (where) out.push(wrap(where, '  '));
      if (x) out.push(wrap(x, b ? '  Vorher: ' : '  Entfernt: ', '    '));
      if (y) out.push(wrap(y, a ? '  Jetzt: ' : '  Neu: ', '    '));
      if (y !== b) out.push(wrap(b, '  Der ganze Text: ', '    '));
      if (photo) out.push(wrap(`${a ? 'Anderes' : 'Neues'} Foto, bitte ansehen: ${site}images/${photo}`, '  ', '    '));
    }
    if (!all.length) out.push('  Gespeichert, ohne dass sich Worte oder Angaben geändert haben.');
  }
  // The files of new photos come with the page they are on.
  for (const path of paths.filter((p) => !nameOf(p) && !(form && PHOTO.test(p)))) out.push(wrap(`Datei ${path}`));
  return [...out, ''].join('\n');
}

// Called again and again by the program that publishes. state: what is online (veroeffentlichen.mjs). Writes what is new since the last time.
// noted: what stands in a note already. refused: what was not online by itself when it came.
export function noteOnline({ state, ordner, notiz = {}, git, site }) {
  if (!state.gut) return;
  const record = join(ordner, 'stand/notiz.json');
  const old = existsSync(record) ? JSON.parse(readFileSync(record, 'utf8')) : null;
  const { gut, dazu = [], von = [] } = state;
  if (old && old.gut === gut && old.dazu.join() === dazu.join() && von.every((c) => old.refused.includes(c))) return;
  let list = [];
  if (old) try { list = git('rev-list', '--reverse', '--first-parent', `${old.gut}..${gut}`).toString().split('\n').filter(Boolean); } catch { /* the store is a new one */ }
  const fresh = old ? [...new Set([...list, ...dazu])].filter((c) => !old.noted.includes(c)) : [];
  if (fresh.length) {
    const folder = join(ordner, 'notizen');
    mkdirSync(folder, { recursive: true, mode: 0o700 });
    const [day, hour] = new Date().toLocaleString('sv', zone).split(' ');
    const name = `${day}T${hour.replaceAll(':', '-')}`;
    const free = ['', ...Array.from({ length: 99 }, (_, i) => `-${i + 2}`)].map((x) => `${name}${x}.eml`).find((n) => ![folder, join(folder, 'verschickt')].some((d) => existsSync(join(d, n))));
    // Under its name only when it is whole: the program that sends it looks in here at any time.
    writeFileSync(join(folder, `${free}.neu`), `${head(notiz, [day.split('-').reverse().join('.'), hour.slice(0, 5)], site)}\n${fresh.map((c) => inWords(c, git, site, old.refused.includes(c))).join('\n')}\n`, { mode: 0o600 });
    renameSync(join(folder, `${free}.neu`), join(folder, free));
  }
  const last = (l) => [...new Set(l)].slice(-1000);
  writeFileSync(`${record}.neu`, JSON.stringify({ gut, dazu, noted: last([...(old?.noted ?? []), ...fresh]), refused: last([...(old?.refused ?? []), ...von]) }));
  renameSync(`${record}.neu`, record);
}
