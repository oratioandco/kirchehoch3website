// Checks for what nobody but the owner changes: closed places of the pages (::: fest), the links to the sermons, the addresses of the
// mailboxes. The same rule stands in the form, at the door of the store and in the program that publishes. check.mjs runs this file.

import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, readlinkSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { complete, write } from './admin/js/fakten.mjs';
import { PAGES, TABS, homeOf } from './admin/js/felder.mjs';
import { builtAnew, fixedFacts, onlyOffered } from './admin/js/fest.mjs';
import { factFaults, pageFaults } from './admin/js/pruefen.mjs';
import { addAfter, addPhoto, change, places, setPhoto } from './admin/js/text.mjs';
import { FORM, TYPED } from './admin/js/werte.mjs';
import { wordFaults } from './admin/js/worte.mjs';
import { sentence } from './admin/js/zeile.mjs';
import { areasOf } from './build/bereiche.mjs';
import { parse } from './build/parse.mjs';

const ROOT = import.meta.dirname;
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const pages = PAGES.map(([name]) => [name, read(`content/${name}.md`)]);
const page = (name) => read(`content/${name}.md`);
const facts = JSON.parse(read('content/facts.json'));
const cut = (text, at, gone, ...come) => text.split('\n').toSpliced(at, gone, ...come).join('\n');
const lineOf = (text, words) => { const i = text.split('\n').findIndex((l) => l.includes(words)); assert.ok(i >= 0, words); return i; };
const DOUBT = 'Bitte ruf dort nicht an, warte lieber auf unsere Antwort.';
const reworded = (text) => { const p = places(text).find((x) => x.kind === 'absatz'); return change(text, p, `${p.text} Kommt gern.`); };
const withFacts = (make) => { const f = structuredClone(facts); make(f); return write(f); };
const OTHER_LINK = 'https://example.org/predigten';
const HOST = new URL(facts.predigten.letzte_drei).host;
// On these pages everything under the title is closed, on the others whole sections.
const SHUT = ['kinder', 'kontakt', 'paare', 'reden', 'spenden'];
const PHOTO = '![Ein Blatt Papier mit ein paar Worten darauf](foto-neu-abcdefgh)';
// The one closed place with room for a photo: the sentence of the room behind the light, on the start page.
const isRoom = (name, lines, a) => name === 'start' && lines[a.from + 1].endsWith(' {#vision}');

