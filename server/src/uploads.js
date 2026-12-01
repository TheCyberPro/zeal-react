// Image uploads for posts and projects. Files live next to the database, so a persistent disk keeps them.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const UPLOAD_DIR = path.join(path.dirname(path.resolve(process.env.DB_PATH || './data/zeal.db')), 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// Trust the file's own bytes, not the filename or header the browser sent. SVG is refused on purpose.
export function detectImage(b) {
  if (!Buffer.isBuffer(b) || b.length < 12) return null;
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return '.png';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return '.jpg';
  if (b.toString('ascii', 0, 4) === 'GIF8') return '.gif';
  if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') return '.webp';
  return null;
}

export function saveImage(buf) {
  const ext = detectImage(buf);
  if (!ext) return null;
  const name = crypto.randomBytes(12).toString('hex') + ext;
  fs.writeFileSync(path.join(UPLOAD_DIR, name), buf);
  return `/api/uploads/${name}`;
}
