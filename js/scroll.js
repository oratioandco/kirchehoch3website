// What turns and moves because one scrolls: the light in the opening, behind the sign and in the closing invitation, and the band. Nothing here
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
  const mix = (a, b, t) => a + (b - a) * t;

  // The opening. The sheet of light turns up about the corner of the sign, as a door turns about its hinge, and behind it lies the room. The
  // beams run ahead of its edge and close like a fan. The three words lie on the sheet, turned back by the same angle, so they stand still
  // until the edge has passed them. The sign, the day and the place do not move at all. Only transforms change.
  //
  // The thumb leads the sheet, but it never stays half open: when the scrolling ends, it goes on by itself in the direction it was going,
  // in little more than half a second. That moves the light, never the page. From there the next scroll leads it on.
  const open = (gsap, ScrollTrigger) => {
    const [sheet, still, whole, bar] = ['.sheet', '.still', '.logo-whole'].map((q) => entrance.querySelector(q)).concat(document.querySelector('.kh3-bar'));
    const beams = entrance.querySelectorAll('.rays i');
    const photo = entrance.querySelector('.kh3-room figure');
    const clamp = gsap.utils.clamp(0, 1);
    let ox = 0;
    const draw = (p) => {
      const line = 90 * p; // the edge of the sheet
      const aside = (ox + 2) * clamp((p - 0.72) / 0.28); // at last it leaves the window at the left
      const r = (line * Math.PI) / 180;
      sheet.style.transform = p ? `translateX(${-aside}px) rotate(${-line}deg)` : '';
      still.style.transform = p ? `translate(${aside * Math.cos(r)}px,${aside * Math.sin(r)}px) rotate(${line}deg)` : '';
      beams.forEach((beam, i) => { beam.style.transform = p ? `rotate(${line - mix(BEAMS[i], 101 - i * 4, p)}deg) scale(4)` : ''; });
      sheet.classList.toggle('gone', p > 0.999);
      entrance.classList.toggle('ajar', p > 0); // only now can the photo behind be seen
      // On a phone the photo needs the place where the sign stands. The sign goes with the light, and the small one in the header takes over.
      whole.style.opacity = p && phone.matches && photo ? Math.max(0, 1 - p * 6) : '';
      bar.classList.toggle('solid', p > 0.94 && (photo || gone));
    };
    let gone = false; // the window with the opening and the room has begun to go up
    const now = { shown: 0 };
    const REACH = 0.6; // the rest of the way belongs to the open room: whoever pushes once by a whole window finds it whole
    let [led, was, down] = [0, 0, true];
    const go = (to, duration, ease) => gsap.to(now, { shown: to, duration, ease, overwrite: true, onUpdate: () => draw(now.shown) });
    const follow = ({ progress }) => {
      const at = clamp(progress / REACH);
      if (at === was) return;
      down = at > was;
      // From where the sheet stands to wide open at the end of the way, and to shut at its beginning.
      led = down ? 1 - (1 - led) * ((1 - at) / (1 - was)) : led * (at / was);
      was = at;
      go(led, 0.2, 'power2.out');
    };
    const settle = () => {
      if (was <= 0 || was >= 1) return;
      led = down ? (led > 0.12 ? 1 : 0) : (led < 0.88 ? 0 : 1);
      if (now.shown !== led) go(led, 0.6, 'power2.inOut');
    };
    root.classList.add('turns');
    ScrollTrigger.create({ trigger: entrance, start: 'top top', end: () => `+=${entrance.offsetHeight - innerHeight}`, onUpdate: follow, onToggle: (t) => { gone = t.progress === 1; draw(now.shown); }, invalidateOnRefresh: true, onRefresh: (t) => { ox = parseFloat(getComputedStyle(still).transformOrigin); follow(t); draw(now.shown); } });
    ScrollTrigger.addEventListener('scrollEnd', settle);
    return () => { gsap.killTweensOf(now); ScrollTrigger.removeEventListener('scrollEnd', settle); root.classList.remove('turns', 'opens'); bar.classList.remove('solid'); draw(0); };
  };
  // Behind the sign and in the closing invitation the light goes up while it comes into view, and its three beams stand at last in the three
  // lines of the sign on the edge below.
  const rise = (gsap) => {
    for (const sky of horizons) {
      sky.querySelectorAll('.rays i').forEach((beam, i) => {
        const turn = parseFloat(getComputedStyle(beam).getPropertyValue('--turn')) || BEAMS[i];
        gsap.fromTo(beam, { rotation: -turn * 0.15, scale: 4 }, { rotation: -turn, scale: 4, ease: 'none', scrollTrigger: { trigger: sky, start: 'top 92%', end: () => `+=${Math.min(innerHeight * 0.62, sky.offsetHeight)}`, scrub: 0.35, invalidateOnRefresh: true } });
      });
    }
  };
  const slide = (gsap) => {
    for (const p of bands) gsap.to(p, { x: () => innerWidth * -0.3, ease: 'none', scrollTrigger: { trigger: p.parentElement, start: 'top bottom', end: 'bottom top', scrub: 0.5, invalidateOnRefresh: true } });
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
    const all = gsap.context(() => { if (root.classList.contains('opens')) close = open(gsap, ScrollTrigger); slide(gsap); rise(gsap); });
    const stop = () => { all.revert(); close?.(); close = null; };
    calm.addEventListener('change', () => { if (calm.matches) stop(); }, { once: true });
    // Somebody enlarges the words so far that they need the height (js/site.js): then the room stands below the opening.
    new MutationObserver(() => { if (close && !root.classList.contains('opens')) { close(); close = null; ScrollTrigger.refresh(); } }).observe(root, { attributeFilter: ['class'] });
  };
  // On the start page the light turns with the first pixel: ready once the page stands. Elsewhere only when a light comes near.
  if (entrance) {
    if (document.readyState === 'complete') begin(); else addEventListener('load', begin, { once: true });
    addEventListener('scroll', begin, { once: true, passive: true });
  } else {
    const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { near.disconnect(); begin(); } }, { rootMargin: '50% 0px' });
    for (const el of horizons) near.observe(el);
  }
})();
