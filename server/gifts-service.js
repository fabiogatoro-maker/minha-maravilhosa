'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { db } = require('./db');
const { UPLOAD_DIR, LIMITS } = require('./config');
const { slug, nowIso, parseJson } = require('./util');
const { hasGiftAccess } = require('./auth');

const TEMPLATES = [
  {
    id: 'nossa-historia',
    name: 'Nossa História',
    tagline: 'Um álbum vivo do relacionamento',
    description:
      'Linha do tempo interativa com fotos, datas marcantes e textos que contam a história de vocês do jeito que ela aconteceu.',
    features: ['Linha do tempo', 'Fotos com legendas', 'Música de fundo', 'Transições suaves'],
    accent: '#b4495f',
  },
  {
    id: 'retrospectiva',
    name: 'Retrospectiva do Amor',
    tagline: 'Um filme em formato de stories',
    description:
      'Uma sequência de cenas em tela cheia, com textos animados, datas importantes e contador de tempo juntos no final.',
    features: ['Cenas em sequência', 'Textos animados', 'Contador ao vivo', 'Ritmo de stories'],
    accent: '#8e2c46',
  },
  {
    id: 'carta',
    name: 'Carta de Amor',
    tagline: 'O envelope mais bonito da internet',
    description:
      'Um envelope lacrado que se abre em cena, revelando uma carta escrita por você, fotos como polaroides e corações ao redor.',
    features: ['Envelope animado', 'Carta com efeito', 'Polaroides', 'Chuva de corações'],
    accent: '#a63b55',
  },
  {
    id: 'nosso-tempo',
    name: 'Nosso Tempo',
    tagline: 'Cada segundo da história de vocês',
    description:
      'Anos, meses, dias, horas, minutos e segundos juntos, atualizando ao vivo, com fotos e marcos do relacionamento.',
    features: ['Contador ao vivo', 'Marcos do casal', 'Mosaico de fotos', 'Mensagem especial'],
    accent: '#7c2d44',
  },
  {
    id: 'caixa',
    name: 'Caixa de Memórias',
    tagline: 'Uma caixa que guarda surpresas',
    description:
      'Uma caixa digital que se abre em memórias: fotos, vídeos, cartinhas e pequenas surpresas guardadas para serem descobertas uma a uma.',
    features: ['Caixa interativa', 'Fotos e vídeos', 'Cartas escondidas', 'Surpresas ao clicar'],
    accent: '#9c3a53',
  },
  {
    id: 'pedido',
    name: 'Pedido Especial',
    tagline: 'Para perguntas que mudam tudo',
    description:
      'Uma experiência em cenas para pedidos de namoro, casamento, aniversário, desculpas ou qualquer surpresa que mereça um "sim".',
    features: ['Cenas guiadas', 'Pergunta interativa', 'Celebração com confete', 'Mensagem do sim'],
    accent: '#7a1f38',
  },
];

const TEMPLATE_IDS = new Set(TEMPLATES.map((t) => t.id));
const THEMES = ['rosa', 'vinho', 'noite', 'jardim'];
const MELODIES = ['serenata', 'eterno', 'luar', 'doce', 'upload'];
const BOX_ITEM_TYPES = ['foto', 'video', 'carta', 'surpresa'];
const QUESTION_KINDS = ['namoro', 'casamento', 'aniversario', 'desculpas', 'surpresa'];

function templateById(id) {
  return TEMPLATES.find((t) => t.id === id) || null;
}

function newGiftId() {
  return require('node:crypto').randomBytes(16).toString('hex');
}

function uniqueSlug() {
  for (let i = 0; i < 8; i += 1) {
    const candidate = slug(14);
    const exists = db.prepare('SELECT 1 FROM gifts WHERE slug = ?').get(candidate);
    if (!exists) return candidate;
  }
  return slug(20);
}

function getOwnedGift(id, userId) {
  return db.prepare('SELECT * FROM gifts WHERE id = ? AND user_id = ?').get(id, userId);
}

function getGiftBySlug(slugValue) {
  return db.prepare('SELECT * FROM gifts WHERE slug = ?').get(slugValue);
}

function getGiftById(id) {
  return db.prepare('SELECT * FROM gifts WHERE id = ?').get(id);
}

function giftMedia(giftId) {
  return db
    .prepare('SELECT * FROM media WHERE gift_id = ? ORDER BY created_at ASC')
    .all(giftId);
}

function mediaById(id) {
  return db.prepare('SELECT * FROM media WHERE id = ?').get(id);
}

function mediaUrl(id) {
  return `/media/${id}`;
}

function sanitizeText(value, max) {
  return String(value ?? '').slice(0, max);
}

