'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { db } = require('../db');
const { UPLOAD_DIR, UPLOAD_LIMITS, BASE_URL, LIMITS } = require('../config');
const { requireUser, hashPassword } = require('../auth');
const {
  TEMPLATE_IDS,
  THEMES,
  MELODIES,
  newGiftId,
  uniqueSlug,
  getOwnedGift,
  giftMedia,
  mediaById,
  sanitizeContent,
  validateForPublish,
  publishGift,
  deleteGift,
  ownerGiftJson,
  mediaUrl,
  nowIso,
} = require('../gifts-service');
const {
  readJson,
  json,
  HttpError,
  randomId,
  parseJson,
} = require('../util');
const { parseMultipart, sniffKind } = require('../multipart');
const { qrMatrix, qrSvg } = require('../qr');

const EXT_BY_MIME = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/gif': '.gif',
  'image/webp': '.webp',
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'audio/mpeg': '.mp3',
  'audio/wav': '.wav',
  'audio/ogg': '.ogg',
  'audio/mp4': '.m4a',
};

function normalizeMime(value) {
  return String(value || '').split(';')[0].trim().toLowerCase();
}

function kindForMime(mime, filename) {
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('video/')) return 'video';
  if (mime.startsWith('audio/')) return 'audio';
  const ext = path.extname(filename || '').toLowerCase();
  if (['.jpg', '.jpeg', '.png', '.gif', '.webp'].includes(ext)) return 'image';
  if (['.mp4', '.webm', '.mov'].includes(ext)) return 'video';
  if (['.mp3', '.wav', '.ogg', '.m4a'].includes(ext)) return 'audio';
  return null;
}

function magicMatches(buffer, kind, mime, filename) {
  const sniffed = sniffKind(buffer);
  if (!sniffed) return false;
  if (kind === 'image') return sniffed.startsWith('image/');
  if (kind === 'video') return sniffed.startsWith('video/');
  if (kind === 'audio') {
    if (sniffed.startsWith('audio/')) return true;
    if (sniffed === 'video/mp4' || sniffed === 'video/webm') return mime.startsWith('audio/');
    return false;
  }
  return false;
}

function friendlyGiftMeta(gift) {
  return {
    recipientName: gift.recipient_name,
    senderName: gift.sender_name,
    theme: gift.theme,
    template: gift.template,
    title: gift.title,
  };
}

