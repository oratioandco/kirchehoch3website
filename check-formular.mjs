// Checks for the form under /admin/. check.mjs runs them together with those for the pages.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { putBack, setPlace } from './admin/js/ablage.mjs';
import { listOf, rawFacts, setFacts, valueOf } from './admin/js/angaben.mjs';
import { after, placeOf, saved, unsaved } from './admin/js/offen.mjs';
import { partOf } from './admin/js/wege.mjs';
import { behind, sentence } from './admin/js/zeile.mjs';
import { unsigned } from './admin/js/absender.mjs';
import { complete, inOrder, typed, write } from './admin/js/fakten.mjs';
import { GUEST, LOCKED, PAGES, TABS, homeOf } from './admin/js/felder.mjs';
import { factFaults, otherSundays, pageFaults, vaguePlaces } from './admin/js/pruefen.mjs';
import { photoId, roomWords } from './admin/js/seite.mjs';
import { mayAdd } from './admin/js/bereiche.mjs';
import { builtAnew, fixedFacts, onlyOffered } from './admin/js/fest.mjs';
import { addAfter, addPhoto, change, chipsOf, pieces, places, remove, removePhoto, setPhoto, shapeOf, words } from './admin/js/text.mjs';
import { takeBack } from './admin/js/zurueck.mjs';
import { question } from './admin/js/letzte.mjs';
import { changesIn, nameOf, spot } from './admin/js/unterschied.mjs';
import { lost } from './admin/js/pruefen.mjs';
import { reasonsOf } from './umzug/server/gruende.mjs';
import { buildSite } from './build.mjs';
import { readFacts } from './build/facts.mjs';
import { withPhotoNotes } from './build/fotos.mjs';
import { readPage } from './build/parse.mjs';
import { HEAD } from './build/page.mjs';
import { LARGE } from './build/render.mjs';

const ROOT = import.meta.dirname;
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const filesIn = (dir) => readdirSync(join(ROOT, dir), { recursive: true }).map(String).filter((p) => statSync(join(ROOT, dir, p)).isFile()).map((p) => `${dir}/${p}`);
const source = read('content/facts.json');
const facts = JSON.parse(source);
const pages = [...PAGES, ...LOCKED].map(([name]) => [name, read(`content/${name}.md`)]);
// One of the announcements to choose from.
const PARTY = Object.keys(GUEST)[1];
const FOREIGN = /\b(commit|repository|repo|slug|frontmatter|branch|markdown|token)\b/i;

test('Formular: jede Seite steht darin, zum Ändern oder zum Lesen', () => {
  const all = readdirSync(join(ROOT, 'content')).filter((n) => /^[^_].*\.md$/.test(n) && n !== '404.md').map((n) => n.slice(0, -3)).sort();
  assert.deepEqual(pages.map(([n]) => n).sort(), all);
  for (const [name, , , reason] of LOCKED) assert.match(reason, /bitte vorher mit .* absprechen/, name);
});

test('Formular: wer nichts ändert, ändert auch in der Datei nichts', () => {
  assert.equal(write(JSON.parse(source)), source);
  for (const [name, text] of pages) {
    for (const p of places(text)) if (p.pre !== undefined && p.text !== undefined) assert.equal(change(text, p, p.text), text, `${name}, Zeile ${p.line + 1}`);
    assert.deepEqual(pageFaults(text, text), [], name);
  }
  assert.deepEqual(factFaults(facts, facts), {});
});

test('Formular: Platzhalter sind nie als Code zu sehen', () => {
  setFacts(facts);
  const flat = (list) => list.flatMap((p) => (p.in ? flat(p.in) : [p]));
  for (const [name, text] of pages) {
    for (const p of places(text)) {
      for (const s of [p.text, p.unter].filter((x) => typeof x === 'string')) {
        assert.doesNotMatch(flat(pieces(s)).filter((x) => x.t === 'text').map((x) => x.text).join(' '), /\{\{|\}\}/, `${name}, Zeile ${p.line + 1}`);
        for (const c of chipsOf(s)) assert.doesNotMatch(valueOf(c, name === 'english' ? 'en' : 'de'), /[{}]|undefined|kommt von selbst/, `${name}: ${c}`);
      }
    }
  }
  assert.equal(homeOf('gottesdienst.uhrzeit').name, 'zeiten');
  assert.equal(rawFacts().gottesdienst.uhrzeit, facts.gottesdienst.uhrzeit);
});

test('Formular: „Letzte Änderungen“ spricht in den Worten der Seite, nie im Text der Datei', () => {
  setFacts(facts);
  for (const [name, text] of pages) {
    // Every place changed once: the worst case, so that every kind of place is said once.
    const all = places(text).filter((p) => p.pre !== undefined && p.text).reduce((t, p) => change(t, p, `${p.text} Neu dazu.`), text);
    const said = changesIn(`content/${name}.md`, text, all);
    if (places(text).some((p) => p.pre !== undefined)) assert.ok(said.length, name);
    assert.doesNotMatch(JSON.stringify(said), /\{\{|\}\}|\]\(|\*\*|^:::|updated:|path:/m, name);
  }
  const [old, more] = [{ ...structuredClone(facts), ausfaelle: [] }, structuredClone(facts)];
  more.ausfaelle = [{ datum: '2027-01-24' }];
  [old.gottesdienst.uhrzeit, more.gottesdienst.uhrzeit] = ['10:30', '17:15'];
  assert.deepEqual(changesIn('content/facts.json', JSON.stringify(old), JSON.stringify(more)), [['Sonntage ohne Gottesdienst', '', 'Sonntag, 24. Januar 2027'], ['Gottesdienst, Uhrzeit', '10:30 Uhr', '17:15 Uhr']]);
  assert.deepEqual(spot('Eins zwei drei vier fünf sechs sieben acht neun.', 'Eins zwei drei vier fünf sechs sieben zehn neun.'), [['… zwei drei vier fünf sechs sieben', 'acht', 'neun.'], ['… zwei drei vier fünf sechs sieben', 'zehn', 'neun.']]);
  assert.deepEqual(spot('Kommt.', 'Kommt. Bald.')[1], ['Kommt.', 'Bald.', '']);
  assert.equal(nameOf('content/brunch.md'), 'Seite „Brunch“');
  for (const p of ['content/impressum.md', 'build.mjs', 'images/x.jpg']) assert.equal(nameOf(p), '');
});

test('Formular: rückgängig machen stellt die Datei wieder her, bis auf den Tag der Änderung', () => {
  const same = (t) => t.replace(/"stand": "[\d-]+"|^updated: .*$/gm, '');
  const later = structuredClone(facts);
  later.gast.text = PARTY;
  assert.equal(same(takeBack('content/facts.json', source, write(later), write(later))[0]), same(source));
  for (const [name, text] of pages.filter(([n]) => PAGES.some(([p]) => p === n))) {
    const p = places(text).find((x) => ['absatz', 'punkt'].includes(x.kind));
    if (!p) continue;
    for (const now of [change(text, p, `${p.text} Kommt gern.`), addAfter(text, p), remove(text, p)]) { const [back, stays] = takeBack(`content/${name}.md`, text, now, now); assert.deepEqual([same(back), stays], [same(text), []], name); }
  }
});

