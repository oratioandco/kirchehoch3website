// Bringt eigene Änderungen an dem, was nicht im Formular steht, in die Ablage: node abgleich.mjs PROGRAMM ABLAGE (macht einrichten.sh abgleich)
//
// The volunteers' texts and dates in the store stay as they are. From the own folder come the fixed facts, and the pages the form shows for
// reading only. A page of the form whose own parts were changed there is named, because nobody but a person can put the two together.

import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PAGES } from '../../admin/js/felder.mjs';
import { write } from '../../admin/js/fakten.mjs';
import { builtAnew, withFixed } from '../../admin/js/fest.mjs';

const [own, stored] = process.argv.slice(2);
for (const n of readdirSync(join(own, 'content'))) {
  const [from, to] = [join(own, 'content', n), join(stored, 'content', n)];
  const text = readFileSync(from, 'utf8');
  if (n === 'facts.json') writeFileSync(to, write(withFixed(JSON.parse(text), JSON.parse(readFileSync(to, 'utf8')))));
  else if (!PAGES.some(([name]) => n === `${name}.md`)) writeFileSync(to, text);
  else if (builtAnew(readFileSync(to, 'utf8'), text)) console.log(`Bitte selbst abgleichen: content/${n} ist bei dir anders aufgebaut als in der Ablage.`);
}
