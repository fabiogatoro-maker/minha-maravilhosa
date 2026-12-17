'use strict';

/**
 * Cria uma cópia consistente dos dados em uma pasta:
 *   node server/backup.js <pasta-destino>
 * O banco é copiado com VACUUM INTO (seguro mesmo com o servidor rodando)
 * e a pasta de uploads é copiada em seguida.
 */
const fs = require('node:fs');
const path = require('node:path');
const { db } = require('./db');
const { UPLOAD_DIR, ROOT } = require('./config');

const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const dest = path.resolve(process.argv[2] || path.join(ROOT, 'backups', stamp));
fs.mkdirSync(dest, { recursive: true });

const dbFile = path.join(dest, 'entrelacos.db');
if (fs.existsSync(dbFile)) fs.unlinkSync(dbFile);
const sqlPath = dbFile.replace(/\\/g, '/').replace(/'/g, "''");
db.exec(`VACUUM INTO '${sqlPath}'`);

const uploadsDest = path.join(dest, 'uploads');
fs.cpSync(UPLOAD_DIR, uploadsDest, { recursive: true });

fs.writeFileSync(
  path.join(dest, 'backup-info.json'),
  JSON.stringify({ createdAt: new Date().toISOString(), source: ROOT, database: 'entrelacos.db', uploads: 'uploads/' }, null, 2)
);

console.log(`Backup criado em: ${dest}`);
