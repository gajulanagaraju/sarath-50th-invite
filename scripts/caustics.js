/**
 * Sunlit Water Caustics, Golden Sun Sparkles & Celebratory Confetti Burst
 * Pauses off-screen, renders a single sunlit still frame under prefers-reduced-motion,
 * and supports the visible Pause/Play toggle (WCAG 2.2.2).
 */
(() => {
  const canvases = Array.from(document.querySelectorAll('[data-caustics]'));
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const toggleBtn = document.querySelector('[data-caustics-toggle]');

  let userPaused = false;
  const instances = [];

  function drawCausticsFrame(ctx, w, h, time, warm) {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    if (warm) {
      // Golden-hour sunlit champagne shimmer for the 50th statement card
      bg.addColorStop(0, '#fdf5e1');
      bg.addColorStop(0.5, '#f9e7be');
      bg.addColorStop(1, '#f0d295');
    } else {
      // Sunlit tropical ocean turquoise transitioning into golden sunshine at top-left
      bg.addColorStop(0, '#d8f0f4');
      bg.addColorStop(0.42, '#99d7e5');
      bg.addColorStop(0.85, '#66bed6');
      bg.addColorStop(1, '#58b3cd');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Warm sun-corner bloom (sun coming from top-left)
    const sun = ctx.createRadialGradient(w * 0.14, h * 0.1, 0, w * 0.14, h * 0.1, Math.max(w, h) * 0.72);
    if (warm) {
      sun.addColorStop(0, 'rgba(255, 250, 232, 0.75)');
      sun.addColorStop(0.55, 'rgba(255, 224, 150, 0.25)');
      sun.addColorStop(1, 'rgba(255, 224, 150, 0)');
    } else {
      sun.addColorStop(0, 'rgba(255, 246, 214, 0.52)');
      sun.addColorStop(0.48, 'rgba(255, 232, 178, 0.16)');
      sun.addColorStop(1, 'rgba(255, 232, 178, 0)');
    }
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, h);

    // Refracted water caustic ribbons
    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    const passes = warm ? 2 : 3;
    for (let p = 0; p < passes; p++) {
      const ribbons = warm ? 4 : 6;
      for (let i = 0; i < ribbons; i++) {
        const phase = time * (0.4 + p * 0.08) + p * 1.7 + i * 0.9;
        const baseY = (h / (ribbons + 1)) * (i + 1);

        ctx.beginPath();
        for (let x = -24; x <= w + 24; x += 20) {
          const w1 = Math.sin(x * 0.009 + phase) * 32;
          const w2 = Math.cos(x * 0.016 - phase * 0.75 + i) * 18;
          const w3 = Math.sin((x - baseY) * 0.007 + time * 0.3) * 16;
          const y = baseY + w1 + w2 + w3;
          if (x === -24) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }

        ctx.strokeStyle = warm ? 'rgba(255, 246, 214, 0.28)' : 'rgba(225, 252, 255, 0.22)';
        ctx.lineWidth = warm ? 16 : 20;
        ctx.lineCap = 'round';
        ctx.stroke();

        ctx.strokeStyle = warm ? 'rgba(255, 255, 255, 0.44)' : 'rgba(255, 255, 255, 0.45)';
        ctx.lineWidth = warm ? 2.6 : 3.5;
        ctx.stroke();
      }
    }

    // Floating celebratory golden-hour bokeh light motes
    const motes = warm ? 10 : 16;
    for (let m = 0; m < motes; m++) {
      const seed = m * 2.37;
      const mx = ((Math.sin(time * 0.18 + seed) * 0.46 + 0.5) * w);
      const my = ((Math.cos(time * 0.15 + seed * 1.3) * 0.45 + 0.5) * h);
      const radius = (m % 3 === 0 ? 18 : 9) + Math.sin(time * 0.7 + m) * 4;
      const glow = ctx.createRadialGradient(mx, my, 0, mx, my, radius * 2.4);
      const isGold = m % 2 === 0 || warm;
      glow.addColorStop(0, isGold ? 'rgba(255, 242, 196, 0.72)' : 'rgba(255, 255, 255, 0.68)');
      glow.addColorStop(0.45, isGold ? 'rgba(247, 206, 118, 0.24)' : 'rgba(205, 248, 255, 0.22)');
      glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(mx, my, radius * 2.4, 0, Math.PI * 2);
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
      warm: canvas.dataset.causticsWarm === 'true',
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
      drawCausticsFrame(ctx, inst.w, inst.h, 2.4, inst.warm);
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
        { threshold: 0.05 }
      );
      io.observe(canvas);
    }

    instances.push(inst);
  });

  if (toggleBtn) {
    toggleBtn.addEventListener('click', () => {
      userPaused = !userPaused;
      toggleBtn.textContent = userPaused ? 'Play light' : 'Pause light';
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
      drawCausticsFrame(inst.ctx, inst.w, inst.h, elapsed + 2.4, inst.warm);
    }
  }

  if (instances.length) {
    requestAnimationFrame(tick);
  }

  /* Celebratory Golden-Coastal Confetti Burst (triggered on toast click or RSVP success) */
  const confettiCanvas = document.getElementById('confetti-canvas');
  let confettiParticles = [];
  let confettiRunning = false;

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

    confettiParticles = confettiParticles.filter((p) => p.life > 0 && p.y < h + 40);
    for (const p of confettiParticles) {
      p.vy += 0.24;
      p.vx *= 0.99;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vrot;
      p.life -= 0.012;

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

    if (confettiParticles.length > 0) {
      requestAnimationFrame(runConfetti);
    } else {
      ctx.clearRect(0, 0, w, h);
      confettiRunning = false;
    }
  }

  window.launchCelebrationConfetti = (originX, originY) => {
    if (!confettiCanvas || reducedMotionQuery.matches) return;
    const palette = ['#d89b2b', '#f2c75c', '#1c86a8', '#52b8cf', '#e36f4c', '#fff6dc'];
    const cx = typeof originX === 'number' ? originX : window.innerWidth * 0.5;
    const cy = typeof originY === 'number' ? originY : window.innerHeight * 0.35;

    for (let i = 0; i < 64; i++) {
      const angle = (Math.PI * 2 * i) / 64 + (Math.random() - 0.5) * 0.35;
      const speed = 4 + Math.random() * 9.5;
      confettiParticles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 4.5,
        size: 6 + Math.random() * 7,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.24,
        color: palette[i % palette.length],
        shape: i % 3 === 0 ? 'circle' : 'ribbon',
        life: 1 + Math.random() * 0.35
      });
    }

    if (!confettiRunning) {
      confettiRunning = true;
      requestAnimationFrame(runConfetti);
    }
  };
})();
