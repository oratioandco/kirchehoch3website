// What turns and moves because one scrolls: the light in the opening and in the closing invitation, the bands, the row of photos. Nothing
// here runs by itself. Without this file, or for somebody who wants no movement, everything stands still, and that is a finished page.
(() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const wide = matchMedia('(min-width: 64em)');
  const sources = document.currentScript.dataset.gsap.split(' ');
  const lights = document.querySelectorAll('.kh3-opening, .kh3-invite');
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

  const turn = (gsap) => {
    for (const el of lights) {
      // The opening turns from the first pixel on, the invitation while it comes into view.
      const [start, end] = el.matches('.kh3-opening') ? ['top top', () => `+=${innerHeight * 0.8}`] : ['top bottom', 'top 40%'];
      gsap.fromTo(el, { '--p': 0 }, { '--p': 1, ease: 'none', scrollTrigger: { trigger: el, start, end, scrub: 0.5, invalidateOnRefresh: true } });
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
    try { for (const s of sources) await load(s); } catch {
      for (const el of lights) el.style.setProperty('--p', 0.5);
      return;
    }
    const { gsap, ScrollTrigger } = window;
    gsap.registerPlugin(ScrollTrigger);
    const all = gsap.context(() => { turn(gsap); slide(gsap); push(gsap); });
    calm.addEventListener('change', () => { if (calm.matches) { all.revert(); strip?.classList.remove('led'); } }, { once: true });
  };
  // On the start page the light turns with the first pixel: ready once the page stands. Elsewhere only when the invitation comes near.
  if (document.querySelector('.kh3-opening')) {
    if (document.readyState === 'complete') begin(); else addEventListener('load', begin, { once: true });
    addEventListener('scroll', begin, { once: true, passive: true });
  } else {
    const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { near.disconnect(); begin(); } }, { rootMargin: '100% 0px' });
    for (const el of lights) near.observe(el);
  }
})();
