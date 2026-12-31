// Takes the pictures that are shown when a link is forwarded: node vorschau.mjs
//
// The build works out what each one has to show (build/teilen.mjs). Here a browser takes those whose words, light or type have changed since,
// or all of them with --alle, and writes their marks into images/vorschau.json. It needs Playwright, as check-fenster.mjs does. The server that
// publishes has no browser: until somebody runs this, a page whose picture is out of date is forwarded with the picture of the start page.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSite } from './build.mjs';
import { pictureOf } from './build/teilen.mjs';

const ROOT = dirname(fileURLToPath(import.meta.url));
const MOST = 98000; // bytes: WhatsApp leaves out a picture that is much heavier
const chromium = (() => {
  for (const from of [join(ROOT, 'x.js'), join(dirname(process.execPath), '../lib/node_modules/x.js')]) try { return createRequire(from)('playwright').chromium; } catch { /* the next place */ }
  return null;
})();
if (!chromium) {
  console.error('Für die Bilder braucht es Playwright mit einem Chromium. Auf diesem Rechner gibt es das nicht.');
  process.exit(1);
}

const { shares } = buildSite();
const file = join(ROOT, 'images/vorschau.json');
const marks = JSON.parse(readFileSync(file, 'utf8'));
const old = shares.filter((s) => process.argv.includes('--alle') || marks[s.name] !== s.mark || !existsSync(join(ROOT, pictureOf(s.name))));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
try {
  for (const s of old) {
    const TYPES = { '.woff2': 'font/woff2', '.html': 'text/html; charset=utf-8' };
    await page.unrouteAll();
    await page.route('**/*', (r) => {
      const path = new URL(r.request().url()).pathname;
      return r.fulfill(path === '/' ? { contentType: TYPES['.html'], body: s.html } : { contentType: TYPES[extname(path)] ?? 'text/plain', body: readFileSync(join(ROOT, path)) });
    });
    await page.goto('http://vorschau.invalid/', { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    // Nothing may be cut off or lie on something else: a longer word than today's is told here and not seen by somebody in a chat.
    const bad = await page.evaluate(() => {
      const box = (q) => { const e = document.querySelector(q); if (!e) return null; const r = document.createRange(); r.selectNodeContents(e); const { left, right, top, bottom } = e.matches('svg') ? e.getBoundingClientRect() : r.getBoundingClientRect(); return { q, left, right, top, bottom }; };
      const parts = ['.word h1', '.word .tag', '.voice', '.sign', '.fact'].map(box).filter(Boolean);
      const out = parts.filter((p) => p.left < 30 || p.right > 1170 || p.top < 0 || p.bottom > 625).map((p) => `${p.q} ragt hinaus`);
      const [voice, sign, fact] = ['.voice', '.sign', '.fact'].map((q) => parts.find((p) => p.q === q));
      for (const p of [voice, fact]) if (p && p.left < sign.right + 24) out.push(`${p.q} liegt auf dem Zeichen`);
      return out;
    });
    if (bad.length) throw new Error(`${s.name}: ${bad.join(', ')}. Das Bild ist nicht gemacht.`);
    let quality = 90;
    let shot;
    do { shot = await page.screenshot({ type: 'jpeg', quality }); quality -= 4; } while (shot.length > MOST);
    writeFileSync(join(ROOT, pictureOf(s.name)), shot);
    marks[s.name] = s.mark;
    console.log(`${pictureOf(s.name)}, ${Math.round(shot.length / 1000)} KB`);
  }
} finally { await browser.close(); }
writeFileSync(file, `${JSON.stringify(Object.fromEntries(shares.map((s) => [s.name, marks[s.name]])), null, 2)}\n`);
console.log(old.length ? 'Fertig. Jetzt noch einmal bauen: node build.mjs' : 'Alle Bilder stimmen noch.');
