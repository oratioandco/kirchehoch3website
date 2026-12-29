// Bringt eigene Änderungen an dem, was nicht im Formular steht, in die Ablage: node abgleich.mjs PROGRAMM ABLAGE (macht einrichten.sh abgleich)
//
// The volunteers' texts and dates in the store stay as they are. From the own folder come the fixed facts, the pages the form shows for
// reading only, and in the other pages the closed areas (::: fest), each as a whole. What does not fit together is named and left as it is,
// because nobody but a person can put it together.

import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PAGES } from '../../admin/js/felder.mjs';
import { write } from '../../admin/js/fakten.mjs';
import { withAreas } from '../../admin/js/bereiche.mjs';
import { builtAnew, fixedFacts, withFixed } from '../../admin/js/fest.mjs';

const [own, stored] = process.argv.slice(2);
for (const n of readdirSync(join(own, 'content'))) {
  const [from, to] = [join(own, 'content', n), join(stored, 'content', n)];
  const text = readFileSync(from, 'utf8');
  if (n === 'facts.json') {
    const old = JSON.parse(readFileSync(to, 'utf8'));
    const now = withFixed(JSON.parse(text), old);
    // Whoever has changed one of them in the store finds here what it was.
    for (const [name, a, b] of fixedFacts(old, now)) console.log(`${name}: ${a || 'leer'} → ${b || 'leer'}`);
    writeFileSync(to, write(now));
  } else if (!PAGES.some(([name]) => n === `${name}.md`)) writeFileSync(to, text);
  else {
    const old = readFileSync(to, 'utf8');
    const page = withAreas(text, old);
    // The program that publishes asks the same question, and its no would be one to everybody.
    if (page === null || builtAnew(text, page)) { console.log(`Bitte selbst abgleichen: content/${n} ist bei dir anders aufgebaut als in der Ablage. Bis dahin kommt keine Änderung mehr online.`); continue; }
    writeFileSync(to, page);
    if (builtAnew(page, text)) console.log(`Bitte ansehen: content/${n} hat bei dir eine Stelle, die in der Ablage fehlt.`);
  }
}
