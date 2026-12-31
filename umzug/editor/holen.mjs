// Holt den Editor für admin/ in einer festen Fassung und legt ihn in den eigenen Ordner: node umzug/editor/holen.mjs
// Nur nötig, wenn eine neue Fassung kommen soll. Danach alles ausprobieren (umzug/BEARBEITEN.md).
//
// Quelle ist das Paketverzeichnis npm. Jedes Paket wird mit seiner Prüfsumme verglichen. Danach
//   - zeigen alle Schriften auf den eigenen Ordner statt auf einen fremden Server,
//   - fehlen die Teile, die hier niemand braucht (OHNE),
//   - stehen die Worte aus worte.json in der deutschen Oberfläche: du statt Sie, keine Fachwörter.
// Für die Zeichen braucht es Python mit fonttools und brotli: Aus 1500 Zeichen bleiben die, die der Editor kennt.

import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const TO = join(HERE, '../../admin/editor');
const PACKAGES = {
  cms: ['https://registry.npmjs.org/@sveltia/cms/-/cms-5.26.2.tgz', 'TRDnYr1SoACHhDctuCw0dt13LUBqsjdwWO2pSSRNYBTBa9BdpWn2WZGrxl/ewYOYbrHEr45UJtsXaPEJjtoYfQ=='],
  sans: ['https://registry.npmjs.org/@fontsource-variable/source-sans-3/-/source-sans-3-6.0.1.tgz', '5bfe9YT3MvsDi9LvHMcdn3PtMjNrGPrV89g8k0+H39kuEr8n6hRVCd+LI21mY0FiVUKiSyBIOOWQolWzGbA22Q=='],
  immutable: ['https://registry.npmjs.org/immutable/-/immutable-5.2.1.tgz', 'CgXNM1BhKqpMjFHTyqQSk09OWqzHNJ/U4BdeBgXoBdR2DdgBdOSv131cO1/YMgzopqnka3B/i949UaMLEKUxOA=='],
  icons: ['https://registry.npmjs.org/@fontsource-variable/material-symbols-outlined/-/material-symbols-outlined-6.0.0.tgz', '57wmY+OeB5EHhNZS4dTMI4B99L9wW4+saPDocFGIHPNT0kEupTSObHFGNOIqZ/Zw9ueASCwptqJcREfJ2O/Bgg=='],
};
const OHNE = /^(additions|ai|cloud-storage|config-editor|config-schema|gitlab|map|math|qrcode|toml|webp|live-preview|image-tools|workflow|revisions)\.js$|^(Temml|webp_enc|schema-)/;

const work = mkdtempSync(join(tmpdir(), 'editor-'));
const unpack = (name) => {
  const [url, sum] = PACKAGES[name];
  const file = process.env[`PAKET_${name.toUpperCase()}`] ?? join(work, `${name}.tgz`);
  if (!existsSync(file)) execFileSync('curl', ['-sSL', '--fail', '-o', file, url]);
  if (createHash('sha512').update(readFileSync(file)).digest('base64') !== sum) throw new Error(`${name}: Die Prüfsumme stimmt nicht. Nichts wurde geändert.`);
  mkdirSync(join(work, name));
  execFileSync('tar', ['xzf', file, '-C', join(work, name), '--strip-components=1', '--exclude=*.map']);
  return join(work, name);
};

const [cms, sans, icons, immutable] = ['cms', 'sans', 'icons', 'immutable'].map(unpack);
rmSync(TO, { recursive: true, force: true });
for (const d of ['', 'chunks', 'chunks/assets', 'locales', 'schrift', 'fremd/immutable@5.2.1/dist']) mkdirSync(join(TO, d), { recursive: true });

