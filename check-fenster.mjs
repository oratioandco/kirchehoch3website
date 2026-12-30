// Looks at the website in real windows, first at the opening of the start page: node --test check-fenster.mjs
// The logo, the three words, the day, the place, the sentence of the room and its photo never touch, in no window, with no long name of a
// special service, and after a phone was turned or a window was enlarged. Further down: what moves while one scrolls. check.mjs needs nothing
// to install and so cannot see this. This file needs Playwright with Chromium; where there is none it says so and is skipped.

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
  // The place of a service somewhere else stands beside its day, in the first window: that is one more line.
  'the week before a service at another place': { clock: '2027-01-04' }, 'the week before a service at another place, with a photo': { clock: '2027-01-04', texts: { 'start.md': withPhoto } },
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
  const parts = [box(document.querySelector('.kh3-opening .logo-whole'), 'logo'), ...all('.kh3-opening .when strong, .kh3-opening .when a > span, .kh3-opening .when .place, .kh3-opening .when .also', 'day'), ...all('.kh3-opening .name', 'name')];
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

const visit = async (browser, url, w, h, day = DAY, more = {}) => {
  const context = await browser.newContext({ ...more, viewport: { width: w, height: h }, isMobile: w < 1000, hasTouch: w < 1000, locale: 'de-DE', timezoneId: 'Europe/Berlin' });
  if (day) await context.clock.install({ time: new Date(`${day}T10:00:00+01:00`) });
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
  for (let i = 1; i <= 6; i += 1) { await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), Math.round((end * i) / 6)); await page.waitForTimeout(40); }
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
        const { page, context } = await visit(browser, site.url, w, h, how.clock ?? DAY);
        const { opens } = await see(page, `${w}x${h}`, faults);
        // A low window has the room below the opening, any other behind it.
        if (opens !== (h >= 544)) faults.push(`${w}x${h}: opens is ${opens}`);
        await context.close();
      }
      // A phone is turned and turned back, a window is enlarged to 175 % and back.
      for (const [from, to] of [[[390, 844], [844, 390]], [[1440, 900], [823, 514]]]) {
        const { page, context } = await visit(browser, site.url, ...from, how.clock ?? DAY);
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

// Opens a page of a built website in one window after the other. Every visit gets [page, context, w, h]; what it finds goes into the list.
const inWindows = async (how, sizes, look) => {
  const browser = await chromium.launch();
  const site = await serve(buildSite({ day: DAY, ...how }).out);
  const faults = [];
  try {
    for (const [w, h, path = ''] of sizes) {
      const { page, context } = await visit(browser, site.url + path, w, h, 'clock' in how ? how.clock : how.day, { ...(how.calm ? { reducedMotion: 'reduce' } : {}), ...(how.js === false ? { javaScriptEnabled: false } : {}) });
      await look({ page, context, w, h, say: (s) => faults.push(`${w}x${h}: ${s}`) });
      await context.close();
    }
  } finally { await browser.close(); site.close(); }
  assert.deepEqual(faults, []);
};
const skip = !chromium && 'Playwright is not installed here';
// Instant, because the page lets every way glide from 0.3 seconds after it stands: a phone turned in the middle of a glide keeps no place.
const walk = (page, to, steps = 12) => page.evaluate(async ([y, n]) => {
  document.documentElement.classList.remove('glides');
  const from = scrollY;
  for (let i = 1; i <= n; i += 1) { scrollTo({ top: Math.round(from + ((y - from) * i) / n), behavior: 'instant' }); await new Promise((ok) => { setTimeout(ok, 40); }); }
}, [to, steps]);
// The share of the points at which two pictures of the same place clearly differ, 0 to 1.
const differ = (page, a, b) => page.evaluate(async (list) => {
  const [x, y] = await Promise.all(list.map(async (src) => {
    const img = new Image(); img.src = `data:image/png;base64,${src}`; await img.decode();
    const c = document.createElement('canvas'); [c.width, c.height] = [img.width, img.height];
    const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0);
    return ctx.getImageData(0, 0, c.width, c.height).data;
  }));
  let other = 0;
  for (let i = 0; i < x.length; i += 4) if (Math.max(...[0, 1, 2].map((k) => Math.abs(x[i + k] - y[i + k]))) > 6) other += 1;
  return other / (x.length / 4);
}, [a, b].map((p) => p.toString('base64')));

// The light once turned about the middle of the lower edge: at the end of its time a wedge of rosé still lay on the photo and went out at once.
test('a photo comes out from under the light whole: shortly before the end nothing of the light is left on it', { skip }, () => inWindows({}, [[390, 844], [1440, 900]], async ({ page, say }) => {
  const pane = page.locator('.kh3-sunday .pane').first();
  const at = await pane.evaluate((e) => { const img = e.querySelector('img'); img.loading = 'eager'; return e.getBoundingClientRect().top + scrollY; });
  await page.evaluate(() => { document.documentElement.classList.remove('glides'); });
  if (!await pane.evaluate((e) => e.classList.contains('waits'))) say('the photo does not wait under the light');
  await page.evaluate((y) => scrollTo(0, y - 120), at);
  await page.waitForFunction((e) => e.classList.contains('comes'), await pane.elementHandle());
  const held = (share) => pane.evaluate((e, s) => { for (const a of e.getAnimations({ subtree: true })) if (a.effect.pseudoElement === '::after') { a.pause(); const { delay, duration } = a.effect.getComputedTiming(); a.currentTime = (delay + duration) * s; } }, share);
  const shot = async () => { await page.waitForTimeout(120); return pane.screenshot(); };
  await held(0.95);
  const nearly = await shot();
  await held(0.4);
  const half = await shot();
  await pane.evaluate((e) => { for (const a of e.getAnimations({ subtree: true })) a.finish(); });
  const done = await shot();
  if (await differ(page, half, done) < 0.2) say('no light lies on the photo while it comes');
  const rest = await differ(page, nearly, done);
  if (rest > 0.002) say(`at 95 % of its time the light still lies on ${(rest * 100).toFixed(1)} % of the photo`);
}));