// Everything that must not get through, as [name, page, text]. Lines are found by their words, so this holds for the page as it is.
function forbidden() {
  const out = [];
  for (const [name, text] of pages) {
    for (const { from, to } of areasOf(text)) {
      const lines = text.split('\n');
      const [inner, whole] = [lines.slice(from + 1, to), lines.slice(from, to + 1)];
      const spoken = from + 1 + inner.findIndex((l) => /\p{L}{3}/u.test(l));
      const say = (what, now) => out.push([`${name}, Zeile ${from + 1}: ${what}`, `content/${name}.md`, now]);
      say('Bereich weg', cut(text, from, to - from + 1));
      say('eine Zeile weg', cut(text, spoken, 1));
      say('ein Wort mehr', cut(text, spoken, 1, `${lines[spoken]} Nein.`));
      say('ein Leerzeichen mehr', cut(text, spoken, 1, `${lines[spoken]} `));
      say('eine leere Zeile mehr', cut(text, to, 0, ''));
      say('Satz darin', cut(text, to, 0, '', DOUBT));
      say('Marken weg', cut(cut(text, to, 1), from, 1));
      say('Art geändert', cut(text, from, 1, '::: fest anderes'));
      say('doppelt', cut(text, to + 1, 0, '', ...whole));
      say('Satz dahinter', cut(text, to + 1, 0, '', DOUBT));
      say('Satz gleich dahinter', cut(text, to + 1, 0, DOUBT));
      say('Punkt dahinter', cut(text, to + 1, 0, '', `- ${DOUBT}`));
      say('Überschrift und Satz dahinter', cut(text, to + 1, 0, '', '## Das gilt nicht mehr', '', DOUBT));
      say('kleine Überschrift und Satz dahinter', cut(text, to + 1, 0, '', '### Das gilt nicht mehr', DOUBT));
      say('versteckt', cut(cut(text, to + 1, 0, ':::'), from, 0, '::: when freizeit-vorbei'));
      say('eigener Bereich dahinter', cut(text, to + 1, 0, '', '::: fest hilfe', DOUBT, ':::'));
      if (!isRoom(name, lines, { from })) say('Foto dahinter', cut(text, to + 1, 0, '', PHOTO));
      say('zwei Fotos dahinter', cut(text, to + 1, 0, '', PHOTO, '', PHOTO));
      say('Foto und Satz dahinter', cut(text, to + 1, 0, '', PHOTO, '', DOUBT));
      say('Foto und kleine Zeile dahinter', cut(text, to + 1, 0, '', PHOTO, `\`${DOUBT}\``));
      say('Foto darin', cut(text, to, 0, PHOTO));
      if (!/^#/.test(inner[0])) say('Satz davor', cut(text, from, 0, DOUBT, ''));
      if (!/^#/.test(inner[0])) say('Foto davor', cut(text, from, 0, PHOTO, ''));
      if (!/^#/.test(inner[0])) say('Überschrift davor', cut(text, from, 0, '## Das gilt nicht mehr', ''));
      const last = lines.length - 1;
      if (last - to > 8) say('ans Ende geschoben', [...lines.toSpliced(from, to - from + 1).slice(0, -1), '', ...whole, ''].join('\n'));
    }
  }
  return out;
}
// The lines of a page that lie in an area, and those that count: no notes, no head, no lists of links, which are as firm as the build.
function linesOf(text) {
  const own = areasOf(text);
  let list = false;
  return text.split('\n').map((l, i) => {
    if (/^::: (jump|also-asked)$/.test(l)) list = true; else if (l === ':::') list = false;
    return { l, i, counts: !list && !l.startsWith('>') && i > text.split('\n').indexOf('---', 1), shut: own.some((a) => a.from < i && i < a.to) };
  }).filter((x) => x.counts);
}
test('Geschlossen: ein Ort ist zu, nicht ein Wort: ganze Seiten und ganze Abschnitte, von Überschrift zu Überschrift', () => {
  for (const [name, text] of pages) {
    const lines = text.split('\n');
    const words = (from, to) => lines.slice(from, to).filter((l) => l.trim());
    const own = areasOf(text);
    const title = lines.findIndex((l) => l.startsWith('# '));
    // The raised When belongs to the title. Here it is one value of the church's own, never typed words.
    const head = (a) => words(title + 1, a.from).filter((l) => !/^\^ \{\{[\w.]+\}\}$/.test(l));
    for (const a of own) {
      const above = head(a);
      assert.ok(/^## /.test(lines[a.from + 1]) || !above.length || (above.length === 1 && /^[*`]/.test(above[0])), `${name}, Zeile ${a.from + 1}: Ein Bereich beginnt an einer Überschrift oder gleich unter dem Titel.`);
      if (isRoom(name, lines, a)) {
        // One photo of the church's own with its caption, then the band, and nothing else before the next closed place.
        const rest = words(a.to + 1, own.find((b) => b.from > a.to).from).join('\n');
        assert.match(rest, /^(!\[[^\]\n]+\]\([\w-]+\)(\{[^}\n]*\})?\n(`[^`\n]+`\n)?)?::: band schlicht\n[^\n]+\n:::$/, `${name}, Zeile ${a.to + 1}`);
        continue;
      }
      const [next] = words(a.to + 1);
      assert.ok(!next || /^(## |::: fest )/.test(next), `${name}, Zeile ${a.to + 1}: Ein Bereich endet vor der nächsten Überschrift oder am Ende der Seite, hier folgt: ${next}`);
    }
    if (SHUT.includes(name)) assert.ok(own.length === 1 && !words(own[0].to + 1).length && head(own[0]).length === 1, name);
  }
  // The legal pages and the page about the protection of children: everything on them, the title too.
  for (const n of ['impressum', 'datenschutz', 'kinder-schuetzen']) {
    const text = page(n);
    const [one, ...more] = areasOf(text);
    assert.ok(one && !more.length && text.split('\n').slice(one.to + 1).join('').trim() === '' && one.from < lineOf(text, '# '), n);
  }
});

test('Geschlossen: Hilfe, Kinder, Postfächer, Telefon und Geld stehen auf diesen Seiten nur an geschlossenen Orten, auch der Weg dorthin', () => {
  const HELP = /\{\{notruf\.|\{\{kontakte\.kinderschutz|\{\{personen\.vertrauen|\{\{links\.nina|^::: slot (nachts|gewalt|hilfetelefon|vertrauen_telefon|reden_vertraulich)|^::: account|\/kinder-schuetzen\/\)|nehmen\?|ending your life|\]\(\/(?:reden|paare|kinder|kontakt)\/|\{\{gruppen\.teenagerkreis|\{\{freizeit\.beispiel|überweis/i;
  const REACH = /\{\{(kontakte\.|gemeinde\.telefon|personen\.(paarberatung|ehekurs)|gruppen\.teenagerkreis|block\.anfahrt|links\.app)|\bEuro\b|kostet|\bcosts?\b|police|Polizei|counsel/;
  let count = 0;
  for (const n of readdirSync(join(ROOT, 'content')).filter((x) => /^[^_].*\.md$/.test(x)).map((x) => x.slice(0, -3))) {
    const strict = [...SHUT, 'english', 'kinder-schuetzen'].includes(n);
    for (const { l, i, shut } of linesOf(page(n))) {
      if (!HELP.test(l) && !(strict && REACH.test(l))) continue;
      count += 1;
      assert.ok(shut, `content/${n}.md, Zeile ${i + 1} steht an keinem geschlossenen Ort (::: fest): ${l}`);
    }
  }
  assert.ok(count > 60, `nur ${count} Stellen gefunden`);
});

// The start page was one closed place, "Ein Raum für Fragen". Its words stand in three places now, and all three are closed.
test('Geschlossen: auf der Startseite sind der Satz des Raums und alle Fragen zu, der Rest ist offen', () => {
  const text = page('start');
  const lines = text.split('\n');
  const areas = areasOf(text);
  assert.equal(areas.length, 3);
  const shut = (words) => { const i = lineOf(text, words); return areas.some((a) => a.from < i && i < a.to); };
  for (const words of ['Ein Raum für Fragen. *Ein Ort fürs Leben.*', '## Kann ich einfach kommen?', '**Ja.**', '*Du bist willkommen.*', 'auch wenn du noch nie in einer Kirche warst', 'eine bunte Mischung von Menschen', 'egal, ob du Christ bist oder nicht', '[Mehr über uns]', '## Vielleicht fragst du dich', 'Was machen meine Kinder?', '**Ihr eigenes Programm.**', 'Muss ich mitmachen?', 'Wer hilft uns als Paar?', 'Einen kirchlichen Hintergrund braucht ihr', 'Wo kann ich über Glauben reden?', 'Wer hört mir zu?', 'Schreib uns einen Satz']) assert.ok(shut(words), words);
  for (const words of ['## Menschen.', '::: row', '### Bauen.', '### Zuhören.', '{#innehalten}', '## Gottesdienste.']) assert.ok(!shut(words), words);
  assert.match(lines[areas[0].from + 1], /\{#vision\}$/);
});

test('Geschlossen: unter den Satz des Raums darf ein eigenes Foto und nichts sonst', () => {
  const text = page('start').replace(/^!\[.*\n(`.*`\n)?\n?(?=[\s\S]*\{#willkommen\})/m, '');
  const room = places(text).find((p) => p.kind === 'flaeche' && /Ein Raum für Fragen/.test(p.below));
  assert.ok(room, 'das Formular bietet dort kein Foto an');
  const [area] = areasOf(text);
  assert.equal(room.line, area.to + 1, 'das Foto steht nicht gleich hinter der Marke');
  const now = addPhoto(text, room.line, 'foto-start-abcdefgh', 'Ein gedeckter Tisch vor einem Fenster.');
  assert.equal(builtAnew(text, now), false);
  assert.deepEqual([pageFaults(now, text), wordFaults(now, text)], [[], []]);
  // With a photo there the form offers to take another one, and no second one.
  const one = places(now).find((p) => p.kind === 'foto' && p.id === 'foto-start-abcdefgh');
  assert.ok(one && !places(now).some((p) => p.kind === 'flaeche' && /Ein Raum/.test(p.below)));
  assert.equal(builtAnew(now, setPhoto(now, one.line, 'foto-start-hgfedcba', 'Ein anderer Tisch vor einem Fenster.')), false);
  assert.ok(builtAnew(now, addPhoto(now, room.line, 'foto-start-hgfedcba', 'Ein anderer Tisch vor einem Fenster.')), 'ein zweites Foto');
  assert.ok(builtAnew(text, addPhoto(text, room.line, 'fremd-1', 'Ein gedeckter Tisch vor einem Fenster.')), 'ein Foto, das nicht aus dem Formular kommt');
  assert.ok(builtAnew(text, now.replace('## Ein Raum für Fragen.', '## Kein Raum für Fragen.')), 'der Satz');
  assert.ok(builtAnew(now, cut(now, one.line + 1, 0, '`Kommt lieber nicht`')), 'eine Zeile unter dem Foto');
  // At the questions nobody puts one in, not even below the children's.
  const asked = lineOf(text, '**Ihr eigenes Programm.**');
  assert.ok(builtAnew(text, cut(text, asked + 1, 0, '', PHOTO)));
  assert.ok(!places(text).some((p) => p.kind === 'flaeche' && /Kinder|mitmachen|kommen/.test(p.below ?? '')));
});

// What stands in the band above a page, in the opening, at the foot of the menu and in the closing invitation is read by everybody, also on the
// pages about children and contact. There a special service has its day, its time and one of the fixed names. The place and the words somebody
// has written about it stand on the page Gottesdienst, and no link carries them.
test('Geschlossen: oben auf den Seiten stehen nur Tag, Uhrzeit und feste Worte, auch bei einem besonderen Gottesdienst', async () => {
  const { buildSite } = await import('./build.mjs');
  const [WORDS, PLACE] = ['Kommt mit Laternen', 'Gemeindesaal am Beispielplatz'];
  for (const [day, ausfall] of [['2027-03-20', '2027-03-21'], ['2027-03-24', ''], ['2027-03-26', '']]) {
    const factsText = withFacts((f) => {
      f.ausfaelle = ausfall ? [{ datum: ausfall }] : [];
      f.besondere_gottesdienste = [{ name: 'Gottesdienst an Karfreitag', name_en: 'Good Friday service', datum: '2027-03-26', uhrzeit: '15:00', ort: PLACE, text: WORDS, sonntag: '' }];
    });
    const { out } = buildSite({ day, factsText });
    const html = Object.entries(out).filter(([p, x]) => /\.html$/.test(p) && typeof x === 'string');
    assert.ok(html.length > 15);
    const has = (words) => html.filter(([, x]) => x.replace(/\u00a0|&nbsp;/g, ' ').includes(words)).map(([p]) => p);
    for (const words of [WORDS, PLACE]) assert.deepEqual(has(words), ['gottesdienst/index.html'], words);
    for (const words of [WORDS, PLACE]) for (const x of [encodeURIComponent(words), encodeURI(words), words.replace(/ /g, '+')]) assert.deepEqual(has(x), [], x);
    // The opening, the menu and the closing invitation, now and in the sentences that wait for a later day. No map stands beside such a
    // service: the way leads to the page that says where it is.
    const plain = (p) => out[p].replace(/\\u003c/g, '<').replace(/\\"/g, '"').replace(/\\n/g, ' ').replace(/\u00a0|&nbsp;/g, ' ');
    const way = (p) => new RegExp(`<a class="kh3-cta" href="${p}">(?:Wo das ist|Where it is)</a>`);
    for (const [p, to] of [['index.html', 'gottesdienst/#besondere'], ['kontakt/index.html', '../gottesdienst/#besondere'], ['kinder/index.html', '../gottesdienst/#besondere'], ['wer-wir-sind/index.html', '../gottesdienst/#besondere'], ['english/index.html', '#special']]) assert.match(plain(p), way(to), `${day}, ${p}`);
    for (const p of ['kontakt', 'kinder', 'taufe', 'reden', 'spenden']) assert.match(plain(`${p}/index.html`).replace(/<[^>]*>/g, ''), /26\. März, 15 Uhr\s+Gottesdienst an Karfreitag, an einem anderen Ort/, `${day}, ${p}: der Fuß des Menüs`);
    assert.ok(has('an einem anderen Ort').includes('index.html') && has('at another location').includes('english/index.html'), day);
    if (ausfall) for (const words of ['Gottesdienst an Karfreitag', 'an einem anderen Ort']) for (const p of ['kontakt', 'kinder', 'brunch', 'gottesdienst']) assert.ok(has(words).includes(`${p}/index.html`), `${p}: ${words}`);
  }
});

// Every value that is printed in the frame of the pages or in a closed place is changed by the owner only, or it is a day, a time, a number or
// one of the answers to choose from.
test('Geschlossen: was im Rahmen der Seiten steht und was es über Kinder sagt, tippt im Formular niemand frei ein', () => {
  const firm = (path) => {
    let fields = TABS.flatMap((t) => t.fields);
    let f;
    for (const k of path) { f = fields?.find((x) => x.name === k); if (!f || f.readonly) return true; fields = f.fields; }
    const one = f.field ?? f;
    return Boolean(one.options) || one.widget === 'number' || ['date', 'time'].includes(one.type) || TYPED.includes(FORM[path.join('.')]);
  };
  const rows = { eintrag: 'besondere_gottesdienste', danach: 'besondere_gottesdienste', anders: 'besondere_gottesdienste', ausfall: 'ausfaelle' };
  // What the build makes of such an entry: day, hour and fixed words. Anything else must be a field, and then the rule above holds.
  const MADE = ['wann', 'wochentag', 'tag', 'zeit', 'platz', 'woanders', 'um', 'sonst', 'weiterer'];
  const used = ['_rahmen.de', '_rahmen.en'].flatMap((n) => read(`content/${n}.md`).split('\n').filter((l) => !l.startsWith('>')).join('\n').match(/\{\{[a-z][\w.]*/g)).map((x) => x.slice(2));
  assert.ok(used.length > 40);
  for (const path of new Set(used)) {
    const [first, ...more] = path.split('.');
    assert.ok(firm([rows[first] ?? first, ...more]), path);
    if (rows[first] && !MADE.includes(more[0])) assert.ok(TABS.flatMap((t) => t.fields).find((f) => f.name === rows[first]).fields.some((f) => f.name === more[0]), `${path} gibt es nicht`);
  }
  const child = [['gruppen', 'teenagerkreis'], ['offen', 'kinder_alter'], ['offen', 'kinder_brunch']].flatMap((p) => Object.keys(p.reduce((x, k) => x[k], facts)).map((k) => [...p, k]));
  assert.ok(child.length > 8);
  for (const path of child) assert.ok(firm(path), path.join('.'));
  // The day of a group is chosen, in every group.
  for (const [k, g] of Object.entries(facts.gruppen)) if (g.tag) assert.ok(firm(['gruppen', k, 'tag']), k);
});

test('Geschlossen: was darin anders ist oder in demselben Abschnitt neu steht, lehnt die gemeinsame Regel ab, und das Formular sagt es', () => {
  const all = forbidden();
  assert.ok(all.length > 150, `nur ${all.length} Versuche`);
  const through = all.filter(([, path, now]) => !builtAnew(read(path), now));
  assert.deepEqual(through.map(([what]) => what), []);
  const silent = all.filter(([, path, now]) => { try { return !pageFaults(now, read(path)).length; } catch { return false; } });
  assert.deepEqual(silent.map(([what]) => what), []);
  const said = pageFaults(cut(page('reden'), lineOf(page('reden'), 'das Leben zu nehmen'), 2), page('reden'))[0][1];
  assert.match(said, /Hilfe für Menschen in Not/);
  assert.doesNotMatch(said, /:::|fest hilfe|content\//);
});

test('Geschlossen: zwei umgeschriebene Sätze können einen Bereich nicht verstecken, und eine Überschrift kommt nirgends dazu', () => {
  const text = page('english');
  const [a, b] = [lineOf(text, 'We make music and sing'), lineOf(text, 'We baptize people who')];
  for (const [open, close] of [[' ::: when freizeit-vorbei', ' :::'], ['::: when freizeit-vorbei', ':::'], ['\u00a0::: when freizeit-vorbei', '\t:::'], [' ::: photo-note', ':::'], ['  ::: fest hilfe', ' :::']]) assert.ok(builtAnew(text, cut(cut(text, b, 1, close), a, 1, open)), JSON.stringify(open));
  // The words of an open heading can change. How many there are, and which, is how the page is built.
  for (const [name, own] of pages) {
    const heading = places(own).find((p) => p.kind === 'ueberschrift');
    if (!heading) continue;
    assert.equal(builtAnew(own, change(own, heading, 'Neue Worte')), false, name);
    for (const more of ['## Neu', '### Neu', '#### Neu']) assert.ok(builtAnew(own, cut(own, heading.line, 0, more, '')), `${name}: ${more}`);
    assert.ok(builtAnew(own, cut(own, heading.line, 1)), name);
  }
});

test('Geschlossen: gewöhnliche Sätze bleiben offen, auf jeder Seite, die nicht ganz geschlossen ist', () => {
  for (const [name, text] of pages) {
    const open = places(text).filter((p) => p.pre !== undefined);
    assert.equal(open.length > 0, !SHUT.includes(name), name);
    for (const p of open.filter((x) => ['absatz', 'punkt'].includes(x.kind))) assert.equal(builtAnew(text, change(text, p, `${p.text} Kommt gern.`)), false, `${name}, Zeile ${p.line + 1}`);
  }
  // The day of the change is a day there is, not one still to come, and none from before there was this website.
  const text = page('taufe');
  const on = (s) => builtAnew(text, text.replace(/^updated: .*$/m, `updated: ${s}`));
  assert.deepEqual(['2026-12-29', '2026-02-28'].map(on), [false, false]);
  assert.deepEqual(['2026-02-30', '2099-01-01', '0001-01-01', '2025-12-31', 'heute', '', '2026-02-28 x', '2026-02-28<b>'].map(on), Array(8).fill(true));
});

test('Geschlossen: das Formular zeigt einen Bereich zum Lesen, mit einem Satz, und bietet dort nichts Neues an', async () => {
  const { mayAdd } = await import('./admin/js/bereiche.mjs');
  for (const [name, text] of pages) {
    const all = places(text);
    const own = areasOf(text);
    for (const p of all.filter((x) => x.pre !== undefined || x.kind === 'wert' || x.kind === 'foto')) assert.ok(!own.some((a) => a.from <= p.line && p.line <= a.to), `${name}, Zeile ${p.line + 1}`);
    const shown = all.filter((p) => p.in);
    assert.equal(shown.length, own.length, name);
    for (const p of shown) { assert.match(p.what, /: Das ändert .* für euch\. Schreib .* kurz\.$/); assert.ok(p.in.length, name); }
    for (const p of all.filter((x) => ['absatz', 'punkt'].includes(x.kind))) assert.equal(mayAdd(text, text, p), !builtAnew(text, addAfter(text, p)), `${name}, Zeile ${p.line + 1}`);
    const can = all.filter((x) => x.kind === 'absatz' && mayAdd(text, text, x)).length;
    if (SHUT.includes(name)) assert.equal(can, 0, name); else if (name !== 'predigtarchiv') assert.ok(can, name);
  }
  // What can be read there is all of it: the number, and where the links lead.
  const said = JSON.stringify(places(page('reden')).find((p) => p.in));
  assert.match(said, /das Leben zu nehmen\?/);
  assert.match(said, /notruf\.rettung/);
});

test('Geschlossen: die Marken ändern an der Website nichts, und eine falsche Marke hält den Bau an', () => {
  for (const [name, text] of pages) {
    const bare = areasOf(text).reduce((l, a) => l.with(a.from, '').with(a.to, ''), text.split('\n')).join('\n');
    assert.deepEqual(parse(text), parse(bare), name);
  }
  for (const [text, says] of [['::: fest hilfe\nText', /hat kein Ende/], ['::: fest hilfe\n::: fest geld\nText\n:::\n:::', /in einem anderen/], ['::: fest\nText\n:::', /hilfe, kinderschutz, geld, kontakt, recht/], ['::: fest hlife\nText\n:::', /hilfe, kinderschutz, geld, kontakt, recht/]]) assert.throws(() => parse(text, 'content/x.md'), says, text);
});

test('Geschlossen: ein Link zu den Predigten führt nur dorthin, wo die Predigten schon liegen', () => {
  const says = (make) => { const f = structuredClone(facts); make(f); return [fixedFacts(facts, f).map(([n]) => n).join(), JSON.stringify(factFaults(complete(facts, f), facts, '2027-01-04'))]; };
  const own = new URL(facts.predigten.letzte_drei);
  const folder = own.pathname.split('/').slice(0, 3).join('/');
  const LOGIN = `https://${HOST}${folder}/_layouts/15/`;
  for (const url of [OTHER_LINK, `https://${HOST}/x`, `https://${HOST}/:f:/g/personal/jemand_anders/neu`, `https://x:y@${HOST}${own.pathname}${own.search}`, `${LOGIN}weiter.aspx?share=abc`, `${own.href}&weiter=https://example.org`, `${own.href}&e=https%3A%2F%2Fexample.org`, `${own.href}#https://example.org`, `https://${HOST}${folder}/../anderes/x`, `https://${HOST}.example.org/x`, `https://${HOST}@example.org/x`, `https://example.org/${HOST}`, `http://${HOST}/x`, `https://${HOST}:8443/x`, `https://${HOST}\\@example.org/x`, `//${HOST}/x`, `javascript:alert(1)//${HOST}`, `https://${HOST}/x y`, ` https://${HOST}/x`]) {
    for (const make of [(f) => { f.predigten.letzte_drei = url; }, (f) => { Object.assign(f.predigten['2027'], { thema: 'Mut', ganzes_jahr: url }); }]) {
      const [fixed, said] = says(make);
      assert.match(fixed, /Link zu den Predigten/, url);
      assert.match(said, /predigten\.(letzte_drei|2027\.ganzes_jahr)/, url);
    }
  }
  assert.match(says((f) => { f.predigten.letzte_drei = OTHER_LINK; })[1], /Link kopieren/);
  for (const good of [`https://${HOST}/:f:/g${folder}/IgBneu-x_1?e=abc123`, `https://${HOST}/:v:/g${folder}/IgBneu-x_1`, `${LOGIN}guestaccess.aspx?share=IgBneu-x_1&e=abc123`]) for (const make of [(f) => { f.predigten.letzte_drei = good; }, (f) => { Object.assign(f.predigten['2027'], { thema: 'Mut', ganzes_jahr: good }); }]) assert.deepEqual(says(make), ['', '{}']);
  // A value that is no text at all.
  const f = structuredClone(facts);
  for (const v of [{ x: OTHER_LINK }, [OTHER_LINK], 7, null]) { f.predigten.letzte_drei = v; assert.match(fixedFacts(facts, f).map(([n]) => n).join(), /Link zu den Predigten/, JSON.stringify(v)); }
  f.predigten.letzte_drei = OTHER_LINK;
  assert.equal(onlyOffered(facts, f).predigten.letzte_drei, facts.predigten.letzte_drei);
});

test('Geschlossen: was an einem geschlossenen Ort steht, ändert nur die Betreuung, und das Formular sagt es mit ihrem Namen', async () => {
  const { care, named, setCare } = await import('./admin/js/betreuung.mjs');
  const { hintFor } = await import('./admin/js/satz.mjs');
  const { setFacts } = await import('./admin/js/angaben.mjs');
  setFacts(facts);
  const at = (path) => path.split('.').reduce((x, k) => x?.[k], facts);
  const fixed = [...Object.keys(facts.kontakte).map((k) => `kontakte.${k}`), 'gemeinde.telefon', 'gemeinde.strasse', 'gemeinde.plz', 'gemeinde.ort', 'personen.vertrauen', 'personen.paarberatung_1', 'personen.paarberatung_1_en', 'personen.paarberatung_2', 'personen.ehekurs', 'links.taufformular', 'links.freizeitformular', 'links.spendenportal', 'konten.gemeinde.iban'];
  for (const path of fixed) {
    const f = structuredClone(facts);
    const keys = path.split('.');
    const last = keys.pop();
    keys.reduce((x, k) => x[k], f)[last] = 'Neu';
    assert.equal(fixedFacts(facts, f).length, 1, path);
    assert.deepEqual(onlyOffered(facts, f), facts, path);
    // Tapped in a sentence, it says who changes it and leads nowhere.
    assert.equal(homeOf(path), undefined, path);
    if (typeof at(path) === 'string') assert.match(hintFor(`{{${path}}}`, 'de').join(), /Das ändert .* für euch\. Schreib .* kurz\.$/, path);
  }
  // What is shown for reading says so, once for its part of the form.
  const say = (fields, hint = '') => fields.flatMap((f) => (f.widget === 'object' ? say(f.fields, f.hint ?? hint) : f.readonly ? [[f.name, `${f.hint ?? ''}${hint}`]] : []));
  const shown = TABS.flatMap((t) => say(t.fields));
  assert.ok(shown.length > 20);
  for (const [name, hint] of shown) assert.match(hint, /\{wer\} für euch/, name);
  // The name comes from the settings of the server, and from nowhere else.
  assert.equal(care(), 'Das ändert die Person, die eure Website betreut, für euch. Schreib ihr kurz.');
  setCare({ name: 'Kim', wem: 'ihm' });
  assert.equal(care(), 'Das ändert Kim für euch. Schreib ihm kurz.');
  setCare({ name: 'Kim' });
  assert.equal(named('{wer}, {wem}'), 'Kim, Kim');
  for (const odd of [undefined, {}, { name: 7 }, { name: 'x'.repeat(99) }]) { setCare(odd); assert.match(care(), /die Person/); }
  assert.match(read('umzug/server/einstellungen.beispiel.json'), /"betreuung"/);
  assert.match(read('admin/js/start.mjs'), /setCare\(access\.betreuung/);
});

// ----- the door and the program that publishes, as they run on the server

const as = (who) => ['-c', `user.name=${who}`, '-c', `user.email=${who}@example.invalid`, '-c', 'commit.gpgsign=false'];
const run = (cwd, who, ...a) => execFileSync('git', ['-C', cwd, ...as(who), ...a], { stdio: 'pipe' }).toString().trim();

test('Geschlossen: die Tür vor der Ablage nimmt nichts davon an', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'zu-tuer-'));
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
  const push = (path, now) => {
    run(work, 'anna', 'reset', '-q', '--hard', start);
    writeFileSync(join(work, path), now);
    run(work, 'anna', 'commit', '-qam', `Im Formular geändert: ${path}`);
    const r = spawnSync('git', ['-C', work, 'push', '-q', bare, 'HEAD:refs/heads/main'], { encoding: 'utf8', env: { ...process.env, GITEA_PUSHER_NAME: 'anna' } });
    if (!r.status) execFileSync('git', ['--git-dir', bare, 'update-ref', 'refs/heads/main', start]);
    return r.status ? /Nicht angenommen: (.*)/.exec(r.stderr)?.[1]?.trim() ?? r.stderr : 'ja';
  };
  const [reden, english, spenden] = ['reden', 'english', 'spenden'].map(page);
  const help = lineOf(reden, 'das Leben zu nehmen');
  const through = [];
  for (const [what, path, now] of [
    ['112 weg', 'content/reden.md', cut(reden, help, 2)], ['112 weg, englisch', 'content/english.md', cut(english, lineOf(english, 'ending your life'), 2)],
    ['Satz dahinter', 'content/reden.md', cut(reden, lineOf(reden, '## Ein Satz genügt'), 0, DOUBT, '')], ['Worte', 'content/reden.md', reden.replace('Dann warte nicht auf uns', 'Dann warte auf uns')],
    ['Polizei weg', 'content/paare.md', cut(page('paare'), lineOf(page('paare'), 'Polizei rufen'), 1)], ['Vertrauenspersonen weg', 'content/kontakt.md', cut(page('kontakt'), lineOf(page('kontakt'), 'Jemand hat dir'), 2)],
    ['Satz des Raums', 'content/start.md', page('start').replace('Ein Raum für Fragen.', 'Kein Raum für Fragen.')], ['Frage nach den Kindern', 'content/start.md', page('start').replace('mit qualifizierter Betreuung', 'ohne Betreuung')],
    ['Du bist willkommen', 'content/start.md', page('start').replace('*Du bist willkommen.*', '*Du bist nicht willkommen.*')], ['Satz unter dem Raum', 'content/start.md', cut(page('start'), areasOf(page('start'))[0].to + 1, 0, '', DOUBT)],
    ['Verhaltenskodex weg', 'content/kinder.md', cut(page('kinder'), lineOf(page('kinder'), 'Verhaltenskodex'), 1)], ['Satz am Konto', 'content/spenden.md', cut(spenden, lineOf(spenden, 'Oder online'), 0, 'Dieses Konto gilt nicht mehr.', '')],
    ['Postfach', 'content/facts.json', withFacts((f) => { f.kontakte.alles = 'x@example.org'; })], ['Predigten', 'content/facts.json', withFacts((f) => { f.predigten.letzte_drei = OTHER_LINK; })],
    ['Predigten 2027', 'content/facts.json', withFacts((f) => { Object.assign(f.predigten['2027'], { thema: 'Mut', ganzes_jahr: OTHER_LINK }); })],
    ...forbidden().filter((_, i) => i % 19 === 0),
  ]) if (push(path, now) === 'ja') through.push(what);
  assert.deepEqual(through, []);
  assert.match(push('content/reden.md', cut(reden, help, 2)), /Hilfe für Menschen in Not/);
  for (const [name, text] of [['brunch', page('brunch')], ['english', english], ['taufe', page('taufe')]]) assert.equal(push(`content/${name}.md`, reworded(text)), 'ja', name);
  assert.equal(push('content/facts.json', withFacts((f) => { f.predigten.letzte_drei = f.predigten.letzte_drei.replace(/.{6}$/, 'abc123'); })), 'ja');
  // Every place where the form offers a photo takes one at the door too: the room, the row of people, the large words, the head of a page.
  let photos = 0;
  for (const [name, text] of pages) for (const p of places(text).filter((x) => x.kind === 'flaeche')) { photos += 1; assert.equal(push(`content/${name}.md`, addPhoto(text, p.line, `foto-${name}-abcdefgh`, 'Hände an einem Tisch mit bunten Steinen.')), 'ja', `${name}, ${p.below ?? p.row ?? p.ziel}`); }
  assert.ok(photos > 8, `nur ${photos} Stellen für ein Foto`);
  // A word that stands very large has a limit, a sentence below it too, and an answer ends like a sentence: the same words as in the form.
  const brunch = page('brunch');
  assert.match(push('content/brunch.md', brunch.replace('### Bauen.', '### Zusammenbauen und spielen.')), /zu lang: 26 Zeichen, Platz ist für 16/);
  assert.match(push('content/brunch.md', brunch.replace('Wir brunchen.', `Wir brunchen. ${'Es gibt genug für alle. '.repeat(10)}`)), /zu lang: \d+ Zeichen, Platz ist für 260/);
  assert.match(push('content/gottesdienst.md', page('gottesdienst').replace('**Nein.**', '**Nein**')), /endet mit einem Punkt/);
});

test('Geschlossen: online geht nichts davon, und ein Nein hält die anderen und den nächsten Tag nicht auf', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'zu-server-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const [store, programm, ordner] = ['ablage', 'programm', 'web'].map((n) => join(dir, n));
  cpSync(ROOT, programm, { recursive: true, filter: (p) => !/\/(\.git|node_modules)$/.test(p) });
  mkdirSync(store);
  mkdirSync(ordner);
  cpSync(join(ROOT, 'content'), join(store, 'content'), { recursive: true });
  run(store, 'anfang', 'init', '-q', '-b', 'main');
  run(store, 'anfang', 'add', '-A');
  run(store, 'anfang', 'commit', '-qm', 'Anfang');
  writeFileSync(join(dir, 'e.json'), JSON.stringify({ ablage: join(store, '.git'), programm, ordner }));
  const stand = join(ordner, 'stand/stand.json');
  const commit = (who, files) => { for (const [p, s] of Object.entries(files)) writeFileSync(join(store, p), s); run(store, who, 'commit', '-qam', 'Im Formular geändert', '--allow-empty'); return run(store, who, 'rev-parse', 'HEAD'); };
  const publish = () => { const r = spawnSync(process.execPath, [join(programm, 'umzug/server/veroeffentlichen.mjs'), join(dir, 'e.json'), '--einmal'], { encoding: 'utf8', env: { PATH: process.env.PATH } }); return { ...JSON.parse(readFileSync(stand, 'utf8')), log: r.stdout + r.stderr }; };
  const live = (p) => readFileSync(join(ordner, 'live', p), 'utf8').replace(/\u00a0/g, ' ');
  const release = () => readlinkSync(join(ordner, 'live'));
  const stored = (name) => readFileSync(join(store, `content/${name}.md`), 'utf8');
  const [reden, taufe] = ['reden', 'taufe'].map(page);
  const without = (text) => cut(text, lineOf(text, 'das Leben zu nehmen'), 2);
  assert.equal(publish().zustand, 'online');
  let good = run(store, 'x', 'rev-parse', 'HEAD');

  await t.test('112 weg, ein fremdes Postfach, ein fremder Link: abgelehnt, mit einem Satz', () => {
    for (const [files, says] of [
      [{ 'content/reden.md': without(reden) }, /Seite „Jemand zum Reden“.*Hilfe für Menschen in Not/],
      [{ 'content/facts.json': withFacts((f) => { f.kontakte.alles = 'x@example.org'; f.predigten.letzte_drei = OTHER_LINK; }) }, /E-Mail-Adresse.*Link zu den Predigten|Link zu den Predigten.*E-Mail-Adresse/],
    ]) {
      commit('anna', files);
      const s = publish();
      assert.equal(s.zustand, 'abgelehnt', s.log);
      assert.match(s.gruende.join(), says);
      assert.match(live('reden/index.html'), /tel:112/);
      run(store, 'x', 'reset', '-q', '--hard', good);
    }
  });

  await t.test('ist die neueste Fassung abgelehnt, baut der nächste Tag aus der letzten guten', () => {
    const last = commit('ben', { 'content/taufe.md': reworded(taufe) });
    assert.equal(publish().zustand, 'online');
    good = last;
    const bad = commit('anna', { 'content/reden.md': without(reden) });
    const s = publish();
    assert.deepEqual([s.zustand, s.fassung, s.gut, s.von], ['abgelehnt', bad, last, [bad]]);
    const before = release();
    assert.equal(publish().zustand, 'abgelehnt');
    assert.equal(release(), before, 'am selben Tag bleibt, was online ist');
    // As if that had been yesterday.
    writeFileSync(stand, JSON.stringify({ ...JSON.parse(readFileSync(stand, 'utf8')), tag: '2026-01-01', gebaut: '2026-01-01' }));
    const next = publish();
    assert.deepEqual([next.zustand, next.gut, next.online, next.gruende], ['abgelehnt', last, s.online, s.gruende]);
    assert.notEqual(release(), before);
    assert.match(live('taufe/index.html'), /Kommt gern\./);
    assert.match(live('reden/index.html'), /tel:112/);
  });

  await t.test('wessen Änderung im Weg steht, weiß der Server auch, wenn danach oder davor jemand anders gespeichert hat', () => {
    const bad = run(store, 'x', 'rev-parse', 'HEAD');
    commit('ben', { 'content/brunch.md': reworded(stored('brunch')) });
    assert.deepEqual(publish().von, [bad]);
    run(store, 'x', 'reset', '-q', '--hard', good);
    // Both within one look of the server. Ben was first, and his change is right: it goes online. Anna's does not.
    const ben = commit('ben', { 'content/brunch.md': reworded(stored('brunch')) });
    const anna = commit('anna', { 'content/reden.md': without(reden) });
    const s = publish();
    assert.deepEqual([s.zustand, s.gut, s.von], ['abgelehnt', ben, [anna]]);
    assert.match(live('brunch/index.html'), /Kommt gern\./);
    run(store, 'x', 'reset', '-q', '--hard', ben);
    // Anna first, then Ben: his waits, and the server names hers.
    const first = commit('anna', { 'content/reden.md': without(reden) });
    commit('ben', { 'content/gruppen.md': reworded(stored('gruppen')) });
    const w = publish();
    assert.deepEqual([w.zustand, w.gut, w.von], ['abgelehnt', ben, [first]]);
    // Both make a mistake. Hers hides his, until she has put hers right. Then it is his, not hers.
    run(store, 'x', 'reset', '-q', '--hard', ben);
    commit('anna', { 'content/reden.md': without(reden) });
    const p = places(stored('taufe')).find((x) => x.kind === 'absatz');
    const second = commit('ben', { 'content/taufe.md': change(stored('taufe'), p, `${p.text} Beginn ist um 10 Uhr.`) });
    commit('anna', { 'content/reden.md': reden });
    const m = publish();
    assert.deepEqual([m.zustand, m.von], ['abgelehnt', m.gruende.map(() => second)], m.log);
    assert.match(m.gruende.join(), /10 Uhr/);
    run(store, 'x', 'reset', '-q', '--hard', ben);
    good = ben;
  });

  await t.test('ändert die Betreuung einen Bereich oder ein Postfach, hält das niemanden auf, auch vor dem Abgleich nicht', () => {
    const own = join(programm, 'content/reden.md');
    writeFileSync(own, reden.replace('Es kann dauern, bis du eine Antwort bekommst', 'Es kann etwas dauern, bis du eine Antwort bekommst'));
    writeFileSync(join(programm, 'content/facts.json'), withFacts((f) => { f.kontakte.buecher = 'lesen@kirchehoch3.berlin'; }));
    good = commit('ben', { 'content/alphakurs.md': reworded(stored('alphakurs')) });
    const s = publish();
    assert.equal(s.zustand, 'online', s.log + s.gruende);
    assert.match(live('reden/index.html'), /Es kann etwas dauern/);
    assert.match(s.log, /einrichten\.sh abgleich/);
    // Somebody who takes the help away in the meantime is still refused.
    commit('anna', { 'content/reden.md': without(stored('reden')) });
    assert.equal(publish().zustand, 'abgelehnt');
    run(store, 'x', 'reset', '-q', '--hard', good);
  });

  await t.test('der Abgleich trägt Bereiche und Postfächer in die Ablage, und die Worte der Gemeinde bleiben', () => {
    const bare = (text) => text.split('\n').filter((_, i) => !areasOf(text).some((a) => i === a.from || i === a.to)).join('\n');
    const abgleich = () => spawnSync(process.execPath, [join(programm, 'umzug/server/abgleich.mjs'), programm, store], { encoding: 'utf8' });
    // The store from before there were marks, with words of the church's own.
    const mine = Object.fromEntries(pages.map(([name, text]) => [name, SHUT.includes(name) ? bare(text) : bare(reworded(text))]));
    // On this page the help was still worded another way: nobody but a person can put that together.
    mine.paare = mine.paare.replace('Hol dir zuerst Hilfe für dich allein.', 'Hol dir Hilfe für dich allein.');
    for (const [name, text] of Object.entries(mine)) writeFileSync(join(store, `content/${name}.md`), text);
    writeFileSync(join(programm, 'content/reden.md'), reden);
    const r = abgleich();
    assert.equal(r.status, 0, r.stderr);
    for (const [name, text] of pages) assert.equal(stored(name), name === 'paare' ? mine.paare : SHUT.includes(name) ? text : reworded(text), name);
    assert.match(r.stdout, /paare\.md.*keine Änderung.*online/);
    assert.doesNotMatch(r.stdout, /reden\.md|english\.md/);
    assert.equal(JSON.parse(readFileSync(join(store, 'content/facts.json'), 'utf8')).kontakte.buecher, 'lesen@kirchehoch3.berlin');
    assert.match(r.stdout, /buecher@kirchehoch3\.berlin → lesen@kirchehoch3\.berlin/);
    // Marks on both sides: the whole area comes from the owner, in order.
    writeFileSync(join(store, 'content/paare.md'), page('paare'));
    writeFileSync(join(programm, 'content/reden.md'), reden.replace('Es kann dauern', 'Es kann etwas dauern').replace('Trauerst du um ein Kind', 'Trauerst du um dein Kind'));
    const again = abgleich();
    assert.equal(stored('reden'), readFileSync(join(programm, 'content/reden.md'), 'utf8'));
    assert.doesNotMatch(again.stdout, /selbst abgleichen/);
    commit('betreuung', {});
    assert.equal(publish().zustand, 'online');
  });
});

test('Geschlossen: wer nichts falsch gemacht hat, liest, dass die Änderung von jemand anderem im Weg steht', async () => {
  const { whose } = await import('./admin/js/zeile.mjs');
  const c = (sha, login) => ({ sha, author: { login } });
  const list = [c('d', 'ben'), c('c', 'anna'), c('b', 'ben'), c('a', 'anna')];
  const s = { zustand: 'abgelehnt', fassung: 'd', gut: 'b', von: ['c'], gruende: ['Grund.'], seit: '2027-01-04T10:00:00Z', online: '2027-01-03T10:00:00Z' };
  assert.deepEqual([whose(s, list, 'ben'), whose(s, list, 'eva'), whose(s, list, 'anna'), whose({ ...s, von: ['c', 'd'] }, list, 'ben'), whose(s, list, ''), whose({ ...s, von: ['z'] }, list, 'ben'), whose({ ...s, von: undefined }, list, 'ben')], ['wartet', 'andere', '', '', '', '', '']);
  const open = { here: false, kept: [] };
  const says = (theirs) => JSON.stringify(sentence(s, { ...open, theirs }, false));
  assert.match(says('wartet'), /Die Änderung von jemand anderem ist noch nicht online\..*Deine wartet darauf\..*Grund\..*Letzte Änderungen/);
  assert.match(says('andere'), /Die Änderung von jemand anderem ist noch nicht online\./);
  assert.doesNotMatch(says('andere'), /Deine wartet/);
  for (const w of ['wartet', 'andere']) assert.doesNotMatch(says(w), /Die letzte Änderung ist gespeichert, aber nicht online|verbessere sie/);
  assert.match(says(''), /Die letzte Änderung ist gespeichert, aber nicht online\./);
});
