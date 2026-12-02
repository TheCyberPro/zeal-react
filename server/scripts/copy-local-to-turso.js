// One-time move: replaces everything in your Turso database with your LOCAL data (posts, projects,
// services, messages, bookings, settings, admin login, chats and images).
//
//   node --env-file=.env --env-file=.env.turso scripts/copy-local-to-turso.js --yes
//
// .env.turso holds TURSO_DATABASE_URL and TURSO_AUTH_TOKEN. Keep that file out of git.
import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@libsql/client';
import { client, db, usingTurso, importLegacyUploads } from '../src/db.js';

if (!usingTurso) {
  console.error('TURSO_DATABASE_URL is not set, so there is nowhere to copy to. Put it in .env.turso and add --env-file=.env.turso.');
  process.exit(1);
}
if (!process.argv.includes('--yes')) {
  console.error('This REPLACES everything in your Turso database with your local data.\nRun it again with --yes to continue.');
  process.exit(1);
}

const localFile = (process.env.DB_PATH || './data/zeal.db').replace(/\\/g, '/');
if (!fs.existsSync(localFile)) { console.error(`No local database found at ${localFile}.`); process.exit(1); }
const local = createClient({ url: `file:${localFile}` });

const tables = ['users', 'posts', 'projects', 'services', 'messages', 'bookings', 'settings', 'page_views', 'chat_threads', 'chat_messages', 'uploads'];
const cols = async (c, t) => {
  const r = await c.execute(`PRAGMA table_info(${t})`);
  const i = r.columns.indexOf('name');
  return i < 0 ? [] : r.rows.map((row) => row[i]);
};

for (const t of [...tables].reverse()) await db.run(`DELETE FROM ${t}`);

for (const t of tables) {
  const lc = await cols(local, t);
  if (!lc.length) { console.log(`${t.padEnd(14)} not in the local database, skipped`); continue; }
  const rc = await cols(client, t);
  const common = lc.filter((c) => rc.includes(c));
  const rows = (await local.execute(`SELECT ${common.join(', ')} FROM ${t}`)).rows;
  const sql = `INSERT OR REPLACE INTO ${t} (${common.join(', ')}) VALUES (${common.map(() => '?').join(', ')})`;
  for (let i = 0; i < rows.length; i += 25) {
    await db.batch(rows.slice(i, i + 25).map((row) => [sql, common.map((_, j) => row[j])]));
  }
  console.log(`${t.padEnd(14)} ${rows.length} row(s)`);
}

const files = await importLegacyUploads(path.join(path.dirname(localFile), 'uploads'));
console.log(`Image files from the old uploads folder added: ${files}`);
console.log('Done. Your live database now matches your local one.');