test('two headlines are never read at once: the words of the opening are gone before the sentence of the room comes', { skip }, () => inWindows({ texts: { 'start.md': withPhoto } }, [[390, 844], [1440, 900]], async ({ page, say }) => {
  const end = await page.evaluate(() => {
    window.both = [];
    const [entrance, words] = ['.kh3-entrance', '.still h1'].map((q) => document.querySelector(q));
    const see = () => { const o = Number(words.style.opacity || 1); if (entrance.classList.contains('passed') && o > 0.02) window.both.push(o.toFixed(2)); requestAnimationFrame(see); };
    see();
    return entrance.offsetHeight - innerHeight;
  });
  for (const to of [end, end * 0.4, end, 0]) { await walk(page, to); await page.waitForTimeout(300); }
  await page.waitForTimeout(900);
  const both = await page.evaluate(() => window.both);
  if (both.length) say(`the words were still there, at ${both.slice(0, 3)}, when the sentence had come`);
  if (await page.evaluate(() => document.querySelector('.still h1').style.opacity) !== '') say('back at the top the words are not whole');
}));

test('a page opened again further down has the paper of its header', { skip }, () => inWindows({}, [[390, 844], [1440, 900]], async ({ page, say }) => {
  await page.evaluate(() => { document.documentElement.classList.remove('glides'); scrollTo(0, document.querySelector('.kh3-entrance').offsetHeight - innerHeight + 130); });
  const paper = () => page.evaluate(() => getComputedStyle(document.querySelector('.kh3-bar')).backgroundColor);
  // On a busy machine the header takes its paper later than usual. What is checked is the page that is opened again.
  for (let i = 0; i < 20 && await paper() !== 'rgb(247, 246, 242)'; i++) await page.waitForTimeout(250);
  const first = await paper();
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(1400);
  if (await page.evaluate(() => scrollY) < 200) say('the browser did not come back to the place');
  const again = await paper();
  if (first !== 'rgb(247, 246, 242)' || again !== first) say(`the header is ${first}, and opened again ${again}`);
}));

// The browser holds on to what lies at the middle of the upper edge. That was the header, which stands still, and so it went to the top.
test('a phone that is turned stays at the place where somebody reads', { skip }, () => inWindows({}, [[390, 844], [390, 844, 'wer-wir-sind/']], async ({ page, say }) => {
  await walk(page, 2600);
  await page.waitForTimeout(500);
  const place = () => page.evaluate(() => scrollY / document.documentElement.scrollHeight);
  const before = await place();
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(900);
  const after = await place();
  if (Math.abs(after - before) > 0.12) say(`turned, it went from ${Math.round(before * 100)} % to ${Math.round(after * 100)} % of the page`);
}));

// On the start page the opening has another height then, and the place was lost by up to a window and a half.
test('on the start page the same words stand in sight after a phone was turned, and turned back', { skip }, async () => {
  for (const far of [2600, 3800, 5000, 6200]) await inWindows({}, [[390, 844]], async ({ page, say }) => {
    await walk(page, far);
    await page.waitForTimeout(900);
    const first = await page.evaluateHandle(() => [...document.querySelectorAll('.kh3-entrance ~ * :is(h2, h3, p, figure)')].find((e) => { const r = e.getBoundingClientRect(); return r.height && r.bottom > 90; }));
    const top = () => first.evaluate((e) => { const r = e.getBoundingClientRect(); return r.bottom < 60 ? `${Math.round(60 - r.bottom)} px above` : r.top > innerHeight * 0.75 ? `${Math.round(r.top - innerHeight * 0.75)} px below` : ''; });
    for (const [width, height] of [[844, 390], [390, 844]]) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(900);
      const away = await top();
      if (away) say(`from ${far}, at ${width}x${height}: "${await first.evaluate((e) => e.textContent.trim().slice(0, 30))}" stands ${away}`);
    }
  });
});

// A page that is built again comes back to the first thing in sight. An answer that still waited below its line led up to 200 px too far.
// It reloads, because after a link and back the browser here often keeps the whole page and is right in any case. And it runs without
// a clock of its own, and with a wheel: otherwise the browser remembers a number and not the thing in sight.
test('a page that is built again stands where it stood, also at a large answer', { skip }, async () => {
  for (const above of [-100, -60, 0]) await inWindows({ clock: null }, [[390, 844], [1440, 900]], async ({ page, say }) => {
    await page.evaluate(() => document.documentElement.classList.remove('glides'));
    const far = await page.evaluate((y) => document.querySelector('.kh3-answers .word').getBoundingClientRect().top + scrollY - y, above);
    await page.mouse.move(200, 400);
    for (let y = 0; y < far; y += 400) { await page.mouse.wheel(0, Math.min(400, far - y)); await page.waitForTimeout(50); }
    await page.waitForTimeout(1200);
    const place = () => page.evaluate(() => Math.round(scrollY));
    const before = await place();
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(1500);
    if (Math.abs(await place() - before) > 2) say(`${before} became ${await place()} after the page was built again`);
  });
});

