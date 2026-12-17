/* Editor de presentes — autosave, mídias, conteúdo e publicação */
import {
  api,
  q,
  qa,
  escapeHtml,
  debounce,
  toast,
  param,
  diffCalendar,
  copyText,
  shareLink,
} from './api.js';
import {
  MELODY_INFO,
  toggleMelody,
  toggleAudio,
  stopMusic,
  getCurrent,
  onChange as onMusicChange,
} from './music.js';

const QUESTION_KINDS = [
  ['namoro', 'Pedido de namoro'],
  ['casamento', 'Pedido de casamento'],
  ['aniversario', 'Aniversário de relacionamento'],
  ['desculpas', 'Pedido de desculpas'],
  ['surpresa', 'Surpresa romântica'],
];
const QUESTION_DEFAULTS = {
  kind: 'namoro',
  text: 'Quer namorar comigo?',
  yesMessage: 'Eu sabia. Que comece agora a nossa história.',
  noMessage: 'Tudo bem. O que sinto não muda, mas respeito o seu tempo.',
};
const TEMPLATE_ICONS = {
  'nossa-historia': '♥',
  retrospectiva: '▶',
  carta: '✉',
  'nosso-tempo': '∞',
  caixa: '❑',
  pedido: '?',
};
const MAX_MEDIA = 80;
const MB = 1024 * 1024;

const state = {
  gift: null,
  templates: [],
  maxMedia: MAX_MEDIA,
  step: 1,
  dirty: {},
  contentDirty: false,
  passwordValue: null,
  privateChoice: false,
  saving: false,
};

let editorRoot;
let saveChain = Promise.resolve();
const debouncedSave = debounce(() => {
  saveChain = saveChain.then(doSave).catch(() => {});
}, 800);

/* ---------------- utilidades ---------------- */
function templateName(id) {
  return state.templates.find((t) => t.id === id)?.name || 'Presente';
}

