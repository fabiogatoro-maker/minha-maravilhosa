/* Painel do usuário */
import { api, q, qa, escapeHtml, formatShortDate, toast, copyText } from './api.js';

const state = {
  user: null,
  gifts: [],
  templates: {},
  qr: null,
  deleteId: null,
};

const els = {
  name: q('[data-user-name]'),
  email: q('[data-account-email]'),
  list: q('[data-gifts-list]'),
  hint: q('[data-gifts-hint]'),
  statGifts: q('[data-stat-gifts]'),
  statPublished: q('[data-stat-published]'),
  statViews: q('[data-stat-views]'),
  qrModal: q('[data-qr-modal]'),
  qrCanvas: q('[data-qr-canvas]'),
  qrUrl: q('[data-qr-url]'),
  deleteModal: q('[data-delete-modal]'),
  deleteName: q('[data-delete-name]'),
  accountModal: q('[data-account-modal]'),
  accountForm: q('[data-account-form]'),
};

function openModal(modal) {
  if (!modal) return;
  modal.classList.add('is-open');
  document.body.style.overflow = 'hidden';
}

function closeModal(modal) {
  if (!modal) return;
  modal.classList.remove('is-open');
  document.body.style.overflow = '';
}

qa('[data-close-modal]').forEach((el) =>
  el.addEventListener('click', () => closeModal(el.closest('.modal')))
);
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') qa('.modal.is-open').forEach(closeModal);
});

function statusInfo(gift) {
  if (gift.status === 'published') return { label: 'Publicado', cls: 'is-published' };
  return { label: 'Rascunho', cls: 'is-draft' };
}

function giftTile(gift) {
  const status = statusInfo(gift);
  const cover = gift.media.find((m) => m.id === gift.coverMediaId && m.kind === 'image') ||
    gift.media.find((m) => m.kind === 'image');
  const templateName = state.templates[gift.template] || 'Presente';
  const title = gift.recipientName ? `Para ${gift.recipientName}` : 'Sem destinatário ainda';
  const url = gift.publicUrl ? `${location.origin}${gift.publicUrl}` : '';
  const actions = [];
  actions.push(`<a class="btn btn-sm btn-primary" href="/criar?gift=${gift.id}">Editar</a>`);
  if (gift.status === 'published') {
    actions.push(`<a class="btn btn-sm btn-ghost" href="${gift.publicUrl}" target="_blank" rel="noopener">Ver</a>`);
    actions.push(`<button class="btn btn-sm btn-ghost" type="button" data-action="copy" data-id="${gift.id}">Copiar link</button>`);
    actions.push(`<button class="btn btn-sm btn-ghost" type="button" data-action="qr" data-id="${gift.id}">QR Code</button>`);
  } else {
    actions.push(`<a class="btn btn-sm btn-ghost" href="/p/${gift.id}" target="_blank" rel="noopener">Prévia</a>`);
  }
  actions.push(`<button class="btn btn-sm btn-ghost" type="button" data-action="delete" data-id="${gift.id}">Excluir</button>`);

  const meta = [
    templateName,
    `${gift.media.length} mídia${gift.media.length === 1 ? '' : 's'}`,
    `editado em ${formatShortDate(gift.updatedAt)}`,
  ];
  const meta2 = [];
  if (gift.status === 'published') {
    meta2.push(`♥ ${gift.views} visualizaç${gift.views === 1 ? 'ão' : 'ões'}`);
    meta2.push('link permanente');
  }

  return `
    <article class="gift-tile" data-gift="${gift.id}">
      <div class="gift-tile-cover" ${cover ? `style="background-image:url('${cover.url}')"` : ''}>
        <span class="status-pill ${status.cls}">${status.label}</span>
      </div>
      <div class="gift-tile-body">
        <h3>${escapeHtml(title)}</h3>
        <div class="gift-tile-meta">${meta.map((m) => `<span>${escapeHtml(m)}</span>`).join('<span>·</span>')}</div>
        ${meta2.length ? `<div class="gift-tile-meta">${meta2.map((m) => `<span>${escapeHtml(m)}</span>`).join('<span>·</span>')}</div>` : ''}
        <div class="gift-tile-actions">${actions.join('')}</div>
      </div>
    </article>`;
}

