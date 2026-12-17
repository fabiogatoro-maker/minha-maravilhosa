/* Modelo 6 — Pedido Especial */
import { escapeHtml } from './shared.js';
import { confetti, petals } from '../effects.js';

const KIND_LABELS = {
  namoro: 'um pedido de namoro',
  casamento: 'um pedido de casamento',
  aniversario: 'um aniversário de amor',
  desculpas: 'um pedido de desculpas',
  surpresa: 'uma surpresa romântica',
};

const PLAYFUL_NO = [
  'Espera… deixa eu perguntar de novo.',
  'Ainda dá tempo de mudar de ideia ♥',
  'Meu coração pediu para você tentar mais uma vez.',
  'Tudo bem. O botão pode fugir, mas eu fico aqui.',
];

export function render(gift) {
  const root = document.createElement('div');
  root.className = 'tpl tpl-pedido';
  const c = gift.content || {};
  const question = c.question || {};
  const kind = KIND_LABELS[question.kind] || KIND_LABELS.surpresa;
  const story = (c.story || []).filter((s) => s && (s.title || s.text));
  const images = (gift.media || []).filter((m) => m.kind === 'image').slice(0, 3);
  const lines = story.length
    ? story.map((s) => s.title || s.text)
    : ['Tem uma coisa que eu preciso te perguntar.', 'E não é qualquer coisa.'];

  root.innerHTML = `
    <div class="pd-stage">
      <div class="pd-photos" aria-hidden="true">
        ${images.map((m, i) => `<figure class="pd-photo pd-photo-${i}"><img src="${m.url}" alt="" loading="lazy"></figure>`).join('')}
      </div>
      <div class="pd-glow" aria-hidden="true"></div>

      <section class="pd-intro" data-pd-intro>
        <span class="pd-script">${kind}</span>
        <div class="pd-lines">
          ${lines.map((line, i) => `<p class="pd-line" style="--d:${0.4 + i * 1.3}s">${escapeHtml(line)}</p>`).join('')}
        </div>
        <button class="pd-ask" type="button" data-pd-ask>tem uma pergunta…</button>
      </section>

      <section class="pd-question" data-pd-question hidden>
        <span class="pd-script">${kind}</span>
        <h1 class="pd-question-text">${escapeHtml(question.text || 'Quer continuar essa história comigo?')}</h1>
        <p class="pd-note" data-pd-note aria-live="polite"></p>
        <div class="pd-buttons">
          <button class="pd-yes" type="button" data-yes>Sim, quero ♥</button>
          <button class="pd-no" type="button" data-no>Não</button>
        </div>
      </section>

      <section class="pd-celebration" data-pd-celebration hidden>
        <div class="pd-burst" aria-hidden="true">♥</div>
        <span class="pd-script">e ela disse sim</span>
        <h1>${escapeHtml(question.yesMessage || 'Sim! Que venha tudo o que vem depois.')}</h1>
        <p class="pd-names">${escapeHtml(gift.senderName || '')} <span>&</span> ${escapeHtml(gift.recipientName || '')}</p>
        ${c.closing ? `<p class="pd-closing">${escapeHtml(c.closing).replaceAll('\n', '<br>')}</p>` : ''}
        <span class="pd-forever" aria-hidden="true">para sempre começa agora</span>
      </section>
    </div>`;

  const intro = root.querySelector('[data-pd-intro]');
  const questionEl = root.querySelector('[data-pd-question]');
  const celebration = root.querySelector('[data-pd-celebration]');
  const note = root.querySelector('[data-pd-note]');
  const noBtn = root.querySelector('[data-no]');
  const yesBtn = root.querySelector('[data-yes]');
  let noCount = 0;
  let hearts = null;

  root.querySelector('[data-pd-ask]').addEventListener('click', () => {
    intro.classList.add('is-gone');
    setTimeout(() => {
      intro.hidden = true;
      questionEl.hidden = false;
      requestAnimationFrame(() => questionEl.classList.add('is-open'));
    }, 500);
  });

  noBtn.addEventListener('click', () => {
    noCount += 1;
    const message = question.noMessage || PLAYFUL_NO[Math.min(noCount - 1, PLAYFUL_NO.length - 1)];
    note.textContent = noCount >= 3 && question.noMessage ? message : PLAYFUL_NO[Math.min(noCount - 1, PLAYFUL_NO.length - 1)];
    const x = (Math.random() - 0.5) * 90;
    const y = (Math.random() - 0.5) * 40;
    noBtn.style.transform = `translate(${x}px, ${y}px) scale(${Math.max(0.55, 1 - noCount * 0.12)})`;
    yesBtn.style.transform = `scale(${Math.min(1.18, 1 + noCount * 0.05)})`;
  });

  yesBtn.addEventListener('click', () => {
    questionEl.classList.add('is-gone');
    setTimeout(() => {
      questionEl.hidden = true;
      celebration.hidden = false;
      requestAnimationFrame(() => celebration.classList.add('is-open'));
      confetti(root, { count: 130 });
      hearts = petals(root, { count: 20, speed: 0.8 });
    }, 450);
  });

  return {
    el: root,
    destroy() {
      if (hearts) hearts.destroy();
    },
  };
}
