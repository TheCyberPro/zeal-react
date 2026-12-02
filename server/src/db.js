// Database layer. Locally it is a plain SQLite file; in production it is Turso (hosted SQLite).
// Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN to switch to Turso. Everything else is identical.
import { createClient } from '@libsql/client';
import bcrypt from 'bcryptjs';
import fs from 'node:fs';
import path from 'node:path';

const remote = process.env.TURSO_DATABASE_URL;
const localPath = (process.env.DB_PATH || './data/zeal.db').replace(/\\/g, '/');
if (!remote) fs.mkdirSync(path.dirname(localPath), { recursive: true });

export const usingTurso = !!remote;
export const client = createClient(remote ? { url: remote, authToken: process.env.TURSO_AUTH_TOKEN } : { url: `file:${localPath}` });

const norm = (a = []) => a.map((v) => (v === undefined ? null : typeof v === 'boolean' ? Number(v) : v));
const toObj = (cols, row) => Object.fromEntries(cols.map((c, i) => [c, row[i]]));

export const db = {
  async all(sql, args = []) {
    const r = await client.execute({ sql, args: norm(args) });
    return r.rows.map((row) => toObj(r.columns, row));
  },
  async get(sql, args = []) { return (await db.all(sql, args))[0] || null; },
  async run(sql, args = []) {
    const r = await client.execute({ sql, args: norm(args) });
    return { changes: r.rowsAffected, id: r.lastInsertRowid == null ? null : Number(r.lastInsertRowid) };
  },
  async batch(list) { await client.batch(list.map(([sql, args = []]) => ({ sql, args: norm(args) })), 'write'); },
  async exec(script) { await client.executeMultiple(script); },
};

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, slug TEXT NOT NULL UNIQUE,
  excerpt TEXT NOT NULL DEFAULT '', body TEXT NOT NULL DEFAULT '', published INTEGER NOT NULL DEFAULT 0,
  category TEXT NOT NULL DEFAULT '', cover_image TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, slug TEXT NOT NULL UNIQUE,
  summary TEXT NOT NULL DEFAULT '', body TEXT NOT NULL DEFAULT '', tags TEXT NOT NULL DEFAULT '',
  year INTEGER NOT NULL DEFAULT 0, url TEXT NOT NULL DEFAULT '', featured INTEGER NOT NULL DEFAULT 0,
  published INTEGER NOT NULL DEFAULT 1, sort_order INTEGER NOT NULL DEFAULT 0,
  is_demo INTEGER NOT NULL DEFAULT 0, anonymous INTEGER NOT NULL DEFAULT 0, label TEXT NOT NULL DEFAULT '',
  private_view INTEGER NOT NULL DEFAULT 0, image TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS services (
  id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
  icon TEXT NOT NULL DEFAULT '', sort_order INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT NOT NULL, message TEXT NOT NULL,
  is_read INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS bookings (
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT NOT NULL, notes TEXT NOT NULL DEFAULT '',
  slot_start TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'requested', created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE UNIQUE INDEX IF NOT EXISTS ux_booking_slot ON bookings(slot_start) WHERE status <> 'cancelled';
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS page_views (
  day TEXT NOT NULL, path TEXT NOT NULL, count INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, path));
CREATE TABLE IF NOT EXISTS chat_threads (
  id INTEGER PRIMARY KEY AUTOINCREMENT, token_hash TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'open', unread INTEGER NOT NULL DEFAULT 0,
  notified_at INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS chat_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT, thread_id INTEGER NOT NULL, sender TEXT NOT NULL, body TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE INDEX IF NOT EXISTS ix_chat_messages ON chat_messages(thread_id, id);
CREATE TABLE IF NOT EXISTS uploads (
  name TEXT PRIMARY KEY, mime TEXT NOT NULL, data BLOB NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')));
`;

// Older databases (created by earlier versions) may lack some columns.
const COLUMNS = [
  ['posts', 'category', "TEXT NOT NULL DEFAULT ''"], ['posts', 'cover_image', "TEXT NOT NULL DEFAULT ''"],
  ['projects', 'is_demo', 'INTEGER NOT NULL DEFAULT 0'], ['projects', 'anonymous', 'INTEGER NOT NULL DEFAULT 0'],
  ['projects', 'label', "TEXT NOT NULL DEFAULT ''"], ['projects', 'private_view', 'INTEGER NOT NULL DEFAULT 0'],
  ['projects', 'image', "TEXT NOT NULL DEFAULT ''"],
];

const IMG = /^[a-f0-9]{24}\.(png|jpg|gif|webp)$/;
const MIME = { png: 'image/png', jpg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' };

// Images uploaded by older versions lived as files next to the database. Bring them into the database.
export async function importLegacyUploads(dir, target = db) {
  if (!fs.existsSync(dir)) return 0;
  let n = 0;
  for (const name of fs.readdirSync(dir)) {
    if (!IMG.test(name)) continue;
    const r = await target.run('INSERT OR IGNORE INTO uploads (name, mime, data) VALUES (?, ?, ?)', [name, MIME[name.split('.').pop()], new Uint8Array(fs.readFileSync(path.join(dir, name)))]);
    n += r.changes;
  }
  return n;
}

async function init() {
  await db.exec(SCHEMA);
  for (const [table, col, def] of COLUMNS) {
    const have = (await db.all(`PRAGMA table_info(${table})`)).map((c) => c.name);
    if (!have.includes(col)) await db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`);
  }

  if (!(await db.get('SELECT 1 AS x FROM users LIMIT 1'))) {
    const { ADMIN_EMAIL: email, ADMIN_PASSWORD: password } = process.env;
    if (email && password) {
      await db.run('INSERT INTO users (email, password_hash) VALUES (?, ?)', [email.toLowerCase(), bcrypt.hashSync(password, 12)]);
      console.log(`Created admin user ${email}`);
    } else {
      console.warn('No users exist. Set ADMIN_EMAIL and ADMIN_PASSWORD and restart to create one.');
    }
  }

  if (!(await db.get('SELECT 1 AS x FROM services LIMIT 1'))) {
    const rows = [
      ['Enterprise Web Platforms', 'Resilient, scalable platforms for mission-critical operations, built to enterprise SLAs.'],
      ['Ecommerce & Conversion', 'High-converting stores with headless architecture and fast checkout flows.'],
      ['UX, UI & Design Systems', 'Accessible, consistent interfaces and design systems that scale with your product.'],
      ['API Strategy & Integrations', 'Secure, developer-friendly APIs and integrations that unlock ecosystem value.'],
      ['Performance Engineering', 'Lighthouse-grade speed: caching, edge delivery and Core Web Vitals that stay green.'],
      ['Security & Compliance', 'Security by design, with compliance readiness for regulated industries.'],
      ['Growth, Analytics & CRO', 'Experimentation, analytics and conversion work that turns traffic into revenue.'],
    ];
    await db.batch(rows.map(([t, d], i) => ['INSERT INTO services (title, description, sort_order) VALUES (?, ?, ?)', [t, d, i]]));
  }

  if (!usingTurso) {
    const moved = await importLegacyUploads(path.join(path.dirname(localPath), 'uploads'));
    if (moved) console.log(`Moved ${moved} uploaded image(s) into the database.`);
  }
}

await init();
