/* Modelo 2 — Retrospectiva do Amor (player estilo stories) */
import { escapeHtml, dateLong, counterParts } from './shared.js';

export function render(gift) {
  const root = document.createElement('div');
  root.className = 'tpl tpl-retro';
  const c = gift.content || {};
  const story = (c.story || []).filter((s) => s && (s.title || s.text || s.mediaId));
  const images = (gift.media || []).filter((m) => m.kind === 'image');
  const parts = counterParts(gift.relationshipStart);

  const slides = [];
  slides.push({
    type: 'intro',
    mediaId: images[0]?.id || null,
    title: gift.title || 'Retrospectiva do Amor',
    text: gift.openingMessage || '',
  });
  if (story.length) {
    for (const item of story) slides.push({ type: 'scene', ...item });
  } else {
    for (const image of images.slice(0, 8)) {
      slides.push({ type: 'scene', mediaId: image.id, title: image.caption || 'Um momento nosso', text: '' });
    }
  }
  slides.push({ type: 'final' });

  const mediaOf = (id) => (gift.media || []).find((m) => m.id === id);

  function background(slide) {
    const media = slide.mediaId ? mediaOf(slide.mediaId) : null;
    if (!media) return '<div class="tr-bg tr-bg-plain"></div>';
    if (media.kind === 'video') {
      return `<video class="tr-bg-video" src="${media.url}" muted autoplay loop playsinline></video>`;
    }
    return `<div class="tr-bg" style="background-image:url('${media.url}')"></div>`;
  }

  function slideInner(slide) {
    if (slide.type === 'intro') {
      return `
        <div class="tr-inner tr-intro">
          <span class="tr-kicker">uma retrospectiva</span>
          <h1>${escapeHtml(slide.title)}</h1>
          <p>${escapeHtml(slide.text)}</p>
          <span class="tr-start" aria-hidden="true">toque na tela para começar</span>
        </div>`;
    }
    if (slide.type === 'final') {
      return `
        <div class="tr-inner tr-final">
          <span class="tr-kicker">e o tempo continua</span>
          <div class="tr-counter">
            ${parts ? `
              <div><strong>${parts.years}</strong><span>anos</span></div>
              <div><strong>${parts.months}</strong><span>meses</span></div>
              <div><strong>${parts.days}</strong><span>dias</span></div>` : '<div><strong>∞</strong><span>e contando</span></div>'}
          </div>
          <p class="tr-final-message">${escapeHtml(c.closing || 'Para todos os próximos capítulos.')}</p>
          <span class="tr-sign">com amor, ${escapeHtml(gift.senderName || '')}</span>
          <span class="tr-heart" aria-hidden="true">♥</span>
        </div>`;
    }
    return `
      <div class="tr-inner tr-scene">
        ${slide.date ? `<time>${dateLong(slide.date)}</time>` : ''}
        ${slide.title ? `<h2>${escapeHtml(slide.title)}</h2>` : ''}
        ${slide.text ? `<p>${escapeHtml(slide.text).replaceAll('\n', '<br>')}</p>` : ''}
      </div>`;
  }

  root.innerHTML = `
    <div class="tr-player" data-tr-player>
      <div class="tr-progress" aria-hidden="true">
        ${slides.map((_, i) => `<span class="tr-seg ${i === 0 ? 'is-active' : ''}"><i></i></span>`).join('')}
      </div>
      <div class="tr-slides">
        ${slides
          .map(
            (slide, i) => `
          <section class="tr-slide ${i === 0 ? 'is-active' : ''} tr-slide-${slide.type}" data-slide="${i}" ${i === 0 ? '' : 'aria-hidden="true"'}>
            ${background(slide)}
            <div class="tr-veil"></div>
            ${slideInner(slide)}
          </section>`
          )
          .join('')}
      </div>
      <button class="tr-zone tr-zone-left" type="button" data-tr-prev aria-label="Cena anterior"></button>
      <button class="tr-zone tr-zone-right" type="button" data-tr-next aria-label="Próxima cena"></button>
      <div class="tr-controls">
        <button class="tr-pause" type="button" data-tr-pause aria-label="Pausar">❚❚</button>
        <span class="tr-count" data-tr-count>1 / ${slides.length}</span>
      </div>
    </div>`;

  const player = root.querySelector('[data-tr-player]');
  const slideEls = [...root.querySelectorAll('[data-slide]')];
  const segs = [...root.querySelectorAll('.tr-seg')];
  const countEl = root.querySelector('[data-tr-count]');
  const pauseBtn = root.querySelector('[data-tr-pause]');
  let index = 0;
  let timer = null;
  let paused = false;
  const DURATIONS = slides.map((slide, i) => (i === 0 ? 5200 : slide.type === 'final' ? 0 : 7600));

  function schedule() {
    clearTimeout(timer);
    const duration = DURATIONS[index];
    if (!duration || paused || index >= slideEls.length - 1) return;
    timer = setTimeout(() => show(index + 1), duration);
  }

  function show(next) {
    index = Math.max(0, Math.min(slideEls.length - 1, next));
    slideEls.forEach((el, i) => {
      el.classList.toggle('is-active', i === index);
      if (i === index) el.removeAttribute('aria-hidden');
      else el.setAttribute('aria-hidden', 'true');
    });
    segs.forEach((seg, i) => {
      seg.classList.remove('is-active', 'is-done');
      if (i < index) seg.classList.add('is-done');
      if (i === index) {
        const fill = seg.querySelector('i');
        fill.style.animationDuration = `${DURATIONS[index] || 0}ms`;
        // reinicia a animação
        seg.classList.remove('is-active');
        void seg.offsetWidth;
        seg.classList.add('is-active');
      }
    });
    countEl.textContent = `${index + 1} / ${slideEls.length}`;
    schedule();
  }

  root.querySelector('[data-tr-next]').addEventListener('click', () => show(index + 1));
  root.querySelector('[data-tr-prev]').addEventListener('click', () => show(index - 1));
  pauseBtn.addEventListener('click', () => {
    paused = !paused;
    player.classList.toggle('is-paused', paused);
    pauseBtn.textContent = paused ? '▶' : '❚❚';
    pauseBtn.setAttribute('aria-label', paused ? 'Continuar' : 'Pausar');
    if (paused) clearTimeout(timer);
    else schedule();
  });

  function onKey(event) {
    if (event.key === 'ArrowRight') show(index + 1);
    if (event.key === 'ArrowLeft') show(index - 1);
    if (event.key === ' ') {
      event.preventDefault();
      pauseBtn.click();
    }
  }
  document.addEventListener('keydown', onKey);

  show(0);

  return {
    el: root,
    destroy() {
      clearTimeout(timer);
      document.removeEventListener('keydown', onKey);
    },
  };
}
