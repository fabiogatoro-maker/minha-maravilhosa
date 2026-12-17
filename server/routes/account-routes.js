'use strict';

const { db } = require('../db');
const { requireUser, verifyPassword, destroySession, publicUser } = require('../auth');
const { deleteUserAccount, ownerGiftJson, nowIso } = require('../gifts-service');
const {
  readJson,
  json,
  HttpError,
  rateLimit,
  clientIp,
  randomId,
  isValidEmail,
  normalizeEmail,
} = require('../util');

module.exports = function registerAccountRoutes(router) {
  // Exportação completa dos dados pessoais (LGPD).
  router.get('/api/account/export', async (req, res) => {
    const user = requireUser(req, res);
    if (!user) return;
    const gifts = db.prepare('SELECT * FROM gifts WHERE user_id = ? ORDER BY created_at').all(user.id);
    const data = {
      exportedAt: nowIso(),
      account: publicUser(user),
      gifts: gifts.map((gift) => ownerGiftJson(gift)),
    };
    const body = JSON.stringify(data, null, 2);
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': 'attachment; filename="entrelacos-meus-dados.json"',
      'Cache-Control': 'no-store',
      'Content-Length': Buffer.byteLength(body),
    });
    res.end(body);
  });

  // Exclusão definitiva da conta, dos presentes e dos arquivos enviados.
  router.delete('/api/account', async (req, res) => {
    const user = requireUser(req, res);
    if (!user) return;
    const body = await readJson(req, 16 * 1024);
    const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(user.id);
    if (!row || !verifyPassword(String(body.password || ''), row.password_hash)) {
      throw new HttpError(403, 'Senha incorreta. A conta não foi excluída.');
    }
    deleteUserAccount(user.id);
    destroySession(req, res);
    json(res, 200, { ok: true, message: 'Sua conta e todos os presentes foram excluídos.' });
  });

  // Formulário de contato do site.
  router.post('/api/contact', async (req, res) => {
    if (!rateLimit(`contact:${clientIp(req)}`, 5, 60 * 60 * 1000)) {
      throw new HttpError(429, 'Muitas mensagens enviadas. Tente novamente mais tarde.');
    }
    const body = await readJson(req, 32 * 1024);
    if (body.website) return json(res, 200, { ok: true }); // honeypot
    const name = String(body.name || '').trim().slice(0, 120);
    const email = normalizeEmail(body.email);
    const message = String(body.message || '').trim().slice(0, 4000);
    if (name.length < 2) throw new HttpError(400, 'Informe seu nome.');
    if (!isValidEmail(email)) throw new HttpError(400, 'Informe um e-mail válido.');
    if (message.length < 10) throw new HttpError(400, 'Escreva uma mensagem com pelo menos 10 caracteres.');
    db.prepare(
      'INSERT INTO contact_messages (id, name, email, message, created_at) VALUES (?, ?, ?, ?, ?)'
    ).run(randomId(12), name, email, message, nowIso());
    json(res, 200, { ok: true });
  });
};
