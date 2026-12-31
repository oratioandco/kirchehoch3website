// Which part of a photo is taken, and how it is drawn. A part has the shape of its place, stands around the point that matters and never reaches over
// the edge of the photo, also when the photo is put straight by a few degrees.

const inside = (v, least, most) => (least > most ? (least + most) / 2 : Math.min(most, Math.max(least, v)));
const rad = (degrees) => (degrees * Math.PI) / 180;

// size: width and height of the photo. x, y: what matters, as a share of the photo from the left and from the top. near: how much closer than the largest
// part that fits. turn: degrees, clockwise. Gives back the middle of the part and its width and height, in points of the photo.
export function partOf([W, H], { ratio: [rw, rh], x = 0.5, y = 0.5, near = 1, turn = 0 }) {
  const [c, s] = [Math.cos(rad(turn)), Math.abs(Math.sin(rad(turn)))];
  const k = Math.min(W / (rw * c + rh * s), H / (rw * s + rh * c)) / near;
  const [w, h] = [rw * k, rh * k];
  const [halfX, halfY] = [(w * c + h * s) / 2, (w * s + h * c) / 2];
  return { x: inside(x * W, halfX, W - halfX), y: inside(y * H, halfY, H - halfY), w, h, turn };
}

// Drawing carries over the picture only: place, time and camera, which a phone writes into every photo, stay behind.
export function drawPart(canvas, img, part) {
  const ctx = canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.scale(canvas.width / part.w, canvas.height / part.h);
  ctx.rotate(rad(part.turn));
  ctx.drawImage(img, -part.x, -part.y);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  return ctx;
}

// The whole photo as one sees it while choosing: turned as it will be, and small enough that no corner is lost. k: how large; to: a point of the photo on
// the canvas; from: the other way round, as a share of the photo.
export function wholeOf([W, H], turn, width) {
  const [c, s] = [Math.cos(rad(turn)), Math.sin(rad(turn))];
  const k = (width / W) * Math.min(W / (W * c + H * Math.abs(s)), H / (W * Math.abs(s) + H * c));
  const [mx, my] = [width / 2, (width * H) / W / 2];
  return {
    k,
    to: (x, y) => [mx + k * ((x - W / 2) * c - (y - H / 2) * s), my + k * ((x - W / 2) * s + (y - H / 2) * c)],
    from: (px, py) => { const [u, v] = [(px - mx) / k, (py - my) / k]; return [inside((u * c + v * s) / W + 0.5, 0, 1), inside((v * c - u * s) / H + 0.5, 0, 1)]; },
  };
}
export function drawWhole(canvas, img, part, lines) {
  const [W, H] = [img.width, img.height];
  const whole = wholeOf([W, H], part.turn, canvas.width);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#e7e3da';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate(rad(part.turn));
  ctx.scale(whole.k, whole.k);
  ctx.drawImage(img, -W / 2, -H / 2);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const [mx, my] = whole.to(part.x, part.y);
  const [w, h] = [part.w * whole.k, part.h * whole.k];
  const [l, t] = [mx - w / 2, my - h / 2];
  // What is left out lies under a veil, and the frame has a dark and a light line: one of them is to be seen on every photo.
  ctx.fillStyle = '#1a1a1a99';
  ctx.beginPath();
  ctx.rect(0, 0, canvas.width, canvas.height);
  ctx.rect(l, t, w, h);
  ctx.fill('evenodd');
  const one = canvas.width / 320;
  for (const [style, wide] of [['#1a1a1a', 4 * one], ['#fff', 2 * one]]) { ctx.strokeStyle = style; ctx.lineWidth = wide; ctx.strokeRect(l, t, w, h); }
  if (!lines) return;
  ctx.lineWidth = one;
  ctx.strokeStyle = '#ffffffcc';
  ctx.beginPath();
  for (let i = 1; i < 6; i += 1) { ctx.moveTo(l, t + (h * i) / 6); ctx.lineTo(l + w, t + (h * i) / 6); ctx.moveTo(l + (w * i) / 6, t); ctx.lineTo(l + (w * i) / 6, t + h); }
  ctx.stroke();
}

// What a phone or a computer puts into photos of its own kind. Safari can open it, most other browsers cannot.
export function isHeic(bytes) {
  const word = (from) => String.fromCharCode(...bytes.subarray(from, from + 4));
  return word(4) === 'ftyp' && /^(hei[cxms]|hev[cxms]|mif1|msf1)$/.test(word(8));
}
// Upright as it was taken: the browser reads the mark a phone sets when it was held in another way. Some browsers open a file only as a picture of the page.
export async function openPhoto(file) {
  if (/svg/.test(file.type)) throw new Error('no photo');
  try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { /* the other way */ }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return await createImageBitmap(img);
  } finally { URL.revokeObjectURL(url); }
}
