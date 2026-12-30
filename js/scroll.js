// What turns and moves because one scrolls: the light in the opening and in the closing invitation, the bands, the row of photos. Nothing
// here runs by itself. Without this file, or for somebody who wants no movement, everything stands still, and that is a finished page.
(() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const wide = matchMedia('(min-width: 64em)');
  const sources = document.currentScript.dataset.gsap.split(' ');
  const entrance = document.querySelector('.kh3-entrance');
  const invite = document.querySelector('.kh3-invite');
  const bands = document.querySelectorAll('.kh3-band p');
  const strip = document.querySelector('.strip');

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

  // The opening. The sheet of light stays in the window and turns up about the corner of the sign, as a door turns about its hinge, while
  // the page comes up underneath at the pace of the thumb. The beams run ahead of its edge and close like a fan. The words and the sign
  // lie on the sheet, turned back by the same angle, so they stand still until the edge has passed them. Only transforms change.
  const open = (gsap) => {
    const sky = entrance.querySelector('.sky');
    const [sheet, still, whole, ground] = ['.sheet', '.still', '.logo-whole', '.ground'].map((q) => entrance.querySelector(q));
    const beams = entrance.querySelectorAll('.rays i');
    const facts = entrance.querySelectorAll('.when, .name');
    const bar = document.querySelector('.kh3-bar');
    const way = () => (sky.offsetHeight + ground.offsetHeight) * 0.76;
    let ox = 0;
    const draw = (p) => {
      const line = 90 * p; // the edge of the sheet
      const aside = (ox + 2) * gsap.utils.clamp(0, 1, (p - 0.72) / 0.28); // at last it leaves the window at the left
      sheet.style.transform = p ? `translateX(${-aside}px) rotate(${-line}deg)` : '';
      const r = (line * Math.PI) / 180;
      still.style.transform = p ? `translate(${aside * Math.cos(r)}px,${aside * Math.sin(r)}px) rotate(${line}deg)` : '';
      beams.forEach((beam, i) => { beam.style.transform = p ? `rotate(${line - mix(BEAMS[i], 101 - i * 4, p)}deg) scale(4)` : ''; });
      sky.classList.toggle('gone', p > 0.999);
      // The name of the church goes with the light, not with the page.
      whole.style.opacity = p ? Math.max(0, 1 - p * 9) : '';
      // On a phone day and place stand right below the hinge and would slip half under the light: there they step back at once.
      for (const e of facts) e.style.opacity = wide.matches || !p ? '' : Math.max(0, 1 - p * 5);
      bar.classList.toggle('down', p > 0.94);
    };
    const state = { p: 0 };
    entrance.classList.add('opens');
    gsap.to(state, {
      p: 1, ease: 'none', onUpdate: () => draw(state.p),
      scrollTrigger: { trigger: entrance, start: 'top top', end: () => `+=${way()}`, scrub: 0.35, invalidateOnRefresh: true, onRefresh: () => { ox = parseFloat(getComputedStyle(still).transformOrigin); draw(state.p); } },
    });
    return () => { entrance.classList.remove('opens'); draw(0); };
  };
  // The closing invitation: the light goes up while it comes into view, and stands at last in the lines of the sign in the foot below it.
  const rise = (gsap) => {
    if (!invite) return;
    const beams = invite.querySelectorAll('.rays i');
    beams.forEach((beam, i) => {
      gsap.fromTo(beam, { rotation: -BEAMS[i] * 0.12, scale: 4 }, { rotation: -BEAMS[i], scale: 4, ease: 'none', scrollTrigger: { trigger: invite, start: 'top 95%', end: () => `+=${Math.min(innerHeight * 0.7, invite.offsetHeight)}`, scrub: 0.35, invalidateOnRefresh: true } });
    });
  };
  // What happens at the same time: one line of light moves to the right through all strips, and the later one begins when it gets there.
  const run = (gsap) => {
    for (const box of document.querySelectorAll('.kh3-once')) {
      const bars = [...box.querySelectorAll('i')];
      const draw = (t) => {
        const from = box.getBoundingClientRect().left;
        for (const bar of bars) {
          const [left, all] = [bar.parentElement.getBoundingClientRect().left - from + bar.offsetLeft, box.offsetWidth];
          bar.style.transform = `scaleX(${gsap.utils.clamp(0, 1, (t * all - left) / bar.offsetWidth)})`;
        }
      };
      const now = { t: 0.08 };
      gsap.to(now, { t: 1, ease: 'none', onUpdate: () => draw(now.t), scrollTrigger: { trigger: box, start: 'top 88%', end: () => `+=${Math.min(innerHeight * 0.62, box.offsetHeight)}`, scrub: 0.35, invalidateOnRefresh: true, onRefresh: () => draw(now.t) } });
    }
  };
  const slide = (gsap) => {
    for (const p of bands) gsap.to(p, { x: () => innerWidth * -0.3, ease: 'none', scrollTrigger: { trigger: p.parentElement, start: 'top bottom', end: 'bottom top', scrub: 0.5, invalidateOnRefresh: true } });
  };
  // On a wide screen the row goes sideways while it crosses the middle of the window. On a phone it is for the thumb alone. The first
  // touch, key or sideways wheel takes it over: from then on it is an ordinary row to push.
  const push = (gsap) => {
    if (!strip || !wide.matches) return;
    strip.classList.add('led');
    const tween = gsap.to(strip, { scrollLeft: () => strip.scrollWidth - strip.clientWidth, ease: 'none', scrollTrigger: { trigger: strip, start: 'center 72%', end: 'center 30%', scrub: 0.5, invalidateOnRefresh: true } });
    const take = () => { tween.scrollTrigger?.kill(false); tween.kill(); strip.classList.remove('led'); };
    for (const type of ['pointerdown', 'touchstart', 'keydown']) strip.addEventListener(type, take, { passive: true, once: true });
    strip.addEventListener('wheel', (w) => { if (Math.abs(w.deltaX) > Math.abs(w.deltaY)) take(); }, { passive: true });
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
    try { for (const s of sources) await load(s); } catch { return; } // then everything stands still, as it does without a script
    const { gsap, ScrollTrigger } = window;
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.config({ ignoreMobileResize: true }); // the address bar of a phone comes and goes: nothing may jump
    let close;
    const all = gsap.context(() => { if (entrance && innerHeight > 480 && CSS.supports('overflow', 'clip')) close = open(gsap); slide(gsap); push(gsap); run(gsap); rise(gsap); });
    calm.addEventListener('change', () => { if (calm.matches) { all.revert(); close?.(); strip?.classList.remove('led'); } }, { once: true });
  };
  // On the start page the light turns with the first pixel: ready once the page stands. Elsewhere only when the invitation comes near.
  if (entrance) {
    if (document.readyState === 'complete') begin(); else addEventListener('load', begin, { once: true });
    addEventListener('scroll', begin, { once: true, passive: true });
  } else {
    const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { near.disconnect(); begin(); } }, { rootMargin: '50% 0px' });
    for (const el of document.querySelectorAll('.kh3-once, .kh3-invite')) near.observe(el);
  }
})();