function render() {
  const gifts = state.gifts;
  els.statGifts.textContent = String(gifts.length);
  els.statPublished.textContent = String(gifts.filter((g) => g.status === 'published').length);
  els.statViews.textContent = String(gifts.reduce((sum, g) => sum + (g.views || 0), 0));
  if (els.hint) els.hint.textContent = gifts.length ? `${gifts.length} presente${gifts.length === 1 ? '' : 's'}` : '';

  if (!gifts.length) {
    els.list.innerHTML = `
      <div class="dash-empty" style="grid-column:1/-1">
        <span class="empty-heart" aria-hidden="true">♡</span>
        <h3>Nenhum presente ainda.</h3>
        <p>Escolha um modelo, conte a história de vocês e entregue algo que fica. O primeiro passo é o mais bonito.</p>
        <a class="btn btn-primary" href="/criar">Criar meu primeiro presente</a>
      </div>`;
    return;
  }
  els.list.innerHTML = gifts.map(giftTile).join('');
}

async function drawQr(gift) {
  const data = await api(`/api/gifts/${gift.id}/qr.json`);
  state.qr = { url: data.url, matrix: data.matrix, slug: gift.slug };
  const quiet = 4;
  const modules = data.size + quiet * 2;
  const scale = Math.max(3, Math.floor(640 / modules));
  const canvas = els.qrCanvas;
  canvas.width = modules * scale;
  canvas.height = modules * scale;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#3b0d1c';
  for (let r = 0; r < data.size; r += 1) {
    for (let c = 0; c < data.size; c += 1) {
      if (data.matrix[r][c]) {
        ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
      }
    }
  }
  els.qrUrl.textContent = data.url;
}

els.list.addEventListener('click', async (event) => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const gift = state.gifts.find((g) => g.id === button.dataset.id);
  if (!gift) return;

  if (button.dataset.action === 'copy') {
    const url = `${location.origin}/g/${gift.slug}`;
    const ok = await copyText(url);
    toast(ok ? 'Link copiado.' : 'Não foi possível copiar.', ok ? undefined : 'error');
  }

  if (button.dataset.action === 'qr') {
    try {
      await drawQr(gift);
      openModal(els.qrModal);
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  if (button.dataset.action === 'delete') {
    state.deleteId = gift.id;
    els.deleteName.textContent = gift.recipientName ? `Para ${gift.recipientName}` : 'Este presente';
    openModal(els.deleteModal);
  }
});

q('[data-confirm-delete]')?.addEventListener('click', async (event) => {
  const button = event.currentTarget;
  if (!state.deleteId) return;
  button.disabled = true;
  try {
    await api(`/api/gifts/${state.deleteId}`, { method: 'DELETE' });
    state.gifts = state.gifts.filter((g) => g.id !== state.deleteId);
    state.deleteId = null;
    closeModal(els.deleteModal);
    render();
    toast('Presente excluído.');
  } catch (err) {
    toast(err.message, 'error');
  } finally {
    button.disabled = false;
  }
});

q('[data-qr-download]')?.addEventListener('click', () => {
  if (!state.qr) return;
  els.qrCanvas.toBlob((blob) => {
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `qrcode-entrelacos-${state.qr.slug}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }, 'image/png');
});

q('[data-qr-copy]')?.addEventListener('click', async () => {
  if (!state.qr) return;
  const ok = await copyText(state.qr.url);
  toast(ok ? 'Link copiado.' : 'Não foi possível copiar.', ok ? undefined : 'error');
});

q('[data-logout]')?.addEventListener('click', async () => {
  try {
    await api('/api/auth/logout', { method: 'POST' });
  } catch {
    /* segue para o início de qualquer forma */
  }
  location.href = '/';
});

q('[data-delete-account]')?.addEventListener('click', () => openModal(els.accountModal));

els.accountForm?.addEventListener('submit', async (event) => {
  event.preventDefault();
  const errorBox = q('.form-error', els.accountForm);
  errorBox?.classList.remove('is-visible');
  const password = new FormData(els.accountForm).get('password');
  const submit = q('button[type="submit"]', els.accountForm);
  submit.disabled = true;
  try {
    await api('/api/account', { method: 'DELETE', body: { password } });
    location.href = '/';
  } catch (err) {
    errorBox.textContent = err.message;
    errorBox.classList.add('is-visible');
    submit.disabled = false;
  }
});

async function init() {
  try {
    const [me, giftsData, catalog] = await Promise.all([
      api('/api/auth/me'),
      api('/api/gifts'),
      api('/api/catalog'),
    ]);
    if (!me.user) {
      location.href = '/entrar?next=/painel';
      return;
    }
    state.user = me.user;
    state.gifts = giftsData.gifts;
    for (const template of catalog.templates) state.templates[template.id] = template.name;
    els.name.textContent = me.user.name.split(' ')[0];
    els.email.textContent = me.user.email;
    render();
  } catch (err) {
    if (err.status === 401) {
      location.href = '/entrar?next=/painel';
      return;
    }
    toast(err.message || 'Não foi possível carregar seu painel.', 'error');
  }
}

init();
