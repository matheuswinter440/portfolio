// Homepage scenes. Without GSAP or with reduced motion, every scene is a still, readable layout.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- How I work: build the ring nodes (works without GSAP) ---------- */
  const loop = $('[data-loop]');
  const steps = $$('[data-step]', loop);
  const ring = $('.ring', loop);
  const spin = document.createElement('div');
  spin.style.cssText = 'position:absolute;inset:0';
  ring.appendChild(spin);
  const nodes = steps.map((li, i) => {
    const a = (i / steps.length) * Math.PI * 2 - Math.PI / 2;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'node';
    b.textContent = $('h3', li).textContent;
    b.style.left = 50 + 38 * Math.cos(a) + '%';
    b.style.top = 50 + 38 * Math.sin(a) + '%';
    b.setAttribute('aria-label', 'Show step: ' + b.textContent);
    spin.appendChild(b);
    if (window.gsap) { b.style.transform = 'none'; gsap.set(b, { xPercent: -50, yPercent: -50 }); }
    return b;
  });
  ring.removeAttribute('aria-hidden');
  let current = -1;
  const setStep = (i, animate) => {
    if (i === current) return;
    current = i;
    steps.forEach((li, k) => li.classList.toggle('on', k === i));
    nodes.forEach((n, k) => n.classList.toggle('on', k === i));
    if (window.gsap && animate) {
      const deg = -i * (360 / steps.length);
      gsap.to(spin, { rotation: deg, duration: 0.6, ease: 'power3.out', overwrite: true });
      gsap.to(nodes, { rotation: -deg, xPercent: -50, yPercent: -50, duration: 0.6, ease: 'power3.out', overwrite: true });
    }
  };
  nodes.forEach((n, i) => n.addEventListener('click', () => { setStep(i, !reduce); steps[i].scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' }); }));
  setStep(0, false);

  /* ---------- Side navigation (works without GSAP) ---------- */
  const ticks = $$('[data-tick]');
  const grp = $('[data-grp]');
  const grpLink = $('[data-grp-link]');
  let activeId = '';
  const setTick = id => {
    if (id === activeId) return;
    activeId = id;
    ticks.forEach(t => {
      const on = t.dataset.tick === id;
      t.classList.toggle('on', on);
      if (on) t.setAttribute('aria-current', 'true'); else t.removeAttribute('aria-current');
    });
    const inWork = id.startsWith('ch-');
    grp.classList.toggle('open', inWork);
    grpLink.setAttribute('aria-expanded', String(inWork));
    followInd();
  };
  // One thin bar slides along the track to the current item
  const side = $('[data-side]');
  const ind = $('[data-ind]');
  const moveInd = () => {
    const link = ticks.find(t => t.classList.contains('on'));
    if (!link || !side.offsetParent) return;
    const base = side.getBoundingClientRect().top;
    const r = link.getBoundingClientRect();
    ind.style.transform = 'translateY(' + (r.top - base + 6) + 'px)';
    ind.style.height = Math.max(0, r.height - 12) + 'px';
  };
  // While the Work list opens or closes, keep the bar on its item
  let followUntil = 0;
  const followInd = () => {
    const running = followUntil > performance.now();
    followUntil = performance.now() + 420;
    if (running) return;
    const step = () => { moveInd(); if (performance.now() < followUntil) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  };
  addEventListener('resize', moveInd);
  grpLink.setAttribute('aria-expanded', 'false');
  // The current section is the last one whose top has passed the middle of the screen.
  // Measured on scroll (not with an observer) so pinned sections and jumps to #links stay correct.
  const chapters = $$('[data-chapter]');
  let raf = 0;
  let gliding = false;
  const updateTick = () => {
    raf = 0;
    if (gliding) return;
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) return setTick('contact');
    let id = chapters[0].id;
    for (const c of chapters) { if (c.getBoundingClientRect().top <= innerHeight * 0.5) id = c.id; }
    setTick(id);
  };
  addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(updateTick); }, { passive: true });
  addEventListener('resize', updateTick);
  addEventListener('load', updateTick);
  setTick('top');
  updateTick();

  // Clicking a side link glides the page to its section. The bar moves to the
  // clicked item at once, so it doesn't flicker through every section on the way.
  const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  let glideRaf = 0;
  const stopGlide = () => {
    if (!gliding) return;
    cancelAnimationFrame(glideRaf);
    gliding = false;
    updateTick();
  };
  ['wheel', 'touchstart', 'keydown'].forEach(e => addEventListener(e, stopGlide, { passive: true }));
  $$('[data-dots] a[href^="#"], .hero a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const id = a.getAttribute('href').slice(1);
    const target = document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    const to = id === 'top' ? 0 : Math.min(
      target.getBoundingClientRect().top + scrollY,
      document.documentElement.scrollHeight - innerHeight
    );
    // Keep the address clean: a #section in the URL would skip the opening on reload
    history.replaceState(null, '', location.pathname + location.search);
    setTick(a.dataset.tick || (id === 'work' ? 'ch-insights' : id));
    const done = () => {
      gliding = false;
      target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
      updateTick();
    };
    const from = scrollY, dist = to - from;
    if (reduce || Math.abs(dist) < 2) { scrollTo(0, to); return done(); }
    // Longer jumps take a little longer, but never drag
    const dur = Math.min(1300, 550 + Math.sqrt(Math.abs(dist)) * 6);
    const start = performance.now();
    cancelAnimationFrame(glideRaf);
    gliding = true;
    const step = now => {
      const p = Math.min(1, (now - start) / dur);
      scrollTo(0, from + dist * easeInOut(p));
      if (p < 1) glideRaf = requestAnimationFrame(step); else done();
    };
    glideRaf = requestAnimationFrame(step);
  }));

  /* ---------- Easter egg: emoji rain in the footer ---------- */
  const rain = $('[data-rain]');
  const trigger = $('[data-rain-trigger]');
  let raining = false;
  const doRain = () => {
    if (reduce || raining || !rain.animate) return;
    raining = true;
    const set = ['🔥', '🍕', '🥐', '🚗', '🚚', '✨', '🍩', '📈'];
    const w = rain.clientWidth, h = rain.clientHeight;
    for (let i = 0; i < 28; i++) {
      const s = document.createElement('span');
      s.textContent = set[i % set.length];
      s.style.left = Math.random() * (w - 30) + 'px';
      rain.appendChild(s);
      const rot = (Math.random() * 2 - 1) * 40;
      s.animate(
        [{ transform: 'translateY(0) rotate(0deg)' }, { transform: `translateY(${h + 80}px) rotate(${rot}deg)` }],
        { duration: 1600 + Math.random() * 1200, delay: Math.random() * 700, easing: 'cubic-bezier(.4,0,.8,.6)', fill: 'forwards' }
      ).onfinish = () => s.remove();
    }
    setTimeout(() => { raining = false; }, 3200);
  };
  trigger.addEventListener('click', doRain);
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) trigger.addEventListener('pointerenter', doRain);

  /* ---------- Coming back from a case study ---------- */
  // The case study button sits on a card that has grown to full size mid-scroll. Coming back
  // to that exact spot lands on the expanded card, so return to the start of its section instead.
  $$('a[href^="work/"]').forEach(a => a.addEventListener('click', () => {
    const ch = a.closest('[data-chapter]');
    try { if (ch) sessionStorage.setItem('mw-return', ch.id); } catch (e) {}
  }));
  /* ---------- Whole work cards are clickable ---------- */
  // The button stays the real link (keyboard and screen readers use it); a click anywhere else on the card follows it.
  $$('#ch-insights .panel, #ch-streaks .panel, #ch-heycater .panel, #ch-ai .panel, #ch-fleetos .rail > *').forEach(card => {
    const link = card.closest('[data-chapter]').querySelector('a[href^="work/"]');
    if (!link) return;
    card.classList.add('is-link');
    card.addEventListener('click', e => {
      if (e.target.closest('a, button, video[controls]')) return;
      if (String(window.getSelection())) return;
      if (e.metaKey || e.ctrlKey) { window.open(link.href, '_blank'); return; }
      link.click();
    });
  });
  const returnToCard = () => {
    let id = null;
    try { id = sessionStorage.getItem('mw-return'); sessionStorage.removeItem('mw-return'); } catch (e) {}
    const ch = id && document.getElementById(id);
    if (!ch) return;
    // Pinned cards: the point where the card arrives, before it starts to grow
    const st = window.ScrollTrigger && ScrollTrigger.getById('pin-' + id.replace('ch-', ''));
    const y = st ? st.start : ch.getBoundingClientRect().top + scrollY - $('.nav').offsetHeight;
    scrollTo(0, Math.max(0, y));
    setTick(id);
  };
  const cameBack = (performance.getEntriesByType('navigation')[0] || {}).type === 'back_forward';
  if (cameBack) {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    // After the scenes have measured themselves on load
    addEventListener('load', () => requestAnimationFrame(() => requestAnimationFrame(returnToCard)));
  } else {
    try { sessionStorage.removeItem('mw-return'); } catch (e) {}
  }
  // Chrome and Safari may restore the page from memory instead of reloading it
  addEventListener('pageshow', e => { if (e.persisted) returnToCard(); });

  /* ---------- Scroll scenes (GSAP) ---------- */
  if (!window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);
  const offset = () => $('.nav').offsetHeight; // 0 on desktop, where the side navigation replaces the top bar
  const mm = gsap.matchMedia();

  mm.add({ motion: '(prefers-reduced-motion: no-preference)', desk: '(min-width: 861px) and (min-height: 600px)' }, ctx => {
    const { motion, desk } = ctx.conditions;
    if (!motion) return;

    // Opening sequence: loader, then the intro card, then the career card, then the navigation
    const root = document.documentElement;
    const h1 = $('[data-hero-title]');
    if (!h1.dataset.split) {
      h1.dataset.split = '1';
      h1.setAttribute('aria-label', h1.textContent);
      h1.innerHTML = h1.textContent.trim().split(/\s+/).map(w => '<span class="w" aria-hidden="true"><span>' + w + '</span></span>').join(' ');
    }
    const words = $$('.w > span', h1);
    const heroBits = ['.hero .sub', '.hero .ctas'];
    // The loader is a small card that cycles through the product cycle,
    // then grows into the intro card itself, so the page is born from it.
    // Abstract loader: three colour dots act out the product cycle, then become the intro card.
    // Ideation = one spark splits into three ideas, Research = they spread out and circle, exploring,
    // Design = they merge into one shape that gets turned over, Build & ship = the shape becomes a
    // card and lifts off, Impact = the card grows into the page.
    const playLoader = outer => {
      const t = gsap.timeline();
      const dots = $$('.l-dot');
      const caps = $$('.l-cap span');
      const main = dots[2];
      const target = $('.hero .panel').getBoundingClientRect();
      const tx = target.left + target.width / 2 - innerWidth / 2;
      const ty = target.top + target.height / 2 - innerHeight / 2;
      dots.forEach(d => { d.style.animation = 'none'; });
      gsap.set(dots, { xPercent: -50, yPercent: -50, x: 0, y: 0, scale: 1, borderRadius: '999px' });
      gsap.set(caps.slice(1), { yPercent: 100, opacity: 1 });
      const cap = (i, at) => t.to(caps[i - 1], { yPercent: -100, duration: 0.4, ease: 'power3.inOut' }, at)
                              .fromTo(caps[i], { yPercent: 100 }, { yPercent: 0, duration: 0.4, ease: 'power3.inOut' }, at);
      // Ideation: the spark swells, then pops into three ideas
      t.to(dots, { scale: 1.4, duration: 0.2, ease: 'power2.out' }, 0.05)
       .to(dots, { scale: 1, x: i => [-26, 0, 26][i], duration: 0.55, ease: 'back.out(2.2)' }, 0.25);
      // Research: spread into a wide triangle and circle around
      cap(1, 0.8);
      t.to(dots, { x: i => [-50, 0, 50][i], y: i => [28, -52, 28][i], width: 20, height: 20, duration: 0.6, ease: 'power3.inOut' }, 0.8)
       .to('.l-stage', { rotation: 120, duration: 0.9, ease: 'power2.inOut' }, 0.95);
      // Design: converge into one rounded square and turn it over
      cap(2, 1.65);
      t.to(dots, { x: 0, y: 0, width: 64, height: 64, borderRadius: '18px', backgroundColor: '#1a1a1a', duration: 0.6, ease: 'power3.inOut' }, 1.65)
       .set(dots.slice(0, 2), { opacity: 0 }, 2.25)
       .to(main, { rotation: 150, duration: 0.6, ease: 'power3.inOut' }, 1.95);
      // Build & ship: the shape flattens into a white card and lifts off
      cap(3, 2.5);
      t.to('.l-cap', { y: 40, duration: 0.6, ease: 'power3.inOut' }, 2.5)
       .set('.l-stage', { rotation: 0 }, 2.5)
       .set(main, { rotation: 270 }, 2.5)
       .to(main, { rotation: 360, width: 260, height: 164, borderRadius: '24px', backgroundColor: '#ffffff',
                   boxShadow: '0 0 0 1px rgba(26,26,26,.1), 0 30px 60px -36px rgba(40,30,20,.35)', duration: 0.6, ease: 'power3.inOut' }, 2.5)
       .to(main, { y: -12, boxShadow: '0 0 0 1px rgba(26,26,26,.1), 0 44px 70px -34px rgba(40,30,20,.45)', duration: 0.45, ease: 'power2.out' }, 3.05);
      // Impact: the card grows into the intro card's exact place
      cap(4, 3.35);
      t.to('.l-cap', { opacity: 0, y: 48, duration: 0.3, ease: 'power2.in' }, 3.85)
       .to(main, { x: tx, y: ty, width: target.width, height: target.height, borderRadius: '28px', duration: 0.85, ease: 'power4.inOut' }, 3.9)
       .set('.hero .panel', { opacity: 1 })
       .set('[data-loader]', { display: 'none' });
      // About 3.6 seconds in all: calm enough to read each stage, still skippable with any click or scroll
      t.timeScale(1.3);
      outer.add(t);
      try { localStorage.setItem('mw-intro-seen', '1'); } catch (e) {}
      // Any click, key, scroll or touch fast-forwards to the page
      const skip = () => { t.timeScale(12); off(); };
      const evs = ['pointerdown', 'keydown', 'wheel', 'touchstart'];
      const off = () => evs.forEach(e => removeEventListener(e, skip));
      evs.forEach(e => addEventListener(e, skip, { passive: true }));
      t.eventCallback('onComplete', off);
    };
    const playIntro = () => {
      clearTimeout(window.__introFailsafe);
      const quick = root.classList.contains('intro-quick') || !root.classList.contains('intro');
      scrollTo(0, 0);
      const t = gsap.timeline({ defaults: { ease: 'power3.out' }, onComplete: () => root.classList.remove('intro', 'intro-quick') });
      if (quick) t.fromTo('.hero .panel', { y: 40, scale: 0.97, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: 0.8, clearProps: 'transform' });
      else playLoader(t);
      t.fromTo(words, { yPercent: 110 }, { yPercent: 0, duration: 0.8, stagger: 0.06 }, quick ? '-=0.5' : '-=0.05')
       .fromTo(heroBits, { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, stagger: 0.1 }, '-=0.5')
       .fromTo('.career .panel', { y: 60, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9, clearProps: 'transform' }, '-=1.0')
       .fromTo('.dots', { opacity: 0 }, { opacity: 1, duration: 0.01 }, '-=0.35')
       .fromTo('.side-brand, .dots > ol > li:not(.ind)', { x: -14, opacity: 0 }, { x: 0, opacity: 1, duration: 0.5, stagger: 0.05, clearProps: 'transform', onComplete: moveInd }, '<');
    };
    if (root.classList.contains('intro')) {
      const minWait = new Promise(r => setTimeout(r, 0));
      const fonts = document.fonts ? Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]) : Promise.resolve();
      Promise.all([minWait, fonts]).then(playIntro);
    } else {
      gsap.fromTo(words, { yPercent: 110 }, { yPercent: 0, duration: 0.8, stagger: 0.06, ease: 'power3.out' });
    }

    // Career line draws itself; each role appears as the line reaches it
    const tl = $('[data-timeline]');
    const lineTl = gsap.timeline({ paused: true, defaults: { ease: 'power2.inOut' } });
    ScrollTrigger.create({ trigger: tl, start: 'top 85%', once: true, onEnter: () => gsap.delayedCall(root.classList.contains('intro') ? 1.6 : 0, () => lineTl.play()) });
    lineTl.fromTo(tl, { '--p': 0 }, { '--p': 1, duration: 1.4 })
      .fromTo($$('li', tl), { opacity: 0, y: 10 }, { opacity: 1, y: 0, stagger: 0.2, duration: 0.4, ease: 'power2.out' }, 0);

    // Pinned cards: each one holds still in the middle of the screen while it grows to full size,
    // and its own story plays inside it. Created in page order so pin spacing adds up correctly.
    const pinGrow = (name, end, build) => {
      const stage = $('[data-pin="' + name + '"]');
      const t = gsap.timeline({
        scrollTrigger: {
          id: 'pin-' + name, trigger: stage, end: '+=' + end, scrub: 1, pin: true, invalidateOnRefresh: true,
          start: () => stage.offsetHeight < innerHeight - 40 ? 'center center' : 'top ' + (offset() + 8)
        }
      });
      t.fromTo($('[data-grow]', stage), { scale: 0.88, borderRadius: 48 }, { scale: 1, borderRadius: 28, ease: 'none', duration: 1 });
      build(t);
    };
    const drawChart = t => {
      const path = $('[data-chart] .ln');
      const len = path.getTotalLength();
      return t.fromTo(path, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, ease: 'none', duration: 0.9 }, 0.3);
    };

    // AI visual language: the card starts empty apart from the AI sparkle. Scrolling spins it faster
    // and faster until it bursts, and the real card (copy, badges, wash) comes out of the explosion.
    const aiScene = () => {
      const stage = $('[data-pin="ai"]');
      const panel = $('[data-ai-panel]', stage);
      const core = $('[data-core]', stage);
      const bits = $$('[data-bit]', stage);
      const content = $('[data-ai-content]', stage);
      const copyBits = $$('.copy > *', content);
      const chips = $$('[data-chip]', stage);
      const rows = $$('[data-row]', stage);
      const mess = $('[data-mess]', stage);
      // Distance from each badge to the middle of the card, so the badges fly out of the sparkle
      const toCore = (el, axis) => {
        const p = panel.getBoundingClientRect(), r = el.getBoundingClientRect();
        return axis === 'x' ? (p.left + p.width / 2) - (r.left + r.width / 2) : (p.top + p.height / 2) - (r.top + r.height / 2);
      };
      gsap.set($('[data-burst]', stage), { autoAlpha: 1 });
      // Spin-up follows the scroll. It fills the first ~45% of the pinned stretch; the rest just holds.
      const spin = gsap.timeline({ paused: true });
      spin.fromTo(core, { rotation: 0, scale: 1 }, { rotation: 1440, scale: 1.5, ease: 'power3.in', duration: 1 }, 0)
          .to({}, { duration: 1.2 });
      // The burst plays on its own clock once the spin is done, so it always finishes,
      // however slowly someone scrolls. Scrolling back up past the point rewinds it.
      const burst = gsap.timeline({ paused: true });
      burst.fromTo(copyBits, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, ease: 'power2.out', duration: 0.45, stagger: 0.06 }, 0.3)
           .fromTo(rows, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, ease: 'power2.out', duration: 0.35, stagger: 0.06 }, 0.35)
           .fromTo(chips, { x: (i, el) => toCore(el, 'x'), y: (i, el) => toCore(el, 'y'), scale: 0, autoAlpha: 0 },
             { x: 0, y: 0, scale: 1, autoAlpha: 1, ease: 'back.out(1.4)', duration: 0.55 }, 0.05)
           .fromTo(mess, { '--wash': '0%', backgroundColor: 'rgba(243,243,246,0)' }, { '--wash': '75%', backgroundColor: 'rgba(243,243,246,1)', ease: 'power2.out', duration: 0.5 }, 0.05)
           .to(core, { scale: 5, autoAlpha: 0, ease: 'power2.out', duration: 0.25 }, 0)
           .fromTo(bits, { x: 0, y: 0, scale: 0.4, rotation: 0, autoAlpha: 1 },
             { x: i => Math.cos(i / bits.length * Math.PI * 2) * (260 + (i % 3) * 90), y: i => Math.sin(i / bits.length * Math.PI * 2) * (170 + (i % 3) * 60),
               scale: i => 0.6 + (i % 3) * 0.35, rotation: i => (i % 2 ? 1 : -1) * 180, autoAlpha: 0, ease: 'power2.out', duration: 0.6 }, 0);
      const AT = 1 / 2.2; // where the spin ends
      let burst_on = false;
      ScrollTrigger.create(Object.assign(
        desk
          ? { id: 'pin-ai', trigger: stage, start: () => stage.offsetHeight < innerHeight - 40 ? 'center center' : 'top ' + (offset() + 8), end: '+=900', pin: true }
          : { trigger: stage, start: 'top 80%', end: 'center 40%' },
        {
          invalidateOnRefresh: true,
          onUpdate: self => {
            gsap.to(spin, { progress: self.progress, duration: 0.4, ease: 'power1.out', overwrite: true });
            if (!burst_on && self.progress >= AT * 0.97) { burst_on = true; burst.timeScale(1).play(); }
            else if (burst_on && self.progress < AT * 0.85) { burst_on = false; burst.timeScale(1.8).reverse(); }
          }
        }
      ));
    };

    if (desk) {
      // AI reporting: the screens settle into place, then the steps tick off one by one
      pinGrow('insights', 900, t => {
        // Someone types a question, sends it, and the answer arrives
        const q = $('[data-q]');
        const full = q.textContent;
        const typed = { n: 0 };
        const [back, front, ask] = $$('[data-ins]');
        t.fromTo(back, { y: 50, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, ease: 'none' }, 0)
         .fromTo(ask, { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: 0.3, ease: 'none' }, 0.05)
         .fromTo(typed, { n: 0 }, { n: full.length, duration: 0.45, ease: 'none', onUpdate: () => { q.textContent = full.slice(0, Math.round(typed.n)); } }, 0.2)
         .fromTo('[data-send]', { opacity: 0.45, scale: 1 }, { opacity: 1, scale: 1.12, duration: 0.06, ease: 'none' }, 0.66)
         .to('[data-send]', { scale: 1, duration: 0.06, ease: 'none' }, 0.72)
         .fromTo(front, { y: 70, opacity: 0 }, { y: 0, opacity: 1, duration: 0.3, ease: 'none' }, 0.72);
      });
      aiScene();
      // Streaks: the phone and tiles settle into place
      pinGrow('streaks', 1100, t => {
        t.fromTo('[data-phone]', { y: (i) => [60, 30, -40][i] }, { y: 0, stagger: 0.15, duration: 0.8, ease: 'none' }, 0);
      });
    } else {
      // Not pinned: simple versions as each card comes into view
      gsap.fromTo('[data-ins]', { y: 40, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.12, ease: 'none', scrollTrigger: { trigger: '#ch-insights', start: 'top 85%', end: 'top 35%', scrub: 1 } });
      aiScene();
      drawChart(gsap.timeline({ scrollTrigger: { trigger: '[data-chart]', start: 'top 85%', end: 'top 35%', scrub: 1 } }));
    }

    // FleetOS: scrolling down slides the film strip sideways
    if (desk) {
      const rail = $('[data-rail]');
      rail.style.scrollSnapType = 'none';
      gsap.to(rail, {
        scrollLeft: () => rail.scrollWidth - rail.clientWidth, ease: 'none',
        scrollTrigger: { trigger: '[data-pin-rail]', start: 'center 55%', end: () => '+=' + (rail.scrollWidth - rail.clientWidth), pin: true, scrub: 1, invalidateOnRefresh: true }
      });
      ctx.add(() => () => { rail.style.scrollSnapType = ''; });
    }

    // heycater!: the card grows, then the conversion line draws and the shots rise
    if (desk) {
      pinGrow('heycater', 900, t => {
        drawChart(t);
        t.fromTo('.hc-shots img', { y: 40 }, { y: 0, stagger: 0.15, duration: 0.7, ease: 'none' }, 0);
      });
    }

    // More from Babbel: cards straighten as they reach the middle
    gsap.to('[data-tilt]', { rotation: 0, ease: 'none', scrollTrigger: { trigger: '.cards', start: 'top 85%', end: 'center 55%', scrub: 1 } });

    // How I work: pin the loop and step through it
    if (desk) {
      ScrollTrigger.create({
        trigger: loop, start: () => 'center ' + (window.innerHeight / 2 + 20), end: '+=1000', pin: true, invalidateOnRefresh: true,
        onUpdate: self => setStep(Math.min(steps.length - 1, Math.floor(self.progress * steps.length)), true)
      });
    }
  });

  // Without pinning (phones or reduced motion), highlight the step in the middle of the screen
  if ('IntersectionObserver' in window) {
    const stepIO = new IntersectionObserver(entries => {
      if (window.gsap && matchMedia('(min-width: 861px) and (min-height: 600px) and (prefers-reduced-motion: no-preference)').matches) return;
      entries.forEach(e => { if (e.isIntersecting) setStep(steps.indexOf(e.target), false); });
    }, { rootMargin: '-45% 0px -50% 0px' });
    steps.forEach(s => stepIO.observe(s));
  }

  window.addEventListener('load', () => ScrollTrigger.refresh());
})();
