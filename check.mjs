// Checks the finished website: node --test check.mjs
// Every test names what it protects. Nothing here needs the network or anything to install.
// What somebody can cause by changing a text or a fact is said in German, with what to do.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSite } from './build.mjs';
import { pictureOf } from './build/teilen.mjs';
import { BuildError } from './build/error.mjs';
import { FactsError, readFacts } from './build/facts.mjs';
import { addDays, changeDays } from './build/days.mjs';
import { formatDate, formatTime } from './build/render.mjs';
import { berlinTime } from './build/files.mjs';
import { byHand, grown, mobiles, outOfDate } from './build/regeln.mjs';
import { SERVICES } from './admin/js/felder.mjs';
import { all, decode, laterOf, noScripts, onDay, textOf, waiting } from './check-lesen.mjs';

// The server that publishes the church's changes checks the pages only. The form, the build and that server's own program were checked
// before they came there, on facts made up for it. Run on the facts of the day, such a check would refuse something that is right.
if (!process.env.NUR_SEITEN) for (const part of ['./check-angaben.mjs', './check-formular.mjs', './check-foto.mjs', './check-geschlossen.mjs', './check-notiz.mjs', './check-server.mjs', './check-tage.mjs']) await import(part);
const machine = process.env.NUR_SEITEN ? test.skip : test;

const ROOT = dirname(fileURLToPath(import.meta.url));
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const FACTS = read('content/facts.json');
const { facts } = readFacts(FACTS);
const DAY = /data-day="([\d-]+)"/.exec(read('index.html'))?.[1];
const site = JSON.parse(read('site.json'));
const now = buildSite({ day: DAY });
// The real website also has small pages that lead on from old addresses. They have a test of their own.
const redirects = JSON.parse(read('umzug/weiterleitungen.json'));
const leadsOn = new Set(redirects.map(([from]) => `${from.slice(1)}index.html`));
const pageFiles = Object.keys(now.out).filter((p) => p.endsWith('.html') && !leadsOn.has(p));
const pages = Object.fromEntries(pageFiles.map((p) => [p, read(p)]));
const each = (fn) => { for (const [file, html] of Object.entries(pages)) fn(file, html); };

const jsonLd = (html) => all(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g, html).map((m) => JSON.parse(m[1]));
const entries = (html) => jsonLd(html).flatMap((d) => d['@graph'] ?? [d]);
const sizeOf = (html) => gzipSync(html).length;

// The church changes facts.json whenever it likes. So the tests of the machinery run on a sample: facts.json as it is, but with
// entries that stay. Whatever a test below names as fixed text is set here, never taken for granted.
const SAMPLE_DAY = '2026-12-26';
const sample = (change = () => {}, from = FACTS) => {
  const f = JSON.parse(from);
  Object.assign(f.gemeinde, { strasse: 'Alte Allee 1', plz: '10115', telefon: '030 / 40 39 48 06' });
  for (const k of Object.keys(f.kontakte)) f.kontakte[k] = `${k}@example.org`;
  f.kontakte.alles = 'info@kirchehoch3.berlin';
  Object.assign(f.gottesdienst, { tag: 'sonntags', uhrzeit: '11:00' });
  Object.assign(f.links, { taufformular: 'https://example.org/taufe', instagram: 'https://example.org/bilder' });
  f.personen.pastor = 'Dr. Kim Beispiel';
  f.predigten['2024'].thema = 'Ein Thema';
  f.ausfaelle = [{ datum: '2026-12-27' }];
  Object.assign(f.brunch, { uhrzeit: '11:00', termine: ['2027-01-03', '2027-02-07', '2027-03-07', '2027-04-04'] });
  f.besondere_gottesdienste = [];
  Object.assign(f.gast, { text: 'Vier Tage zusammen wegfahren', seite: '/freizeit/', bis: '2027-05-09' });
  Object.assign(f.freizeit, { beginn: '2027-05-06', ende: '2027-05-09', fruehpreis_bis: '2027-03-31', spaeter_ab: '2027-04-01', bezahlt_bis: '2027-04-30', anreise_bis: '17:00', abreise_gegen: '12:00' });
  for (const g of Object.values(f.gruppen)) { if (g.von) g.von = '19:00'; if (g.bis) g.bis = '21:00'; if (g.termine) g.termine = []; }
  Object.assign(f.kurse.alpha, { beginn: '', uhrzeit: '', ort: '', wann: 'im Frühjahr 2027', wann_en: 'in spring 2027', wann_gilt_bis: '2027-05-31' });
  f.kurse.ehekurs.beginn = '';
  for (const o of Object.values(f.offen)) if (typeof o === 'object') Object.assign(o, { text: '' }, 'text_en' in o ? { text_en: '' } : {});
  change(f);
  return JSON.stringify(f, null, 2);
};

test('the finished files are what the build makes', () => {
  assert.ok(DAY, 'In index.html fehlt der Tag des Baus. Bau die Website: node build.mjs');
  for (const [p, text] of Object.entries(now.out)) {
    assert.ok(existsSync(join(ROOT, p)), `${p} fehlt. Bau die Website: node build.mjs`);
    assert.ok(read(p) === text, `${p} passt nicht zu den Texten und Angaben. Bau die Website: node build.mjs (fertige Seiten nie von Hand ändern)`);
  }
  for (const n of existsSync(join(ROOT, 'termine')) ? readdirSync(join(ROOT, 'termine')) : []) {
    assert.ok(`termine/${n}` in now.out, `termine/${n} ist von einem früheren Bau übrig. Bau die Website: node build.mjs`);
  }
  for (const n of ['sitemap.xml', 'llms.txt']) assert.ok(n in now.out || !existsSync(join(ROOT, n)), `${n} ist von einem früheren Bau übrig. Bau die Website: node build.mjs`);
});

