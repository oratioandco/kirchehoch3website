// A photo from the phone: cut to the place, its light put right a little, described, agreed to. The files the site needs are drawn anew here in the browser,
// and nothing is sent anywhere before somebody saves. Only light, colour, straightening and cut change, never a face or a body.

import { drawPart, drawWhole, isHeic, openPhoto, partOf, wholeOf } from './ausschnitt.mjs';
import { apply, helpFor, measure, sharpness } from './licht.mjs';
import { el } from './satz.mjs';

const TAKE = 'Foto übernehmen';
const [LYING, UPRIGHT] = [[5, 4], [4, 5]];
const upright = ([w, h]) => h > w;
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) });
const toFile = (c) => new Promise((ok, no) => { c.toBlob((b) => (b ? ok(b) : no(new Error('Das Foto ließ sich nicht verkleinern.'))), 'image/jpeg', 0.8); });
const pixels = (c) => c.getContext('2d').getImageData(0, 0, c.width, c.height);

// Where a photo has one shape for its place, that. Everywhere else a photo taken lying stays lying and one taken upright stays upright, unless somebody
// chooses the other one.
export const shapesFor = ({ ratio, fixed }, [w, h]) => (fixed ? [ratio] : w > h ? [LYING, UPRIGHT] : [UPRIGHT, LYING]);
// The size most phones load has to be there without blowing the photo up. A tenth less nobody sees.
export const leastFor = ({ widths }) => widths[1] * 0.9;
const ORIGINAL = 'Nimm das Original aus der Kamera, nicht das aus WhatsApp.';
// Why a photo is too small for its place, or nothing. size: width and height of the photo.
export function tooSmall(shape, size) {
  const wide = (ratio) => partOf(size, { ratio }).w;
  const [ratio] = shapesFor(shape, size);
  if (wide(ratio) >= leastFor(shape)) return '';
  const own = size[0] > size[1] ? LYING : UPRIGHT;
  return upright(own) !== upright(ratio) && wide(own) >= leastFor(shape)
    ? `Hier steht das Foto ${upright(ratio) ? 'hochkant' : 'quer'}. Von diesem bleibt dafür zu wenig übrig. Nimm eines, das ${upright(ratio) ? 'hochkant' : 'quer'} aufgenommen ist.`
    : `Dieses Foto ist zu klein (${size.join(' mal ')} Bildpunkte), es würde unscharf. ${ORIGINAL}`;
}
// Chats give the photos they have made small a name of their own.
export const fromChat = (name) => /whatsapp|-WA\d{4}|^signal-|^photo_\d{4}-/i.test(name);
// What is weak about the photo as it would stand on the page, with what to do about it. light: measure() of the part, sharp: sharpness() of it.
export function weakIn({ light, sharp }) {
  if (light.middle < 62 && (light.high < 150 || light.middle < 35)) return ['Das Foto ist sehr dunkel. Auf der Website erkennt man darauf wenig. Geh näher ans Fenster oder mach mehr Licht an, ohne Blitz. War es Abend und soll es so aussehen? Dann ist es richtig.'];
  if (light.burnt > 0.25) return ['Das Fenster ist stärker als alles andere, ein großer Teil ist nur noch weiß. Stell dich mit dem Rücken zum Fenster und mach es noch einmal.'];
  if (sharp !== null && sharp < 0.27) return ['Das Foto wirkt unscharf. Ist das Wichtige scharf? Wenn nicht: Wisch einmal über die Linse, halt das Handy ruhig und mach es noch einmal.'];
  return [];
}
const does = ({ red, blue, stops }) => [blue > 1.05 ? 'weniger gelb' : '', red > 1.05 ? 'weniger grün' : '', stops ? 'heller' : ''].filter(Boolean).join(' und ');

