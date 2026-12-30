// Runs the program that publishes the church's changes (umzug/server/veroeffentlichen.mjs) against a small store of its own, the way it
// runs on the server, only without sign-in. check.mjs runs these checks together with the others. They take about half a minute.

import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { complete, inOrder, write } from './admin/js/fakten.mjs';
import { change, places } from './admin/js/text.mjs';
import { addAvif, canAvif, forgetAvif, pointsOf } from './umzug/server/avif.mjs';
import { plainPhoto } from './umzug/server/foto.mjs';

const ROOT = import.meta.dirname;
const read = (p) => readFileSync(join(ROOT, p), 'utf8');

test('Server: was das Formular erlaubt, geht online, alles andere nicht', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'server-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const [store, programm, ordner] = ['ablage', 'programm', 'web'].map((n) => join(dir, n));
  cpSync(ROOT, programm, { recursive: true, filter: (p) => !/\/(\.git|node_modules)$/.test(p) });
  for (const d of ['content', 'images']) cpSync(join(ROOT, d), join(store, d), { recursive: true });
  mkdirSync(ordner);
  const git = (...a) => execFileSync('git', ['-C', store, '-c', 'user.name=Probe', '-c', 'user.email=probe@example.invalid', '-c', 'commit.gpgsign=false', ...a], { stdio: 'pipe' });
  git('init', '-q', '-b', 'main');
  writeFileSync(join(dir, 'e.json'), JSON.stringify({ ablage: join(store, '.git'), programm, ordner }));
  // Saves files into the store, lets the program run once and says what became of it.
  const save = (files, path = process.env.PATH) => {
    for (const [p, s] of Object.entries(files)) writeFileSync(join(store, p), s);
    git('add', '-A');
    git('commit', '-qm', 'Im Formular geändert', '--allow-empty');
    const r = spawnSync(process.execPath, [join(programm, 'umzug/server/veroeffentlichen.mjs'), join(dir, 'e.json'), '--einmal'], { encoding: 'utf8', env: { PATH: path } });
    return { ...JSON.parse(readFileSync(join(ordner, 'stand/stand.json'), 'utf8')), log: r.stdout + r.stderr };
  };
  const live = (p) => readFileSync(join(ordner, 'live', p), 'utf8').replace(/\u00a0/g, ' ');
  const facts = (make) => { const old = JSON.parse(read('content/facts.json')); const f = structuredClone(old); make(f); return write(inOrder(complete(old, f))); };

  await t.test('gewöhnliche Änderungen: Abreise um 11, eine andere Uhrzeit für die Gruppen, eine ungerade Summe', () => {
    const s = save({ 'content/facts.json': facts((f) => { f.freizeit.abreise_gegen = '11:00'; f.gruppen.musikteam.von = '19:30'; f.freizeit.preise.kinder_2_bis_5.frueh += 1; }) });
    assert.equal(s.zustand, 'online', s.log);
    assert.match(live('freizeit/index.html'), /Die Hälfte, \d+,50 Euro/);
  });

  await t.test('ein verschobener Brunch und ein Sonntag zu einer anderen Uhrzeit gehen online', () => {
    const next = (n) => { const d = new Date(Date.now() + n * 6048e5); d.setUTCDate(d.getUTCDate() + ((7 - d.getUTCDay()) % 7)); return d.toISOString().slice(0, 10); };
    const other = [5, 6].map(next).find((d) => Number(d.slice(8)) > 7);
    const s = save({ 'content/facts.json': facts((f) => { f.ausfaelle = []; f.brunch.termine = [other]; f.besondere_gottesdienste = [{ name: 'Gottesdienst', datum: next(1), uhrzeit: '10:30', sonntag: 'entfaellt' }]; }) });
    assert.equal(s.zustand, 'online', s.log);
    assert.match(live('brunch/index.html'), /diesmal am (zweiten|dritten|vierten|fünften) Sonntag im Monat/);
    assert.match(live('index.html'), /um 11 Uhr kein Gottesdienst/);
  });

  await t.test('Konto, Spendenlink, Kinderschutz und Notruf kommen nur vom eigenen Ordner der Betreuung', () => {
    for (const [make, says] of [
      [(f) => { f.konten.gemeinde.iban = 'DE89 3704 0044 0532 0130 00'; }, /Bankverbindung/], [(f) => { f.links.spendenportal = 'https://example.org/x'; }, /Spendenlink/],
      // A name with a dot in it looks like the way to the real fact. The old account stood there, and the new one went online.
      [(f) => { f.konten = { ...f.konten, 'gemeinde.iban': f.konten.gemeinde.iban }; f.konten.gemeinde.iban = 'DE89 3704 0044 0532 0130 00'; }, /Bankverbindung/],
      [(f) => { f['kontakte.kinderschutz'] = f.kontakte.kinderschutz; f.kontakte.kinderschutz = 'x@example.org'; }, /Vertrauensperson/],
      [(f) => { f.kontakte.kinderschutz = 'x@example.org'; }, /Vertrauensperson/], [(f) => { f.notruf.polizei = '0123'; }, /Not/], [(f) => { f.offen.nachts.text = 'Ruf an.'; }, /Not/],
    ]) {
      const before = live('spenden/index.html') + live('kinder-schuetzen/index.html');
      const s = save({ 'content/facts.json': facts(make) });
      assert.equal(s.zustand, 'abgelehnt', String(make));
      assert.match(s.gruende.join(), says);
      assert.match(s.gruende.join(), /„Letzte Änderungen“/);
      git('reset', '-q', '--hard', 'HEAD~1');
      assert.equal(live('spenden/index.html') + live('kinder-schuetzen/index.html'), before);
    }
  });

  await t.test('eine Seite bekommt an der Ablage vorbei keine neuen Links, keinen anderen Ort und keinen anderen Aufbau', () => {
    const [spenden, taufe] = [read('content/spenden.md'), read('content/taufe.md')];
    for (const files of [
      { 'content/taufe.md': taufe.replace(/^path: .*$/m, 'path: /../../woanders/') }, { 'content/spenden.md': spenden.replace(/^::: account gemeinde\n:::\n/m, '') }, { 'content/spenden.md': `${spenden}\n[Spenden](/taufe/)\n` },
      { 'content/spenden.md': spenden.replace(/\{\{links\.spendenportal\}\}/, '{{links.feg}}') },
    ]) {
      const [[p, s]] = Object.entries(files);
      assert.notEqual(s, read(p), p);
      const said = save(files);
      assert.equal(said.zustand, 'abgelehnt', `${p}: ${said.log}`);
      assert.match(said.gruende.join(), /^Auf der Seite „(Taufe|Spenden)“ ist etwas anders/);
      git('reset', '-q', '--hard', 'HEAD~1');
    }
    assert.ok(!existsSync(join(dir, 'woanders')) && !existsSync(join(ordner, 'woanders')));
  });

  await t.test('was niemand im Formular zurücknehmen kann, hält auch niemanden auf: fremde Dateien, eine Leseseite, eine gelöschte Seite', () => {
    const taufe = read('content/taufe.md');
    const p = places(taufe).find((x) => x.kind === 'absatz');
    // The page as it was last is not the one of the owner's folder: that one is as old as the day the form was set up.
    writeFileSync(join(store, 'content/taufe.md'), change(taufe, p, `${p.text} Das letzte Wort.`));
    git('commit', '-qam', 'Im Formular geändert');
    rmSync(join(store, 'content/taufe.md'));
    const s = save({ 'content/neu.md': taufe.replace('/taufe/', '/neu/'), 'content/x.txt': 'x', 'images/evil.svg': '<svg/>', evilroot: 'x', 'content/impressum.md': `${read('content/impressum.md')}\nNoch ein Satz.\n` });
    assert.equal(s.zustand, 'online', s.log);
    assert.match(live('taufe/index.html'), /Das letzte Wort\./);
    assert.doesNotMatch(live('impressum/index.html'), /Noch ein Satz/);
    for (const n of ['neu', 'evilroot', 'images/evil.svg', 'content/x.txt']) assert.ok(!existsSync(join(ordner, 'live', n)), n);
    assert.match(s.log, /Achtung, in der Ablage anders[^\n]*content\/impressum\.md, content\/neu\.md/);
    git('reset', '-q', '--hard', 'HEAD~2');
  });

  await t.test('eine Datei, die nur wie ein Foto heißt, kommt nicht auf die Seite', () => {
    const text = read('content/brunch.md');
    const foto = places(text).find((p) => p.kind === 'foto');
    const mine = text.split('\n').with(foto.line, '![Ein Tisch mit bunten Steinen](foto-brunch-abcdefgh)').join('\n');
    const pair = (bytes) => ({ 'content/brunch.md': mine, 'images/foto-brunch-abcdefgh-544.jpg': bytes, 'images/foto-brunch-abcdefgh-1088.jpg': bytes });
    const s = save(pair(Buffer.from('%PDF-1.4')));
    assert.match(s.gruende.join(), /^Eines der neuen Fotos/);
    git('reset', '-q', '--hard', 'HEAD~1');
  });

  // A stand-in for avifenc, so that this is looked at on every computer: it writes down every call and gives back half of the photo.
  await t.test('ein Foto aus dem Formular geht auch als AVIF online, jedes nur einmal gemacht, und ohne das Programm als JPG', () => {
    const text = read('content/brunch.md');
    const foto = places(text).find((p) => p.kind === 'foto');
    const page = (id) => text.split('\n').with(foto.line, `![Ein Tisch mit bunten Steinen](${id})`).join('\n');
    const [wide, small] = ['1088', 'quer-930'].map((n) => readFileSync(join(ROOT, 'images', `1587654780291-39c9404d746b-${n}.jpg`)));
    const files = (id, more = {}) => ({ 'content/brunch.md': page(id), [`images/${id}-544.jpg`]: small, [`images/${id}-1088.jpg`]: wide, ...more });
    const bin = join(dir, 'bin');
    mkdirSync(bin);
    const calls = () => (existsSync(join(dir, 'calls')) ? readFileSync(join(dir, 'calls'), 'utf8').split('\n').length - 1 : 0);
    writeFileSync(join(bin, 'avifenc'), `#!/bin/sh\n[ "$1" = --version ] && exit 0\nwhile [ $# -gt 2 ]; do shift; done\necho "$1" >> "${dir}/calls"\nhead -c 40000 "$1" > "$2"\n`);
    chmodSync(join(bin, 'avifenc'), 0o755);
    const path = `${bin}:${process.env.PATH}`;
    const shown = () => /<picture><source type="image\/avif"[^>]*>/.exec(live('brunch/index.html'))?.[0] ?? '';

    const s = save(files('foto-brunch-abcdefgh'), path);
    assert.equal(s.zustand, 'online', s.log);
    assert.match(shown(), /foto-brunch-abcdefgh-544\.avif 544w, [^"]*foto-brunch-abcdefgh-1088\.avif 1088w/);
    assert.ok(existsSync(join(ordner, 'live/images/foto-brunch-abcdefgh-544.avif')) && existsSync(join(ordner, 'live/images/foto-brunch-abcdefgh-1088.jpg')));
    assert.equal(calls(), 2);
    save({}, path);
    assert.equal(calls(), 2, 'Dasselbe Foto wurde noch einmal gemacht.');

    // Another photo comes in its place: nothing of the first one stays, neither online nor kept.
    save(files('foto-brunch-zweitesx', { 'images/foto-brunch-zweitesx-544.jpg': wide }), path);
    assert.match(shown(), /foto-brunch-zweitesx-1088\.avif/);
    assert.deepEqual(readdirSync(join(ordner, 'live/images')).filter((n) => n.includes('abcdefgh')), []);
    assert.equal(readdirSync(join(ordner, 'stand/avif')).length, 1);

    // Without the program the JPG goes online, and the log says what is missing. Only node and git are there.
    const bare = join(dir, 'bare');
    mkdirSync(bare);
    for (const n of ['node', 'git']) symlinkSync(execFileSync('sh', ['-c', `command -v ${n}`], { encoding: 'utf8' }).trim(), join(bare, n));
    const without = save(files('foto-brunch-drittesx'), bare);
    assert.equal(without.zustand, 'online', without.log);
    assert.match(without.log, /avifenc fehlt.*libavif-bin/);
    assert.match(live('brunch/index.html'), /srcset="[^"]*foto-brunch-drittesx-544\.jpg 544w/);
    assert.equal(shown().includes('drittesx'), false);
    git('reset', '-q', '--hard', 'HEAD~4');
  });

  await t.test('klemmt der Server, ist die Änderung nicht abgelehnt und geht beim nächsten Versuch online', () => {
    const brunch = read('content/brunch.md');
    const p = places(brunch).find((x) => x.kind === 'absatz');
    renameSync(join(programm, 'js'), join(programm, 'js-weg'));
    const s = save({ 'content/facts.json': read('content/facts.json'), 'content/brunch.md': change(brunch, p, `${p.text} Bringt gern alle mit.`) });
    assert.equal(s.zustand, 'stoerung', s.log);
    renameSync(join(programm, 'js-weg'), join(programm, 'js'));
    const again = save({});
    assert.equal(again.zustand, 'online', again.log);
    assert.match(live('brunch/index.html'), /Bringt gern alle mit\./);
  });
});

