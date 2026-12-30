// Every page: menu, header, copy button, gentle appearing. Without this file everything can still be read and reached.
(() => {
  const root = document.documentElement;
  root.classList.add('js');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  // Links to a place on the same page glide there. A page opened at one of its places does not race down to it first.
  addEventListener('load', () => setTimeout(() => root.classList.add('glides'), 300));

  // Some browsers enlarge the words alone, without the page knowing. If they no longer fit, everything may break, first of all between
  // its words, and where a word of the header touches the sign in the middle, the header keeps to three links, and if that is not enough, to its two words.
  const nav = document.querySelector('.kh3-bar nav');
  const narrow = [root, nav, ...document.querySelectorAll('.kh3-notice, .body:has(> table), .kh3-foot .ways > *, .kh3-pages ul')];
  const touches = (row) => {
    const [a, b, c] = [...row.children].map((e) => e.getBoundingClientRect());
    return b.width && (a.right > b.left || c.left < b.right);
  };
  // What is spoken large or in small capitals: words that belong together part when their line has no room for both. A word longer than
  // its line gets a hyphen, but the largest ones, and the words in a field of colour, keep whole and become a little smaller.
  const large = '.inner main :is(h1, h2, h3):not(.kh3-invite h2), .kh3-opening h1, .kh3-voice, .kh3-big, .kh3-name, .kh3-fact, .kh3-label, .kh3-next p:first-child, .kh3-invite .date, .start section:not(.kh3-opening, .kh3-invite) :is(h2, h3), .kh3-answer .word';
  const shrinks = 'h1, .hoch *, .start h2, .kh3-invite .date, .kh3-answer .word';
  // How far the words reach from the left edge of their box, to the fraction of a pixel. The box itself only knows whole ones. Of a headline that
  // stands in lines of its own, as on the start page, the longest line counts.
  const words = document.createRange();
  const reach = (e) => { words.selectNodeContents(e); return words.getBoundingClientRect().right - e.getBoundingClientRect().left; };
  // part: what makes ordinary spaces of those that hold two words together.
  const fit = (heads, part) => {
    const { classList } = document.documentElement;
    for (const h of heads) { h.classList.remove('loose', 'splits'); if (h.style.fontSize) h.style.fontSize = ''; }
    const room = new Map(heads.map((h) => [h, parseFloat(getComputedStyle(h).width)]));
    const wide = (h) => reach(h) > room.get(h) + .1;
    const share = (h) => (room.get(h) - 1) / reach(h);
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
  let own = false; // only with the own typefaces does a word that is too wide mean that the letters were enlarged
  const measure = () => {
    root.style.setProperty('--bars', `${innerWidth - root.clientWidth}px`); // a scroll bar that takes room is not part of the page
    if (width !== root.clientWidth) {
      width = root.clientWidth;
      root.classList.remove('grown', 'short');
      nav.classList.remove('tight');
      for (const [n, held, now] of parted.splice(0).reverse()) if (n.data === now) n.data = held;
    }
    fit(heads, spaces);
    if (touches(nav)) root.classList.add('short');
    if (touches(nav)) nav.classList.add('tight');
    root.classList.add('whole');
    const full = narrow.some((e) => e.scrollWidth > e.clientWidth + 1);
    root.classList.remove('whole');
    if (full && own && !root.classList.contains('grown')) { root.classList.add('grown'); root.classList.remove('opens'); spaces(document.body); fit(heads, spaces); }
  };
  new ResizeObserver(measure).observe(document.body);
  document.fonts?.addEventListener('loadingdone', () => { width = 0; measure(); });
  const settled = () => { own = true; width = 0; measure(); };
  if (document.fonts) document.fonts.ready.then(settled); else settled();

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
      const top = sheet.querySelector('.top');
      top.classList.remove('tight');
      if (touches(top)) top.classList.add('tight');
      sheet.scrollTop = 0;
    });
    sheet.addEventListener('close', () => { root.style.overflow = ''; root.style.scrollbarGutter = ''; });
    sheet.querySelector('button').addEventListener('click', () => sheet.close());
    // A link to a place on this very page closes the sheet and goes there.
    sheet.addEventListener('click', (e) => { if (e.target.closest('a')) sheet.close(); });
  }

  // One sign at a time: while the whole one of a section or of the foot stands in sight, the small one in the header steps back (.beside). On the start page
  // the header takes its paper, and the small sign, when the large one of the opening has gone up behind it (.down).
  const bar = document.querySelector('.kh3-bar');
  const whole = document.querySelector('.kh3-opening .logo-whole');
  // On a page as short as the window the small one stays: there it is the way to the start page.
  const foot = document.querySelector('.kh3-foot .sign img');
  const signs = [whole, ...document.querySelectorAll('.kh3-horizon .kh3-logo'), foot.getBoundingClientRect().top + scrollY > innerHeight && foot].filter(Boolean);
  if (signs.length) {
    const seen = new Set();
    const see = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) seen[isIntersecting ? 'add' : 'delete'](target);
      bar.classList.toggle('down', !seen.has(whole));
      bar.classList.toggle('beside', seen.size > 0 && !seen.has(whole));
    }, { rootMargin: `-${bar.offsetHeight}px 0px 0px` });
    for (const e of signs) see.observe(e);
  }

  // How much paper the words below the sign of the opening need, if it is more than the style sheet expects: a long name of a special service.
  const [entrance, ground] = ['.kh3-entrance', '.kh3-opening .ground'].map((q) => document.querySelector(q));
  if (ground) {
    new ResizeObserver(() => {
      const least = parseFloat(getComputedStyle(ground).minHeight);
      const more = ground.offsetHeight > least + 1;
      if (more) entrance.style.setProperty('--ground', `${ground.offsetHeight}px`); else entrance.style.removeProperty('--ground');
    }).observe(ground);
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

  // Headlines and photos below the first screen appear once when they come into view: a headline rises out of its line, a photo comes
  // out from under the light, and a When climbs up behind its word. What one reads never moves, and what is on the first screen stays as it
  // is. The room behind the opening is there already: the opening itself uncovers it. The row of people comes in from the side, and that is
  // enough (js/scroll.js).
  if (calm.matches || document.body.classList.contains('quiet') || !('IntersectionObserver' in window)) return;
  const met = new WeakSet();
  const come = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting, boundingClientRect } of entries) {
      const below = !isIntersecting && boundingClientRect.top > innerHeight * 0.92;
      if (!met.has(target)) {
        met.add(target);
        if (below && boundingClientRect.top > innerHeight) { target.classList.add('waits'); continue; }
      }
      if (below) continue;
      target.classList.add('comes');
      target.classList.remove('waits');
      come.unobserve(target);
    }
  }, { rootMargin: '100000px 0px -8% 0px' }); // the area reaches far up, so that nothing jumped over stays hidden
  for (const el of document.querySelectorAll('.rise, .inner .kh3-section h2:not(.hoch *), .hoch:not(.hoch--title):has(.tag), .pane:not(.field, .kh3-room .pane, .kh3-row .pane)')) come.observe(el);
  // Whoever switches movement off, prints or tabs along sees everything at once.
  const all = () => document.querySelectorAll('.waits').forEach((el) => el.classList.remove('waits'));
  calm.addEventListener('change', all);
  addEventListener('beforeprint', all);
  document.addEventListener('focusin', (e) => e.target.closest('.waits')?.classList.remove('waits'));
})();
