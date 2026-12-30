// A photo out of the form is a JPG in two to four sizes. The browsers of nearly all visitors can read AVIF, which mostly weighs less than half
// of that. The form cannot write it, so the server does: with avifenc, a small program that Debian and Ubuntu have themselves (libavif-bin).
// Without it, or where it fails, the JPG goes online, as it did before.

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Part of the name under which a finished file is kept: with another setting all are made anew.
const SETTING = 'a1';
// How much a file may weigh (README, "Ein Foto austauschen"), and how coarse it gets for that, step by step.
const heaviest = (width) => (width > 1088 ? 160e3 : 90e3);
const COARSE = [28, 34, 40];
const MOST_POINTS = 4e6;
const env = { PATH: process.env.PATH };

export function canAvif() { try { execFileSync('avifenc', ['--version'], { env, stdio: 'ignore', timeout: 10e3 }); return true; } catch { return false; } }

// How many points a JPG has. A small file can claim to be endlessly large and would fill the memory of the server.
export function pointsOf(bytes) {
  for (let i = 2; i + 9 <= bytes.length;) {
    const [mark, size] = [bytes[i + 1], bytes.readUInt16BE(i + 2)];
    if (bytes[i] !== 0xff || size < 2) return Infinity;
    if (mark >= 0xc0 && mark <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(mark)) return bytes.readUInt16BE(i + 5) * bytes.readUInt16BE(i + 7);
    i += 2 + size;
  }
  return Infinity;
}

// Makes one file. false: this photo stays a JPG. --min, --max and cq-level are understood by the old versions of the program too, -q is not.
function make(from, to, width) {
  const jpg = readFileSync(from);
  if (pointsOf(jpg) > MOST_POINTS) return false;
  const draft = `${to}.neu`;
  try {
    for (const coarse of COARSE) {
      execFileSync('avifenc', ['-j', '2', '-s', '6', '--min', '0', '--max', '63', '-a', 'end-usage=q', '-a', `cq-level=${coarse}`, '--ignore-exif', '--ignore-xmp', from, draft], { env, stdio: 'ignore', timeout: 60e3 });
      if (statSync(draft).size <= heaviest(width)) break;
    }
    if (statSync(draft).size >= jpg.length) return false;
    renameSync(draft, to);
    return true;
  } catch { return false; } finally { rmSync(draft, { force: true }); }
}

// images: the folder with the photos of one version. names: the JPGs in it that came out of the form. kept: where finished files stay, because the
// website is built many times and a photo is the same each time. Gives back the photos that go online as JPG only.
export function addAvif(images, names, kept) {
  mkdirSync(kept, { recursive: true });
  const photos = Map.groupBy(names, (n) => n.replace(/-\d+\.jpg$/, ''));
  const left = [];
  for (const [id, files] of photos) {
    // All sizes or none: with one missing, phones would load a wrong one.
    const made = files.map((n) => {
      const hash = createHash('sha256').update(readFileSync(join(images, n))).digest('hex');
      const file = join(kept, `${SETTING}-${hash}.avif`);
      const none = `${file}.nicht`;
      if (existsSync(none)) return null;
      if (!existsSync(file) && !make(join(images, n), file, Number(/-(\d+)\.jpg$/.exec(n)[1]))) { writeFileSync(none, ''); return null; }
      return [file, join(images, n.replace(/jpg$/, 'avif'))];
    });
    if (made.every(Boolean)) for (const [from, to] of made) copyFileSync(from, to); else left.push(id);
  }
  return left;
}

// A photo that is not online any more does not stay here either. And what went wrong is tried once more with the next version.
export function forgetAvif(images, names, kept) {
  if (!existsSync(kept)) return;
  const used = new Set(names.map((n) => `${SETTING}-${createHash('sha256').update(readFileSync(join(images, n))).digest('hex')}`));
  for (const n of readdirSync(kept)) if (!used.has(n.split('.')[0]) || n.endsWith('.nicht')) rmSync(join(kept, n));
}
