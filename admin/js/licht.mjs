// The light of a photo from a phone: yellow lamp light and darkness are taken back a little, the way one would with two sliders. Only numbers in and
// out, no page parts, so that check-foto.mjs can try it without a browser. Nothing here knows what is on a photo, and nothing changes a
// shape: every point of the photo gets the same three curves.

const lin = (v) => { const c = v / 255; return c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92; };
const back = (l) => 255 * (l > 0.0031308 ? 1.055 * l ** (1 / 2.4) - 0.055 : 12.92 * l);
const LIGHT = [0.2126, 0.7152, 0.0722];
const bright = (rgb) => rgb.reduce((s, v, i) => s + v * LIGHT[i], 0);
const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
const g = (t) => (t ** 3 > 0.008856 ? t ** 3 : (t - 16 / 116) / 7.787);
// Lab: how light, how red (+) or green (-), how yellow (+) or blue (-) the eye sees a colour.
export function lab([r, gr, b]) {
  const [x, y, z] = [f((0.4124 * r + 0.3576 * gr + 0.1805 * b) / 0.95047), f(bright([r, gr, b])), f((0.0193 * r + 0.1192 * gr + 0.9505 * b) / 1.08883)];
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
function unlab([l, a, b]) {
  const y = (l + 16) / 116;
  const [X, Y, Z] = [0.95047 * g(y + a / 500), g(y), 1.08883 * g(y - b / 200)];
  return [3.2406 * X - 1.5372 * Y - 0.4986 * Z, -0.9689 * X + 1.8758 * Y + 0.0415 * Z, 0.0557 * X - 0.204 * Y + 1.057 * Z];
}
const at = (sorted, q) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
const mean = (list) => list.reduce((s, v) => s + v, 0) / list.length;
// 0 below from, 1 above to, and a straight line between.
const slope = (v, from, to) => Math.min(1, Math.max(0, (v - from) / (to - from)));

// What the light of a photo is like. data: the photo drawn small, about 160 points long, as red, green, blue, alpha.
export function measure(data) {
  const all = [];
  for (let i = 0; i < data.length; i += 4) {
    const rgb = [lin(data[i]), lin(data[i + 1]), lin(data[i + 2])];
    const [, a, b] = lab(rgb);
    all.push({ rgb, a, b, y: back(bright(rgb)), white: Math.min(data[i], data[i + 1], data[i + 2]) > 245 });
  }
  const y = all.map((p) => p.y).sort((m, n) => m - n);
  // Paper, cups and walls show the colour of the light: what is least coloured among the bright parts. What is burnt to pure white says nothing.
  const from = Math.max(at(y, 0.7), 60);
  const pale = all.filter((p) => p.y >= from && !p.white).sort((m, n) => Math.hypot(m.a, m.b) - Math.hypot(n.a, n.b)).slice(0, Math.ceil(all.length * 0.06));
  // How yellow the photo is from its brightest parts down. Around a sun it gets more and more yellow; under a lamp white things are as yellow as the rest.
  const down = all.filter((p) => p.y < 250).sort((m, n) => n.y - m.y);
  const part = (f1, f2) => mean(down.slice(Math.floor(down.length * f1), Math.ceil(down.length * f2)).map((p) => p.b));
  // In a black and white photo, and in a brown one of old, all points of the same brightness have the same colour.
  const steps = Array.from({ length: 16 }, () => []);
  for (const p of all) steps[Math.min(15, Math.floor(p.y / 16))].push(p);
  const off = steps.flatMap((some) => { const [ma, mb] = [mean(some.map((p) => p.a)), mean(some.map((p) => p.b))]; return some.map((p) => Math.hypot(p.a - ma, p.b - mb)); });
  // Whatever is neither red nor green, dark or bright: a grey wall, a table cloth, a jacket. Under a lamp nearly all of it is yellow.
  const grey = all.filter((p) => Math.abs(p.a) < 8 && p.y > 30 && !p.white);
  return {
    middle: at(y, 0.5), high: at(y, 0.97), top: at(y, 0.99), yellow: mean(all.map((p) => p.b)),
    white: pale.length < all.length * 0.02 ? null : [0, 1, 2].map((i) => mean(pale.map((p) => p.rgb[i]))),
    grey: grey.length < all.length * 0.25 ? 0 : at(grey.map((p) => p.b).sort((m, n) => m - n), 0.4),
    blue: all.filter((p) => p.b < -4).length / all.length,
    sun: part(0, 0.04) / Math.max(part(0.3, 0.5), 1),
    burnt: all.filter((p) => p.y >= 250).length / all.length,
    oneColour: at(off.sort((m, n) => m - n), 0.9) < 3,
  };
}

const MOST = 0.9;
// The help for this light, or null where the photo is right as it is. red, green, blue: how much of each; stops: how much brighter.
export function helpFor(m) {
  let [, a, b] = m.white ? lab(m.white) : [0, 0, 0];
  // Is even the palest part red or orange, the colour belongs to the thing itself: a sunset, a face that fills the photo, a brick wall.
  // The same with a sun that stands in the photo itself.
  const own = m.burnt > 0.01 && m.sun < 0.55 ? 1 : slope(a, 7, 12);
  // Something blue looks nearly white under a lamp. So the greys are asked as well, as soon as the palest part is yellow at all.
  if (b > 5 && m.grey > b) b = m.grey;
  let gain = [1, 1, 1];
  // Lamp light leaves hardly anything blue. Is much of the photo blue all the same, only half of its light is yellow, and one curve for all would be wrong.
  const much = m.white && !m.oneColour ? (1 - own) * (1 - slope(m.blue, 0.15, 0.3)) * (m.top > 140 ? slope(m.middle, 40, 55) : 1) : 0;
  // A warm rest stays. White that is blue in the end would make hands and bread look ill. Less than 4 is not to be seen.
  const goal = [a * 0.5, b > 5 ? 4 + b * 0.25 : b];
  if (Math.hypot(goal[0] - a, goal[1] - b) * much > 4) {
    const now = unlab([50, a, b]);
    const then = unlab([50, a + (goal[0] - a) * much, b + (goal[1] - b) * much]);
    gain = then.map((v, i) => Math.min([1.1, 1.1, 1.6][i], Math.max(0.87, v / now[i])));
    const same = bright(m.white) / bright(m.white.map((v, i) => v * gain[i]));
    gain = gain.map((v) => v * same);
  }
  // Brighter until the middle of the photo is as light as in the photos of the design, and only as far as its bright parts allow. A photo that is dark
  // although something bright is on it was dark there: evening, candles, a night outside. It stays that.
  // And where something is white already, the light was right: a dark face beside a white collar is a dark face.
  const night = m.top > 140 ? slope(m.middle, 55, 78) * (1 - slope(m.top, 205, 232)) : 1;
  const up = Math.min(m.top > 140 ? MOST : 1.3, Math.log2(lin(92) / Math.max(lin(m.middle), 1e-4)), Math.log2(lin(228) / Math.max(lin(m.high), 1e-4)));
  const lift = Math.max(0, up) * night * (1 - own) * (1 - slope(m.middle, 74, 82));
  const stops = lift < 0.2 ? 0 : lift;
  const [red, green, blue] = gain;
  return stops < 0.3 && red === 1 && blue === 1 ? null : { red, green, blue, stops };
}

// The three curves: what every value from 0 to 255 becomes. Black stays black and white stays white, and bright parts come closer to white instead of
// running into it.
export function curves({ red, green, blue, stops }) {
  return [red, green, blue].map((k) => {
    const more = k * 2 ** stops;
    const bend = 1 + Math.min(3, 0.8 / Math.max(more - 1, 0.01));
    return Uint8ClampedArray.from({ length: 256 }, (_, v) => { const l = lin(v); return back((more * l) / (1 + (more - 1) * l ** bend)); });
  });
}
export function apply(data, help) {
  const [r, gr, b] = curves(help);
  for (let i = 0; i < data.length; i += 4) { data[i] = r[data[i]]; data[i + 1] = gr[data[i + 1]]; data[i + 2] = b[data[i + 2]]; }
  return data;
}

// How steep the edges are, from about 0.1 (everything runs) to 0.6 (sharp), or null where there is hardly an edge to look at. data: the cut as large as
// the page shows it. Shaken photos are soft in one direction only, so both are looked at and the softer one counts.
export function sharpness(data, width) {
  const grey = Float32Array.from({ length: data.length / 4 }, (_, i) => bright([data[i * 4], data[i * 4 + 1], data[i * 4 + 2]]));
  const height = grey.length / width;
  const along = (step, steps, rows, next) => {
    const steep = [];
    for (let r = 0; r < rows; r += 2) for (let i = 5; i < steps - 5; i += 1) {
      const p = r * next + i * step;
      const from = grey[p - 5 * step];
      const all = Math.abs(grey[p + 5 * step] - from);
      if (all < 60) continue;
      const here = Math.abs(grey[p + step] - grey[p]);
      let most = 0;
      for (let j = -5; j < 5; j += 1) most = Math.max(most, Math.abs(grey[p + (j + 1) * step] - grey[p + j * step]));
      if (here === most) steep.push(most / all);
    }
    return steep.length < 60 ? null : at(steep.sort((m, n) => m - n), 0.8);
  };
  const found = [along(1, width, height, width), along(width, height, width, 1)].filter((v) => v !== null);
  return found.length ? Math.min(...found) : null;
}
