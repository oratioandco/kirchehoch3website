// The photo window of the form (admin/js/foto.mjs): what becomes of the light, what is cut, what it says to a weak photo. No photo of anybody is needed for
// that: the scenes are made up here, the light on them too, and so the true colours are known. check-foto-fenster.mjs opens the window in a browser.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { isHeic, partOf, wholeOf } from './admin/js/ausschnitt.mjs';
import { fromChat, leastFor, shapesFor, tooSmall, weakIn } from './admin/js/foto.mjs';
import { apply, curves, helpFor, lab, measure, sharpness } from './admin/js/licht.mjs';

const read = (p) => readFileSync(join(import.meta.dirname, p), 'utf8');
const LIGHT = [0.2126, 0.7152, 0.0722];
const y = (rgb) => rgb.reduce((s, v, i) => s + v * LIGHT[i], 0);
const value = (l) => { const c = Math.min(1, Math.max(0, l)); return Math.round(255 * (c > 0.0031308 ? 1.055 * c ** (1 / 2.4) - 0.055 : 12.92 * c)); };
const lin = (v) => { const c = v / 255; return c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92; };
// How much light each thing gives back, and how much of the photo it fills: a table where people eat.
const PAPER = [0.8, 0.8, 0.78];
const FACES = [[0.55, 0.35, 0.26], [0.3, 0.17, 0.11], [0.12, 0.065, 0.045]];
const TABLE = [[PAPER, 12], [[0.5, 0.5, 0.48], 20], [[0.35, 0.2, 0.1], 24], ...FACES.map((c) => [c, 5]), [[0.12, 0.25, 0.06], 7], [[0.1, 0.14, 0.32], 6], [[0.2, 0.2, 0.21], 10], [[0.03, 0.03, 0.03], 6]];
// The photo of a scene under a light: every part with some light and shade on it.
function photo(scene, [r, g, b] = [1, 1, 1], stops = 0) {
  const k = 2 ** stops / y([r, g, b]);
  const out = [];
  for (const [c, share] of scene) for (let i = 0; i < share * 120; i += 1) { const s = 0.85 + 0.3 * ((i % 40) / 40); out.push(value(c[0] * r * k * s), value(c[1] * g * k * s), value(c[2] * b * k * s), 255); }
  return Uint8ClampedArray.from(out);
}
const colour = (rgb) => lab(rgb);
const helped = (data) => { const help = helpFor(measure(data)); return help && apply(Uint8ClampedArray.from(data), help); };
// The colour one thing of the scene has in a photo, as the eye sees it.
const seen = (data, scene, thing) => { let from = 0; for (const [c, share] of scene) { if (c === thing) { const i = (from + share * 60) * 4; return colour([...data.subarray(i, i + 3)].map(lin)); } from += share * 120; } return null; };
const far = (a, b) => Math.hypot(a[1] - b[1], a[2] - b[2]);
const LAMP = [1.35, 1, 0.42];

test('Foto: gutes Licht bleibt, wie es ist, und nichts wird angeboten', () => {
  assert.equal(helpFor(measure(photo(TABLE))), null);
  // Sun in the late afternoon is warm, and that is why one takes the photo.
  assert.equal(helpFor(measure(photo(TABLE, [1.06, 1, 0.92]))), null);
  assert.equal(helpFor(measure(photo(TABLE, [0.95, 1, 1.1]))), null);
});

test('Foto: gelbes Lampenlicht geht zurück, es bleibt warm, und Haut kommt ihrer wahren Farbe näher', () => {
  const [true_, under] = [photo(TABLE), photo(TABLE, LAMP)];
  const after = helped(under);
  assert.ok(after);
  const [was, is] = [under, after].map((d) => seen(d, TABLE, PAPER));
  assert.ok(was[2] > 20 && is[2] < was[2] * 0.65, `${was[2]} ${is[2]}`);
  assert.ok(is[2] > 4, `Das Papier ist kalt: ${is[2]}`);
  for (const face of FACES) {
    const [real, before, now] = [true_, under, after].map((d) => seen(d, TABLE, face));
    assert.ok(far(now, real) < far(before, real) * 0.75, `${face}: ${far(before, real)} ${far(now, real)}`);
    // A face stays red and yellow, never grey or green, and gets neither lighter nor darker to speak of.
    assert.ok(now[1] > 3 && now[2] > 3, `${now}`);
    assert.ok(Math.abs(now[0] - before[0]) < 4, `${before[0]} ${now[0]}`);
  }
});