// One sentence, said large: "auf den Gott," and "der in Jesus Christus" are never parted, and no line ends it with one word.
test('the sentence about the church breaks where one takes a breath', { skip }, () => inWindows({}, [[390, 844], [820, 1180], [1280, 800], [1366, 768], [1440, 900]], async ({ page, say }) => {
  const lines = await page.evaluate(() => {
    const out = [];
    for (const n of (function* walk(e) { for (const c of e.childNodes) if (c.nodeType === 3) yield c; else yield* walk(c); })(document.querySelector('.kh3-horizon h2'))) {
      for (const m of n.data.matchAll(/\S+/g)) {
        const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
        const y = r.getBoundingClientRect().top;
        if (!out.length || Math.abs(out.at(-1).y - y) > 12) out.push({ y, words: [] });
        out.at(-1).words.push(m[0]);
      }
    }
    return out.map((l) => l.words.join(' '));
  });
  if (!lines.some((l) => l.includes('auf den Gott,'))) say(`"auf den Gott," is parted: ${lines.join(' | ')}`);
  if (!lines.some((l) => l.includes('der in Jesus Christus'))) say(`"der in Jesus Christus" is parted: ${lines.join(' | ')}`);
  if (lines.some((l) => !l.includes(' '))) say(`a word stands alone: ${lines.join(' | ')}`);
}));

// The row follows the scrolling a third of a second behind. How busy the machine is must not decide here, so this follows at once.
test('the row of people shows every photo whole while it passes, with three, four or six', { skip }, async () => {
  for (const n of [3, 4, 6]) {
    const row = read('content/start.md').replace(/^::: row\n[\s\S]*?^:::$/m, `::: row\n${Array(n).fill(PHOTO.split('\n')[0]).join('\n\n')}\n:::`);
    await inWindows({ texts: { 'start.md': row } }, [[1024, 768], [1440, 900], [1920, 960]], async ({ page, say }) => {
      const { top, high } = await page.evaluate(() => {
        const list = document.querySelector('.kh3-row ul');
        window.shown = [...list.children].map(() => 0);
        const header = document.querySelector('.kh3-bar').offsetHeight;
        const see = () => {
          [...list.children].forEach((li, i) => { const r = li.getBoundingClientRect(); const w = Math.min(r.right, innerWidth) - Math.max(r.left, 0); const h = Math.min(r.bottom, innerHeight) - Math.max(r.top, header); window.shown[i] = Math.max(window.shown[i], (Math.max(0, w) * Math.max(0, h)) / (r.width * r.height)); });
          requestAnimationFrame(see);
        };
        see();
        return { top: list.getBoundingClientRect().top + scrollY, high: innerHeight };
      });
      await walk(page, top - high * 1.1, 6);
      await page.waitForFunction(() => window.gsap);
      await page.evaluate(() => { window.gsap.globalTimeline.timeScale(30); });
      await walk(page, top, 50);
      await page.waitForTimeout(700);
      const shown = await page.evaluate(() => window.shown);
      shown.forEach((s, i) => { if (s < 0.9) say(`${n} photos: of number ${i + 1} no more than ${Math.round(s * 100)} % is ever seen`); });
    });
  }
});

test('the row of people stays whole when somebody pushes it sideways and then scrolls on', { skip }, () => {
  const row = read('content/start.md').replace(/^::: row\n[\s\S]*?^:::$/m, `::: row\n${Array(5).fill(PHOTO.split('\n')[0]).join('\n\n')}\n:::`);
  return inWindows({ texts: { 'start.md': row } }, [[820, 1180], [1024, 768], [1440, 900]], async ({ page, w, h, say }) => {
    const top = await page.evaluate(() => document.querySelector('.kh3-row ul').getBoundingClientRect().top + scrollY);
    await walk(page, top - h * 0.6, 8);
    await page.waitForFunction(() => window.gsap);
    await page.evaluate(() => { window.gsap.globalTimeline.timeScale(30); document.querySelector('.kh3-row ul').parentElement.scrollLeft = 9999; });
    await walk(page, top - 80, 20);
    await page.waitForTimeout(700);
    const right = await page.evaluate(() => document.querySelector('.kh3-row li:last-child').getBoundingClientRect().right);
    if (right < w - 100) say(`the last photo ends at ${Math.round(right)}, and beside it is a hole`);
  });
});

test('the weekday of the closing invitation never stands in the line below it', { skip }, async () => {
  for (const day of ['2027-09-04', '2027-11-06', '2027-12-04']) {
    await inWindows({ day, factsText: JSON.stringify({ ...facts, brunch: { ...facts.brunch, termine: [day.replace(/\d\d$/, (d) => String(Number(d) + 1).padStart(2, '0'))] } }) }, [[1024, 768], [1200, 800], [1440, 900]], async ({ page, say }) => {
      const gap = await page.evaluate(() => {
        const [word, way] = ['.kh3-invite .weekday', '.kh3-invite .way'].map((q) => document.querySelector(q));
        const c = document.createElement('canvas').getContext('2d'); const s = getComputedStyle(word); c.font = `${s.fontStyle} ${s.fontSize} ${s.fontFamily}`;
        const range = document.createRange(); range.selectNodeContents(word); const line = range.getBoundingClientRect(); const m = c.measureText(word.textContent);
        const base = line.top + (line.height - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) / 2 + m.fontBoundingBoxAscent;
        return way.getBoundingClientRect().top - (base + m.actualBoundingBoxDescent);
      });
      if (gap < 4) say(`${day}: ${Math.round(gap)} px between the weekday and the words below it`);
    });
  }
});

