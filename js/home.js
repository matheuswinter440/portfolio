(() => {
  const words = ['sticky', 'impactful', 'habit-forming', 'mobile', 'web', 'B2B'];
  let idx = 0;

  function cycleHeroWord() {
    const el = document.querySelector('[data-hero-word]');
    if (!el) return;
    idx++;
    el.textContent = words[idx % words.length];
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = 'wordCycle .5s ease';
  }

  function shuffleMarquee() {
    const m = document.querySelector('[data-marquee]');
    if (!m || m.__shuffled) return;
    m.__shuffled = true;
    const all = [...m.querySelectorAll('span')].map(s => s.textContent).filter(t => t.trim() && t.trim() !== '✦');
    const base = all.slice(0, all.length / 2);
    for (let i = base.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [base[i], base[j]] = [base[j], base[i]]; }
    const star = '<span style="color:var(--accent,oklch(0.7 0.19 30))">✦</span>';
    const seq = base.map(t => `<span>${t}</span>${star}`).join('');
    m.innerHTML = seq + seq;
  }

  function wire() {
    // cursor glow follow
    document.querySelectorAll('[data-hero]').forEach(frame => {
      if (frame.__wired) return;
      frame.__wired = true;
      const glow = frame.querySelector('[data-glow]');
      frame.addEventListener('pointermove', e => {
        const r = frame.getBoundingClientRect();
        if (glow) glow.style.transform = `translate(${e.clientX - r.left}px,${e.clientY - r.top}px) translate(-50%,-50%)`;
      });
    });

    // magnetic buttons
    document.querySelectorAll('[data-magnetic]').forEach(btn => {
      if (btn.__wired) return;
      btn.__wired = true;
      btn.addEventListener('pointermove', e => {
        const r = btn.getBoundingClientRect();
        const mx = Math.max(-10, Math.min(10, (e.clientX - r.left - r.width / 2) * 0.14));
        const my = Math.max(-8, Math.min(8, (e.clientY - r.top - r.height / 2) * 0.18));
        btn.style.transform = `translate(${mx}px,${my}px)`;
      });
      btn.addEventListener('pointerleave', () => { btn.style.transform = 'translate(0,0)'; });
    });

    // card hover lift
    document.querySelectorAll('[data-card]').forEach(card => {
      if (card.__wired) return;
      card.__wired = true;
      card.addEventListener('pointerenter', () => { card.style.transform = 'translateY(-6px)'; card.style.boxShadow = '0 24px 50px -30px oklch(0.5 0.05 60 / .5)'; });
      card.addEventListener('pointerleave', () => { card.style.transform = 'translateY(0)'; card.style.boxShadow = 'none'; });
    });

    // smooth in-page anchor scrolling
    document.querySelectorAll('a[href^="#"]').forEach(a => {
      if (a.__wired) return;
      a.__wired = true;
      a.addEventListener('click', e => {
        const id = a.getAttribute('href').slice(1);
        const target = id ? document.getElementById(id) : document.body;
        if (!target) return;
        e.preventDefault();
        const y = target.getBoundingClientRect().top + window.scrollY - 80;
        window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
      });
    });

    // hover: rain themed emoji into each work-card thumbnail
    document.querySelectorAll('[data-drop]').forEach(panel => {
      if (panel.__drop) return;
      panel.__drop = true;
      const emojis = panel.getAttribute('data-drop').split(',');
      const card = panel.closest('[data-card]') || panel;
      const SIZE = 30;
      const DURATION = 4000;
      let raf = null, nodes = [], cols = [], anchor = 0, elapsed = 0, capacity = 0;
      const spawn = () => {
        const W = panel.clientWidth || 400, H = panel.clientHeight || 260;
        const nCols = Math.max(1, Math.floor(W / 34));
        if (cols.length !== nCols) cols = new Array(nCols).fill(0);
        const maxRows = Math.floor((H - 6) / SIZE);
        const avail = [];
        for (let i = 0; i < nCols; i++) if (cols[i] < maxRows) avail.push(i);
        if (!avail.length) return;
        const col = avail[Math.floor(Math.random() * avail.length)];
        const row = cols[col]++;
        const el = document.createElement('span');
        el.textContent = emojis[Math.floor(Math.random() * emojis.length)];
        const colW = W / nCols;
        const x = col * colW + (colW - SIZE) / 2 + (Math.random() * 2 - 1) * 4;
        const restY = H - (row + 1) * SIZE - 3;
        const rot = (Math.random() * 2 - 1) * 26;
        el.style.cssText = `position:absolute;left:0;top:0;width:${SIZE}px;height:${SIZE}px;display:flex;align-items:center;justify-content:center;font-size:${SIZE - 5}px;line-height:1;pointer-events:none;will-change:transform;z-index:2`;
        panel.appendChild(el);
        nodes.push(el);
        let y = -40, vy = 0, bounces = 0;
        const g = 1.15;
        const step = () => {
          if (!el.isConnected) return;
          vy += g; y += vy;
          if (y >= restY) {
            y = restY;
            if (vy > 2.2 && bounces < 2) { vy = -vy * 0.28; bounces++; }
            else { el.style.transform = `translate(${x}px,${y}px) rotate(${rot}deg)`; return; }
          }
          el.style.transform = `translate(${x}px,${y}px) rotate(${rot}deg)`;
          requestAnimationFrame(step);
        };
        el.style.transform = `translate(${x}px,${-40}px) rotate(${rot}deg)`;
        requestAnimationFrame(step);
      };
      const measureCapacity = () => {
        const W = panel.clientWidth || 400, H = panel.clientHeight || 260;
        const nCols = Math.max(1, Math.floor(W / 34));
        const maxRows = Math.floor((H - 6) / SIZE);
        capacity = nCols * maxRows;
      };
      const tick = () => {
        const t = Math.min(DURATION, performance.now() - anchor);
        const p = t / DURATION;
        const target = Math.ceil(capacity * p * p);
        while (nodes.length < target) { const n = nodes.length; spawn(); if (nodes.length === n) break; }
        if (t < DURATION && nodes.length < capacity) raf = requestAnimationFrame(tick);
        else raf = null;
      };
      card.addEventListener('pointerenter', () => {
        measureCapacity();
        if (raf || nodes.length >= capacity) return;
        anchor = performance.now() - elapsed;
        raf = requestAnimationFrame(tick);
      });
      card.addEventListener('pointerleave', () => {
        if (raf) { cancelAnimationFrame(raf); raf = null; elapsed = Math.min(DURATION, performance.now() - anchor); }
      });
    });

    // scroll reveal
    const els = document.querySelectorAll('[data-reveal]');
    els.forEach(el => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(28px)';
      el.style.transition = 'opacity .7s ease, transform .7s ease';
    });
    const reveal = el => { el.style.opacity = '1'; el.style.transform = 'translateY(0)'; };
    if (!('IntersectionObserver' in window)) { els.forEach(reveal); return; }
    const io = new IntersectionObserver((entries) => {
      entries.forEach(en => { if (en.isIntersecting) { reveal(en.target); io.unobserve(en.target); } });
    }, { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });
    els.forEach(el => io.observe(el));
  }

  document.addEventListener('DOMContentLoaded', () => {
    shuffleMarquee();
    setInterval(cycleHeroWord, 1900);
    requestAnimationFrame(wire);
  });
})();
