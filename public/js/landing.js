/* Página inicial */
import { q } from './api.js';

const counter = q('[data-hero-counter]');
if (counter) {
  const target = 1287;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) {
    counter.textContent = target.toLocaleString('pt-BR');
  } else {
    let started = false;
    const start = () => {
      if (started) return;
      started = true;
      const duration = 1800;
      const t0 = performance.now();
      const tick = (now) => {
        const p = Math.min(1, (now - t0) / duration);
        const eased = 1 - Math.pow(1 - p, 3);
        counter.textContent = Math.round(target * eased).toLocaleString('pt-BR');
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };
    if ('IntersectionObserver' in window) {
      const obs = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          start();
          obs.disconnect();
        }
      });
      obs.observe(counter);
    } else {
      start();
    }
  }
}
