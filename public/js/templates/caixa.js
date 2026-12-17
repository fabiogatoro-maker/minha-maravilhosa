/* Modelo 5 — Caixa de Memórias */
import { escapeHtml, mediaHtml, mediaMap } from './shared.js';
import { petals, confetti } from '../effects.js';

const TYPE_LABELS = { foto: 'foto', video: 'vídeo', carta: 'cartinha', surpresa: 'surpresa' };

export function render(gift) {
  const root = document.createElement('div');
  root.className = 'tpl tpl-caixa';
  const c = gift.content || {};
  const media = gift.media || [];

  let items = (c.boxItems || []).filter((item) => item && (item.title || item.text || item.mediaId));
  if (!items.length) {
    items = media
      .filter((m) => m.kind === 'image')
      .map((m) => ({ type: 'foto', title: m.caption || 'Uma memória', text: '', mediaId: m.id, emoji: '♥' }));
  }
  const total = items.length;
  const discovered = new Set();

  const thumb = (item) => {
    const mediaItem = item.mediaId ? mediaMap(gift).get(item.mediaId) : null;
    if (mediaItem?.kind === 'image') return `<img src="${mediaItem.url}" alt="" loading="lazy">`;
    if (mediaItem?.kind === 'video') return '<span class="cx-thumb-icon" aria-hidden="true">▶</span>';
    if (item.type === 'carta') return '<span class="cx-thumb-icon" aria-hidden="true">✉</span>';
    if (item.type === 'surpresa') return '<span class="cx-thumb-icon" aria-hidden="true">✦</span>';
    return `<span class="cx-thumb-icon" aria-hidden="true">${escapeHtml(item.emoji || '♥')}</span>`;
  };

  root.innerHTML = `
    <section class="cx-intro" data-cx-intro>
      <span class="cx-script">uma caixa de memórias</span>
      <h1>Para ${escapeHtml(gift.recipientName || 'você')}</h1>
      <p class="cx-opening">${escapeHtml(gift.openingMessage || '')}</p>
      <div class="cx-box-scene">
        <button class="cx-box" type="button" data-open-box aria-label="Abrir a caixa de memórias">
          <span class="cx-lid" aria-hidden="true"><span class="cx-ribbon"></span></span>
          <span class="cx-base" aria-hidden="true">
            <span class="cx-ribbon-v"></span>
            <span class="cx-heart">♥</span>
          </span>
        </button>
      </div>
      <button class="btn-open cx-open-btn" type="button" data-open-box>Abrir a caixa</button>
      <p class="cx-hint">tem ${total} coisa${total === 1 ? '' : 's'} guardada${total === 1 ? '' : 's'} aqui dentro</p>
    </section>

    <section class="cx-content" data-cx-content hidden>
      <header class="cx-content-head">
        <h2>O que tem dentro</h2>
        <p data-cx-progress>0 de ${total} descobertas</p>
      </header>
      <div class="cx-grid">
        ${items
          .map(
            (item, i) => `
          <button class="cx-item" type="button" data-cx-item="${i}">
            <span class="cx-item-visual">${thumb(item)}</span>
            <span class="cx-item-type">${TYPE_LABELS[item.type] || 'memória'}</span>
            <span class="cx-item-title">${escapeHtml(item.title || 'Uma surpresa')}</span>
          </button>`
          )
          .join('')}
      </div>
      <div class="cx-complete" data-cx-complete hidden>
        <span aria-hidden="true">♥</span>
        <p>${escapeHtml(c.closing || 'Você abriu todas as memórias. Mas a caixa fica aqui, para sempre.')}</p>
      </div>
    </section>

    <div class="cx-modal" data-cx-modal hidden>
      <div class="cx-modal-backdrop" data-cx-close></div>
      <div class="cx-modal-card" role="dialog" aria-modal="true" aria-label="Memória">
        <button class="cx-modal-close" type="button" data-cx-close aria-label="Fechar">×</button>
        <div class="cx-modal-body" data-cx-modal-body></div>
      </div>
    </div>`;

  const intro = root.querySelector('[data-cx-intro]');
  const box = root.querySelector('.cx-box');
  const contentEl = root.querySelector('[data-cx-content]');
  const modal = root.querySelector('[data-cx-modal]');
  const modalBody = root.querySelector('[data-cx-modal-body]');
  const modalCard = root.querySelector('.cx-modal-card');
  const progress = root.querySelector('[data-cx-progress]');
  const complete = root.querySelector('[data-cx-complete]');
  let opened = false;
  let flowers = null;

  function openBox() {
    if (opened) return;
    opened = true;
    box.classList.add('is-open');
    flowers = petals(root, { count: 18, speed: 0.9 });
    setTimeout(() => {
      intro.classList.add('is-gone');
      contentEl.hidden = false;
      requestAnimationFrame(() => contentEl.classList.add('is-open'));
      contentEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 950);
    setTimeout(() => {
      if (flowers) {
        flowers.destroy();
        flowers = null;
      }
    }, 7000);
  }
  root.querySelectorAll('[data-open-box]').forEach((button) => button.addEventListener('click', openBox));

  function closeModal() {
    modal.hidden = true;
    document.body.classList.remove('modal-open');
    modalBody.innerHTML = '';
  }

  root.querySelectorAll('[data-cx-close]').forEach((el) => el.addEventListener('click', closeModal));

  function openItem(index) {
    const item = items[index];
    if (!item) return;
    discovered.add(index);
    progress.textContent = `${discovered.size} de ${total} descobertas`;
    const mediaItem = item.mediaId ? mediaMap(gift).get(item.mediaId) : null;
    modalBody.innerHTML = `
      ${mediaItem ? `<div class="cx-modal-media">${mediaHtml(gift, item.mediaId, { alt: item.title })}</div>` : `<span class="cx-modal-emoji" aria-hidden="true">${escapeHtml(item.emoji || (item.type === 'carta' ? '✉' : '✦'))}</span>`}
      <span class="cx-modal-type">${TYPE_LABELS[item.type] || 'memória'}</span>
      <h2>${escapeHtml(item.title || 'Uma surpresa')}</h2>
      ${item.text ? `<p>${escapeHtml(item.text).replaceAll('\n', '<br>')}</p>` : ''}`;
    modal.hidden = false;
    document.body.classList.add('modal-open');
    if (item.type === 'surpresa') confetti(modalCard, { count: 55 });
    if (discovered.size === total) {
      complete.hidden = false;
      setTimeout(() => confetti(root, { count: 80 }), 400);
    }
  }

  root.querySelectorAll('[data-cx-item]').forEach((button) => {
    button.addEventListener('click', () => openItem(Number(button.dataset.cxItem)));
  });

  function onKey(event) {
    if (event.key === 'Escape' && !modal.hidden) closeModal();
  }
  document.addEventListener('keydown', onKey);

  return {
    el: root,
    destroy() {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('modal-open');
      if (flowers) flowers.destroy();
    },
  };
}
