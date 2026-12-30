// The bytes of a stored file as text. The door and the program that publishes both read with this, so that they judge the same text.
// mark: a sign for programs stands at the very beginning. No browser shows it, so nobody could find it, and the build stumbles over it.
export function textOf(bytes) {
  const all = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
  const mark = all.startsWith('\ufeff');
  return { text: mark ? all.replace(/^\ufeff+/, '') : all, mark };
}