test('Server: die Tür vor der Ablage nimmt von den Konten nur, was das Formular ändert', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'tuer-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const [bare, work] = ['ablage.git', 'arbeit'].map((n) => join(dir, n));
  const git = (...a) => execFileSync('git', ['-C', work, '-c', 'user.name=Probe', '-c', 'user.email=probe@example.invalid', '-c', 'commit.gpgsign=false', ...a], { stdio: 'pipe' }).toString().trim();
  mkdirSync(work);
  for (const d of ['content', 'images']) cpSync(join(ROOT, d), join(work, d), { recursive: true });
  writeFileSync(join(work, 'build.mjs'), 'x');
  git('init', '-q', '-b', 'main');
  git('add', '-A');
  git('commit', '-qm', 'Anfang');
  execFileSync('git', ['clone', '-q', '--bare', work, bare]);
  // The same call as einrichten.sh writes into the store.
  writeFileSync(join(bare, 'hooks/pre-receive'), `#!/bin/sh\nexec "${process.execPath}" "${join(ROOT, 'umzug/server/tuer.mjs')}" "betreuung-7"\n`, { mode: 0o755 });
  const start = git('rev-parse', 'HEAD');
  const push = (make, { who = 'anna', message = 'Im Formular geändert: x', to = 'main' } = {}) => {
    git('reset', '-q', '--hard', start);
    git('clean', '-qfd');
    make();
    git('add', '-A');
    git('commit', '-qm', message, '--allow-empty');
    const r = spawnSync('git', ['-C', work, 'push', '-q', bare, `HEAD:refs/heads/${to}`], { encoding: 'utf8', env: { ...process.env, GITEA_PUSHER_NAME: who } });
    if (!r.status) execFileSync('git', ['--git-dir', bare, 'update-ref', ...(to === 'main' ? ['refs/heads/main', start] : ['-d', `refs/heads/${to}`])]);
    return r.status ? /Nicht angenommen: (.*)/.exec(r.stderr)?.[1]?.trim() ?? r.stderr : 'ja';
  };
  const put = (p, s) => () => writeFileSync(join(work, p), s);
  const facts = (make) => { const f = JSON.parse(read('content/facts.json')); make(f); return put('content/facts.json', write(f)); };
  const taufe = read('content/taufe.md');
  const p = places(taufe).find((x) => x.kind === 'absatz');
  const photo = readFileSync(join(ROOT, 'images', '1587654780291-39c9404d746b-1088.jpg'));

  for (const [name, make, more] of [
    ['Worte', put('content/taufe.md', change(taufe, p, `${p.text} Kommt gern.`))], ['Termin', facts((f) => { f.brunch.termine = ['2027-05-02']; }), { message: 'Im Formular zurückgeholt: x' }],
    ['Foto und Seite zusammen', () => { for (const w of [544, 1088]) put(`images/foto-brunch-abcdefgh-${w}.jpg`, photo)(); }],
  ]) assert.equal(push(make, more), 'ja', name);
  for (const [name, make, more] of [
    ['neue Datei', put('content/evil-note.md', 'x')], ['neue Datei oben', put('evilroot', 'x')], ['anderes Bild', put('images/evil.svg', '<svg/>')], ['kein Foto', put('images/foto-brunch-abcdefgh-544.jpg', '%PDF-1.4')],
    ['Seite gelöscht', () => rmSync(join(work, 'content/brunch.md'))], ['Angaben gelöscht', () => rmSync(join(work, 'content/facts.json'))], ['Seite verschoben', () => renameSync(join(work, 'content/brunch.md'), join(work, 'content/evil.md'))],
    ['Seite als Verweis', () => { rmSync(join(work, 'content/brunch.md')); symlinkSync('/etc/passwd', join(work, 'content/brunch.md')); }],
    ['Leseseite', put('content/impressum.md', 'x')], ['Programm', put('build.mjs', 'y')], ['Aufbau', put('content/taufe.md', taufe.replace(/^path: .*$/m, 'path: /weg/'))], ['kein Text', put('content/taufe.md', Buffer.from([0xff, 0xfe, 0]))],
    ['Konto', facts((f) => { f.konten.gemeinde.iban = 'DE89 3704 0044 0532 0130 00'; })], ['keine Angaben', put('content/facts.json', '{')], ['falsche Art', facts((f) => { f.brunch.termine = 'x'; })],
    ['fremde Worte dazu', put('content/taufe.md', change(taufe, p, 'Neu.')), { message: 'Von der Betreuung geändert' }], ['zweiter Zweig', put('content/taufe.md', change(taufe, p, 'Neu.')), { to: 'evil' }],
  ]) assert.notEqual(push(make, more), 'ja', name);
  // Two changes at once, the first of them hidden behind the second.
  assert.notEqual(push(() => { put('evilroot', 'x')(); git('add', '-A'); git('commit', '-qm', 'Im Formular geändert: x'); rmSync(join(work, 'evilroot')); }), 'ja');
  assert.equal(push(put('content/impressum.md', 'x'), { who: 'betreuung-7', message: 'Von der Betreuung geändert' }), 'ja');
  assert.notEqual(push(put('content/impressum.md', 'x'), { who: '' }), 'ja');
});

