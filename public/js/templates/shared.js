/* Utilitários compartilhados entre os modelos de presente */
import { escapeHtml, formatDate, diffCalendar } from '../api.js';

export { escapeHtml };
export { pad2 } from '../api.js';

export function mediaMap(gift) {
  return new Map((gift.media || []).map((m) => [m.id, m]));
}

export function mediaUrl(gift, id) {
  return mediaMap(gift).get(id)?.url || '';
}

export function mediaHtml(gift, id, options = {}) {
  const media = mediaMap(gift).get(id);
  if (!media) return '';
  const cls = options.class || '';
  if (media.kind === 'video') {
    return `<video class="${cls}" src="${media.url}" controls playsinline preload="metadata"></video>`;
  }
  if (media.kind === 'audio') {
    return `<audio class="${cls}" src="${media.url}" controls preload="metadata"></audio>`;
  }
  return `<img class="${cls}" src="${media.url}" alt="${escapeHtml(options.alt || media.caption || 'Foto do casal')}" loading="lazy">`;
}

export function dateLong(value) {
  if (!value) return '';
  return formatDate(value);
}

export function daysTogether(start) {
  if (!start) return 0;
  const date = new Date(`${String(start).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return 0;
  return diffCalendar(date).totalDays;
}

export function counterParts(start) {
  if (!start) return null;
  const date = new Date(`${String(start).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return null;
  return diffCalendar(date);
}

export function initials(name) {
  return String(name || '♥')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

export function polaroid(gift, mediaId, caption = '', rotation = -3) {
  const media = mediaMap(gift).get(mediaId);
  if (!media || media.kind !== 'image') return '';
  return `
    <figure class="polaroid" style="--rot:${rotation}deg">
      <img src="${media.url}" alt="${escapeHtml(caption || media.caption || 'Foto')}" loading="lazy">
      <figcaption>${escapeHtml(caption || media.caption || '')}</figcaption>
    </figure>`;
}

/** Lightbox de fotos, acessível e sem dependências. */
export function openLightbox(url, caption = '') {
  const existing = document.querySelector('.lightbox');
  if (existing) existing.remove();
  const el = document.createElement('div');
  el.className = 'lightbox';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', caption || 'Foto ampliada');
  el.innerHTML = `
    <button class="lightbox-close" type="button" aria-label="Fechar">×</button>
    <img src="${url}" alt="${escapeHtml(caption)}">
    ${caption ? `<p class="lightbox-caption">${escapeHtml(caption)}</p>` : ''}`;
  document.body.append(el);
  const close = () => {
    el.remove();
    document.removeEventListener('keydown', onKey);
  };
  const onKey = (event) => {
    if (event.key === 'Escape') close();
  };
  el.addEventListener('click', (event) => {
    if (event.target === el || event.target.closest('.lightbox-close')) close();
  });
  document.addEventListener('keydown', onKey);
  requestAnimationFrame(() => el.classList.add('is-open'));
}

/** Liga cliques em imagens marcadas com data-lightbox. */
export function bindLightbox(root) {
  root.querySelectorAll('img[data-lightbox]').forEach((img) => {
    img.addEventListener('click', () => openLightbox(img.src, img.dataset.caption || img.alt));
  });
}

/** Anima elementos .g-reveal quando entram na tela. */
export function revealOnScroll(root) {
  const items = [...root.querySelectorAll('.g-reveal')];
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('is-visible'));
    return { destroy() {} };
  }
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.12, rootMargin: '0px 0px -30px' }
  );
  items.forEach((el) => observer.observe(el));
  return { destroy: () => observer.disconnect() };
}