test('Formular: rückgängig machen nimmt nur diese eine Änderung zurück, nichts von dem, was danach kam', () => {
  const made = (f, make) => { const x = structuredClone(f); make(x); return inOrder(complete(f, x)); };
  const back = (...list) => { const [s, stays] = takeBack('content/facts.json', ...list.map(write)); return [JSON.parse(s), stays]; };
  const first = made(facts, (f) => { f.ausfaelle = []; f.brunch.termine = ['2027-02-07', '2027-03-07']; });
  const april = made(first, (f) => { f.brunch.termine.push('2027-04-04'); });
  const number = made(april, (f) => { f.gottesdienst.uhrzeit = '10:30'; f.brunch.termine.push('2027-03-14'); Object.assign(f.gast, { text: PARTY, tag: '2027-04-18' }); });
  const [f, stays] = back(first, april, number);
  assert.deepEqual([f.brunch.termine, f.gottesdienst.uhrzeit, f.gast.text, stays], [['2027-02-07', '2027-03-07', '2027-03-14'], '10:30', PARTY, []]);
  // Changed once more since: that stays, and the question says so.
  const other = made(number, (x) => { x.gottesdienst.uhrzeit = '10:00'; });
  const [g, left] = back(april, number, other);
  assert.deepEqual([g.gottesdienst.uhrzeit, g.gast.text, g.brunch.termine, left], ['10:00', facts.gast.text, april.brunch.termine, ['Gottesdienst, Uhrzeit']]);
  assert.deepEqual(back(first, april, first)[0].brunch.termine, first.brunch.termine);

  const [name, text] = pages.find(([n]) => n === 'taufe');
  const [one, two] = places(text).filter((p) => p.kind === 'absatz');
  const a = change(text, one, `${one.text} Eins.`);
  const b = change(a, places(a).find((p) => p.line === two.line), `${two.text} Zwei.`);
  assert.deepEqual(takeBack(`content/${name}.md`, text, a, b).map(String), [change(text, two, `${two.text} Zwei.`), ''].map((s) => s.replace(/^updated: .*$/m, /^updated: .*$/m.exec(takeBack('x.md', text, a, b)[0])[0])));
  const c = change(b, places(b).find((p) => p.line === one.line), `${one.text} Drei.`);
  assert.deepEqual([places(takeBack(`content/${name}.md`, text, a, c)[0]).find((p) => p.line === one.line).text, takeBack(`content/${name}.md`, text, a, c)[1]], [`${one.text} Drei.`, ['Eine Stelle']]);
});