test('Server: einrichten.sh stellt die Tür auf, bevor es ein Konto gibt, und kein Abbruch nimmt den Schutz weg', () => {
  const sh = read('umzug/server/einrichten.sh');
  assert.match(sh, /^put_door\(\) \{[^]*?umzug\/server\/tuer\.mjs[^]*?chmod 755 "\$door"\n\}/m);
  assert.match(sh, /^anfang\)\n[^]*?\n {2}put_door\n {2}protect\n/m);
  assert.match(sh, /^konto\)\n {2}\[ -x "\$door" \] \|\| \{[^\n]*exit 1; \}/m);
  assert.match(sh, /^abgleich\)\n[^]*?put_door\n {2}trap protect EXIT\n {2}trap 'exit 1' HUP INT TERM\n {2}for rule/m);
});

test('Server: ein Foto verliert alles, was nicht Bild ist, auch wenn es am Formular vorbei kam', () => {
  const segment = (mark, body) => Buffer.concat([Buffer.from([0xff, mark, 0, body.length + 2]), Buffer.from(body)]);
  const rest = Buffer.concat([segment(0xdb, 'tafel'), segment(0xda, 'kopf'), Buffer.from([1, 2, 3, 0xff, 0xd9])]);
  const start = Buffer.from([0xff, 0xd8]);
  const got = plainPhoto(Buffer.concat([start, segment(0xe0, 'JFIF'), segment(0xe1, 'Exif GPS 52.5'), segment(0xfe, 'Notiz'), rest]));
  assert.deepEqual(got, Buffer.concat([start, segment(0xe0, 'JFIF'), rest]));
  const real = readFileSync(join(ROOT, 'images', '1587654780291-39c9404d746b-1088.jpg'));
  assert.ok(plainPhoto(real).length > real.length * 0.9);
  for (const bad of [Buffer.from('%PDF-1.4'), Buffer.alloc(0), real.subarray(0, 400), Buffer.concat([real, Buffer.alloc(2e6)])]) assert.equal(plainPhoto(bad), null);
});