const FONT = { 'source-sans-3:vf@6.0.1/latin-wght-normal': 'text', 'source-sans-3:vf@6.0.1/latin-wght-italic': 'text-kursiv', 'material-symbols-outlined:vf@5.3.13/latin-wght-normal': 'zeichen' };
let main = readFileSync(join(cms, 'dist/sveltia-cms.js'), 'utf8');
for (const [from, to] of Object.entries(FONT)) {
  const url = `https://cdn.jsdelivr.net/fontsource/fonts/${from}.woff2`;
  if (!main.includes(url)) throw new Error(`Die Schrift ${from} steht nicht mehr im Editor. FONT in dieser Datei anpassen.`);
  main = main.replaceAll(url, `editor/schrift/${to}.woff2`);
}
main = main.replace(/@font-face\{font-family:Noto Sans Mono;[^}]*\}/g, '');
if (/url\(https?:/.test(main)) throw new Error('Der Editor lädt noch eine Schrift von einem fremden Server.');
// The words of the surface come from the own folder too.
// So do the parts it would fetch elsewhere, and the question whether there is a newer version: the answer is always no.
const OWN = [
  ['https://unpkg.com/@sveltia/cms@5.26.2/locales', 'editor/locales'], ['https://unpkg.com/${t}${e?`@${e}`:``}/package.json', 'editor/fassung.json'],
  ['https://unpkg.com/@sveltia/cms@5.26.2/dist/${n}', '${new URL(`editor/`,document.baseURI)}${n}'], ['https://unpkg.com/${e}', '${new URL(`editor/fremd/`,document.baseURI)}${e}'],
];
for (const [from, to] of OWN) {
  if (!main.includes(from)) throw new Error(`Die Adresse ${from} steht nicht mehr im Editor. OWN in dieser Datei anpassen.`);
  main = main.replaceAll(from, to);
}
// What nobody needs here, or what can do harm: raw file text beside the page, emptying a whole page, writing over somebody else's words.
const WEG = [
  ['Verlauf in Dateitext', '{key:`history`,icon:`history`,disabled:!gF.current?.isGit||r},', ''],
  ['Slug und Rückverweise', '{key:`slug`,icon:`label`,disabled:!iQ(e)},{key:`backlinks`,icon:`article_shortcut`,disabled:!t||!HJ({collectionName:t,fileName:n}).length},', ''],
  ['Alles leeren, Standard wiederherstellen', 'pBt=[`revert`,`restore`,`clear`,`unset`]', 'pBt=[`revert`,`clear`]'],
  ['Alles leeren', 'pBt.filter(e=>e in t.available)', 'pBt.filter(e=>e in t.available&&(e!==`clear`||t.scope===`field`))'],
  ['Medien', 'if(n&&d.push({key:`assets`', 'if(!1&&d.push({key:`assets`'],
  ['Eintrag oder Medien anlegen', 'function Yon(e,t){', 'function Yon(e,t){return;'],
  ['Trotzdem speichern', 't.conflict?.canOverwrite===!1?e(o):e(s,-1)', 'e(o)'],
  ['Einstellungen', '{let e=k(()=>q(`settings`));su(y,{get label(){return R(e)},onclick:()=>{gz.isSmallScreen?pz(`/settings`,{transitionType:`forwards`}):t.onOpenSettings()}})}', ''],
  ['Anmelden mit dem Handy', 'ASt.current&&e(C)', '!1&&e(C)'],
  // The browser would want to slide from the form to the sign-in, and Gitea reports that as an error.
  ['Übergang zwischen den Seiten', '@view-transition{navigation:auto}', ''],
  // A folded row shows its day in words (summary in admin/js/felder.mjs), and the editor knows only English ones there.
  ['Wochentage und Monate', 'weekdays:`Sunday_Monday_Tuesday_Wednesday_Thursday_Friday_Saturday`.split(`_`),months:`January_February_March_April_May_June_July_August_September_October_November_December`',
    'weekdays:`Sonntag_Montag_Dienstag_Mittwoch_Donnerstag_Freitag_Samstag`.split(`_`),months:`Januar_Februar_März_April_Mai_Juni_Juli_August_September_Oktober_November_Dezember`'],
  // An empty sheet as long as nothing is wrong. After a fault the message itself leads to it.
  ['Prüfung im Menü', 'ms(n,17,()=>dQt(r.current),', 'ms(n,17,()=>[],'],
  // Two questions where a tap throws words away: the buttons say what happens, and stil.css makes the harmless one the big one.
  ['Frage vor dem Verwerfen', 'get title(){return R(o)},get okLabel(){return R(o)},onOk:()=>{let e=n.current;', 'get title(){return R(o)},okLabel:`Ja, verwerfen`,cancelLabel:`Nein, behalten`,onOk:()=>{let e=n.current;'],
  ['Frage vor dem Neuladen', 'get okLabel(){return R(t)},onOk:async()=>{await l()}', 'okLabel:`Ja, neu laden`,cancelLabel:`Nein, behalten`,onOk:async()=>{await l()}'],
  // The editor tidies up half a second after something was thrown away. Whoever left sooner read that it was kept.
  ['Gemerkt, was verworfen ist', '&&e&&!XW.current.saved&&await cxt(e)', '&&e&&$V(e)&&!XW.current.saved&&await cxt(e)'],
  // Enlarged with two fingers, for tired eyes. An iPhone enlarges by itself where letters are below 16 px: stil.css.
  ['Vergrößern mit zwei Fingern', 'width=device-width, initial-scale=1, maximum-scale=1,', 'width=device-width, initial-scale=1,'],
  ['Konto auf dem Server', 'get disabled(){return R(t)},onclick:()=>{QR(gM.account?.profileURL)}', 'disabled:!0'],
];
for (const [what, from, to] of WEG) {
  if (main.split(from).length !== 2) throw new Error(`„${what}“ steht im Editor jetzt anders. WEG in dieser Datei anpassen.`);
  main = main.replace(from, () => to);
}
writeFileSync(join(TO, 'sveltia-cms.js'), main);

for (const d of ['chunks', 'chunks/assets']) {
  for (const n of readdirSync(join(cms, 'dist', d))) {
    if (statSync(join(cms, 'dist', d, n)).isFile() && !OHNE.test(n)) copyFileSync(join(cms, 'dist', d, n), join(TO, d, n));
  }
}

const de = JSON.parse(readFileSync(join(cms, 'locales/de.json'), 'utf8'));
for (const part of ['config', 'config_editor', 'local_git_skip_reasons', 'additions']) delete de[part];
for (const [path, text] of Object.entries(JSON.parse(readFileSync(join(HERE, 'worte.json'), 'utf8')))) {
  const keys = path.split('.');
  const last = keys.pop();
  const o = keys.reduce((x, k) => x?.[k], de);
  if (typeof o?.[last] !== 'string') throw new Error(`worte.json: "${path}" gibt es im Editor nicht mehr.`);
  o[last] = text;
}
writeFileSync(join(TO, 'locales/de.json'), JSON.stringify(de));

for (const [from, to] of [['latin-wght-normal', 'text'], ['latin-wght-italic', 'text-kursiv']]) copyFileSync(join(sans, `files/source-sans-3-${from}.woff2`), join(TO, `schrift/${to}.woff2`));
// The signs beside the pages stand in the form, not in the editor.
const form = readdirSync(join(TO, '../js')).map((n) => readFileSync(join(TO, '../js', n), 'utf8'));
const all = [main, ...form, ...readdirSync(join(TO, 'chunks')).filter((n) => n.endsWith('.js')).map((n) => readFileSync(join(TO, 'chunks', n), 'utf8'))].join('\n');
const names = join(work, 'names.txt');
writeFileSync(names, [...new Set([...all.matchAll(/[`"']([a-z][a-z0-9_]{1,40})[`"']/g)].map((m) => m[1]))].join('\n'));
execFileSync('python3', ['-I', join(HERE, 'zeichen.py'), join(icons, 'files/material-symbols-outlined-icons-wght-normal.woff2'), names, join(TO, 'schrift/zeichen.woff2')], { stdio: 'inherit' });
writeFileSync(join(TO, 'fassung.json'), '{"version":"5.26.2"}\n');
copyFileSync(join(immutable, 'dist/immutable.es.js'), join(TO, 'fremd/immutable@5.2.1/dist/immutable.es.js'));
copyFileSync(join(immutable, 'LICENSE'), join(TO, 'fremd/immutable@5.2.1/LICENSE.txt'));
copyFileSync(join(cms, 'LICENSE.txt'), join(TO, 'LIZENZ-Sveltia-CMS.txt'));
copyFileSync(join(sans, 'LICENSE'), join(TO, 'schrift/LIZENZ-Source-Sans.txt'));
copyFileSync(join(icons, 'LICENSE'), join(TO, 'schrift/LIZENZ-Material-Symbols.txt'));
writeFileSync(join(TO, 'FASSUNG.txt'), `${Object.values(PACKAGES).map(([u]) => u).join('\n')}\nGeholt und angepasst von umzug/editor/holen.mjs\n`);
rmSync(work, { recursive: true });
console.log('Fertig.');
