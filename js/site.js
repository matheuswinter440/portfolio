// Shared behaviour for every page. Content is fully visible without this file.
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.classList.add('js');

  // Reveal chapter openers once, on entry
  const reveals = document.querySelectorAll('[data-reveal]');
  if (!reduce && 'IntersectionObserver' in window) {
    const revealIO = new IntersectionObserver(entries => {
      entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); revealIO.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -10% 0px' });
    reveals.forEach(el => revealIO.observe(el));
  } else {
    reveals.forEach(el => el.classList.add('in'));
  }

  // Count numbers up when they enter the screen
  const counters = document.querySelectorAll('[data-count]');
  const show = el => { el.textContent = (el.dataset.prefix || '') + el.dataset.count + (el.dataset.suffix || ''); };
  if (!reduce && 'IntersectionObserver' in window) {
    const countIO = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (!e.isIntersecting) return;
        countIO.unobserve(e.target);
        const el = e.target, to = parseFloat(el.dataset.count), dec = (el.dataset.count.split('.')[1] || '').length;
        const t0 = performance.now(), dur = 900;
        const step = now => {
          const p = Math.min(1, (now - t0) / dur), eased = 1 - Math.pow(1 - p, 3);
          el.textContent = (el.dataset.prefix || '') + (to * eased).toFixed(dec) + (el.dataset.suffix || '');
          if (p < 1) requestAnimationFrame(step); else show(el);
        };
        requestAnimationFrame(step);
      });
    }, { threshold: 0.6 });
    counters.forEach(el => countIO.observe(el));
  }

  // Copy email
  document.querySelectorAll('[data-copy]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const status = document.querySelector('[data-copy-status]');
      const label = btn.textContent;
      try {
        await navigator.clipboard.writeText(btn.dataset.copy);
        btn.textContent = 'Copied';
        if (status) status.textContent = 'Email address copied';
      } catch {
        btn.textContent = 'Press ⌘C to copy';
      }
      setTimeout(() => { btn.textContent = label; }, 1800);
    });
  });

  // Muted walkthrough videos play only while on screen
  document.querySelectorAll('video[data-autoplay]').forEach(v => {
    if (reduce || !('IntersectionObserver' in window)) { v.controls = true; v.preload = 'metadata'; return; }
    const videoIO = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) v.play().catch(() => { v.controls = true; });
      else v.pause();
    }, { threshold: 0.4 });
    videoIO.observe(v);
  });

  // Native sideways rails: buttons and arrow keys
  document.querySelectorAll('[data-rail]').forEach(rail => {
    const by = dir => rail.scrollBy({ left: dir * rail.clientWidth * 0.8, behavior: reduce ? 'auto' : 'smooth' });
    const scope = rail.closest('section') || document;
    scope.querySelector('[data-rail-prev]')?.addEventListener('click', () => by(-1));
    scope.querySelector('[data-rail-next]')?.addEventListener('click', () => by(1));
    rail.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight') { e.preventDefault(); by(1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); by(-1); }
    });
  });

  // Case study: the chosen option lights up when it reaches the middle of the screen
  document.querySelectorAll('[data-decide]').forEach(box => {
    if (reduce || !('IntersectionObserver' in window)) { box.classList.add('decided'); return; }
    const decideIO = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { box.classList.add('decided'); decideIO.disconnect(); }
    }, { rootMargin: '0px 0px -45% 0px' });
    decideIO.observe(box);
  });
  // Case study "On this page": works like the homepage side navigation.
  // A thin bar slides to the current part; clicking glides there.
  const beats = document.querySelector('.beats');
  const beatLinks = beats ? [...beats.querySelectorAll('a')] : [];
  if (beatLinks.length) {
    const parts = beatLinks.map(a => document.getElementById(a.getAttribute('href').slice(1)));
    const ind = document.createElement('li');
    ind.className = 'ind'; ind.setAttribute('aria-hidden', 'true');
    beats.prepend(ind);
    let current = -1, gliding = false, glideRaf = 0, raf = 0;
    const moveInd = () => {
      const a = beatLinks[current];
      if (!a || !beats.offsetParent) return;
      const r = a.getBoundingClientRect();
      ind.style.transform = 'translateY(' + (r.top - beats.getBoundingClientRect().top + 6) + 'px)';
      ind.style.height = Math.max(0, r.height - 12) + 'px';
    };
    const setOn = i => {
      if (i === current) return;
      current = i;
      beatLinks.forEach((a, j) => {
        a.classList.toggle('on', j === i);
        if (j === i) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      });
      moveInd();
    };
    // The current part is the last one whose top has passed 40% of the screen
    const update = () => {
      raf = 0;
      if (gliding) return;
      let i = 0;
      if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) i = parts.length - 1;
      else parts.forEach((p, j) => { if (p && p.getBoundingClientRect().top <= innerHeight * 0.4) i = j; });
      setOn(i);
    };
    addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(update); }, { passive: true });
    addEventListener('resize', () => { moveInd(); update(); });
    addEventListener('load', () => { moveInd(); update(); });
    update();
    requestAnimationFrame(() => beats.classList.add('ready'));

    const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const stop = () => { if (!gliding) return; cancelAnimationFrame(glideRaf); gliding = false; update(); };
    ['wheel', 'touchstart', 'keydown'].forEach(e => addEventListener(e, stop, { passive: true }));
    beatLinks.forEach((a, i) => a.addEventListener('click', e => {
      const target = parts[i];
      if (!target) return;
      e.preventDefault();
      const nav = document.querySelector('.nav');
      const gap = (nav ? nav.offsetHeight : 0) + 24;
      // Re-measured every frame, so images loading on the way can't make it land short
      const aim = () => Math.min(target.getBoundingClientRect().top + scrollY - gap,
                                 document.documentElement.scrollHeight - innerHeight);
      const to = aim();
      setOn(i);
      const done = () => {
        gliding = false;
        target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
      };
      const from = scrollY, dist = to - from;
      if (reduce || Math.abs(dist) < 2) { scrollTo(0, to); return done(); }
      const dur = Math.min(1100, 450 + Math.sqrt(Math.abs(dist)) * 6);
      const t0 = performance.now();
      cancelAnimationFrame(glideRaf);
      gliding = true;
      const step = now => {
        const p = Math.min(1, (now - t0) / dur);
        scrollTo(0, from + (aim() - from) * ease(p));
        if (p < 1) glideRaf = requestAnimationFrame(step); else done();
      };
      glideRaf = requestAnimationFrame(step);
    }));
  }
})();