test('Server: aus einem Foto wird ein leichtes AVIF, und was damit nicht geht, bleibt ein JPG', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'avif-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const real = readFileSync(join(ROOT, 'images', '1587654780291-39c9404d746b-1088.jpg'));
  assert.equal(pointsOf(real), 1088 * 1360);
  assert.equal(pointsOf(Buffer.from('%PDF-1.4')), Infinity);
  // A small file that claims to be 60000 points wide and high.
  const huge = Buffer.from(real);
  for (let i = 2; ; i += 2 + huge.readUInt16BE(i + 2)) if ([0xc0, 0xc1, 0xc2].includes(huge[i + 1])) { huge.writeUInt16BE(60000, i + 5); huge.writeUInt16BE(60000, i + 7); break; }
  assert.equal(pointsOf(huge), 36e8);
  const names = ['foto-a-544.jpg', 'foto-a-1088.jpg', 'foto-b-544.jpg', 'foto-b-1088.jpg'];
  for (const [n, bytes] of [[names[0], real], [names[1], real], [names[2], real], [names[3], huge]]) writeFileSync(join(dir, n), bytes);
  const kept = join(dir, 'kept');
  if (!canAvif()) { t.skip('avifenc ist hier nicht installiert (Paket libavif-bin).'); return; }
  assert.deepEqual(addAvif(dir, names, kept), ['foto-b']);
  assert.ok(!existsSync(join(dir, 'foto-b-544.avif')), 'Von einem Foto gibt es alle Größen oder keine.');
  const avif = readFileSync(join(dir, 'foto-a-1088.avif'));
  assert.equal(avif.toString('latin1', 4, 12), 'ftypavif');
  assert.ok(avif.length < 90e3 && avif.length < real.length * 0.6, `${avif.length} von ${real.length}`);
  forgetAvif(dir, [names[0]], kept);
  assert.equal(readdirSync(kept).length, 1);
  forgetAvif(dir, [], kept);
  assert.equal(readdirSync(kept).length, 0);
});