function sanitizeMediaId(value) {
  const id = String(value ?? '');
  return /^[a-f0-9]{32}$/.test(id) ? id : null;
}

function sanitizeContent(input) {
  const raw = input && typeof input === 'object' ? input : {};
  const out = {};

  if (Array.isArray(raw.story)) {
    out.story = raw.story.slice(0, 30).map((item) => ({
      date: sanitizeText(item?.date, 10),
      title: sanitizeText(item?.title, 120),
      text: sanitizeText(item?.text, 1200),
      mediaId: sanitizeMediaId(item?.mediaId),
    }));
  }

  if (Array.isArray(raw.photos)) {
    out.photos = raw.photos.slice(0, 40).map((item) => ({
      mediaId: sanitizeMediaId(item?.mediaId),
      caption: sanitizeText(item?.caption, 180),
    }));
  }

  if (raw.letter !== undefined) out.letter = sanitizeText(raw.letter, 12000);
  if (raw.closing !== undefined) out.closing = sanitizeText(raw.closing, 2000);
  if (raw.timeMessage !== undefined) out.timeMessage = sanitizeText(raw.timeMessage, 2000);
  if (raw.introLine !== undefined) out.introLine = sanitizeText(raw.introLine, 300);

  if (Array.isArray(raw.milestones)) {
    out.milestones = raw.milestones.slice(0, 20).map((item) => ({
      label: sanitizeText(item?.label, 80),
      date: sanitizeText(item?.date, 10),
      text: sanitizeText(item?.text, 400),
    }));
  }

  if (Array.isArray(raw.boxItems)) {
    out.boxItems = raw.boxItems.slice(0, 24).map((item) => ({
      type: BOX_ITEM_TYPES.includes(item?.type) ? item.type : 'surpresa',
      title: sanitizeText(item?.title, 120),
      text: sanitizeText(item?.text, 2000),
      mediaId: sanitizeMediaId(item?.mediaId),
      emoji: sanitizeText(item?.emoji, 8),
    }));
  }

  if (raw.question && typeof raw.question === 'object') {
    out.question = {
      kind: QUESTION_KINDS.includes(raw.question.kind) ? raw.question.kind : 'surpresa',
      text: sanitizeText(raw.question.text, 300),
      yesMessage: sanitizeText(raw.question.yesMessage, 2000),
      noMessage: sanitizeText(raw.question.noMessage, 500),
    };
  }

  if (raw.celebration !== undefined) out.celebration = sanitizeText(raw.celebration, 400);
  return out;
}

function hasContent(gift, content, mediaCount) {
  if (mediaCount > 0) return true;
  if ((content.story || []).some((s) => s.title || s.text)) return true;
  if (content.letter && content.letter.trim()) return true;
  if ((content.boxItems || []).length) return true;
  if (content.question && content.question.text) return true;
  if (content.timeMessage && content.timeMessage.trim()) return true;
  return false;
}

function validateForPublish(gift, content, mediaCount) {
  const errors = [];
  if (!TEMPLATE_IDS.has(gift.template)) errors.push('Escolha um modelo de presente válido.');
  if (!gift.recipient_name.trim()) errors.push('Informe o nome de quem vai receber.');
  if (!gift.sender_name.trim()) errors.push('Informe o seu nome.');
  if (!gift.opening_message.trim()) errors.push('Escreva a mensagem de abertura.');
  if (!hasContent(gift, content, mediaCount)) {
    errors.push('Adicione pelo menos uma foto, memória, carta ou mensagem ao presente.');
  }
  if (gift.relationship_start) {
    const date = new Date(`${gift.relationship_start}T12:00:00`);
    if (Number.isNaN(date.getTime())) errors.push('A data especial é inválida.');
    else if (date.getTime() > Date.now() + 24 * 60 * 60 * 1000) {
      errors.push('A data especial não pode estar no futuro.');
    }
  }
  if (mediaCount > LIMITS.maxMediaPerGift) {
    errors.push(
      `Cada presente permite até ${LIMITS.maxMediaPerGift} fotos/vídeos/áudios. Remova ${mediaCount - LIMITS.maxMediaPerGift} para publicar.`
    );
  }
  return errors;
}

function publishGift(gift) {
  const now = nowIso();
  db.prepare(
    `UPDATE gifts SET status = 'published', published_at = ?, updated_at = ? WHERE id = ?`
  ).run(now, now, gift.id);
  return getGiftById(gift.id);
}

function deleteFilesForGift(giftId) {
  const files = db.prepare('SELECT stored_name FROM media WHERE gift_id = ?').all(giftId);
  for (const file of files) {
    try {
      fs.unlinkSync(path.join(UPLOAD_DIR, file.stored_name));
    } catch {
      /* arquivo já removido */
    }
  }
}