test('Foto: auch wo die Lampe so hell ist, dass das Rot im Papier schon voll ist, wird das Gelb gesehen', () => {
  const under = photo(TABLE, LAMP, 0.5);
  assert.equal(value(PAPER[0] * 1.35 * (2 ** 0.5 / y(LAMP))), 255);
  assert.ok(helpFor(measure(under))?.blue > 1.2);
});

test('Foto: grünes Röhrenlicht geht zurück', () => {
  const under = photo(TABLE, [0.8, 1.05, 0.6]);
  const [was, is] = [under, helped(under)].map((d) => seen(d, TABLE, PAPER));
  assert.ok(was[1] < -6 && is[1] > was[1] * 0.7, `${was} ${is}`);
});

test('Foto: ein zu dunkles wird heller, aber nicht ausgebrannt', () => {
  const dark = photo(TABLE, [1, 1, 1], -2.5);
  const [before, after] = [measure(dark), measure(helped(dark))];
  assert.ok(after.middle > before.middle * 1.4, `${before.middle} ${after.middle}`);
  assert.ok(after.top < 240 && after.burnt === 0);
  // Dark enough that one would have to invent something: then it gets only as light as one can answer for, and the window says that it is dark.
  const pitch = helped(photo(TABLE, [1, 1, 1], -5));
  assert.match(weakIn({ light: measure(pitch), sharp: null }).join(), /sehr dunkel/);
});

test('Foto: Schwarz-Weiß bleibt Schwarz-Weiß, ein altes braunes Foto braun', () => {
  const grey = (toned) => TABLE.map(([c, share]) => [toned.map((t) => y(c) * t), share]);
  assert.equal(helpFor(measure(photo(grey([1, 1, 1])))), null);
  assert.equal(helpFor(measure(photo(grey([1.2, 1, 0.6])))), null);
});

test('Foto: ein Sonnenuntergang bleibt einer, Kerzen und eine Nacht bleiben dunkel, ein dunkles Gesicht bleibt dunkel', () => {
  const sunset = [[[0.75, 0.32, 0.1], 25], [[0.6, 0.2, 0.08], 25], [[0.35, 0.1, 0.08], 25], [[0.03, 0.02, 0.02], 25]];
  assert.equal(helpFor(measure(photo(sunset))), null);
  // The sun itself is white in the middle, and the sky gets more yellow the farther away it is.
  const sun = [[[1.3, 1.3, 1.25], 3], [[0.85, 0.8, 0.68], 7], [[0.7, 0.55, 0.3], 30], [[0.5, 0.35, 0.15], 30], [[0.05, 0.04, 0.03], 30]];
  assert.equal(helpFor(measure(photo(sun))), null);
  const candles = [[[1.2, 1, 0.6], 2], [[0.7, 0.45, 0.2], 6], [[0.08, 0.045, 0.02], 30], [[0.01, 0.008, 0.006], 62]];
  assert.equal(helpFor(measure(photo(candles))), null);
  const stars = [[[0.9, 0.9, 0.95], 2], [[0.02, 0.025, 0.05], 98]];
  assert.equal(helpFor(measure(photo(stars))), null);
  const face = [[FACES[2], 55], [[0.06, 0.05, 0.05], 25], [PAPER, 20]];
  assert.equal(helpFor(measure(photo(face))), null);
});

test('Foto: halb Fenster, halb Lampe: kein Regler hilft beiden, also keiner', () => {
  const both = [...TABLE.map(([c, share]) => [c.map((v, i) => v * [0.8, 1, 1.5][i]), share / 2]), ...TABLE.map(([c, share]) => [c.map((v, i) => v * LAMP[i]), share / 2])];
  assert.equal(helpFor(measure(photo(both))), null);
});

