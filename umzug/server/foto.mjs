// A photo that comes out of the store. The form has already drawn it anew. Somebody may have put it there by another way: then it must still
// be a photo, small enough for the website, and say nothing about where, when and with what it was taken.

const MOST = 1.5e6;
// Returns the photo with its picture only, or null if it is none: a JPG is a row of parts, each with its length.
export function plainPhoto(bytes) {
  if (bytes.length > MOST || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes.at(-2) !== 0xff || bytes.at(-1) !== 0xd9) return null;
  const keep = [bytes.subarray(0, 2)];
  for (let i = 2; i + 4 <= bytes.length;) {
    const [sign, mark, size] = [bytes[i], bytes[i + 1], bytes.readUInt16BE(i + 2)];
    if (sign !== 0xff || size < 2) return null;
    // From here on it is the picture itself.
    if (mark === 0xda) return Buffer.concat([...keep, bytes.subarray(i)]);
    // Kept: size, tables, colours (E0, E2, EE). Left out: Exif and the like, and remarks.
    if (mark < 0xe0 || [0xe0, 0xe2, 0xee].includes(mark)) keep.push(bytes.subarray(i, i + 2 + size));
    i += 2 + size;
  }
  return null;
}
