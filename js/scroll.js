// What turns and moves because one scrolls: the light in the opening, behind the sign and in the closing invitation, the band and the row. Nothing here
// runs by itself, and nothing stops half way. Without this file, or for somebody who wants no movement, everything stands still, and that
// is a finished page.
(() => {
  const root = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const phone = matchMedia('(max-width: 43.99em)');
  const sources = document.currentScript.dataset.gsap.split(' ');
  const entrance = document.querySelector('.kh3-entrance');
  const horizons = document.querySelectorAll('.kh3-horizon .sky, .kh3-invite');
  const bands = document.querySelectorAll('.kh3-band p');
  const rows = document.querySelectorAll('.kh3-row ul');

  // A band says its words as often as the line is long, and a little further.
  for (const p of bands) {
    const one = p.firstElementChild;
    for (let i = Math.ceil((Math.max(screen.width, innerWidth) * 1.4) / one.offsetWidth); i > 0; i -= 1) {
      const copy = one.cloneNode(true);
      copy.setAttribute('aria-hidden', 'true');
      p.append(copy);
    }
    p.parentElement.classList.add('full');
  }

  // The three beams of the sign, in degrees above the ground line.
  const BEAMS = [61.7, 49, 38.2];
  const FROM = [68, 54, 43]; // where each of them begins to come up (css, .rays)
  const mix = (a, b, t) => a + (b - a) * t;
  const WORDS = [50, 66]; // the degrees between which the three words of the opening fade

  // The opening. The sheet of light turns up about the corner of the sign, as a door turns about its hinge, and behind it lies the room. The
  // beams run ahead of its edge, so what goes up last is rosé, and the edge itself is a seam of light (.trail). The three words lie on the sheet,
  // turned back by the same angle, so they stand still until the edge has passed them. The sign, the day and the place do not move at all, and
  // the sentence of the room rises out of its lines when the light has gone past it (.passed). Two headlines are never to be read at once: the
  // three words fade while the edge goes over them, and are gone before the sentence comes. Only transforms and opacity change.
  //
  // The thumb leads the sheet, but it never stays half open: when the scrolling ends, it goes on by itself in the direction it was going,
  // in little more than half a second. That moves the light, never the page. From there the next scroll leads it on.
  const open = (gsap, ScrollTrigger) => {
    const [sheet, still, trail, whole, bar] = ['.sheet', '.still', '.trail', '.logo-whole'].map((q) => entrance.querySelector(q)).concat(document.querySelector('.kh3-bar'));
    const beams = entrance.querySelectorAll('.rays i');
    const photo = entrance.querySelector('.kh3-room figure');
    const words = entrance.querySelector('.still h1');
    const clamp = gsap.utils.clamp(0, 1);
    let [ox, last] = [0, 0];
    const draw = (p) => {
      const line = 90 * p; // the edge of the sheet
      const aside = (ox + 2) * clamp((p - 0.72) / 0.28); // at last it leaves the window at the left
      const r = (line * Math.PI) / 180;
      sheet.style.transform = p ? `translateX(${-aside}px) rotate(${-line}deg)` : '';
      still.style.transform = p ? `translate(${aside * Math.cos(r)}px,${aside * Math.sin(r)}px) rotate(${line}deg)` : '';
      trail.style.transform = p ? `translateX(${-aside}px) rotate(${-line}deg) scale(4)` : '';
      trail.style.opacity = p ? Math.min(1, p * 60) : '';
      beams.forEach((beam, i) => { beam.style.transform = p ? `rotate(${line - mix(FROM[i], 124 - i * 9, p)}deg) scale(4)` : ''; });
      words.style.opacity = p ? clamp((WORDS[1] - line) / (WORDS[1] - WORDS[0])) : '';
      // The sentence comes when the words have gone, and is gone before they come back.
      if (line !== last) entrance.classList.toggle('passed', line > (line > last ? 68 : 72));
      last = line;
      for (const e of [sheet, trail]) e.classList.toggle('gone', p > 0.999);
      entrance.classList.toggle('ajar', p > 0); // only now can the photo behind be seen
      // On a phone the photo needs the place where the sign stands. The sign goes with the light, and the small one in the header takes over.
      whole.style.opacity = p && phone.matches && photo ? Math.max(0, 1 - p * 6) : '';
      bar.classList.toggle('solid', p > 0.94 && Boolean(photo || gone));
    };
    let gone = false; // the window with the opening and the room has begun to go up. Asked every time: a page may be opened far below it
    const now = { shown: 0 };
    const REACH = 0.45; // the light turns over half a window, and the rest of the way, more than another half, belongs to the open room: one flick of a thumb never carries past its sentence
    let [led, was, down] = [0, 0, true];
    const go = (to, duration, ease) => gsap.to(now, { shown: to, duration, ease, overwrite: true, onUpdate: () => draw(now.shown) });
    const follow = ({ progress }) => {
      const at = clamp(progress / REACH);
      // A thumb that lifts moves back by a hair, and some browsers round the last step. Only a real way back turns the light around.
      const back = down ? was - at : at - was;
      if (back > (at > 0 && at < 1 ? 0.03 : 0)) down = !down;
      else if (back >= 0) return;
      // From where the sheet stands to wide open at the end of the way, and to shut at its beginning.
      led = down ? 1 - (1 - led) * ((1 - at) / (1 - was)) : led * (at / was);
      was = at;
      go(led, 0.2, 'power2.out');
    };
    const settle = () => {
      if (was <= 0 || was >= 1) return;
      // Small pushes with a rest between them count together: then the way decides, not only how far the sheet has come.
      led = down ? Number(Math.max(led, was) > 0.12) : Number(Math.min(led, was) >= 0.88);
      if (now.shown !== led) go(led, 0.6, 'power2.inOut');
    };
    const see = (t) => { gone = t.progress === 1; follow(t); draw(now.shown); };
    root.classList.add('turns');
    const turn = ScrollTrigger.create({ trigger: entrance, start: 'top top', end: () => `+=${entrance.offsetHeight - innerHeight}`, onUpdate: see, onRefresh: (t) => { ox = parseFloat(getComputedStyle(still).transformOrigin); see(t); }, invalidateOnRefresh: true });
    ScrollTrigger.addEventListener('scrollEnd', settle);
    // While one looks into the room and goes on, the photo comes to rest, or without one the light in the room goes on rising. So nothing on
    // the way stands dead, and every push of a thumb is answered. The way itself is not made shorter: one flick would carry past the sentence.
    const img = photo?.querySelector('img') ?? entrance.querySelector('.kh3-room.bare');
    const rest = img && gsap.fromTo(img, { '--settle': photo ? 1.2 : 40 }, { '--settle': photo ? 1 : 0, ease: 'none', scrollTrigger: { trigger: entrance, start: 'top top', end: 'bottom bottom', scrub: true, invalidateOnRefresh: true } });
    return () => { gsap.killTweensOf(now); rest?.scrollTrigger.kill(); rest?.kill(); img?.style.removeProperty('--settle'); ScrollTrigger.removeEventListener('scrollEnd', settle); turn.kill(); root.classList.remove('turns', 'opens'); bar.classList.remove('solid'); draw(0); entrance.classList.remove('passed'); };
  };
  // Behind the sign and in the closing invitation the light goes up while it comes into view, and its three beams stand at last in the three
  // lines of the sign on the edge below.
  const rise = (gsap) => {
    for (const sky of horizons) {
      // Whoever jumped to the end of a page has the light in sight already: it stands as it is, and nothing begins again before their eyes.
      if (!entrance && sky.getBoundingClientRect().top < innerHeight * 0.92) continue;
      sky.querySelectorAll('.rays i').forEach((beam, i) => {
        const turn = parseFloat(getComputedStyle(beam).getPropertyValue('--turn')) || FROM[i];
        gsap.fromTo(beam, { rotation: -turn * 0.55, scale: 4 }, { rotation: -turn, scale: 4, ease: 'none', scrollTrigger: { trigger: sky, start: 'top 92%', end: () => `+=${Math.min(innerHeight * 0.62, sky.offsetHeight)}`, scrub: 0.35, invalidateOnRefresh: true } });
      });
    }
  };
  const slide = (gsap) => {
    for (const p of bands) gsap.to(p, { x: () => innerWidth * -0.3, ease: 'none', scrollTrigger: { trigger: p.parentElement, start: 'top bottom', end: 'bottom top', scrub: 0.5, invalidateOnRefresh: true } });
  };
  // The row of people. While the section comes up it draws in from the right. It passes while its photos stand whole in the window, from the
  // first to the last, so every one of them is seen, however wide the window is and however many there are. On a phone the thumb moves it.
  const pass = (gsap, ScrollTrigger) => {
    if (phone.matches) return;
    for (const list of rows) {
      const header = document.querySelector('.kh3-bar').offsetHeight;
      const go = gsap.quickTo(list, 'x', { duration: 0.35, ease: 'power2.out' });
      const move = ({ progress, start, end }) => {
        const whole = list.offsetHeight / (end - start); // from here on the photos stand whole in the window
        const side = parseFloat(getComputedStyle(list).paddingInlineEnd);
        const far = Math.min(0, innerWidth - list.offsetWidth + Math.max(0, side - 48)); // the last photo stands 48 px from the edge
        // It is through a little before the photos leave the window, so the last one is seen too, also by somebody who scrolls fast.
        // What a mouse or the arrow keys have moved is there already: the row never runs on until nothing of it is left in the window.
        go(Math.max(far + list.parentElement.scrollLeft, progress < whole ? innerWidth * 0.08 * (1 - progress / whole) : far * Math.min(1, (progress - whole) / (1 - whole) / 0.85)));
      };
      const way = ScrollTrigger.create({ trigger: list, start: 'top bottom', end: () => `top ${header}px`, onUpdate: move, onRefresh: move, invalidateOnRefresh: true });
      // Pushed by hand it has another end at once, not only when the page moves again.
      list.parentElement.addEventListener('scroll', () => { if (!calm.matches) move(way); }, { passive: true });
    }
  };
  const load = (src) => new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = ok;
    s.onerror = no;
    document.head.append(s);
  });
  let begun = false;
  const begin = async () => {
    if (begun || calm.matches) return;
    begun = true;
    try { for (const s of sources) await load(s); } catch { root.classList.remove('opens'); return; } // then everything stands still, as without a script
    const { gsap, ScrollTrigger } = window;
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.config({ ignoreMobileResize: true }); // the address bar of a phone comes and goes: nothing may jump
    let close;
    const all = gsap.context(() => { slide(gsap); rise(gsap); pass(gsap, ScrollTrigger); });
    // Whether the light may turn like a door is asked before the first paint (build.mjs, DOOR), and again when a phone is turned or a window
    // changes its size. Somebody enlarges the words so far that they need the height (js/site.js): then the room stands below the opening.
    const door = () => {
      const opens = root.classList.contains('opens');
      if (opens === Boolean(close)) return;
      if (close) { close(); close = null; } else close = open(gsap, ScrollTrigger);
      ScrollTrigger.refresh();
    };
    if (entrance) {
      door();
      const watch = new MutationObserver(door);
      watch.observe(root, { attributeFilter: ['class'] });
      let [w, h, ask] = [innerWidth, innerHeight, 0];
      // Turned, a phone gives the opening another height, and below it the browser loses the place where somebody reads. So the first thing
      // in sight is remembered, with how much of it has gone up behind the header, and comes back to where it stood.
      const TOP = 90;
      let [reads, wait] = [null, 0];
      const note = () => {
        if (innerWidth !== w) return;
        reads = null;
        if (entrance.getBoundingClientRect().bottom > TOP) return;
        for (const e of document.querySelectorAll('.kh3-entrance ~ * :is(h2, h3, p, figure)')) {
          const { top, bottom, height } = e.getBoundingClientRect();
          if (height && bottom > TOP) { reads = { e, gone: Math.max(0, (TOP - top) / height), at: Math.max(TOP, top) }; return; }
        }
      };
      addEventListener('scroll', () => { clearTimeout(wait); wait = setTimeout(note, 120); }, { passive: true });
      // The address bar of a phone comes and goes: that changes the height a little, and is no other window.
      const again = () => {
        if (innerWidth === w && Math.abs(innerHeight - h) <= 120) return;
        clearTimeout(ask);
        ask = setTimeout(() => {
          [w, h] = [innerWidth, innerHeight];
          if (!calm.matches && !root.classList.contains('grown')) kh3Door(root);
          ScrollTrigger.refresh();
          if (!reads) return;
          const { top, height } = reads.e.getBoundingClientRect();
          scrollBy({ top: top + reads.gone * height - Math.min(reads.at, innerHeight * 0.6), behavior: 'instant' });
        }, 200);
      };
      addEventListener('resize', again);
      calm.addEventListener('change', () => { if (!calm.matches) return; removeEventListener('resize', again); watch.disconnect(); close?.(); close = null; }, { once: true });
      // "#vision" is the room behind the light: whoever goes there finds the light gone up. A link to it leads to the end of that way.
      const visit = () => {
        const room = entrance.querySelector('.kh3-room');
        if (!close || !room || location.hash !== `#${room.id}`) return;
        scrollTo({ top: entrance.offsetTop + entrance.offsetHeight - innerHeight, behavior: 'instant' });
        ScrollTrigger.update();
      };
      visit();
      addEventListener('hashchange', visit);
    }
    calm.addEventListener('change', () => { if (calm.matches) all.revert(); }, { once: true });
  };
  // On paper nothing opens and nothing is hidden behind anything.
  addEventListener('beforeprint', () => root.classList.remove('opens'));
  addEventListener('afterprint', () => { if (!root.classList.contains('grown')) window.kh3Door?.(root); });
  // On the start page the light turns with the first pixel: ready once the page stands. Elsewhere only when a light comes near.
  if (entrance) {
    if (document.readyState === 'complete') begin(); else addEventListener('load', begin, { once: true });
    addEventListener('scroll', begin, { once: true, passive: true });
  } else {
    const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { near.disconnect(); begin(); } }, { rootMargin: '50% 0px' });
    for (const el of horizons) near.observe(el);
  }
})();
