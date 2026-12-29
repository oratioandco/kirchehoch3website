// The photos in images/: which sizes there are of one, and whether it lies or stands. The photo decides its frame, not the place.

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

// Width and height out of the head of a JPG file.
export function sizeOf(bytes) {
  for (let i = 2; i + 9 < bytes.length;) {
    if (bytes[i] !== 0xff) return null;
    const kind = bytes[i + 1];
    if (kind >= 0xc0 && kind <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(kind)) return [bytes.readUInt16BE(i + 7), bytes.readUInt16BE(i + 5)];
    i += 2 + bytes.readUInt16BE(i + 2);
  }
  return null;
}

// photos(id) -> { avif: [544, 1088], jpg: [1088], width, height, upright }, or null if there is no such photo.
export function photosIn(folder) {
  const names = existsSync(folder) ? readdirSync(folder) : [];
  const known = new Map();
  const look = (id) => {
    const widths = (type) => names.map((n) => (n.startsWith(`${id}-`) && n.endsWith(`.${type}`) ? /^\d+$/.exec(n.slice(id.length + 1, -type.length - 1))?.[0] : null)).filter(Boolean).map(Number).sort((a, b) => a - b);
    const jpg = widths('jpg');
    if (!jpg.length) return null;
    const [width, height] = sizeOf(readFileSync(join(folder, `${id}-${jpg.at(-1)}.jpg`))) ?? [4, 5];
    return { avif: widths('avif'), jpg, width, height, upright: height >= width };
  };
  return (id) => (known.has(id) ? known : known.set(id, look(id))).get(id);
}
