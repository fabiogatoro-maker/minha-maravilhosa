'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = path.resolve(__dirname, '..');

/** Carrega um .env simples (sem dependências externas). */
function loadEnvFile() {
  const file = path.join(ROOT, '.env');
  if (!fs.existsSync(file)) return;
  const text = fs.readFileSync(file, 'utf8');
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

loadEnvFile();

const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(ROOT, process.env.DATA_DIR)
  : path.join(ROOT, 'data');
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const DB_PATH = process.env.DB_PATH
  ? path.resolve(ROOT, process.env.DB_PATH)
  : path.join(DATA_DIR, 'entrelacos.db');
const PUBLIC_DIR = path.join(ROOT, 'public');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '127.0.0.1';
const BASE_URL = (process.env.BASE_URL || `http://localhost:${PORT}`).replace(/\/+$/, '');

function resolveSecret() {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  const file = path.join(DATA_DIR, 'session-secret');
  try {
    return fs.readFileSync(file, 'utf8').trim();
  } catch {
    const secret = crypto.randomBytes(48).toString('base64url');
    fs.writeFileSync(file, secret, { mode: 0o600 });
    return secret;
  }
}

const SESSION_SECRET = resolveSecret();
const IS_PROD = /^https:\/\//i.test(BASE_URL);

/** Limites do presente gratuito (todos os recursos liberados). */
const LIMITS = {
  maxMediaPerGift: 80,
  maxTotalBytesPerGift: 400 * 1024 * 1024,
};

const UPLOAD_LIMITS = {
  image: 10 * 1024 * 1024,
  video: 60 * 1024 * 1024,
  audio: 20 * 1024 * 1024,
};

const CONTACT = {
  email: process.env.CONTACT_EMAIL || '',
  instagram: process.env.SOCIAL_INSTAGRAM || '',
  tiktok: process.env.SOCIAL_TIKTOK || '',
  pinterest: process.env.SOCIAL_PINTEREST || '',
};

module.exports = {
  ROOT,
  PUBLIC_DIR,
  DATA_DIR,
  UPLOAD_DIR,
  DB_PATH,
  PORT,
  HOST,
  BASE_URL,
  IS_PROD,
  SESSION_SECRET,
  LIMITS,
  UPLOAD_LIMITS,
  CONTACT,
};
