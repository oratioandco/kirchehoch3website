// Checks for what helps against a change no rule can judge: the note for the person who looks after the website (umzug/server/notiz.mjs),
// the true name on every change, and an answer in time whatever somebody sends. check.mjs runs this file.

import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { complete, inOrder, write } from './admin/js/fakten.mjs';
import { addAfter, change, places, setPhoto } from './admin/js/text.mjs';
import { noteOnline } from './umzug/server/notiz.mjs';

const ROOT = import.meta.dirname;
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const page = (name) => read(`content/${name}.md`);
const as = (who) => ['-c', `user.name=${who}`, '-c', `user.email=7+${who}@noreply.example.invalid`, '-c', 'commit.gpgsign=false'];
const run = (cwd, who, ...a) => execFileSync('git', ['-C', cwd, ...as(who), ...a], { stdio: 'pipe' }).toString().trim();
const folder = (t, name) => { const dir = mkdtempSync(join(tmpdir(), name)); t.after(() => rmSync(dir, { recursive: true, force: true })); return dir; };
const more = (text, words) => { const p = places(text).find((x) => x.kind === 'absatz'); return change(text, p, `${p.text} ${words}`); };

test('Notiz: was online geht, steht gleich danach in einer Datei: was, wo, von wem, und wie man es zurücknimmt', async (t) => {
  const dir = folder(t, 'notiz-');
  const [store, programm, ordner] = ['ablage', 'programm', 'web'].map((n) => join(dir, n));
  cpSync(ROOT, programm, { recursive: true, filter: (p) => !/\/(\.git|node_modules)$/.test(p) });
  for (const d of [store, ordner]) mkdirSync(d);
  cpSync(join(ROOT, 'content'), join(store, 'content'), { recursive: true });
  run(store, 'anfang', 'init', '-q', '-b', 'main');
  run(store, 'anfang', 'add', '-A');
  run(store, 'anfang', 'commit', '-qm', 'Anfang');
  const settings = (notiz) => writeFileSync(join(dir, 'e.json'), JSON.stringify({ ablage: join(store, '.git'), programm, ordner, notiz, zugang: { server: '/git' } }));
  settings({ an: 'betreuung@example.invalid', von: 'website@example.invalid' });
  const stored = (p) => readFileSync(join(store, p), 'utf8');
  const commit = (who, files, words = 'Im Formular geändert: x') => { for (const [p, s] of Object.entries(files)) writeFileSync(join(store, p), s); run(store, who, 'commit', '-qam', words); return run(store, who, 'rev-parse', 'HEAD'); };
  const publish = () => { const r = spawnSync(process.execPath, [join(programm, 'umzug/server/veroeffentlichen.mjs'), join(dir, 'e.json'), '--einmal'], { encoding: 'utf8', env: { PATH: process.env.PATH } }); return { ...JSON.parse(readFileSync(join(ordner, 'stand/stand.json'), 'utf8')), log: r.stdout + r.stderr }; };
  // One file for every time something went online. The names are in the order of the time.
  const folder0 = join(ordner, 'notizen');
  const files = () => (existsSync(folder0) ? readdirSync(folder0).sort() : []);
  const seen = new Set();
  const fresh = () => files().filter((n) => !seen.has(n) && seen.add(n)).map((n) => readFileSync(join(folder0, n), 'utf8').replace(/\s+/g, ' '));
  const facts = (make) => { const old = JSON.parse(stored('content/facts.json')); const f = structuredClone(old); make(f); return { 'content/facts.json': write(inOrder(complete(old, f))) }; };

  // The words for one change, without the program around it.
  const notesOf = (from, to) => {
    const web = mkdtempSync(join(dir, 'worte-'));
    const git = (...a) => execFileSync('git', ['-C', store, ...a], { stdio: 'pipe' });
    const [gut, now] = [from, to].map((x) => git('rev-parse', x).toString().trim());
    mkdirSync(join(web, 'stand'));
    writeFileSync(join(web, 'stand/notiz.json'), JSON.stringify({ gut, dazu: [], noted: [], refused: [] }));
    noteOnline({ state: { gut: now }, ordner: web, git, site: 'https://example.invalid/' });
    return readdirSync(join(web, 'notizen')).map((n) => readFileSync(join(web, 'notizen', n), 'utf8').replace(/\s+/g, ' ')).join('\n');
  };

  await t.test('der erste Tag beginnt ohne Notiz, danach steht jede Änderung einmal darin', () => {
    assert.equal(publish().zustand, 'online');
    assert.deepEqual(files(), []);
    commit('anna', { 'content/taufe.md': more(stored('content/taufe.md'), 'Kommt gern eine Stunde vorher.') });
    commit('ben', facts((f) => { f.gottesdienst.uhrzeit = '10:30'; }));
    const s = publish();
    assert.equal(s.zustand, 'online', s.log + s.gruende);
    const [name, ...others] = files();
    assert.match(name, /^\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d\.eml$/);
    assert.deepEqual(others, []);
    const raw = readFileSync(join(folder0, name), 'utf8');
    assert.match(raw, /^From: website@example\.invalid\nTo: betreuung@example\.invalid\nSubject: [\x20-\x7e]+\nDate: [^\n]+\nMIME-Version: 1\.0\nContent-Type: text\/plain; charset=utf-8\nContent-Transfer-Encoding: 8bit\n\n/);
    assert.ok(raw.split('\n').every((l) => Buffer.byteLength(l) < 900));
    assert.equal(statSync(join(folder0, name)).mode & 0o077, 0);
    const [mail] = fresh();
    assert.match(mail, /Das ist am \d\d\.\d\d\.\d{4} online gegangen\. Lies jeden Satz, jeden Namen, jede Nummer, jede Uhrzeit und jedes Foto\./);
    assert.match(mail, /anna[^]*Seite „Taufe“[^]*Kommt gern eine Stunde vorher\./);
    assert.match(mail, /ben[^]*Termine und Angaben[^]*Uhrzeit[^]*11:00 Uhr[^]*10:30 Uhr/);
    assert.match(mail, /„Letzte Änderungen“[^]*\/admin\/#\/pages\/aenderungen[^]*„Rückgängig machen“/);
    publish();
    assert.deepEqual(fresh(), []);
  });

  await t.test('nichts ist gekürzt oder weggelassen, das Neue in Worten steht vorn, und ein anderes Foto fällt auf', () => {
    // As much as a volunteer can write in one go: a long text, many days, and another photo with the words of the old one.
    const LONG = Array.from({ length: 24 }, (_, i) => `Satz Nummer ${i + 1} steht hier ganz.`).join(' ');
    let brunch = stored('content/brunch.md');
    brunch = more(addAfter(brunch, places(brunch).find((x) => x.kind === 'absatz')).replace('Neuer Absatz.', LONG), 'Kommt gern.');
    const photo = places(brunch).find((x) => x.kind === 'foto');
    commit('anna', { 'content/brunch.md': setPhoto(brunch, photo.line, 'foto-tisch-abcdefgh', photo.alt) });
    const days = Array.from({ length: 16 }, (_, i) => `${new Date().getUTCFullYear() + 1}-11-${String(i + 10)}`);
    commit('ben', facts((f) => { f.gruppen.hauskreis.termine = days; f.predigten['2027'].satz = 'Ein Jahr mit Lukas.'; f.personen.aelteste_1 = 'Anna Beispiel'; }));
    const said = notesOf('HEAD~2', 'HEAD');
    for (let i = 1; i <= 24; i += 1) assert.ok(said.includes(`Satz Nummer ${i} steht hier ganz.`), String(i));
    // The middle size: the form always draws it, the largest one only from a photo that is large enough.
    assert.match(said, /Anderes Foto, bitte ansehen: https?:\/\/\S+\/images\/foto-tisch-abcdefgh-816\.jpg/);
    for (const d of days) assert.ok(said.includes(`${Number(d.slice(8))}. November`), d);
    assert.doesNotMatch(said, /weitere Stellen/);
    assert.ok(said.indexOf('Ein Jahr mit Lukas.') < said.indexOf('10. November') && said.indexOf('Anna Beispiel') < said.indexOf('10. November'), 'Worte vor Tagen');
    run(store, 'x', 'reset', '-q', '--hard', 'HEAD~2');
  });

  await t.test('was nicht aus dem Formular kommt, steht mit Namen darin, auch wenn es auf keiner Seite zu sehen ist', () => {
    const f = JSON.parse(stored('content/facts.json'));
    f.offen.sprache.wo = 'Ein anderer Hinweis.';
    f.gast.seite = '/gruppen/';
    f.gemeinde.telefon = '030 / 00 00 00';
    commit('eva', { 'content/facts.json': write(f), 'content/impressum.md': `${stored('content/impressum.md')}\n` }, 'Etwas anderes');
    const said = notesOf('HEAD~1', 'HEAD');
    assert.match(said, /Nicht aus dem Formular: Etwas anderes/);
    assert.match(said, /Hinweis für die Betreuung[^]*Ein anderer Hinweis\./);
    assert.match(said, /gast\.seite[^]*\/gruppen\//);
    assert.match(said, /Adresse und Telefon[^]*030 \/ 00 00 00/);
    assert.match(said, /content\/impressum\.md/);
    run(store, 'x', 'reset', '-q', '--hard', 'HEAD~1');
  });

  await t.test('was abgelehnt ist, steht erst darin, wenn es online ist, und was die Betreuung tut, auch', () => {
    commit('anna', { 'content/taufe.md': more(stored('content/taufe.md'), 'Ruft an: 0900 123 456.') });
    commit('ben', { 'content/brunch.md': more(stored('content/brunch.md'), 'Bringt gern Freunde mit.') });
    assert.equal(publish().zustand, 'abgelehnt');
    const [added, ...none] = fresh();
    assert.deepEqual(none, []);
    assert.match(added, /ben[^]*Seite „Brunch“[^]*Bringt gern Freunde mit\./);
    assert.doesNotMatch(added, /0900|Taufe/);
    commit('anna', { 'content/taufe.md': stored('content/taufe.md').replace(' Ruft an: 0900 123 456.', ' Ruft gern an.') });
    commit('Betreuung', { 'content/impressum.md': `${stored('content/impressum.md')}\n` }, 'Von der Betreuung geändert');
    assert.equal(publish().zustand, 'online');
    const last = fresh().join('\n');
    assert.match(last, /war so nicht online[^]*Ruft gern an\./);
    assert.match(last, /Von der Betreuung geändert/);
    assert.doesNotMatch(last, /Bringt gern/);
  });

  await t.test('geht die Notiz nicht, geht die Website trotzdem, und im Protokoll steht es', () => {
    rmSync(folder0, { recursive: true });
    writeFileSync(folder0, 'im Weg');
    commit('anna', { 'content/taufe.md': more(stored('content/taufe.md'), 'Schön, dass ihr da seid.') });
    const s = publish();
    assert.equal(s.zustand, 'online');
    assert.match(s.log, /Achtung, die Notiz lässt sich nicht schreiben/);
    // It is not lost: as soon as there is room, it stands in the next one.
    rmSync(folder0);
    publish();
    assert.match(fresh().join(), /Schön, dass ihr da seid\./);
  });
});

test('Notiz: verschickt wird sie wenige Minuten später, einmal, und nichts geht verloren', (t) => {
  const dir = folder(t, 'post-');
  const [notes, sent] = [join(dir, 'notizen'), join(dir, 'notizen/verschickt')];
  mkdirSync(notes);
  const post = join(dir, 'post');
  const out = join(dir, 'post.txt');
  // A mail program that refuses every mail with this word in it.
  const mailer = (word) => { writeFileSync(post, `#!/bin/sh\nmail=$(cat)\ncase "$mail" in *"${word}"*) exit 75;; esac\nprintf '%s\\n' "$mail" >> "${out}"\n`); chmodSync(post, 0o755); };
  const go = () => spawnSync('sh', [join(ROOT, 'umzug/server/notiz-senden.sh'), dir], { encoding: 'utf8', env: { PATH: process.env.PATH, SENDMAIL: post } });
  const [first, second, silent, half] = ['2026-01-02T10-00-00.eml', '2026-01-02T10-05-00-2.eml', '2026-01-03T09-00-00.eml', '2026-01-03T09-10-00.eml.neu'];
  writeFileSync(join(notes, first), 'To: a@example.invalid\n\nEins\n');
  writeFileSync(join(notes, second), 'To: a@example.invalid\n\nZwei\n');
  writeFileSync(join(notes, silent), 'Subject: ohne\n\nTo: niemand\n');
  writeFileSync(join(notes, half), 'To: a@example.invalid\n\nHalb');
  // One that does not go stays, and the next one goes all the same.
  mailer('Eins');
  assert.notEqual(go().status, 0);
  assert.equal(readFileSync(out, 'utf8'), 'To: a@example.invalid\n\nZwei\n');
  assert.ok(existsSync(join(notes, first)));
  mailer('nichts davon');
  assert.equal(go().status, 0);
  go();
  assert.equal(readFileSync(out, 'utf8'), 'To: a@example.invalid\n\nZwei\nTo: a@example.invalid\n\nEins\n');
  assert.deepEqual(readdirSync(sent).sort(), [first, second].sort());
  assert.deepEqual(readdirSync(notes).sort(), [half, silent, 'verschickt'].sort());
  assert.match(read('umzug/server/website-notiz.timer'), /^OnUnitActiveSec=5min$/m);
  // Nobody outside can read them: the web server gives out other folders only.
  assert.doesNotMatch(read('umzug/server/Caddyfile'), /notizen/);
  assert.doesNotMatch(read('umzug/server/veroeffentlichen.mjs'), /zugang\.json[^\n]*notiz/);
});

test('Tür: eine Änderung trägt den Namen des Kontos, das sie speichert, und zu lange dauert nichts', (t) => {
  const dir = folder(t, 'tuer-');
  const [bare, work] = ['ablage.git', 'arbeit'].map((n) => join(dir, n));
  mkdirSync(work);
  cpSync(join(ROOT, 'content'), join(work, 'content'), { recursive: true });
  run(work, 'anfang', 'init', '-q', '-b', 'main');
  run(work, 'anfang', 'add', '-A');
  run(work, 'anfang', 'commit', '-qm', 'Anfang');
  execFileSync('git', ['clone', '-q', '--bare', work, bare]);
  const door = (...a) => writeFileSync(join(bare, 'hooks/pre-receive'), `#!/bin/sh\nexec "${process.execPath}" "${join(ROOT, 'umzug/server/tuer.mjs')}" "betreuung-7" ${a.join(' ')}\n`, { mode: 0o755 });
  const start = run(work, 'anfang', 'rev-parse', 'HEAD');
  const push = (author, env, at) => {
    run(work, 'anna', 'reset', '-q', '--hard', start);
    writeFileSync(join(work, 'content/taufe.md'), more(page('taufe'), 'Kommt gern.'));
    run(work, author, 'commit', '-qam', 'Im Formular geändert: x', ...(at ? [`--date=${at}`] : []));
    const r = spawnSync('git', ['-C', work, 'push', '-q', bare, 'HEAD:refs/heads/main'], { encoding: 'utf8', env: { ...process.env, GITEA_PUSHER_NAME: 'anna', ...env } });
    if (!r.status) execFileSync('git', ['--git-dir', bare, 'update-ref', 'refs/heads/main', start]);
    return r.status ? /Nicht angenommen: (.*)/.exec(r.stderr)?.[1]?.trim() ?? r.stderr : 'ja';
  };
  // What Gitea tells the door about the account that is signed in.
  const anna = { GITEA_PUSHER_ID: '7', GIT_AUTHOR_NAME: 'anna', GIT_AUTHOR_EMAIL: '7+anna@noreply.example.invalid' };
  door();
  assert.equal(push('anna', anna), 'ja');
  assert.match(push('ben', anna), /anderen Namen/);
  assert.match(push('anna', { ...anna, GIT_AUTHOR_NAME: 'ben' }), /anderen Namen/);
  assert.match(push('anna', { GITEA_PUSHER_ID: '7' }), /anderen Namen/);
  // Nor does it carry another day.
  assert.match(push('anna', anna, '2020-01-01T12:00:00Z'), /andere Zeit/);
  // A name git writes a little differently is still the same.
  assert.equal(push('anna', { ...anna, GIT_AUTHOR_NAME: ' anna.' }), 'ja');
  door('--sekunden=0.01');
  assert.match(push('anna', anna), /dauert zu lange/);
});
