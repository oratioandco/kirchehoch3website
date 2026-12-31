// Opens the photo window of the form in a real browser and puts photos through it: node --test check-foto-fenster.mjs
// The same rules for the page as in the form (admin/index.html), so that a request to anywhere else would show. It needs Playwright with Chromium,
// as check-fenster.mjs does; where there is none it is skipped. The photos are painted here, nobody is on them.

import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, extname, join } from 'node:path';
import { after, before, test } from 'node:test';

const ROOT = import.meta.dirname;
const chromium = (() => {
  for (const from of [join(ROOT, 'x.js'), join(dirname(process.execPath), '../lib/node_modules/x.js')]) try { return createRequire(from)('playwright').chromium; } catch { /* the next place */ }
  return null;
})();
const skip = chromium ? false : 'Playwright mit Chromium ist nicht installiert.';

const TYPES = { '.mjs': 'text/javascript', '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html; charset=utf-8' };
const csp = /http-equiv="Content-Security-Policy" content="([^"]*)"/.exec(readFileSync(join(ROOT, 'admin/index.html'), 'utf8'))[1];
const PAGE = `<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="${csp}"><link rel="stylesheet" href="stil.css"><title>Probe</title><body><script type="module" src="probe.js"></script></body></html>`;
const SCRIPT = `import { askPhoto } from './js/foto.mjs';
askPhoto({ shape: JSON.parse(new URLSearchParams(location.search).get('shape')), use: async (got) => { window.got = got; } }).then(() => { window.shut = true; });
// The photos for the trial: a table with a white cloth in the middle, a red box on the left and a blue one on the right.
window.paint = async (w, h, [r, g, b], grey) => {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const x = c.getContext('2d');
  const put = (rgb, ...box) => { const l = grey ? [0, 1, 2].map(() => rgb[0] * 0.3 + rgb[1] * 0.6 + rgb[2] * 0.1) : rgb; x.fillStyle = 'rgb(' + [l[0] * r, l[1] * g, l[2] * b].map(Math.round).join() + ')'; x.fillRect(...box); };
  put([150, 110, 75], 0, 0, w, h);
  for (let i = 0; i < 40; i += 1) put([120 + (i % 5) * 12, 90 + (i % 5) * 9, 60 + (i % 5) * 6], (w * i) / 40, 0, w / 80, h);
  put([235, 235, 232], w * 0.3, h * 0.3, w * 0.4, h * 0.4);
  put([200, 60, 50], w * 0.02, h * 0.4, w * 0.12, h * 0.2);
  put([60, 90, 170], w * 0.86, h * 0.4, w * 0.12, h * 0.2);
  const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.9));
  return [...new Uint8Array(await blob.arrayBuffer())];
};
// What came out: size, and the colour at a place of it, given as a share.
window.look = async (i, at) => { const img = await createImageBitmap(got.files[i][1]); const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height }); const x = c.getContext('2d'); x.drawImage(img, 0, 0); return { size: [img.width, img.height], colours: at.map(([l, t]) => [...x.getImageData(l * img.width, t * img.height, 1, 1).data].slice(0, 3)) }; };
window.bytes = async (i) => [...new Uint8Array(await got.files[i][1].arrayBuffer())];`;
const PLACE = { widths: [432, 864, 1088], ratio: [4, 5] };
const HEAD = { widths: [544, 816, 1088], ratio: [5, 4], fixed: true };
const [DAY, LAMP] = [[1, 1, 1], [1.08, 0.97, 0.62]];

