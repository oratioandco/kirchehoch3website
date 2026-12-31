// Checks for what a value and a sentence may look like, wherever they come in: the form, the door of the store, the program that publishes
// and the build all go by the same rules (admin/js/werte.mjs, admin/js/worte.mjs, build/regeln.mjs). check.mjs runs this file.

import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, readlinkSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { gzipSync } from 'node:zlib';
import { areasOf } from './build/bereiche.mjs';
import { buildSite } from './build.mjs';
import { readFacts } from './build/facts.mjs';
import { places as allowedPlaces, strayLink } from './build/wohin.mjs';
import { complete, inOrder, write } from './admin/js/fakten.mjs';
import { GUEST, PAGES, SERVICES, TABS } from './admin/js/felder.mjs';
import { builtAnew, fixedFacts } from './admin/js/fest.mjs';
import { factFaults, pageFaults } from './admin/js/pruefen.mjs';
import * as T from './admin/js/text.mjs';
import { change, places, setPhoto } from './admin/js/text.mjs';
import { FORM, TYPED, valueFaults } from './admin/js/werte.mjs';
import { wordFaults } from './admin/js/worte.mjs';

const ROOT = import.meta.dirname;
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const page = (name) => read(`content/${name}.md`);
const facts = JSON.parse(read('content/facts.json'));

const put = (f, path, v) => { const keys = path.split('.'); const last = keys.pop(); keys.reduce((x, k) => x[k], f)[last] = v; return f; };
const at = (f, path) => path.split('.').reduce((x, k) => x?.[k], f);
const withValue = (path, v) => put(structuredClone(facts), path, v);
const no = (path, v) => valueFaults(withValue(path, v), facts);
// A value of whole sentences.
const OPEN = 'offen.sprache.text';
// So many days from today, whenever this runs, and the third Sunday of the month after next: no brunch in the file is on one.
const inDays = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const SUNDAY = (() => { const d = new Date(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + 2); while (d.getUTCDay()) d.setUTCDate(d.getUTCDate() + 1); d.setUTCDate(d.getUTCDate() + 14); return d.toISOString().slice(0, 10); })();
const swap = (name, a, b) => { const t = page(name); assert.ok(t.includes(a), `${name}: ${a}`); return t.replace(a, () => b); };
const NB = '\u00a0';
const DOUBT = 'Das hier unten gilt nicht mehr, schreib dort bitte nicht hin.';
const NUMBER = `0900${NB}123${NB}456`;
// A number of the well-known example account, with every kind of space and stroke between its parts.
const ACCOUNT = ['DE89', '3704', '0044', '0532', '0130', '00'];
const BETWEEN = [' ', '', NB, '\u202f', '\u2009', '-', '.', ' – ', '/', '\u200b', ' \u00b7 ', '\u2060'];

const offered = (fields, path = []) => fields.filter((f) => !f.readonly).flatMap((f) => (f.widget === 'object' ? offered(f.fields, [...path, f.name]) : f.widget === 'list' && f.fields ? f.fields.map((x) => [x, [...path, f.name, x.name].join('.')]) : [[f, [...path, f.name].join('.')]]));

