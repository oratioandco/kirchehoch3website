// Checks for the days: what the pages say about the next services, hour by hour, and that nobody is refused for a calendar that is right.
// check.mjs runs this file.

import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { SERVICES } from './admin/js/felder.mjs';
import { buildSite } from './build.mjs';
import { addDays } from './build/days.mjs';
import { onDay, textOf } from './check-lesen.mjs';

const ROOT = import.meta.dirname;
const FACTS = readFileSync(join(ROOT, 'content/facts.json'), 'utf8');
const facts = (change) => { const f = JSON.parse(FACTS); change(f); return JSON.stringify(f, null, 2); };

/* ---- two services at once ------------------------------------------------------ */

// Three Sundays as they really came: a brunch, one at another hour in another church, and one at the usual hour under a name of its own. The start
// page then said "10. Januar" in its first window and "24. Januar" below it, and the place was missing beside the name.
const ELSEWHERE = { name: 'Gottesdienst zur Allianz-Gebetswoche', name_en: 'Prayer week service', datum: '2027-01-10', uhrzeit: '10:30', ort: 'Beispielkirche, Am Beispielplatz 1, 10115 Berlin', text: 'Zusammen mit anderen.' };
const NAMED = { name: 'Gottesdienst für verfolgte Christen', name_en: 'Service for persecuted Christians', datum: '2027-01-17', uhrzeit: '11:00', ort: '', text: '', sonntag: '' };
const january = (sonntag) => facts((f) => {
  f.gottesdienst.uhrzeit = f.brunch.uhrzeit = '11:00';
  Object.assign(f, { ausfaelle: [], besondere_gottesdienste: [{ ...ELSEWHERE, sonntag }, NAMED] });
  f.brunch.termine = ['2027-01-03', '2027-02-07'];
});
const HOURS = ['', '09:00', '10:45', '13:29', '13:30', '13:59', '14:00', '23:59'];
const DAYS = Array.from({ length: 27 }, (_, i) => addDays('2026-12-30', i));
const MOMENTS = DAYS.flatMap((d) => HOURS.map((h) => (h ? `${d} ${h}` : d)));
const until = (list) => (t) => list.find(([, end]) => t < end)[0];
const part = (html, re) => re.exec(html)?.[1];
const ICS = /termine\/(\d{4}-\d\d-\d\d)/;
const day = (d, lang) => `${Number(d.slice(8))}${lang === 'en' ? ' January' : '. Januar'}`;