// use gets { alt, files: [[width, blob], …] } and puts them into the form. The window closes when that is done.
export function askPhoto({ shape, use, alt = '', first = false }) {
  const { widths } = shape;
  return new Promise((done) => {
    let img = null; // the photo itself, for the files
    let small = null; // the same for looking at, so that a photo of 12 megapixels moves without a halt
    let help = null;
    let name = '';
    let at = {};
    let lines = false;
    const size = () => [img.width, img.height];
    const part = (from = img) => partOf([from.width, from.height], at);

    const say = el('p', { class: 'fehler', role: 'alert' });
    // The message stands right under what it is about, and in sight. On a phone the lower end of the window is often outside.
    const stop = (under, message, focus) => { under.after(say); say.textContent = message; focus?.focus({ preventScroll: true }); say.scrollIntoView({ block: 'center' }); };
    const pick = el('input', { type: 'file', accept: 'image/*', id: 'foto-datei' });
    const choose = el('label', { class: 'waehlen', for: 'foto-datei' }, 'Foto auswählen');
    const ready = el('button', { type: 'button', class: 'haupt', hidden: true, onclick: () => take() }, TAKE);
    const before = el('p', { class: 'klein' }, `${shape.fixed ? `Hier steht das Foto ${upright(shape.ratio) ? 'hochkant' : 'quer'}. Nimm am besten eines, das so aufgenommen ist. ` : ''}${ORIGINAL} Gespeichert wird nur der Ausschnitt, nie der Ort, an dem es aufgenommen wurde.`);

    // ----- the cut
    const whole = el('canvas', { class: 'ganz', tabindex: '0', role: 'application', 'aria-label': 'Das ganze Foto mit dem Rahmen des Ausschnitts. Mit den Pfeiltasten verschieben.' });
    const radio = (group, value, onchange) => el('input', { type: 'radio', name: group, value, onchange });
    const shapes = el('div', { class: 'formen', role: 'radiogroup', 'aria-label': 'Form' });
    const range = (id, min, max, step, onfocus) => el('input', { type: 'range', id, min, max, step, onfocus, onblur: () => { lines = false; draw(); } });
    const near = range('foto-zoom', '1', '3', '0.01');
    const turn = range('foto-gerade', '-8', '8', '0.5', () => { lines = true; draw(); });
    const closer = el('div', {}, el('label', { for: 'foto-zoom' }, 'Näher heran'), near);
    // Closer only as long as enough is left of the photo.
    const room = () => { const most = Math.min(3, partOf(size(), { ...at, near: 1 }).w / leastFor(shape)); closer.hidden = most < 1.05; near.max = String(Math.max(1, most)); at.near = Math.min(at.near, Math.max(1, most)); near.value = String(at.near); };

    // ----- the light
    const views = ['original', 'website'].map((kind) => [kind, el('canvas', { role: 'img', 'aria-label': kind === 'original' ? 'Der Ausschnitt, wie das Foto ist' : 'Der Ausschnitt mit besserem Licht' })]);
    const light = views.map(([kind]) => radio('foto-licht', kind, () => look()));
    const cards = views.map(([kind, view], i) => el('label', { class: 'licht' }, view, el('span', {}, light[i], kind === 'original' ? 'Original' : 'Für die Website')));
    const why = el('p', { class: 'klein' });
    const weak = el('div', { class: 'hinweis', role: 'status' });
    const better = () => help && light[1].checked;

    // ----- the words
    const text = el('textarea', { rows: '3', maxlength: '200', id: 'foto-text' });
    text.value = alt;
    const who = ['Niemand.', 'Nur Erwachsene. Alle sind gefragt und haben Ja gesagt.', 'Auch Kinder. Ihre Eltern haben Ja gesagt, und alle Erwachsenen auch.'].map((s, i) => [radio('foto-wer', String(i), () => { say.textContent = ''; }), s]);
    const asked = el('fieldset', { class: 'wer' }, el('legend', {}, 'Wer ist auf dem Foto zu erkennen?'), ...who.map(([r, s]) => el('label', { class: 'haken' }, r, el('span', {}, s))), el('p', { class: 'klein' }, 'Fehlt noch ein Ja? Frag erst, oder nimm ein anderes Foto.'));

    const step2 = el('div', { class: 'schritte', hidden: true },
      el('div', {}, el('h3', {}, 'Was soll zu sehen sein?'), el('p', { class: 'klein' }, 'Tipp auf das Wichtigste. Lass rundherum etwas Luft.'), whole, shapes, closer, el('label', { for: 'foto-gerade' }, 'Gerade rücken'), turn),
      el('div', {}, el('h3', {}, 'So kommt es auf die Website'), el('div', { class: 'paar' }, ...cards), why, weak,
        el('label', { for: 'foto-text' }, 'Was ist auf dem Foto zu sehen?'), el('p', { class: 'klein' }, 'Ein kurzer Satz. Er wird Menschen vorgelesen, die das Bild nicht sehen. Zum Beispiel: Kinder und Erwachsene bauen an einem Tisch mit bunten Steinen.'), text, asked));

    let waits = 0;
    const draw = () => { cancelAnimationFrame(waits); waits = requestAnimationFrame(paint); };
    function paint() {
      if (!img) return;
      drawWhole(whole, small, part(small), lines);
      for (const [kind, view] of views) {
        view.width = 480;
        view.height = Math.round((480 * at.ratio[1]) / at.ratio[0]);
        const ctx = drawPart(view, small, part(small));
        if (kind === 'website' && help) { const p = pixels(view); apply(p.data, help); ctx.putImageData(p, 0, 0); }
      }
      clearTimeout(soon);
      soon = setTimeout(look, 250);
    }
    // Looks at the part as large as the page shows it, and says a plain word if something is weak.
    let soon = 0;
    function look() {
      if (!img) return;
      const [w, h] = at.ratio;
      const c = canvas(170 * w, 170 * h);
      drawPart(c, img, part());
      const seen = pixels(c);
      if (better()) apply(seen.data, help);
      const tiny = canvas(32 * w, 32 * h);
      c.getContext('2d').putImageData(seen, 0, 0);
      drawPart(tiny, c, partOf([c.width, c.height], { ratio: at.ratio }));
      const words = [...(fromChat(name) ? [`Dieses Foto kommt aus einem Chat, dort verlieren Fotos viel. ${ORIGINAL}`] : []), ...weakIn({ light: measure(pixels(tiny).data), sharp: sharpness(seen.data, c.width) })];
      weak.replaceChildren(...words.map((s) => el('p', {}, s)));
    }
    const setShape = (ratio) => { at = { ...at, ratio }; room(); draw(); };

    pick.addEventListener('change', async () => {
      say.textContent = '';
      const file = pick.files[0];
      if (!file) return;
      const old = img;
      choose.after(say);
      try { img = await openPhoto(file); } catch {
        const heic = isHeic(new Uint8Array(await file.slice(0, 16).arrayBuffer().catch(() => new ArrayBuffer(0))));
        stop(choose, heic ? 'Dieses Foto ist im Format HEIC, und dein Browser kann es nicht öffnen. Öffne das Formular auf dem iPhone, mit dem es gemacht ist, und wähl es dort aus. Oder stell auf dem iPhone unter „Einstellungen“, „Kamera“, „Formate“ auf „Maximale Kompatibilität“ und mach es noch einmal.'
          : 'Diese Datei lässt sich nicht als Foto öffnen. Wähl ein anderes Foto aus.');
        return;
      }
      const little = tooSmall(shape, size());
      if (little) { stop(choose, little); img.close?.(); img = old; return; }
      old?.close?.();
      name = file.name;
      const k = Math.min(1, 1600 / Math.max(...size()));
      small = canvas(img.width * k, img.height * k);
      drawPart(small, img, { x: img.width / 2, y: img.height / 2, w: img.width, h: img.height, turn: 0 });
      const n = Math.min(1, 160 / Math.max(small.width, small.height));
      const tiny = canvas(small.width * n, small.height * n);
      drawPart(tiny, small, { x: small.width / 2, y: small.height / 2, w: small.width, h: small.height, turn: 0 });
      help = helpFor(measure(pixels(tiny).data));
      whole.width = 640;
      whole.height = Math.round((640 * img.height) / img.width);
      whole.style.setProperty('--form', String(img.width / img.height));
      const offered = shapesFor(shape, size()).filter((ratio) => partOf(size(), { ratio }).w >= leastFor(shape));
      at = { ratio: offered[0], x: 0.5, y: 0.5, near: 1, turn: 0 };
      turn.value = '0';
      shapes.replaceChildren(...(offered.length < 2 ? [] : offered.map((ratio, i) => { const r = radio('foto-form', upright(ratio) ? 'hochkant' : 'quer', () => setShape(ratio)); r.checked = !i; return el('label', {}, r, upright(ratio) ? 'Hochkant' : 'Quer'); })));
      // Offered only where it helps, and then it is chosen already.
      cards[1].hidden = !help;
      light[0].hidden = !help;
      light[help ? 1 : 0].checked = true;
      cards[0].lastChild.lastChild.textContent = help ? 'Original' : 'Dein Foto';
      why.textContent = help ? `„Für die Website“ ist ${does(help)}. Sonst ist nichts anders.` : 'Licht und Farben bleiben, wie sie sind.';
      for (const [r] of who) r.checked = false;
      step2.hidden = false;
      ready.hidden = false;
      before.hidden = true;
      dialog.classList.add('offen');
      choose.textContent = 'Ein anderes Foto auswählen';
      choose.classList.add('leise');
      room();
      draw();
    });
    // What was asked for is done: the red sentence goes.
    text.addEventListener('input', () => { say.textContent = ''; });
    near.addEventListener('input', () => { at.near = Number(near.value); draw(); });
    turn.addEventListener('input', () => { at.turn = Number(turn.value); lines = true; room(); draw(); });
    // A tap, not a finger that pushes: so the window can still be moved with a finger on the photo.
    whole.addEventListener('click', (e) => {
      if (!img) return;
      const box = whole.getBoundingClientRect();
      const k = whole.width / box.width;
      [at.x, at.y] = wholeOf(size(), at.turn, whole.width).from((e.clientX - box.left) * k, (e.clientY - box.top) * k);
      draw();
    });
    whole.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!d || !img) return;
      e.preventDefault();
      const [now, [w, h]] = [part(), size()];
      Object.assign(at, { x: now.x / w + d[0] * 0.03, y: now.y / h + d[1] * 0.03 });
      draw();
    });
    const close = () => { if (!dialog.open) return; clearTimeout(soon); cancelAnimationFrame(waits); dialog.close(); dialog.remove(); img?.close?.(); img = null; done(); };
    const take = async () => {
      say.textContent = '';
      if (!img) { stop(choose, 'Wähl zuerst ein Foto aus.'); return; }
      const said = text.value.trim();
      if (said.length < 16) { stop(text, 'Beschreib das Foto bitte in einem kurzen Satz.', text); return; }
      if (/https?:|\.(jpe?g|png|heic)\b|\d{8}/i.test(said)) { stop(text, 'Beschreib, was zu sehen ist, nicht wie die Datei heißt.', text); return; }
      if (!who.some(([r]) => r.checked)) { stop(asked, 'Sag bitte noch, wer zu erkennen ist und ob alle gefragt sind. Ohne das geht es nicht weiter.', who[0][0]); return; }
      ready.disabled = true;
      ready.textContent = 'Einen Moment …';
      try {
        const files = [];
        const [ratio, cut] = [at.ratio, part()];
        // Never larger than the photo is: the largest size falls away where it would only be blown up. Two are always there.
        for (const w of widths.filter((x, i) => i < 2 || x <= cut.w * 1.05)) {
          const c = canvas(w, (w * ratio[1]) / ratio[0]);
          const ctx = drawPart(c, img, cut);
          if (better()) { const p = pixels(c); apply(p.data, help); ctx.putImageData(p, 0, 0); }
          files.push([w, await toFile(c)]);
        }
        if (dialog.open) await use({ alt: said, files });
        close();
      } catch {
        ready.disabled = false;
        ready.textContent = TAKE;
        stop(asked, 'Das Foto ließ sich nicht übernehmen. Versuch es noch einmal oder nimm ein anderes.');
      }
    };
    const dialog = el('dialog', { class: 'foto-fenster', 'aria-labelledby': 'foto-kopf' }, el('h2', { id: 'foto-kopf' }, first ? 'Eigenes Foto zeigen' : 'Anderes Foto nehmen'),
      before, pick, choose, step2, say,
      el('div', { class: 'knoepfe' }, ready, el('button', { type: 'button', onclick: close }, 'Abbrechen')));
    dialog.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
    document.body.append(dialog);
    dialog.showModal();
  });
}
