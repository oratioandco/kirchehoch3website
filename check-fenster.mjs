// Looks at the opening of the start page in real windows: node --test check-fenster.mjs
// The logo, the three words, the day, the place, the sentence of the room and its photo never touch, in no window, with no long name of a
// special service, and after a phone was turned or a window was enlarged. check.mjs needs nothing to install and so cannot see this. This file
// needs Playwright with Chromium; where there is none it says so and is skipped.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSite } from './build.mjs';

const ROOT = dirname(fileURLToPath(import.meta.url));
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const DAY = '2026-12-30';
const chromium = (() => {
  for (const from of [join(ROOT, 'x.js'), join(dirname(process.execPath), '../lib/node_modules/x.js')]) try { return createRequire(from)('playwright').chromium; } catch { /* the next place */ }
  return null;
})();

const PHOTO = '![Viele bunte Spielsteine.](1587654780291-39c9404d746b-quer)\n`Viele bunte Spielsteine`\n';
const withPhoto = read('content/start.md').replace(/(\{#vision\}\n)/, `$1\n${PHOTO}`);
const facts = JSON.parse(read('content/facts.json'));
const long = { ...facts, besondere_gottesdienste: [{ datum: '2027-01-01', uhrzeit: '17:00', name: 'Gemeinsamer Neujahrsgottesdienst der Gemeinden in Pankow', ort: 'Evangelische Kirche, Musterstraße 12, 13156 Berlin' }] };
const SITES = {
  'without a photo': {}, 'with a photo': { texts: { 'start.md': withPhoto } },
  'long special service': { factsText: JSON.stringify(long) }, 'long special service, with a photo': { factsText: JSON.stringify(long), texts: { 'start.md': withPhoto } },
};
const WINDOWS = [[320, 568], [375, 553], [360, 560], [390, 664], [390, 844], [600, 900], [667, 375], [820, 1180], [844, 390], [900, 600], [1024, 540], [1024, 1366], [1280, 585], [1366, 650], [1440, 900], [1920, 960]];

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.avif': 'image/avif', '.woff2': 'font/woff2' };
const serve = (out) => new Promise((ok) => {
  const server = createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1);
    if (!p || p.endsWith('/')) p += 'index.html';
    const body = out[p] ?? (existsSync(join(ROOT, p)) ? readFileSync(join(ROOT, p)) : null);
    res.writeHead(body === null ? 404 : 200, { 'content-type': TYPES[extname(p)] ?? 'text/plain' }).end(body ?? '');
  }).listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() }));
});

// What is visible now, each as the box of its ink: a word without a letter that reaches below the line ends at its line.
const look = () => {
  const ink = (e, name) => {
    const range = document.createRange(); range.selectNodeContents(e);
    const size = parseFloat(getComputedStyle(e).fontSize);
    return [...range.getClientRects()].filter((r) => r.width > 1).map((r) => ({ name, left: r.left, right: r.right, top: r.top + size * 0.32, bottom: r.bottom - (/[gjpqyf]/.test(e.textContent) ? size * 0.05 : size * 0.26) }));
  };
  const box = (e, name) => { const { left, right, top, bottom } = e.getBoundingClientRect(); return { name, left, right, top, bottom }; };
  const all = (q, name) => [...document.querySelectorAll(q)].filter((e) => e.getClientRects().length).flatMap((e) => ink(e, name));
  const open = document.querySelector('.sheet').classList.contains('gone');
  const opens = document.documentElement.classList.contains('opens');
  const parts = [box(document.querySelector('.kh3-opening .logo-whole'), 'logo'), ...all('.kh3-opening .when strong, .kh3-opening .when a > span, .kh3-opening .when .place', 'day'), ...all('.kh3-opening .name', 'name')];
  if (!open) parts.push(...all('.kh3-opening h1 .line > *', 'words'));
  if (open || !opens) {
    const faded = Number(document.querySelector('.kh3-opening .logo-whole').style.opacity || 1) < 0.1;
    if (faded) parts.shift();
    parts.push(...all('.kh3-room h2 .half', 'sentence'), ...all('.kh3-room figcaption p', 'caption'));
    const img = document.querySelector('.kh3-room .pane'); if (img) parts.push(box(img, 'photo'));
  }
  const bad = [];
  for (const [i, a] of parts.entries()) for (const b of parts.slice(i + 1)) {
    if (a.name === b.name) continue;
    const [w, h] = [Math.min(a.right, b.right) - Math.max(a.left, b.left), Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)];
    if (w > 1 && h > 1) bad.push(`${a.name} and ${b.name} by ${Math.round(w)}x${Math.round(h)}`);
  }
  // In the first window nothing is cut off at its lower edge, unless the page says it is higher than the window.
  if (opens) for (const e of parts) if (e.bottom > innerHeight + 1 || e.right > document.documentElement.clientWidth + 1 || e.top < 0) bad.push(`${e.name} leaves the window`);
  return { opens, open, bad: [...new Set(bad)] };
};