test('Formular: die Frage vor dem Rückgängigmachen nennt, was zurückgeht und was bleibt', () => {
  const now = structuredClone(facts);
  now.gottesdienst.uhrzeit = '10:30';
  now.brunch.termine = [...facts.brunch.termine, '2027-10-03'];
  const said = question('content/facts.json', write(now), source, ['Ankündigung auf der Startseite, Was kündigt ihr an?']);
  assert.ok(said.includes(`Uhrzeit: ${facts.gottesdienst.uhrzeit} Uhr\n   statt: 10:30 Uhr`), said);
  assert.match(said, /Brunch-Termine: Sonntag, 3\. Oktober 2027 \(kommt wieder weg\)/);
  assert.match(said, /Das bleibt, weil es danach noch einmal geändert wurde: Ankündigung/);
  assert.equal(question('content/facts.json', source, source, []), '');
  // A long paragraph with a new sentence at its end: both lines show the place where they differ, not the same beginning.
  const taufe = read('content/taufe.md');
  const line = taufe.split('\n').find((l) => l.length > 120 && !/^([#\[{!<-]|\w+: )/.test(l));
  const asked = question('content/taufe.md', taufe.replace(line, () => `${line} Erster Satz zur Probe.`), taufe, []);
  const [goes, comes] = [asked.match(/statt: (.*)/)[1], asked.match(/\n– (.*)/)[1]];
  assert.match(goes, /Erster Satz zur Probe\.$/);
  assert.notEqual(goes, comes);
});

test('Formular: wer sich abmeldet, ist auch bei der Ablage abgemeldet, und ein abgelehntes Passwort bleibt nicht stehen', () => {
  assert.match(read('admin/js/start.mjs'), /'Abmelden'\)\) signOut\(\)/);
  assert.match(read('umzug/server/Caddyfile'), /"GET \/user\/logout" ja/);
  assert.match(read('umzug/server/gitea/templates/custom/header.tmpl'), /<script nonce="\{\{ctx\.CspScriptNonce\}\}">[^]*?change_password[^]*?p\.value = ''/);
});

test('Formular: „Alles ist online“ steht erst da, wenn auch die letzte von zwei schnellen Änderungen online ist', () => {
  const s = (fassung, zustand = 'online') => ({ fassung, zustand, seit: '2027-01-04T10:00:00Z', online: '2027-01-04T10:00:00Z', gruende: [] });
  const says = (state, newest, saved = false) => JSON.stringify(sentence(state, { here: false, kept: [] }, behind(state, newest, saved)));
  // Saved twice, b and then c. The server is done with b.
  assert.match(says(s('b'), 'c'), /Gespeichert/);
  assert.doesNotMatch(says(s('b'), 'c'), /Alles ist online/);
  assert.match(says(s('c'), 'c'), /Alles ist online/);
  // Just saved, and nobody has answered yet which version is the newest.
  assert.match(says(s('b'), '', true), /Gespeichert/);
  assert.match(says(s('b', 'abgelehnt'), 'c'), /Gespeichert/);
  assert.match(says(s('c'), ''), /Alles ist online/);
});

test('Formular: unter „Namen“ steht nur, was auf einer Seite zu lesen ist', () => {
  const all = readdirSync(join(ROOT, 'content')).filter((n) => /\.md$/.test(n)).map((n) => read(`content/${n}`)).join('\n');
  for (const f of TABS.flatMap((t) => t.fields).find((x) => x.name === 'personen').fields) assert.ok(all.includes(`{{personen.${f.name.replace(/_en$/, '')}`), f.label);
});

test('Formular: ist etwas nicht zu speichern, sagt die Zeile unten den Grund, bis er behoben ist', () => {
  const s = { zustand: 'online', seit: '2027-01-04T10:00:00Z' };
  const open = { here: true, kept: [], wrong: 'Hier fehlt der Tag.' };
  assert.match(JSON.stringify(sentence(s, open, false)), /Noch nicht gespeichert.*Hier fehlt der Tag\..*Zur Stelle/);
  assert.doesNotMatch(JSON.stringify(sentence(s, open, false)), /Tipp auf/);
  assert.match(JSON.stringify(sentence(s, { ...open, wrong: '' }, false)), /Tipp auf „Speichern“/);
  // Also when an earlier change was refused by the server: the newer fault is the one that is in the way now.
  assert.match(JSON.stringify(sentence({ ...s, zustand: 'abgelehnt', gruende: ['Grund.'], online: s.seit }, open, false)), /Hier fehlt der Tag/);
});

test('Formular: was nicht im Formular steht, wird unter „Letzte Änderungen“ beim Namen genannt', () => {
  const now = structuredClone(facts);
  now.konten.gemeinde.iban = 'DE89 3704 0044 0532 0130 00';
  now.links.spendenportal = 'https://example.org/x';
  assert.deepEqual(changesIn('content/facts.json', source, JSON.stringify(now)), [['Bankverbindung', facts.konten.gemeinde.iban, now.konten.gemeinde.iban], ['Spendenlink', facts.links.spendenportal, 'https://example.org/x']]);
  const spenden = read('content/spenden.md');
  assert.match(JSON.stringify(changesIn('content/spenden.md', spenden, spenden.replace('{{links.spendenportal}}', '{{links.feg}}'))), /Aufbau/);
  // The day of the change alone is nothing to talk about.
  assert.deepEqual(changesIn('content/facts.json', source, source.replace(/"stand": "[\d-]+"/, '"stand": "2027-01-02"')), []);
});

test('Formular: kein Name in der Datei verdeckt eine feste Angabe, und online geht nur, was das Formular anbietet', () => {
  const evil = 'DE89 3704 0044 0532 0130 00';
  const made = [
    (f) => { f.konten['gemeinde.iban'] = f.konten.gemeinde.iban; f.konten.gemeinde.iban = evil; }, (f) => { f['konten.gemeinde.iban'] = f.konten.gemeinde.iban; f.konten.gemeinde.iban = evil; },
    (f) => { f.konten.gemeinde = [f.konten.gemeinde.iban]; }, (f) => { f.konten.gemeinde = null; }, (f) => { f.konten.neu = {}; }, (f) => { f.konten.wo = evil; }, (f) => { f['brunch.termine'] = [evil]; }, (f) => { f['stand.x'] = evil; },
  ];
  for (const make of made) {
    const now = structuredClone(facts);
    make(now);
    assert.notDeepEqual(fixedFacts(facts, now), [], String(make));
    assert.deepEqual(onlyOffered(facts, now).konten, facts.konten, String(make));
  }
  const now = structuredClone(facts);
  Object.assign(now, { ausfaelle: [{ datum: '2027-01-17' }] }).brunch.termine = ['2027-02-07'];
  now.kurse.alpha.beginn = '2027-04-13';
  assert.deepEqual(fixedFacts(facts, now), []);
  assert.deepEqual(onlyOffered(facts, now), now);
});

test('Formular: nichts, was man im Formular tun kann, gilt als Eingriff in den Aufbau', () => {
  const typed = ['Neu.', '- Punkt', '# Kopf', '::: when gast', '| a | b |', '> Notiz', '1. Erstens', '[hier](https://example.org)', '![Bild](foto)', '{{links.feg}}', '**fett** und *schräg*', '`klein`', '---', 'path: /weg/'];
  for (const [name, text] of pages) {
    for (const p of places(text)) {
      const made = [];
      if (p.pre !== undefined) {
        for (const s of typed) made.push(change(text, p, words([...pieces(p.text), { t: 'text', text: ` ${s}` }], p.kind)), change(text, p, words([{ t: 'text', text: s }, ...pieces(p.text)], p.kind)));
        if (['absatz', 'punkt'].includes(p.kind)) made.push(remove(text, p));
        // Next to a closed area the form has no button for something new (check-geschlossen.mjs).
        if (['absatz', 'punkt'].includes(p.kind) && mayAdd(text, text, p)) { const more = addAfter(text, p); made.push(more); for (const s of typed) made.push(change(more, places(more).find((x) => x.line > p.line), words([{ t: 'text', text: s }], p.kind))); }
      }
      if (p.kind === 'foto') made.push(setPhoto(text, p.line, 'foto-x-abcdefgh', 'Ein Tisch mit [bunten] Steinen'));
      if (p.kind === 'flaeche') made.push(addPhoto(text, p.line, 'foto-x-abcdefgh', 'Ein Tisch mit bunten Steinen'));
      for (const now of made) assert.equal(builtAnew(text, now), false, `${name}, Zeile ${p.line + 1}:\n${now.split('\n').slice(p.line, p.line + 4).join('\n')}`);
    }
  }
});

test('Formular: rückgängig machen überschreibt nichts, was inzwischen jemand gespeichert hat', async (t) => {
  const sent = [];
  const real = [globalThis.fetch, globalThis.localStorage];
  t.after(() => { [globalThis.fetch] = real; delete globalThis.localStorage; });
  globalThis.localStorage = { getItem: () => '{"token":"x"}' };
  globalThis.fetch = async (url, o) => { sent.push([o.method ?? 'GET', o.body && JSON.parse(o.body)]); return new Response('{"message":"sha does not match"}', { status: 422 }); };
  setPlace({ server: 'http://localhost', ablage: 'a/b' });
  await assert.rejects(putBack('content/taufe.md', 'gesehen', 'Text', 'Im Formular zurückgeholt'), (e) => e.taken === true);
  assert.deepEqual(sent.map(([m, b]) => [m, b?.sha]), [['PUT', 'gesehen']]);
});

test('Formular: ein falscher Tag wird in der Zeile gemeldet, in der er steht', () => {
  const now = structuredClone(facts);
  now.brunch.termine = ['2027-02-07', '2027-05-15', '2027-04-12'];
  now.ausfaelle = [{ datum: '2027-05-30' }, { datum: '2027-01-11' }];
  const faults = factFaults(complete(facts, now), facts, '2027-01-04');
  assert.match(faults['brunch.termine.1'], /15\. Mai 2027 ist kein Sonntag/);
  assert.match(faults['brunch.termine.2'], /12\. April/);
  assert.match(faults['ausfaelle.1.datum'], /11\. Januar/);
  assert.equal(faults['ausfaelle.0.datum'], undefined);
  assert.deepEqual(inOrder(complete(facts, now)).ausfaelle.map((a) => a.datum), ['2027-01-11', '2027-05-30']);
});

test('Formular: der Brunch kann auf jeden Sonntag, und nach einem ungewöhnlichen fragt das Formular', () => {
  const now = structuredClone(facts);
  now.brunch.termine = ['2027-02-07', '2027-03-14'];
  assert.deepEqual(factFaults(complete(facts, now), facts, '2027-01-04'), {});
  assert.deepEqual(otherSundays(now, facts), ['2027-03-14']);
  // Once agreed and saved, nobody is asked again.
  assert.deepEqual(otherSundays(now, now), []);
});

test('Formular: liegt ein besonderer Gottesdienst auf einem Sonntag, sagt man dazu, was mit dem gewöhnlichen ist', () => {
  const faults = (more) => { const now = structuredClone(facts); now.besondere_gottesdienste = [{ name: 'Gottesdienst', datum: '2027-03-14', uhrzeit: '10:30', ...more }]; return factFaults(complete(facts, now), facts, '2027-01-04'); };
  assert.match(faults({})['besondere_gottesdienste.0.sonntag'], /Sonntag, 14\. März 2027 ist um 11:00 Uhr/);
  for (const more of [{ sonntag: 'entfaellt' }, { sonntag: 'bleibt' }, { sonntag: 'offen' }, { datum: '2027-03-26' }, { uhrzeit: facts.gottesdienst.uhrzeit }]) assert.deepEqual(faults(more), {});
  // The first of two is taken out. The second one moves up, and what the editor leaves out because it is empty stays empty.
  const two = structuredClone(facts);
  const second = { name: 'Gottesdienst im Freien', datum: '2027-05-16', uhrzeit: '11:00' };
  two.besondere_gottesdienste = [{ name: 'Andacht', name_en: 'Short service', datum: '2027-05-09', uhrzeit: '10:30', ort: 'Beispielkirche, 10115 Berlin', text: 'Draußen.', sonntag: 'entfaellt' }, { ...second, name_en: 'Open-air service', ort: '', text: '', sonntag: '' }];
  assert.deepEqual(complete(two, { ...structuredClone(two), besondere_gottesdienste: [second] }).besondere_gottesdienste, [{ ...second, name_en: 'Open-air service', ort: '', text: '', sonntag: '' }]);
  const f = JSON.parse(source);
  f.besondere_gottesdienste = [{ name: 'Gottesdienst', datum: '2027-03-07', uhrzeit: '10:30', sonntag: 'entfaellt' }];
  const read1 = readFacts(JSON.stringify(f)).facts;
  assert.ok(read1.ausfaelle.some((a) => a.datum === '2027-03-07') && !read1.brunch.termine.includes('2027-03-07'));
});

test('Formular: ein Sonntag fällt nicht aus und hat zugleich einen besonderen Gottesdienst zur gewohnten Zeit', () => {
  const at = (more) => ({ ...structuredClone(facts), ausfaelle: [{ datum: '2027-03-14' }], besondere_gottesdienste: [{ name: 'Gottesdienst mit Taufe', name_en: 'Service with baptism', datum: '2027-03-14', uhrzeit: facts.gottesdienst.uhrzeit, ort: '', text: '', sonntag: '', ...more }] });
  const faults = (more) => factFaults(complete(facts, at(more)), facts, '2027-01-04');
  assert.match(faults({})['ausfaelle.0.datum'], /14\. März 2027 steht unten .* „Gottesdienst mit Taufe“\. Fällt er aus\? Dann entfern ihn dort\. Findet er statt\? Dann entfern den Sonntag hier\./);
  // The build says the same to whoever writes in the file.
  assert.throws(() => readFacts(JSON.stringify(at({}))), /2027-03-14 steht bei ausfaelle, und zugleich ist da um 11:00 "Gottesdienst mit Taufe"/);
  // At another hour, in another place or on another day both are right.
  for (const more of [{ uhrzeit: '15:00', sonntag: 'entfaellt' }, { ort: 'Beispielkirche, Breite Allee 37, 13187 Berlin' }, { datum: '2027-03-21' }]) {
    assert.deepEqual(faults(more), {});
    assert.doesNotThrow(() => readFacts(JSON.stringify(at(more))));
  }
});

test('Formular: ein anderer Ort hat Straße und Hausnummer, sonst fragt das Formular nach', () => {
  const at = (ort) => ({ ...structuredClone(facts), besondere_gottesdienste: [{ name: 'Gottesdienst', datum: '2027-03-26', uhrzeit: '10:30', ort }] });
  for (const ort of ['Beispielkirche', 'Waldbühne am See', 'Beispielkirche, 13127 Berlin']) assert.deepEqual(vaguePlaces(at(ort), facts), [ort], ort);
  for (const ort of ['', 'Beispielkirche, Breite Allee 37, 13187 Berlin', 'Beispielkirche, Lindenweg 4a', 'Hauptstraße 64, 13127 Berlin']) assert.deepEqual(vaguePlaces(at(ort), facts), [], ort);
  // What is there already is not asked about, and it is a question and no fault: in the open there may be no number.
  assert.deepEqual(vaguePlaces(at('Beispielkirche'), at('Beispielkirche')), []);
  assert.deepEqual(factFaults(complete(facts, at('Beispielkirche')), facts, '2027-01-04'), {});
  assert.match(read('admin/js/start.mjs'), /vaguePlaces\(data, rawFacts\(\)\)/);
  // The old postcode of the church is still one of Pankow. Behind another street it is right, alone it is the old address.
  assert.deepEqual(factFaults(complete(facts, at('Beispielkirche, Breite Allee 37, 13187 Berlin')), facts, '2027-01-04'), {});
  assert.notDeepEqual(factFaults(complete(facts, at('Beispielkirche, 13187 Berlin')), facts, '2027-01-04'), {});
});

test('Formular: was nur einmal gilt, steht in keinem Text einer Seite, wie immer es geschrieben ist', () => {
  const [, text] = pages.find(([n]) => n === 'gruppen');
  const p = places(text).find((x) => x.kind === 'absatz');
  const says = (s) => pageFaults(change(text, p, `${p.text} ${s}`), text).map(([, no]) => no).join(' ');
  for (const [s, words] of [['Wir treffen uns am 13. januar.', '13. januar'], ['Es geht erst um halb acht los.', 'halb acht'], ['Kommt um sieben Uhr.', 'sieben Uhr'], ['Das gilt nur diesmal.', 'nur diesmal'], ['Nächsten Mittwoch fällt der Kreis aus.', 'Nächsten Mittwoch'], ['Wir sind heute Abend da.', 'heute Abend'], ['Diese Woche ist Pause.', 'Diese Woche'], ['Heute kein Hauskreis!', 'Heute kein'], ['Morgen fällt der Kreis aus.', 'Morgen fällt'], ['Der Kreis fällt heute aus.', 'fällt heute']]) assert.ok(says(s).includes(`„${words}“`), `${s}: ${says(s)}`);
  assert.match(says('Nächsten Mittwoch fällt der Kreis aus.'), /Ankündigung auf der Startseite/);
  for (const s of ['Wir treffen uns jeden Mittwoch am Abend.', 'Halb so schlimm, wenn du später kommst.', 'Es sind meist sieben oder acht Leute.', 'Im Januar ist es kalt.', 'An diesem Abend essen wir zusammen.', 'Der nächste Schritt ist klein.', 'Die Bibel hat mit unserem Leben heute zu tun.', 'Auch wer heute kein Christ ist, kann kommen.']) assert.equal(says(s), '', s);
});

test('Formular: der eine große Satz einer Seite bleibt ein Satz', () => {
  const [, text] = pages.find(([n]) => n === 'taufe');
  const p = places(text).find((x) => x.most === 140 && text.split('\n')[x.line - 1] === '::: large');
  assert.ok(p, 'der große Satz ist im Formular eine Stelle mit eigener Grenze');
  assert.deepEqual(pageFaults(change(text, p, 'Wort '.repeat(27).trim() + '.'), text), []);
  assert.match(pageFaults(change(text, p, `${'Wort '.repeat(30).trim()}.`), text)[0][1], /140/);
  assert.match(roomWords(p), /140/);
  assert.equal(LARGE, 140, 'im Formular und beim Bauen gilt dieselbe Grenze');
});

test('Formular: an jeden Satz bei „Termine und Angaben“ lässt sich ein Satz anhängen', () => {
  const tried = [];
  const walk = (o, path) => {
    for (const [k, v] of Object.entries(o)) {
      // Two of them are a choice (check-angaben.mjs).
      if (k.startsWith('_') || ['kinder_brunch', 'gast'].includes(k) || /^(links|konten|website)$/.test(path[0] ?? k)) continue;
      if (v && typeof v === 'object') walk(v, [...path, k]);
      else if (/^(text|text_en|satz)$/.test(k) && typeof v === 'string') {
        const f = structuredClone(facts);
        path.reduce((x, n) => x[n], f)[k] = v ? `${v.replace(/[.!?]$/, '')}. Kommt gern!` : 'Kommt gern!';
        tried.push([[...path, k].join('.'), factFaults(f, facts, '2026-12-29')]);
      }
    }
  };
  walk(facts, []);
  assert.ok(tried.some(([k]) => k === 'offen.sprache.text') && tried.length > 5, `nur ${tried.length} Sätze gefunden`);
  assert.deepEqual(tried.filter(([, no]) => Object.keys(no).length), []);
});

test('Formular: Internetadressen und Kontonummern haben ihren festen Platz und stehen in keinem Satz', () => {
  const says = (make) => { const f = structuredClone(facts); make(f); return JSON.stringify(factFaults(complete(facts, f), facts, '2027-01-04')); };
  for (const s of ['Meldet euch [hier](https://example.org/x) an, wir freuen uns', 'Alles unter https://example.org/x', 'Alles unter www.example.org', 'Spendet auf DE89 3704 0044 0532 0130 00']) {
    assert.match(says((f) => { f.offen.sprache.text = s; }), /offen\.sprache\.text.*(Internetadresse|Kontonummer)/, s);
    assert.match(says((f) => { f.freizeit.haus = s; }), /freizeit\.haus/, s);
    assert.throws(() => readFacts(JSON.stringify({ ...facts, gast: { ...facts.gast, text: s } })), /Internetadresse|Kontonummer/, s);
  }
});

test('Formular: der Editor bietet nichts an, was schaden kann', () => {
  const main = read('admin/editor/sveltia-cms.js');
  assert.doesNotMatch(main, /key:`history`,icon|key:`slug`,icon|key:`backlinks`,icon|\{get title\(\)\{return R\(i\)\},get okLabel\(\)\{return R\(a\)\},get onOk\(\)\{return t\.onOverwrite\}[^]{0,300}e\(s,-1\)/);
  assert.match(main, /pBt=\[`revert`,`clear`\]/);
});

test('Formular: Fehler heißen auf Deutsch, was zu tun ist', () => {
  const old = { ...structuredClone(facts), ausfaelle: [] };
  const faults = (make) => { const f = structuredClone(old); make(f); return Object.values(factFaults(complete(old, f), old, '2027-01-04')).join(' '); };
  assert.match(faults((f) => { f.ausfaelle = [{ datum: '2027-01-11' }]; }), /Montag, 11\. Januar 2027 ist kein Sonntag\. Meinst du Sonntag, 10\. Januar 2027/);
  assert.notEqual(faults((f) => { f.gottesdienst.uhrzeit = ''; }), '');
  assert.match(faults((f) => { f.offen.sprache.text = 'Setzt euch neben mich.Dann hört ihr gut.'; }), /Fehlt hier ein Leerzeichen\? „mich\.Dann“/);
  // Somebody who writes a day or a time as everybody does is told how it stands here, and not that a space is missing.
  for (const [written, told] of [['Wir treffen uns am 14.1. wieder.', '14. Januar'], ['Am 03.02.27 geht es los.', '3. Februar 2027'], ['Wir sind um 19.30 Uhr da.', '19:30']]) {
    const said = faults((f) => { f.offen.sprache.text = written; });
    assert.ok(said.includes(`Schreib „${told}“`) && !said.includes('Leerzeichen'), `${written}: ${said}`);
  }
  assert.equal(faults((f) => { f.offen.sprache.text = 'Fragt gern in der WhatsApp-Gruppe, wir sind ab 10:30 Uhr da.'; }), '');
  assert.match(faults((f) => { f.offen.sprache.text = 'Früher stand hier 13187 Berlin.'; }), /„13187“ gehört zu einer alten Adresse/);
  const [name, text] = pages.find(([n]) => n === 'brunch');
  const p = places(text).find((x) => x.kind === 'absatz');
  const [[, said]] = pageFaults(change(text, p, `${p.text} Beginn ist um 10 Uhr.`), text);
  assert.match(said, /„10 Uhr“ bitte nicht in den Text schreiben/, name);
  assert.notDeepEqual(pageFaults(change(text, p, `${p.text} ${'Wort '.repeat(400)}`), text), []);
});

test('Formular: ein Satz mit Angaben, die die Seite braucht, lässt sich nicht entfernen', () => {
  for (const [name, text] of pages.filter(([n]) => ['gottesdienst', 'brunch'].includes(n))) {
    assert.notDeepEqual(lost(remove(text, places(text).find((p) => p.kind === 'absatz')), text), [], name);
    assert.deepEqual(lost(text, text), [], name);
  }
  // A short sentence counts with the values in it, as on the page.
  setFacts(facts);
  const [, start] = pages.find(([n]) => n === 'start');
  const short = places(start).find((p) => p.kind === 'absatz' && /\{\{gemeinde\.telefon/.test(p.text));
  assert.deepEqual(lost(remove(start, short), start), ['gemeinde.telefon', 'kontakte.alles']);
});

test('Formular: was die Prüfung ablehnt, kommt als deutscher Satz an', () => {
  const tap = ["  error: |-", "    Expected values to be strictly deep-equal:", "    + actual - expected", "    ", "    + [", "    +   'gottesdienst/index.html: \"11 Uhr\" steht dort in keinem ganzen Satz mehr.',", "    + ]", "    - []", "    ", "  code: 'ERR_ASSERTION'", ''].join('\n');
  assert.deepEqual(reasonsOf(tap), ['Seite „Gottesdienst“: "11 Uhr" steht dort in keinem ganzen Satz mehr.']);
  for (const s of ['Expected values to be strictly equal', 'freizeit/index.html still says "11 Uhr" after facts.json was changed', 'content/facts.json: brunch/index.html is wrong on 2027-01-04']) assert.match(reasonsOf(`  error: '${s}'\n`).join(), /^[^"]*hilft euch die Person/, s);
  // An English word that is quoted from a page does not make the sentence around it English.
  assert.match(reasonsOf(`  error: 'english/index.html: Hier sind zwei Worte zusammengewachsen, meist fehlt ein Leerzeichen: "is the.And of"'\n`)[0], /^Seite „English“: Hier sind/);
});

test('Formular: eine ganze Seite Text ist kein Grund, den jemand lesen kann', () => {
  const said = reasonsOf(`  error: '${'Kirchehoch3 feiert sonntags Gottesdienst und trinkt danach Kaffee. '.repeat(12)}'\n  code: 'ERR_ASSERTION'\n`);
  assert.deepEqual(said.map((s) => /^Die Prüfung hat etwas gefunden/.test(s)), [true]);
});

test('Formular: der Hinweis auf Beispielfotos geht mit dem letzten Beispielfoto', () => {
  const words = Object.fromEntries(['foto-eines', 'foto-eines-davon', 'foto-einige', 'nachweis-eines', 'nachweis-mehrere'].map((k) => [k, `${k} {Seiten}`]));
  const parsed = pages.map(([name, text]) => readPage(text, name));
  const has = (list, name) => JSON.stringify(list).includes(`"name":"${name}"`);
  const still = withPhotoNotes(parsed, () => true, words);
  assert.ok(has(still, 'photo-note'));
  assert.match(JSON.stringify(still), /nachweis-mehrere der Startseite/);
  const own = withPhotoNotes(parsed, () => false, words);
  assert.ok(!has(own, 'photo-note') && !has(own, 'bildnachweis'));
});

test('Formular: nichts von fremden Servern, nicht in Suchmaschinen, nicht auf den Seiten', () => {
  const html = read('admin/index.html');
  assert.match(html, /name="robots" content="noindex,nofollow"/);
  assert.match(html, /default-src 'self'/);
  assert.doesNotMatch(html, /(src|href)="(https?:)?\/\//);
  for (const p of filesIn('admin/js')) assert.doesNotMatch(read(p), /https?:\/\/(?!…)[\w-]+\.\w/, p);
  // The addresses the editor would fetch parts of itself from.
  for (const p of filesIn('admin/editor').filter((n) => n.endsWith('.js'))) assert.doesNotMatch(read(p), /unpkg\.com\/(@sveltia\/cms@|\$\{)|jsdelivr\.net\/|fonts\.g(oogleapis|static)\.com/, p);
  const built = [...filesIn('css'), ...filesIn('js'), 'index.html', 'sitemap.xml', ...pages.map(([, text]) => /^path: (.*)$/m.exec(text)?.[1]).filter((p) => p && p !== '/').map((p) => `${p.replace(/^\/|\/$/g, '')}/index.html`)];
  for (const p of built) if (existsSync(join(ROOT, p))) assert.doesNotMatch(read(p), /admin\//, p);
});

test('Formular: der Name eines neuen Fotos sieht nicht aus wie ein Datum', () => {
  for (let i = 0; i < 200; i += 1) assert.match(photoId('brunch'), /^foto-brunch-[a-z]{8}$/);
});

test('Formular: der Editor bleibt klein genug, und seine Lizenzen liegen dabei', () => {
  const size = filesIn('admin/editor').reduce((n, p) => n + statSync(join(ROOT, p)).size, 0);
  assert.ok(size < 4.5e6, `${(size / 1e6).toFixed(1)} MB`);
  assert.ok(filesIn('admin/editor').filter((p) => /LICEN[CS]E|OFL|LIZENZ/i.test(p)).length >= 3);
});

test('Formular: der Editor spricht mit den Worten aus worte.json', () => {
  const said = JSON.parse(read('admin/editor/locales/de.json'));
  for (const [key, text] of Object.entries(JSON.parse(read('umzug/editor/worte.json')))) assert.equal(key.split('.').reduce((o, k) => o?.[k], said), text, key);
});

test('Formular: wer wann gespeichert hat, sagt der Server und nicht der Browser, und keine private Adresse kommt in die Ablage', () => {
  // The door of the store says no to every change that brings a name of its own (check-notiz.mjs). The editor would bring one.
  const server = 'https://example.org/git';
  const body = { branch: 'main', message: 'Im Formular geändert: x', files: [{ operation: 'update', path: 'x', author: 'stays' }] };
  const sent = (url, options) => unsigned(url, options, server);
  const save = `${server}/api/v1/repos/gemeinde/website/contents`;
  const person = { name: 'anna', email: 'anna@example.org' };
  const out = sent(save, { method: 'POST', headers: { a: 'b' }, body: JSON.stringify({ ...body, author: person, committer: person, dates: { author: '2020-01-01T00:00:00Z' } }) });
  assert.deepEqual([JSON.parse(out.body), out.method, out.headers], [body, 'POST', { a: 'b' }]);
  // Everything else goes on as it came.
  for (const [url, o] of [[save, undefined], [save, { method: 'GET' }], [save, { method: 'POST', body: 'no json' }], [`${server}/api/v1/user`, { method: 'POST', body: JSON.stringify({ author: 1 }) }], ['https://example.net/contents', { method: 'POST', body: JSON.stringify({ author: 1 }) }]]) assert.equal(sent(url, o), o, url);
  const start = readFileSync(new URL('admin/js/start.mjs', import.meta.url), 'utf8');
  assert.ok(start.indexOf('saveUnsigned(server)') > 0 && start.indexOf('saveUnsigned(server)') < start.indexOf('CMS.init('), 'before the editor starts');
});

test('Formular: solange etwas nicht gespeichert ist, sagt die Zeile unten das', () => {
  const open = { here: 'brunch', can: true, asks: false, since: 0 };
  assert.deepEqual(after([], open), ['brunch']);
  // Left without saving, opened again, asked whether to go on: it stays open until it is saved or thrown away.
  assert.deepEqual(after(['brunch'], { here: '', can: false, asks: false, since: 9e4 }), ['brunch']);
  assert.deepEqual(after(['brunch'], { ...open, can: false, asks: true, since: 9e4 }), ['brunch']);
  assert.deepEqual(after(['brunch'], { ...open, can: false, since: 300 }), ['brunch']);
  assert.deepEqual(after(['brunch', 'kinder'], { ...open, can: false, since: 5000 }), ['kinder']);
  // It was open in this visit and is not any more: saved, or thrown away. Whoever leaves right then reads nothing false.
  assert.deepEqual(after(['brunch'], { ...open, can: false, since: 0, was: 'can' }), []);
  assert.deepEqual(after(['brunch'], { ...open, can: false, asks: true, since: 0, was: 'can' }), []);
  assert.deepEqual(after(['brunch'], { ...open, can: false, since: 500, was: 'asks' }), ['brunch']);
  assert.equal(placeOf('#/collections/_singletons/entries/wer-wir-sind'), 'wer-wir-sind');
});

test('Formular: was gerade gespeichert wurde, heißt danach nicht wieder offen, auch wenn der Knopf noch einen Moment zu drücken ist', (t) => {
  const store = {};
  const button = { disabled: false };
  Object.assign(globalThis, { localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } }, location: { hash: '#/collections/_singletons/entries/taufe' }, document: { querySelector: (s) => (s.includes('Speichern') ? button : null) } });
  t.after(() => { for (const k of ['localStorage', 'location', 'document']) delete globalThis[k]; });
  assert.deepEqual(unsaved(1000), { here: true, kept: [] });
  saved();
  unsaved(1010);
  location.hash = '#/collections';
  assert.deepEqual(unsaved(1500), { here: false, kept: [] });
  // Stayed on the page, and wrote on: that is open again.
  location.hash = '#/collections/_singletons/entries/taufe';
  unsaved(2000);
  saved();
  button.disabled = true;
  unsaved(2500);
  button.disabled = false;
  assert.equal(unsaved(3000).here, true);
  location.hash = '#/collections';
  assert.deepEqual(unsaved(3500).kept, ['taufe']);
});

test('Formular: eine Änderung, die nicht online kam, steht in der Zeile unten immer zuerst', () => {
  const s = (zustand) => ({ zustand, seit: '2027-01-04T10:00:00Z', online: '2027-01-03T10:00:00Z', gruende: ['Grund.'] });
  const [nothing, left, here] = [{ here: false, kept: [] }, { here: false, kept: ['kinder'] }, { here: true, kept: [] }];
  const say = (...a) => { const [kind, first, ...more] = sentence(...a); return [kind, first.strong ?? first, JSON.stringify(more)]; };
  for (const open of [nothing, left, here]) {
    const [kind, first, more] = say(s('abgelehnt'), open, false);
    assert.deepEqual([kind.split(' ')[0], first], ['abgelehnt', 'Die letzte Änderung ist gespeichert, aber nicht online.']);
    assert.match(more, /Grund\./);
    assert.match(say(s('stoerung'), open, false)[1], /gespeichert, aber noch nicht online/);
  }
  for (const z of ['abgelehnt', 'stoerung']) {
    assert.match(say(s(z), left, false)[2], /„Kinder“ hast du geändert, aber nicht gespeichert.*Weitermachen/);
    assert.match(say(s(z), here, false)[2], /noch nicht gespeichert/);
  }
  // Just saved: what the server says is still about the change before.
  assert.equal(say(s('abgelehnt'), nothing, true)[1], 'Gespeichert.');
  assert.equal(say(s('online'), left, false)[1], 'Noch nicht online:');
  assert.match(say(s('online'), nothing, false)[1], /^Alles ist online, Stand Mo\./);
});

// Tried in the browser: the editor gives every new row a mark of its own, and the rule for foreign words took it for one. Then nobody could enter a
// service, or a Sunday without one, any more.
test('Formular: ein neuer Termin geht durch, auch mit den Zeichen, die der Editor an jede neue Zeile hängt', () => {
  const MARKS = { __sc_item_id: 'c7c75281-c093-4314-b63a-f015f0a47f1c', __sc_item_original_key_path: 'besondere_gottesdienste.0' };
  const row = { name: 'Gottesdienst an Silvester', datum: '2026-12-31', uhrzeit: '18:00', ort: 'Gemeindesaal am Beispielplatz', text: 'Mit Musik.', sonntag: '' };
  const now = { ...structuredClone(facts), ausfaelle: [{ ...MARKS, datum: '2027-01-24' }], besondere_gottesdienste: [{ ...MARKS, ...row }] };
  const f = complete(facts, typed(now), '2026-12-30');
  assert.deepEqual(factFaults(f, facts, '2026-12-30'), {});
  assert.deepEqual([f.ausfaelle, f.besondere_gottesdienste.map(({ name_en, ...rest }) => rest)], [[{ datum: '2027-01-24' }], [row]]);
  assert.doesNotMatch(write(inOrder(f)), /__sc_/);
  const start = read('admin/js/start.mjs');
  assert.match(start, /factFaults\(complete\(rawFacts\(\), typed\(data\)\), rawFacts\(\)\)/);
  assert.match(start, /write\(f\)/);
  assert.match(start, /inOrder\(complete\(rawFacts\(\), typed\(value\)\)\)/);
  // In a file nothing of that belongs, and any other foreign word is refused in the form as well.
  for (const more of [MARKS, { anders: 'x' }]) assert.ok(Object.keys(factFaults(complete(facts, { ...now, ausfaelle: [], besondere_gottesdienste: [{ ...more, ...row }] }, '2026-12-30'), facts, '2026-12-30')).length);
});

test('Formular: der Anfang sagt, wessen Website es ist, und „Seiten“ steht dort nur über den Seiten', () => {
  const css = read('admin/stil.css');
  assert.match(css, /\.primary-sidebar>header::before\{content:"Kirchehoch3"[^}]*images\/icon\.svg/);
  assert.match(css, /\[data-label="Termine und Angaben"\]\{background:#fff;border:1px solid/);
  assert.equal(css.match(/content:"Seiten"/g).length, 1);
  assert.match(css, /\.option-group>\.label\{display:none\}/);
  assert.doesNotMatch(JSON.parse(read('admin/editor/locales/de.json')).contents, /Seiten/);
});

test('Formular: was unter einem Feld steht, kann man lesen, und das Bild lässt sich mit zwei Fingern vergrößern', () => {
  const css = read('admin/stil.css');
  const [, colour, size] = /\n\.hint\{color:#([0-9a-f]{6})!important;font-size:(\d+)px!important\}/.exec(css);
  const lit = (hex) => hex.match(/../g).map((x) => parseInt(x, 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
  assert.ok((lit('f3f1ec') + 0.05) / (lit(colour) + 0.05) >= 4.5 && Number(size) >= 15, `${colour}, ${size}`);
  assert.match(css, /--sui-textbox-font-size:16px!important/);
  assert.doesNotMatch(read('admin/editor/sveltia-cms.js'), /maximum-scale|user-scalable/);
  assert.doesNotMatch(read('admin/index.html'), /maximum-scale|user-scalable/);
});

test('Formular: wer etwas verwirft, wird gefragt, und der große Knopf wirft nichts weg', () => {
  const main = read('admin/editor/sveltia-cms.js');
  assert.match(main, /okLabel:`Ja, verwerfen`,cancelLabel:`Nein, behalten`/);
  assert.match(main, /okLabel:`Ja, neu laden`,cancelLabel:`Nein, behalten`/);
  assert.match(main, /&&e&&\$V\(e\)&&!XW\.current\.saved/);
  const css = read('admin/stil.css');
  assert.match(css, /\[data-label="Nein, behalten"\]\{order:-1;background:#1f5446/);
  assert.match(css, /\.sui\.dialog \.footer\{flex-wrap:wrap/);
  assert.match(css, /body:has\(:is\(\.hilfe-fenster,\.foto-fenster\)\[open\]\) \.sui\.toast-base\{display:none\}/);
});

test('Formular: jede Angabe, die man ändern kann, hat einen Weg dorthin, und jede leere Liste einen Knopf', () => {
  for (const [name, text] of pages) for (const p of places(text)) if (p.list) assert.ok(homeOf(p.list), `${name}: ${p.list}`);
  assert.deepEqual(['ausfall.datum', 'brunch.kommend', 'brunch.regel', 'gast.text', 'gottesdienst.uhrzeit'].map(partOf), ['ausfaelle', 'brunch', 'brunch', 'gast.text', 'gottesdienst.uhrzeit']);
  // A special service on a Sunday can cancel the ordinary one too.
  setFacts({ ...facts, ausfaelle: [], besondere_gottesdienste: [] });
  assert.match(valueOf('{{ausfall.datum}}'), /^\d+\. \p{L}+ \d{4}$/u);
  assert.equal(listOf('ausfaelle'), 'Gerade ist keiner eingetragen.');
  setFacts(facts);
  // The only button of an empty list stands in the row above it. Hidden, nobody could ever enter a first special service.
  const css = read('admin/stil.css');
  assert.match(css, /\.group:has\(\.item-wrapper\) \.toolbar\.top\{display:none\}/);
  assert.doesNotMatch(css, /\.toolbar\.top>\.actions\{display:none/);
});

test('Formular: keine Fachwörter', () => {
  // What the editor itself says when something is wrong or the line is down.
  const said = JSON.parse(read('admin/editor/locales/de.json'));
  for (const s of [said.entry_validation_errors, ...Object.values(said.connection_error), ...Object.values(said.offline_notice), said.unsupported_browser_error, said.readonly_role]) assert.doesNotMatch(s, /\b(Sie|Ihre?[nmrs]?)\b/, s);
  const own = JSON.stringify([TABS, PAGES, LOCKED], (k, v) => (['name', 'widget', 'summary', 'field', 'value_type'].includes(k) && typeof v === 'string' ? undefined : v));
  assert.doesNotMatch(own, FOREIGN);
  assert.doesNotMatch(read('admin/js/hilfe.mjs').replace(/^(import|export|\/\/).*$/gm, ''), FOREIGN);
  for (const [key, text] of Object.entries(JSON.parse(read('umzug/editor/worte.json')))) {
    assert.doesNotMatch(text.replace(/\{\$\w+\}/g, ''), FOREIGN, key);
    assert.doesNotMatch(text, /\b(Ihnen|Ihre?[nmrs]?)\b|\b(Sie sind|haben Sie|en Sie)\b/, key);
  }
});

test('Formular: ein Foto wird so zugeschnitten und so groß gespeichert, wie seine Stelle es zeigt', () => {
  const at = (name, find) => { const text = read(`content/${name}.md`); const line = text.split('\n').findIndex((l) => l.startsWith(find)); assert.ok(line > 0, `${name}: ${find}`); return shapeOf(text, line + 1); };
  // The row and "Gottesdienste." show every photo upright, the head of a page and a question every photo lying.
  assert.deepEqual(at('start', '::: row'), { widths: [432, 640, 864], ratio: [4, 5], fixed: true });
  assert.deepEqual([at('start', '## Gottesdienste.').ratio, at('start', '## Gottesdienste.').fixed], [[4, 5], true]);
  assert.deepEqual([at('gottesdienst', '::: plate').ratio, at('gottesdienst', '::: plate').fixed], [[5, 4], true]);
  assert.deepEqual([at('start', '### [Was machen meine').ratio, at('start', '### [Was machen meine').fixed], [[5, 4], true]);
  assert.equal(at('gottesdienst', '## Muss ich mitmachen?').fixed, true);
  // Everywhere else the frame follows the photo, and half a page of a sharp screen needs more than 864 pixels.
  assert.deepEqual(at('start', '### Bauen.'), { widths: [432, 864, 1088], ratio: [4, 5] });
  assert.equal(at('start', '## Ein Raum').widths.at(-1), 1440);
  // How the window cuts a photo to that: check-foto.mjs.
});

// Where a word stands very large, or a sentence belongs to one, the page has little room. Too long, the build refuses the page. The form knows the
// same measure and says it while somebody writes: whoever saves never meets a limit the form has not named before.
test('Formular: wie viel Platz ein großes Wort hat, wissen das Formular und der Bau gleich', () => {
  // What the build says to it, and how many very large answers the page then has.
  const builds = (name, text) => { try { const { out } = buildSite({ day: '2027-01-04', texts: { [`${name}.md`]: text } }); return ['', out[`${name}/index.html`]?.match(/<p class="word /g)?.length ?? 0]; } catch (e) { return [e.message, 0]; } };
  const seen = new Map();
  // A year raised behind a theme (Predigten) is a value: the form shows it and has no field for it, so nobody writes there.
  for (const [name, text] of pages) for (const p of places(text).filter((x) => x.most && x.kind !== 'wert' && !chipsOf(x.text).length && !/LEGO/.test(x.text))) {
    // As many letters as fit and one more, in words, so that nothing else is wrong with them.
    const fill = (n) => { const end = p.answer ? 1 : 0; const w = 'Wir sind da und singen und essen und reden und '.repeat(9).slice(0, n - end); return `${w.endsWith(' ') ? `${w.slice(0, -1)}n` : w}${end ? '.' : ''}`; };
    const [fits, not] = [p.most, p.most + 1].map((n) => change(text, p, fill(n)));
    const what = `${name}, Zeile ${p.line + 1}, ${p.most}`;
    assert.deepEqual(pageFaults(fits, text).filter(([l]) => l === p.line), [], what);
    assert.match(pageFaults(not, text).find(([l]) => l === p.line)?.[1] ?? '', new RegExp(`zu lang: ${p.most + 1} Zeichen, Platz ist für ${p.most}`), what);
    // The build once for every kind of place.
    const kind = `${p.kind} ${p.pre} ${p.answer ? 'answer' : ''}`;
    if (seen.has(kind)) continue;
    seen.set(kind, [builds(name, fits), builds(name, not)]);
  }
  assert.ok(seen.size >= 5, [...seen.keys()].join());
  for (const [kind, [[no, large], [refused, left]]] of seen) {
    assert.equal(no, '', kind);
    // One letter more: the build refuses the page, or the answer is no large one any more. Only the headline beside the sign may be longer there.
    if (kind.endsWith('answer')) assert.ok(large > left, `${kind}: ${large}, ${left}`); else if (!kind.startsWith('ueberschrift ## ')) assert.match(refused, /zu lang|höchstens/, kind);
  }
  // An answer ends like a sentence, as **Ja.** does.
  const text = read('content/gottesdienst.md');
  const answer = places(text).find((p) => p.answer);
  for (const bad of ['Nein', 'Nein,', 'x']) assert.match(pageFaults(change(text, answer, bad), text).map(([, f]) => f).join(), /endet mit einem Punkt|kein Wort/, bad);
  for (const good of ['Ja.', 'Nur zu!']) assert.deepEqual(pageFaults(change(text, answer, good), text), [], good);
  // The stars around a slanted word are no letters.
  const word = places(read('content/start.md')).find((p) => p.text === '*Singen.*');
  assert.deepEqual(pageFaults(change(read('content/start.md'), word, '*Zusammen essen.*'), read('content/start.md')), []);
});

// Three checks once looked for "Bauen.", "gleichzeitig" and "Muss ich mitmachen?" on the pages. Whoever changed one of these words in the form, as
// they may, was refused when it was to be published, without a word about why. So every open place of every page gets other words here, every photo
// goes, and what the form accepts has to pass the build and the very checks the server runs.
test('Formular: was es annimmt, geht auch online: jeder offene Text einmal anders, jedes Foto einmal weg', () => {
  setFacts(facts);
  // Every word becomes another one of the same length: the vowels change places. LEGO® stays, the form asks for it, and so do the names of websites and programs.
  const next = { a: 'e', e: 'i', i: 'o', o: 'u', u: 'a', A: 'E', E: 'I', I: 'O', O: 'U', U: 'A' };
  const other = (list) => list.map((p) => (p.t === 'text' ? { ...p, text: p.text.replace(/LEGO® \S+|\S+/g, (w) => (/^LEGO|@|\p{L}\.\p{L}|\p{Ll}\p{Lu}/u.test(w) ? w : w.replace(/[aeiouAEIOU]/g, (c) => next[c]))) } : p.in ? { ...p, in: other(p.in) } : p));
  const dir = mkdtempSync(join(tmpdir(), 'zu-offen-'));
  try {
    cpSync(ROOT, dir, { recursive: true, filter: (p) => !/\/(\.git|node_modules)$/.test(p) });
    let [changed, photos] = [0, 0];
    for (const [name, text] of pages) {
      let now = text;
      for (const p of places(text)) if (p.pre !== undefined && p.text) { now = change(now, p, words(other(pieces(p.text)), p.kind)); changed += 1; }
      for (let p = places(now).find((x) => x.kind === 'foto'); p; p = places(now).find((x) => x.kind === 'foto')) { now = removePhoto(now, p); photos += 1; }
      assert.deepEqual(pageFaults(now, text), [], name);
      assert.equal(builtAnew(text, now), false, name);
      writeFileSync(join(dir, `content/${name}.md`), now);
    }
    assert.ok(changed > 150 && photos > 1, `${changed} texts, ${photos} photos`);
    const env = { PATH: process.env.PATH, TZ: 'Europe/Berlin', NUR_SEITEN: '1' };
    const run = (...args) => spawnSync(process.execPath, args, { cwd: dir, env, encoding: 'utf8' });
    const built = run('build.mjs');
    assert.equal(built.status, 0, built.stderr);
    const { status, stdout } = run('--test', '--test-reporter=tap', 'check.mjs');
    assert.equal(status, 0, stdout.split('\n').filter((l) => /^not ok|^\s+error:/.test(l)).join('\n'));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('Formular: wie viel Platz ist, steht da, bevor jemand zu viel geschrieben hat', () => {
  const of = (name, re) => roomWords(places(read(`content/${name}.md`)).find((p) => re.test(`${p.pre ?? ''}${p.text}`)));
  assert.match(of('start', /^### Bauen|^### \p{L}+\.$/u), /Ein Wort mit einem Punkt dahinter, höchstens 16 Zeichen/);
  assert.match(of('start', /^\^ /), /Ein kurzes Wann, höchstens 18 Zeichen/);
  assert.match(of('gottesdienst', /^\*\*[^*]+[.!]$/), /kurze Antwort, sehr groß: höchstens 24 Zeichen, mit einem Punkt/);
  const heads = places(read('content/start.md')).filter((p) => /\{#(sonntag|menschen|gatherings)\}/.test(p.post ?? ''));
  assert.deepEqual(heads.map(roomWords), heads.map(() => 'Platz ist für 22 Zeichen.'));
  assert.equal(heads.length, 4);
  // The number of the form is the number of the build.
  assert.equal(heads[0].most, HEAD);
});

test('Formular: was auf der Seite steht und hier fest ist, wird beim Namen genannt', () => {
  const what = (name) => places(read(`content/${name}.md`)).filter((p) => p.kind === 'fest').map((p) => p.what).join('\n');
  assert.match(what('start'), /Band mit diesen Worten/);
  for (const name of ['gottesdienst', 'brunch']) assert.match(what(name), /Links zu den Teilen dieser Seite[^]*Links zu Seiten, die dazu passen/, name);
  // The line in the light beside the headline is open, with a limit of its own.
  const line = places(read('content/taufe.md')).filter((p) => p.pre !== undefined).slice(0, 12).find((p) => p.pre === '*' && p.most === 32);
  assert.ok(line, 'taufe.md: the line beside the headline');
  assert.match(pageFaults(change(read('content/taufe.md'), line, 'Am See oder im Gemeinderaum, wie es euch gefällt'), read('content/taufe.md')).join(), /zu lang/);
});

test('Formular: ein Foto lässt sich weglassen, und die Zeile darunter geht mit', () => {
  const text = read('content/brunch.md');
  const p = places(text).find((x) => x.kind === 'foto');
  assert.ok(!removePhoto(text, p).includes(p.id));
  const lines = text.split('\n');
  lines.splice(p.line + 1, 0, '`Brunch im Januar`');
  assert.equal(removePhoto(lines.join('\n'), p), removePhoto(text, p));
  assert.equal(builtAnew(lines.join('\n'), removePhoto(text, p)), false);
});