// "Bauen.", "Essen." and "Singen." may each have a photo or none.
test('on the page about the brunch no photo ever covers words, with none, one, two or three of them', { skip }, async () => {
  const brunch = read('content/brunch.md');
  for (const words of [[], ['Bauen'], ['Essen'], ['Singen'], ['Bauen', 'Essen'], ['Bauen', 'Singen'], ['Bauen', 'Essen', 'Singen']]) {
    const text = words.reduce((s, w) => s.replace(new RegExp(`^### \\*?${w}\\.\\*?\\n(\\^.*\\n)?`, 'm'), `$&${PHOTO.split('\n')[0]}\n`), brunch);
    await inWindows({ texts: { 'brunch.md': text } }, [[820, 1180, 'brunch/'], [1440, 900, 'brunch/']], async ({ page, say }) => {
      const bad = await page.evaluate(() => {
        const list = document.querySelector('.kh3-steps');
        const photos = [...list.querySelectorAll('.pane')].map((e) => e.getBoundingClientRect());
        const lines = [...list.querySelectorAll('.words')].flatMap((e) => { const r = document.createRange(); r.selectNodeContents(e.querySelector('.text')); return [[e.querySelector('h3').textContent, e.querySelector('h3').getBoundingClientRect()], ...[...r.getClientRects()].map((x) => [e.querySelector('h3').textContent, x])]; });
        const next = document.querySelector('.kh3-large').getBoundingClientRect();
        const cross = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
        return [...new Set(lines.filter(([, r]) => photos.some((p) => cross(p, r)) || cross(next, r)).map(([n]) => n)), ...(photos.some((p) => cross(p, next)) ? ['a photo and the light below'] : [])];
      });
      if (bad.length) say(`photos below ${words.join(', ') || 'none'}: covered are ${bad.join(', ')}`);
    });
  }
});

// The headline stands in lines that never break. A longer word than today's makes all of them smaller, on the narrowest phone too.
test('a long word in the opening becomes smaller and stays on the screen, and today no word has to', { skip }, async () => {
  const long = read('content/start.md').replace('# Glaube. Liebe. *Hoffnung.*', '# Glaube. Liebe. *Zusammengehörigkeit.*');
  for (const [texts, smaller] of [[{ 'start.md': long }, true], [{}, false]]) {
    await inWindows({ texts }, [[320, 568], [390, 844], [820, 1180], [1440, 900]], async ({ page, w, say }) => {
      const { lines, side, shrunk, wide } = await page.evaluate(() => {
        const h = document.querySelector('.kh3-opening h1');
        const lines = [...h.querySelectorAll('.line > *')].map((e) => { const words = document.createRange(); words.selectNodeContents(e); const { left, right } = words.getBoundingClientRect(); return [e.textContent, Math.round(left), Math.round(right)]; });
        return { lines, side: document.documentElement.clientWidth, shrunk: h.style.fontSize !== '', wide: document.documentElement.scrollWidth - innerWidth };
      });
      if (lines.length < 3) say(`${lines.length} lines`);
      for (const [word, left, right] of lines) if (left < 0 || right > side) say(`"${word}" stands from ${left} to ${right} of ${side}`);
      if (wide > 0) say(`the page can be pushed sideways by ${wide}`);
      if (w < 600 && shrunk !== smaller) say(smaller ? 'the long word is as large as a short one' : 'the words of today are made smaller');
    });
  }
});

// On a bad night nobody looks for a number: it stands in the first window, on a small phone too, above the church's own mailbox.
test('the emergency number stands in the first window of the page for somebody to talk to', { skip }, () => inWindows({}, [[320, 568, 'reden/'], [360, 640, 'reden/'], [375, 553, 'reden/'], [390, 664, 'reden/'], [390, 844, 'reden/'], [1440, 900, 'reden/']], async ({ page, h, say }) => {
  const { bottom, before } = await page.evaluate(() => { const [call, mail] = ['main a[href="tel:112"]', 'main a[href^="mailto:"]'].map((q) => document.querySelector(q).getBoundingClientRect()); return { bottom: call.bottom, before: call.bottom <= mail.top }; });
  if (bottom > h - 8) say(`112 ends at ${Math.round(bottom)} of ${h}`);
  if (!before) say('the mailbox stands above 112');
}));

// Without movement the words of the opening scroll away, and the clear header stood still: they ran through each other.
test('where nothing opens, no word of the opening ever runs through the header', { skip }, () => inWindows({ calm: true }, [[390, 844], [820, 1180], [1440, 900]], async ({ page, say }) => {
  if (await page.evaluate(() => document.documentElement.classList.contains('opens'))) say('the light opens although no movement is wanted');
  // While the header is clear, it goes with the words: they keep the distance they had at the top.
  const apart = () => page.evaluate(() => {
    const bar = document.querySelector('.kh3-bar');
    const { bottom } = bar.getBoundingClientRect();
    if (bottom < 1 || !/rgba\(.*, 0\)|transparent/.test(getComputedStyle(bar).backgroundColor)) return null;
    return Math.round(document.querySelector('.kh3-opening h1').getBoundingClientRect().top - bottom);
  });
  const first = await apart();
  if (first === null) say('the header is not clear at the top');
  for (let y = 60; y < 1500; y += 60) {
    await page.evaluate((to) => { document.documentElement.classList.remove('glides'); scrollTo(0, to); }, y);
    await page.waitForTimeout(400);
    const now = await apart();
    if (now !== null && Math.abs(now - first) > 1) { say(`at ${y} the words have come ${first - now} px closer to the clear header`); break; }
  }
}));

// The turning layer of light was too small: its own corner came into the window as a sharp white wedge, and there the page rests.
test('no edge of the light ever shows in the window while it turns', { skip }, () => inWindows({}, [[390, 664], [820, 1180], [1024, 768], [1440, 900]], async ({ page, w, h, say }) => {
  for (const y of [100, 160, 320]) {
    await walk(page, y, 4);
    await page.waitForTimeout(1900);
    const shot = (await page.screenshot({ type: 'png' })).toString('base64');
    // Along the upper edge and down both sides the colour changes by a breath from one square to the next (the light has a grain), never by a step.
    const step = await page.evaluate(async ([src, high]) => {
      const img = new Image(); img.src = `data:image/png;base64,${src}`; await img.decode();
      const c = document.createElement('canvas'); [c.width, c.height] = [img.width, img.height];
      const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0);
      const square = (x, at) => { const { data } = ctx.getImageData(x, at, 16, 16); return [0, 1, 2].map((k) => { let sum = 0; for (let i = k; i < data.length; i += 4) sum += data[i]; return sum / 256; }); };
      const row = (n, at) => Array.from({ length: n }, (_, i) => square(...at(i)));
      const all = [row(Math.floor(c.width / 16), (i) => [i * 16, 0]), row(high, (i) => [0, i * 16]), row(high, (i) => [c.width - 16, i * 16])];
      return Math.round(Math.max(...all.flatMap((l) => l.slice(1).map((q, i) => Math.max(...q.map((v, k) => Math.abs(v - l[i][k])))))));
    }, [shot, Math.floor((h * 0.4) / 16)]);
    if (step > 12) say(`after ${y} px a step of ${step} in the colour at the edge of the window`);
  }
}));