test('every link inside the website leads somewhere, today and on every later day', () => {
  const ids = Object.fromEntries(Object.entries(pages).map(([f, h]) => [f, new Set(all(/\sid="([^"]+)"/g, h + waiting(h)).map((m) => m[1]))]));
  each((file, html) => {
    const base = file === '404.html' ? now.base : `${now.base}${file.replace(/index\.html$/, '')}`;
    for (const [, raw] of all(/\s(?:href|src|data-gsap)="([^"]*)"/g, noScripts(html) + waiting(html))) {
      const target = decode(raw);
      assert.ok(target && target !== '#', `${file}: Ein Link hat kein Ziel.`);
      if (/^(mailto:|tel:)/.test(target)) continue;
      const url = new URL(target, base);
      // The handout on protecting children lies on the server of the church only, not in this public folder.
      if (!url.href.startsWith(now.base) || url.href === facts.links.handout_kinderschutz) continue;
      const path = decodeURIComponent(url.pathname.slice(new URL(now.base).pathname.length));
      const found = path === '' || path.endsWith('/') ? `${path}index.html` : path;
      assert.ok(existsSync(join(ROOT, found)), `${file}: Der Link ${target} führt ins Leere. Diese Seite oder Datei gibt es nicht.`);
      if (url.hash && found.endsWith('.html')) {
        assert.ok(ids[found]?.has(decodeURIComponent(url.hash.slice(1))), `${file}: Der Link ${target} nennt eine Stelle, die es nicht gibt. Hinter der Überschrift muss {#${url.hash.slice(1)}} stehen.`);
      }
    }
  });
});

test('the point that matters in a photo is no number typed by hand, and nothing hides behind it', () => {
  const photo = '![Bunte Steine.](1587654780291-39c9404d746b-quer)';
  for (const cut of ['', '{Mitte 55 35, näher 1.1}', '{Mitte 40 70}', '{näher 1.3}']) assert.equal(byHand(`${photo}${cut}`), null, cut);
  for (const more of ['{030 40 39 48 07}', '{Mitte 55 35} 030 / 40 39 48 07', '{Mitte 55 35, näher 1.1} 11 Uhr']) assert.ok(byHand(`${photo}${more}`), more);
});

test('no fact is written by hand: times, dates, prices, addresses, numbers and links stand in facts.json only', () => {
  for (const n of readdirSync(join(ROOT, 'content')).filter((x) => x.endsWith('.md'))) {
    read(`content/${n}`).split('\n').forEach((line, i) => {
      if (line.startsWith('>') || /^updated: /.test(line)) return;
      // The address of the federation stands once, in the Impressum, and belongs to nobody else.
      if (n === 'impressum.md' && line === '58452 Witten') return;
      assert.ok(!byHand(line), `content/${n}, Zeile ${i + 1}: „${byHand(line)?.words}“ gehört in facts.json, nicht in den Text. Hier steht dann der Platzhalter, zum Beispiel {{gottesdienst.uhrzeit}} (README, Teil 1, „Regeln für Texte“).`);
    });
  }
});

machine('no fact stands in the program itself', () => {
  const values = [facts.gemeinde.strasse, facts.gemeinde.telefon, facts.gemeinde.telefon_link, facts.gemeinde.plz, facts.konten.gemeinde.iban, ...Object.values(facts.kontakte)];
  for (const n of ['build.mjs', ...readdirSync(join(ROOT, 'build')).map((x) => `build/${x}`), 'js/site.js', 'js/scroll.js', 'js/today.js']) {
    for (const v of values) assert.ok(!read(n).includes(v), `${n}: "${v}" belongs into facts.json`);
  }
});

machine('a changed fact changes everywhere, also in the structured data and the calendar files', () => {
  const changed = buildSite({ day: SAMPLE_DAY, factsText: sample((f) => {
    // These three are all there is to change: the link to the map and the number with +49 follow from them.
    Object.assign(f.gemeinde, { strasse: 'Beispielweg 7', plz: '10999', telefon: '030 / 1 23 45' });
    f.kontakte.alles = 'beispiel@example.org';
    f.gottesdienst.uhrzeit = f.brunch.uhrzeit = '09:30';
    f.brunch.termine[1] = '2027-06-06';
  }) }).out;
  const today = [facts.gemeinde.strasse, facts.gemeinde.telefon, facts.gemeinde.telefon_link, facts.kontakte.alles];
  for (const [p, text] of Object.entries(changed)) {
    const plain = text.replace(/\u00a0/g, ' ').replace(/<wbr[^>]*>/g, '');
    // The Sunday that is no brunch any more is a Sunday still, with a file for the calendar of its own.
    const sunday = p === 'termine/2027-02-07.ics';
    if (sunday) assert.match(text, /SUMMARY:Gottesdienst\r\n/);
    for (const old of ['11 Uhr', '11 am', 'T11:00', 'T110000', 'Alte Allee', 'Alte%20Allee', '40 39 48', '40394806', '7. Februar 2027', '20270207', ...today]) {
      assert.ok(!plain.includes(old) || (sunday && old === '20270207'), `${p} still says "${old}" after facts.json was changed`);
    }
  }
  assert.match(changed['kontakt/index.html'], /query=Beispielweg%207%2C%2010999%20Berlin"/);
  assert.match(changed['kontakt/index.html'], /href="tel:\+493012345"/);
  assert.match(textOf(changed['english/index.html']), /\+49 30 1 23 45/);
  assert.match(changed['termine/brunch.ics'], /TZID=Europe\/Berlin:20270606T093000/);
  assert.match(changed['brunch/index.html'], /2027-06-06T09:30:00\+02:00/);
});

// A calendar file breaks its long lines and puts a stroke before a comma, so the street before a postcode is found only when it is read as a calendar reads it.
const plainIcs = (s) => s.replace(/\r\n /g, '').replace(/\\([,;\\])/g, '$1');

// Mobile numbers in every way people write them, but for those the church has released for the public.
test('old addresses, old times and private numbers appear nowhere', () => {
  for (const n of ['0151 23456789', '0151/23456789', '0151-234 567 89', '0 151 2345678', '(0151) 23 45 67 89', '+49 151 23456789', '+49 (0)151 2345678', '0049 151 23456789', '+49151\u00a023456789']) {
    assert.equal(mobiles(`Ruf an: ${n}.`).length, 1, `${n} should be found`);
    assert.equal(mobiles(`Ruf an: ${n}.`, 'Vertrauensperson: 0151 2345678 oder 0151 23456789').length, 0, `${n} is released`);
  }
  assert.equal(mobiles('030 / 40 39 48 06, DE51 4526 0475 0011 9837 00, 0800 111 0 111').length, 0);
  const released = `${facts.offen.vertrauen_telefon.text} ${facts.offen.vertrauen_telefon.text_en}`;
  for (const [p, text] of Object.entries(now.out)) {
    const s = p.endsWith('.html') ? textOf(text) + textOf(waiting(text)) + JSON.stringify(jsonLd(text)) + all(/(href|src|content)="([^"]*)"/g, text).map((m) => m[2]).join(' ') : p.endsWith('.ics') ? plainIcs(text) : text;
    assert.ok(!outOfDate(s), `${p}: „${outOfDate(s)}“ ist eine alte Adresse oder Uhrzeit und stimmt nicht mehr.`);
    assert.deepEqual(mobiles(s, released), [], `${p}: Hier steht eine Handynummer, die nicht freigegeben ist. Freigeben könnt ihr sie in facts.json bei offen, vertrauen_telefon.`);
  }
  assert.deepEqual(mobiles(FACTS, released), [], 'content/facts.json: Hier steht eine Handynummer, die nicht freigegeben ist. Diese Datei ist öffentlich.');
});

// What must not be online: notes of facts.json, and helplines the church has not released. Numbers are compared by their digits,
// because a link holds them without the spaces of the sentence around it.
const HELPLINE = /\b0800[ \d]{6,}\d|\b116 ?\d{3}\b/g;
function leaks(out, raw) {
  const found = [];
  const released = Object.values(readFacts(raw).facts.offen).flatMap((o) => [o.text, o.text_en]).filter(Boolean);
  const free = new Set(all(HELPLINE, released.join('\n')).map(([n]) => n.replace(/ /g, '')));
  const online = Object.values(out).join('\n').replace(/\u00a0/g, ' ');
  const walk = (o, note) => {
    for (const [k, v] of Object.entries(o)) {
      const n = note || k.startsWith('_') || k === 'wo';
      if (typeof v === 'object' && v) walk(v, n);
      // What the form offers to choose from is named in the notes as well. On the website it is what the church has chosen.
      else if (n && typeof v === 'string' && v.length > 25 && !Object.hasOwn(SERVICES, v) && !released.includes(v) && online.includes(v)) found.push(`a note reached the website: ${v.slice(0, 60)}`);
    }
  };
  walk(JSON.parse(raw));
  for (const [n] of all(HELPLINE, online)) if (!free.has(n.replace(/ /g, ''))) found.push(`die Hilfe-Nummer ${n} steht auf der Website, aber die Gemeinde hat sie bei "offen" nicht freigegeben`);
  return [...new Set(found)];
}
// facts.json on the day the church has said yes to every proposal and answered every other question under "offen".
const allReleased = () => sample((f) => {
  for (const o of Object.values(f.offen)) {
    if (typeof o === 'object') Object.assign(o, { text: o._vorschlag ?? 'So ist es bei uns.' }, 'text_en' in o ? { text_en: o._vorschlag_en ?? 'This is how we do it.' } : {});
  }
  Object.assign(f.offen.vertrauen_telefon, { text: 'Oder ruf an: 030 / 1 23 45 67', text_en: 'Or call us: 030 / 1 23 45 67' });
});

test('notes, examples and proposals of facts.json stay out of the website, also after the church has released the helplines', () => {
  assert.deepEqual(leaks(now.out, FACTS), []);
  if (process.env.NUR_SEITEN) return;
  const raw = allReleased();
  const { out } = buildSite({ day: SAMPLE_DAY, factsText: raw });
  assert.deepEqual(leaks(out, raw), [], 'released helplines are no fault');
  assert.equal(leaks(out, sample()).length > 4, true, 'the same pages without the yes of the church are');
  assert.match(leaks({ a: 'Ruf an: 116\u00a0123' }, raw.replace(/116 123/g, '116 124')).join(), /116 123/);
  assert.match(leaks({ a: JSON.parse(FACTS)._lies_mich[0] }, FACTS).join(), /a note/);
});

// "Gottesdienst zur Allianz-Gebetswoche" stands in the notes of facts.json too, as one of the names to choose from. A church that chose it was refused.
machine('every name the form offers for a special service can be chosen', () => {
  const names = Object.entries(SERVICES);
  assert.ok(names.length > 20);
  // All of them at once, one a week.
  const raw = sample((f) => { f._namen = names.map(([n]) => n); f.ausfaelle = []; f.besondere_gottesdienste = names.map(([name, name_en], i) => ({ name, name_en, datum: addDays('2027-01-06', 7 * i), uhrzeit: '19:00', ort: '', text: '' })); });
  const { out } = buildSite({ day: '2026-12-30', factsText: raw, ahead: false });
  for (const [name] of names) assert.ok(textOf(out['gottesdienst/index.html']).includes(` ${name} `), name);
  assert.deepEqual(leaks(out, raw), []);
});

test('every page has a title and a description of its own, in a length that is shown', () => {
  const seen = new Map();
  each((file, html) => {
    const title = decode(/<title>([^<]*)<\/title>/.exec(html)?.[1] ?? '');
    const about = decode(/<meta name="description" content="([^"]*)"/.exec(html)?.[1] ?? '');
    assert.ok(title.length >= 15 && title.length <= 80, `${file}: Der Titel hat ${title.length} Zeichen, gut sind 15 bis 80. Er steht oben in der Datei bei title.`);
    assert.ok(about.length >= 50 && about.length <= 200, `${file}: Die Beschreibung hat ${about.length} Zeichen, gut sind 50 bis 200. Sie steht oben in der Datei bei description.`);
    for (const s of [title, about]) {
      assert.ok(!/[{}[\]]|undefined|null/.test(s), `${file}: "${s}"`);
      assert.ok(!seen.has(s), `${file} und ${seen.get(s)} haben denselben Titel oder dieselbe Beschreibung: „${s}“`);
      seen.set(s, file);
    }
  });
});

// In a chat the title of the draft looked like that of the real website, and nobody opens a page to find out.
machine('the title in a forwarded link says that this is a draft, as long as it is one', () => {
  for (const live of [false, true]) {
    const { out, draft } = buildSite({ day: DAY, live, ahead: false });
    assert.equal(draft, !live);
    for (const [p, html] of Object.entries(out)) if (p.endsWith('.html') && html.includes('og:title')) assert.equal(/property="og:title" content="Entwurf: /.test(html), draft, p);
  }
});

test('the menu leads to the Impressum, and the way to the church starts wherever somebody is', () => {
  each((file, html) => {
    const sheet = /<dialog[\s\S]*?<\/dialog>/.exec(html)[0];
    if (file !== '404.html') assert.match(sheet, /href="[^"]*impressum\/"/, file);
    for (const [, href] of all(/href="(https:\/\/www\.google\.com\/maps\/[^"]*)"[^>]*>(?=Route|Directions|Open route)/g, noScripts(html))) assert.match(href, /\/maps\/dir\/\?api=1&amp;destination=[^&]+&amp;travelmode=transit$/, file);
  });
});

test('without a photo the question of a page stands directly above its answer, after the hour and the place', () => {
  let seen = 0;
  each((file, html) => {
    const facts = /<div class="facts asks">([\s\S]*?)<\/div>\n?<div class="words">/.exec(noScripts(html))?.[1];
    if (!facts) return;
    seen += 1;
    const parts = facts.split(/<div class="fact">/)[1].split(/<\/div>/);
    assert.ok(!textOf(parts[0]).includes('?') && textOf(parts.slice(1).join('')).trim().endsWith('?'), `${file}: ${textOf(facts)}`);
  });
  assert.ok(seen > 3 || process.env.NUR_SEITEN, `nur ${seen} Seiten`);
});

test('the skeleton of every page is right: language, one h1, no skipped heading, ids once, no leftovers', () => {
  each((file, html) => {
    const body = noScripts(html);
    assert.match(html, file.startsWith('english/') ? /<html lang="en"/ : /<html lang="de"/, file);
    const levels = all(/<h([1-6])[\s>]/g, body).map((m) => Number(m[1]));
    assert.equal(levels.filter((l) => l === 1).length, 1, `${file}: Eine Seite hat genau eine Überschrift mit #.`);
    levels.reduce((a, b) => { assert.ok(b <= a + 1, `${file}: Auf eine Überschrift mit ${'#'.repeat(a)} folgt eine mit ${'#'.repeat(b)}. Dazwischen fehlt eine Stufe.`); return b; }, 0);
    const ids = all(/\sid="([^"]+)"/g, body).map((m) => m[1]);
    assert.equal(new Set(ids).size, ids.length, `${file}: Eine Adresse {#…} steht zweimal auf der Seite: ${ids.filter((x, i) => ids.indexOf(x) !== i)}`);
    for (const s of [textOf(html), textOf(waiting(html))]) assert.ok(!/\{\{|\}\}|:::|\]\(|undefined|NaN|\[object| \*\*?\w|``| #+ \w/.test(s), `${file}: Hier steht ein Zeichen der Schreibweise im fertigen Text: ${/.{30}(\{\{|\}\}|:::|\]\(|undefined|NaN|\[object| \*\*?\w|``| #+ \w).{20}/.exec(s)?.[0]}`);
    for (const t of ['main', 'header', 'footer', 'dialog']) assert.equal(all(new RegExp(`<${t}[\\s>]`, 'g'), body).length, 1, `${file}: <${t}>`);
  });
});

test('no two words are grown together for whoever reads only the text', () => {
  each((file, html) => {
    for (const part of [noScripts(html), waiting(html)]) {
      const spot = grown(decode(part.replace(/^[\s\S]*<body/, '<body').replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, '')));
      assert.ok(spot === undefined, `${file}: Hier sind zwei Worte zusammengewachsen, meist fehlt ein Leerzeichen: "${spot}"`);
    }
  });
});

// Reader views and the fetch tools of assistants look for one block with sentences and throw the rest away: lists of links, boxes with a
// number. The wrapper makes the whole page that block, and the facts a page exists for stand in a sentence of it.
function unsaid(html, facts, day) {
  const { gemeinde: g, gottesdienst: s, kontakte: k, personen: p, freizeit: z } = facts;
  const [time, timeEn] = ['de', 'en'].map((lang) => formatTime(s.uhrzeit, lang));
  const needs = {
    'index.html': [time, g.strasse, g.telefon, k.alles], 'gottesdienst/index.html': [time, g.strasse],
    'brunch/index.html': [formatTime(facts.brunch.uhrzeit, 'de'), g.strasse], 'kinder/index.html': [time, g.strasse], 'kontakt/index.html': [time, g.strasse],
    'english/index.html': [timeEn, g.strasse, k.alles, k.kinderschutz], 'reden/index.html': [k.alles], 'paare/index.html': [p.paarberatung_1, p.paarberatung_2],
    'taufe/index.html': [k.leitung], 'alphakurs/index.html': [k.alles, k.alpha], 'kinder-schuetzen/index.html': [k.kinderschutz], 'gruppen/index.html': [k.gruppen],
    ...(day <= z.ende ? { 'freizeit/index.html': [formatDate(z.ende, 'de'), z.haus, 'Euro'] } : {}),
  };
  const faults = [];
  for (const [file, h] of Object.entries(html)) {
    if (!/<main id="inhalt">\n<article class="article content">[\s\S]*<\/article>\n<\/main>/.test(h)) faults.push(`${file}: the wrapper around the page is missing`);
    const sentences = all(/<p(?![^>]*class="(?:kh3-go|kh3-fact|kh3-label))[^>]*>([\s\S]*?)<\/p>/g, h.slice(h.indexOf('<main'), h.indexOf('</main>'))).map((m) => textOf(m[1]).replace(/@ /g, '@')).filter((x) => x.length > 60).join('\n');
    for (const x of needs[file] ?? []) if (!sentences.includes(x.replace(/\u00a0/g, ' '))) faults.push(`${file}: "${x}" steht dort in keinem ganzen Satz mehr. Manche Programme lesen nur die Sätze einer Seite vor. Nenn es darum einmal in einem Satz, nicht nur in einer Liste oder einem Kasten.`);
  }
  return faults;
}

test('whoever keeps only the running text of a page still gets its answer, also when the church has answered every open question', () => {
  assert.deepEqual(unsaid(pages, facts, DAY), []);
  if (process.env.NUR_SEITEN) return;
  const raw = allReleased();
  const { out } = buildSite({ day: SAMPLE_DAY, factsText: raw });
  assert.deepEqual(unsaid(Object.fromEntries(pageFiles.map((p) => [p, out[p]])), readFacts(raw).facts, SAMPLE_DAY), []);
});

test('the numbers of helplines can be called with one touch, as soon as the church has released them', () => {
  for (const [file, html] of Object.entries(pages)) if (/tel:11[02]"/.test(html)) assert.match(html, /<p class="kh3-go"><a href="tel:11[02]">[^<]*11[02]<\/a>/, `${file}: the emergency number needs a line of its own`);
  if (process.env.NUR_SEITEN) return;
  const { out } = buildSite({ day: SAMPLE_DAY, factsText: allReleased() });
  const expected = { 'reden/index.html': ['08001110111', '08001110222', '116123'], 'paare/index.html': ['116016', '08001239900'], 'kinder-schuetzen/index.html': ['08002255530', '116111', '0301234567'] };
  expected['english/index.html'] = Object.values(expected).flat();
  for (const [file, numbers] of Object.entries(expected)) {
    for (const n of numbers) assert.match(out[file], new RegExp(`${n === '0301234567' ? '' : '<p class="kh3-go">'}<a class="tel" href="tel:${n}">[\\d /]+</a>`), `${file}: ${n}`);
  }
});

test('the words of the church itself stay as they are', () => {
  const agreed = {
    'english.md': ['298919c0d177'],
    'kinder-schuetzen.md': ['0735a708b9f5', '96a431dc333b', '863463242052'],
    'wer-wir-sind.md': ['869f32acb316', '4a5f217992ca'],
  };
  for (const [n, sums] of Object.entries(agreed)) {
    const found = all(/^::: verbatim\n([\s\S]*?)\n:::$/gm, read(`content/${n}`)).map((m) => createHash('sha256').update(m[1].trim()).digest('hex').slice(0, 12));
    assert.deepEqual(found, sums, `content/${n}: ein Text der Gemeinde (::: verbatim) ist geändert. War das ein Versehen, dann nimm die Änderung zurück. Ist die Änderung gewollt, trag die neue Prüfsumme in check.mjs ein: ${found.join(', ')}`);
  }
  for (const n of readdirSync(join(ROOT, 'content')).filter((x) => x.endsWith('.md'))) assert.equal(/^::: verbatim$/m.test(read(`content/${n}`)), n in agreed, n);
});

// Each page people send each other has its own picture, made of its own words (build/teilen.mjs, vorschau.mjs).
const pictureIn = (html) => { const [, path] = /<meta property="og:image" content="https?:\/\/[^"]*?\/(images\/[^"]+)">/.exec(html) ?? []; return { path, about: decode(/<meta property="og:image:alt" content="([^"]*)">/.exec(html)?.[1] ?? '') }; };
test('every page is forwarded with a picture that is there, small enough and described as it is', () => {
  const words = Object.fromEntries(now.shares.map((s) => [pictureOf(s.name), s]));
  each((file, html) => {
    const { path, about } = pictureIn(html);
    assert.ok(words[path] && existsSync(join(ROOT, path)), `${file}: ${path}`);
    const jpg = readFileSync(join(ROOT, path));
    assert.ok(jpg.length < 100000, `${path}: ${jpg.length} Bytes, WhatsApp lässt so schwere Bilder weg`);
    let at = 2;
    while (jpg[at + 1] < 0xc0 || jpg[at + 1] > 0xc2) at += 2 + jpg.readUInt16BE(at + 2);
    assert.deepEqual([jpg.readUInt16BE(at + 7), jpg.readUInt16BE(at + 5)], [1200, 630], path);
    // What is said about it are the words on it, in the order in which they stand there.
    const { words: said, facts: under } = words[path];
    assert.ok(about.includes(said) && about.indexOf(said) < about.indexOf('Kirchehoch3') && about.indexOf('Kirchehoch3') < about.indexOf(under.join(', ')) && !/[{}*]/.test(about), `${file}: ${about}`);
    assert.ok(!/20\d\d|\d\. (Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)/.test(about), `${file}: ein Datum auf dem Bild wird alt: ${about}`);
  });
});
machine('each of the six main pages has a picture of its own that shows what the page says', () => {
  assert.deepEqual(now.shares.map((s) => s.name).sort(), ['brunch', 'english', 'gottesdienst', 'kinder', 'reden', 'start']);
  const old = now.shares.filter((s) => !s.fits).map((s) => s.name);
  assert.deepEqual(old, [], `Worte, Licht oder Schrift haben sich geändert, und diese Vorschaubilder zeigen noch die alten: ${old.join(', ')}. Mach neue: node vorschau.mjs`);
  for (const s of now.shares) assert.equal(pictureIn(pages[s.name === 'start' ? 'index.html' : `${s.name}/index.html`]).path, pictureOf(s.name));
  // The light belongs to an invitation. A page for a hard moment has none, and so has its picture.
  assert.deepEqual(now.shares.filter((s) => !s.light).map((s) => s.name), ['reden']);
  // No photo, and nothing on it that a stranger could take for one of the church.
  for (const s of now.shares) assert.ok(!/<img|<picture|url\([^)]*\.(jpg|avif|png)/.test(s.html), s.name);
  // When a fact on it changes, the old picture is no longer shown: the page goes with the one of the start page, which holds no fact.
  const later = JSON.parse(FACTS); later.gottesdienst.uhrzeit = '10:00';
  const { out } = buildSite({ day: DAY, factsText: JSON.stringify(later) });
  assert.deepEqual(['index.html', 'gottesdienst/index.html', 'kinder/index.html', 'english/index.html', 'reden/index.html', 'brunch/index.html'].map((p) => pictureIn(out[p]).path), ['images/vorschau.jpg', 'images/vorschau.jpg', 'images/vorschau.jpg', 'images/vorschau.jpg', 'images/vorschau-reden.jpg', 'images/vorschau-brunch.jpg']);
  assert.ok(pictureIn(out['gottesdienst/index.html']).about.includes('Glaube. Liebe. Hoffnung.'));
});

test('the structured data is valid and says what facts.json says', () => {
  const allowed = { 'index.html': ['Organization', 'Church', 'WebSite'], 'brunch/index.html': ['Event'], 'gottesdienst/index.html': ['Event'], 'freizeit/index.html': ['Event'] };
  each((file, html) => {
    for (const e of entries(html)) {
      assert.ok(allowed[file]?.includes(e['@type']), `${file}: ${e['@type']} does not belong here`);
      assert.ok(e.name && !/lego/i.test(e.name), `${file}: name of ${e['@type']}`);
      if (e['@type'] !== 'Event') continue;
      assert.ok(e.location?.name && e.location?.address && e.organizer?.name, `${file}: an event needs place and organizer`);
      assert.ok(!e.offers, `${file}: no source says what it costs to get in`);
      assert.match(e.startDate, /^\d{4}-\d\d-\d\d(T\d\d:\d\d:00\+0[12]:00)?$/);
    }
    for (const d of jsonLd(html)) assert.equal(d['@context'], 'https://schema.org');
  });
  const [org, church, web] = entries(pages['index.html']);
  assert.deepEqual([org['@type'], church['@type'], web['@type']], ['Organization', 'Church', 'WebSite']);
  for (const o of [org, church]) {
    assert.equal(o.address.streetAddress, facts.gemeinde.strasse);
    assert.equal(o.address.postalCode, facts.gemeinde.plz);
    assert.equal(o.telephone, facts.gemeinde.telefon_link);
  }
  const events = entries(pages['brunch/index.html']).map((e) => e.startDate);
  assert.deepEqual(events, facts.brunch.termine.filter((d) => d >= DAY).map((d) => berlinTime(d, facts.brunch.uhrzeit)));
  assert.equal(berlinTime('2027-03-27', '11:00'), '2027-03-27T11:00:00+01:00');
  assert.equal(berlinTime('2027-04-04', '11:00'), '2027-04-04T11:00:00+02:00');
});

test('nothing is loaded from another server, and nothing is stored on the device', () => {
  each((file, html) => {
    const loaded = [...all(/<(?:img|script|source|iframe|video|audio|embed|object)\b[^>]*?\s(?:src|srcset|data)="([^"]*)"/g, html), ...all(/<link\b(?![^>]*rel="(?:canonical|alternate)")[^>]*href="([^"]*)"/g, html)].map((m) => m[1]);
    assert.ok(loaded.length > 3);
    for (const u of loaded) assert.ok(!/(^|\s)(https?:)?\/\//.test(u), `${file} loads ${u}`);
    for (const [, u] of all(/url\((["']?[^)]{0,40})/g, html)) assert.ok(!/^["']?(https?:)?\/\//.test(u), `${file}: style loads ${u}`);
    assert.ok(!/<iframe|@import|<form/.test(html), `${file}: iframe, import or form`);
  });
  for (const n of ['js/site.js', 'js/scroll.js', 'js/today.js']) {
    assert.ok(!/localStorage|sessionStorage|document\.cookie|indexedDB|https?:|fetch\(|sendBeacon/.test(read(n)), n);
  }
});

// Safari cuts a light off at the edge of its box all the same; Chromium does not, so no picture from there shows it. A letter may reach over by a hair (em).
test('no light reaches out of its box by a clip-path', () => {
  for (const n of readdirSync(join(ROOT, 'css'))) for (const [, value] of all(/clip-path:([^;}]+)/g, read(`css/${n}`))) assert.doesNotMatch(value, /inset\((?:[^)]*\s)?(?:calc\(\s*-|-[\d.]+(?:px|v\w+|%|rem))/, `css/${n}: clip-path:${value}`);
});

test('a long word in the headline of the start page becomes smaller instead of running off the screen', () => {
  // Measured in a browser (check-fenster.mjs). Here only that both halves are still there: the headline is as wide as the screen, and the
  // script looks at it, line by line, and may make it smaller.
  const css = readdirSync(join(ROOT, 'css')).map((n) => read(`css/${n}`)).join('\n');
  assert.match(css, /\.kh3-opening h1\{position:absolute;[^}]*inset-inline:var\(--side\);[^}]*white-space:nowrap\}/);
  assert.match(css, /\.kh3-opening h1 \.line\{display:block\}/);
  assert.match(read('js/site.js'), /const large = '[^']*\.kh3-opening h1/);
  assert.match(read('js/site.js'), /const shrinks = 'h1, /);
  assert.match(read('js/site.js'), /heads = \[\.\.\.document\.querySelectorAll\(large\)\]/);
  assert.match(read('index.html'), /<h1><span class="line"><span>/);
});

test('every picture exists, has a description, a size and a fallback, and every face of type its licence', () => {
  each((file, html) => {
    for (const [tag] of all(/<img\b[^>]*>/g, html + waiting(html))) {
      const alt = /\salt="([^"]*)"/.exec(tag)?.[1] ?? '';
      assert.ok(alt.length > 15 && !/unsplash|\d{8}|\.(jpg|avif)/i.test(alt), `${file}: Einem Foto fehlt die Beschreibung. Sie steht im Text in eckigen Klammern hinter dem Ausrufezeichen. ${tag}`);
      assert.ok(/\swidth="\d+"/.test(tag) && /\sheight="\d+"/.test(tag), `${file}: size missing in ${tag}`);
    }
    for (const [, set] of all(/srcset="([^"]*)"/g, html)) {
      for (const one of set.split(', ')) assert.ok(existsSync(join(ROOT, dirname(file), one.split(' ')[0])), `${file}: Die Bilddatei ${one} fehlt im Ordner images.`);
    }
  });
  for (const n of ['OFL-Inter.txt', 'OFL-Playfair-Display.txt']) assert.ok(existsSync(join(ROOT, 'fonts', n)), n);
});

// The photos of the draft do not show the church, and each page that has one says so. images/beispielbilder.json knows them by their
// content, because an own photo may be saved under the old name. A photo is three files, and browsers show the AVIF: as long as one
// of the three is still the old one, somebody still sees the example.
const examples = JSON.parse(read('images/beispielbilder.json')).bilder;
const isExample = (file) => examples[file] === createHash('sha256').update(readFileSync(join(ROOT, 'images', file))).digest('hex').slice(0, 12);
const photosOf = (html) => all(/<picture>[\s\S]*?<\/picture>/g, html).map(([p]) => [...new Set(all(/images\/([\w.-]+\.(?:avif|jpg))/g, p).map((m) => m[1]))]);
// resting: files of pages whose text has such a photo, whether it is shown on this day or not. When no brunch is left in the calendar, the start page
// shows the other Sunday, and the photo of the brunch waits for the next one. It is named in the Impressum all the same.
function photoFaults(html, isOne, resting = []) {
  const faults = [];
  const credit = all(/[^.]*Unsplash/g, textOf(html['impressum/index.html'])).join();
  for (const [file, h] of Object.entries(html)) {
    if (file === 'impressum/index.html') continue;
    // A photo of the Sunday after this one is not on the page yet. It counts all the same.
    const photos = [...new Set(photosOf(h + waiting(h)).map(String))].map((s) => s.split(',')).map((files) => ({ files, old: files.filter(isOne) })).filter(({ old }) => old.length);
    const says = /Unsplash|zeig(t|en) nicht unsere Gemeinde/.test(textOf(h) + textOf(waiting(h)));
    const name = file === 'index.html' ? 'Startseite' : textOf(/<h1[^>]*>([\s\S]*?)(?:<em|<\/h1>)/.exec(h)[1]).trim().replace(/\.$/, '');
    for (const { files, old } of photos) if (old.length < files.length) faults.push(`Auf der Seite ${name} ist ein Foto erst zum Teil ausgetauscht. Diese Dateien im Ordner images zeigen noch das Beispielbild: ${old.join(', ')}. Ein Foto besteht aus drei Dateien, und die meisten Browser zeigen eine AVIF-Datei.`);
    if (photos.length && !says) faults.push(`Auf der Seite ${name} steht noch ein Beispielbild (${photos.map(({ old }) => old.at(-1)).join(', ')}). Dann muss darunter stehen, dass es nicht eure Gemeinde zeigt (::: photo-note).`);
    if (!photos.length && says) faults.push(`Auf der Seite ${name} sind keine Beispielbilder mehr. Streich dort den Satz, dass die Fotos nicht eure Gemeinde zeigen (::: photo-note).`);
    if (photos.length && !credit.includes(name)) faults.push(`Im Impressum fehlt bei den Bildnachweisen die Seite ${name}.`);
    if (!photos.length && !resting.includes(file) && new RegExp(`${name}[, ]`).test(credit)) faults.push(`Im Impressum steht bei den Bildnachweisen noch die Seite ${name}. Dort sind keine Beispielbilder mehr.`);
  }
  return faults;
}

test('example pictures are named as such, and own photos need no such line', () => {
  const waits = (text) => all(/^!\[[^\]]*\]\(([^)]+)\)/gm, text).some(([, id]) => Object.keys(examples).some((n) => n.startsWith(`${id}-`) && isExample(n)));
  const resting = readdirSync(join(ROOT, 'content')).filter((n) => /^[a-z].*\.md$/.test(n) && waits(read(`content/${n}`))).map((n) => `${/^path: \/(.*)$/m.exec(read(`content/${n}`))[1]}index.html`);
  assert.deepEqual(photoFaults(pages, isExample, resting), []);
});

// On pages made up for it, so that it holds whatever stands on the real ones.
machine('the check of the pictures knows what is missing while the church puts its own photos in', () => {
  const photo = (id) => `<picture><source srcset="../images/${id}-544.avif 544w, ../images/${id}-1088.avif 1088w"><img src="../images/${id}-1088.jpg"></picture>`;
  const page = (title, ids, note) => `<h1>${title}. <em>Ein Untertitel</em></h1>${ids.map(photo).join('')}<p>${note}</p>`;
  const [note, second] = ['Diese Fotos sind von Unsplash und zeigen nicht unsere Gemeinde.', 'Auch dieses Foto zeigt nicht unsere Gemeinde.'];
  const site0 = ({ start = `${note} ${second}`, brunch = 'Dieses Foto ist von Unsplash und zeigt nicht unsere Gemeinde.', credit = 'Die Fotos auf der Startseite und auf der Seite Brunch stammen von Unsplash.' }) => ({
    'index.html': page('Glaube', ['a', 'b', 'c'], start), 'brunch/index.html': page('Brunch', ['d'], brunch), 'impressum/index.html': `<h1>Impressum.</h1><p>${credit}</p>`,
  });
  const old = (...ids) => (f) => ids.some((id) => (id.includes('.') ? f === id : f.startsWith(`${id}-`)));
  const says = (parts, isOne) => photoFaults(site0(parts), isOne);
  assert.deepEqual(says({}, old('a', 'b', 'c', 'd')), []);
  // Brunch has its own photo: first nothing else is done, then the remark is out, then the credit.
  const only = 'Die Fotos auf der Startseite stammen von Unsplash.';
  assert.match(says({}, old('a', 'b', 'c')).join('\n'), /^Auf der Seite Brunch sind keine .*Streich.*\nIm Impressum steht .*Brunch.*$/);
  assert.match(says({ brunch: '' }, old('a', 'b', 'c')).join('\n'), /^Im Impressum steht .*Brunch.*$/);
  assert.deepEqual(says({ brunch: '', credit: only }, old('a', 'b', 'c')), []);
  // The start page has some of its own photos, then only those.
  assert.deepEqual(says({ start: second }, old('c', 'd')), []);
  assert.match(says({ start: '' }, old('c', 'd')).join(), /Startseite steht noch ein Beispielbild \(c-1088\.jpg\)/);
  assert.deepEqual(says({ start: '', credit: 'Das Foto auf der Seite Brunch stammt von Unsplash.' }, old('d')), []);
  assert.deepEqual(says({ start: '', brunch: '', credit: '' }, () => false), []);
  // The last brunch is over: its photo is not on the start page now, and still in the file.
  const over = site0({ brunch: '', credit: only });
  over['index.html'] = page('Glaube', [], '');
  assert.deepEqual(photoFaults(over, old('a'), ['index.html']), []);
  assert.match(photoFaults(over, old('a')).join(), /noch die Seite Startseite/);
  assert.match(says({ credit: only }, old('a', 'b', 'c', 'd')).join(), /^Im Impressum fehlt .*Brunch/);
  // Only the JPG is new: most visitors still see the old picture, so the remark stays.
  const half = says({}, old('a', 'b', 'c', 'd-544.avif', 'd-1088.avif'));
  assert.match(half.join('\n'), /^Auf der Seite Brunch ist ein Foto erst zum Teil ausgetauscht.*: d-544\.avif, d-1088\.avif\..*$/);
});

machine('the build leaves nothing behind when a remark under a photo or a photo itself is taken out', () => {
  const start = read('content/start.md');
  const inPictures = (html) => photosOf(html).length;
  const bare = start.replace(/^::: photo-note\n[\s\S]*?^:::\n/gm, '');
  const empty = start.replace(/^(::: photo-note\n)[\s\S]*?^(:::\n)/gm, '$1$2');
  for (const text of [bare, empty]) {
    const html = buildSite({ day: DAY, texts: { 'start.md': text } }).out['index.html'];
    assert.ok(!/<figcaption>\s*<\/figcaption>|<p[^>]*><\/p>/.test(html), 'an empty remark is left behind');
  }
  const last = all(/^!\[.*$/gm, start).at(-1)?.[0];
  const inPicturesNow = inPictures(now.out['index.html']);
  if (last && inPicturesNow) assert.equal(inPictures(buildSite({ day: DAY, texts: { 'start.md': start.replace(last, '') } }).out['index.html']), inPicturesNow - 1);
});

machine('the draft says that it is one and keeps out of search engines, the real website does neither', () => {
  const draft = buildSite({ day: DAY, live: false });
  const live = buildSite({ day: DAY, live: true });
  for (const [p, h] of Object.entries(draft.out)) {
    if (!p.endsWith('.html')) continue;
    assert.match(h, /<meta name="robots" content="noindex">/, `${p}: noindex is missing in the draft`);
    assert.match(h, new RegExp(`<p class="draft">(Entwurf|Draft)\\b[^\n]*<a href="${site.adresse}"`), `${p}: the draft does not say that it is one, or where the real website is`);
  }
  assert.match(textOf(draft.out['impressum/index.html']), /Dieses Impressum ist ein Vorschlag/);
  for (const p of pageFiles) {
    const h = live.out[p];
    assert.equal(/noindex/.test(h), p === '404.html', `${p} in the real website`);
    if (p !== '404.html') assert.ok(h.includes(`<link rel="canonical" href="${site.adresse}${p.replace(/index\.html$/, '')}">`), `${p}: canonical`);
    assert.ok(!h.includes('github.io'), `${p}: still names the address of the draft`);
    assert.ok(!/class="draft"|Entwurf|ist ein Vorschlag/.test(textOf(h) + noScripts(h)), `${p}: the real website still says that it is a draft`);
  }
  if (site.entwurf) each((file, html) => assert.match(html, /content="noindex"/, file));
  for (const p of ['index.html', 'english/index.html']) assert.equal(all(/hreflang="(de|en|x-default)" href="https/g, live.out[p]).length, 3, `${p}: hreflang`);
});

test('LEGO is named once per page at most, as a thing, with the line about the brand', () => {
  each((file, html) => {
    const text = textOf(html) + textOf(waiting(html));
    const uses = all(/LEGO®? ?(\S+)/g, text).map((m) => m[0]);
    if (!uses.length) return;
    assert.ok(['brunch/index.html', 'english/index.html'].includes(file), `${file}: LEGO ist eine Marke und steht nur auf den Seiten Brunch und English.`);
    assert.equal(all(/LEGO® (Steine|bricks)/g, text).length, 1, `${file}: ${uses}`);
    assert.match(text, /LEGO® (ist eine Marke der LEGO Gruppe|is a trademark of the LEGO Group)/);
    assert.equal(uses.length, 3, `${file}: ${uses}`);
    for (const [, h] of all(/<h[1-6][^>]*>([\s\S]*?)<\/h/g, html)) assert.ok(!/lego/i.test(h), `${file}: LEGO ist eine Marke und gehört in keine Überschrift. Die Veranstaltung heißt Brunch.`);
    assert.ok(!/lego/i.test(/<title>([^<]*)/.exec(html)[1] + /name="description" content="([^"]*)/.exec(html)[1] + JSON.stringify(jsonLd(html))), `${file}: LEGO ist eine Marke und gehört weder in den Titel noch in die Beschreibung. Die Veranstaltung heißt Brunch.`);
  });
  for (const [p, s] of Object.entries(now.out)) if (!p.endsWith('.html') && !p.startsWith('umzug/')) assert.ok(!/lego/i.test(s), p);
});

test('the calendar files can be read and hold the dates of facts.json', () => {
  const calendars = (out) => Object.entries(out).filter(([p]) => p.endsWith('.ics'));
  const example = process.env.NUR_SEITEN ? {} : buildSite({ day: SAMPLE_DAY, factsText: sample((f) => { f.besondere_gottesdienste = [{ name: 'Gottesdienst an Karfreitag', datum: '2027-03-26', uhrzeit: '15:00', ort: '', text: 'Mit Abendmahl, Stille; und Musik.' }, { name: 'Andacht', datum: '2027-03-26', uhrzeit: '18:00', ort: 'Beispielkirche, Am Beispielplatz 1, 10115 Berlin', text: '' }]; }) }).out;
  // Three with all dates of their kind, and one for each service the pages may name as the next one.
  const single = /^termine\/(\d{4}-\d\d-\d\d)(-\d{4})?\.ics$/;
  if (!process.env.NUR_SEITEN) {
    const names = calendars(example).map(([p]) => p).sort();
    assert.deepEqual(names.filter((p) => !single.test(p)), ['termine/besondere.ics', 'termine/brunch.ics', 'termine/freizeit.ics']);
    assert.deepEqual(names.slice(0, 2), ['termine/2027-01-03.ics', 'termine/2027-01-10.ics'], 'no file for a Sunday without a service');
    // Two on one day are two entries, in the calendar and for a search engine: whoever saves the second does not lose the first.
    for (const p of ['termine/2027-03-26-1500.ics', 'termine/2027-03-26-1800.ics']) assert.ok(names.includes(p), p);
    const ids = all(/"@id":"([^"]*\/gottesdienst\/#[^"]*)"/g, example['gottesdienst/index.html']).map((m) => m[1]);
    assert.ok(ids.length > 2 && new Set(ids).size === ids.length, ids.join(' '));
    assert.equal(ids.filter((x) => x.includes('#2027-03-26')).length, 2);
  }
  const ics = [...calendars(now.out), ...calendars(example)];
  for (const [p, s] of ics) {
    assert.ok(s.endsWith('\r\n') && !/[^\r]\n/.test(s), `${p}: line ends`);
    for (const l of s.split('\r\n')) assert.ok(Buffer.byteLength(l) <= 75, `${p}: line too long`);
    const uids = all(/^UID:(.*)\r$/gm, s).map((m) => m[1]);
    assert.equal(uids.length, all(/BEGIN:VEVENT/g, s).length);
    assert.equal(new Set(uids).size, uids.length);
    if (single.test(p)) assert.deepEqual(all(/DTSTART;TZID=Europe\/Berlin:(\d{8})T/g, s).map((m) => m[1]), [single.exec(p)[1].replace(/-/g, '')], p);
    for (const k of ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:', 'END:VCALENDAR', 'DTSTAMP:', 'SUMMARY:']) assert.ok(s.includes(k), `${p}: ${k}`);
  }
  const days = all(/DTSTART;TZID=Europe\/Berlin:(\d{8})T/g, now.out['termine/brunch.ics'] ?? '').map((m) => m[1]);
  assert.deepEqual(days, facts.brunch.termine.filter((d) => d >= DAY).map((d) => d.replace(/-/g, '')));
});

test('site map, robots and llms.txt know all pages of the real website, and the draft invites no machine in', () => {
  const live = buildSite({ day: DAY, live: true });
  const urls = all(/<loc>([^<]*)<\/loc>/g, live.out['sitemap.xml']).map((m) => m[1]).sort();
  assert.deepEqual(urls, pageFiles.filter((p) => p !== '404.html').map((p) => live.base + p.replace(/index\.html$/, '')).sort());
  assert.match(live.out['robots.txt'], new RegExp(`Sitemap: ${live.base}sitemap.xml`));
  for (const u of urls) assert.ok(live.out['llms.txt'].includes(`(${u})`), `llms.txt: ${u}`);
  for (const p of ['sitemap.xml', 'robots.txt', 'llms.txt']) assert.ok(live.out[p].includes(site.adresse) && !live.out[p].includes(site.adresse_entwurf), `${p}: address of the real website`);
  const draft = buildSite({ day: DAY, live: false }).out;
  assert.ok(!('sitemap.xml' in draft) && !('llms.txt' in draft), 'a list of all pages cannot carry noindex, so the draft has none');
  assert.ok(!/Sitemap/.test(draft['robots.txt']));
  for (const out of [draft, live.out]) assert.ok(!/Disallow: \//.test(out['robots.txt']), 'a crawler that may not read a page cannot see its noindex');
});

test('every old address leads to a place that exists', () => {
  const live = buildSite({ day: DAY, live: true }).out;
  const own = readdirSync(join(ROOT, 'content')).filter((n) => n.endsWith('.md')).map((n) => /^path: (.*)$/m.exec(read(`content/${n}`))?.[1]);
  assert.ok(own.includes('/taufe/'));
  for (const [from, to] of redirects) {
    const [path, hash] = to.split('#');
    const file = `${path.slice(1)}index.html`;
    assert.ok(pages[file], `${from} -> ${to}: no such page`);
    if (hash) assert.match(pages[file], new RegExp(`\\sid="${hash}"`), `${from} -> ${to}: no such place`);
    assert.ok(!own.includes(from), `${from} is a page of the new website`);
    assert.ok(now.out['umzug/weiterleitungen.htaccess'].includes(` ${to} [R=301`), from);
    if (from.endsWith('/')) assert.ok(live[`${from.slice(1)}index.html`].includes(site.adresse + to.slice(1)), from);
  }
});

const sameEveryDay = (factsText, from) => {
  const first = buildSite({ day: from, factsText });
  const { facts: f } = readFacts(factsText);
  const last = changeDays(f, from).filter((d) => !d.endsWith('01-01')).at(-1) ?? from;
  for (let d = from; d <= addDays(last, 2); d = addDays(d, 1)) {
    const fresh = buildSite({ day: d, factsText, ahead: false }).out;
    for (const p of pageFiles) assert.ok(onDay(first.out[p], d) === onDay(fresh[p], d), `${p} is wrong on ${d}`);
  }
  return first;
};

test('a page built today says the right thing on every later day, as if it were built then', () => {
  sameEveryDay(FACTS, DAY);
});

machine('that also holds with a special service, two cancelled Sundays, an Alpha date and the opening of the marriage course', () => {
  const f = JSON.parse(sample());
  f.ausfaelle = [{ datum: '2027-02-07' }, { datum: '2027-02-14' }, { datum: '2027-03-28' }];
  f.besondere_gottesdienste = [
    { name: 'Gottesdienst an Karfreitag', name_en: 'Good Friday service', datum: '2027-03-26', uhrzeit: '15:00', ort: '', text: 'Mit Abendmahl.' },
    { name: 'Gottesdienst an Ostern', name_en: 'Easter service', datum: '2027-03-28', uhrzeit: '10:00', ort: 'Am Beispielplatz 1, 10115 Berlin', text: 'Draußen.' }];
  Object.assign(f.kurse.alpha, { beginn: '2027-04-13', uhrzeit: '19:00', ort: 'Beispielort' });
  f.kurse.ehekurs.beginn = '2027-04-20';
  f.gruppen.hauskreis.termine = ['2027-01-15', '2027-01-29'];
  const { out } = sameEveryDay(JSON.stringify(f), '2027-01-20');
  const says = (p, d) => textOf(onDay(out[p], d));
  assert.match(says('index.html', '2027-02-05'), /Am 7\. Februar 2027 kein Gottesdienst Auch am 14\. Februar 2027 kein Gottesdienst/);
  assert.doesNotMatch(says('brunch/index.html', '2027-01-20'), /7\. Februar 2027 (11 Uhr|7\.)/);
  assert.match(says('index.html', '2027-03-20'), /Sonntag, 21\. März, 11 Uhr Gottesdienst, \S+ \S+ \S+ Freitag, 26\. März, 15 Uhr: Gottesdienst an Karfreitag/);
  assert.match(says('index.html', '2027-03-22'), /Freitag, 26\. März, 15 Uhr Gottesdienst an Karfreitag, /);
  assert.match(says('index.html', '2027-03-27'), /Sonntag, 28\. März, 10 Uhr Gottesdienst an Ostern, an einem anderen Ort/);
  assert.match(says('gottesdienst/index.html', '2027-03-27'), /Am 28\. März 2027 ist um 11 Uhr kein Gottesdienst\. 28\. März 2027, 10 Uhr: Gottesdienst an Ostern an einem anderen Ort/);
  assert.match(says('gottesdienst/index.html', '2027-03-27'), /28\. März 2027 Gottesdienst an Ostern 10 Uhr Am Beispielplatz 1, 10115 Berlin Draußen\./);
  assert.match(says('english/index.html', '2027-03-27'), /28 March 2027, 10 am: Easter service at another location/);
  assert.match(says('alphakurs/index.html', '2027-04-13'), /13\. April 2027/);
  assert.doesNotMatch(says('alphakurs/index.html', '2027-04-14'), /13\. April 2027/);
  assert.match(out['termine/besondere.ics'], /LOCATION:Am Beispielplatz 1/);
  // The two special services, and the four ordinary Sundays that come next: none that is cancelled, no brunch, and all in the order of the calendar.
  const events = entries(out['gottesdienst/index.html']);
  assert.deepEqual(events.map((e) => e.startDate.slice(0, 10)), ['2027-01-24', '2027-01-31', '2027-02-21', '2027-02-28', '2027-03-26', '2027-03-28']);
  assert.equal(events[0].name, `Gottesdienst in ${JSON.parse(sample()).gemeinde.ort}`);
  assert.equal(events[5].location.name, 'Am Beispielplatz 1');
  for (const e of events) assert.ok(e.location && e.image && e.eventAttendanceMode && e.description && e.endDate !== e.startDate, e.name);
  // Whoever asks a machine about the Sunday of Easter hears where the service is, and not that there is none.
  const { out: live } = buildSite({ day: '2027-01-20', factsText: JSON.stringify(f), live: true, ahead: false });
  assert.match(live['llms.txt'], /Kein Gottesdienst: 7\. Februar 2027, 14\. Februar 2027\./);
  assert.match(live['llms.txt'], /Gottesdienst an Ostern am 28\. März 2027 um 10 Uhr, Am Beispielplatz 1, 10115 Berlin\. Draußen\./);
});

// On a bad night somebody opens this page and reads the first lines, or has them read aloud. The number that answers at once comes before the
// mailbox that may answer tomorrow.
test('on the page for somebody to talk to, the emergency number stands before the ways to write to the church', () => {
  const html = noScripts(pages['reden/index.html']);
  const [title, call, mail, next] = ['<h1', 'href="tel:112"', 'href="mailto:', '<h2'].map((x, i, l) => html.indexOf(x, i ? html.indexOf(l[0]) : 0));
  assert.ok(title > 0 && call > title && call < mail && call < next, 'reden: Der Notruf 112 steht nicht mehr vor der E-Mail-Adresse und vor der ersten Zwischenüberschrift.');
});

test('the first page names the next service, and stays true without scripts', () => {
  const look = (html, f, from) => {
    const on = (d) => textOf(onDay(html, d)).slice(0, 400);
    const day = (d) => formatDate(d, 'de').replace(/\u00a0/g, ' ');
    // The weekday always, the year never: "Sonntag, 3. Januar, 11 Uhr".
    const spoken = (d) => `${formatDate(d, 'de', 'wochentag')}, ${formatDate(d, 'de', 'ohne_jahr')}`;
    const cancelled = f.ausfaelle.map((a) => a.datum);
    const special = f.besondere_gottesdienste.map((x) => x.datum);
    const brunch = f.brunch.termine.filter((d) => d >= from && !cancelled.includes(d) && !special.includes(d));
    const off = cancelled.filter((d) => d >= from).sort()[0];
    // With another service on the same day, the page says which one is cancelled.
    const none = off && `Am ${day(off)} ${special.includes(off) ? `um ${formatTime(f.gottesdienst.uhrzeit, 'de')} ` : ''}kein Gottesdienst`;
    if (off && off <= addDays(from, 8) && ![...brunch, ...special].some((d) => d >= from && d <= off)) assert.ok(on(from).includes(none), on(from));
    for (const b of brunch) assert.ok(on(b).includes(`${spoken(b)}, ${formatTime(f.brunch.uhrzeit, 'de')}`), on(b));
    // Three hours after it began the next service stands there.
    for (const b of brunch) assert.ok(!on(`${b} 23:00`).includes(`${spoken(b)},`), on(`${b} 23:00`));
    const plain = textOf(html).slice(0, 500);
    assert.ok(plain.includes(`Gottesdienst ${f.gottesdienst.tag} um ${formatTime(f.gottesdienst.uhrzeit, 'de')}`), plain);
    if (off) assert.ok(plain.includes(none), plain);
  };
  look(pages['index.html'], facts, DAY);
  if (!process.env.NUR_SEITEN) look(buildSite({ day: SAMPLE_DAY, factsText: sample() }).out['index.html'], JSON.parse(sample()), SAMPLE_DAY);
});

test('a page that invites ends with the next service, a page for a hard moment or a legal one does not', () => {
  const quiet = ['reden', 'paare', 'kinder-schuetzen', 'spenden', 'impressum', 'datenschutz'].map((n) => `${n}/index.html`).concat('404.html');
  const next = (html, d) => /<section class="kh3-invite[\s\S]*?datetime="([^"]+)"/.exec(onDay(html, d))?.[1];
  each((file, html) => {
    assert.equal(all(/class="kh3-invite /g, noScripts(html)).length, quiet.includes(file) ? 0 : 1, file);
    if (quiet.includes(file)) assert.ok(!/class="[^"]*\bfield\b/.test(html), `${file}: the light does not belong on this page`);
  });
  if (process.env.NUR_SEITEN) return;
  const { out } = buildSite({ day: SAMPLE_DAY, factsText: sample() });
  assert.deepEqual(['2026-12-31', '2027-01-03', '2027-01-03 13:59', '2027-01-03 14:00', '2027-01-11'].map((d) => next(out['index.html'], d)), ['2027-01-03', '2027-01-03', '2027-01-03', '2027-01-10', '2027-01-17']);
  assert.equal(next(out['brunch/index.html'], '2027-01-11'), '2027-02-07', 'the page about the brunch invites to the next brunch');
});

// "Komm, wie / du bist." The one invitation of the first paragraph once broke in its middle.
test('the short invitation at the end of the first paragraph stays in one piece', () => {
  assert.match(pages['index.html'], /<span class="nw">Komm, wie du bist\.<\/span><\/p>/);
});

test('a photo decides its frame: lying or standing', () => {
  each((file, html) => {
    for (const [, upright, w, h] of all(/<div class="pane( upright)?"><picture>[\s\S]*?width="(\d+)" height="(\d+)"/g, html)) assert.equal(Boolean(upright), Number(h) >= Number(w), `${file}: ${w} x ${h}`);
  });
});

function mistakes(raw) {
  const line = (a) => raw.slice(0, raw.indexOf(a)).split('\n').length;
  const { iban } = JSON.parse(raw).konten.gemeinde;
  const { summe } = JSON.parse(raw).freizeit.beispiel.frueh;
  const none = '"besondere_gottesdienste": []';
  const wrong = [
    ['"2027-02-07",', '"2027-02-07"', /fehlt ein Komma/, true], ['"plz": "10115",', '"plz": "10115"', /fehlt ein Komma/, true], ['"2027-04-04"', '"2027-04-04",', /Komma zu viel/, true],
    ['"uhrzeit": "11:00"', '"uhrzeit": "11 Uhr"', /Uhrzeit/, true], ['"2026-12-27"', '"27.12.2026"', /Datum/, true], ['"tag": "sonntags",', '"tag": „sonntags“,', /Anführungszeichen/, true],
    ['"stand": "', '"stand": "am ', /Datum/, true], ['"info@kirchehoch3.berlin"', '"info.kirchehoch3.berlin"', /E-Mail-Adresse/, true], ['"030 / 40 39 48 06"', '"40 39 48 06"', /Telefonnummer/, true],
    ['"beginn": "2027-05-06"', '"beginn": "2027-05-07"', /Donnerstag/, true], ['"ende": "2027-05-09"', '"ende": "2027-05-10"', /drei Nächte/, true], ['"ende": "2027-05-09"', '"ende": "2027-05-05"', /drei Nächte/, true],
    ['"spaeter_ab": "2027-04-01"', '"spaeter_ab": "2027-04-02"', /kein Tag/, true],
    ['"2026-12-27"', '"2026-12-28"', /kein Sonntag/], ['"2027-02-07"', '"2027-02-06"', /kein Sonntag/],
    [none, '"besondere_gottesdienste": [{"name":"Andacht","datum":"2027-03-26"}]', /fehlt die Uhrzeit/], [none, '"besondere_gottesdienste": [{"name":"Lego Brunch","datum":"2027-03-26","uhrzeit":"11:00"}]', /Marke/],
    ['"beginn": "",\n      "uhrzeit": ""', '"beginn": "2027-04-13",\n      "uhrzeit": ""', /alle drei/],
    ['"taufformular": "https://example.org/taufe"', '"taufformular": ""', /links\.taufformular ist leer/, true], ['"instagram": "https://example', '"instagram": "example', /links\.instagram.*https:\/\//, true],
    ['"pastor": "Dr. Kim Beispiel"', '"pastor": ""', /personen\.pastor ist leer/, true], ['"thema": "Ein Thema"', '"thema": ""', /predigten\.2024\.thema ist leer/], [iban, iban.replace(/\d$/, (n) => (Number(n) + 1) % 10), /Prüfziffer/], [`"summe": ${summe}`, `"summe": ${summe + 10}`, /Rechenbeispiel/]];
  assert.doesNotThrow(() => readFacts(raw));
  for (const [a, b, says, exact] of wrong) {
    assert.ok(raw.includes(a), a);
    assert.throws(() => readFacts(raw.replace(a, b)), (e) => e instanceof FactsError && says.test(e.message) && (!exact || e.message.includes(`Zeile ${line(a)}`)), `${b} should be refused, line ${line(a)}`);
  }
  const { warnings } = readFacts(raw.replace(none, '"besondere_gottesdienste": [{"name":"Festgottesdienst","datum":"2027-05-02","uhrzeit":"15:00"}]'));
  assert.match(warnings.join(), /trotzdem statt/);
}

machine('a mistake in facts.json stops the build, in German and with the line', () => mistakes(sample()));

machine('a brunch on another Sunday, and one Sunday at another hour, stand on the pages as what they are', () => {
  const page = (make, day = '2027-03-08') => { const { out } = buildSite({ day, factsText: sample(make) }); return (p) => out[p].replace(/<!--.*?-->|&nbsp;|\u00a0/gs, ' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' '); };
  const usual = page((f) => { f.brunch.termine = ['2027-04-04']; });
  assert.doesNotMatch(usual('brunch/index.html'), /diesmal/);
  const moved = page((f) => { f.brunch.termine = ['2027-03-14', '2027-04-04']; });
  assert.match(moved('brunch/index.html'), /14\. März 2027 11 Uhr diesmal am zweiten Sonntag im Monat/);
  assert.equal(moved('brunch/index.html').match(/diesmal/g).length, 1);
  assert.match(moved('gottesdienst/index.html'), /Am ersten Sonntag im Monat feiern wir um 11 Uhr Brunch-Gottesdienst, am selben Ort\. Da läuft der Vormittag anders\. Der nächste Brunch ist am 14\. März/);
  const early = (sonntag) => page((f) => { f.brunch.termine = ['2027-04-04']; f.besondere_gottesdienste = [{ name: 'Gottesdienst', name_en: '', datum: '2027-03-14', uhrzeit: '10:30', ort: '', text: '', sonntag }]; });
  assert.match(early('entfaellt')('index.html'), /14\. März[^.]{0,12}um 11 Uhr kein Gottesdienst/);
  assert.match(early('entfaellt')('index.html'), /10:30 Uhr/);
  assert.doesNotMatch(early('bleibt')('index.html'), /kein Gottesdienst/);
});

machine('that also holds when the church has other links, other people and other words', () => {
  const f = JSON.parse(FACTS);
  const other = (o) => {
    for (const [k, v] of Object.entries(o)) {
      if (k.startsWith('_') || /^(iban|bic|stand)$/.test(k)) continue;
      if (typeof v === 'object' && v) other(v);
      else if (/^https:/.test(v)) o[k] = `https://example.org/${k}`;
      else if (/^[^@\d]{3,}$/.test(v) && !/^\/|\{\{/.test(v)) o[k] = `Neu ${k}`;
    }
  };
  for (const k of ['personen', 'links', 'predigten', 'konten', 'website', 'kurse', 'gruppen', 'beratung']) other(f[k]);
  mistakes(sample(undefined, JSON.stringify(f)));
});

machine('a slip in a text stops the build too, in German, with the file', () => {
  const taufe = read('content/taufe.md');
  const wrong = [[/^:::$/m, '', /content\/taufe\.md, Zeile \d+: .*kein Ende/], ['{{links.taufformular}}', '{{links.tauform}}', /content\/taufe\.md: \{\{links\.tauform\}\} steht nicht in facts\.json/],
    ['::: button', '::: knopf', /content\/taufe\.md: .*knopf/], ['---\npath', 'path', /content\/taufe\.md: .*---/], ['(#baby)', '()', /content\/taufe\.md: .*"Mit Baby" hat kein Ziel/], ['::: jump', '::: when\n:::\n::: jump', /content\/taufe\.md: /]];
  for (const [a, b, says] of wrong) {
    const text = taufe.replace(a, b);
    assert.notEqual(text, taufe, String(a));
    assert.throws(() => buildSite({ day: DAY, texts: { 'taufe.md': text } }), (e) => e instanceof BuildError && says.test(e.message), `${b} should be refused: ${says}`);
  }
});

machine('no placeholder ever stands on a page: not in a table, and half of one stops the build', () => {
  const { out } = buildSite({ day: DAY });
  for (const [file, html] of Object.entries(out)) assert.doesNotMatch(String(html), /\{\{\w/, file);
  assert.match(textOf(out['freizeit/index.html']), /Frühbucher, bis 31\.\s*März\s+ab 1\.\s*April/);
  const text = read('content/taufe.md').replace('{{links.taufformular}}) kannst', '{{links.taufformular}) kannst');
  assert.throws(() => buildSite({ day: DAY, texts: { 'taufe.md': text } }), (e) => e instanceof BuildError && /taufe\.md: .*\{\{links\.taufformular/.test(e.message));
});

machine('the build says when the last brunch dates are running out', () => {
  const warned = (day) => buildSite({ day, factsText: sample(), ahead: false }).warnings.join();
  assert.doesNotMatch(warned('2027-03-07'), /Brunch/);
  assert.match(warned('2027-03-08'), /nur noch ein Brunch-Termin.*4\. April 2027/);
  assert.match(warned('2027-04-05'), /kein Brunch-Termin/);
});

/* ---- the design ------------------------------------------------------------- */

const START = read('content/start.md');
const startWith = (change, more = {}) => { const text = change(START); assert.notEqual(text, START); return buildSite({ day: '2026-12-30', factsText: sample(), texts: { 'start.md': text }, ...more }).out['index.html']; };

test('raised behind the headline of the brunch stands the next brunch there is', () => {
  const day = (file, d) => /class="hoch hoch--title"[\s\S]*?<\/h1>\s*<p class="tag"><span><time datetime="([\d-]+)">/.exec(onDay(now.out[file], d))?.[1];
  const next = facts.brunch.termine.find((d) => d >= DAY && !(facts.ausfaelle ?? []).some((a) => a.datum === d));
  assert.equal(day('brunch/index.html', DAY), next);
});

machine('raised behind a word stands its When: the words of the file, and never too much of it', () => {
  assert.match(textOf(now.out['wer-wir-sind/index.html']), new RegExp(`Wer wir sind\\. seit ${facts.gemeinde.seit} `));
  assert.throws(() => startWith((t) => t.replace('^ gleichzeitig', '^ zur gleichen Zeit wie das Bauen')), (e) => e instanceof BuildError && /start\.md: Hinter "Essen\." steht hochgestellt .* zu lang/.test(e.message));
  assert.throws(() => startWith((t) => t.replace('Es gibt, was alle mitgebracht haben.', 'Es gibt, was alle mitgebracht haben.\n^ danach')), (e) => e instanceof BuildError && /start\.md, Zeile \d+: Eine Zeile mit \^ steht direkt unter einer Überschrift/.test(e.message));
});

machine('the start page shows the Sunday that comes next: a brunch before the first Sunday, any other one after it', () => {
  const html = buildSite({ day: '2026-12-30', factsText: sample((f) => { f.brunch.termine = ['2027-01-03', '2027-02-07']; f.ausfaelle = []; }) }).out['index.html'];
  const word = (d) => /class="kh3-sunday[\s\S]*?<h2[^>]*>([^<]+)<\/h2>[\s\S]*?datetime="([\d-]+)"/.exec(onDay(html, d))?.slice(1);
  assert.deepEqual(word('2027-01-02'), ['Brunch.', '2027-01-03']);
  assert.deepEqual(word('2027-01-04'), ['Sonntag.', '2027-01-10']);
  assert.deepEqual(word('2027-02-01'), ['Brunch.', '2027-02-07']);
});

machine('the parts of the start page stand in the order of the file, and a new section needs no line of code', () => {
  const ids = (html) => all(/<section class="[^"]*"[^>]*? id="([\w-]+)"/g, noScripts(html)).map((m) => m[1]);
  assert.deepEqual(ids(startWith((t) => `${t}\n## Etwas Neues {#neu}\n\nEin Satz, den jemand dazugeschrieben hat.\n`)).slice(-2), ['gatherings', 'neu']);
  const [a, b] = [START.indexOf('## Vielleicht fragst du dich'), START.indexOf('## *Mitten im')];
  const moved = ids(startWith((t) => `${t.slice(0, a)}${t.slice(b)}\n${t.slice(a, b)}`));
  assert.equal(moved.at(-1), 'fragen');
});

machine('a photo is never needed: without any the words stand alone, and a word takes the place of a photo that is missing', () => {
  const drop = (t) => t.replace(/!\[[^\]]*\]\([^)]+\)(\{[^}]*\})?\n(`[^`]*`\n)?/g, '').replace(/::: photo-note\n[\s\S]*?\n:::\n/g, '');
  const none = noScripts(startWith(drop));
  assert.doesNotMatch(none, /<picture|Unsplash/);
  assert.match(none, /class="kh3-room bare"/);
  assert.match(none, /kh3-steps--words/);
  // One photo stands large beside the three words, and there is no empty frame for the other two.
  const [bricks] = /^!\[Viele bunte Spielsteine[^\n]*$/m.exec(START) ?? [`![Viele bunte Spielsteine zum Zusammenstecken.](1587654780291-39c9404d746b-quer)`];
  const put = (...words) => (t) => words.reduce((s, w) => s.replace(new RegExp(`^### \\*?${w}\\.\\*?\\n(\\^.*\\n)?`, 'm'), `$&${bricks}\n`), drop(t));
  const [one, two, three] = [put('Bauen'), put('Bauen', 'Essen'), put('Bauen', 'Essen', 'Singen')].map((f) => noScripts(startWith(f)));
  assert.match(one, /class="kh3-sunday[^"]* has-photos has-one"/);
  assert.match(two, /class="kh3-sunday[^"]* has-photos"[\s\S]*<li[^>]*class="without"/);
  assert.match(three, /class="kh3-sunday[^"]* has-photos"/);
  assert.doesNotMatch(three, /<li[^>]*class="without"/);
  for (const html of [one, two, three]) assert.equal(photosOf(/class="kh3-sunday[\s\S]*?<\/ol>/.exec(html)[0]).length, [one, two, three].indexOf(html) + 1);
});

machine('a row of people begins with three photos and ends with six, and a photo may be cut around a point', () => {
  const people = (n, cut = '') => startWith((t) => t.replace(/^::: row\n[\s\S]*?^:::$/m, `::: row\n${Array(n).fill(`![Viele bunte Spielsteine zum Zusammenstecken.](1587654780291-39c9404d746b-quer)${cut}`).join('\n\n')}\n:::`));
  assert.doesNotMatch(noScripts(pages['index.html']), /class="kh3-row"|>Menschen\.</);
  assert.doesNotMatch(noScripts(people(2)), /class="kh3-row"|>Menschen\.</);
  assert.equal(all(/<li><figure/g, noScripts(people(3)).match(/class="kh3-row"[\s\S]*?<\/section>/)[0]).length, 3);
  const german = (says) => (e) => e instanceof BuildError && says.test(e.message);
  assert.throws(() => people(7), german(/start\.md: In "::: row" stehen 7 Fotos/));
  assert.match(people(3, '{Mitte 40 70, näher 1.3}'), /style="--x:40%;--y:70%;--near:1.3"/);
  for (const cut of ['{Mitte 40 170}', '{näher 3}', '{links}']) assert.throws(() => people(3, cut), german(/start\.md/), cut);
});

// The caption of an example photo once said "coffee after the service", and the line below it that the photo does not show the church.
test('no caption tells of the church under a photo that does not show it', () => {
  const OWN = /Gottesdienst|Brunch|Gemeinde|Kirche|Hauskreis|Taufe|Freizeit|Alpha|bei uns|\bunser|\bwir\b/i;
  each((file, html) => {
    for (const [figure] of all(/<figure[\s\S]*?<\/figure>/g, html + waiting(html))) {
      const example = photosOf(figure).flat().some(isExample);
      const caption = textOf(/<figcaption>([\s\S]*?)<\/figcaption>/.exec(figure)?.[1] ?? '').replace(/[^.]*(Unsplash|nicht unsere Gemeinde)[^.]*\./g, '');
      assert.ok(!example || !OWN.test(caption), `${file}: Unter einem Beispielbild steht „${caption.trim()}“. Das Foto zeigt aber nicht eure Gemeinde. Nimm die Unterschrift heraus oder setz ein eigenes Foto ein.`);
    }
  });
});

// What stands before the first words are the styles and the sentences for the days to come. With an ordinary calendar the page keeps to a size in letters.
// With every day the church enters it grows, by sentences that are alike and weigh little on their way. So there the weight counts, as a phone loads it,
// and as many days as the form takes always have room: nobody is refused for a calendar that is filled in well.
machine('the start page stays small: under 160 KB, and its first words come early', () => {
  const html = Buffer.from(buildSite({ day: SAMPLE_DAY, factsText: sample() }).out['index.html']);
  assert.ok(html.length < 160 * 1024, `index.html: ${Math.round(html.length / 1024)} KB`);
  // 82 and not 80 since a service at another place always stands with its place in the first window: how much paper it needs there is written
  // down for every window, so that the edge of the light stands still from the first moment. As a phone loads it that is 0.4 KB more.
  assert.ok(html.indexOf('<h1') < 82 * 1024, `the first words begin after ${Math.round(html.indexOf('<h1') / 1024)} KB`);
});
const heavy = (page) => {
  const html = Buffer.from(page);
  const kb = (part) => Math.round(gzipSync(part).length / 102.4) / 10;
  const [whole, before] = [kb(html), kb(html.subarray(0, html.indexOf('<h1')))];
  const less = 'Meist sind es zu viele Termine. Nimm die heraus, die erst in vielen Monaten sind.';
  return whole >= 36 ? `Die Startseite ist zu schwer: ${whole} KB, Platz ist für 36. ${less}` : before >= 22 ? `Auf der Startseite kommen die ersten Worte zu spät: nach ${before} KB, Platz ist für 22. ${less}` : '';
};
test('the start page is light on its way, and its first words come early', () => assert.equal(heavy(pages['index.html']), ''));
machine('as many days as the form takes have room on the start page', () => {
  const names = Object.entries(SERVICES);
  const many = (step, from, make) => Array.from({ length: 20 }, (_, i) => make(addDays(from, step * i), i));
  const f = JSON.parse(sample());
  f.ausfaelle = many(28, '2027-01-10', (datum) => ({ datum }));
  f.brunch.termine = many(28, '2027-01-17', (d) => d);
  f.besondere_gottesdienste = many(14, '2027-01-06', (datum, i) => { const [name, name_en] = names[(3 * i) % names.length]; return { name, name_en, datum, uhrzeit: '19:00', ort: i % 2 ? 'Beispielkirche, Am Beispielplatz 1, 10115 Berlin' : '', text: 'Mit Musik.' }; });
  assert.equal(heavy(buildSite({ day: SAMPLE_DAY, factsText: JSON.stringify(f) }).out['index.html']), '');
});

machine('a word that stands very large has a limit, and the build says so in German', () => {
  const no = (a, b, says) => assert.throws(() => startWith((t) => t.replace(a, b)), (e) => e instanceof BuildError && says.test(e.message), b);
  no('### Bauen.', '### Miteinander spielen und bauen.', /start\.md: "Miteinander spielen und bauen\." ist zu lang/);
  no('## Sonntag. {#sonntag}', '## Am nächsten Sonntag bei uns. {#sonntag}', /start\.md: Die Überschrift "Am nächsten Sonntag bei uns\." ist zu lang/);
  no('## Gottesdienste. {#gatherings}', '## Gottesdienste und Brunch. {#gatherings}', /start\.md: Die Überschrift "Gottesdienste und Brunch\." ist zu lang/);
  no('**Nein.**', '**Nein, das musst du ganz bestimmt nicht.**', /start\.md: Unter ".*Muss ich mitmachen\?.*" steht zuerst die Antwort/);
});

test('the light turns only where it can: the start page is whole without the script and for whoever wants no motion', () => {
  const html = pages['index.html'];
  assert.match(html, /<script>\(window\.kh3Door=function\(r\)\{[^<]*!\(matchMedia\('\(prefers-reduced-motion:reduce\)'\)\.matches\|\|innerHeight<544/);
  assert.match(html, /js\/scroll\.js[^>]*onerror="document\.documentElement\.classList\.remove\('opens'\)"/);
  each((file, h) => { if (file !== 'index.html') assert.doesNotMatch(h, /kh3Door/, file); });
  // What lies behind the light stands in the page as words, before anything turns.
  assert.ok(textOf(html).indexOf('Ein Raum für Fragen.') > textOf(html).indexOf('Hoffnung.'));
});

// 150 KB hold a page with an ordinary calendar. A whole year of services adds up to ten: sentences for days to come, of which every visitor needs a
// few and nobody is to be refused for them. So the limit for whatever the church enters is 160, and the one for how the page is made stays 150.
const weigh = (html) => {
  const fonts = readdirSync(join(ROOT, 'fonts')).filter((n) => n.endsWith('.woff2')).reduce((s, n) => s + statSync(join(ROOT, 'fonts', n)).size, 0);
  const scripts = ['js/site.js', ...(html.includes('js/scroll.js') ? ['js/scroll.js', 'js/gsap.min.js', 'js/ScrollTrigger.min.js'] : [])].reduce((s, n) => s + sizeOf(read(n)), 0);
  return (sizeOf(html) + fonts + scripts) / 1024;
};
machine('every page as it is made stays under 150 KB on the first visit', () => {
  const { out } = buildSite({ day: SAMPLE_DAY, factsText: sample() });
  for (const p of pageFiles) assert.ok(weigh(out[p]) < 150, `${p}: ${Math.round(weigh(out[p]))} KB with an ordinary calendar`);
});
test('every page is light: under 160 KB on the first visit, pictures not counted', () => {
  each((file, html) => {
    const kb = weigh(html);
    assert.ok(kb < 160, `${file}: Die Seite ist zu schwer: ${Math.round(kb)} KB, Platz ist für 160. Auf einem Handy mit schlechtem Netz lädt sie zu lange. Meist sind es zu viele Termine. Nimm die heraus, die erst in vielen Monaten sind.`);
  });
});

test('a number in an answer said large stands on the line of its word', () => {
  for (const [file, html] of Object.entries(pages)) for (const [, line] of all(/<span class="line">([^<]*)<\/span>/g, html)) assert.doesNotMatch(line.trim(), /^\d+\D?$/, file);
});

machine('a photo at a question stands before or behind the answer in the file: the page shows the question, its answer, then the photo', () => {
  const photo = '![Viele bunte Spielsteine.](1587654780291-39c9404d746b-quer)';
  const order = (html, head) => {
    const part = html.split('<div class="kh3-answer').find((x) => x.includes('class="asks"') && textOf(x.slice(0, 900)).includes(head)) ?? '';
    return ['class="asks"', 'class="says"', '<figure'].map((x) => part.indexOf(x));
  };
  const inner = read('content/gottesdienst.md');
  const [head, answer] = [/^## .*Muss ich mitmachen\?.*$/m.exec(inner)?.[0], '**Nein.**'];
  assert.ok(head && inner.includes(answer), 'gottesdienst.md no longer asks "Muss ich mitmachen?"');
  const without = inner.replace(/^!\[[^\n]*\n(`[^\n]*`\n)?/gm, '');
  const line = without.split('\n').find((l) => l.startsWith(answer));
  for (const text of [without.replace(line, `${photo}\n\n${line}`), without.replace(line, `${line}\n\n${photo}`)]) {
    const [asks, says, figure] = order(buildSite({ day: DAY, texts: { 'gottesdienst.md': text } }).out['gottesdienst/index.html'], 'Muss ich mitmachen?');
    assert.ok(asks > 0 && says > asks && figure > says, `gottesdienst: ${[asks, says, figure]}`);
  }
  const start = read('content/start.md');
  const said = start.split('\n').find((l) => l.startsWith('**Ihr eigenes Programm.**'));
  for (const text of [start.replace(said, `${photo}\n\n${said}`), start.replace(said, `${said}\n\n${photo}`)]) {
    const [asks, says, figure] = order(buildSite({ day: DAY, texts: { 'start.md': text } }).out['index.html'], 'Was machen meine Kinder?');
    assert.ok(asks > 0 && says > asks && figure > says, `start: ${[asks, says, figure]}`);
  }
});

machine('a photo that its frame cuts off is loaded as large as it is really shown', () => {
  const lying = '![Viele bunte Spielsteine.](1587654780291-39c9404d746b-quer)';
  const row = read('content/start.md').replace(/^::: row\n[\s\S]*?^:::$/m, `::: row\n${Array(3).fill(lying).join('\n\n')}\n:::`);
  const html = buildSite({ day: DAY, texts: { 'start.md': row } }).out['index.html'];
  const sizes = /class="kh3-row[\s\S]*?sizes="([^"]+)"/.exec(html)?.[1] ?? '';
  // The frame of the row is 30vw broad and upright. A photo of 930 x 744 that fills its height is 1.56 times as broad.
  const broad = Number(/\(min-width:44em\) ([\d.]+)vw/.exec(sizes)?.[1]);
  assert.ok(Math.abs(broad - 30 * (930 / 744 / 0.8)) < 1, `row: ${sizes}`);
  // A phone with three pixels a point takes 2.2 of them: 251 x 3 = 753, the file with 816 pixels.
  assert.match(pages['brunch/index.html'], /\(min-resolution:2\.5dppx\) 251px/);
  // One that has the shape of its frame is not loaded larger, and one shown closer is.
  const one = (cut) => Number(/\(min-width:44em\) ([\d.]+)vw/.exec(/class="kh3-row[\s\S]*?sizes="([^"]+)"/.exec(buildSite({ day: DAY, texts: { 'start.md': row.replaceAll(lying, `![Viele bunte Spielsteine.](1587654780291-39c9404d746b)${cut}`) } }).out['index.html'])[1])[1]);
  assert.ok(Math.abs(one('{Mitte 50 50, näher 1.5}') / one('') - 1.5) < 0.02);
});
