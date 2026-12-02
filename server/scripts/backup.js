// Saves a copy of your data as files you can keep anywhere.
//   Local data:   node --env-file=.env scripts/backup.js
//   Turso data:   node --env-file=.env --env-file=.env.turso scripts/backup.js
// Creates backup-YYYY-MM-DD/ with one JSON file per table and an images/ folder. It contains your admin
// password hash and chat history, so keep it private (it is ignored by git).
import fs from 'node:fs';
import path from 'node:path';
import { db, usingTurso } from '../src/db.js';

const dir = `backup-${new Date().toISOString().slice(0, 10)}`;
fs.mkdirSync(path.join(dir, 'images'), { recursive: true });
for (const t of ['users', 'posts', 'projects', 'services', 'messages', 'bookings', 'settings', 'page_views', 'chat_threads', 'chat_messages']) {
  const rows = await db.all(`SELECT * FROM ${t}`);
  fs.writeFileSync(path.join(dir, `${t}.json`), JSON.stringify(rows, null, 2));
  console.log(`${t.padEnd(14)} ${rows.length} row(s)`);
}
let n = 0;
for (const { name } of await db.all('SELECT name FROM uploads')) {
  const row = await db.get('SELECT data FROM uploads WHERE name = ?', [name]);
  fs.writeFileSync(path.join(dir, 'images', name), Buffer.from(row.data));
  n++;
}
console.log(`images         ${n} file(s)`);
console.log(`Backup of the ${usingTurso ? 'Turso' : 'local'} database saved in ./${dir}`);