// The words of the day come with the script. What they need is reserved in the style sheet, or the light jumps up when they arrive.
test('the paper of the opening is high enough for its lines, before the script and without it', { skip }, async () => {
  for (const how of [{ calm: true, clock: null, js: false }, { clock: DAY }, { clock: '2027-01-04' }, { clock: '2027-01-11' }]) await inWindows(how, [[320, 568], [375, 553], [390, 664], [390, 844], [600, 900], [820, 1180], [1024, 768], [1440, 900], [1920, 1080]], async ({ page, say }) => {
    const { least, need } = await page.evaluate(() => { const g = document.querySelector('.kh3-opening .ground'); const least = parseFloat(getComputedStyle(g).minHeight); g.style.minHeight = 0; return { least: Math.round(least), need: g.offsetHeight }; });
    if (need > least + 1) say(`${how.clock ?? 'without script'}: ${need} px are needed and ${least} are reserved`);
  });
});

// A lying photo is the first photo most churches have. It stood a little narrower than the words above it.
test('a lying photo in the room of the start page fills its column on a phone', { skip }, () => inWindows({ texts: { 'start.md': withPhoto } }, [[360, 740], [390, 844], [430, 932]], async ({ page, w, say }) => {
  const wide = await page.evaluate(() => document.querySelector('.kh3-room.lying .pane').getBoundingClientRect().width);
  if (Math.abs(wide - (w - 48)) > 1) say(`the photo is ${Math.round(wide)} px wide`);
}));

// A thumb that lifts moves back by a hair. The light took that for a change of mind and fell shut under it.
test('the light does not turn around for a hair, and does for a real way back', { skip }, () => inWindows({}, [[390, 844], [1440, 900]], async ({ page, say }) => {
  const end = await page.evaluate(() => document.querySelector('.kh3-entrance').offsetHeight - innerHeight);
  const gone = () => page.evaluate(() => document.querySelector('.sheet').classList.contains('gone'));
  await walk(page, end * 0.6);
  await page.waitForTimeout(1200);
  if (!await gone()) say('the light has not gone up at 60 % of its way');
  await walk(page, end * 0.6 - 6, 2);
  await page.waitForTimeout(1200);
  if (!await gone()) say('six pixels back, and the light falls shut');
  await walk(page, 0);
  await page.waitForTimeout(1200);
  if (await gone()) say('back at the top the light is still up');
}));