let browser; let server; let base;
before(async () => {
  if (skip) return;
  server = createServer((req, res) => {
    const p = new URL(req.url, 'http://x').pathname;
    const made = { '/admin/probe.html': PAGE, '/admin/probe.js': SCRIPT }[p];
    const file = join(ROOT, p);
    if (!made && (!existsSync(file) || statSync(file).isDirectory())) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': TYPES[extname(p)] ?? 'application/octet-stream' }).end(made ?? readFileSync(file));
  });
  await new Promise((ok) => { server.listen(0, '127.0.0.1', ok); });
  base = `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.close(); });

// The window open on a phone, or on a wide screen.
async function open(t, shape, wide = false) {
  const context = await browser.newContext(wide ? { viewport: { width: 1440, height: 900 } } : { viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true });
  t.after(() => context.close());
  const page = await context.newPage();
  const wrong = [];
  page.on('pageerror', (e) => wrong.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') wrong.push(m.text()); });
  page.on('request', (r) => { if (!r.url().startsWith(base) && !/^(blob|data):/.test(r.url())) wrong.push(`Anfrage an ${r.url()}`); if (r.method() !== 'GET') wrong.push(`${r.method()} ${r.url()}`); });
  await page.goto(`${base}admin/probe.html?shape=${encodeURIComponent(JSON.stringify(shape))}`);
  await page.waitForSelector('dialog[open]');
  const said = () => page.evaluate(() => document.querySelector('.fehler').textContent);
  return {
    page, wrong, said,
    paint: async (...a) => Buffer.from(await page.evaluate((x) => window.paint(...x), a)),
    // Chooses a photo and waits until the window has it or says why not.
    give: async (buffer, name = 'IMG_0412.jpg') => {
      await page.evaluate(() => { document.querySelector('.fehler').textContent = ''; document.querySelector('dialog').dataset.wait = '1'; });
      await page.setInputFiles('#foto-datei', { name, mimeType: 'image/jpeg', buffer });
      await page.waitForFunction(() => document.querySelector('.fehler').textContent || document.querySelector('.paar canvas').width === 480);
      await page.waitForTimeout(400);
    },
    fill: async (who = 1) => { await page.fill('#foto-text', 'Ein gedeckter Tisch mit einem weißen Tuch.'); if (who !== null) await page.check(`[name=foto-wer][value="${who}"]`); },
    take: () => page.click('text=Foto übernehmen'),
    shut: () => page.waitForFunction(() => window.shut),
  };
}
const yellow = ([r, , b]) => r - b;

test('Fotofenster: ein gelbes Foto auf dem Handy, von der Auswahl bis in die Seite', { skip }, async (t) => {
  const w = await open(t, PLACE);
  await w.give(await w.paint(3000, 4000, LAMP));
  const now = await w.page.evaluate(() => ({
    beside: [...document.querySelectorAll('.licht')].map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.width)]; }),
    chosen: document.querySelector('[name=foto-licht]:checked').value, form: document.querySelector('[name=foto-form]:checked').value,
    who: document.querySelector('[name=foto-wer]:checked'), over: document.querySelector('dialog').scrollWidth - document.querySelector('dialog').clientWidth,
    low: [...document.querySelectorAll('dialog :is(button,textarea,input[type=range],.waehlen,label:has([type=radio]))')].filter((e) => e.getClientRects().length && e.getBoundingClientRect().height < 40).map((e) => e.textContent || e.id),
  }));
  assert.equal(now.beside.length, 2);
  assert.deepEqual(now.beside[0], now.beside[1], 'Beide stehen nebeneinander und sind gleich groß.');
  assert.deepEqual([now.chosen, now.form, now.who, now.over, now.low], ['website', 'hochkant', null, 0, []]);
  // Without a sentence and without an answer it does not go on, and what is missing is in sight.
  const visible = () => w.page.evaluate(() => { const [a, d] = [document.querySelector('.fehler'), document.querySelector('dialog')].map((e) => e.getBoundingClientRect()); return a.top >= d.top && a.bottom <= d.bottom; });
  await w.take();
  assert.match(await w.said(), /kurzen Satz/);
  await w.fill(null);
  await w.take();
  assert.match(await w.said(), /wer zu erkennen ist/);
  assert.ok(await visible());
  assert.equal(await w.page.evaluate(() => window.got), undefined);
  await w.fill(1);
  await w.take();
  await w.shut();
  const got = await w.page.evaluate(() => ({ alt: window.got.alt, widths: window.got.files.map(([x]) => x), keys: Object.keys(window.got), left: document.querySelectorAll('dialog').length }));
  assert.deepEqual(got, { alt: 'Ein gedeckter Tisch mit einem weißen Tuch.', widths: [432, 864, 1088], keys: ['alt', 'files'], left: 0 });
  const { size, colours: [cloth] } = await w.page.evaluate(() => window.look(2, [[0.5, 0.5]]));
  assert.deepEqual(size, [1088, 1360]);
  assert.ok(yellow(cloth) > 5 && yellow(cloth) < 85, `Das Tuch: ${cloth}, vorher 254, 228, 144`);
  assert.deepEqual(w.wrong, []);
});

test('Fotofenster: wer „Original“ wählt, bekommt das Original', { skip }, async (t) => {
  const w = await open(t, HEAD, true);
  await w.give(await w.paint(4000, 3000, LAMP));
  assert.equal(await w.page.evaluate(() => document.querySelectorAll('[name=foto-form]').length), 0);
  await w.page.click('.licht:first-child');
  await w.fill(0);
  await w.take();
  await w.shut();
  const { size, colours: [cloth] } = await w.page.evaluate(() => window.look(0, [[0.5, 0.5]]));
  assert.deepEqual(size, [544, 435]);
  assert.ok(Math.abs(yellow(cloth) - 110) < 8, `${cloth}`);
  assert.deepEqual(w.wrong, []);
});

test('Fotofenster: gutes Licht und Schwarz-Weiß stehen allein da, ohne Vorschlag', { skip }, async (t) => {
  const w = await open(t, PLACE);
  for (const grey of [false, true]) {
    await w.give(await w.paint(2400, 1800, DAY, grey));
    assert.deepEqual(await w.page.evaluate(() => [[...document.querySelectorAll('.licht')].filter((e) => e.getClientRects().length).length, document.querySelector('[name=foto-form]:checked').value, document.querySelector('.hinweis').textContent]), [1, 'quer', '']);
  }
  assert.match(await w.page.evaluate(() => document.querySelector('.schritte').textContent), /Licht und Farben bleiben, wie sie sind/);
  assert.deepEqual(w.wrong, []);
});

// A photo that a phone has stored lying on its side, with a mark that says so, and with the place where it was taken.
const marked = (jpg) => {
  const place = Buffer.from('ORT 52.5 13.4\0');
  const tiff = Buffer.alloc(8 + 2 + 24 + 4);
  tiff.write('II*\0', 0, 'latin1');
  tiff.writeUInt32LE(8, 4);
  tiff.writeUInt16LE(2, 8);
  for (const [i, [tag, type, count, value]] of [[0x010e, 2, place.length, tiff.length], [0x0112, 3, 1, 6]].entries()) { tiff.writeUInt16LE(tag, 10 + i * 12); tiff.writeUInt16LE(type, 12 + i * 12); tiff.writeUInt32LE(count, 14 + i * 12); tiff.writeUInt32LE(value, 18 + i * 12); }
  const body = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), tiff, place]);
  const head = Buffer.from([0xff, 0xe1, 0, 0]);
  head.writeUInt16BE(body.length + 2, 2);
  return Buffer.concat([jpg.subarray(0, 2), head, body, jpg.subarray(2)]);
};
test('Fotofenster: ein gedreht gespeichertes Foto steht richtig, und der Ort der Aufnahme bleibt draußen', { skip }, async (t) => {
  const w = await open(t, PLACE);
  const photo = marked(await w.paint(4000, 3000, DAY));
  assert.ok(photo.includes('ORT 52.5'));
  await w.give(photo);
  assert.equal(await w.page.evaluate(() => document.querySelector('[name=foto-form]:checked').value), 'hochkant');
  await w.fill();
  await w.take();
  await w.shut();
  // Turned to the right, the red box from the left stands on top.
  const { size, colours: [top, below] } = await w.page.evaluate(() => window.look(1, [[0.5, 0.05], [0.5, 0.95]]));
  assert.deepEqual(size, [864, 1080]);
  assert.ok(top[0] > 150 && top[2] < 90 && below[2] > 130 && below[0] < 100, `${top} ${below}`);
  for (const i of [0, 1, 2]) { const out = Buffer.from(await w.page.evaluate((n) => window.bytes(n), i)); assert.ok(!out.includes('Exif') && !out.includes('ORT')); }
  assert.deepEqual(w.wrong, []);
});

test('Fotofenster: tippen, näher heran und gerade rücken', { skip }, async (t) => {
  const w = await open(t, PLACE);
  await w.give(await w.paint(4000, 3000, DAY));
  await w.page.click('label:has([value=hochkant])');
  // On the red box, on the left.
  const box = await w.page.locator('.ganz').boundingBox();
  await w.page.touchscreen.tap(box.x + box.width * 0.08, box.y + box.height * 0.5);
  await w.page.evaluate(() => { for (const [id, v] of [['foto-zoom', '1.5'], ['foto-gerade', '4']]) { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); } });
  await w.fill();
  await w.take();
  await w.shut();
  const { size, colours } = await w.page.evaluate(() => window.look(1, [0.05, 0.15, 0.25].map((x) => [x, 0.5])));
  assert.deepEqual(size, [864, 1080]);
  assert.ok(colours.some(([r, , b]) => r > 170 && b < 90), colours.join(' | '));
  assert.deepEqual(w.wrong, []);
});

test('Fotofenster: alles geht auch ohne Maus und ohne Finger', { skip }, async (t) => {
  const w = await open(t, PLACE, true);
  await w.give(await w.paint(4000, 3000, LAMP));
  const { keyboard } = w.page;
  const at = () => w.page.evaluate(() => document.activeElement.id || document.activeElement.className || document.activeElement.name || document.activeElement.textContent);
  await w.page.focus('#foto-datei');
  const way = [];
  const next = async () => { await keyboard.press('Tab'); way.push(await at()); };
  await next();
  await next();
  await keyboard.press('ArrowDown'); // the other shape
  await keyboard.press('Shift+Tab');
  for (let i = 0; i < 20; i += 1) await keyboard.press('ArrowLeft');
  await keyboard.press('Tab');
  await next();
  await next();
  await keyboard.press('ArrowRight');
  await next();
  await keyboard.press('ArrowUp'); // the original
  await next();
  await keyboard.type('Ein gedeckter Tisch mit einem roten Kasten.');
  await next();
  await keyboard.press('Space');
  await next();
  assert.deepEqual(way, ['ganz', 'foto-form', 'foto-zoom', 'foto-gerade', 'foto-licht', 'foto-text', 'foto-wer', 'haupt']);
  assert.deepEqual(await w.page.evaluate(() => [...document.querySelectorAll('dialog :checked')].map((e) => e.value)), ['hochkant', 'original', '0']);
  await keyboard.press('Enter');
  await w.shut();
  const { colours } = await w.page.evaluate(() => window.look(1, [[0.1, 0.5]]));
  assert.ok(colours[0][0] > 170 && colours[0][2] < 80, `Links steht der rote Kasten: ${colours}`);
  assert.deepEqual(w.wrong, []);
});

test('Fotofenster: was sich nicht öffnen lässt oder zu klein ist, sagt warum, und das Foto davor bleibt', { skip }, async (t) => {
  const w = await open(t, PLACE);
  const heic = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypheic\0\0\0\0mif1heic'), Buffer.alloc(200)]);
  for (const [file, name, says] of [[heic, 'IMG_0001.HEIC', /HEIC.*Maximale Kompatibilität/], [Buffer.from('nur Text'), 'x.jpg', /nicht als Foto öffnen/], [await w.paint(480, 640, DAY), 'klein.jpg', /zu klein \(480 mal 640.*Original aus der Kamera/]]) {
    await w.give(file, name);
    assert.match(await w.said(), says);
    assert.equal(await w.page.evaluate(() => document.querySelector('.schritte').hidden), true);
  }
  await w.give(await w.paint(1200, 1600, DAY), 'IMG-20270103-WA0004.jpg');
  assert.equal(await w.said(), '');
  assert.match(await w.page.evaluate(() => document.querySelector('.hinweis').textContent), /aus einem Chat/);
  await w.give(heic, 'IMG_0002.HEIC');
  assert.match(await w.said(), /HEIC/);
  await w.fill();
  await w.take();
  await w.shut();
  assert.deepEqual((await w.page.evaluate(() => window.look(1, []))).size, [864, 1080]);
  // The one thing the browser itself complains about is nothing: every message comes from the window.
  assert.deepEqual(w.wrong, []);
});