function deleteGift(gift) {
  deleteFilesForGift(gift.id);
  db.prepare('DELETE FROM gifts WHERE id = ?').run(gift.id);
}

function deleteUserAccount(userId) {
  const gifts = db.prepare('SELECT id FROM gifts WHERE user_id = ?').all(userId);
  for (const gift of gifts) deleteFilesForGift(gift.id);
  db.prepare('DELETE FROM users WHERE id = ?').run(userId);
}

function canAccessGift(req, gift, user) {
  if (user && gift.user_id === user.id) return { allowed: true, owner: true };
  if (gift.status !== 'published') return { allowed: false, status: 404 };
  if (gift.is_private) return { allowed: false, status: 404 };
  if (gift.password_hash && !hasGiftAccess(req, gift.id)) {
    return { allowed: false, status: 401, passwordRequired: true };
  }
  return { allowed: true, owner: false };
}

function canAccessMedia(req, media, user) {
  const gift = getGiftById(media.gift_id);
  if (!gift) return false;
  const access = canAccessGift(req, gift, user);
  return access.allowed;
}

function ownerGiftJson(gift, mediaRows = giftMedia(gift.id)) {
  return {
    id: gift.id,
    slug: gift.slug,
    template: gift.template,
    status: gift.status,
    title: gift.title,
    senderName: gift.sender_name,
    recipientName: gift.recipient_name,
    openingMessage: gift.opening_message,
    relationshipStart: gift.relationship_start,
    theme: gift.theme,
    melody: gift.melody,
    animation: gift.animation || 'suave',
    coverMediaId: gift.cover_media_id,
    musicMediaId: gift.music_media_id,
    content: parseJson(gift.content_json, {}),
    hasPassword: Boolean(gift.password_hash),
    isPrivate: Boolean(gift.is_private),
    views: gift.views,
    createdAt: gift.created_at,
    updatedAt: gift.updated_at,
    publishedAt: gift.published_at,
    previewUrl: `/p/${gift.id}`,
    publicUrl: gift.status === 'published' ? `/g/${gift.slug}` : null,
    media: mediaRows.map((m) => ({
      id: m.id,
      kind: m.kind,
      mime: m.mime,
      originalName: m.original_name,
      size: m.size,
      caption: m.caption,
      url: mediaUrl(m.id),
      createdAt: m.created_at,
    })),
  };
}

function publicGiftJson(gift) {
  const mediaRows = giftMedia(gift.id);
  const content = parseJson(gift.content_json, {});
  const allowed = new Set(mediaRows.map((m) => m.id));
  const media = mediaRows.map((m) => ({
    id: m.id,
    kind: m.kind,
    caption: m.caption,
    url: mediaUrl(m.id),
  }));
  // Remove referências a mídias que não pertencem a este presente.
  for (const key of ['photos']) {
    if (Array.isArray(content[key])) {
      content[key] = content[key].filter((p) => !p.mediaId || allowed.has(p.mediaId));
    }
  }
  if (Array.isArray(content.story)) {
    content.story = content.story.map((s) => ({ ...s, mediaId: s.mediaId && allowed.has(s.mediaId) ? s.mediaId : null }));
  }
  if (Array.isArray(content.boxItems)) {
    content.boxItems = content.boxItems.map((b) => ({ ...b, mediaId: b.mediaId && allowed.has(b.mediaId) ? b.mediaId : null }));
  }
  return {
    slug: gift.slug,
    template: gift.template,
    title: gift.title,
    senderName: gift.sender_name,
    recipientName: gift.recipient_name,
    openingMessage: gift.opening_message,
    relationshipStart: gift.relationship_start,
    theme: gift.theme,
    melody: gift.melody,
    animation: gift.animation || 'suave',
    coverMediaId: gift.cover_media_id,
    musicMediaId: gift.music_media_id,
    content,
    publishedAt: gift.published_at,
    media,
    views: gift.views,
  };
}

module.exports = {
  TEMPLATES,
  TEMPLATE_IDS,
  THEMES,
  MELODIES,
  BOX_ITEM_TYPES,
  QUESTION_KINDS,
  templateById,
  newGiftId,
  uniqueSlug,
  getOwnedGift,
  getGiftBySlug,
  getGiftById,
  giftMedia,
  mediaById,
  mediaUrl,
  sanitizeContent,
  hasContent,
  validateForPublish,
  publishGift,
  deleteGift,
  deleteUserAccount,
  deleteFilesForGift,
  canAccessGift,
  canAccessMedia,
  ownerGiftJson,
  publicGiftJson,
  nowIso,
};
