// A photo from the phone: cut to the place, described, agreed to. The files the site needs are drawn anew here in the browser.
// Drawing carries over the picture only: place, time and camera, which a phone writes into every photo, stay behind.

import { el } from './satz.mjs';

const TAKE = 'Foto übernehmen';
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const toFile = (c) => new Promise((ok, no) => { c.toBlob((b) => (b ? ok(b) : no(new Error('Das Foto ließ sich nicht verkleinern.'))), 'image/jpeg', 0.8); });

// use gets { alt, files: [[width, blob], …] } and puts them into the form. The window closes when that is done.
export function askPhoto({ shape, use, alt = '', first = false }) {
  const { widths } = shape;
  let { ratio } = shape;
  return new Promise((done) => {
    let img = null;
    let [zoom, x, y] = [1, 0.5, 0.5];
    const W = 300;
    let H = Math.round((W * ratio[1]) / ratio[0]);
    const view = el('canvas', { width: W * 2, height: H * 2, tabindex: '0', role: 'img', 'aria-label': 'Ausschnitt des Fotos. Mit den Pfeiltasten verschieben.' });
    const say = el('p', { class: 'fehler', role: 'alert' });
    // The message stands right under what it is about, and in sight. On a phone the lower end of the window is often outside.
    const stop = (under, message, at) => { under.after(say); say.textContent = message; at?.focus({ preventScroll: true }); say.scrollIntoView({ block: 'center' }); };
    const pick = el('input', { type: 'file', accept: 'image/*', id: 'foto-datei' });
    const choose = el('label', { class: 'waehlen', for: 'foto-datei' }, 'Foto auswählen');
    const ready = el('button', { type: 'button', class: 'haupt', hidden: true, onclick: () => take() }, TAKE);
    const slide = el('input', { type: 'range', min: '1', max: '3', step: '0.01', value: '1', id: 'foto-zoom' });
    const text = el('textarea', { rows: '3', maxlength: '200', id: 'foto-text' });
    const agreed = el('input', { type: 'checkbox', id: 'foto-ja' });
    text.value = alt;
    const cut = () => {
      const s = Math.min(img.width / ratio[0], img.height / ratio[1]) / zoom;
      const [w, h] = [s * ratio[0], s * ratio[1]];
      return [(img.width - w) * x, (img.height - h) * y, w, h];
    };
    // Has the photo no room to move up or down, a finger on it moves the window, not the photo.
    const free = () => { const [, , , h] = cut(); view.style.touchAction = img.height - h > 1 ? 'none' : 'pan-y'; };
    const draw = () => { if (img) view.getContext('2d').drawImage(img, ...cut(), 0, 0, W * 2, H * 2); };
    const move = (dx, dy) => { const [, , w, h] = cut(); const [W, H] = [view.clientWidth, view.clientHeight]; const go = (v, d, room) => (room > 0 ? Math.min(1, Math.max(0, v - d / room)) : 0.5); x = go(x, (dx * w) / W, img.width - w); y = go(y, (dy * h) / H, img.height - h); draw(); };
    const tick = el('label', { class: 'haken', for: 'foto-ja' }, agreed, el('span', {}, 'Niemand ist zu erkennen, oder alle sind einverstanden, bei Kindern die Eltern.'));
    const step2 = el('div', { hidden: true },
      el('p', {}, 'Schieb das Foto, bis das Wichtige im Rahmen ist.'), view, el('label', { for: 'foto-zoom' }, 'Näher heran'), slide,
      el('label', { for: 'foto-text' }, 'Was ist auf dem Foto zu sehen?'), el('p', { class: 'klein' }, 'Ein kurzer Satz. Er wird Menschen vorgelesen, die das Bild nicht sehen. Zum Beispiel: Kinder und Erwachsene bauen an einem Tisch mit bunten Steinen.'), text,
      tick);
    pick.addEventListener('change', async () => {
      say.textContent = '';
      const file = pick.files[0];
      if (!file) return;
      try { img = await createImageBitmap(file); } catch { stop(choose, 'Dieses Foto lässt sich hier nicht öffnen. Mach auf dem Handy ein Bildschirmfoto davon und nimm das, oder wähl ein anderes.'); return; }
      if (Math.min(img.width / ratio[0], img.height / ratio[1]) * ratio[0] < 600) { stop(choose, `Dieses Foto ist zu klein (${img.width} mal ${img.height} Bildpunkte), es würde unscharf. Nimm das Original aus der Fotosammlung, nicht eines aus einem Chat.`); img = null; return; }
      // A photo taken lying stays lying, one taken upright stays upright: its frame on the page follows it. Only a few places have one shape for all.
      ratio = img.width > img.height && !shape.fixed ? [5, 4] : shape.ratio;
      H = Math.round((W * ratio[1]) / ratio[0]);
      view.height = H * 2;
      [zoom, x, y] = [1, 0.5, 0.5];
      slide.value = '1';
      step2.hidden = false;
      ready.hidden = false;
      choose.textContent = 'Ein anderes Foto auswählen';
      choose.classList.add('leise');
      free();
      draw();
    });
    // What was asked for is done: the red sentence goes.
    for (const n of [text, agreed]) n.addEventListener('input', () => { say.textContent = ''; });
    slide.addEventListener('input', () => { zoom = Number(slide.value); free(); draw(); });
    let from = null;
    view.addEventListener('pointerdown', (e) => { from = [e.clientX, e.clientY]; view.setPointerCapture(e.pointerId); });
    view.addEventListener('pointermove', (e) => { if (!from) return; move(e.clientX - from[0], e.clientY - from[1]); from = [e.clientX, e.clientY]; });
    for (const n of ['pointerup', 'pointercancel']) view.addEventListener(n, () => { from = null; });
    view.addEventListener('keydown', (e) => { const d = { ArrowLeft: [10, 0], ArrowRight: [-10, 0], ArrowUp: [0, 10], ArrowDown: [0, -10] }[e.key]; if (d && img) { e.preventDefault(); move(...d); } });
    const close = () => { if (!dialog.open) return; dialog.close(); dialog.remove(); img?.close?.(); done(); };
    const take = async () => {
      say.textContent = '';
      if (!img) { stop(choose, 'Wähl zuerst ein Foto aus.'); return; }
      const said = text.value.trim();
      if (said.length < 16) { stop(text, 'Beschreib das Foto bitte in einem kurzen Satz.', text); return; }
      if (/https?:|\.(jpe?g|png|heic)\b|\d{8}/i.test(said)) { stop(text, 'Beschreib, was zu sehen ist, nicht wie die Datei heißt.', text); return; }
      if (!agreed.checked) { stop(tick, 'Setz den Haken, wenn niemand zu erkennen ist oder alle einverstanden sind. Fehlt noch jemand, nimm ein anderes Foto oder frag erst.', agreed); return; }
      ready.disabled = true;
      ready.textContent = 'Einen Moment …';
      try {
        const files = [];
        // Never larger than the photo is: the largest size falls away where it would only be blown up. Two are always there.
        for (const w of widths.filter((x, i) => i < 2 || x <= cut()[2] * 1.05)) {
          const c = canvas(w, Math.round((w * ratio[1]) / ratio[0]));
          const ctx = c.getContext('2d');
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, ...cut(), 0, 0, c.width, c.height);
          files.push([w, await toFile(c)]);
        }
        if (dialog.open) await use({ alt: said, files });
        close();
      } catch {
        ready.disabled = false;
        ready.textContent = TAKE;
        stop(tick, 'Das Foto ließ sich nicht übernehmen. Versuch es noch einmal oder nimm ein anderes.');
      }
    };
    const dialog = el('dialog', { class: 'foto-fenster', 'aria-labelledby': 'foto-kopf' }, el('h2', { id: 'foto-kopf' }, first ? 'Eigenes Foto zeigen' : 'Anderes Foto nehmen'),
      pick, choose, step2, say,
      el('div', { class: 'knoepfe' }, ready, el('button', { type: 'button', onclick: close }, 'Abbrechen')));
    dialog.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
    document.body.append(dialog);
    dialog.showModal();
  });
}