const visit = async (browser, url, w, h) => {
  const context = await browser.newContext({ viewport: { width: w, height: h }, isMobile: w < 1000, hasTouch: w < 1000, locale: 'de-DE', timezoneId: 'Europe/Berlin' });
  await context.clock.install({ time: new Date(`${DAY}T10:00:00+01:00`) });
  const page = await context.newPage();
  await page.goto(url, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(700);
  return { page, context };
};
// Looks at the opening while it is shut and, where it opens, once more at the end of its way.
const see = async (page, what, faults) => {
  const shut = await page.evaluate(look);
  faults.push(...shut.bad.map((b) => `${what}: ${b}`));
  if (!shut.opens) return shut;
  const end = await page.evaluate(() => document.querySelector('.kh3-entrance').offsetHeight - innerHeight);
  for (let i = 1; i <= 6; i += 1) { await page.evaluate((y) => scrollTo(0, y), Math.round((end * i) / 6)); await page.waitForTimeout(40); }
  await page.waitForTimeout(1100);
  const wide = await page.evaluate(look);
  if (!wide.open) faults.push(`${what}: the light has not gone up at the end of its way`);
  faults.push(...wide.bad.map((b) => `${what}, open: ${b}`));
  return shut;
};

// About a minute each. One alone: node --test --test-name-pattern="with a photo" check-fenster.mjs
for (const [name, how] of Object.entries(SITES)) {
  test(`nothing in the opening touches: ${name}`, { skip: !chromium && 'Playwright is not installed here' }, async () => {
    const browser = await chromium.launch();
    const site = await serve(buildSite({ day: DAY, ...how }).out);
    const faults = [];
    try {
      for (const [w, h] of WINDOWS) {
        const { page, context } = await visit(browser, site.url, w, h);
        const { opens } = await see(page, `${w}x${h}`, faults);
        // A low window has the room below the opening, any other behind it.
        if (opens !== (h >= 544)) faults.push(`${w}x${h}: opens is ${opens}`);
        await context.close();
      }
      // A phone is turned and turned back, a window is enlarged to 175 % and back.
      for (const [from, to] of [[[390, 844], [844, 390]], [[1440, 900], [823, 514]]]) {
        const { page, context } = await visit(browser, site.url, ...from);
        for (const [w, h] of [to, from]) {
          await page.setViewportSize({ width: w, height: h });
          await page.waitForTimeout(700);
          await page.evaluate(() => scrollTo(0, 0));
          await page.waitForTimeout(700);
          const what = `${from.join('x')} became ${w}x${h}`;
          const { opens } = await see(page, what, faults);
          if (opens !== (h >= 544)) faults.push(`${what}: opens is ${opens}`);
        }
        await context.close();
      }
    } finally { await browser.close(); site.close(); }
    assert.deepEqual(faults, []);
  });
}

test('a photo of the services stands beside the words, and right below the word on a phone', { skip: !chromium && 'Playwright is not installed here' }, async () => {
  const start = read('content/start.md').replace(/(\{#gatherings\}\n)/, `$1\n${PHOTO}`);
  const browser = await chromium.launch();
  const site = await serve(buildSite({ day: DAY, texts: { 'start.md': start } }).out);
  const faults = [];
  try {
    for (const w of [390, 820, 1024, 1440, 1920]) {
      const { page, context } = await visit(browser, site.url, w, 900);
      const { word, photo, entries, wide } = await page.evaluate(() => {
        const box = (q) => { const { left, right, top, bottom } = document.querySelector(q).getBoundingClientRect(); return { left, right, top, bottom }; };
        return { word: box('#gatherings h2'), photo: box('#gatherings .pane'), entries: box('#gatherings .where'), wide: document.documentElement.scrollWidth - innerWidth };
      });
      if (wide > 0) faults.push(`${w}: the page can be pushed sideways by ${wide}`);
      if (w >= 1024 && !(photo.left > entries.right && photo.top <= word.bottom && photo.bottom > entries.top)) faults.push(`${w}: the photo does not stand beside the words`);
      if (w < 1024 && !(photo.top >= word.bottom && photo.top - word.bottom < 60 && photo.bottom <= entries.top)) faults.push(`${w}: the photo does not stand right below the word`);
      await context.close();
    }
  } finally { await browser.close(); site.close(); }
  assert.deepEqual(faults, []);
});