test('Server: die Vorlage für den Webserver hat einen festen Platz für jede Datei, die nur auf dem Server liegt', () => {
  const own = JSON.parse(read('site.json')).adresse;
  const only = Object.values(JSON.parse(read('content/facts.json')).links).filter((u) => u.startsWith(own)).map((u) => u.slice(own.length - 1));
  assert.ok(only.length);
  const caddy = read('umzug/server/Caddyfile');
  for (const p of only) assert.ok([...caddy.matchAll(/handle (\/[\w/-]+\/)\* \{\s*root \* (\S+)/g)].some(([, from, root]) => p.startsWith(from) && root === '/srv/website/dateien'), p);
  assert.match(read('umzug/BEARBEITEN.md'), /\/srv\/website\/dateien/);
});

test('Server: jede alte Adresse führt weiter, mit und ohne den letzten Strich, und www auf die eine Adresse', () => {
  const caddy = read('umzug/server/Caddyfile');
  assert.match(caddy, /^www\.beispiel\.de \{\n\tredir https:\/\/beispiel\.de\{uri\} 301\n\}$/m);
  assert.match(caddy, /^\timport \/srv\/website\/programm\/umzug\/weiterleitungen\.caddy$/m);
  const text = read('umzug/weiterleitungen.caddy');
  assert.match(text, /^\tdefault ""\n\}\n@umzug expression `\{umzug\} != ""`\nredir @umzug \{umzug\} 301$/m);
  const map = new Map([...text.matchAll(/^\t(\/\S*) (\S+)$/gm)].map((m) => m.slice(1)));
  for (const [from, to] of JSON.parse(read('umzug/weiterleitungen.json'))) for (const f of new Set([from, from.replace(/\/$/, '')])) assert.equal(map.get(f), to, f);
  // Nothing that exists is sent away.
  for (const f of map.keys()) assert.ok(!existsSync(join(ROOT, f, 'index.html')), f);
});

