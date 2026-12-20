/**
 * Cinematic Golden-Hour Bokeh, Anamorphic Rim Light & Confetti Burst
 * Pauses off-screen, renders a single dramatic still frame under prefers-reduced-motion,
 * and supports the visible Pause/Play toggle (WCAG 2.2.2).
 */
(() => {
  const canvases = Array.from(document.querySelectorAll('[data-cinema-canvas]'));
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const toggleBtn = document.querySelector('[data-cinema-toggle]');

  let userPaused = false;
  const instances = [];

  function drawCinemaFrame(ctx, w, h, time, variant) {
    ctx.clearRect(0, 0, w, h);

    if (variant === 'gold-card') {
      // Warm champagne anamorphic flare behind the "50" statement
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#2a2215');
      bg.addColorStop(0.55, '#1d1812');
      bg.addColorStop(1, '#12151c');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const streakY = h * (0.48 + Math.sin(time * 0.35) * 0.06);
      const flare = ctx.createRadialGradient(w * 0.72, streakY, 0, w * 0.72, streakY, w * 0.8);
      flare.addColorStop(0, 'rgba(240, 198, 108, 0.36)');
      flare.addColorStop(0.42, 'rgba(214, 158, 62, 0.14)');
      flare.addColorStop(1, 'rgba(214, 158, 62, 0)');
      ctx.fillStyle = flare;
      ctx.fillRect(0, 0, w, h);
    } else {
      // Deep cinema obsidian stage with warm golden key light & coastal teal rim light
      const key = ctx.createRadialGradient(
        w * (0.76 + Math.sin(time * 0.16) * 0.04),
        h * (0.28 + Math.cos(time * 0.14) * 0.04),
        0,
        w * 0.76,
        h * 0.28,
        Math.max(w, h) * 0.65
      );
      key.addColorStop(0, 'rgba(232, 186, 94, 0.18)');
      key.addColorStop(0.45, 'rgba(205, 148, 56, 0.07)');
      key.addColorStop(1, 'rgba(18, 22, 30, 0)');
      ctx.fillStyle = key;
      ctx.fillRect(0, 0, w, h);

      const rim = ctx.createRadialGradient(
        w * (0.58 + Math.cos(time * 0.19) * 0.05),
        h * 0.86,
        0,
        w * 0.58,
        h * 0.86,
        Math.max(w, h) * 0.52
      );
      rim.addColorStop(0, 'rgba(72, 186, 206, 0.16)');
      rim.addColorStop(0.5, 'rgba(48, 146, 170, 0.05)');
      rim.addColorStop(1, 'rgba(18, 22, 30, 0)');
      ctx.fillStyle = rim;
      ctx.fillRect(0, 0, w, h);
    }

    // Drifting out-of-focus golden bokeh orbs
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const orbCount = variant === 'gold-card' ? 9 : 18;
    for (let i = 0; i < orbCount; i++) {
      const seed = i * 2.13;
      const x = ((Math.sin(time * 0.12 + seed) * 0.44 + 0.52) * w);
      const y = ((Math.cos(time * 0.1 + seed * 1.45) * 0.44 + 0.5) * h);
      const r = (i % 4 === 0 ? 44 : i % 2 === 0 ? 22 : 11) + Math.sin(time * 0.5 + i) * 4;
      const isTeal = variant !== 'gold-card' && i % 5 === 0;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      if (isTeal) {
        g.addColorStop(0, 'rgba(128, 222, 236, 0.24)');
        g.addColorStop(0.6, 'rgba(82, 184, 206, 0.08)');
        g.addColorStop(1, 'rgba(82, 184, 206, 0)');
      } else {
        g.addColorStop(0, 'rgba(255, 232, 174, 0.28)');
        g.addColorStop(0.55, 'rgba(232, 182, 86, 0.1)');
        g.addColorStop(1, 'rgba(232, 182, 86, 0)');
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  canvases.forEach((canvas) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const inst = {
      canvas,
      ctx,
      variant: canvas.dataset.cinemaCanvas || 'hero',
      visible: true,
      w: 0,
      h: 0
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      inst.w = Math.round(rect.width);
      inst.h = Math.round(rect.height);
      canvas.width = Math.round(inst.w * dpr);
      canvas.height = Math.round(inst.h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawCinemaFrame(ctx, inst.w, inst.h, 2.2, inst.variant);
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });

    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            inst.visible = entry.isIntersecting;
          });
        },
        { threshold: 0.04 }
      );
      io.observe(canvas);
    }

    instances.push(inst);
  });

  if (toggleBtn) {
    toggleBtn.addEventListener('click', () => {
      userPaused = !userPaused;
      document.documentElement.classList.toggle('is-paused', userPaused);
      toggleBtn.textContent = userPaused ? 'Play motion' : 'Pause motion';
      toggleBtn.setAttribute('aria-pressed', String(userPaused));
    });
  }

  const start = performance.now();
  let lastFrame = 0;

  function tick(now) {
    requestAnimationFrame(tick);
    if (reducedMotionQuery.matches || userPaused) return;
    if (now - lastFrame < 42) return;
    lastFrame = now;

    const elapsed = (now - start) / 1000;
    for (const inst of instances) {
      if (!inst.visible || !inst.w || !inst.h) continue;
      drawCinemaFrame(inst.ctx, inst.w, inst.h, elapsed + 2.2, inst.variant);
    }
  }

  if (instances.length) {
    requestAnimationFrame(tick);
  }

  /* Celebratory Champagne-Gold & Coastal Confetti Burst */
  const confettiCanvas = document.getElementById('confetti-canvas');
  let particles = [];
  let running = false;

  function runConfetti() {
    if (!confettiCanvas) return;
    const ctx = confettiCanvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (confettiCanvas.width !== Math.round(w * dpr) || confettiCanvas.height !== Math.round(h * dpr)) {
      confettiCanvas.width = Math.round(w * dpr);
      confettiCanvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    particles = particles.filter((p) => p.life > 0 && p.y < h + 40);
    for (const p of particles) {
      p.vy += 0.24;
      p.vx *= 0.99;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vrot;
      p.life -= 0.011;

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (p.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-p.size * 0.5, -p.size * 0.28, p.size, p.size * 0.56);
      }
      ctx.restore();
    }

    if (particles.length > 0) {
      requestAnimationFrame(runConfetti);
    } else {
      ctx.clearRect(0, 0, w, h);
      running = false;
    }
  }

  window.launchCelebrationConfetti = (originX, originY) => {
    if (!confettiCanvas || reducedMotionQuery.matches) return;
    const palette = ['#f0c66c', '#d89b2b', '#fff2ce', '#56c2d6', '#e88b68', '#ffffff'];
    const cx = typeof originX === 'number' ? originX : window.innerWidth * 0.5;
    const cy = typeof originY === 'number' ? originY : window.innerHeight * 0.35;

    for (let i = 0; i < 72; i++) {
      const angle = (Math.PI * 2 * i) / 72 + (Math.random() - 0.5) * 0.35;
      const speed = 4.2 + Math.random() * 10;
      particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 4.8,
        size: 6 + Math.random() * 7,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.24,
        color: palette[i % palette.length],
        shape: i % 3 === 0 ? 'circle' : 'ribbon',
        life: 1 + Math.random() * 0.38
      });
    }

    if (!running) {
      running = true;
      requestAnimationFrame(runConfetti);
    }
  };
})();
