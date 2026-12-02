import express, { Router } from 'express';
import bcrypt from 'bcryptjs';
import { db } from '../db.js';
import { ah, isConstraint } from '../async.js';
import { requireAuth } from '../middleware/auth.js';
import { getAvailability, saveAvailability } from '../slots.js';
import { adminChat } from '../chat.js';
import { saveImage } from '../uploads.js';

const router = Router();
router.use(requireAuth);

const slugify = (s) =>
  String(s).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);

// Only whitelisted columns are ever interpolated into SQL; values are always bound.
function pick(body, fields) {
  const out = {};
  for (const f of fields) {
    if (body?.[f] === undefined) continue;
    const v = body[f];
    out[f] = typeof v === 'boolean' ? Number(v) : typeof v === 'string' ? v.trim() : v;
  }
  return out;
}

function crud(table, fields, { order = 'id DESC', prepare } = {}) {
  const r = Router();

  r.get('/', ah(async (_req, res) => res.json(await db.all(`SELECT * FROM ${table} ORDER BY ${order}`))));

  r.post('/', ah(async (req, res) => {
    const data = pick(req.body, fields);
    if (prepare) prepare(data, true);
    if (!data.title) return res.status(400).json({ error: 'Title is required' });
    const cols = Object.keys(data);
    try {
      const info = await db.run(`INSERT INTO ${table} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`, cols.map((c) => data[c]));
      res.status(201).json(await db.get(`SELECT * FROM ${table} WHERE id = ?`, [info.id]));
    } catch (e) {
      if (isConstraint(e)) return res.status(409).json({ error: 'That slug is already in use' });
      throw e;
    }
  }));

  r.put('/:id', ah(async (req, res) => {
    const data = pick(req.body, fields);
    if (prepare) prepare(data, false);
    const cols = Object.keys(data);
    if (!cols.length) return res.status(400).json({ error: 'Nothing to update' });
    try {
      const info = await db.run(`UPDATE ${table} SET ${cols.map((c) => `${c} = ?`).join(',')} WHERE id = ?`, [...cols.map((c) => data[c]), req.params.id]);
      if (!info.changes) return res.status(404).json({ error: 'Not found' });
      res.json(await db.get(`SELECT * FROM ${table} WHERE id = ?`, [req.params.id]));
    } catch (e) {
      if (isConstraint(e)) return res.status(409).json({ error: 'That slug is already in use' });
      throw e;
    }
  }));

  r.delete('/:id', ah(async (req, res) => {
    const info = await db.run(`DELETE FROM ${table} WHERE id = ?`, [req.params.id]);
    if (!info.changes) return res.status(404).json({ error: 'Not found' });
    res.json({ ok: true });
  }));

  return r;
}

router.use('/posts', crud('posts', ['title', 'slug', 'excerpt', 'body', 'published', 'category', 'cover_image'], {
  prepare(data, creating) { if (data.slug !== undefined || creating) data.slug = slugify(data.slug || data.title || ''); },
}));

router.use('/projects', crud('projects', ['title', 'slug', 'summary', 'body', 'tags', 'year', 'url', 'featured', 'published', 'sort_order', 'is_demo', 'anonymous', 'label', 'private_view', 'image'], {
  order: 'sort_order, id DESC',
  prepare(data, creating) { if (data.slug !== undefined || creating) data.slug = slugify(data.slug || data.title || ''); },
}));

router.use('/services', crud('services', ['title', 'description', 'icon', 'sort_order'], { order: 'sort_order, id' }));

// Messages: list, mark read/unread, delete
router.get('/messages', ah(async (_req, res) => res.json(await db.all('SELECT * FROM messages ORDER BY created_at DESC'))));
router.patch('/messages/:id', ah(async (req, res) => {
  await db.run('UPDATE messages SET is_read = ? WHERE id = ?', [req.body?.is_read ? 1 : 0, req.params.id]);
  res.json({ ok: true });
}));
router.delete('/messages/:id', ah(async (req, res) => {
  await db.run('DELETE FROM messages WHERE id = ?', [req.params.id]);
  res.json({ ok: true });
}));

router.get('/stats', ah(async (_req, res) => {
  const n = async (sql) => (await db.get(sql)).n;
  const [bookings, projects, posts, published, services, unread] = await Promise.all([
    n("SELECT COUNT(*) AS n FROM bookings WHERE status = 'requested'"),
    n('SELECT COUNT(*) AS n FROM projects WHERE published = 1'),
    n('SELECT COUNT(*) AS n FROM posts'),
    n('SELECT COUNT(*) AS n FROM posts WHERE published = 1'),
    n('SELECT COUNT(*) AS n FROM services'),
    n('SELECT COUNT(*) AS n FROM messages WHERE is_read = 0'),
  ]);
  res.json({ bookings, projects, posts, published, services, unread });
}));

router.get('/availability', ah(async (_req, res) => res.json(await getAvailability(db))));
router.put('/availability', ah(async (req, res) => {
  try { res.json(await saveAvailability(db, req.body || {})); } catch (e) { res.status(400).json({ error: e.message }); }
}));

router.get('/bookings', ah(async (_req, res) => {
  res.json({ tz: (await getAvailability(db)).tz, rows: await db.all('SELECT * FROM bookings ORDER BY slot_start DESC') });
}));
router.patch('/bookings/:id', ah(async (req, res) => {
  const status = req.body?.status;
  if (!['requested', 'confirmed', 'cancelled'].includes(status)) return res.status(400).json({ error: 'Invalid status' });
  try {
    await db.run('UPDATE bookings SET status = ? WHERE id = ?', [status, req.params.id]);
  } catch (e) {
    if (isConstraint(e)) return res.status(409).json({ error: 'Another booking already holds that time' });
    throw e;
  }
  res.json({ ok: true });
}));

router.get('/analytics', ah(async (_req, res) => {
  const since = new Date(Date.now() - 13 * 864e5).toISOString().slice(0, 10);
  res.json({
    days: await db.all('SELECT day, SUM(count) AS n FROM page_views WHERE day >= ? GROUP BY day', [since]),
    top: await db.all('SELECT path, SUM(count) AS n FROM page_views WHERE day >= ? GROUP BY path ORDER BY n DESC LIMIT 8', [since]),
  });
}));

// Raw image upload: the browser sends the file itself as the request body. Stored in the database.
router.post('/upload', express.raw({ type: ['image/png', 'image/jpeg', 'image/webp', 'image/gif'], limit: '5mb' }), ah(async (req, res) => {
  const url = await saveImage(req.body);
  if (!url) return res.status(400).json({ error: 'Choose a PNG, JPEG, WebP or GIF image up to 5 MB.' });
  res.status(201).json({ url });
}));

router.use('/chat', adminChat);

router.post('/password', ah(async (req, res) => {
  const { current, next } = req.body || {};
  if (!next || String(next).length < 10) return res.status(400).json({ error: 'New password must be at least 10 characters' });
  const user = await db.get('SELECT * FROM users WHERE id = ?', [req.user.sub]);
  if (!user || !bcrypt.compareSync(String(current || ''), user.password_hash)) {
    return res.status(400).json({ error: 'Current password is incorrect' });
  }
  await db.run('UPDATE users SET password_hash = ? WHERE id = ?', [bcrypt.hashSync(String(next), 12), user.id]);
  res.json({ ok: true });
}));

export default router;
