/* Modelo 1 — Nossa História */
import {
  escapeHtml,
  dateLong,
  mediaHtml,
  polaroid,
  bindLightbox,
  revealOnScroll,
  initials,
} from './shared.js';

export function render(gift) {
  const root = document.createElement('div');
  root.className = 'tpl tpl-historia';
  const c = gift.content || {};
  const story = (c.story || []).filter((s) => s && (s.title || s.text || s.mediaId));
  const images = (gift.media || []).filter((m) => m.kind === 'image');
  const cover = images[0];

  root.innerHTML = `
    <header class="th-hero g-reveal">
      <span class="th-script">nossa história</span>
      <h1 class="th-names">
        <span>${escapeHtml(gift.recipientName || 'Você')}</span>
        <span class="th-amp" aria-hidden="true">&</span>
        <span>${escapeHtml(gift.senderName || 'Eu')}</span>
      </h1>
      ${gift.relationshipStart ? `<p class="th-date">desde ${dateLong(gift.relationshipStart)}</p>` : ''}
      <p class="th-open">${escapeHtml(gift.openingMessage || '')}</p>
      <span class="th-scroll" aria-hidden="true">role para reviver <span>↓</span></span>
    </header>

    <div class="th-body">
      ${
        story.length
          ? `<section class="th-timeline" aria-label="Linha do tempo">
              ${story
                .map(
                  (item, i) => `
                <article class="th-item ${i % 2 ? 'is-right' : ''} g-reveal">
                  <div class="th-marker" aria-hidden="true"><span class="th-dot">♥</span></div>
                  <div class="th-card">
                    ${
                      item.mediaId
                        ? `<div class="th-photo">${mediaHtml(gift, item.mediaId, { class: 'th-img', alt: item.title || 'Memória' })}</div>`
                        : ''
                    }
                    <div class="th-card-body">
                      ${item.date ? `<time datetime="${escapeHtml(item.date)}">${dateLong(item.date)}</time>` : ''}
                      ${item.title ? `<h2>${escapeHtml(item.title)}</h2>` : ''}
                      ${item.text ? `<p>${escapeHtml(item.text).replaceAll('\n', '<br>')}</p>` : ''}
                    </div>
                  </div>
                </article>`
                )
                .join('')}
            </section>`
          : ''
      }

      ${
        images.length
          ? `<section class="th-gallery" aria-label="Nossas fotos">
              <h2 class="g-reveal">Retratos de nós</h2>
              <div class="th-gallery-grid">
                ${images
                  .slice(0, 8)
                  .map(
                    (m, i) => `
                  <figure class="th-gallery-item g-reveal" style="--i:${i}">
                    <img src="${m.url}" alt="${escapeHtml(m.caption || 'Foto do casal')}" data-lightbox="1" data-caption="${escapeHtml(m.caption || '')}" loading="lazy">
                  </figure>`
                  )
                  .join('')}
              </div>
            </section>`
          : ''
      }

      <footer class="th-final g-reveal">
        ${cover ? `<div class="th-final-polaroid">${polaroid(gift, cover.id, '', 3)}</div>` : ''}
        <span class="th-final-heart" aria-hidden="true">♥</span>
        <p class="th-final-text">${escapeHtml(c.closing || 'Para sempre, do nosso jeito.').replaceAll('\n', '<br>')}</p>
        <div class="th-signature">
          <span>${escapeHtml(gift.senderName || '')}</span>
          <span class="th-initials" aria-hidden="true">${escapeHtml(initials(gift.senderName))}</span>
        </div>
      </footer>
    </div>`;

  bindLightbox(root);
  const reveal = revealOnScroll(root);
  return { el: root, destroy: () => reveal.destroy() };
}
