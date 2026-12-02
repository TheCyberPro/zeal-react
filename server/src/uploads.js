// Image uploads are stored inside the database, so they survive on hosts with no disk.
import crypto from 'node:crypto';
import { db } from './db.js';

const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp' };

// Trust the file's own bytes, not the filename or header the browser sent. SVG is refused on purpose.
export function detectImage(b) {
  if (!Buffer.isBuffer(b) || b.length < 12) return null;
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return '.png';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return '.jpg';
  if (b.toString('ascii', 0, 4) === 'GIF8') return '.gif';
  if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') return '.webp';
  return null;
}

export async function saveImage(buf) {
  const ext = detectImage(buf);
  if (!ext) return null;
  const name = crypto.randomBytes(12).toString('hex') + ext;
  await db.run('INSERT INTO uploads (name, mime, data) VALUES (?, ?, ?)', [name, MIME[ext], new Uint8Array(buf)]);
  return `/api/uploads/${name}`;
}

export async function getUpload(name) {
  const row = await db.get('SELECT mime, data FROM uploads WHERE name = ?', [name]);
  return row ? { mime: row.mime, data: Buffer.from(row.data) } : null;
}