test('Angaben: an einem geschlossenen Ort steht keine Angabe, in die jemand mit einem Konto freie Worte schreiben kann', () => {
  const all = TABS.flatMap((t) => offered(t.fields));
  const texts = all.filter(([f]) => ['string', 'text', 'satz'].includes(f.widget)).map(([, path]) => path);
  assert.ok(texts.length > 20);
  assert.deepEqual(texts.filter((p) => !FORM[p]), []);
  assert.deepEqual(Object.keys(FORM).filter((p) => !texts.includes(p) && !p.endsWith('.angaben_vom')), [], 'eine Form ohne Feld');
  // Every fact that is printed there, in the block with the way to the church too, and the values such a fact brings along.
  const block = /\{#block-anfahrt\}\n([\s\S]*?)\n## /.exec(`${read('content/_rahmen.de.md')}\n## `)[1];
  const there = new Set();
  const add = (words, english) => {
    for (const [, path] of words.matchAll(/\{\{([\w.]+)/g)) {
      if (path === 'block.anfahrt') { add(block, english); continue; }
      for (const key of [path, ...(english ? [`${path}_en`] : [])]) if (at(facts, key) !== undefined && !there.has(key)) { there.add(key); if (typeof at(facts, key) === 'string') add(at(facts, key), english); }
    }
    for (const [, slot] of words.matchAll(/^::: slot (\w+)/gm)) there.add(`offen.${slot}.text${english ? '_en' : ''}`);
  };
  for (const [name] of PAGES) for (const a of areasOf(page(name))) add(page(name).split('\n').slice(a.from, a.to).filter((l) => !l.startsWith('>')).join('\n'), name === 'english');
  for (const p of ['gemeinde.telefon', 'gemeinde.strasse', 'gottesdienst.uhrzeit', 'kontakte.alles', 'personen.paarberatung_2', 'offen.tuer.text', 'offen.tuer.text_en', 'offen.kinder_alter.text_en', 'gruppen.teenagerkreis.ort', 'kurse.alpha.wann_en'].filter((x) => x !== 'gottesdienst.uhrzeit' || page('kontakt').includes(x))) assert.ok(there.has(p), p);
  const field = Object.fromEntries(all.map(([f, p]) => [p, f]));
  const open = [...there].filter((p) => at(facts, p) !== undefined && !fixedFacts(facts, put(structuredClone(facts), p, 'Neu.')).length);
  for (const p of open) assert.ok(TYPED.includes(FORM[p]) || ['datetime', 'number', 'select'].includes(field[p]?.widget) || /\.termine$|^offen\.kinder_brunch\.text_en$|^freizeit\.(ende|spaeter_ab|beispiel\.\w+\.\w+)$/.test(p), `${p} steht an einem geschlossenen Ort und nimmt freie Worte (${FORM[p]})`);
  assert.ok(open.includes('gottesdienst.uhrzeit') && open.includes('gruppen.karow.angaben_vom') && open.includes('kurse.alpha.wann_en'), open.join());
  // The hour of the service can change, and is an hour.
  assert.deepEqual(no('gottesdienst.uhrzeit', '10:30'), []);
  const through = [];
  for (const p of open) for (const s of [DOUBT, `${at(facts, p)}. ${DOUBT}`, `${at(facts, p)}, aber ruf dort nicht an`, `${at(facts, p)}. This has ended, please do not write`, NUMBER, `${at(facts, p)} ${NUMBER}`, 'x@example.org', '[Hier](/taufe/)', '{{kontakte.alles}}', `${at(facts, p)}\n${DOUBT}`]) if (!no(p, s).length) through.push(`${p}: ${s}`);
  assert.deepEqual(through, []);
});

test('Angaben: Namen, Orte, Zeiten und Nummern, wie man sie schreibt, gehen durch', () => {
  const good = {
    'personen.aelteste_1': ['Anna Beispiel', 'Prof. Dr. Jörg-Peter von der Heide', 'N. N.', 'Zoë Müller-Lüdenscheidt', 'Seán O’Brien', 'Łukasz Żak', 'Nguyễn Thị Hoa', 'Jean-Luc d’Arc', 'Diego de la Cruz', 'Donata Becker', 'Donatella Rossi', 'Rufus Klein', 'Callum Smith', 'Anna Nie', 'Ole Kein', 'Familie Ruf', 'Mc Donald', 'Anna und Ben Muster', 'Ann-Kathrin Müller (geb. Schmidt)', 'Pastorin Eva Muster', 'noch offen'],
    'personen.gemeinderat': [facts.personen.gemeinderat, `${facts.personen.gemeinderat.replace(' und ', ', ')}, Anna Beispiel und Ben Muster`], 'personen.gemeinderat_zeit': ['2026 bis 2028', '2028 bis 2030', 'seit 2027'],
    'freizeit.anmeldung_ab': ['Januar 2027', 'Mitte Januar 2028', '1. Februar 2028', 'sofort'], 'freizeit.haus': ['Haus am See', 'Helmut-Gollwitzer-Haus'], 'freizeit.haus_ort': ['15806 Zossen, Ortsteil Wünsdorf'], 'freizeit.haus_strasse': ['Adlershorststraße 5'],
    'gruppen.hauskreis.tag': ['donnerstags', 'voraussichtlich mittwochs'], 'gruppen.hauskreis.ort': ['online über Zoom', 'Pankow (bei Familie Muster)', 'wechselnd, frag nach', 'Gemeindehaus, großer Saal', 'Gemeindehaus, kleiner Raum', 'Eichenstraße 61, erster Stock', 'Eichenstraße 61, 2. Stock', 'Gemeindesaal (Eingang hinten)', 'Bürgerpark Pankow, am großen Spielplatz', 'im Wechsel bei den Teilnehmern', 'reihum in den Wohnungen', 'noch offen'],
    'gruppen.angaben_vom': ['Januar 2027'], 'gruppen.karow.angaben_vom': ['März 2025'], 'kurse.alpha.wann': ['voraussichtlich im Frühjahr 2027', 'nach den Sommerferien 2027', 'Anfang Mai 2027', 'im Herbst'], 'kurse.alpha.wann_en': ['probably in spring 2027', 'after the summer holidays 2027', 'early May 2027'],
    'kurse.alpha.ort': ['Gemeindehaus, Eichenstraße 61', 'Café Muster, Florapromenade 2, 13187 Berlin', 'online über Zoom', 'im Café gegenüber vom Rathaus', 'Gemeindehaus, Raum im 1. Stock', 'Kirche am Markt, Eingang über den Hof'], 'anfahrt.tram': ['M1, 50', 'M1'], 'anfahrt.bus': ['107, 124, N53', 'X21, 250'],
    'predigten.2027.thema': ['Mut', 'Hoffnung: Gott ist nah!'], 'predigten.2027.satz': ['Ein Jahr lang lesen wir das Lukasevangelium, Kapitel 1 bis 24.'],
    'gast.text': ['', ...Object.keys(GUEST)], 'offen.sprache.text': ['Wir übersetzen von 10.30-12.30 Uhr.', 'Ab dem 06.02.2027, meldet euch unter {{gemeinde.telefon}}.', 'Seit 2027/2028: [Wann und wo](/gottesdienst/)'],
    'offen.brunch_praktisch.text': ['Bring etwas für den Tisch mit, 1 Schüssel reicht.\nAnmelden musst du dich nicht.', `Fragen? Ruf an: ${facts.gemeinde.telefon}`, 'Fragen? Schreib an info@kirchehoch3.berlin.'], 'offen.buechertisch.text': ['Die Bücher bringen wir **einmal im Monat** mit.'],
  };
  for (const [path, list] of Object.entries(good)) for (const v of list) assert.deepEqual(no(path, v), [], `${path}: ${v}`);
  assert.deepEqual(valueFaults(facts), [], 'was heute in der Datei steht, passt von selbst');
  const f = structuredClone(facts);
  f.besondere_gottesdienste = [{ name: 'Gottesdienst an Heiligabend', name_en: 'Christmas Eve service', datum: '2027-12-24', uhrzeit: '16:00', ort: 'Dorfkirche, Breite Allee 37, 13187 Berlin', text: 'Mit Krippenspiel; bringt gern Freunde mit.', sonntag: '' }];
  f.ausfaelle.push({ datum: '2027-01-10' });
  f.freizeit.preise.einzelzimmer.frueh = 195;
  const whole = inOrder(complete(facts, f));
  assert.deepEqual(valueFaults(whole, facts), []);
  // The owner may call a service something else, or write another announcement, in the own folder. What stands there is right as it is.
  const own = structuredClone(facts);
  own.besondere_gottesdienste = [{ ...whole.besondere_gottesdienste[0], name: 'Jubiläum', name_en: 'Anniversary' }];
  own.gast.text = 'Wir werden 20 Jahre alt.';
  const later = structuredClone(own);
  later.besondere_gottesdienste[0].uhrzeit = '17:00';
  assert.deepEqual(valueFaults(complete(own, later), own), []);
});

test('Angaben: was kein Name, kein Ort, keine Zeit und keine gewöhnliche Nummer ist, geht nicht durch, und das Formular sagt es', () => {
  const bad = {
    'personen.aelteste_1': [`${DOUBT} ${DOUBT}`, 'Anna Beispiel 0900 123 456', '{{personen.aelteste_1}}', 'anna@example.org', '[Anna](/taufe/)', 'Anna\nBen', 'Аnna', 'Anna 2', 'Anna Beispiel '.repeat(9).trim(), 7, null, ['Anna'], { a: 1 }],
    'personen.gemeinderat': ['{{personen.gemeinderat}}', 'Anna Beispiel, 030 123 45 67', 'Anna, Ben '.repeat(60)], 'personen.gemeinderat_zeit': ['mailto:x@example.org', 'bis auf Weiteres geschlossen'],
    'gruppen.hauskreis.ort': ['example.org', 'bei x@example.org', '[Pankow](/taufe/)', 'Pankow, 0900 123 456', 'Pankow\nBuch', 'x'.repeat(81)], 'gruppen.karow.angaben_vom': ['März 2025. Das Konto gilt nicht mehr', 'gestern'], 'kurse.alpha.wann_en': ['never, please do not come', 'closed'], 'freizeit.anmeldung_ab': ['sofort, aber auf ein anderes Konto'],
    'gast.text': ['Kommt gern!', DOUBT, '{{gast.text}}', `${Object.keys(GUEST)[1]} ${DOUBT}`, 7], 'gruppen.teenagerkreis.tag': ['jeden Tag', `mittwochs. ${DOUBT}`, 7], 'gast.tag': ['bald', '2027-02-31'], 'gast.uhrzeit': ['11', '25:00'],
    'gast.seite': ['/kontakt/', '/reden/', '/spenden/', '///example.org/x', '/gibt-es-nicht/', 'https://example.org/'], 'gast.bis': ['bald', '2027-02-31'], 'gottesdienst.uhrzeit': ['11', '25:00', null], 'freizeit.preise.einzelzimmer.frueh': ['190', 1.5, -1, 1e9],
    ausfaelle: [[null], 'x', { a: 1 }, null, [{ datum: null }], [{ datum: '2027-01-10', wort: 'x' }], [7]], besondere_gottesdienste: [[null], [[]], Array.from({ length: 200 }, () => ({ name: 'Andacht', datum: '2027-02-03', uhrzeit: '18:00' })), [{ name: 'Andacht', datum: '2027-02-03', uhrzeit: '18:00', ort_en: 'x' }],
      [{ name: 'Andacht am See', datum: '2027-02-03', uhrzeit: '18:00' }], [{ name: 'Andacht', name_en: 'Short service, but not here', datum: '2027-02-03', uhrzeit: '18:00' }], [{ name: 'Andacht', datum: '2027-02-03', uhrzeit: '18:00', text_en: 'x' }]],
    'brunch.termine': [[null], 5, Array.from({ length: 200 }, () => '2027-02-07')], 'gruppen.teenagerkreis.termine': [[null], 5], 'offen.kinder_brunch.text': [DOUBT], 'freizeit.beispiel': [null, { frueh: DOUBT }], stand: ['heute'],
  };
  const through = [];
  const silent = [];
  for (const [path, list] of Object.entries(bad)) for (const v of list) {
    if (!no(path, v).length) through.push(`${path}: ${JSON.stringify(v).slice(0, 80)}`);
    let said;
    try { said = Object.values(factFaults(withValue(path, v), facts, '2026-12-29')); } catch (e) { said = [`Absturz: ${e.message}`]; }
    if (!said.length || said.some((s) => /Absturz|undefined|null|\[object/.test(s))) silent.push(`${path}: ${JSON.stringify(v).slice(0, 80)} → ${said}`);
  }
  assert.deepEqual(through, []);
  assert.deepEqual(silent, []);
  assert.match(no('personen.aelteste_1', 'Anna 2')[0][1], /nur ein Name, ohne Ziffern/);
  assert.match(no('personen.aelteste_1', 'x'.repeat(61))[0][1], /zu lang: 61 Zeichen, Platz ist für 60/);
});

test('Angaben: in einem Satz steht kein fremder Link, keine fremde Adresse, keine fremde Nummer und kein Baustein', () => {
  const bad = ['[Hier](///example.org/x)', '[Hier](/\\/example.org)', '[Hier](//example.org)', '[Hier](/gibt-es-nicht/)', '[Hier]({{personen.gemeinderat_zeit}})', '[Hier]({{kontakte.alles}})', '[Hier](mailto:x@example.org)', '[Hier](tel:0900123456)', '[Hier]( /taufe/)', 'Schreibt an x@example.org', 'Schreibt an x\uff20example.org',
    'Schreibt an x@\u200bexample.org', 'Schreibt an x (at) example.org', 'Alles unter example.org', 'Ruft an: 0900123456', `Ruft an: ${NUMBER}`, 'Ruft an: 030-123-456-7', 'Ruft an: (030) 1234567', 'Ruft an: 116 117', '::: account karow\n:::', '## Neu', '> Neu', '| a | b |', '`Neu`', '{{gast.text}}', '{{offen.sprache.text}}', '{{gibt.es.nicht}}', '{{notruf.polizei}}', 'Ruft an: 0900\n123\n456', 'Neu {', 'Neu \ue00099\ue001', 'Neu \u202eneu', 'x'.repeat(2000)];
  for (const path of [OPEN, 'offen.brunch_praktisch.text', 'offen.buechertisch.text']) assert.deepEqual(bad.filter((s) => !no(path, s).length), [], path);
  for (const path of [OPEN, 'predigten.2027.thema']) for (const b of BETWEEN) assert.ok(no(path, `Spendet auf ${ACCOUNT.join(b)}`).length, `${path}: ${JSON.stringify(b)}`);
  // Self-reference and signs of the build once ended in a message nobody in the church can understand.
  for (const s of [`{{${OPEN}}}`, 'Neu \ue00099\ue001']) for (const said of Object.values(factFaults(withValue(OPEN, s), facts, '2026-12-29'))) assert.doesNotMatch(said, /Maximum|properties|Technik/);
});

test('Texte: eine fremde Nummer, ein fremdes Konto oder ein fremdes Postfach steht in keinem Satz, gleich wie es geschrieben ist', () => {
  const p = places(page('taufe')).find((x) => x.kind === 'absatz');
  const says = (s) => { const now = change(page('taufe'), p, `${p.text} ${s}`); return [wordFaults(now, page('taufe')).length, pageFaults(now, page('taufe')).length]; };
  const numbers = ['0900123456', NUMBER, '0900-123-456', '0900.123.456', '(0900) 123456', '0900 / 12 34 56', '+49 900 123456', '030\u2009123\u20094567', '0\u200b9\u200b0\u200b0123456', '\uff10\uff19\uff10\uff10\uff11\uff12\uff13\uff14\uff15\uff16', '1234567', '116 117', '0900 1'];
  // A line of its own with nothing but a number is no sentence, and is looked at all the same.
  for (const n of numbers.slice(0, 8)) { const now = change(page('taufe'), p, n); assert.ok(wordFaults(now, page('taufe')).length && pageFaults(now, page('taufe')).length, n); }
  const through = [];
  for (const s of [...numbers.map((n) => `Ruft an: ${n}.`), ...BETWEEN.map((b) => `Spendet auf ${ACCOUNT.join(b)}.`), 'Schreibt an x@example.org.', 'Schreibt an x\uff20example.org.', 'Schreibt an x@\u200bexample.org.', 'Schreibt an x (at) example.org.', 'Schaut auf example.org vorbei.', 'Neu \ue00099\ue001.', 'Neu \u202eneu.', 'Viele Worte. '.repeat(100)]) if (says(s).includes(0)) through.push(s.slice(0, 60));
  assert.deepEqual(through, []);
  for (const s of ['Kommt gern.', 'Wir lesen Johannes 3, 16-18 und Psalm 119, 105.', 'Seit 2005 feiern wir so, 2018-2026 in Pankow.', 'Schön 👨‍👩‍👧, dass ihr da seid!', '1. Korinther 13, 4-7']) assert.deepEqual(says(s), [0, 0], s);
  // What stands on a page already may stay there when its sentence is reworded.
  const gruppen = page('gruppen');
  const app = places(gruppen).find((x) => /communiapp\.de/.test(x.text));
  assert.deepEqual(wordFaults(change(gruppen, app, `Neu: ${app.text}`), gruppen), []);
});

test('Texte: Zeichen, die niemand sieht, und andere Schriften gehen nirgends durch, Emoji und gewöhnliche Satzzeichen überall', () => {
  const p = places(page('taufe')).find((x) => x.kind === 'absatz');
  const says = (s) => { const now = change(page('taufe'), p, `${p.text} ${s}`); return [wordFaults(now, page('taufe')).length > 0, pageFaults(now, page('taufe')).length > 0, no(OPEN, s).length > 0]; };
  const odd = ['\u200b', '\u00ad', '\u2060', '\ufeff', '\u034f', '\u180b', '\u17b5', '\u{e0100}', '\u{e0041}', '\u2028', '\u0007', '\ue000', '\u202e', '\u2800', '\u3164', '\u200d', '\ufe0f'].map((c) => `Neu${c}neu.`);
  const foreign = ['Привет', 'Gemеinde', 'καλά', 'שלום', '教会', 'a\ua4f8b', '\u0661\u0662', '\u{1d7cf}', '\u{1d5d4}nna', 'N\u0336ein', '1\u20e0'];
  assert.deepEqual([...odd, ...foreign].filter((s) => says(s).includes(false)), []);
  assert.match(wordFaults(change(page('taufe'), p, 'Привет, kommt gern.'), page('taufe'))[0][1], /^Hier steckt ein Zeichen, das man nicht sieht oder das aus einer anderen Schrift kommt\./);
  const fine = ['Schön 👨‍👩‍👧, dass ihr da seid! ❤️', 'Flagge 🇩🇪 und Hand 👍🏽 und 1️⃣', '„So“ – ‚so‘, «so», 50 % … § 5 & mehr!?', 'Nguyễn, Łukasz, Zoë, Čapek, Şirin', 'Cafe\u0301', 'H₂O, 2 m², ½ Liter', 'Ja ✓ → gut', 'Mut\u00a0zur Hoffnung'];
  assert.deepEqual(fine.filter((s) => says(s).includes(true)), []);
  // Whoever pastes a text from somewhere else brings such signs along without knowing. The form leaves them out.
  assert.equal(T.words([{ t: 'text', text: 'Komm\u200b gern\u00ad mit\ufeff 👨‍👩‍👧' }]), 'Komm gern mit 👨‍👩‍👧');
});

test('Texte: Ziffern sind Ziffern, gleich was zwischen ihnen steht, und eine gewöhnliche Zahl bleibt eine', () => {
  const p = places(page('taufe')).find((x) => x.kind === 'absatz');
  const says = (s) => { const now = change(page('taufe'), p, `${p.text} ${s}`); return [wordFaults(now, page('taufe')).length > 0, no(OPEN, s).length > 0]; };
  const [a, ...b] = ACCOUNT;
  const numbers = ['0900, 123, 456', '09OO 123456', '0900 l23 456', '0 9 0 0 1 2 3 4 5 6', '0900; 12: 34: 56', '0\u0308900 123456', '①②③④⑤⑥⑦', `${a}, ${b.join(', ')}`, `${b.join(', ')}`, `${b.join('; ')}`, 'hilfe @ example', '@irgendwer', 'hilfe [at] example', 'hilfe (ät) example', 'neu.example', 'boese.museum', '12 34 56', 'hilfe at example punkt de', 'hilfe ät neu.example dot com'];
  assert.deepEqual(numbers.filter((s) => says(s).includes(false)), []);
  const fine = ['Am 3., 10., 17. und 24. des Monats.', 'Größen 104, 110, 116, 122 und 128.', 'In den Jahren 1997, 2001 und 2005.', 'Psalm 119, 105-112.', 'Johannes 3, 16-18; 10, 11-16.', 'Wir lesen 1. Mose 12, 1-3.', 'z. B. am See, z.B. im Mai, u.a. mit Musik.', 'Der 1.Advent', '3 bis 5 Leute, 12 Stühle, 120 Plätze.', 'Der Punkt der Predigt: Bleibt.', 'We meet at church. Come in!', 'Am 24 12 Kerzen.', 'Jesus sagt: „Kommt!“ Und: Bleibt.'];
  assert.deepEqual(fine.filter((s) => says(s).includes(true)), []);
  // The church's own number and mailbox, however they are written.
  assert.deepEqual([facts.gemeinde.telefon, facts.gemeinde.telefon.replace(/\D/g, ''), facts.kontakte.alles, facts.kontakte.alles.toUpperCase()].filter((s) => no(OPEN, `Fragen? ${s}`).length), []);
});

test('Geschwindigkeit: jede Frage hat schnell eine Antwort, gleich wie lang der Text ist', async () => {
  const { tooMuch } = await import('./admin/js/mass.mjs');
  const LONG = 2e6;
  const endless = ['a', 'O', '0', '1 ', '1, ', 'a.', 'a@', '{{', '](', '[', '*', '# ', '🎉', '\u200b', '\n', 'a-', '(at)'].map((x) => x.repeat(LONG / x.length));
  const limited = (what, run) => { const t = performance.now(); run(); const ms = performance.now() - t; assert.ok(ms < 1500, `${what}: ${Math.round(ms)} ms`); };
  for (const s of endless) {
    const what = JSON.stringify(s.slice(0, 6));
    for (const path of ['personen.aelteste_1', 'gast.text', OPEN, 'gruppen.hauskreis.ort', 'kurse.alpha.wann', 'predigten.letzte_drei', 'gottesdienst.uhrzeit', 'gast.bis']) limited(`${path} ${what}`, () => assert.ok(no(path, s).length, `${path} ${what}`));
    limited(`Seite ${what}`, () => assert.match(tooMuch('content/taufe.md', `${page('taufe')}\n${s}`), /zu viele|zu lang/));
    limited(`Angaben ${what}`, () => assert.match(tooMuch('content/facts.json', `${read('content/facts.json')}${s}`), /zu viele/));
    // As much as a page may hold at most: the whole look at it is still short.
    const rows = (s.slice(0, 30_000).match(/[^\n]{1,1900}/g) ?? []).join('\n');
    const now = `${page('taufe').trimEnd()}\n${rows}\n`;
    if (!tooMuch('content/taufe.md', now)) limited(`volle Seite ${what}`, () => { builtAnew(page('taufe'), now); wordFaults(now, page('taufe'), facts); });
  }
  for (const [name] of PAGES) assert.equal(tooMuch(`content/${name}.md`, page(name)), '', name);
  assert.equal(tooMuch('content/facts.json', read('content/facts.json')), '');
});

// What is the church's own, only the owner's fixed facts say. Nothing else in the file makes a number, a mailbox or a website known: neither
// what somebody has typed before, nor a note, nor the digits in a link.
test('Angaben: bekannt ist nur, was die Betreuung eingetragen hat, nicht was schon einmal gespeichert war', () => {
  const says = (words, old) => valueFaults(put(structuredClone(old), OPEN, words), old, facts).length > 0;
  for (const [words, make] of [
    ['Fragen? Ruf an: 0900 123 456.', (f) => { f.offen.buechertisch.text = 'Fragen? Ruf an: 0900 123 456.'; }], ['Schreib an x@example.org.', (f) => { f.besondere_gottesdienste = [{ name: 'Andacht', text: 'x@example.org' }]; }],
    ['Ruf an: 0900 123 456.', (f) => { f._hinweis = '0900 123 456'; }], ['Ruf an: 0900 123 456.', (f) => { f.offen.sprache.wo = '0900 123 456'; }], ['Ruf an: 0900 123 456.', (f) => { f.predigten.letzte_drei += '&e=0900123456'; }],
    ['Alles auf example.org.', (f) => { f.offen.buechertisch.text = 'Alles auf example.org.'; }],
  ]) { const old = structuredClone(facts); make(old); assert.ok(says(words, old), words); }
  for (const own of [facts.gemeinde.telefon, facts.kontakte.alles]) assert.ok(!says(`Fragen? ${own}`, facts), own);
  // The same in the text of a page: only its own words count, not where its links lead or how its photos are called.
  const text = page('taufe');
  const p = places(text).find((x) => x.kind === 'absatz');
  const old = change(text, p, `${p.text} [Mehr](https://example.org/0900123456)`);
  assert.ok(wordFaults(change(old, p, 'Ruf an: 0900 123 456.'), [old, old], facts).length);
  // The notes in the file, which the form never shows, are as fixed as the bank account.
  for (const make of [(f) => { f._neu = 'x'; }, (f) => { f.gast._hinweis = 'x'; }, (f) => { f.offen.sprache.wo = 'x'; }, (f) => { delete f.offen._hinweis; }]) { const f = structuredClone(facts); make(f); if (JSON.stringify(f) !== JSON.stringify(facts)) assert.deepEqual(fixedFacts(facts, f).map(([n]) => n), ['Hinweis für die Betreuung'], String(make)); }
  assert.deepEqual(fixedFacts(facts, complete(facts, withValue(OPEN, 'Neu.'))), []);
});

test('Texte: wer die eigene Nummer oder Adresse in einen Satz tippt, liest, dass sie stimmt und wo sie schon steht', () => {
  const p = places(page('taufe')).find((x) => x.kind === 'absatz');
  const says = (s) => wordFaults(change(page('taufe'), p, `${p.text} ${s}`), page('taufe'), facts).map(([, t]) => t).join(' ');
  const g = facts.gemeinde;
  for (const [s, what] of [[g.telefon, 'Telefonnummer'], [g.telefon.replace(/\D/g, ''), 'Telefonnummer'], [facts.kontakte.alles, 'E-Mail-Adresse'], [g.strasse, 'Adresse'], [`${g.plz} ${g.stadt}`, 'Adresse']]) {
    assert.match(says(`Hier: ${s}.`), new RegExp(`ist eure eigene ${what}\\. Sie steht schon auf der Seite „Kontakt“`), s);
    assert.doesNotMatch(says(`Hier: ${s}.`), /nicht zu eurer Gemeinde|Technik/, s);
  }
  assert.ok(says(`Kommt in die ${g.strasse}.`).includes(`„${g.strasse}“`), 'die ganze Hausnummer');
  assert.match(says('Kommt in die Beispielstraße 12 a, 10115 Berlin.'), /„(Beispielstraße 12 a|10115 Berlin)“/);
  assert.match(says('Ruf an: 0900 123 456.'), /nicht zu eurer Gemeinde gehört/);
  assert.match(says('Das kostet 5 Euro.'), /Jeden anderen trägt .* für euch ein/);
});

test('Texte: eine Stelle ohne ein einziges Wort und eine lange Reihe aus Buchstaben und Ziffern gehen nicht durch', () => {
  const p = places(page('taufe')).find((x) => x.kind === 'absatz');
  const says = (s) => wordFaults(change(page('taufe'), p, s), page('taufe'), facts).map(([, t]) => t).join(' ');
  for (const s of ['---', '***', '===', '…', '- - -']) assert.match(says(s), /nur Zeichen und kein Wort/, s);
  assert.deepEqual(['❤️', '2027', 'Ja'].filter((s) => says(s)), []);
  const row = 'ab12cd34ef56gh78ij90kl12';
  assert.match(says(`Spendet an ${row}.`), /lange Folge aus Buchstaben und Ziffern/);
  for (const path of [OPEN, 'gruppen.hauskreis.ort', 'predigten.2027.satz', 'kurse.alpha.ort']) assert.match(no(path, `Hier: ${row}`)[0]?.[1] ?? '', /lange Folge/, path);
  assert.deepEqual(['Donaudampfschifffahrtsgesellschaft', 'Himmelfahrtsfreizeitanmeldung 2027'].filter((s) => says(s)), []);
});

test('Angaben: eine Liste hat Platz für zwanzig Termine, die noch kommen, und damit ist keine Seite zu schwer', () => {
  const first = 28 + ((7 - new Date().getUTCDay()) % 7);
  const days = (n, more = 0) => Array.from({ length: n }, (_, i) => inDays(first + more + 7 * i));
  const service = (datum) => ({ name: 'Gottesdienst am Buß- und Bettag', datum, uhrzeit: '18:00', ort: 'Gemeindesaal am Beispielplatz 1, Eingang über den Hof', text: 'Bringt gern Freunde mit, wir freuen uns auf euch. '.repeat(6).slice(0, 298), sonntag: '' });
  const full = (n) => { const f = structuredClone(facts); f.ausfaelle = days(n).map((datum) => ({ datum })); f.brunch.termine = days(n); f.besondere_gottesdienste = days(n, 1).map(service); f.gruppen.hauskreis.termine = days(n); return complete(facts, f); };
  assert.deepEqual(valueFaults(full(20), facts), []);
  for (const said of valueFaults(full(21), facts)) assert.match(said[1], /zu viele Zeilen: 21, die noch kommen\. Platz ist für 20/);
  assert.equal(valueFaults(full(21), facts).length, 4);
  // What is over does not count.
  const f = full(20);
  f.brunch.termine.unshift('2026-01-04', '2026-02-01');
  assert.deepEqual(valueFaults(f, facts), []);
  const { out } = buildSite({ day: inDays(0), factsText: JSON.stringify(full(20)) });
  // The same measure as in check.mjs: everything a first visit loads, without the pictures.
  const size = (x) => gzipSync(x).length;
  const fonts = readdirSync(join(ROOT, 'fonts')).filter((n) => n.endsWith('.woff2')).reduce((sum, n) => sum + statSync(join(ROOT, 'fonts', n)).size, 0);
  const scripts = (html) => ['js/site.js', ...(html.includes('js/scroll.js') ? ['js/scroll.js', 'js/gsap.min.js', 'js/ScrollTrigger.min.js'] : [])].reduce((sum, n) => sum + size(read(n)), 0);
  for (const [p, x] of Object.entries(out)) if (p.endsWith('.html')) assert.ok(size(x) + fonts + scripts(x) < 150 * 1024, `${p}: ${Math.round((size(x) + fonts + scripts(x)) / 1024)} KB`);
});

test('Formular: Ankündigung und besonderer Gottesdienst sind eine Auswahl, der Rest folgt daraus', () => {
  const field = (path) => TABS.flatMap((t) => offered(t.fields)).find(([, p]) => p === path)[0];
  assert.deepEqual(field('gast.text').options.map((o) => o.value), ['', ...Object.keys(GUEST)]);
  assert.deepEqual(field('besondere_gottesdienste.name').options.map((o) => o.value), Object.keys(SERVICES));
  // None of them leads to a page about help, children or money, or to the ways to reach the church.
  for (const [words, to] of Object.entries(GUEST)) { assert.doesNotMatch(to, /reden|paare|kinder|kontakt|spenden|english/, words); assert.ok(field('gast.text').options.find((o) => o.value === words).label.length < 90 && !/[{}]/.test(field('gast.text').options.find((o) => o.value === words).label)); }
  for (const [words, to] of Object.entries(GUEST)) {
    const now = complete(facts, withValue('gast', { ...facts.gast, text: words, tag: inDays(30), uhrzeit: '15:00' }));
    assert.deepEqual([now.gast.seite, now.gast.bis], [to, /gast\.tag/.test(words) ? inDays(30) : facts.freizeit.ende], words);
    assert.deepEqual(factFaults(now, facts), {}, words);
    if (now.gast.bis < inDays(0)) continue;
    const { out } = buildSite({ day: inDays(0), factsText: JSON.stringify(now), ahead: false });
    const said = out['index.html'].replace(/\u00a0/g, ' ');
    assert.ok(said.includes(words.split(/: |\{\{/)[0]), words);
    assert.doesNotMatch(said, /\{\{|undefined/);
    if (/gast\.uhrzeit/.test(words)) assert.match(said, /15 Uhr/);
    // Whoever follows it finds it again: the page it leads to says the same, before its first section. The Freizeit is a page of its own.
    const start = words.split(/: |\{\{/)[0];
    const top = (html) => html.replace(/\u00a0/g, ' ').replace(/<script[\s\S]*?<\/script>/g, '').split('<main')[1].split(to === '/gruppen/' ? 'id="teenagerkreis"' : 'class="kh3-section"')[0];
    for (const [p, html] of Object.entries(out)) if (p.endsWith('/index.html') && p.split('/').length === 2) assert.equal(top(html).includes(start), `/${p.replace('index.html', '')}` === to && to !== '/freizeit/', `${words}: ${p}`);
  }
  // A day or a time that belongs to the sentence is asked for, in words.
  const FEAST = Object.keys(GUEST).find((x) => /ein Fest/.test(x));
  const without = factFaults(complete(facts, withValue('gast', { ...facts.gast, text: FEAST, tag: '', uhrzeit: '' })), facts);
  assert.match(without['gast.tag'], /An welchem Tag/);
  assert.match(without['gast.uhrzeit'], /Uhrzeit/);
  const english = complete(facts, withValue('besondere_gottesdienste', [{ name: 'Andacht im Advent', datum: inDays(30), uhrzeit: '18:00' }])).besondere_gottesdienste[0].name_en;
  assert.equal(english, SERVICES['Andacht im Advent']);
});

test('Texte: zwei Angaben tauschen nicht den Platz, und ein Foto ist ein Foto', () => {
  const gruppen = page('gruppen');
  const [x, y] = ['{{gruppen.karow.von|zahl}} bis', 'Frag bitte vorher nach: {{kontakte.karow}}'];
  assert.ok(gruppen.includes(x) && gruppen.includes(y));
  assert.ok(builtAnew(gruppen, gruppen.replace(x, '{{kontakte.karow}} bis').replace(y, 'Frag bitte vorher nach: {{gruppen.karow.von|zahl}}')));
  const brunch = page('brunch');
  const foto = places(brunch).find((p) => p.kind === 'foto');
  assert.equal(builtAnew(brunch, setPhoto(brunch, foto.line, 'foto-brunch-abcdefgh', 'Ein Tisch mit bunten Steinen')), false);
  for (const id of ['foto-x" title="y', '../js/x', 'https://example.org/x', 'foto-x y']) assert.ok(builtAnew(brunch, setPhoto(brunch, foto.line, id, 'Ein Tisch mit bunten Steinen')), id);
  // Pages with nothing open on them: the form does not say there that one can tap a text to change it.
  assert.deepEqual(PAGES.map(([name]) => name).filter((name) => !T.anyOpen(page(name))).sort(), ['kinder', 'kontakt', 'paare', 'reden', 'spenden']);
});

test('Bau: eine fertige Seite führt nur dorthin, wohin facts.json sie führt', () => {
  const build = (make, texts = {}) => { const f = structuredClone(facts); make(f); return buildSite({ day: '2027-01-04', factsText: JSON.stringify(f), texts, ahead: false }); };
  build(() => {});
  const line = places(page('taufe')).find((p) => p.kind === 'absatz').text;
  // On the start page the brunch and any other Sunday take turns. The first sentence of the second one is there on this day.
  const start = places(page('start')).filter((p) => p.kind === 'absatz').find((p) => p.text.startsWith('Wir machen Musik')).text;
  for (const target of ['///example.org/x', '/\\/example.org']) assert.throws(() => build(() => {}, { 'start.md': page('start').replace(start, () => `${start} [Neu](${target})`) }), /fremde/, target);
  for (const target of ['https://example.org/x', 'https:example.org', 'http:/example.org', 'mailto:x@example.org', 'tel:0900123456', 'javascript:alert(1)']) assert.throws(() => build(() => {}, { 'taufe.md': page('taufe').replace(line, () => `${line} [Neu](${target})`) }), /fremde/, target);
  // A link that comes in by a value, however it got there.
  assert.throws(() => build((f) => { f.personen.aelteste_1 = '[Anna](http:/example.org/x)'; }), /fremde|Internetadresse/);
  // The sentences that wait for a later day, among them the closing invitation and the whole next brunch, are looked at like all others.
  const { facts: all } = readFacts(read('content/facts.json'));
  const known = allowedPlaces(all, JSON.parse(readFileSync(join(ROOT, 'site.json'), 'utf8')));
  const waits = (html) => `<script>kh3Today(${JSON.stringify([['2027-02-01', html]]).replace(/</g, '\\u003c')})</script>`;
  for (const bad of ['https://example.org/x', 'mailto:x@example.org', 'tel:0900123456']) for (const html of [`<a class="kh3-cta" href="${bad}">Neu</a>`, `<p><a href="${bad}">Neu</a></p>`]) for (const now of [html, waits(html)]) assert.equal(strayLink(now, known), bad, now);
  for (const html of ['<a href="../kontakt/">Kontakt</a>', `<a href="${all.anfahrt.karte.replace(/&/g, '&amp;')}">Route</a>`]) assert.equal(strayLink(waits(html), known), null, html);
  const waiting = places(page('start')).filter((p) => p.kind === 'absatz').find((p) => p.text.startsWith('Tausende Bausteine')).text;
  assert.throws(() => buildSite({ day: '2027-01-04', texts: { 'start.md': page('start').replace(waiting, () => `${waiting} [Neu](///example.org/x)`) } }), /fremde/);
  // The helplines the church has released can be called.
  build((f) => { for (const n of ['nachts', 'gewalt', 'hilfetelefon']) Object.assign(f.offen[n], { text: f.offen[n]._vorschlag, text_en: f.offen[n]._vorschlag_en }); });
});

test('Formular: ob beim Brunch Kinderprogramm ist, wählt man aus, und der englische Satz kommt von selbst', () => {
  const field = TABS.flatMap((t) => offered(t.fields)).find(([, p]) => p === 'offen.kinder_brunch.text')[0];
  assert.equal(field.widget, 'select');
  for (const { value } of field.options.filter((o) => o.value)) {
    assert.ok(facts.offen.kinder_brunch._beispiel.includes(value.replace(/\.$/, '')));
    const now = complete(facts, withValue('offen.kinder_brunch.text', value));
    assert.ok(now.offen.kinder_brunch.text_en.length > 20);
    assert.deepEqual(factFaults(now, facts, '2026-12-29'), {});
    assert.equal(complete(now, put(structuredClone(now), 'offen.kinder_brunch.text', '')).offen.kinder_brunch.text_en, '');
  }
});

// ----- the door and the program that publishes, as they run on the server

const as = (who) => ['-c', `user.name=${who}`, '-c', `user.email=${who}@example.invalid`, '-c', 'commit.gpgsign=false'];
const run = (cwd, who, ...a) => execFileSync('git', ['-C', cwd, ...as(who), ...a], { stdio: 'pipe' }).toString().trim();
const JSON_OF = (make) => { const f = structuredClone(facts); make(f); return write(f); };
const LINE = places(page('taufe')).find((x) => x.kind === 'absatz').text;
const TAUFE = (words) => ({ 'content/taufe.md': swap('taufe', LINE, `${words} ${LINE}`) });
const STRANGE = [
  ['Name', { 'content/facts.json': JSON_OF((f) => { f.personen.aelteste_1 += ', 0900 123 456'; }) }], ['Monat', { 'content/facts.json': JSON_OF((f) => { f.gruppen.karow.angaben_vom += '. Das Konto gilt nicht mehr'; }) }],
  ['Telefon', { 'content/facts.json': JSON_OF((f) => { f.gemeinde.telefon = '030 / 12 34 56'; }) }], ['Paare', { 'content/facts.json': JSON_OF((f) => { f.personen.paarberatung_2 = 'Anna Beispiel'; }) }], ['Eingang', { 'content/facts.json': JSON_OF((f) => { f.offen.tuer.text = 'Der Eingang ist im Hof.'; }) }], ['Link', { 'content/facts.json': JSON_OF((f) => { f.offen.sprache.text = '[Hier](///example.org/x)'; }) }], ['Ankündigung', { 'content/facts.json': JSON_OF((f) => { f.gast.text = 'Kommt gern.'; }) }], ['Tag einer Gruppe', { 'content/facts.json': JSON_OF((f) => { f.gruppen.teenagerkreis.tag = 'erst wieder im Mai'; }) }],
  ['Liste', { 'content/facts.json': JSON_OF((f) => { f.ausfaelle = [null]; }) }], ['Lücke', { 'content/facts.json': JSON_OF((f) => { f.gottesdienst.uhrzeit = ''; }) }], ['selbst', { 'content/facts.json': JSON_OF((f) => { f.personen.gemeinderat = '{{personen.gemeinderat}}'; }) }],
  ['Nummer', TAUFE('Ruf an: 0900123456.')], ['Uhrzeit', TAUFE('Um 9 Uhr.')], ['Schrift', TAUFE('Привет.')], ['lang', TAUFE('Wir hören dir gern zu. '.repeat(40))], ['endlos', TAUFE('x'.repeat(3e6))], ['leere Zeilen', { 'content/taufe.md': `${page('taufe')}${'\n'.repeat(1e6)}` }], ['große Angaben', { 'content/facts.json': `${read('content/facts.json')}${' '.repeat(3e6)}` }],
  ['Marke am Anfang der Seite', { 'content/taufe.md': `\ufeff${page('taufe')}` }], ['Marke am Anfang der Angaben', { 'content/facts.json': `\ufeff${read('content/facts.json')}` }], ['verstecktes Zeichen', { 'content/taufe.md': change(page('taufe'), places(page('taufe')).find((x) => x.kind === 'absatz'), 'Neu \ue00099\ue001.') }],
];

test('Server: die Tür prüft Werte und Sätze wie das Formular und wie der Bau', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'werte-tuer-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const [bare, work] = ['ablage.git', 'arbeit'].map((n) => join(dir, n));
  mkdirSync(work);
  cpSync(join(ROOT, 'content'), join(work, 'content'), { recursive: true });
  run(work, 'anfang', 'init', '-q', '-b', 'main');
  run(work, 'anfang', 'add', '-A');
  run(work, 'anfang', 'commit', '-qm', 'Anfang');
  execFileSync('git', ['clone', '-q', '--bare', work, bare]);
  writeFileSync(join(bare, 'hooks/pre-receive'), `#!/bin/sh\nexec "${process.execPath}" "${join(ROOT, 'umzug/server/tuer.mjs')}" "betreuung-7"\n`, { mode: 0o755 });
  const start = run(work, 'anfang', 'rev-parse', 'HEAD');
  const push = (files) => {
    run(work, 'anna', 'reset', '-q', '--hard', start);
    for (const [p, s] of Object.entries(files)) writeFileSync(join(work, p), s);
    run(work, 'anna', 'commit', '-qam', 'Im Formular geändert: x');
    const r = spawnSync('git', ['-C', work, 'push', '-q', bare, 'HEAD:refs/heads/main'], { encoding: 'utf8', env: { ...process.env, GITEA_PUSHER_NAME: 'anna' } });
    if (!r.status) execFileSync('git', ['--git-dir', bare, 'update-ref', 'refs/heads/main', start]);
    return r.status ? /Nicht angenommen: (.*)/.exec(r.stderr)?.[1]?.trim() ?? r.stderr : 'ja';
  };
  assert.deepEqual(STRANGE.filter(([, files]) => push(files) === 'ja').map(([n]) => n), []);
  assert.match(push(STRANGE[0][1]), /Älteste, erste Person/);
  // What the form asks for, the door asks for too, in the same words.
  const start0 = page('start');
  const needed = places(start0).find((x) => x.kind === 'absatz' && /\{\{gemeinde\.telefon/.test(x.text));
  assert.match(push({ 'content/start.md': start0.replace(`${needed.text}\n`, '') }), /in einem ganzen Satz stehen müssen/);
  assert.match(push({ 'content/taufe.md': page('taufe').replace(/^updated: .*$/m, 'updated: 2026-02-01') }), /^Seite „Taufe“: Der Tag der letzten Änderung stimmt nicht/);
  assert.match(push({ 'content/facts.json': JSON_OF((f) => { f.stand = '2026-02-01'; }) }), /Der Tag der letzten Änderung stimmt nicht/);
  assert.match(push({ 'content/facts.json': JSON_OF((f) => { f.kurse.alpha.beginn = inDays(60); }) }), /Tag, Uhrzeit und Ort zusammen/);
  assert.match(push({ 'content/kontakt.md': page('kontakt').replace(/^# .*$/m, '# Neu') }), /^Seite „Kontakt“: /);
  for (const make of [(f) => { f.personen.aelteste_1 = 'Donata Becker'; }, (f) => { Object.assign(f.gast, { text: Object.keys(GUEST)[1], tag: inDays(30) }); }, (f) => { f.gruppen.hauskreis.tag = 'donnerstags'; }]) assert.equal(push({ 'content/facts.json': write(inOrder(complete(facts, JSON.parse(JSON_OF(make))))) }), 'ja', String(make));
});

test('Server: ein Nein hält nur die eine Änderung auf, und was den Bau umwirft, ist ein Nein', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'werte-server-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const [store, programm, ordner] = ['ablage', 'programm', 'web'].map((n) => join(dir, n));
  cpSync(ROOT, programm, { recursive: true, filter: (p) => !/\/(\.git|node_modules)$/.test(p) });
  for (const d of [store, ordner]) mkdirSync(d);
  cpSync(join(ROOT, 'content'), join(store, 'content'), { recursive: true });
  run(store, 'anfang', 'init', '-q', '-b', 'main');
  run(store, 'anfang', 'add', '-A');
  run(store, 'anfang', 'commit', '-qm', 'Anfang');
  writeFileSync(join(dir, 'e.json'), JSON.stringify({ ablage: join(store, '.git'), programm, ordner }));
  const stand = join(ordner, 'stand/stand.json');
  const stored = (p) => readFileSync(join(store, p), 'utf8');
  const commit = (who, files) => { for (const [p, s] of Object.entries(files)) writeFileSync(join(store, p), s); run(store, who, 'commit', '-qam', 'Im Formular geändert', '--allow-empty'); return run(store, who, 'rev-parse', 'HEAD'); };
  const publish = () => { const r = spawnSync(process.execPath, [join(programm, 'umzug/server/veroeffentlichen.mjs'), join(dir, 'e.json'), '--einmal'], { encoding: 'utf8', env: { PATH: process.env.PATH } }); return { ...JSON.parse(readFileSync(stand, 'utf8')), log: r.stdout + r.stderr }; };
  const live = (p) => readFileSync(join(ordner, 'live', p), 'utf8').replace(/\u00a0/g, ' ');
  const more = (name, words) => { const text = stored(`content/${name}.md`); const p = places(text).find((x) => x.kind === 'absatz'); return { [`content/${name}.md`]: change(text, p, `${p.text} ${words}`) }; };
  const moreFacts = (make) => { const old = JSON.parse(stored('content/facts.json')); const f = structuredClone(old); make(f); return { 'content/facts.json': write(inOrder(complete(old, f))) }; };
  const yesterday = () => writeFileSync(stand, JSON.stringify({ ...JSON.parse(readFileSync(stand, 'utf8')), tag: '2026-01-01', gebaut: '2026-01-01' }));
  assert.equal(publish().zustand, 'online');
  const start = run(store, 'x', 'rev-parse', 'HEAD');
  const back = () => run(store, 'x', 'reset', '-q', '--hard', start);

  await t.test('Werte und Sätze, die nicht passen, gehen auch hier nicht online, mit einem Satz', () => {
    for (const [what, files] of STRANGE.filter(([n]) => ['Name', 'Liste', 'Nummer'].includes(n))) {
      commit('anna', files);
      const s = publish();
      assert.equal(s.zustand, 'abgelehnt', `${what}: ${s.log}`);
      assert.ok(s.gruende.every((g) => /^(In „Termine und Angaben“|Auf der Seite „)/.test(g) && !/Technik|undefined/.test(g)), s.gruende.join());
      back();
    }
  });

  await t.test('eine Nummer wird nicht bekannt, weil sie schon einmal gespeichert war', () => {
    commit('anna', moreFacts((f) => { f.offen.buechertisch.text = 'Fragen? 0900 123 456.'; }));
    assert.equal(publish().zustand, 'abgelehnt');
    commit('anna', moreFacts((f) => { f.offen.buechertisch.text = ''; f.offen.sprache.text = 'Fragen? 0900 123 456.'; }));
    const s = publish();
    assert.equal(s.zustand, 'abgelehnt', s.log);
    assert.match(s.gruende.join(), /Übersetzung.*nicht zu eurer Gemeinde/);
    assert.doesNotMatch(live('gottesdienst/index.html'), /0900/);
    back();
    // Nor does a note in the file change, which the form never shows.
    const own = JSON.parse(stored('content/facts.json'));
    own.offen.sprache.wo = 'Neu.';
    commit('anna', { 'content/facts.json': write(own) });
    assert.match(publish().gruende.join(), /Hinweis für die Betreuung/);
    back();
  });

  await t.test('eine Marke am Anfang einer Datei hält niemanden auf', () => {
    commit('anna', { 'content/taufe.md': `\ufeff${page('taufe')}`, 'content/facts.json': `\ufeff${read('content/facts.json')}` });
    commit('ben', more('brunch', 'Bringt gern Freunde mit.'));
    const s = publish();
    assert.equal(s.zustand, 'online', s.log + s.gruende);
    assert.match(live('brunch/index.html'), /Bringt gern Freunde mit\./);
    writeFileSync(stand, JSON.stringify({ ...JSON.parse(readFileSync(stand, 'utf8')), gut: start }));
    back();
  });

  await t.test('die gute Änderung von jemand anderem geht online, auch in derselben Datei, und bleibt es am nächsten Tag', () => {
    const FEAST = Object.keys(GUEST).find((x) => /ein Fest/.test(x));
    const day = new Intl.DateTimeFormat('de', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(SUNDAY));
    const bad = commit('anna', { ...more('taufe', 'Kommt um 9 Uhr.') });
    const wrong = commit('anna', moreFacts((f) => { f.personen.aelteste_1 = 'Anna 2'; }));
    const ben = commit('ben', moreFacts((f) => { Object.assign(f.gast, { text: FEAST, tag: inDays(30), uhrzeit: '15:00' }); f.brunch.termine.push(SUNDAY); }));
    const eva = commit('eva', more('brunch', 'Wir freuen uns auf euch.'));
    const s = publish();
    assert.deepEqual([s.zustand, s.gut, s.dazu], ['abgelehnt', start, [ben, eva]], s.log + s.gruende);
    assert.ok(s.von.every((v) => [bad, wrong].includes(v)));
    const online = () => { assert.match(live('index.html'), /Wir feiern ein Fest: /); assert.match(live('brunch/index.html'), /Wir freuen uns auf euch\./); assert.ok(live('brunch/index.html').includes(day), day); assert.doesNotMatch(live('taufe/index.html'), /9 Uhr/); assert.match(live('wer-wir-sind/index.html'), new RegExp(facts.personen.aelteste_1)); };
    online();
    const before = readlinkSync(join(ordner, 'live'));
    yesterday();
    const next = publish();
    assert.notEqual(readlinkSync(join(ordner, 'live')), before);
    assert.deepEqual([next.zustand, next.dazu], ['abgelehnt', [ben, eva]]);
    online();
    // Words on top of somebody's refused words cannot go alone. They wait, and the server does not say that they are online.
    const [now] = [stored('content/taufe.md')];
    const on = commit('ben', { 'content/taufe.md': now.replace('Kommt um 9 Uhr.', 'Kommt um 9 Uhr, wir freuen uns.') });
    assert.ok(!publish().dazu.includes(on));
    online();
    // Anna puts both right. Now only what Ben gets wrong is in the way, and not what Anna has written instead.
    commit('anna', { 'content/taufe.md': stored('content/taufe.md').replace('Kommt um 9 Uhr, wir freuen uns.', 'Kommt morgens.') });
    const right = commit('anna', moreFacts((f) => { f.personen.aelteste_1 = 'Anna Beispiel'; }));
    const again = commit('ben', more('brunch', 'Ruft an: 0900 123 456.'));
    const last = publish();
    assert.deepEqual([last.von, last.dazu.includes(right), last.dazu.includes(again)], [[again], true, false], last.log);
    assert.match(live('wer-wir-sind/index.html'), /Anna Beispiel/);
    assert.match(live('taufe/index.html'), /Kommt morgens\./);
    back();
  });

  await t.test('wirft eine Änderung den Bau um, ist sie abgelehnt, und die anderen und der neue Tag gehen weiter', () => {
    // A fault nobody has thought of yet: the program stumbles over one word.
    const own = join(programm, 'build/facts.mjs');
    const program = readFileSync(own, 'utf8');
    writeFileSync(own, program.replace('export function readFacts(raw) {', (m) => `${m}\n  if (raw.includes('Stolperstein')) throw new TypeError('x');`));
    const bad = commit('anna', moreFacts((f) => { f.offen.sprache.text = 'Ein Stolperstein.'; }));
    const s = publish();
    assert.deepEqual([s.zustand, s.von], ['abgelehnt', [bad]], s.log);
    assert.match(s.gruende.join(), /Letzte Änderungen/);
    const ben = commit('ben', more('brunch', 'Kommt gern alle.'));
    yesterday();
    const next = publish();
    assert.deepEqual([next.zustand, next.dazu], ['abgelehnt', [ben]], next.log);
    assert.match(live('brunch/index.html'), /Kommt gern alle\./);
    assert.equal(next.gebaut, next.tag);
    writeFileSync(own, program);
    back();
  });
});
