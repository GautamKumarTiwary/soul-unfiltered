import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from './config/env.js';
import { apiLimiter } from './middleware/rateLimiters.js';
import messagesRouter from './routes/messages.js';
import mediaRouter from './routes/media.js';
import adminRouter from './routes/admin.js';
import youtubeRouter from './routes/youtube.js';
import { presenceManager } from './services/presenceManager.js';
import { validateDisplayName } from './utils/validators.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin: env.clientUrl.split(',').map((o) => o.trim()),
      credentials: false,
    })
  );

  app.use(express.json({ limit: '64kb' }));
  app.use('/api', (req, res, next) => {
    if (req.method === 'GET' && req.path.startsWith('/media/file/')) {
      return next();
    }
    return apiLimiter(req, res, next);
  });

  if (env.storageDriver === 'local') {
    app.use('/uploads', express.static(path.resolve(__dirname, '../uploads')));
  }

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'soul-unfiltered-api',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/presence', (_req, res) => {
    res.json(presenceManager.getSnapshot());
  });

  app.post('/api/session/validate-name', (req, res) => {
    const check = validateDisplayName(req.body?.displayName);
    if (!check.valid) {
      return res.status(400).json({ valid: false, error: check.error });
    }
    return res.json({ valid: true, displayName: check.value });
  });

  app.use('/api/messages', messagesRouter);
  app.use('/api/media', mediaRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/youtube', youtubeRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: 'Endpoint not found.' });
  });

  app.use((err, _req, res, _next) => {
    const status = err.statusCode || 500;
    const message = status >= 500 && env.nodeEnv === 'production'
      ? 'Internal server error.'
      : err.message || 'Something went wrong.';
    if (status >= 500) {
      console.error('[Error]', err);
    }
    res.status(status).json({ error: message });
  });

  return app;
}

