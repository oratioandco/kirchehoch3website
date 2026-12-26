// Start page: the colours drift, the bands run, the row of photos follows the scroll. One switch stops it all.
(() => {
  const root = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const sources = document.currentScript.dataset.gsap.split(' ');
  const row = document.querySelector('.kh3-still');
  const button = row.firstElementChild;
  const words = [button.textContent, button.dataset.on];
  const strip = document.querySelector('.strip');
  let still = false;
  let moving = null;

  // A band that runs holds its words twice, each half wider than the screen. The words are at least 500 px long.
  const half = Math.ceil(Math.max(screen.width, innerWidth) / 500);
  for (const p of document.querySelectorAll('.kh3-band p')) {
    const one = p.firstElementChild;
    for (let i = 1; i < 2 * half; i += 1) {
      const copy = one.cloneNode(true);
      copy.setAttribute('aria-hidden', 'true');
      copy.className = 'copy';
      p.append(copy);
    }
    p.style.animationDuration = `${10 * half}s`;
  }

  const set = () => {
    root.classList.toggle('moves', !calm.matches);
    root.classList.toggle('still', still);
    row.hidden = calm.matches;
    button.textContent = words[still ? 1 : 0];
    if (calm.matches || still) moving?.disable(false);
    else if (moving && !moving.taken) moving.enable(false);
  };
  button.addEventListener('click', () => { still = !still; set(); });
  calm.addEventListener('change', set);
  set();

  // The strip is an ordinary strip to swipe. While nobody has touched it, it moves with the page.
  const load = (src) => new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = ok;
    s.onerror = no;
    document.head.append(s);
  });
  const near = new IntersectionObserver(async ([e]) => {
    if (!e.isIntersecting || calm.matches) return;
    near.disconnect();
    try { for (const s of sources) await load(s); } catch { return; }
    const { gsap, ScrollTrigger } = window;
    gsap.registerPlugin(ScrollTrigger);
    // It begins to move when it stands in view as a whole, so the word above it and the first photos are seen together.
    // On a phone one frame fills the screen: there it comes to rest on the frame with words, the others are for swiping.
    const frame = strip.querySelector('.words');
    const narrow = () => strip.clientWidth < 768;
    const tween = gsap.to(strip, {
      scrollLeft: () => (narrow() ? frame.offsetLeft - (strip.clientWidth - frame.offsetWidth) / 2 : strip.scrollWidth - strip.clientWidth),
      ease: 'none',
      scrollTrigger: { trigger: strip, start: 'top 45%', end: () => (narrow() ? 'top 15%' : 'bottom 25%'), scrub: 0.6, invalidateOnRefresh: true },
    });
    moving = tween.scrollTrigger;
    const take = () => {
      if (moving.taken) return;
      moving.kill(false);
      tween.kill();
      moving = { taken: true, disable() {}, enable() {} };
    };
    for (const type of ['pointerdown', 'touchstart', 'keydown']) strip.addEventListener(type, take, { passive: true, once: true });
    strip.addEventListener('wheel', (w) => { if (Math.abs(w.deltaX) > Math.abs(w.deltaY)) take(); }, { passive: true });
    if (still) moving.disable(false);
  }, { rootMargin: '100% 0px' });
  near.observe(strip);
})();
