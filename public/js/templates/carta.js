/* Modelo 3 — Carta de Amor */
import { escapeHtml, dateLong, polaroid } from './shared.js';
import { petals } from '../effects.js';

function paragraphs(text) {
  return escapeHtml(text || '')
    .split(/\n{2,}/)
    .map((block) => `<p>${block.replaceAll('\n', '<br>')}</p>`)
    .join('');
}

export function render(gift) {
  const root = document.createElement('div');
  root.className = 'tpl tpl-carta';
  const c = gift.content || {};
  const letter = (c.letter || '').trim() || `${gift.openingMessage || ''}\n\n${c.closing || ''}`;
  const images = (gift.media || []).filter((m) => m.kind === 'image').slice(0, 3);

  root.innerHTML = `
    <div class="ct-stage" data-ct-stage>
      <div class="ct-ambient" aria-hidden="true">
        <span>♥</span><span>♥</span><span>♥</span><span>♥</span>
      </div>
      <p class="ct-to">Para <span>${escapeHtml(gift.recipientName || 'você')}</span>,</p>
      <button class="ct-envelope" type="button" data-ct-envelope aria-label="Abrir a carta">
        <span class="ct-env-back" aria-hidden="true"></span>
        <span class="ct-letter-peek" aria-hidden="true">
          <i></i><i></i><i></i>
        </span>
        <span class="ct-env-front" aria-hidden="true"></span>
        <span class="ct-env-flap" aria-hidden="true"></span>
        <span class="ct-seal" aria-hidden="true">♥</span>
      </button>
      <p class="ct-hint">toque no selo para abrir</p>
    </div>

    <div class="ct-reader" data-ct-reader hidden>
      <div class="ct-paper">
        <span class="ct-paper-date">${gift.relationshipStart ? dateLong(gift.relationshipStart) : 'com amor'}</span>
        <h1 class="ct-paper-title">${escapeHtml(gift.title || `Para ${gift.recipientName || 'você'}`)}</h1>
        <div class="ct-letter-text">${paragraphs(letter)}</div>
        <p class="ct-signature">${escapeHtml(c.closing || gift.senderName || '')}</p>
        <span class="ct-paper-heart" aria-hidden="true">♥</span>
      </div>
      ${
        images.length
          ? `<div class="ct-polaroids">
              ${images.map((m, i) => polaroid(gift, m.id, m.caption, [-7, 5, -3][i] || 0)).join('')}
            </div>`
          : '<div class="ct-pressed-flower" aria-hidden="true">❀</div>'
      }
      <button class="ct-again" type="button" data-ct-again>ler de novo</button>
    </div>`;

  const stage = root.querySelector('[data-ct-stage]');
  const reader = root.querySelector('[data-ct-reader]');
  const envelope = root.querySelector('[data-ct-envelope]');
  let hearts = null;
  let timer = null;

  envelope.addEventListener('click', () => {
    if (envelope.classList.contains('is-opening')) return;
    envelope.classList.add('is-opening');
    timer = setTimeout(() => {
      stage.classList.add('is-gone');
      reader.hidden = false;
      requestAnimationFrame(() => reader.classList.add('is-open'));
      hearts = petals(reader, { count: 12, speed: 0.8 });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 1050);
  });

  root.querySelector('[data-ct-again]').addEventListener('click', () => {
    clearTimeout(timer);
    reader.classList.remove('is-open');
    reader.hidden = true;
    stage.classList.remove('is-gone');
    envelope.classList.remove('is-opening');
    if (hearts) {
      hearts.destroy();
      hearts = null;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  return {
    el: root,
    destroy() {
      clearTimeout(timer);
      if (hearts) hearts.destroy();
    },
  };
}
