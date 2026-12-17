/* Efeitos visuais: pétalas/corações em canvas e confete */

function readAccent(container) {
  const styles = getComputedStyle(container);
  return {
    accent: styles.getPropertyValue('--g-accent').trim() || '#bd526b',
    accent2: styles.getPropertyValue('--g-accent-2').trim() || '#e8a9b5',
    gold: styles.getPropertyValue('--g-gold').trim() || '#c8a06a',
  };
}

function drawHeart(ctx, x, y, size, rotation) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.scale(size / 16, size / 16);
  ctx.beginPath();
  ctx.moveTo(0, 4);
  ctx.bezierCurveTo(0, 1, -3, -3, -7, -3);
  ctx.bezierCurveTo(-14, -3, -14, 6, 0, 13);
  ctx.bezierCurveTo(14, 6, 14, -3, 7, -3);
  ctx.bezierCurveTo(3, -3, 0, 1, 0, 4);
  ctx.fill();
  ctx.restore();
}

/**
 * Chuva delicada de pétalas e corações.
 * Retorna { destroy }.
 */
export function petals(container, options = {}) {
  const { count = 16, speed = 1 } = options;
  if (!container) return { destroy() {} };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return { destroy() {} };

  const canvas = document.createElement('canvas');
  canvas.className = 'fx-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  container.append(canvas);
  const ctx = canvas.getContext('2d');
  const colors = readAccent(container);
  let width = 0;
  let height = 0;
  let raf = 0;
  let running = true;
  const dpr = Math.min(2, window.devicePixelRatio || 1);

  function resize() {
    const rect = container.getBoundingClientRect();
    width = rect.width;
    height = rect.height;
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const palette = [colors.accent, colors.accent2, colors.gold];
  const particles = Array.from({ length: count }, () => ({
    x: Math.random(),
    y: Math.random(),
    size: 5 + Math.random() * 9,
    speed: (0.12 + Math.random() * 0.3) * speed,
    drift: (Math.random() - 0.5) * 0.18,
    rotation: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * 0.02,
    color: palette[Math.floor(Math.random() * palette.length)],
    opacity: 0.25 + Math.random() * 0.45,
    shape: Math.random() > 0.45 ? 'heart' : 'petal',
    phase: Math.random() * Math.PI * 2,
  }));

  function frame(time) {
    if (!running) return;
    ctx.clearRect(0, 0, width, height);
    for (const p of particles) {
      p.y += p.speed / 100;
      p.x += (p.drift + Math.sin(time / 2200 + p.phase) * 0.0015) / 10;
      p.rotation += p.spin;
      if (p.y > 1.08) {
        p.y = -0.08;
        p.x = Math.random();
      }
      if (p.x > 1.08) p.x = -0.08;
      if (p.x < -0.08) p.x = 1.08;
      ctx.globalAlpha = p.opacity;
      ctx.fillStyle = p.color;
      if (p.shape === 'heart') {
        drawHeart(ctx, p.x * width, p.y * height, p.size, p.rotation);
      } else {
        ctx.save();
        ctx.translate(p.x * width, p.y * height);
        ctx.rotate(p.rotation);
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 0.55, p.size * 0.28, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
    raf = requestAnimationFrame(frame);
  }

  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  raf = requestAnimationFrame(frame);

  return {
    destroy() {
      running = false;
      cancelAnimationFrame(raf);
      observer.disconnect();
      canvas.remove();
    },
  };
}

/** Explosão de confete em DOM. Remove sozinha depois. */
export function confetti(container, options = {}) {
  if (!container) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const count = options.count || 90;
  const colors = ['#e8a9b5', '#c8a06a', '#bd526b', '#f9e3e8', '#8e2c46', '#fff1e8'];
  const layer = document.createElement('div');
  layer.className = 'confetti-layer';
  layer.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < count; i += 1) {
    const piece = document.createElement('span');
    const size = 5 + Math.random() * 8;
    piece.className = `confetti-piece ${Math.random() > 0.6 ? 'is-round' : ''}`;
    piece.style.left = `${45 + Math.random() * 10}%`;
    piece.style.top = `${28 + Math.random() * 12}%`;
    piece.style.width = `${size}px`;
    piece.style.height = `${size * (0.6 + Math.random() * 0.8)}px`;
    piece.style.background = colors[Math.floor(Math.random() * colors.length)];
    piece.style.setProperty('--dx', `${(Math.random() - 0.5) * 90}vw`);
    piece.style.setProperty('--dy', `${-10 + Math.random() * 75}vh`);
    piece.style.setProperty('--rot', `${Math.random() * 720 - 360}deg`);
    piece.style.animationDuration = `${2 + Math.random() * 2.4}s`;
    piece.style.animationDelay = `${Math.random() * 0.5}s`;
    layer.append(piece);
  }
  container.append(layer);
  setTimeout(() => layer.remove(), 5200);
}
