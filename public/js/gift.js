/* Visualizador de presentes: link público, prévia do dono e demonstrações */
import { api, q, toast, shareLink } from './api.js';
import { demoGift } from './demo.js';
import { playMelody, playAudioUrl, stopMusic, getCurrent, onChange as onMusicChange } from './music.js';
import { petals } from './effects.js';
import * as nossaHistoria from './templates/nossa-historia.js';
import * as retrospectiva from './templates/retrospectiva.js';
import * as carta from './templates/carta.js';
import * as nossoTempo from './templates/nosso-tempo.js';
import * as caixa from './templates/caixa.js';
import * as pedido from './templates/pedido.js';

const TEMPLATES = {
  'nossa-historia': nossaHistoria,
  retrospectiva,
  carta,
  'nosso-tempo': nossoTempo,
  caixa,
  pedido,
};

const root = q('[data-gift-root]');
const state = { gift: null, mode: 'public', slug: '', active: null, coverFx: null };

const ANIMATION_COUNT = { suave: 10, romantica: 18, intensa: 28 };
const THEME_CLASSES = ['theme-rosa', 'theme-vinho', 'theme-noite', 'theme-jardim'];

function applyTheme(theme) {
  root.classList.remove(...THEME_CLASSES);
  root.classList.add(`theme-${theme || 'rosa'}`);
}

function parseRoute() {
  const path = location.pathname.replace(/\/+$/, '') || '/';
  if (path.startsWith('/demo/')) return { mode: 'demo', template: path.slice(6) };
  if (path.startsWith('/p/')) return { mode: 'preview', id: path.slice(3) };
  const match = /^\/g\/([^/]+)$/.exec(path);
  return { mode: 'public', slug: match ? match[1] : '' };
}

function showError(title, message) {
  q('[data-gift-loading]').hidden = true;
  q('[data-gift-cover]').hidden = true;
  q('[data-gift-lock]').hidden = true;
  const error = q('[data-gift-error]');
  error.hidden = false;
  q('[data-error-title]').textContent = title;
  q('[data-error-message]').textContent = message;
}

function showLock(meta = {}) {
  q('[data-gift-loading]').hidden = true;
  q('[data-gift-cover]').hidden = true;
  q('[data-gift-error]').hidden = true;
  applyTheme(meta.theme);
  const lock = q('[data-gift-lock]');
  lock.hidden = false;
  q('[data-lock-title]').textContent = meta.recipientName
    ? `Um presente para ${meta.recipientName}`
    : 'Um presente para você';
  q('[data-lock-sender]').textContent = meta.senderName ? `de ${meta.senderName}` : '';
}

function coverMedia() {
  const gift = state.gift;
  const byId = (gift.media || []).find((m) => m.id === gift.coverMediaId && m.kind === 'image');
  return byId || (gift.media || []).find((m) => m.kind === 'image') || null;
}

function prepare() {
  const gift = state.gift;
  document.title = `Um presente para ${gift.recipientName || 'você'} · Entrelaços`;
  applyTheme(gift.theme);
  root.classList.remove('anim-suave', 'anim-romantica', 'anim-intensa');
  root.classList.add(`anim-${gift.animation || 'suave'}`);
  root.dataset.template = gift.template;

  q('[data-gift-loading]').hidden = true;
  q('[data-gift-lock]').hidden = true;
  q('[data-gift-error]').hidden = true;
  q('[data-gift-cover]').hidden = false;

  q('[data-cover-sender]').textContent = gift.senderName || 'alguém que te ama';
  q('[data-cover-recipient]').textContent = gift.recipientName || 'você';
  q('[data-cover-message]').textContent = gift.openingMessage || '';
  q('[data-cover-title]').textContent = gift.title || '';

  const cover = coverMedia();
  const bg = q('[data-cover-bg]');
  if (cover && bg) bg.style.backgroundImage = `url('${cover.url}')`;

  const banner = q('[data-demo-banner]');
  if (banner) {
    if (state.mode === 'demo') {
      banner.hidden = false;
      banner.textContent = 'Demonstração · conteúdo de exemplo';
    } else if (state.mode === 'preview') {
      banner.hidden = false;
      banner.textContent = 'Prévia do seu presente';
    } else {
      banner.hidden = true;
    }
  }

  const share = q('[data-share-gift]');
  if (share) share.hidden = state.mode !== 'public';

  state.coverFx = petals(q('[data-particles]'), {
    count: ANIMATION_COUNT[gift.animation] || 16,
    speed: gift.animation === 'intensa' ? 1.3 : 1,
  });
}

