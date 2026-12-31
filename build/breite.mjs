// How wide a large word is, in multiples of its size. So the build can tell the style sheet (--em), and a word somebody typed in a content
// file fills its line on every screen without a script, whether it is "Brunch." or "Gottesdienste.". Advances in hundredths of the size,
// measured in fonts/kh3-serif-400 and -400-italic. A letter that is not listed counts as a wide one.

const LETTERS = {
  upright: 'A63B62C69D72E61F57G70H76I34J33K65L59M87N71O74P58Q74R65S54T62U68V63W90X63Y59Z59Ä63Ö74Ü68a50b56c49d58e51f33g53h59i29j27k55l29m89n60o55p58q56r44s45t35u58v49w77x52y50z48ä50ö55ü58ß58é51.25,26:27;28!26?46-50–57’24&84',
  italic: 'A63B63C67D72E61F57G70H75I34J33K67L59M87N77O73P59Q78R66S55T66U68V63W90X70Y67Z59Ä63Ö73Ü68a52b50c43d54e43f32g45h54i30j28k51l28m81n58o49p55q51r43s38t34u57v53w68x53y48z44ä52ö49ü57ß55é43.24,25:28;29!26?44-50–73’24&82',
};
const DIGITS = { upright: [61, 36, 50, 53, 54, 51, 56, 47, 56, 56], italic: [57, 35, 55, 54, 54, 51, 56, 53, 54, 56] };
const table = Object.fromEntries(Object.entries(LETTERS).map(([voice, s]) => [voice, {
  ...Object.fromEntries([...s.matchAll(/(\D)(\d\d)/gu)].map(([, c, n]) => [c, Number(n)])), ' ': 25, '\u00a0': 25, ...DIGITS[voice],
}]));

// Large words are set 2 hundredths closer than the typeface is drawn.
export const em = (text, voice = 'upright') => [...text].reduce((sum, c) => sum + (table[voice][c] ?? 80) - 2, 2) / 100;
export const broad = (...lines) => `--em:${Math.max(...lines.map(([text, voice]) => em(text, voice)), 2.4).toFixed(2)}`;

// "Hoch": behind a word stands its When, raised, as one says the 3 in "Kirche hoch drei". It is UP times as large as the word and stands GAP
// of the word's size behind it. --em is the word alone (on a phone the When stands above its end), --one is both on one line.
export const UP = 0.46;
const GAP = 0.09;
export const raised = (word, up, voice = 'upright') => {
  const alone = em(word, voice);
  return `--em:${Math.max(alone, 2.4).toFixed(2)};--one:${Math.max(up ? alone + GAP + UP * em(up, 'italic') : alone, 2.4).toFixed(2)}`;
};
