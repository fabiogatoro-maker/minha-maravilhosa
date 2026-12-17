'use strict';

const { db } = require('../db');
const {
  hashPassword,
  verifyPassword,
  createSession,
  setSessionCookie,
  destroySession,
  publicUser,
} = require('../auth');
const {
  readJson,
  json,
  HttpError,
  normalizeEmail,
  isValidEmail,
  nowIso,
  randomId,
  rateLimit,
  clientIp,
} = require('../util');

const DUMMY_HASH = hashPassword('entrelacos-dummy-password');

module.exports = function registerAuthRoutes(router) {
  router.post('/api/auth/register', async (req, res) => {
    if (!rateLimit(`register:${clientIp(req)}`, 20, 60 * 60 * 1000)) {
      throw new HttpError(429, 'Muitas tentativas. Aguarde um pouco e tente novamente.');
    }
    const body = await readJson(req, 32 * 1024);
    const name = String(body.name || '').trim().slice(0, 80);
    const email = normalizeEmail(body.email);
    const password = String(body.password || '');

    if (name.length < 2) throw new HttpError(400, 'Informe seu nome completo.');
    if (!isValidEmail(email)) throw new HttpError(400, 'Informe um e-mail válido.');
    if (password.length < 8) throw new HttpError(400, 'A senha precisa ter pelo menos 8 caracteres.');
    if (password.length > 200) throw new HttpError(400, 'A senha é longa demais.');
    if (!body.acceptTerms) {
      throw new HttpError(400, 'É necessário aceitar os Termos de Uso e a Política de Privacidade.');
    }

    const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (exists) throw new HttpError(409, 'Já existe uma conta com este e-mail. Tente entrar.');

    const id = randomId(16);
    const now = nowIso();
    db.prepare(
      `INSERT INTO users (id, name, email, password_hash, accepted_terms_at, marketing_opt_in, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(id, name, email, hashPassword(password), now, body.marketing ? 1 : 0, now);

    const { token, expires } = createSession(id);
    setSessionCookie(res, token, expires);
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    json(res, 201, { user: publicUser(user) });
  });

  router.post('/api/auth/login', async (req, res) => {
    const body = await readJson(req, 32 * 1024);
    const email = normalizeEmail(body.email);
    const password = String(body.password || '');
    if (!rateLimit(`login:${clientIp(req)}:${email}`, 10, 15 * 60 * 1000)) {
      throw new HttpError(429, 'Muitas tentativas de entrada. Aguarde 15 minutos.');
    }

    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    const valid = verifyPassword(password, user ? user.password_hash : DUMMY_HASH);
    if (!user || !valid) throw new HttpError(401, 'E-mail ou senha incorretos.');

    const { token, expires } = createSession(user.id);
    setSessionCookie(res, token, expires);
    json(res, 200, { user: publicUser(user) });
  });

  router.post('/api/auth/logout', async (req, res) => {
    destroySession(req, res);
    json(res, 200, { ok: true });
  });

  router.get('/api/auth/me', async (req, res) => {
    const { getSession } = require('../auth');
    json(res, 200, { user: publicUser(getSession(req)) });
  });
};