function startMusic() {
  const gift = state.gift;
  if (!gift) return;
  if (gift.melody === 'upload' && gift.musicMediaId) {
    const media = (gift.media || []).find((m) => m.id === gift.musicMediaId);
    if (media) {
      playAudioUrl(media.url, 'gift-audio');
      return;
    }
  }
  playMelody(gift.melody || 'serenata');
}

function mountTemplate() {
  if (state.active) {
    state.active.destroy();
    state.active = null;
  }
  const stage = q('[data-gift-stage]');
  stage.innerHTML = '';
  const template = TEMPLATES[state.gift.template] || TEMPLATES['nossa-historia'];
  state.active = template.render(state.gift);
  stage.append(state.active.el);
}

function openGift() {
  if (!state.gift) return;
  q('[data-gift-cover]').hidden = true;
  q('[data-gift-stage]').hidden = false;
  q('[data-gift-controls]').hidden = false;
  if (state.coverFx) {
    state.coverFx.destroy();
    state.coverFx = null;
  }
  mountTemplate();
  startMusic();
  window.scrollTo({ top: 0 });
}

async function load() {
  const route = parseRoute();
  state.mode = route.mode;
  try {
    if (route.mode === 'demo') {
      if (!TEMPLATES[route.template]) {
        showError('Demonstração não encontrada', 'Escolha um dos seis modelos na página de modelos.');
        return;
      }
      state.gift = demoGift(route.template);
      prepare();
      return;
    }
    if (route.mode === 'preview') {
      const data = await api(`/api/gifts/${route.id}`);
      state.gift = data.gift;
      prepare();
      return;
    }
    state.slug = route.slug;
    const data = await api(`/api/gifts/public/${route.slug}`);
    state.gift = data.gift;
    prepare();
  } catch (err) {
    if (err.status === 401 && err.data?.passwordRequired) {
      showLock(err.data.gift || {});
      return;
    }
    if (err.status === 404) {
      showError('Presente não encontrado.', 'Confira se o link está completo. Se você recebeu por mensagem, tente abrir o endereço inteiro.');
      return;
    }
    showError('Não conseguimos abrir agora.', 'Verifique sua conexão e tente de novo em instantes.');
  }
}

q('[data-open-gift]')?.addEventListener('click', openGift);

q('[data-music-toggle]')?.addEventListener('click', () => {
  if (getCurrent()) stopMusic();
  else startMusic();
});

onMusicChange((current) => {
  const button = q('[data-music-toggle]');
  if (!button) return;
  button.classList.toggle('is-playing', Boolean(current));
  button.setAttribute('aria-label', current ? 'Pausar música' : 'Tocar música');
  const note = button.querySelector('.music-note');
  if (note) note.textContent = current ? '♪' : '♪';
});

q('[data-share-gift]')?.addEventListener('click', async () => {
  const result = await shareLink({
    title: `Um presente para ${state.gift?.recipientName || 'você'}`,
    text: 'Preparei algo especial para você. Abra com som. ♥',
    url: location.href,
  });
  if (result === 'copied') toast('Link copiado para compartilhar.');
});

const lockForm = q('[data-lock-form]');
lockForm?.addEventListener('submit', async (event) => {
  event.preventDefault();
  const errorBox = q('.form-error', lockForm);
  errorBox?.classList.remove('is-visible');
  const button = q('button[type="submit"]', lockForm);
  button.disabled = true;
  try {
    const password = new FormData(lockForm).get('password');
    const data = await api(`/api/gifts/public/${state.slug}/unlock`, {
      method: 'POST',
      body: { password },
    });
    state.gift = data.gift;
    lockForm.reset();
    prepare();
  } catch (err) {
    if (errorBox) {
      errorBox.textContent = err.message;
      errorBox.classList.add('is-visible');
    }
    button.disabled = false;
  }
});

window.addEventListener('pagehide', () => {
  if (state.active) state.active.destroy();
  if (state.coverFx) state.coverFx.destroy();
});

load();
