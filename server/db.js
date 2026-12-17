'use strict';

const { DatabaseSync } = require('node:sqlite');
const { DB_PATH } = require('./config');

const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA busy_timeout = 5000;');

const migrations = [
  // v1 — estrutura inicial
  `
  CREATE TABLE users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    accepted_terms_at TEXT NOT NULL,
    marketing_opt_in INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
  );
  CREATE INDEX idx_sessions_user ON sessions(user_id);
  CREATE INDEX idx_sessions_expires ON sessions(expires_at);

  CREATE TABLE gifts (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    slug TEXT NOT NULL UNIQUE,
    template TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft',
    title TEXT NOT NULL DEFAULT '',
    sender_name TEXT NOT NULL DEFAULT '',
    recipient_name TEXT NOT NULL DEFAULT '',
    opening_message TEXT NOT NULL DEFAULT '',
    relationship_start TEXT,
    theme TEXT NOT NULL DEFAULT 'rosa',
    melody TEXT NOT NULL DEFAULT 'serenata',
    cover_media_id TEXT,
    music_media_id TEXT,
    content_json TEXT NOT NULL DEFAULT '{}',
    password_hash TEXT,
    is_private INTEGER NOT NULL DEFAULT 0,
    plan TEXT NOT NULL DEFAULT 'free',
    paid INTEGER NOT NULL DEFAULT 0,
    stripe_session_id TEXT,
    views INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    published_at TEXT,
    expires_at TEXT
  );
  CREATE INDEX idx_gifts_user ON gifts(user_id);
  CREATE INDEX idx_gifts_status ON gifts(status);

  CREATE TABLE media (
    id TEXT PRIMARY KEY,
    gift_id TEXT NOT NULL REFERENCES gifts(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind TEXT NOT NULL,
    mime TEXT NOT NULL,
    original_name TEXT,
    stored_name TEXT NOT NULL,
    size INTEGER NOT NULL,
    caption TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );
  CREATE INDEX idx_media_gift ON media(gift_id);

  CREATE TABLE payments (
    id TEXT PRIMARY KEY,
    gift_id TEXT NOT NULL REFERENCES gifts(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    provider TEXT NOT NULL,
    provider_ref TEXT,
    amount INTEGER NOT NULL,
    currency TEXT NOT NULL DEFAULT 'BRL',
    status TEXT NOT NULL,
    raw TEXT,
    created_at TEXT NOT NULL,
    UNIQUE(provider, provider_ref)
  );
  CREATE INDEX idx_payments_gift ON payments(gift_id);

  CREATE TABLE contact_messages (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at TEXT NOT NULL,
    read_at TEXT
  );
  `,
  // v2 — intensidade das animações do presente
  `
  ALTER TABLE gifts ADD COLUMN animation TEXT NOT NULL DEFAULT 'suave';
  `,
  // v3 — remove o sistema de compras: tudo é gratuito e permanente
  `
  UPDATE gifts SET expires_at = NULL;
  UPDATE gifts SET status = 'published' WHERE status = 'expired' AND published_at IS NOT NULL;
  DROP TABLE IF EXISTS payments;
  ALTER TABLE gifts DROP COLUMN plan;
  ALTER TABLE gifts DROP COLUMN paid;
  ALTER TABLE gifts DROP COLUMN stripe_session_id;
  ALTER TABLE gifts DROP COLUMN expires_at;
  `,
];

const currentVersion = db.prepare('PRAGMA user_version').get().user_version || 0;
for (let i = currentVersion; i < migrations.length; i += 1) {
  db.exec('BEGIN');
  try {
    db.exec(migrations[i]);
    db.exec(`PRAGMA user_version = ${i + 1}`);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

module.exports = { db };
