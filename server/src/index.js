import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

if (!process.env.JWT_SECRET || process.env.JWT_SECRET === 'change-me') {
  console.error('JWT_SECRET is missing or still "change-me". Set a long random value in server/.env.');
  process.exit(1);
}

// Imported after the env check so db.js and auth.js see the final env.
const { default: authRoutes } = await import('./routes/auth.js');
const { default: publicRoutes } = await import('./routes/public.js');
const { default: adminRoutes } = await import('./routes/admin.js');
const { publicChat } = await import('./chat.js');
const { getUpload } = await import('./uploads.js');
const { usingTurso } = await import('./db.js');

const app = express();
app.set('trust proxy', 1);
app.use(helmet());

const origins = (process.env.CLIENT_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean);
if (origins.length) app.use('/api', cors({ origin: origins }));

app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => res.json({ ok: true }));

// Uploaded images are served straight from the database.
app.get('/api/uploads/:name', async (req, res, next) => {
  try {
    if (!/^[a-f0-9]{24}\.(png|jpg|gif|webp)$/.test(req.params.name)) return res.status(404).end();
    const file = await getUpload(req.params.name);
    if (!file) return res.status(404).end();
    res.set({
      'Content-Type': file.mime,
      'Cache-Control': 'public, max-age=2592000, immutable',
      'Cross-Origin-Resource-Policy': 'cross-origin', // lets the Vercel site show these images
      'X-Content-Type-Options': 'nosniff',
    });
    res.send(file.data);
  } catch (e) { next(e); }
});

app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', publicRoutes);
app.use('/api/chat', publicChat);
app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

// If the client has been built, serve it from this same server (single-host deploy).
const here = path.dirname(fileURLToPath(import.meta.url));
const dist = path.resolve(here, '../../client/dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use((err, _req, res, _next) => {
  console.error(err);
  if (err.status === 413) return res.status(413).json({ error: 'That file is too large (5 MB maximum).' });
  res.status(500).json({ error: 'Something went wrong on the server' });
});

const port = process.env.PORT || 4000;
app.listen(port, () => console.log(`API listening on :${port} (database: ${usingTurso ? 'Turso' : 'local file'})`));
