// Every page: menu, header, copy button, gentle appearing. Without this file everything can still be read and reached.
(() => {
  const root = document.documentElement;
  root.classList.add('js');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  // Links to a place on the same page glide there. A page opened at one of its places does not race down to it first.
  addEventListener('load', () => setTimeout(() => root.classList.add('glides'), 300));

  // Some browsers enlarge the words alone, without the page knowing. If they no longer fit, everything may break, first of all between
  // its words, and where a word of the header touches the sign in the middle, the header keeps to three links.
  const nav = document.querySelector('.kh3-bar nav');
  const narrow = [root, nav, ...document.querySelectorAll('.kh3-notice, .body:has(> table), .kh3-foot .columns > *, .kh3-pages ul')];
  const [left, sign, right] = nav.children;
  const touches = () => {
    const [a, b, c] = [left, sign, right].map((e) => e.getBoundingClientRect());
    return b.width && (a.right > b.left || c.left < b.right);
  };
  // What is spoken large or in small capitals: words that belong together part when their line has no room for both. A word longer than
  // its line gets a hyphen, but the largest ones, and the words in a field of colour, keep whole and become a little smaller.
  const large = '.inner main :is(h1, h2, h3), .kh3-opening h1, .kh3-voice, .kh3-big, .kh3-name, .kh3-fact, .kh3-label, .kh3-next p:first-child, .start section:not(.kh3-opening) :is(h2, h3), .kh3-foot h2';
  const shrinks = 'h1, .start h2, .kh3-foot h2, .kh3-plate .kh3-voice';
  // The headline of the start page stands in lines of its own, and each of them cuts off what is too long.
  const boxes = (h) => { const lines = h.querySelectorAll('.line > *'); return lines.length ? [...lines] : [h]; };
  // How far the words reach from the left edge of their box, to the fraction of a pixel. The box itself only knows whole ones.
  const words = document.createRange();
  const reach = (e) => { words.selectNodeContents(e); return words.getBoundingClientRect().right - e.getBoundingClientRect().left; };
  // part: what makes ordinary spaces of those that hold two words together.
  const fit = (heads, part) => {
    const { classList } = document.documentElement;
    for (const h of heads) { h.classList.remove('loose', 'splits'); if (h.style.fontSize) h.style.fontSize = ''; }
    const room = new Map(heads.flatMap(boxes).map((e) => [e, parseFloat(getComputedStyle(e).width)]));
    const wide = (h) => boxes(h).some((e) => reach(e) > room.get(e) + .1);
    const share = (h) => Math.min(...boxes(h).map((e) => (room.get(e) - 1) / reach(e)));
    const tight = (list) => {
      classList.add('whole');
      const found = list.filter(wide);
      classList.remove('whole');
      return found;
    };
    const loose = tight(heads);
    for (const h of loose) h.classList.add('loose');
    for (const h of loose.length ? tight(loose) : []) {
      classList.add('whole');
      const fits = h.matches(shrinks) && share(h) > .6;
      // Not in every browser do letters become narrower in step with their size. What is still missing comes off as well.
      for (let i = 0; fits && i < 4 && (!i || wide(h)); i += 1) h.style.fontSize = `${parseFloat(getComputedStyle(h).fontSize) * share(h)}px`;
      classList.remove('whole');
      if (!fits) { part(h); h.classList.add('splits'); }
    }
  };
  const heads = [...document.querySelectorAll(large)];
  // Where words may part, the space that held them together becomes an ordinary one. It comes back as soon as the width changes, for
  // example when a phone is turned, and when the own typefaces have arrived.
  const parted = [];
  const spaces = (e) => {
    for (const n of e.childNodes) {
      if (n.nodeType !== 3) spaces(n);
      else if (n.data.includes('\u00a0')) { const held = n.data; n.data = held.replace(/\u00a0/g, ' '); parted.push([n, held, n.data]); }
    }
  };
  let width = 0;
  const measure = () => {
    if (width !== root.clientWidth) {
      width = root.clientWidth;
      root.classList.remove('grown', 'short');
      for (const [n, held, now] of parted.splice(0).reverse()) if (n.data === now) n.data = held;
    }
    fit(heads, spaces);
    if (touches()) root.classList.add('short');
    root.classList.add('whole');
    const full = narrow.some((e) => e.scrollWidth > e.clientWidth + 1);
    root.classList.remove('whole');
    if (full && !root.classList.contains('grown')) { root.classList.add('grown'); spaces(document.body); fit(heads, spaces); }
  };
  new ResizeObserver(measure).observe(document.body);
  document.fonts?.addEventListener('loadingdone', () => { width = 0; measure(); });

  // "Deutsch" leads to the German page that belongs to the part being read, best to the one the reader came from.
  const german = document.querySelectorAll('[data-pairs]');
  if (german.length) {
    const pairs = JSON.parse(german[0].dataset.pairs);
    const from = document.referrer.replace(/#.*/, '');
    const point = () => {
      const pages = pairs[location.hash] ?? pairs[''];
      const back = pages.find((p) => new URL(p, location.href).href === from);
      for (const a of german) a.href = back ?? pages[0];
    };
    point();
    addEventListener('hashchange', point);
  }

  // "Menü" is a link to the list of pages at the foot. Here it becomes a button for the sheet.
  const sheet = document.getElementById('menue');
  const link = document.querySelector('.kh3-bar .menu');
  if (sheet?.showModal && link) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'menu';
    button.textContent = link.textContent;
    button.setAttribute('aria-haspopup', 'dialog');
    link.replaceWith(button);
    button.addEventListener('click', () => {
      root.style.scrollbarGutter = innerWidth > root.clientWidth ? 'stable' : '';
      root.style.overflow = 'hidden';
      sheet.showModal();
      sheet.scrollTop = 0;
    });
    sheet.addEventListener('close', () => { root.style.overflow = ''; root.style.scrollbarGutter = ''; });
    sheet.querySelector('button').addEventListener('click', () => sheet.close());
    // A link to a place on this very page closes the sheet and goes there.
    sheet.addEventListener('click', (e) => { if (e.target.closest('a')) sheet.close(); });
  }

  // On the start page the header settles on paper once the page moves.
  const bar = document.querySelector('.start .kh3-bar');
  if (bar) {
    const mark = document.createElement('i');
    mark.style.cssText = 'position:absolute;top:0;height:50px;width:1px';
    document.body.prepend(mark);
    new IntersectionObserver(([e]) => bar.classList.toggle('down', !e.isIntersecting)).observe(mark);
  }

  // "Nummer kopieren"
  for (const box of document.querySelectorAll('.kh3-account')) {
    const row = box.querySelector('.kh3-copy');
    const [button, answer] = row.children;
    row.hidden = false;
    button.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(box.dataset.iban);
        answer.textContent = button.dataset.done;
      } catch {
        answer.textContent = button.dataset.fail;
        const range = document.createRange();
        range.selectNodeContents(box.querySelector('.iban'));
        getSelection().removeAllRanges();
        getSelection().addRange(range);
      }
    });
  }

  // Things below the first screen rise once when they come into view. What is on the first screen stays as it is.
  if (calm.matches || document.body.classList.contains('quiet') || !('IntersectionObserver' in window)) return;
  const met = new WeakSet();
  const come = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting, boundingClientRect } of entries) {
      const below = !isIntersecting && boundingClientRect.top > innerHeight * 0.92;
      if (!met.has(target)) {
        met.add(target);
        if (below && boundingClientRect.top > innerHeight) { target.classList.add('rise', 'waits'); continue; }
      }
      if (below) continue;
      target.classList.add('comes');
      target.classList.remove('waits');
      come.unobserve(target);
    }
  }, { rootMargin: '100000px 0px -8% 0px' }); // the area reaches far up, so that nothing jumped over stays hidden
  for (const el of document.querySelectorAll('.rise, .inner .kh3-section .in > *, .inner .kh3-short section, .inner .kh3-closing .in > *')) come.observe(el);
  // Whoever switches movement off, prints or tabs along sees everything at once.
  const all = () => document.querySelectorAll('.waits').forEach((el) => el.classList.remove('waits'));
  calm.addEventListener('change', all);
  addEventListener('beforeprint', all);
  document.addEventListener('focusin', (e) => e.target.closest('.waits')?.classList.remove('waits'));
})();