// The paper of the opening is higher when a special service is announced. What is left was too little for four lines, and the sentence shrank.
test('the sentence beside a lying photo is never smaller on a larger phone, also when a special service is announced', { skip }, async () => {
  const sizes = [];
  const special = { ...facts, besondere_gottesdienste: [{ datum: '2027-01-10', uhrzeit: '10:30', name: 'Gottesdienst zur Allianz-Gebetswoche', ort: 'Beispielkirche, Musterstraße 12, 13156 Berlin', sonntag: 'entfaellt' }] };
  await inWindows({ factsText: JSON.stringify(special), texts: { 'start.md': withPhoto } }, [[360, 740], [360, 780], [375, 812], [390, 844], [412, 915], [430, 932]], async ({ page, w }) => { sizes.push([w, await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.kh3-room h2')).fontSize))]); });
  for (const [i, [w, size]] of sizes.entries()) if (i) assert.ok(size >= sizes[i - 1][1] - 0.5, `${sizes[i - 1]} and then ${[w, size]}`);
});

// WCAG 1.4.12: letters and words further apart, as some people need them.
test('with more room between letters no headline leaves the window', { skip }, () => inWindows({}, ['', 'brunch/', 'wer-wir-sind/', 'english/', 'gottesdienst/', 'kontakt/'].flatMap((p) => [[390, 844, p], [820, 1180, p]]), async ({ page, w, h, say }) => {
  await page.addStyleTag({ content: '*{letter-spacing:.12em!important;word-spacing:.16em!important;line-height:1.5!important}' });
  await page.setViewportSize({ width: w, height: h - 1 });
  await page.waitForTimeout(500);
  // By the width that was asked for: a phone zooms out until everything has room, and innerWidth grows with it.
  const out = await page.evaluate((width) => {
    const all = [...document.querySelectorAll('main :is(h1, h2, h3, .tag, .word)')].flatMap((e) => { const r = document.createRange(); r.selectNodeContents(e); return [...r.getClientRects()].filter((x) => x.right > width + 1 || x.left < -8).map(() => e.textContent.trim().slice(0, 30)); });
    return { all: [...new Set(all)], wide: document.documentElement.scrollWidth - width };
  }, w);
  if (out.all.length) say(`cut off: ${out.all.join(', ')}`);
  if (out.wide > 0) say(`the page can be pushed sideways by ${out.wide}`);
}));

// Letters twice as large, as many people set them on their phone.
test('with letters twice as large a mail address never breaks inside a word, and a small word keeps clear of the large one', { skip }, () => inWindows({}, [[360, 740], [390, 844], [390, 844, 'kontakt/'], [390, 844, 'reden/']], async ({ page, w, h, say }) => {
  await page.addStyleTag({ content: 'html{font-size:200%!important}' });
  await page.setViewportSize({ width: w, height: h - 1 });
  await page.waitForTimeout(600);
  const { grown, broken, close } = await page.evaluate(() => {
    const broken = [];
    for (const a of document.querySelectorAll('a[href^="mailto:"]')) for (const n of a.childNodes) if (n.nodeType === 3) for (const m of n.data.matchAll(/[a-z0-9]+/g)) {
      const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
      if (new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size > 1) broken.push(m[0]);
    }
    const close = [...document.querySelectorAll('.hoch')].filter((e) => { const [word, tag] = [e.querySelector('h1,h2,h3'), e.querySelector('.tag')].map((x) => x?.getBoundingClientRect()); return tag && tag.top > word.top + 10 && tag.top < word.bottom + 2; }).map((e) => e.textContent.trim().slice(0, 30));
    return { grown: document.documentElement.classList.contains('grown'), broken: [...new Set(broken)], close };
  });
  if (!grown) say('the page has not noticed the large letters');
  if (broken.length) say(`broken inside: ${broken}`);
  if (close.length) say(`too close below the word: ${close}`);
}));

// With large letters the sign, which is the way to the start page, was gone in every window up to a tablet, also where it had room.
test('with large letters the sign stays in the header and in the menu wherever it has room, and touches no word', { skip }, async () => {
  const browser = await chromium.launch();
  const site = await serve(buildSite({ day: DAY }).out);
  const faults = [];
  try {
    for (const how of ['by the browser', 'the words alone']) for (const [w, size, bar, sheet] of [[320, 16, 1, 1], [390, 24, 1, null], [320, 32, 0, 0], [360, 32, 0, 0], [768, 32, 1, 1], [1100, 24, 1, 1]]) {
      const context = await browser.newContext({ viewport: { width: w, height: 700 }, reducedMotion: 'reduce', locale: 'de-DE', timezoneId: 'Europe/Berlin' });
      const page = await context.newPage();
      if (how === 'by the browser') { const cdp = await context.newCDPSession(page); await cdp.send('Page.enable'); await cdp.send('Page.setFontSizes', { fontSizes: { standard: size, fixed: size } }); }
      await page.goto(`${site.url}gottesdienst/`, { waitUntil: 'load' });
      if (how !== 'by the browser') { await page.addStyleTag({ content: `html{font-size:${size * 6.25}%!important}` }); await page.setViewportSize({ width: w - 1, height: 700 }); }
      await page.waitForTimeout(400);
      const row = (q) => page.evaluate((s) => {
        const boxes = [...document.querySelector(s).children].flatMap((e) => (e.matches('div') ? [...e.children] : [e])).filter((e) => e.offsetWidth).map((e) => { const r = e.getBoundingClientRect(); return { sign: e.matches('.logo'), left: r.left, right: r.right, top: r.top, bottom: r.bottom }; });
        const touch = boxes.some((a, i) => boxes.slice(i + 1).some((b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1));
        return { sign: Number(boxes.some((b) => b.sign)), touch };
      }, q);
      const found = [await row('.kh3-bar nav')];
      await page.click('.kh3-bar .menu');
      await page.waitForTimeout(600);
      found.push(await row('.kh3-sheet .top'));
      for (const [i, [where, wanted]] of [['header', bar], ['menu', sheet]].entries()) {
        if (found[i].touch) faults.push(`${w} px, letters of ${size}, ${how}: two things touch in the ${where}`);
        if (wanted !== null && found[i].sign !== wanted) faults.push(`${w} px, letters of ${size}, ${how}: the sign in the ${where} is ${found[i].sign ? 'there' : 'gone'}`);
      }
      await context.close();
    }
  } finally { await browser.close(); site.close(); }
  assert.deepEqual(faults, []);
});

// The month of a date stood 12 px outside, a question 9 px, and mail addresses broke in the middle of "berlin".
test('on the narrowest phone with letters twice as large nothing sticks out, and the emergency number stays in the first window', { skip }, async () => {
  const browser = await chromium.launch();
  const site = await serve(buildSite({ day: DAY }).out);
  const faults = [];
  try {
    for (const [w, h, size, paths] of [[320, 640, 32, ['brunch/', 'gruppen/', 'gottesdienst/', 'english/', 'alphakurs/', 'freizeit/']], [390, 664, 24, ['reden/', 'kinder-schuetzen/']]]) for (const path of paths) {
      const context = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce', locale: 'de-DE', timezoneId: 'Europe/Berlin' });
      const page = await context.newPage();
      const cdp = await context.newCDPSession(page);
      await cdp.send('Page.enable');
      await cdp.send('Page.setFontSizes', { fontSizes: { standard: size, fixed: size } });
      await page.goto(site.url + path, { waitUntil: 'load' });
      await page.waitForTimeout(400);
      const { wide, broken, call } = await page.evaluate(() => {
        const broken = [];
        for (const a of document.querySelectorAll('a[href^="mailto:"]')) for (const n of a.childNodes) if (n.nodeType === 3 && /berlin$/.test(n.data)) { const r = document.createRange(); r.selectNodeContents(n); if (new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size > 1) broken.push(a.textContent); }
        return { wide: document.documentElement.scrollWidth - document.documentElement.clientWidth, broken, call: document.querySelector('main a[href^="tel:11"]')?.getBoundingClientRect().bottom };
      });
      if (wide > 0) faults.push(`${path}: the page can be pushed sideways by ${wide}`);
      if (broken.length) faults.push(`${path}: broken inside the ending: ${broken}`);
      if (h === 664 && !(call <= h)) faults.push(`${path}: the emergency number ends at ${Math.round(call)} of ${h}`);
      await context.close();
    }
  } finally { await browser.close(); site.close(); }
  assert.deepEqual(faults, []);
});

// With letters twice as large the invitation is higher than the window is, and the turned light ended in a hard corner inside it.
// The script that turns the light only arrives when a light comes near. Whoever jumps there sees the light before the script is there.
test('whoever jumps to the end of a page on a slow line sees the light stand, and it never snaps back', { skip }, async () => {
  const browser = await chromium.launch();
  const site = await serve(buildSite({ day: DAY }).out);
  try {
    const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
    await page.route(/gsap|ScrollTrigger/, async (route) => { await new Promise((ok) => { setTimeout(ok, 600); }); await route.continue(); });
    await page.goto(`${site.url}brunch/`, { waitUntil: 'load' });
    await page.keyboard.press('End');
    const { step, came } = await page.evaluate(async () => {
      const beams = [...document.querySelectorAll('.kh3-invite .rays i')];
      const turns = () => beams.map((e) => { const m = new DOMMatrix(getComputedStyle(e).transform); return Math.atan2(m.b, m.a) * 180 / Math.PI; });
      let [before, step] = [turns(), 0];
      for (const end = performance.now() + 4000; performance.now() < end;) {
        await new Promise((ok) => { requestAnimationFrame(ok); });
        const now = turns();
        step = Math.max(step, ...now.map((t, i) => Math.abs(t - before[i])));
        before = now;
      }
      return { step, came: Boolean(window.ScrollTrigger) };
    });
    assert.ok(came, 'the script has arrived');
    assert.ok(step < 5, `the light jumps by ${Math.round(step)} degrees`);
  } finally { await browser.close(); site.close(); }
});

test('the light of the invitation reaches over its whole field, also with letters twice as large in a low window', { skip }, async () => {
  const browser = await chromium.launch();
  const site = await serve(buildSite({ day: DAY }).out);
  const faults = [];
  try {
    for (const [w, h] of [[667, 375], [740, 360], [844, 390], [1000, 1000], [1024, 768], [390, 844], [1440, 900]]) for (const size of [16, 24, 32]) {
      const context = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
      const page = await context.newPage();
      const cdp = await context.newCDPSession(page);
      await cdp.send('Page.enable');
      await cdp.send('Page.setFontSizes', { fontSizes: { standard: size, fixed: size } });
      await page.goto(`${site.url}kontakt/`, { waitUntil: 'load' });
      await page.waitForTimeout(300);
      // From the corner the light comes from to the farthest corner of the field, against the length of the light.
      const { far, need } = await page.evaluate(() => {
        const field = document.querySelector('.kh3-invite');
        const rays = field.querySelector('.rays');
        const [f, r] = [field, rays].map((e) => e.getBoundingClientRect());
        const probe = document.createElement('i');
        probe.style.cssText = 'position:absolute;width:var(--far)';
        rays.append(probe);
        const far = probe.offsetWidth;
        probe.remove();
        return { far, need: Math.max(...[f.left, f.right].flatMap((x) => [f.top, f.bottom].map((y) => Math.hypot(x - r.left, y - r.bottom)))) };
      });
      if (far < need) faults.push(`${w}x${h}, letters of ${size}: ${Math.round(far)} of ${Math.round(need)} px`);
      await context.close();
    }
  } finally { await browser.close(); site.close(); }
  assert.deepEqual(faults, []);
});

// WCAG 2.5.8 asks for 24 px. A link inside a sentence was as low as its letters.
test('every link in a sentence is high enough for a finger', { skip }, () => inWindows({}, ['', 'gottesdienst/', 'kinder/', 'reden/', 'alphakurs/', 'english/'].map((p) => [390, 844, p]), async ({ page, say }) => {
  const low = await page.evaluate(() => [...document.querySelectorAll('main :is(p,li) a')].filter((a) => [...a.getClientRects()].some((r) => r.width > 1 && r.height < 24)).map((a) => a.textContent.trim().slice(0, 30)));
  if (low.length) say(`too low: ${low}`);
}));

// The ear of the g ran into the crossbar of the t. The pair is part of the font (umzug/schriften.py).
test('g and t stand apart in every cut of the large type', { skip }, () => inWindows({}, [[1440, 900]], async ({ page, say }) => {
  const tight = await page.evaluate(() => { const c = document.createElement('canvas').getContext('2d'); return ['400', '700', 'italic 400'].filter((cut) => { c.font = `${cut} 200px "KH3 Serif"`; return c.measureText('gt').width - c.measureText('g').width - c.measureText('t').width < 4; }); });
  if (tight.length) say(`no room between g and t in ${tight}`);
}));

test('a very long word in a sentence said large breaks and is not cut off', { skip }, () => {
  const text = read('content/taufe.md').replace(/(::: large\n)[^\n]+/, '$1Verantwortungsgemeinschaftsversammlung, *und Mitgliederversammlungsvorbereitung für alle.*');
  assert.notEqual(text, read('content/taufe.md'));
  return inWindows({ texts: { 'taufe.md': text } }, [[320, 568, 'taufe/'], [390, 844, 'taufe/'], [820, 1180, 'taufe/']], async ({ page, say }) => {
    const far = await page.evaluate(() => { const r = document.createRange(); r.selectNodeContents(document.querySelector('.kh3-large p')); return Math.max(...[...r.getClientRects()].map((x) => x.right)) - document.documentElement.clientWidth; });
    if (far > 0) say(`it leaves the window by ${Math.round(far)}`);
  });
});

test('what is said about the one example photo stands right below it, and words without photos have one size', { skip }, async () => {
  await inWindows({}, [[390, 844], [820, 1180], [1440, 900]], async ({ page, say }) => {
    const gap = await page.evaluate(() => { const n = document.querySelector('.kh3-sunday .kh3-photo-note'); return n && n.getBoundingClientRect().top - document.querySelector('.kh3-sunday .pane').getBoundingClientRect().bottom; });
    if (gap === null || gap < 0 || gap > 20) say(`${gap} px between the photo and what is said about it`);
  });
  const none = read('content/brunch.md').replace(/(\n### [^\n]*\n(?:\^[^\n]*\n)?)!\[[^\n]*\n/g, '$1');
  await inWindows({ texts: { 'brunch.md': none } }, [[390, 844, 'brunch/'], [820, 1180, 'brunch/'], [1440, 900, 'brunch/']], async ({ page, say }) => {
    const sizes = await page.evaluate(() => [...document.querySelectorAll('.kh3-steps h3')].map((e) => Math.round(parseFloat(getComputedStyle(e).fontSize))));
    if (new Set(sizes).size !== 1) say(`three sizes for three words: ${sizes}`);
  });
});

// The large closing once stood on wide windows only. On a phone the same sentence was a bold line in a ruled box.
test('on a phone the end of a page is as large and calm as on a wide window', { skip }, () => inWindows({}, ['kinder/', 'taufe/', 'paare/', 'kontakt/', 'english/', 'freizeit/'].flatMap((p) => [[390, 844, p], [820, 1180, p]]), async ({ page, say }) => {
  const { voice, heading, box, left, line, under } = await page.evaluate(() => {
    const type = (e) => { const s = getComputedStyle(e); return [s.fontFamily.split(',')[0], s.fontWeight, s.fontSize].join(' '); };
    const [first, next] = ['.kh3-closing .kh3-next:not(.kh3-next--long)>p:first-child:not(.kh3-go)', '.kh3-closing .kh3-next'].map((q) => document.querySelector(q));
    // The headline of an ordinary section: the ones in the light are a question above a large sentence, the bold ones are names.
    const h2 = [...document.querySelectorAll('main :is(.kh3-section, .kh3-short) h2')].find((e) => !e.closest('.kh3-large') && getComputedStyle(e).fontWeight === '400');
    const s = getComputedStyle(next);
    const also = [...document.querySelectorAll('.kh3-closing .kh3-also')].filter((e) => e.previousElementSibling || e.closest('.kh3-closing').previousElementSibling?.classList.contains('kh3-closing'));
    return { voice: first && type(first), heading: type(h2), box: [s.borderLeftWidth, s.borderTopWidth, s.paddingLeft].map(parseFloat).filter(Boolean), left: next.getBoundingClientRect().left, line: h2.getBoundingClientRect().left, under: also.filter((e) => !parseFloat(getComputedStyle(e).borderTopWidth)).length };
  });
  if (voice && voice !== heading) say(`the closing is ${voice}, a section ${heading}`);
  if (box.length || Math.abs(left - line) > 1) say(`the closing stands in a box or ${Math.round(left - line)} px away from the line of the sections`);
  if (under) say('no hairline above the last row');
}));

test('on a wide window the end of a page begins at the left like every section', { skip }, () => inWindows({}, ['kinder/', 'taufe/', 'paare/', 'kontakt/', 'english/'].map((p) => [1440, 900, p]), async ({ page, say }) => {
  const { head, line, text, go } = await page.evaluate(() => { const left = (q) => Math.round(document.querySelector(q).getBoundingClientRect().left); return { head: left('.kh3-closing .kh3-next>p:first-child'), line: left('main .kh3-section h2, main .kh3-short h2'), text: left('.kh3-closing .kh3-next>:nth-child(2)'), go: document.querySelector('.kh3-closing .kh3-next .kh3-go a') !== null }; });
  if (Math.abs(head - line) > 1 || text <= head + 300 || !go) say(`the closing begins at ${head}, the sections at ${line}, what to do at ${text}`);
}));

// On paper no script measures again: whatever the paper below the edge has to hold, the sign stays clear of the words above it.
test('on paper the sign never runs into the words, and a question stays with its answer', { skip }, () => inWindows({}, [[680, 500], [680, 1000], [1040, 700]], async ({ page, say }) => {
  await page.emulateMedia({ media: 'print' });
  const { apart, split } = await page.evaluate(() => {
    document.querySelector('.kh3-opening .ground').append(Object.assign(document.createElement('p'), { style: 'height:16rem' }));
    const [sign, words] = ['.logo-whole', 'h1'].map((q) => document.querySelector(`.kh3-opening ${q}`).getBoundingClientRect());
    return { apart: Math.round(sign.top - words.bottom), split: [...document.querySelectorAll('.kh3-answer,.hoch')].filter((e) => getComputedStyle(e).breakInside !== 'avoid').length };
  });
  if (apart < -8) say(`the sign reaches ${-apart} px into the words`);
  if (split) say(`${split} questions or days can lose what belongs to them at the end of a sheet`);
}));

// Seen in the engine of Safari: the letters that stand in until the own ones arrive were wider, the page took them for enlarged ones, and
// the light of the opening stood still for the whole visit. Here the stand-ins are made wide on purpose, because every machine has others.
test('on a slow line, with wide letters standing in for the own ones, the light of the opening still turns', { skip }, async () => {
  const browser = await chromium.launch();
  const { out } = buildSite({ day: DAY });
  const site = await serve({ ...out, 'index.html': String(out['index.html']).replace(/size-adjust:[\d.]+%/g, 'size-adjust:150%') });
  try {
    for (const late of [true, false]) {
      const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
      await page.route(/\.woff2/, async (route) => { if (late) await new Promise((ok) => { setTimeout(ok, 1500); }); await route.continue(); });
      await page.goto(site.url, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(400);
      if (late) assert.ok(await page.evaluate(() => !document.fonts.check('40px "KH3 Serif"')), 'the own letters are still on their way');
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(400);
      assert.deepEqual(await page.evaluate(() => ['opens', 'grown'].map((c) => document.documentElement.classList.contains(c))), [true, false], late ? 'the letters came late' : 'the letters came at once');
      await page.context().close();
    }
  } finally { await browser.close(); site.close(); }
});
