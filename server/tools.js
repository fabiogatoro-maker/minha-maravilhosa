'use strict';

/**
 * Ferramentas de linha de comando do Entrelaços.
 *
 *   node server/tools.js messages   lista as mensagens do formulário de contato
 *   node server/tools.js stats      mostra um resumo do banco
 *   node server/tools.js cleanup    limpa sessões expiradas
 */

const { db } = require('./db');
const { nowIso } = require('./util');

const command = process.argv[2] || 'help';

function messages() {
  const rows = db
    .prepare('SELECT id, name, email, message, created_at, read_at FROM contact_messages ORDER BY created_at DESC LIMIT 100')
    .all();
  if (!rows.length) {
    console.log('Nenhuma mensagem de contato recebida.');
    return;
  }
  for (const row of rows) {
    console.log('─'.repeat(66));
    console.log(`${row.created_at}  ${row.read_at ? '(lida)' : '(nova)'}`);
    console.log(`De: ${row.name} <${row.email}>`);
    console.log(row.message);
  }
  console.log('─'.repeat(66));
  console.log(`${rows.length} mensagem(ns).`);
}

function stats() {
  const count = (table) => db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n;
  const published = db.prepare("SELECT COUNT(*) AS n FROM gifts WHERE status = 'published'").get().n;
  const views = db.prepare('SELECT COALESCE(SUM(views), 0) AS n FROM gifts').get().n;
  console.log('');
  console.log('  Entrelaços · resumo');
  console.log(`  contas:          ${count('users')}`);
  console.log(`  presentes:       ${count('gifts')} (${published} publicados)`);
  console.log(`  mídias:          ${count('media')}`);
  console.log(`  visualizações:   ${views}`);
  console.log(`  mensagens:       ${count('contact_messages')}`);
  console.log('');
}

function cleanup() {
  const sessions = db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(nowIso());
  console.log(`Sessões removidas: ${sessions.changes}`);
}

switch (command) {
  case 'messages':
    messages();
    break;
  case 'stats':
    stats();
    break;
  case 'cleanup':
    cleanup();
    break;
  default:
    console.log('Uso: node server/tools.js <messages|stats|cleanup>');
}