function shortName(value, max = 24) {
  const text = String(value || '');
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function content() {
  if (!state.gift.content) state.gift.content = {};
  return state.gift.content;
}

function ensureQuestion() {
  const c = content();
  if (!c.question) c.question = { ...QUESTION_DEFAULTS };
  return c.question;
}

function setSaveState(kind, label) {
  const el = q('[data-save-state]');
  if (!el) return;
  el.classList.toggle('is-saving', kind === 'saving');
  el.classList.toggle('is-error', kind === 'error');
  el.textContent = label;
}

function queueSave() {
  setSaveState('saving', 'Salvando...');
  debouncedSave();
}

function markDirty(field, value) {
  state.dirty[field] = value;
}

function markContentDirty() {
  state.contentDirty = true;
}

async function doSave() {
  if (!state.gift) return;
  const payload = { ...state.dirty };
  state.dirty = {};
  if (state.contentDirty) {
    payload.content = state.gift.content;
    state.contentDirty = false;
  }
  if (!Object.keys(payload).length) {
    setSaveState('saved', 'Tudo salvo');
    return;
  }
  state.saving = true;
  try {
    const res = await api(`/api/gifts/${state.gift.id}`, { method: 'PATCH', body: payload });
    state.gift = { ...state.gift, ...res.gift, media: state.gift.media };
    setSaveState('saved', `Salvo às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`);
    renderSummary();
  } catch (err) {
    for (const [key, value] of Object.entries(payload)) {
      if (key === 'content') state.contentDirty = true;
      else state.dirty[key] = value;
    }
    setSaveState('error', 'Não foi possível salvar');
    toast(err.message || 'Falha ao salvar. Verifique a conexão.', 'error');
    throw err;
  } finally {
    state.saving = false;
  }
}

async function flushSave() {
  debouncedSave.cancel();
  if (Object.keys(state.dirty).length || state.contentDirty) {
    saveChain = saveChain.then(doSave);
  }
  await saveChain;
}

/* ---------------- carregamento ---------------- */
async function init() {
  editorRoot = q('[data-editor]');
  try {
    const catalog = await api('/api/catalog');
    state.templates = catalog.templates;
    state.maxMedia = catalog.limits?.maxMedia || MAX_MEDIA;

    const giftId = param('gift');
    if (giftId) {
      if (!/^[a-f0-9]{32}$/.test(giftId)) throw new Error('Presente inválido.');
      const data = await api(`/api/gifts/${giftId}`);
      state.gift = data.gift;
    } else {
      const requested = param('template');
      const template = state.templates.some((t) => t.id === requested) ? requested : 'nossa-historia';
      const data = await api('/api/gifts', { method: 'POST', body: { template } });
      state.gift = data.gift;
    }
    if (!state.gift) throw new Error('Não foi possível abrir o presente.');

    history.replaceState({}, '', `/criar?gift=${state.gift.id}`);
    state.privateChoice = Boolean(state.gift.isPrivate);

    q('[data-loading]').hidden = true;
    editorRoot.hidden = false;

    applyGiftToForm();
    bindEvents();
    renderTemplatePicker();
    renderMedia();
    renderStep4();
    renderMelodyList();
    renderSummary();
    renderPreview();

    const stored = Number(sessionStorage.getItem(`editor-step-${state.gift.id}`) || '1');
    goTo(Math.min(6, Math.max(1, stored)), { skipSave: true });
    setSaveState('saved', 'Tudo salvo');
  } catch (err) {
    if (err.status === 401) {
      location.href = `/entrar?next=${encodeURIComponent(location.pathname + location.search)}`;
      return;
    }
    toast(err.message || 'Não foi possível abrir o editor.', 'error');
    if (err.status === 404) setTimeout(() => (location.href = '/painel'), 1600);
  }
}

function applyGiftToForm() {
  const gift = state.gift;
  qa('[data-field]').forEach((el) => {
    let value = gift[el.dataset.field];
    if (el.type === 'date' && value) value = String(value).slice(0, 10);
    el.value = value ?? '';
  });
  qa('[data-content]').forEach((el) => {
    el.value = content()[el.dataset.content] || '';
  });
  const dateInput = q('[data-field="relationshipStart"]');
  if (dateInput) dateInput.max = new Date().toISOString().slice(0, 10);
  const privateBox = q('[data-private]');
  if (privateBox) privateBox.checked = state.privateChoice;
  qa('input[name="theme"]').forEach((radio) => {
    radio.checked = radio.value === (gift.theme || 'rosa');
    radio.closest('[data-theme-option]')?.classList.toggle('is-selected', radio.checked);
  });
  qa('input[name="animation"]').forEach((radio) => {
    radio.checked = radio.value === (gift.animation || 'suave');
    radio.closest('[data-animation-option]')?.classList.toggle('is-selected', radio.checked);
  });
  updateCounterPreview();
  updateCharCounts();
  q('[data-preview-link]')?.setAttribute('href', `/p/${gift.id}`);
  q('[data-preview-link-side]')?.setAttribute('href', `/p/${gift.id}`);
}

/* ---------------- eventos ---------------- */
function bindEvents() {
  editorRoot.addEventListener('input', (event) => handleValue(event.target));
  editorRoot.addEventListener('change', (event) => handleValue(event.target, true));

  qa('[data-step-tab]').forEach((tab) =>
    tab.addEventListener('click', () => goTo(Number(tab.dataset.stepTab)))
  );
  q('[data-prev]')?.addEventListener('click', () => goTo(state.step - 1));
  q('[data-next]')?.addEventListener('click', () => goTo(state.step + 1));
  q('[data-publish]')?.addEventListener('click', publish);

  q('[data-private]')?.addEventListener('change', (event) => {
    state.privateChoice = event.target.checked;
    renderPreview();
  });
  q('[data-password]')?.addEventListener('input', (event) => {
    state.passwordValue = event.target.value;
  });

  editorRoot.addEventListener('click', handleClick);

  const mediaInput = q('[data-media-input]');
  mediaInput?.addEventListener('change', () => {
    if (mediaInput.files?.length) uploadFiles([...mediaInput.files]);
    mediaInput.value = '';
  });
  const audioInput = q('[data-audio-input]');
  audioInput?.addEventListener('change', () => {
    if (audioInput.files?.[0]) uploadAudio(audioInput.files[0]);
    audioInput.value = '';
  });

  const dropzone = q('[data-dropzone]');
  if (dropzone) {
    for (const type of ['dragenter', 'dragover']) {
      dropzone.addEventListener(type, (event) => {
        event.preventDefault();
        dropzone.classList.add('is-drag');
      });
    }
    for (const type of ['dragleave', 'drop']) {
      dropzone.addEventListener(type, (event) => {
        event.preventDefault();
        dropzone.classList.remove('is-drag');
      });
    }
    dropzone.addEventListener('drop', (event) => {
      const files = [...(event.dataTransfer?.files || [])];
      if (files.length) uploadFiles(files);
    });
  }

  onMusicChange(() => updateMusicButtons());

  window.addEventListener('beforeunload', (event) => {
    if (Object.keys(state.dirty).length || state.contentDirty) {
      event.preventDefault();
      event.returnValue = '';
    }
  });
}

function handleValue(el, isChange = false) {
  if (!el || !state.gift) return;

  if (el.matches('[data-field]')) {
    const field = el.dataset.field;
    state.gift[field] = el.value;
    markDirty(field, el.value);
    updateCounterPreview();
    updateCharCounts();
    renderPreview();
    queueSave();
    return;
  }

  if (el.matches('[data-content]')) {
    content()[el.dataset.content] = el.value;
    markContentDirty();
    updateCharCounts();
    queueSave();
    return;
  }

  if (el.matches('[data-question]')) {
    ensureQuestion()[el.dataset.question] = el.value;
    markContentDirty();
    queueSave();
    return;
  }

  if (el.matches('[data-story-field]')) {
    const index = Number(el.dataset.index);
    const story = content().story || [];
    if (!story[index]) return;
    story[index][el.dataset.storyField] = el.value;
    markContentDirty();
    queueSave();
    return;
  }

  if (el.matches('[data-box-field]')) {
    const index = Number(el.dataset.index);
    const items = content().boxItems || [];
    if (!items[index]) return;
    items[index][el.dataset.boxField] = el.value;
    markContentDirty();
    queueSave();
    return;
  }

  if (el.matches('input[name="theme"]')) {
    state.gift.theme = el.value;
    markDirty('theme', el.value);
    qa('[data-theme-option]').forEach((option) =>
      option.classList.toggle('is-selected', option.dataset.themeOption === el.value)
    );
    renderPreview();
    queueSave();
    return;
  }

  if (el.matches('input[name="animation"]')) {
    state.gift.animation = el.value;
    markDirty('animation', el.value);
    qa('[data-animation-option]').forEach((option) =>
      option.classList.toggle('is-selected', option.dataset.animationOption === el.value)
    );
    queueSave();
    return;
  }

  if (el.matches('input[name="melody-option"]')) {
    const value = el.value;
    if (value.startsWith('audio:')) {
      state.gift.melody = 'upload';
      state.gift.musicMediaId = value.slice(6);
    } else {
      state.gift.melody = value;
      state.gift.musicMediaId = null;
    }
    markDirty('melody', state.gift.melody);
    markDirty('musicMediaId', state.gift.musicMediaId);
    qa('[data-melody-row]').forEach((row) => row.classList.toggle('is-selected', row.contains(el)));
    queueSave();
    return;
  }

  if (el.matches('[data-template-radio]')) {
    state.gift.template = el.value;
    markDirty('template', el.value);
    qa('[data-template-option]').forEach((option) =>
      option.classList.toggle('is-selected', option.querySelector('input')?.checked)
    );
    renderStep4();
    renderPreview();
    queueSave();
  }
}

function handleClick(event) {
  const target = event.target;

  const playMelodyBtn = target.closest('[data-play-melody]');
  if (playMelodyBtn) {
    event.preventDefault();
    event.stopPropagation();
    toggleMelody(playMelodyBtn.dataset.playMelody);
    return;
  }
  const playAudioBtn = target.closest('[data-play-audio]');
  if (playAudioBtn) {
    event.preventDefault();
    event.stopPropagation();
    const media = state.gift.media.find((m) => m.id === playAudioBtn.dataset.playAudio);
    if (media) toggleAudio(media.url, media.id);
    return;
  }

  const coverBtn = target.closest('[data-cover]');
  if (coverBtn) {
    state.gift.coverMediaId = coverBtn.dataset.cover;
    markDirty('coverMediaId', coverBtn.dataset.cover);
    renderMedia();
    renderPreview();
    queueSave();
    toast('Foto de capa atualizada.');
    return;
  }

  const removeBtn = target.closest('[data-remove-media]');
  if (removeBtn) {
    removeMedia(removeBtn.dataset.removeMedia);
    return;
  }

  const addStory = target.closest('[data-add-story]');
  if (addStory) {
    const story = content().story || (content().story = []);
    story.push({ date: '', title: '', text: '', mediaId: null });
    markContentDirty();
    renderStep4();
    queueSave();
    return;
  }
  const removeStory = target.closest('[data-remove-story]');
  if (removeStory) {
    const index = Number(removeStory.dataset.removeStory);
    (content().story || []).splice(index, 1);
    markContentDirty();
    renderStep4();
    queueSave();
    return;
  }

  const addBox = target.closest('[data-add-box]');
  if (addBox) {
    const items = content().boxItems || (content().boxItems = []);
    items.push({ type: 'foto', title: '', text: '', mediaId: null, emoji: '♥' });
    markContentDirty();
    renderStep4();
    queueSave();
    return;
  }
  const removeBox = target.closest('[data-remove-box]');
  if (removeBox) {
    (content().boxItems || []).splice(Number(removeBox.dataset.removeBox), 1);
    markContentDirty();
    renderStep4();
    queueSave();
    return;
  }

  const goto = target.closest('[data-goto-step]');
  if (goto) {
    event.preventDefault();
    goTo(Number(goto.dataset.gotoStep));
    return;
  }

  const copyLink = target.closest('[data-copy-link]');
  if (copyLink) {
    const input = q('[data-success-link]');
    if (input) {
      copyText(input.value).then((ok) => toast(ok ? 'Link copiado.' : 'Não foi possível copiar.', ok ? undefined : 'error'));
    }
    return;
  }

  const shareBtn = target.closest('[data-share]');
  if (shareBtn) {
    const input = q('[data-success-link]');
    if (input) {
      shareLink({
        title: `Um presente para ${state.gift.recipientName || 'você'}`,
        text: 'Preparei algo especial para você. Abra com som. ♥',
        url: input.value,
      }).then((result) => {
        if (result === 'copied') toast('Link copiado para compartilhar.');
      });
    }
    return;
  }

  const downloadQr = target.closest('[data-download-qr]');
  if (downloadQr) {
    const canvas = q('[data-success-qr]');
    canvas?.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `qrcode-entrelacos-${state.gift.slug}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }, 'image/png');
  }
}

/* ---------------- navegação ---------------- */
async function goTo(step, options = {}) {
  if (!state.gift || step < 1 || step > 6) return;
  if (!options.skipSave) {
    try {
      await flushSave();
    } catch {
      toast('Não foi possível salvar. Verifique a conexão antes de continuar.', 'error');
      return;
    }
  }
  state.step = step;
  if (step !== 5) stopMusic();
  sessionStorage.setItem(`editor-step-${state.gift.id}`, String(step));
  qa('[data-panel]').forEach((panel) => panel.classList.toggle('is-active', Number(panel.dataset.panel) === step));
  qa('[data-step-tab]').forEach((tab) => {
    const n = Number(tab.dataset.stepTab);
    tab.classList.toggle('is-active', n === step);
    tab.classList.toggle('is-done', n < step);
  });
  q('[data-step-indicator]').textContent = `Etapa ${step} de 6`;
  q('[data-prev]').hidden = step === 1;
  q('[data-next]').hidden = step === 6;

  if (step === 3) renderMedia();
  if (step === 4) renderStep4();
  if (step === 5) renderMelodyList();
  if (step === 6) {
    renderSummary();
    renderPublishSuccess();
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ---------------- render: modelo ---------------- */
function renderTemplatePicker() {
  const container = q('[data-template-picker]');
  if (!container) return;
  container.innerHTML = state.templates
    .map(
      (template) => `
      <label class="template-option ${state.gift.template === template.id ? 'is-selected' : ''}" data-template-option>
        <input type="radio" name="template" value="${template.id}" data-template-radio ${state.gift.template === template.id ? 'checked' : ''}>
        <span class="t-icon">${TEMPLATE_ICONS[template.id] || '♥'}</span>
        <strong>${escapeHtml(template.name)}</strong>
        <span>${escapeHtml(template.tagline)}</span>
      </label>`
    )
    .join('');
}

/* ---------------- render: mídias ---------------- */
function renderMedia() {
  const grid = q('[data-media-grid]');
  const empty = q('[data-media-empty]');
  if (!grid) return;
  const media = state.gift.media || [];
  if (empty) empty.hidden = media.length > 0;
  grid.innerHTML = media
    .map((m) => {
      const isCover = state.gift.coverMediaId === m.id;
      let visual = '';
      if (m.kind === 'image') visual = `<img src="${m.url}" alt="${escapeHtml(m.originalName || 'Foto')}" loading="lazy">`;
      else if (m.kind === 'video') visual = `<video src="${m.url}" muted playsinline preload="metadata"></video>`;
      else visual = '<div class="media-placeholder" aria-hidden="true">♪</div>';
      return `
      <div class="media-item ${isCover ? 'is-cover' : ''}">
        ${visual}
        <span class="media-badge">${isCover ? 'capa' : m.kind === 'image' ? 'foto' : m.kind === 'video' ? 'vídeo' : 'áudio'}</span>
        <div class="media-actions">
          ${m.kind === 'image' && !isCover ? `<button type="button" data-cover="${m.id}">capa</button>` : ''}
          <button type="button" data-remove-media="${m.id}">excluir</button>
        </div>
      </div>`;
    })
    .join('');
}

async function removeMedia(id) {
  if (!confirm('Remover esta mídia do presente? Essa ação não pode ser desfeita.')) return;
  try {
    await api(`/api/gifts/${state.gift.id}/media/${id}`, { method: 'DELETE' });
    state.gift.media = state.gift.media.filter((m) => m.id !== id);
    if (state.gift.coverMediaId === id) state.gift.coverMediaId = null;
    if (state.gift.musicMediaId === id) {
      state.gift.musicMediaId = null;
      state.gift.melody = 'serenata';
      markDirty('melody', 'serenata');
      markDirty('musicMediaId', null);
      queueSave();
    }
    renderMedia();
    renderMelodyList();
    renderStep4();
    renderPreview();
    toast('Mídia removida.');
  } catch (err) {
    toast(err.message, 'error');
  }
}

function uploadRow(name) {
  const list = q('[data-upload-list]');
  const row = document.createElement('div');
  row.className = 'upload-row';
  row.innerHTML = `<span>${escapeHtml(shortName(name, 40))}</span><span data-pct>0%</span><div class="progress-track"><div class="progress-fill" style="width:0%"></div></div>`;
  list?.append(row);
  return row;
}

function setRowProgress(row, pct) {
  row.querySelector('[data-pct]').textContent = `${pct}%`;
  const fill = row.querySelector('.progress-fill');
  if (fill) fill.style.width = `${pct}%`;
}

function uploadOne(file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `/api/gifts/${state.gift.id}/media`);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = () => {
      let data = {};
      try {
        data = JSON.parse(xhr.responseText);
      } catch {
        data = {};
      }
      if (xhr.status >= 200 && xhr.status < 300) resolve(data);
      else reject(new Error(data.error || 'Falha ao enviar o arquivo.'));
    };
    xhr.onerror = () => reject(new Error('Falha de conexão durante o envio.'));
    const form = new FormData();
    form.append('file', file);
    xhr.send(form);
  });
}

async function uploadFiles(files) {
  for (const file of files) {
    const isImage = file.type.startsWith('image/');
    const isVideo = file.type.startsWith('video/');
    if (!isImage && !isVideo) {
      toast(`“${shortName(file.name, 28)}” não é foto nem vídeo.`, 'error');
      continue;
    }
    if ((state.gift.media || []).length >= state.maxMedia) {
      toast(`Limite de ${state.maxMedia} mídias por presente atingido.`, 'error');
      break;
    }
    const max = isImage ? 10 * MB : 60 * MB;
    if (file.size > max) {
      toast(`“${shortName(file.name, 28)}” passa do limite de ${isImage ? '10' : '60'} MB.`, 'error');
      continue;
    }
    const row = uploadRow(file.name);
    try {
      const data = await uploadOne(file, (pct) => setRowProgress(row, pct));
      state.gift.media.push(data.media);
      setRowProgress(row, 100);
      row.querySelector('[data-pct]').textContent = 'enviado ✓';
      setTimeout(() => row.remove(), 1800);
      renderMedia();
      renderStep4();
      renderPreview();
    } catch (err) {
      row.classList.add('is-error');
      row.querySelector('[data-pct]').textContent = err.message;
    }
  }
}

function uploadAudio(file) {
  if (!file.type.startsWith('audio/')) {
    toast('Envie um arquivo de áudio (MP3, WAV, OGG ou M4A).', 'error');
    return;
  }
  if (file.size > 20 * MB) {
    toast('O áudio passa do limite de 20 MB.', 'error');
    return;
  }
  const list = q('[data-audio-list]');
  const row = document.createElement('div');
  row.className = 'upload-row';
  row.innerHTML = `<span>${escapeHtml(shortName(file.name, 36))}</span><span data-pct>0%</span><div class="progress-track"><div class="progress-fill" style="width:0%"></div></div>`;
  list?.append(row);
  uploadOne(file, (pct) => setRowProgress(row, pct))
    .then((data) => {
      row.remove();
      state.gift.media.push(data.media);
      state.gift.musicMediaId = data.media.id;
      state.gift.melody = 'upload';
      markDirty('melody', 'upload');
      markDirty('musicMediaId', data.media.id);
      queueSave();
      renderMelodyList();
      renderMedia();
      toast('Música enviada. Ela já está selecionada.');
    })
    .catch((err) => {
      row.classList.add('is-error');
      row.querySelector('[data-pct]').textContent = err.message;
    });
}

/* ---------------- render: etapa 4 ---------------- */
function mediaOptions(selectedId, kinds = ['image', 'video']) {
  const items = (state.gift.media || []).filter((m) => kinds.includes(m.kind));
  const options = ['<option value="">Sem mídia</option>'];
  items.forEach((m, i) => {
    options.push(
      `<option value="${m.id}" ${selectedId === m.id ? 'selected' : ''}>${m.kind === 'image' ? 'Foto' : 'Vídeo'} ${i + 1}${m.originalName ? ` · ${escapeHtml(shortName(m.originalName, 22))}` : ''}</option>`
    );
  });
  return options.join('');
}

function renderStep4() {
  const container = q('[data-step4]');
  const subtitle = q('[data-step4-subtitle]');
  if (!container || !state.gift) return;
  const gift = state.gift;
  const c = content();
  const letterCount = (c.letter || '').length;

  if (['nossa-historia', 'retrospectiva', 'nosso-tempo'].includes(gift.template)) {
    if (subtitle) {
      subtitle.textContent =
        gift.template === 'nosso-tempo'
          ? 'Marcos do relacionamento e uma mensagem sobre o tempo de vocês.'
          : 'Conte os momentos em ordem. Cada um vira uma cena do presente.';
    }
    container.innerHTML = `
      ${gift.template === 'nosso-tempo' ? `
      <div class="field">
        <label for="f-time-message">Mensagem sobre o tempo de vocês</label>
        <textarea class="textarea" id="f-time-message" data-content="timeMessage" maxlength="2000" rows="3" placeholder="Ex.: 1.287 dias e ainda é o meu primeiro dia favorito.">${escapeHtml(c.timeMessage || '')}</textarea>
      </div>` : ''}
      <h3 class="step-subhead">${gift.template === 'retrospectiva' ? 'Cenas da retrospectiva' : gift.template === 'nosso-tempo' ? 'Marcos do casal' : 'Linha do tempo'}</h3>
      <div class="repeater" data-story-repeater></div>
      <button class="repeater-add" type="button" data-add-story style="width:100%">+ Adicionar momento</button>`;
    renderStoryRepeater();
    return;
  }

  if (gift.template === 'carta') {
    if (subtitle) subtitle.textContent = 'A carta é o coração deste modelo. Escreva sem pressa.';
    container.innerHTML = `
      <div class="field">
        <label for="f-letter">Sua carta</label>
        <textarea class="textarea" id="f-letter" data-content="letter" maxlength="12000" rows="11" style="font-family:var(--serif);font-size:1.03rem;line-height:1.75" placeholder="Meu amor,...">${escapeHtml(c.letter || '')}</textarea>
        <span class="char-count">${letterCount} / 12000</span>
      </div>`;
    return;
  }

  if (gift.template === 'caixa') {
    if (subtitle) subtitle.textContent = 'Cada item é uma surpresa guardada na caixa.';
    container.innerHTML = `
      <div class="repeater" data-box-repeater></div>
      <button class="repeater-add" type="button" data-add-box style="width:100%">+ Guardar uma memória</button>`;
    renderBoxRepeater();
    return;
  }

  if (gift.template === 'pedido') {
    if (subtitle) subtitle.textContent = 'A pergunta e as respostas que vão ficar na memória.';
    const question = c.question || QUESTION_DEFAULTS;
    container.innerHTML = `
      <div class="field">
        <label for="q-kind">Tipo de pedido</label>
        <select class="select" id="q-kind" data-question="kind">
          ${QUESTION_KINDS.map(([value, label]) => `<option value="${value}" ${question.kind === value ? 'selected' : ''}>${label}</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label for="q-text">A pergunta</label>
        <input class="input" id="q-text" data-question="text" maxlength="300" value="${escapeHtml(question.text || '')}" placeholder="Quer namorar comigo?">
      </div>
      <div class="field">
        <label for="q-yes">Mensagem quando a resposta for “sim”</label>
        <textarea class="textarea" id="q-yes" data-question="yesMessage" maxlength="2000" rows="3">${escapeHtml(question.yesMessage || '')}</textarea>
      </div>
      <div class="field">
        <label for="q-no">Mensagem carinhosa se clicar em “não” <span class="hint">(opcional)</span></label>
        <input class="input" id="q-no" data-question="noMessage" maxlength="500" value="${escapeHtml(question.noMessage || '')}">
      </div>`;
  }
}

function renderStoryRepeater() {
  const wrap = q('[data-story-repeater]');
  if (!wrap) return;
  const story = content().story || [];
  if (!story.length) {
    wrap.innerHTML = '<p class="repeater-empty">Nenhum momento ainda. Adicione o primeiro: o dia em que se conheceram, o primeiro beijo, a primeira viagem...</p>';
    return;
  }
  wrap.innerHTML = story
    .map(
      (item, index) => `
      <div class="repeater-item">
        <div class="repeater-head"><strong>Momento ${index + 1}</strong><button class="repeater-remove" type="button" data-remove-story="${index}">remover</button></div>
        <div class="grid-2">
          <div class="field"><label>Data</label><input class="input" type="date" data-story-field="date" data-index="${index}" value="${escapeHtml(item.date || '')}"></div>
          <div class="field"><label>Mídia</label><select class="select" data-story-field="mediaId" data-index="${index}">${mediaOptions(item.mediaId)}</select></div>
        </div>
        <div class="field"><label>Título</label><input class="input" data-story-field="title" data-index="${index}" maxlength="120" value="${escapeHtml(item.title || '')}" placeholder="Ex.: O primeiro beijo"></div>
        <div class="field"><label>Texto</label><textarea class="textarea" rows="2" maxlength="1200" data-story-field="text" data-index="${index}" placeholder="O que aconteceu, o que você sentiu...">${escapeHtml(item.text || '')}</textarea></div>
      </div>`
    )
    .join('');
}

function renderBoxRepeater() {
  const wrap = q('[data-box-repeater]');
  if (!wrap) return;
  const items = content().boxItems || [];
  if (!items.length) {
    wrap.innerHTML = '<p class="repeater-empty">A caixa está vazia. Coloque uma foto, uma cartinha, um vídeo ou uma surpresa.</p>';
    return;
  }
  wrap.innerHTML = items
    .map(
      (item, index) => `
      <div class="repeater-item">
        <div class="repeater-head"><strong>Item ${index + 1}</strong><button class="repeater-remove" type="button" data-remove-box="${index}">remover</button></div>
        <div class="grid-2">
          <div class="field"><label>Tipo</label>
            <select class="select" data-box-field="type" data-index="${index}">
              <option value="foto" ${item.type === 'foto' ? 'selected' : ''}>Foto</option>
              <option value="video" ${item.type === 'video' ? 'selected' : ''}>Vídeo</option>
              <option value="carta" ${item.type === 'carta' ? 'selected' : ''}>Cartinha</option>
              <option value="surpresa" ${item.type === 'surpresa' ? 'selected' : ''}>Surpresa</option>
            </select>
          </div>
          <div class="field"><label>Mídia</label><select class="select" data-box-field="mediaId" data-index="${index}">${mediaOptions(item.mediaId)}</select></div>
        </div>
        <div class="grid-2">
          <div class="field"><label>Título</label><input class="input" data-box-field="title" data-index="${index}" maxlength="120" value="${escapeHtml(item.title || '')}" placeholder="Ex.: Aquela viagem"></div>
          <div class="field"><label>Emoji <span class="hint">(opcional)</span></label><input class="input" data-box-field="emoji" data-index="${index}" maxlength="8" value="${escapeHtml(item.emoji || '')}" placeholder="♥"></div>
        </div>
        <div class="field"><label>Texto / conteúdo</label><textarea class="textarea" rows="2" maxlength="2000" data-box-field="text" data-index="${index}" placeholder="Uma cartinha, uma legenda, uma surpresa...">${escapeHtml(item.text || '')}</textarea></div>
      </div>`
    )
    .join('');
}

/* ---------------- render: música ---------------- */
function renderMelodyList() {
  const container = q('[data-melody-list]');
  if (!container) return;
  const audioMedia = (state.gift.media || []).filter((m) => m.kind === 'audio');
  const currentValue =
    state.gift.melody === 'upload' && state.gift.musicMediaId
      ? `audio:${state.gift.musicMediaId}`
      : state.gift.melody || 'serenata';

  const rows = MELODY_INFO.map(
    (melody) => `
    <label class="melody-option ${currentValue === melody.id ? 'is-selected' : ''}" data-melody-row="${melody.id}">
      <input type="radio" name="melody-option" value="${melody.id}" ${currentValue === melody.id ? 'checked' : ''}>
      <span class="melody-name">${melody.name}<span class="melody-desc">${melody.desc}</span></span>
      <button class="melody-play" type="button" data-play-melody="${melody.id}" aria-label="Ouvir ${melody.name}">▶</button>
    </label>`
  );
  for (const media of audioMedia) {
    rows.push(`
    <label class="melody-option ${currentValue === `audio:${media.id}` ? 'is-selected' : ''}" data-melody-row="audio:${media.id}">
      <input type="radio" name="melody-option" value="audio:${media.id}" ${currentValue === `audio:${media.id}` ? 'checked' : ''}>
      <span class="melody-name">Sua música<span class="melody-desc">${escapeHtml(shortName(media.originalName || 'áudio enviado', 34))}</span></span>
      <button class="melody-play" type="button" data-play-audio="${media.id}" aria-label="Ouvir música enviada">▶</button>
    </label>`);
  }
  container.innerHTML = rows.join('');
  updateMusicButtons();
}

function updateMusicButtons() {
  const current = getCurrentMusic();
  qa('[data-play-melody]').forEach((button) => {
    button.textContent = current?.type === 'melody' && current.id === button.dataset.playMelody ? '■' : '▶';
  });
  qa('[data-play-audio]').forEach((button) => {
    button.textContent = current?.type === 'audio' && current.id === button.dataset.playAudio ? '■' : '▶';
  });
}

function getCurrentMusic() {
  return getCurrent();
}

onMusicChange(() => {
  updateMusicButtons();
});

/* ---------------- render: resumo ---------------- */
function renderSummary() {
  const container = q('[data-summary]');
  if (!container || !state.gift) return;
  const gift = state.gift;
  const mediaCount = (gift.media || []).length;
  const c = content();
  const storyCount = (c.story || []).length;
  const boxCount = (c.boxItems || []).length;
  const hasWords = Boolean(c.letter?.trim() || storyCount || boxCount || c.question?.text || c.timeMessage?.trim());
  const checks = [
    { done: Boolean(gift.template), label: 'Modelo escolhido', step: 1 },
    { done: Boolean(gift.senderName && gift.recipientName), label: 'Nomes de quem envia e recebe', step: 2 },
    { done: Boolean(gift.openingMessage), label: 'Mensagem de abertura', step: 2 },
    { done: mediaCount > 0 || hasWords, label: 'Fotos, vídeos ou palavras', step: mediaCount > 0 ? 3 : 4 },
    { done: Boolean(gift.relationshipStart), label: 'Data especial (opcional, liga o contador)', step: 2 },
  ];
  container.innerHTML = `
    <div class="inline-note" style="margin-bottom:1rem">
      <span aria-hidden="true">♥</span>
      <span><strong>${escapeHtml(templateName(gift.template))}</strong> · ${escapeHtml(gift.recipientName || 'sem destinatário')} · ${mediaCount} mídia${mediaCount === 1 ? '' : 's'}${storyCount ? ` · ${storyCount} momento${storyCount === 1 ? '' : 's'}` : ''}${boxCount ? ` · ${boxCount} item${boxCount === 1 ? '' : 'ns'} na caixa` : ''}</span>
    </div>
    <ul class="checklist">
      ${checks
        .map(
          (check) =>
            `<li class="${check.done ? 'is-done' : ''}">${escapeHtml(check.label)}${check.done ? '' : `<a href="#" data-goto-step="${check.step}">completar</a>`}</li>`
        )
        .join('')}
    </ul>`;
  const publishBtn = q('[data-publish]');
  if (publishBtn) {
    publishBtn.textContent = gift.status === 'published' ? 'Atualizar publicação' : 'Publicar meu presente';
  }
  const passwordInput = q('[data-password]');
  if (passwordInput) {
    passwordInput.placeholder = gift.hasPassword
      ? 'Senha já definida. Digite uma nova para alterar.'
      : 'Deixe em branco para abrir só com o link';
  }
}

/* ---------------- prévia ---------------- */
function renderPreview() {
  if (!state.gift) return;
  const gift = state.gift;
  const screen = q('[data-preview-screen]');
  if (!screen) return;
  screen.className = `preview-screen theme-${gift.theme || 'rosa'}`;

  const coverMedia =
    (gift.media || []).find((m) => m.id === gift.coverMediaId && m.kind === 'image') ||
    (gift.media || []).find((m) => m.kind === 'image');
  const cover = q('[data-preview-cover]');
  const heart = q('.preview-cover-heart', cover);
  if (coverMedia) {
    cover.style.backgroundImage = `url('${coverMedia.url}')`;
    if (heart) heart.style.display = 'none';
  } else {
    cover.style.backgroundImage = '';
    if (heart) heart.style.display = '';
  }
  q('[data-preview-media-count]').textContent = (gift.media || []).length ? `${gift.media.length} mídias` : '';
  q('[data-preview-template]').textContent = templateName(gift.template);
  q('[data-preview-title]').textContent = gift.recipientName ? `Para ${gift.recipientName}` : 'Para alguém especial';
  q('[data-preview-for]').textContent = `de ${gift.senderName || 'você'}, com amor`;
  q('[data-preview-message]').textContent =
    gift.openingMessage || 'É a primeira frase que ela vai ler. Escreva como se estivesse olhando nos olhos.';
  const days = gift.relationshipStart ? diffCalendar(new Date(`${String(gift.relationshipStart).slice(0, 10)}T00:00:00`)).totalDays : 0;
  q('[data-preview-counter]').textContent = days.toLocaleString('pt-BR');
  q('[data-preview-status]').textContent = gift.status === 'published' ? 'Publicado' : 'Rascunho';
}

function updateCounterPreview() {
  const el = q('[data-counter-preview]');
  if (!el) return;
  if (state.gift?.relationshipStart) {
    const d = diffCalendar(new Date(`${String(state.gift.relationshipStart).slice(0, 10)}T00:00:00`));
    el.textContent = `Juntos há ${d.years} ano${d.years === 1 ? '' : 's'}, ${d.months} mês${d.months === 1 ? '' : 'es'} e ${d.days} dia${d.days === 1 ? '' : 's'} — o contador do presente atualiza a cada segundo.`;
  } else {
    el.textContent = 'Usamos essa data no contador do presente.';
  }
}

function updateCharCounts() {
  qa('.char-count').forEach((counter) => {
    const field = counter.closest('.field')?.querySelector('input[maxlength], textarea[maxlength]');
    if (field) counter.textContent = `${field.value.length} / ${field.maxLength}`;
  });
}

/* ---------------- publicação ---------------- */
async function publish() {
  const button = q('[data-publish]');
  const hint = q('[data-publish-hint]');
  if (hint) hint.textContent = '';
  button.disabled = true;
  const label = button.textContent;
  button.textContent = button.dataset.publishingLabel || 'Publicando...';
  try {
    await flushSave();
    const body = { isPrivate: state.privateChoice };
    if (state.passwordValue !== null) body.password = state.passwordValue;
    const res = await api(`/api/gifts/${state.gift.id}/publish`, { method: 'POST', body });
    state.gift = { ...state.gift, ...res.gift, media: state.gift.media };
    toast('Seu presente está no ar. ♥');
    renderPreview();
    renderSummary();
    renderPublishSuccess();
    if (hint) hint.textContent = 'Tudo certo! O link exclusivo está logo abaixo.';
  } catch (err) {
    if (hint) hint.textContent = err.message;
    toast(err.message, 'error');
  } finally {
    button.disabled = false;
    button.textContent = state.gift.status === 'published' ? 'Atualizar publicação' : label;
  }
}

function drawMatrix(canvas, matrix) {
  const quiet = 4;
  const modules = matrix.length + quiet * 2;
  const scale = Math.max(2, Math.floor(360 / modules));
  canvas.width = modules * scale;
  canvas.height = modules * scale;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#3b0d1c';
  for (let r = 0; r < matrix.length; r += 1) {
    for (let c = 0; c < matrix.length; c += 1) {
      if (matrix[r][c]) ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
    }
  }
}

async function renderPublishSuccess() {
  const box = q('[data-publish-success]');
  if (!box || !state.gift || state.gift.status !== 'published' || !state.gift.publicUrl) {
    if (box) box.innerHTML = '';
    return;
  }
  const url = `${location.origin}${state.gift.publicUrl}`;
  box.innerHTML = `
    <div class="publish-success">
      <div class="big-check">✓</div>
      <h3>Seu presente está no ar.</h3>
      <p>Seu link é permanente e gratuito. ${state.gift.hasPassword ? 'Ele pede a senha que você definiu.' : ''} ${state.gift.isPrivate ? '<strong>Ele está privado:</strong> só você consegue abrir até desmarcar o modo privado e publicar de novo.' : ''}</p>
      <div class="share-box">
        <label>Link exclusivo</label>
        <div class="share-link-row">
          <input class="input" data-success-link readonly value="${escapeHtml(url)}">
          <button class="btn btn-sm btn-primary" type="button" data-copy-link>Copiar</button>
        </div>
        <div class="publish-qr"><canvas data-success-qr width="180" height="180"></canvas></div>
        <div class="publish-actions">
          <a class="btn btn-sm btn-soft" href="${state.gift.publicUrl}" target="_blank" rel="noopener">Abrir presente</a>
          <button class="btn btn-sm btn-ghost" type="button" data-share>Compartilhar</button>
          <button class="btn btn-sm btn-ghost" type="button" data-download-qr>Baixar QR Code</button>
        </div>
      </div>
      <p class="hint">Dica: abra o link em outro navegador ou no celular para viver a experiência como a pessoa que recebe.</p>
    </div>`;
  try {
    const qr = await api(`/api/gifts/${state.gift.id}/qr.json`);
    const canvas = q('[data-success-qr]');
    if (canvas) drawMatrix(canvas, qr.matrix);
  } catch {
    /* QR indisponível não impede o compartilhamento pelo link */
  }
}

init();