test('Foto: Schwarz bleibt schwarz, Weiß bleibt weiß, und kein Ton überholt einen anderen', () => {
  for (const help of [{ red: 0.87, green: 1.02, blue: 1.6, stops: 0 }, { red: 1.1, green: 0.95, blue: 1.6, stops: 1.3 }, { red: 1, green: 1, blue: 1, stops: 0.3 }]) for (const c of curves(help)) {
    assert.deepEqual([c[0], c[255]], [0, 255]);
    for (let v = 1; v < 256; v += 1) assert.ok(c[v] >= c[v - 1], `${v}`);
  }
});

test('Foto: unscharf und verwackelt erkennt das Fenster, Rauschen hält es nicht für Schärfe', () => {
  const [w, h] = [320, 240];
  let seed = 7;
  const noise = () => { seed = (seed * 16807) % 2147483647; return (seed / 2147483647 - 0.5) * 12; };
  // Boxes on a table, soft by so many points across and along.
  const boxes = (across, along) => {
    const edge = (v, soft) => { const t = ((v % 40) + 40) % 40; const up = (x) => Math.min(1, Math.max(0, x / Math.max(soft, 1))); return up(t) - up(t - 20); };
    const out = new Uint8ClampedArray(w * h * 4);
    for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) { const v = 50 + 150 * edge(i, across) * edge(j, along) + noise(); out.set([v, v, v, 255], (j * w + i) * 4); }
    return sharpness(out, w);
  };
  const [sharp, soft, shaken] = [boxes(1, 1), boxes(12, 12), boxes(12, 1)];
  assert.ok(sharp > 0.5 && soft < 0.27 && shaken < 0.27, `${sharp} ${soft} ${shaken}`);
  assert.equal(sharpness(new Uint8ClampedArray(w * h * 4).fill(90), w), null);
});

// Every way to choose a part, on photos of every shape.
const SIZES = [[4032, 3024], [3024, 4032], [1200, 1600], [1600, 1200], [4000, 1800], [1080, 1920], [1000, 1000]];
test('Foto: der Ausschnitt ragt nie über den Rand, auch gerade gerückt, und hat immer die Form seiner Stelle', () => {
  for (const [W, H] of SIZES) for (const ratio of [[5, 4], [4, 5]]) for (const turn of [-8, -2.5, 0, 4, 8]) for (const near of [1, 1.7, 3]) for (const x of [0, 0.3, 1]) for (const t of [0, 0.5, 1]) {
    const p = partOf([W, H], { ratio, x, y: t, near, turn });
    const what = JSON.stringify([W, H, ratio, turn, near, x, t]);
    assert.ok(Math.abs(p.w / p.h - ratio[0] / ratio[1]) < 1e-9, what);
    const [c, s] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
    for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const [u, v] = [(i * p.w) / 2, (j * p.h) / 2];
      const [px, py] = [p.x + u * c + v * s, p.y - u * s + v * c];
      assert.ok(px > -1e-6 && py > -1e-6 && px < W + 1e-6 && py < H + 1e-6, `${what}: ${px} ${py}`);
    }
  }
  // Without turning, the largest part is the whole height or the whole width.
  assert.deepEqual(partOf([4000, 3000], { ratio: [5, 4] }), { x: 2000, y: 1500, w: 3750, h: 3000, turn: 0 });
});

test('Foto: wohin man tippt, das steht im Ausschnitt', () => {
  for (const [W, H] of SIZES) for (const turn of [-8, 0, 5]) {
    const whole = wholeOf([W, H], turn, 640);
    for (const [x, t] of [[0.2, 0.3], [0.9, 0.9], [0.5, 0.05]]) {
      const [a, b] = whole.from(...whole.to(x * W, t * H));
      assert.ok(Math.abs(a - x) < 1e-6 && Math.abs(b - t) < 1e-6);
      const p = partOf([W, H], { ratio: [4, 5], x, y: t, near: 1.5, turn });
      const [dx, dy] = [x * W - p.x, t * H - p.y];
      const [c, s] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
      // In the far corners of a turned photo a little is lost, whatever one does.
      if (!turn) assert.ok(Math.abs(dx * c - dy * s) <= p.w / 2 + 1e-6 && Math.abs(dx * s + dy * c) <= p.h / 2 + 1e-6);
    }
  }
});

