// Runs the program that publishes the church's changes (umzug/server/veroeffentlichen.mjs) against a small store of its own, the way it
// runs on the server, only without sign-in. check.mjs runs these checks together with the others. They take about half a minute.

import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { complete, inOrder, write } from './admin/js/fakten.mjs';
import { change, places } from './admin/js/text.mjs';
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
  const save = (files) => {
    for (const [p, s] of Object.entries(files)) writeFileSync(join(store, p), s);
    git('add', '-A');
    git('commit', '-qm', 'Im Formular geändert', '--allow-empty');
    const r = spawnSync(process.execPath, [join(programm, 'umzug/server/veroeffentlichen.mjs'), join(dir, 'e.json'), '--einmal'], { encoding: 'utf8', env: { PATH: process.env.PATH } });
    return { ...JSON.parse(readFileSync(join(ordner, 'stand/stand.json'), 'utf8')), log: r.stdout + r.stderr };
  };
  const live = (p) => readFileSync(join(ordner, 'live', p), 'utf8').replace(/\u00a0/g, ' ');
  const facts = (make) => { const old = JSON.parse(read('content/facts.json')); const f = structuredClone(old); make(f); return write(inOrder(complete(old, f))); };

  await t.test('gewöhnliche Änderungen: Abreise um 11, dieselbe Adresse für die Gruppen, eine ungerade Summe', () => {
    const s = save({ 'content/facts.json': facts((f) => { f.freizeit.abreise_gegen = '11:00'; f.kontakte.gruppen = f.kontakte.alles; f.freizeit.preise.kinder_2_bis_5.frueh += 1; }) });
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
      { 'content/spenden.md': spenden.replace(/\{\{links\.spendenportal\}\}/, '{{links.feg}}') }, { 'content/impressum.md': `${read('content/impressum.md')}\nNoch ein Satz.\n` }, { 'content/neu.md': taufe.replace('/taufe/', '/neu/') },
    ]) {
      const [[p, s]] = Object.entries(files);
      assert.notEqual(s, existsSync(join(ROOT, p)) ? read(p) : '', p);
      const said = save(files);
      assert.equal(said.zustand, 'abgelehnt', `${p}: ${said.log}`);
      assert.match(said.gruende.join(), /^(Auf der Seite „(Taufe|Spenden)“ ist etwas anders|Eine Seite, die sich nur lesen lässt, ist anders: Seite „Impressum“|Diese Datei gehört nicht auf die Website: content\/neu\.md)/);
      git('reset', '-q', '--hard', 'HEAD~1');
    }
    assert.ok(!existsSync(join(dir, 'woanders')) && !existsSync(join(ordner, 'woanders')));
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

  await t.test('klemmt der Server, ist die Änderung nicht abgelehnt und geht beim nächsten Versuch online', () => {
    const kinder = read('content/kinder.md');
    const p = places(kinder).find((x) => x.kind === 'absatz');
    renameSync(join(programm, 'js'), join(programm, 'js-weg'));
    const s = save({ 'content/facts.json': read('content/facts.json'), 'content/kinder.md': change(kinder, p, `${p.text} Bringt gern alle mit.`) });
    assert.equal(s.zustand, 'stoerung', s.log);
    renameSync(join(programm, 'js-weg'), join(programm, 'js'));
    const again = save({});
    assert.equal(again.zustand, 'online', again.log);
    assert.match(live('kinder/index.html'), /Bringt gern alle mit\./);
  });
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

test('Server: die Vorlage für den Webserver hat einen festen Platz für jede Datei, die nur auf dem Server liegt', () => {
  const own = JSON.parse(read('site.json')).adresse;
  const only = Object.values(JSON.parse(read('content/facts.json')).links).filter((u) => u.startsWith(own)).map((u) => u.slice(own.length - 1));
  assert.ok(only.length);
  const caddy = read('umzug/server/Caddyfile');
  for (const p of only) assert.ok([...caddy.matchAll(/handle (\/[\w/-]+\/)\* \{\s*root \* (\S+)/g)].some(([, from, root]) => p.startsWith(from) && root === '/srv/website/dateien'), p);
  assert.match(read('umzug/BEARBEITEN.md'), /\/srv\/website\/dateien/);
});

test('Server: wer Passwörter rät, kann keine fremde Adresse vorschieben', () => {
  // Gitea believes X-Real-IP first, and Caddy hands on what a visitor has written into it.
  assert.match(read('umzug/server/Caddyfile'), /reverse_proxy 127\.0\.0\.1:3000 \{\s*header_up X-Real-IP \{remote_host\}\s*\}/);
});

test('Server: wer ein fremdes Passwort kennt, legt sich keinen eigenen Zugang an, und ein Konto lässt sich ganz schließen', () => {
  const caddy = read('umzug/server/Caddyfile');
  const [, shut, open] = /@zu \{\s*path ([^\n]+)\s*not path ([^\n]+)\s*\}\s*respond @zu 404/.exec(caddy);
  const hits = (list, p) => list.split(' ').some((x) => (x.endsWith('*') ? p.startsWith(x.slice(0, -1)) : p === x));
  const free = (p) => !hits(shut, p) || hits(open, p);
  for (const p of ['/api/v1/user/applications/oauth2', '/api/v1/users/anna/tokens', '/api/v1/user/keys', '/api/v1/admin/users', '/api/v1/orgs', '/user/settings/applications', '/user/settings/applications/oauth2', '/user/settings/keys']) assert.equal(free(p), false, p);
  for (const p of ['/api/v1/user', '/api/v1/version', '/api/v1/settings/api', '/api/v1/repos/gemeinde/website/contents/content/facts.json', '/user/login', '/user/settings/change_password', '/user/settings/security', '/login/oauth/access_token', '/gemeinde/website.git/info/refs']) assert.equal(free(p), true, p);
  assert.match(read('umzug/server/app.ini'), /^\[oauth2\]\n(?:;.*\n)*DEFAULT_APPLICATIONS =$/m);
  // A new password alone leaves every sign-in that somebody else already has.
  assert.match(read('umzug/server/einrichten.sh'), /^weg\)\n\s+\$GITEA admin user delete --username "\$2"/m);
  const guide = read('umzug/BEARBEITEN.md');
  assert.match(guide, /einrichten\.sh weg NAME/);
  assert.doesNotMatch(guide, /change-password/);
});

test('Server: Raten von Passwörtern wird gebremst, und kein Name einer Betreuung ist öffentlich', () => {
  assert.match(read('umzug/server/app.ini'), /^ENABLE_BASIC_AUTHENTICATION = false$/m);
  assert.match(read('umzug/server/app.ini'), /^MAX_CREATION_LIMIT = 0$/m);
  const re = new RegExp(/^failregex = (.*)$/m.exec(read('umzug/server/fail2ban-filter.conf'))[1].replace('<HOST>', '([\\d.]+)'));
  assert.equal(re.exec('2026/12/29 12:00:00 routers/web/auth/auth.go:299:SignInPost() [W] Failed authentication attempt for anna from 192.0.2.7: user does not exist')?.[1], '192.0.2.7');
  assert.doesNotMatch(read('umzug/server/einstellungen.beispiel.json') + read('umzug/server/einrichten.sh'), /betreuung\/website/);
});
