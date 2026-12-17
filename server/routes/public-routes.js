'use strict';

const path = require('node:path');
const { db } = require('../db');
const { UPLOAD_DIR } = require('../config');
const { getSession, verifyPassword, grantGiftAccess } = require('../auth');
const {
  getGiftBySlug,
  mediaById,
  canAccessGift,
  canAccessMedia,
  publicGiftJson,
} = require('../gifts-service');
const {
  readJson,
  json,
  HttpError,
  parseCookies,
  setCookie,
  rateLimit,
  clientIp,
  serveFile,
} = require('../util');

function friendlyMeta(gift) {
  return {
    recipientName: gift.recipient_name,
    senderName: gift.sender_name,
    theme: gift.theme,
    template: gift.template,
    title: gift.title,
  };
}

function trackView(req, res, gift) {
  const cookieName = `gift_seen_${gift.id}`;
  if (parseCookies(req)[cookieName]) return false;
  db.prepare('UPDATE gifts SET views = views + 1 WHERE id = ?').run(gift.id);
  setCookie(res, cookieName, '1', { httpOnly: true, maxAge: 365 * 24 * 60 * 60 });
  return true;
}

module.exports = function registerPublicRoutes(router) {
  // Configurações públicas do site (contato e redes sociais via .env).
  router.get('/api/site', async (req, res) => {
    const { CONTACT } = require('../config');
    json(res, 200, {
      contactEmail: CONTACT.email || '',
      social: {
        instagram: CONTACT.instagram || '',
        tiktok: CONTACT.tiktok || '',
        pinterest: CONTACT.pinterest || '',
      },
    });
  });

  router.get('/api/gifts/public/:slug', async (req, res, params) => {
    const gift = getGiftBySlug(params.slug);
    if (!gift) throw new HttpError(404, 'Presente não encontrado.');
    const user = getSession(req);
    const access = canAccessGift(req, gift, user);

    if (!access.allowed) {
      if (access.passwordRequired) {
        json(res, 401, { passwordRequired: true, gift: friendlyMeta(gift) });
        return;
      }
      throw new HttpError(404, 'Presente não encontrado.');
    }

    if (!access.owner) {
      if (trackView(req, res, gift)) gift.views += 1;
    }
    json(res, 200, { gift: publicGiftJson(gift), owner: Boolean(access.owner) });
  });

  router.post('/api/gifts/public/:slug/unlock', async (req, res, params) => {
    if (!rateLimit(`unlock:${clientIp(req)}:${params.slug}`, 10, 10 * 60 * 1000)) {
      throw new HttpError(429, 'Muitas tentativas. Aguarde alguns minutos.');
    }
    const gift = getGiftBySlug(params.slug);
    if (!gift || gift.status !== 'published' || gift.is_private) {
      throw new HttpError(404, 'Presente não encontrado.');
    }
    if (!gift.password_hash) {
      json(res, 200, { gift: publicGiftJson(gift) });
      return;
    }
    const body = await readJson(req, 16 * 1024);
    if (!verifyPassword(String(body.password || ''), gift.password_hash)) {
      throw new HttpError(401, 'Senha incorreta. Tente novamente.');
    }
    grantGiftAccess(res, gift.id);
    json(res, 200, { gift: publicGiftJson(gift) });
  });

  // Arquivos enviados, com controle de acesso.
  router.get('/media/:id', async (req, res, params) => {
    const media = mediaById(params.id);
    if (!media) throw new HttpError(404, 'Mídia não encontrada.');
    const user = getSession(req);
    if (!canAccessMedia(req, media, user)) throw new HttpError(404, 'Mídia indisponível.');
    const file = path.join(UPLOAD_DIR, media.stored_name);
    const ok = serveFile(req, res, file, {
      contentType: media.mime,
      cache: 'private, max-age=3600',
    });
    if (!ok) throw new HttpError(404, 'Arquivo não encontrado.');
  });

  // QR Code público do link do presente.
  router.get('/api/gifts/public/:slug/qr.svg', async (req, res, params) => {
    const { BASE_URL } = require('../config');
    const gift = getGiftBySlug(params.slug);
    if (!gift || gift.status !== 'published') throw new HttpError(404, 'Presente não encontrado.');
    const { qrSvg } = require('../qr');
    res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'public, max-age=3600' });
    res.end(qrSvg(`${BASE_URL}/g/${gift.slug}`, { dark: '#3b0d1c' }));
  });
};