const PLACE = { widths: [432, 864, 1088], ratio: [4, 5] };
const HEAD = { widths: [544, 816, 1088], ratio: [5, 4], fixed: true };
test('Foto: eine Stelle mit fester Form hat eine, jede andere richtet sich nach dem Foto und lässt die Wahl', () => {
  assert.deepEqual(shapesFor(HEAD, [3000, 4000]), [[5, 4]]);
  assert.deepEqual(shapesFor(PLACE, [4000, 3000]), [[5, 4], [4, 5]]);
  assert.deepEqual(shapesFor(PLACE, [3000, 4000]), [[4, 5], [5, 4]]);
});

test('Foto: zu klein ist ein Wort mit einem Rat, und ein großes Handyfoto geht überall', () => {
  for (const shape of [PLACE, HEAD]) for (const size of [[4032, 3024], [3024, 4032], [4080, 1836]]) assert.equal(tooSmall(shape, size), '', `${size}`);
  assert.match(tooSmall(PLACE, [480, 640]), /zu klein \(480 mal 640 Bildpunkte\).*Nimm das Original aus der Kamera, nicht das aus WhatsApp\./);
  // Large enough, only held the wrong way for this place: then another photo helps, not the original.
  assert.match(tooSmall({ ...HEAD, ratio: [4, 5] }, [1280, 720]), /hochkant/);
  assert.doesNotMatch(tooSmall({ ...HEAD, ratio: [4, 5] }, [1280, 720]), /WhatsApp/);
  assert.ok(leastFor(HEAD) > 700);
  for (const n of ['IMG-20270103-WA0004.jpg', 'WhatsApp Image 2027-01-03 at 11.00.jpeg', 'signal-2027-01-03.jpg', 'photo_2027-01-03_11-00.jpg']) assert.ok(fromChat(n), n);
  for (const n of ['IMG_0412.jpg', 'PXL_20270103_110000.jpg', 'image.jpg', 'Wanderung.jpg']) assert.ok(!fromChat(n), n);
});

test('Foto: was schwach ist, steht da mit dem, was man tun kann', () => {
  const good = { middle: 110, high: 220, burnt: 0 };
  assert.deepEqual(weakIn({ light: good, sharp: 0.5 }), []);
  assert.deepEqual(weakIn({ light: good, sharp: null }), []);
  assert.match(weakIn({ light: { ...good, burnt: 0.4 }, sharp: 0.5 }).join(), /mit dem Rücken zum Fenster/);
  assert.match(weakIn({ light: good, sharp: 0.15 }).join(), /Linse.*ruhig/);
  assert.match(weakIn({ light: { middle: 30, high: 90, burnt: 0 }, sharp: null }).join(), /mach mehr Licht an/);
});

test('Foto: ein HEIC vom iPhone wird an seinem Anfang erkannt, auch wenn es anders heißt', () => {
  const start = (brand) => Uint8Array.from([0, 0, 0, 24, ...Buffer.from(`ftyp${brand}`), 0, 0, 0, 0]);
  for (const b of ['heic', 'heix', 'mif1']) assert.ok(isHeic(start(b)), b);
  for (const b of ['avif', 'isom']) assert.ok(!isHeic(start(b)), b);
  assert.ok(!isHeic(Uint8Array.from([0xff, 0xd8, 0xff])) && !isHeic(new Uint8Array(0)));
});

test('Foto: nichts verlässt das Handy, bevor jemand speichert, und an Gesichtern ändert sich nichts', () => {
  for (const f of ['foto', 'licht', 'ausschnitt']) {
    const code = read(`admin/js/${f}.mjs`).replace(/^\s*\/\/.*$/gm, '');
    assert.doesNotMatch(code, /fetch|XMLHttpRequest|sendBeacon|WebSocket|localStorage|sessionStorage|indexedDB|https?:\/\//, f);
    assert.doesNotMatch(code, /FaceDetector|\.filter\s*=/, f);
  }
  // The window speaks no language of the trade, and there is no way past the question who is to be recognised.
  const window_ = read('admin/js/foto.mjs');
  assert.match(window_, /if \(!who\.some\(\(\[r\]\) => r\.checked\)\) \{ stop\(/);
  assert.match(window_, /Auch Kinder\. Ihre Eltern haben Ja gesagt/);
  assert.doesNotMatch(window_.replace(/^\s*\/\/.*$/gm, ''), /Pixel|Weißabgleich|Belichtung|EXIF|Metadaten|Upload/);
});
