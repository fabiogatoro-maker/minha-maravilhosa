/* Modelo 4 — Nosso Tempo */
import { escapeHtml, dateLong, counterParts, bindLightbox, revealOnScroll, pad2 } from './shared.js';

export function render(gift) {
  const root = document.createElement('div');
  root.className = 'tpl tpl-tempo';
  const c = gift.content || {};
  const images = (gift.media || []).filter((m) => m.kind === 'image');
  const milestones = (c.story || []).filter((s) => s && (s.title || s.text || s.mediaId));
  const parts = counterParts(gift.relationshipStart);

  root.innerHTML = `
    <header class="nt-hero">
      <span class="nt-eyebrow">nosso tempo</span>
      <h1 class="nt-names">${escapeHtml(gift.recipientName || 'Você')} <span>&</span> ${escapeHtml(gift.senderName || 'eu')}</h1>
      ${gift.relationshipStart ? `<p class="nt-since">desde ${dateLong(gift.relationshipStart)}</p>` : ''}
      ${
        parts
          ? `
        <div class="nt-grid" aria-label="Tempo juntos">
          <div class="nt-cell"><strong data-nt="years">0</strong><span>anos</span></div>
          <div class="nt-cell"><strong data-nt="months">0</strong><span>meses</span></div>
          <div class="nt-cell"><strong data-nt="days">0</strong><span>dias</span></div>
          <div class="nt-cell"><strong data-nt="hours">0</strong><span>horas</span></div>
          <div class="nt-cell"><strong data-nt="minutes">0</strong><span>minutos</span></div>
          <div class="nt-cell nt-seconds"><strong data-nt="seconds">0</strong><span>segundos</span></div>
        </div>
        <p class="nt-total"><strong data-nt-total>0</strong> dias de história, e contando</p>`
          : `<p class="nt-no-date">Alguns tempos não cabem em números. Mas cada segundo com você conta.</p>`
      }
      <p class="nt-message">${escapeHtml(c.timeMessage || gift.openingMessage || '').replaceAll('\n', '<br>')}</p>
    </header>

    ${
      images.length
        ? `<section class="nt-photos" aria-label="Nossas fotos">
            ${images
              .slice(0, 7)
              .map(
                (m, i) => `
              <figure class="nt-photo nt-photo-${i % 5} g-reveal">
                <img src="${m.url}" alt="${escapeHtml(m.caption || 'Foto do casal')}" data-lightbox="1" data-caption="${escapeHtml(m.caption || '')}" loading="lazy">
              </figure>`
              )
              .join('')}
          </section>`
        : ''
    }

    ${
      milestones.length
        ? `<section class="nt-milestones" aria-label="Marcos do relacionamento">
            <h2 class="g-reveal">Marcos da nossa história</h2>
            <div class="nt-milestone-list">
              ${milestones
                .map(
                  (item, i) => `
                <article class="nt-milestone g-reveal">
                  <span class="nt-ms-dot" aria-hidden="true">${i + 1}</span>
                  <div>
                    ${item.date ? `<time>${dateLong(item.date)}</time>` : ''}
                    ${item.title ? `<h3>${escapeHtml(item.title)}</h3>` : ''}
                    ${item.text ? `<p>${escapeHtml(item.text).replaceAll('\n', '<br>')}</p>` : ''}
                  </div>
                </article>`
                )
                .join('')}
            </div>
          </section>`
        : ''
    }

    <footer class="nt-final g-reveal">
      <span class="nt-heart" aria-hidden="true">♥</span>
      <p>${escapeHtml(c.closing || 'Para o resto dos nossos segundos.').replaceAll('\n', '<br>')}</p>
      <span class="nt-sign">${escapeHtml(gift.senderName || '')}</span>
    </footer>`;

  let interval = null;
  if (parts) {
    const update = () => {
      const p = counterParts(gift.relationshipStart);
      if (!p) return;
      const set = (key, value) => {
        const el = root.querySelector(`[data-nt="${key}"]`);
        if (el) el.textContent = value;
      };
      set('years', String(p.years));
      set('months', String(p.months));
      set('days', String(p.days));
      set('hours', pad2(p.hours));
      set('minutes', pad2(p.minutes));
      set('seconds', pad2(p.seconds));
      const total = root.querySelector('[data-nt-total]');
      if (total) total.textContent = p.totalDays.toLocaleString('pt-BR');
    };
    update();
    interval = setInterval(update, 1000);
  }

  bindLightbox(root);
  const reveal = revealOnScroll(root);
  return {
    el: root,
    destroy() {
      clearInterval(interval);
      reveal.destroy();
    },
  };
}