for (const sonntag of ['offen', 'entfaellt', 'bleibt']) {
  test(`every page names the same next service at every hour, and a service somewhere else always with its place (${sonntag})`, () => {
    // Before noon on the 10th the usual service would still be to come, if it takes place at all.
    const next = until([['2027-01-03', '2027-01-03 14:00'], ['2027-01-10', sonntag === 'bleibt' ? '2027-01-10 14:00' : '2027-01-10 13:30'], ['2027-01-17', '2027-01-17 14:00'], ['2027-01-24', '2027-01-24 14:00'], ['2027-01-31', '9']]);
    const sunday = (t) => { const n = next(t); return n === '2027-01-10' && sonntag !== 'bleibt' ? '2027-01-17' : n; };
    const { out } = buildSite({ day: '2026-12-30', factsText: january(sonntag) });
    const pages = Object.entries(out).filter(([p]) => p.endsWith('.html') && out[p].includes('kh3-coming'));
    assert.ok(pages.length > 15);
    const faults = new Set();
    for (const [p, html] of pages) {
      const lang = p.startsWith('english') ? 'en' : 'de';
      const [away, none] = lang === 'en' ? ['at another location', /no service[^.]{0,20} on 10 January|10 January 2027: no service/i] : ['an einem anderen Ort', /10\. Januar( 2027)?:?( ist)? (um 11 Uhr )?kein Gottesdienst/];
      let before = '';
      for (const t of MOMENTS) {
        const now = onDay(html, t);
        if (now === before) continue;
        before = now;
        const say = (what) => faults.add(`${p}, ${t}: ${what}`);
        const [d, s] = [next(t), sunday(t)];
        const words = textOf(now);
        for (const [where, re] of [['the opening', /<section class="kh3-opening[\s\S]*?<div class="when[^>]*>([\s\S]*?)<\/div>/], ['the menu', /<div class="kh3-coming"><div class="when[^>]*>([\s\S]*?)<\/div>/]]) {
          const line = part(now, re);
          if (line !== undefined && !textOf(line).trim().startsWith(`${lang === 'en' ? 'Sunday' : 'Sonntag'}, ${day(d, lang)},`)) say(`${where} says "${textOf(line).trim().slice(0, 40)}", next is ${d}`);
        }
        const end = part(now, /<section class="kh3-invite([\s\S]*?)<\/section>/);
        if (end && !p.startsWith('brunch') && ICS.exec(end)?.[1] !== d) say(`the invitation is for ${ICS.exec(end)?.[1]}, next is ${d}`);
        const block = part(now, /<section class="kh3-sunday([\s\S]*?)<\/section>/);
        if (block) {
          const shown = /datetime="([\d-]+)"/.exec(block)[1];
          if (shown !== s) say(`the block of the Sunday is about ${shown}, it should be ${s}`);
          const above = textOf(block.split('<ol')[0]);
          const first = t >= '2027-01-03 14:00' && t < '2027-01-10 13:30';
          if (first !== above.includes(`Davor, am 10. Januar, 10:30 Uhr: ${ELSEWHERE.name}, ${away}`)) say(`the block of the Sunday: "${above}"`);
        }
        // Wherever the day of the service somewhere else is named, the place stands with it: in the words around it, or the whole address.
        for (const m of words.matchAll(new RegExp(day('2027-01-10', lang).replace('.', '\\.'), 'g'))) {
          const near = words.slice(Math.max(0, m.index - 60), m.index + 150);
          // That there is one at eleven, or none, is said of the church's own address.
          if (none.test(words.slice(Math.max(0, m.index - 24), m.index + 60)) || /^10\S* Januar\S*,? 11 (Uhr|am)\b.{0,20} \S+straße \d+/.test(near.slice(m.index < 60 ? m.index : 60))) continue;
          if (!near.includes(away) && !near.includes('Beispielplatz')) say(`no place beside "${near}"`);
        }
        if (none.test(words) !== (sonntag === 'entfaellt' && t < '2027-01-11')) { if (none.test(words) || p === 'gottesdienst/index.html') say(`on the usual service of the 10th it says "${none.exec(words)?.[0] ?? 'nothing'}"`); }
      }
      // What a preview shows of the page is there for weeks: no day of a single service in it.
      const head = html.slice(0, html.indexOf('<style>'));
      if (/Januar|January/.test(head)) faults.add(`${p}: a day in the title or the description`);
    }
    // Nobody has said it yet: then the page about it says whom to ask, in both languages, and no list names a service at eleven on that day.
    const open = [textOf(onDay(out['gottesdienst/index.html'], '2027-01-05')).includes('Ob an diesem Tag auch um 11 Uhr in der'), textOf(onDay(out['english/index.html'], '2027-01-05')).includes('whether there is also a service at 11 am at')];
    if (open.some((x) => x !== (sonntag === 'offen'))) faults.add(`whom to ask about the 10th: ${open}`);
    if (Boolean(out['termine/2027-01-10.ics']) !== (sonntag === 'bleibt')) faults.add('the calendar file of the usual service on the 10th');
    const { out: live } = buildSite({ day: '2026-12-30', factsText: january(sonntag), live: true, ahead: false });
    const told = [/An diesem Tag ist um 11 Uhr kein Gottesdienst/, /Ob an diesem Tag auch um 11 Uhr/].map((re) => re.test(live['llms.txt']));
    assert.deepEqual(told, [sonntag === 'entfaellt', sonntag === 'offen'], 'llms.txt');
    assert.deepEqual([...faults], []);
  });
}

test('without a script the first window names the service somewhere else with its place, in the order of the days', () => {
  const { out } = buildSite({ day: '2026-12-30', factsText: january('entfaellt') });
  const plain = textOf(/<div class="when[\s\S]*?<\/div>/.exec(out['index.html'].replace(/<script[\s\S]*?<\/script>/g, ''))[0]);
  assert.match(plain, /Gottesdienst sonntags um 11 Uhr .* Brunch-Gottesdienst am 3\. Januar 2027 Am 10\. Januar 2027 um 11 Uhr kein Gottesdienst Sonntag, 10\. Januar, 10:30 Uhr: Gottesdienst zur Allianz-Gebetswoche, an einem anderen Ort/);
});

// It was a line one could not touch, and the way to the address was hard to find.
test('a special service named in the first window and in the menu leads to the place that says more', () => {
  const { out } = buildSite({ day: '2026-12-30', factsText: january('entfaellt') });
  const lines = (html) => [...html.matchAll(/<a class="also" href="([^"]+)">([\s\S]*?)<\/a>/g)].map((m) => [m[1], textOf(m[2]).trim()]);
  const said = [`Sonntag, 10. Januar, 10:30 Uhr: ${ELSEWHERE.name}, an einem anderen Ort`, `Sunday, 10 January, 10:30 am: ${ELSEWHERE.name_en}, at another location`];
  for (const [p, html] of Object.entries(out)) {
    if (!p.endsWith('.html') || !html.includes('kh3-coming')) continue;
    const en = p.startsWith('english');
    const to = { 'index.html': 'gottesdienst/#besondere', '404.html': '/kirchehoch3website/gottesdienst/#besondere', 'gottesdienst/index.html': '#besondere' }[p] ?? (en ? '#special' : '../gottesdienst/#besondere');
    // As it is delivered, without a script, and on the day itself.
    for (const now of [html.replace(/<script[\s\S]*?<\/script>/g, ''), onDay(html, '2026-12-31')]) {
      const found = lines(now);
      assert.ok(found.length && found.every(([href, words]) => href === to && words === said[Number(en)]), `${p}: ${JSON.stringify(found)}`);
    }
  }
  // Where it leads the address stands, on the English page the link to it.
  const block = (p, id) => part(onDay(out[p], '2027-01-05'), new RegExp(`id="${id}"([\\s\\S]*?)</section>`));
  assert.ok(textOf(block('gottesdienst/index.html', 'besondere')).includes('Am Beispielplatz 1, 10115 Berlin'));
  assert.ok(block('english/index.html', 'special').includes('href="../gottesdienst/#besondere"'));
});

test('the notice above every page is one whole sentence, whatever is entered', () => {
  const notice = (html, d) => textOf(part(onDay(html, d), /<aside class="kh3-notice">([\s\S]*?)<\/aside>/) ?? '').replace(/\s+/g, ' ').trim();
  const month = (change) => facts((f) => { f.gottesdienst.uhrzeit = f.brunch.uhrzeit = '11:00'; Object.assign(f, { ausfaelle: [], besondere_gottesdienste: [] }); f.brunch.termine = ['2027-02-07']; change(f); });
  const pages = (change) => { const { out } = buildSite({ day: '2026-12-30', factsText: month(change) }); return ['gottesdienst/index.html', 'english/index.html', 'kinder/index.html'].map((p) => notice(out[p], '2027-01-09')); };
  const at = (ort) => pages((f) => { f.besondere_gottesdienste = [{ ...ELSEWHERE, ort, sonntag: 'entfaellt' }]; });
  for (const said of [...at(ELSEWHERE.ort), ...at(''), ...pages((f) => { f.ausfaelle = [{ datum: '2027-01-10' }]; })]) {
    assert.match(said, /10\. Januar|10 January/);
    assert.doesNotMatch(said, / [.,:]|\.\.|,,|undefined|\{\{/, said);
  }
  // At the usual place nothing is said about a place.
  for (const said of at('')) assert.doesNotMatch(said, /anderen Ort|another location/, said);
  for (const said of at(ELSEWHERE.ort)) assert.match(said, /anderen Ort|another location/, said);
});

/* ---- calendars that are right --------------------------------------------------- */

// The program that publishes runs check.mjs with NUR_SEITEN=1 on whatever the church has entered. What it refuses here a volunteer could not
// get online, and could not put right either. So the same checks run on calendars somebody may well enter, each built on a day of its own.
const special = (name, datum, uhrzeit, ort = '', more = {}) => ({ name, name_en: SERVICES[name] ?? 'Service', datum, uhrzeit, ort, text: 'Mit Musik und Stille.', sonntag: '', ...more });
const AWAY = 'Beispielkirche, Am Beispielplatz 1, 10115 Berlin';
// The old postcode of the church is a real one of Pankow. Calendar files write the comma before it in another way than the pages do.
const NEAR_BY = 'Beispielkirche, Breite Allee 37, 13187 Berlin';
const every = (from, step, n, make) => Array.from({ length: n }, (_, i) => make(addDays(from, step * i), i));
const names = Object.keys(SERVICES);
const CALENDARS = {
  'the last brunch is over, and nothing else is entered': ['2027-05-10', (f) => { f.brunch.termine = ['2027-04-04']; f.besondere_gottesdienste = []; f.ausfaelle = []; }],
  'services at other hours and places, two of them on one day, and one of which nobody knows what is with eleven o’clock': ['2027-03-10', (f) => {
    f.brunch.termine = ['2027-04-04'];
    f.ausfaelle = [{ datum: '2027-03-14' }];
    f.besondere_gottesdienste = [special('Gottesdienst an Karfreitag', '2027-03-26', '10:00'), special('Gottesdienst an Karfreitag', '2027-03-26', '15:30', NEAR_BY), special('Andacht zur Osternacht', '2027-03-27', '22:00'), special('Gottesdienst an Ostern', '2027-03-28', '10:00', AWAY, { sonntag: 'entfaellt' }), special('Gottesdienst im Freien', '2027-05-16', '10:30', AWAY, { sonntag: 'offen' })];
  }],
  'the turn of the year, late in the evening': ['2027-12-20', (f) => {
    f.brunch.termine = ['2028-01-02'];
    f.ausfaelle = [{ datum: '2027-12-26' }];
    f.besondere_gottesdienste = [special('Gottesdienst an Heiligabend', '2027-12-24', '16:00'), special('Gottesdienst an Heiligabend', '2027-12-24', '23:00'), special('Gottesdienst an Silvester', '2027-12-31', '17:00', AWAY), special('Gottesdienst an Silvester', '2027-12-31', '23:00')];
  }],
  'a whole year is planned': ['2027-01-04', (f) => {
    f.brunch.termine = ['2027-02-07', '2027-03-07', '2027-04-04', '2027-05-02', '2027-06-06', '2027-07-04', '2027-09-05', '2027-10-03', '2027-11-07', '2027-12-05'];
    f.ausfaelle = ['2027-05-09', '2027-07-25', '2027-08-01', '2027-08-08', '2027-12-26'].map((datum) => ({ datum }));
    f.besondere_gottesdienste = [['2027-03-26', '15:00'], ['2027-03-28', '10:00'], ['2027-05-06', '11:00'], ['2027-05-16', '10:30'], ['2027-06-20', '10:30'], ['2027-09-19', '14:00'], ['2027-10-31', '18:00'], ['2027-12-24', '16:00'], ['2027-12-31', '17:00']]
      .map(([d, t], i) => special(names[(2 * i) % names.length], d, t, i % 3 === 2 ? AWAY : '', { sonntag: new Date(`${d}T00:00:00Z`).getUTCDay() ? '' : 'entfaellt' }));
  }],
  'as many days as the form takes': ['2027-01-04', (f) => {
    f.ausfaelle = every('2027-01-10', 28, 20, (datum) => ({ datum }));
    f.brunch.termine = every('2027-01-17', 28, 20, (d) => d);
    f.besondere_gottesdienste = every('2027-01-06', 14, 20, (d, i) => special(names[(3 * i) % names.length], d, '19:00', i % 2 ? AWAY : ''));
  }],
};
const run = (file, args, more) => new Promise((ok) => { execFile(file, args, { encoding: 'utf8', maxBuffer: 1 << 26, ...more }, (e, stdout, stderr) => ok({ code: e ? 1 : 0, said: stdout + stderr })); });

test('the checks of the server refuse no calendar that is right', { concurrency: 2 }, async (t) => {
  await Promise.all(Object.entries(CALENDARS).map(([name, [from, change]]) => t.test(name, async () => {
    const dir = mkdtempSync(join(tmpdir(), 'tage-'));
    try {
      cpSync(ROOT, dir, { recursive: true, filter: (p) => !/\/(\.git|node_modules)$/.test(p) });
      writeFileSync(join(dir, 'content/facts.json'), facts(change));
      const [built, checked] = [await run(process.execPath, ['build.mjs', `--day=${from}`], { cwd: dir }), await run(process.execPath, ['--test', '--test-reporter=tap', 'check.mjs'], { cwd: dir, env: { PATH: process.env.PATH, TZ: 'Europe/Berlin', NUR_SEITEN: '1' } })];
      assert.equal(built.code, 0, built.said);
      assert.equal(checked.code, 0, checked.said.split('\n').filter((l) => /^not ok|error:|^ +[+\-] /.test(l)).slice(0, 12).join('\n'));
    } finally { rmSync(dir, { recursive: true, force: true }); }
  })));
});