module.exports = function registerGiftRoutes(router) {
  // Cria um rascunho
  router.post('/api/gifts', async (req, res) => {
    const user = requireUser(req, res);
    if (!user) return;
    const body = await readJson(req, 16 * 1024);
    const template = TEMPLATE_IDS.has(body.template) ? body.template : 'nossa-historia';
    const id = newGiftId();
    const now = nowIso();
    db.prepare(
      `INSERT INTO gifts (id, user_id, slug, template, status, theme, melody, content_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'draft', 'rosa', 'serenata', '{}', ?, ?)`
    ).run(id, user.id, uniqueSlug(), template, now, now);
    const gift = getOwnedGift(id, user.id);
    json(res, 201, { gift: ownerGiftJson(gift) });
  });

  // Lista os presentes do usuário
  router.get('/api/gifts', async (req, res) => {
    const user = requireUser(req, res);
    if (!user) return;
    const rows = db
      .prepare('SELECT * FROM gifts WHERE user_id = ? ORDER BY updated_at DESC')
      .all(user.id);
    const gifts = rows.map((gift) => {
      const media = giftMedia(gift.id);
      return {
        ...ownerGiftJson(gift, media),
        mediaCount: media.length,
      };
    });
    json(res, 200, { gifts });
  });

  // Detalhe de um presente (dono)
  router.get('/api/gifts/:id', async (req, res, params) => {
    const user = requireUser(req, res);
    if (!user) return;
    const gift = getOwnedGift(params.id, user.id);
    if (!gift) throw new HttpError(404, 'Presente não encontrado.');
    json(res, 200, { gift: ownerGiftJson(gift) });
  });

  // Atualização incremental (autosave do editor)
  router.patch('/api/gifts/:id', async (req, res, params) => {
    const user = requireUser(req, res);
    if (!user) return;
    const gift = getOwnedGift(params.id, user.id);
    if (!gift) throw new HttpError(404, 'Presente não encontrado.');
    const body = await readJson(req, 256 * 1024);
    const sets = [];
    const values = [];

    if ('template' in body) {
      if (!TEMPLATE_IDS.has(body.template)) throw new HttpError(400, 'Modelo inválido.');
      sets.push('template = ?');
      values.push(body.template);
    }
    if ('title' in body) {
      sets.push('title = ?');
      values.push(String(body.title || '').slice(0, 120));
    }
    if ('senderName' in body) {
      sets.push('sender_name = ?');
      values.push(String(body.senderName || '').slice(0, 80));
    }
    if ('recipientName' in body) {
      sets.push('recipient_name = ?');
      values.push(String(body.recipientName || '').slice(0, 80));
    }
    if ('openingMessage' in body) {
      sets.push('opening_message = ?');
      values.push(String(body.openingMessage || '').slice(0, 500));
    }
    if ('relationshipStart' in body) {
      const value = body.relationshipStart;
      if (!value) {
        sets.push('relationship_start = NULL');
      } else {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value))) {
          throw new HttpError(400, 'Data inválida. Use o formato AAAA-MM-DD.');
        }
        sets.push('relationship_start = ?');
        values.push(String(value));
      }
    }
    if ('theme' in body) {
      if (!THEMES.includes(body.theme)) throw new HttpError(400, 'Tema inválido.');
      sets.push('theme = ?');
      values.push(body.theme);
    }
    if ('melody' in body) {
      if (!MELODIES.includes(body.melody)) throw new HttpError(400, 'Música inválida.');
      sets.push('melody = ?');
      values.push(body.melody);
    }
    if ('animation' in body) {
      if (!['suave', 'romantica', 'intensa'].includes(body.animation)) {
        throw new HttpError(400, 'Animação inválida.');
      }
      sets.push('animation = ?');
      values.push(body.animation);
    }
    if ('coverMediaId' in body) {
      const id = body.coverMediaId || null;
      if (id) {
        const media = mediaById(id);
        if (!media || media.gift_id !== gift.id) throw new HttpError(400, 'Foto de capa inválida.');
      }
      sets.push('cover_media_id = ?');
      values.push(id);
    }
    if ('musicMediaId' in body) {
      const id = body.musicMediaId || null;
      if (id) {
        const media = mediaById(id);
        if (!media || media.gift_id !== gift.id || media.kind !== 'audio') {
          throw new HttpError(400, 'Música inválida.');
        }
      }
      sets.push('music_media_id = ?');
      values.push(id);
    }
    if ('content' in body) {
      sets.push('content_json = ?');
      values.push(JSON.stringify(sanitizeContent(body.content)));
    }
    if ('isPrivate' in body) {
      sets.push('is_private = ?');
      values.push(body.isPrivate ? 1 : 0);
    }

    if (!sets.length) {
      json(res, 200, { gift: ownerGiftJson(gift) });
      return;
    }
    sets.push('updated_at = ?');
    values.push(nowIso());
    values.push(gift.id);
    db.prepare(`UPDATE gifts SET ${sets.join(', ')} WHERE id = ?`).run(...values);
    json(res, 200, { gift: ownerGiftJson(getOwnedGift(gift.id, user.id)) });
  });

  // Exclui presente e arquivos
  router.delete('/api/gifts/:id', async (req, res, params) => {
    const user = requireUser(req, res);
    if (!user) return;
    const gift = getOwnedGift(params.id, user.id);
    if (!gift) throw new HttpError(404, 'Presente não encontrado.');
    deleteGift(gift);
    json(res, 200, { ok: true });
  });

  // Upload de mídia (foto, vídeo ou áudio)
  router.post('/api/gifts/:id/media', async (req, res, params) => {
    const user = requireUser(req, res);
    if (!user) return;
    const gift = getOwnedGift(params.id, user.id);
    if (!gift) throw new HttpError(404, 'Presente não encontrado.');
    const contentType = req.headers['content-type'] || '';
    if (!contentType.toLowerCase().startsWith('multipart/form-data')) {
      throw new HttpError(400, 'Envie o arquivo como multipart/form-data.');
    }
    const limit = Math.max(...Object.values(UPLOAD_LIMITS)) + 2 * 1024 * 1024;
    const chunks = [];
    let size = 0;
    await new Promise((resolve, reject) => {
      req.on('data', (chunk) => {
        size += chunk.length;
        if (size > limit) {
          reject(new HttpError(413, 'Arquivo grande demais.'));
          req.destroy();
          return;
        }
        chunks.push(chunk);
      });
      req.on('end', resolve);
      req.on('error', reject);
    });
    const { files } = parseMultipart(Buffer.concat(chunks), contentType);
    const file = files.find((f) => f.field === 'file') || files[0];
    if (!file || !file.data.length) throw new HttpError(400, 'Nenhum arquivo recebido.');

    const mime = normalizeMime(file.contentType);
    const kind = kindForMime(mime, file.filename);
    if (!kind) throw new HttpError(400, 'Formato não suportado. Envie fotos, vídeos ou áudios.');
    if (!magicMatches(file.data, kind, mime, file.filename)) {
      throw new HttpError(400, 'O arquivo não parece ser uma mídia válida.');
    }
    const maxSize = UPLOAD_LIMITS[kind];
    if (file.data.length > maxSize) {
      throw new HttpError(413, `Arquivo maior que o limite de ${Math.round(maxSize / (1024 * 1024))} MB.`);
    }
    const existing = giftMedia(gift.id);
    if (existing.length >= LIMITS.maxMediaPerGift) {
      throw new HttpError(400, `Limite de ${LIMITS.maxMediaPerGift} mídias por presente atingido.`);
    }
    const total = existing.reduce((sum, m) => sum + m.size, 0) + file.data.length;
    if (total > LIMITS.maxTotalBytesPerGift) {
      throw new HttpError(
        413,
        `O presente atingiu o limite total de armazenamento (${Math.round(LIMITS.maxTotalBytesPerGift / (1024 * 1024))} MB).`
      );
    }

    const storedMime =
      mime.startsWith(`${kind}/`) || (kind === 'audio' && mime === 'audio/mp4')
        ? mime
        : kind === 'audio'
          ? 'audio/mpeg'
          : kind === 'image'
            ? 'image/jpeg'
            : 'video/mp4';
    const ext = EXT_BY_MIME[storedMime] || path.extname(file.filename).toLowerCase() || '.bin';
    const mediaId = randomId(16);
    const storedName = `${mediaId}${ext}`;
    fs.writeFileSync(path.join(UPLOAD_DIR, storedName), file.data);

    const now = nowIso();
    db.prepare(
      `INSERT INTO media (id, gift_id, user_id, kind, mime, original_name, stored_name, size, caption, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, '', ?)`
    ).run(mediaId, gift.id, user.id, kind, storedMime, file.filename.slice(0, 180), storedName, file.data.length, now);
    db.prepare('UPDATE gifts SET updated_at = ? WHERE id = ?').run(now, gift.id);

    json(res, 201, {
      media: {
        id: mediaId,
        kind,
        mime: storedMime,
        originalName: file.filename,
        size: file.data.length,
        url: mediaUrl(mediaId),
      },
    });
  });

  // Remove mídia
  router.delete('/api/gifts/:id/media/:mediaId', async (req, res, params) => {
    const user = requireUser(req, res);
    if (!user) return;
    const gift = getOwnedGift(params.id, user.id);
    if (!gift) throw new HttpError(404, 'Presente não encontrado.');
    const media = mediaById(params.mediaId);
    if (!media || media.gift_id !== gift.id) throw new HttpError(404, 'Mídia não encontrada.');
    try {
      fs.unlinkSync(path.join(UPLOAD_DIR, media.stored_name));
    } catch {
      /* já removida */
    }
    db.prepare('DELETE FROM media WHERE id = ?').run(media.id);

    const content = parseJson(gift.content_json, {});
    if (Array.isArray(content.photos)) content.photos = content.photos.filter((p) => p.mediaId !== media.id);
    if (Array.isArray(content.story)) {
      content.story = content.story.map((s) => (s.mediaId === media.id ? { ...s, mediaId: null } : s));
    }
    if (Array.isArray(content.boxItems)) {
      content.boxItems = content.boxItems.map((b) => (b.mediaId === media.id ? { ...b, mediaId: null } : b));
    }
    db.prepare(
      `UPDATE gifts SET content_json = ?,
         cover_media_id = CASE WHEN cover_media_id = ? THEN NULL ELSE cover_media_id END,
         music_media_id = CASE WHEN music_media_id = ? THEN NULL ELSE music_media_id END,
         updated_at = ?
       WHERE id = ?`
    ).run(JSON.stringify(content), media.id, media.id, nowIso(), gift.id);
    json(res, 200, { ok: true });
  });

  // Publica o presente (gratuito e permanente)
  router.post('/api/gifts/:id/publish', async (req, res, params) => {
    const user = requireUser(req, res);
    if (!user) return;
    let gift = getOwnedGift(params.id, user.id);
    if (!gift) throw new HttpError(404, 'Presente não encontrado.');
    const body = await readJson(req, 32 * 1024);

    if ('isPrivate' in body) {
      db.prepare('UPDATE gifts SET is_private = ? WHERE id = ?').run(body.isPrivate ? 1 : 0, gift.id);
    }
    if ('password' in body) {
      const password = String(body.password || '');
      if (password && (password.length < 4 || password.length > 100)) {
        throw new HttpError(400, 'A senha do presente deve ter entre 4 e 100 caracteres.');
      }
      db.prepare('UPDATE gifts SET password_hash = ? WHERE id = ?').run(
        password ? hashPassword(password) : null,
        gift.id
      );
    }
    gift = getOwnedGift(gift.id, user.id);

    const content = parseJson(gift.content_json, {});
    const mediaCount = giftMedia(gift.id).length;
    const errors = validateForPublish(gift, content, mediaCount);
    if (errors.length) throw new HttpError(400, errors[0], { errors });

    const published = publishGift(gift);
    json(res, 200, {
      gift: ownerGiftJson(published),
      url: `${BASE_URL}/g/${published.slug}`,
    });
  });

  // QR Code (matriz para renderizar no canvas e SVG pronto)
  router.get('/api/gifts/:id/qr.json', async (req, res, params) => {
    const user = requireUser(req, res);
    if (!user) return;
    const gift = getOwnedGift(params.id, user.id);
    if (!gift) throw new HttpError(404, 'Presente não encontrado.');
    if (gift.status !== 'published') {
      throw new HttpError(400, 'Publique o presente antes de gerar o QR Code.');
    }
    const url = `${BASE_URL}/g/${gift.slug}`;
    const matrix = qrMatrix(url, 'M');
    json(res, 200, { url, size: matrix.length, matrix });
  });

  router.get('/api/gifts/:id/qr.svg', async (req, res, params) => {
    const user = requireUser(req, res);
    if (!user) return;
    const gift = getOwnedGift(params.id, user.id);
    if (!gift) throw new HttpError(404, 'Presente não encontrado.');
    if (gift.status !== 'published') {
      throw new HttpError(400, 'Publique o presente antes de gerar o QR Code.');
    }
    const svg = qrSvg(`${BASE_URL}/g/${gift.slug}`, { dark: '#3b0d1c' });
    res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'no-store' });
    res.end(svg);
  });

  // Catálogo de modelos e limites (todos os recursos são gratuitos)
  router.get('/api/catalog', async (req, res) => {
    json(res, 200, {
      templates: require('../gifts-service').TEMPLATES,
      limits: { maxMedia: LIMITS.maxMediaPerGift },
    });
  });
};