test('Server: wer Passwörter rät, kann keine fremde Adresse vorschieben', () => {
  // Gitea believes X-Real-IP first, and Caddy hands on what a visitor has written into it.
  assert.match(read('umzug/server/Caddyfile'), /reverse_proxy 127\.0\.0\.1:3000 \{\s*header_up X-Real-IP \{remote_host\}\s*\}/);
});

// The list in the Caddyfile: every line one method and one path, or a path with a small variable part.
const listed = (caddy) => /map "\{method\} \{path\}" \{offen\} \{\n([^]*?)\n\s*default nein\n/.exec(caddy)[1].split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
const SMALL = [/\[0-9a-f\]\{(32|40)\}/g, /\[a-z0-9-\]\+/g, /\(\\\.\[A-Za-z0-9_-\]\+\)\+/g, /\[A-Za-z0-9_-\]\+/g, /\((\w+\|)+\w+\)/g, /\\\./g];
// Why a line opens more than one thing. Three rounds of forbidding single paths left a hole each time. So nothing here may be wide.
function tooWide(line) {
  if (/^"(GET|POST|PUT) (\/[\w.-]+)+" ja$/.test(line)) return '';
  const [, method, path] = /^"~\^(\w+) (\/.*)\$" ja$/.exec(line) ?? [];
  if (!['GET', 'PUT'].includes(method)) return 'weder eine feste Zeile noch ein Muster mit Anfang, Ende und einer Methode';
  if (/[^\w/-]/.test(SMALL.reduce((p, re) => p.replace(re, 'x'), path))) return 'ein Stern oder ein Muster, das zu viel trifft';
  const fixed = path.split(/[[(\\]/)[0];
  return /^\/(assets\/|avatars\/|api\/v1\/repos\/gemeinde\/website\/[\w-]+\/)/.test(fixed) ? '' : 'zu weit oben im Pfad offen';
}

test('Server: unter /git/ ist nur offen, was einzeln in der Liste steht', () => {
  const caddy = read('umzug/server/Caddyfile');
  const list = listed(caddy);
  assert.deepEqual(list.map((l) => [l, tooWide(l)]).filter(([, why]) => why), []);
  assert.ok(list.length <= 25, `${list.length} Zeilen. Jede neue braucht einen Grund.`);
  // Everything else is refused before Gitea sees it, also a path in other letters.
  assert.match(caddy, /@zu expression `\{offen\} != "ja" \|\| \{uri\}\.matches\("\^\[\^\?\]\*%"\)`\n\s*respond @zu 404\n[^]*?reverse_proxy 127\.0\.0\.1:3000/);
  assert.equal(caddy.match(/reverse_proxy/g).length, 1);
  for (const l of ['"~^GET /api/v1/repos/gemeinde/website/.*$" ja', '"~^GET /api/v1/repos/gemeinde/website/[a-z0-9-]+$" ja', '"GET /api/v1/*" ja', '"~^(GET|POST) /user/login$" ja', '"~^PUT /api/v1/repos/gemeinde/website/contents/[^/]+$" ja', '"~GET /assets/" ja', '"DELETE /api/v1/repos/gemeinde/website" ja', '"~^GET /api/v1/repos/[a-z0-9-]+/website/raw/x$" ja', '"GET /user/login" ja nein']) assert.notEqual(tooWide(l), '', l);

  const free = (ask) => list.some((l) => (l.startsWith('"~') ? new RegExp(l.slice(2, -4)).test(ask) : ask === l.slice(1, -4)));
  const [store, sha] = ['/api/v1/repos/gemeinde/website', '0123456789abcdef0123456789abcdef01234567'];
  for (const ask of ['GET /user/login', 'GET /user/logout', 'POST /user/settings/change_password', 'POST /login/oauth/grant', 'POST /login/oauth/access_token', 'GET /assets/css/index.DleUJaOD.css', 'GET /assets/js/runtime-core.esm-bundler.BCIfMFaf.js', 'GET /api/v1/user', 'GET /avatars/0123456789abcdef0123456789abcdef', `GET ${store}`,
    `GET ${store}/git/trees/${sha}`, `POST ${store}/contents`, `POST ${store}/file-contents`, `GET ${store}/raw/content/facts.json`, `PUT ${store}/contents/content/wer-wir-sind.md`, `GET ${store}/raw/images/foto-brunch-abcdefgh-544.jpg`]) assert.ok(free(ask), ask);
  for (const ask of ['POST /api/v1/user/applications/oauth2', 'POST /api/v1/users/anna/tokens', 'POST /api/v1/user/keys', 'GET /api/v1/users/search', 'POST /api/v1/orgs', 'POST /api/v1/user/repos', 'GET /api/v1/admin/users', `POST ${store}/forks`, `DELETE ${store}`, `PATCH ${store}`, `POST ${store}/hooks`,
    `POST ${store}/branches`, `GET ${store}/branch_protections`, `PUT ${store}/collaborators/eva`, `GET ${store}/archive/main.zip`, `DELETE ${store}/contents/content/facts.json`, `PUT ${store}/contents/build.mjs`, `PUT ${store}/contents/content/../build.mjs`, 'GET /', 'GET /org/create', 'POST /org/create',
    'GET /repo/create', 'GET /repo/migrate', 'GET /repo/fork/1', 'GET /user/settings', 'GET /user/settings/applications', 'POST /user/settings/account', 'GET /gemeinde/website', 'GET /gemeinde/website.git/info/refs', 'POST /gemeinde/website.git/git-receive-pack', 'GET /-/admin', 'GET //user/login', 'GET /USER/login', 'HEAD /user/login']) assert.ok(!free(ask), ask);
});

test('Server: auch ohne die Liste legt ein Konto nichts Eigenes an, und es lässt sich ganz schließen', () => {
  const [ini, sh, guide] = ['app.ini', 'einrichten.sh', '../BEARBEITEN.md'].map((n) => read(`umzug/server/${n}`));
  const set = (part, line) => assert.ok(new RegExp(`^\\[${part}\\]\\n((?!\\[).*\\n)*?${line}$`, 'm').test(ini), `${part}: ${line}`);
  for (const [part, line] of [['oauth2', 'DEFAULT_APPLICATIONS ='], ['repository', 'MAX_CREATION_LIMIT = 0'], ['repository', 'ALLOW_FORK_WITHOUT_MAXIMUM_LIMIT = false'], ['repository', 'DISABLE_MIGRATIONS = true'], ['repository', 'DISABLED_REPO_UNITS = .*repo\\.wiki.*repo\\.actions'],
    ['admin', 'DISABLE_REGULAR_ORG_CREATION = true'], ['service', 'DEFAULT_ALLOW_CREATE_ORGANIZATION = false'], ['security', 'DISABLE_WEBHOOKS = true'], ['security', 'DISABLE_GIT_HOOKS = true'], ['packages', 'ENABLED = false'], ['actions', 'ENABLED = false']]) set(part, line);
  // Whatever belongs to the account goes with it. Otherwise a copy of the store keeps it open, and with it every sign-in.
  // But never the account the store itself belongs to: only a clear "404, not a member" lets it through.
  assert.match(sh, /^weg\)\n[^]*?orgs\/\$\{store%\/\*\}\/members\/\$2"\)\n\s+\[ "\$member" = 404 \] \|\| \{ echo [^\n]*exit 1; \}\n\s+\$GITEA admin user delete --purge --username "\$2"/m);
  // The list lets the form save, and with the same request one could start a branch of one's own.
  assert.match(sh, /^protect\(\) \{[^]*?"rule_name":"\*\*","enable_push":false[^]*?\n\}/m);
  assert.match(guide, /einrichten\.sh weg NAME/);
  // A new password alone leaves every sign-in that somebody else already has.
  assert.doesNotMatch(guide, /change-password/);
  // Nothing in the guide needs a door that is shut.
  assert.doesNotMatch(guide, /https:\/\/beispiel\.de\/git/);
});

test('Server: Raten von Passwörtern wird gebremst, und kein Name einer Betreuung ist öffentlich', () => {
  assert.match(read('umzug/server/app.ini'), /^ENABLE_BASIC_AUTHENTICATION = false$/m);
  assert.match(read('umzug/server/app.ini'), /^MAX_CREATION_LIMIT = 0$/m);
  const re = new RegExp(/^failregex = (.*)$/m.exec(read('umzug/server/fail2ban-filter.conf'))[1].replace('<HOST>', '([\\d.]+)'));
  assert.equal(re.exec('2026/12/29 12:00:00 routers/web/auth/auth.go:299:SignInPost() [W] Failed authentication attempt for anna from 192.0.2.7: user does not exist')?.[1], '192.0.2.7');
  assert.doesNotMatch(read('umzug/server/einstellungen.beispiel.json') + read('umzug/server/einrichten.sh'), /betreuung\/website/);
});
