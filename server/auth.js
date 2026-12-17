'use strict';

const crypto = require('node:crypto');
const { db } = require('./db');
const { IS_PROD } = require('./config');
const { parseCookies, setCookie, clearCookie, hmac, safeEqual, nowIso } = require('./util');

const SESSION_COOKIE = 'entrelacos_session';
const SESSION_DAYS = 30;
const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 };

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, SCRYPT.keylen, {
    N: SCRYPT.N,
    r: SCRYPT.r,
    p: SCRYPT.p,
    maxmem: 128 * 1024 * 1024,
  }).toString('hex');
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt}$${hash}`;
}

function verifyPassword(password, stored) {
  try {
    const [scheme, N, r, p, salt, hash] = String(stored).split('$');
    if (scheme !== 'scrypt' || !salt || !hash) return false;
    const candidate = crypto.scryptSync(String(password), salt, Buffer.from(hash, 'hex').length, {
      N: Number(N),
      r: Number(r),
      p: Number(p),
      maxmem: 128 * 1024 * 1024,
    });
    return crypto.timingSafeEqual(candidate, Buffer.from(hash, 'hex'));
  } catch {
    return false;
  }
}

function tokenHash(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function createSession(userId) {
  const token = crypto.randomBytes(32).toString('base64url');
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  db.prepare(
    'INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)'
  ).run(tokenHash(token), userId, now.toISOString(), expires.toISOString());
  return { token, expires };
}

function sessionCookie(token, expires) {
  return {
    name: SESSION_COOKIE,
    value: token,
    options: {
      httpOnly: true,
      sameSite: 'Lax',
      secure: IS_PROD,
      expires,
      maxAge: SESSION_DAYS * 24 * 60 * 60,
    },
  };
}

function setSessionCookie(res, token, expires) {
  setCookie(res, SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'Lax',
    secure: IS_PROD,
    expires,
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

function getSession(req) {
  const cookies = parseCookies(req);
  const token = cookies[SESSION_COOKIE];
  if (!token) return null;
  const row = db
    .prepare(
      `SELECT u.id, u.name, u.email, u.created_at, u.accepted_terms_at, s.expires_at
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`
    )
    .get(tokenHash(token), nowIso());
  if (!row) return null;
  return row;
}

function requireUser(req, res) {
  const user = getSession(req);
  if (!user) {
    require('./util').sendError(res, 401, 'Você precisa entrar na sua conta.');
    return null;
  }
  return user;
}

function destroySession(req, res) {
  const cookies = parseCookies(req);
  const token = cookies[SESSION_COOKIE];
  if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash(token));
  clearCookie(res, SESSION_COOKIE, { sameSite: 'Lax', secure: IS_PROD });
}

function publicUser(user) {
  if (!user) return null;
  return { id: user.id, name: user.name, email: user.email, createdAt: user.created_at };
}

const GIFT_ACCESS_DAYS = 7;

function giftAccessToken(giftId) {
  const exp = Date.now() + GIFT_ACCESS_DAYS * 24 * 60 * 60 * 1000;
  const sig = hmac(`${giftId}:${exp}`);
  return `${exp}.${sig}`;
}

function grantGiftAccess(res, giftId) {
  setCookie(res, `gift_access_${giftId}`, giftAccessToken(giftId), {
    httpOnly: true,
    sameSite: 'Lax',
    secure: IS_PROD,
    maxAge: GIFT_ACCESS_DAYS * 24 * 60 * 60,
  });
}

function hasGiftAccess(req, giftId) {
  const cookies = parseCookies(req);
  const raw = cookies[`gift_access_${giftId}`];
  if (!raw) return false;
  const [exp, sig] = raw.split('.');
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  return safeEqual(sig, hmac(`${giftId}:${exp}`));
}

function cleanupSessions() {
  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(nowIso());
}

module.exports = {
  hashPassword,
  verifyPassword,
  createSession,
  setSessionCookie,
  sessionCookie,
  getSession,
  requireUser,
  destroySession,
  publicUser,
  grantGiftAccess,
  hasGiftAccess,
  cleanupSessions,
  SESSION_COOKIE,
};
