import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  deleteUserAccountData,
  deleteUserCloudSave,
  ensureUserProfile,
  listUserCloudSaves,
  updateUserProfileName,
  upsertUserCloudSave,
} from './src/db/repository.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.K_SERVICE);

  app.disable('x-powered-by');
  app.use(express.json({ limit: '128kb' }));

  // Basic security headers appropriate for AI Studio iframe runtime
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Public health check (no database secrets or internal details exposed)
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'echoes-archive', schemaVersion: 2 });
  });

  // Authenticated player profile + cloud save summary
  app.get('/api/profile', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? `${uid}@users.local`;
      const name = typeof req.user!.name === 'string' ? req.user!.name : undefined;
      const profile = await ensureUserProfile(uid, email, name);
      const saves = await listUserCloudSaves(uid);
      res.json({ profile, saves });
    } catch (err) {
      console.error('GET /api/profile failed:', err);
      res.status(500).json({ error: 'Unable to load account profile at this time.' });
    }
  });

  app.put('/api/profile', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? `${uid}@users.local`;
      const displayName =
        typeof req.body?.displayName === 'string' ? req.body.displayName : '';
      if (displayName.trim().length < 2 || displayName.trim().length > 48) {
        res.status(400).json({ error: 'Display name must be between 2 and 48 characters.' });
        return;
      }
      const profile = await updateUserProfileName(uid, email, displayName);
      res.json({ profile });
    } catch (err) {
      console.error('PUT /api/profile failed:', err);
      res.status(500).json({ error: 'Unable to update profile display name.' });
    }
  });

  // Cloud save endpoints
  app.get('/api/saves', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? `${uid}@users.local`;
      const name = typeof req.user!.name === 'string' ? req.user!.name : undefined;
      await ensureUserProfile(uid, email, name);
      const saves = await listUserCloudSaves(uid);
      res.json({ saves });
    } catch (err) {
      console.error('GET /api/saves failed:', err);
      res.status(500).json({ error: 'Unable to retrieve cloud saves.' });
    }
  });

  app.put('/api/saves/:slotKey', requireAuth, async (req: AuthRequest, res) => {
    try {
      const slotParam = req.params.slotKey;
      if (slotParam !== 'primary' && slotParam !== 'backup') {
        res.status(400).json({ error: 'Invalid save slot key.' });
        return;
      }
      const uid = req.user!.uid;
      const email = req.user!.email ?? `${uid}@users.local`;
      const name = typeof req.user!.name === 'string' ? req.user!.name : undefined;
      const rawPayload = req.body?.savePayload;
      if (!rawPayload || typeof rawPayload !== 'object') {
        res.status(400).json({ error: 'Missing savePayload object.' });
        return;
      }
      const expectedVersion =
        typeof req.body?.expectedVersion === 'number' ? req.body.expectedVersion : undefined;
      const forceOverwrite = Boolean(req.body?.forceOverwrite);
      const createBackupBeforeOverwrite = Boolean(req.body?.createBackupBeforeOverwrite);

      const result = await upsertUserCloudSave({
        uid,
        email,
        displayName: name,
        slotKey: slotParam,
        rawPayload,
        expectedVersion,
        forceOverwrite,
        createBackupBeforeOverwrite,
      });

      if (result.status === 'conflict') {
        res.status(409).json({
          error: 'Cloud save has a newer version.',
          cloudSave: result.cloudSave,
        });
        return;
      }

      res.json({ save: result.save });
    } catch (err) {
      console.error('PUT /api/saves/:slotKey failed:', err);
      res.status(500).json({ error: 'Unable to save progress to cloud.' });
    }
  });

  app.delete('/api/saves/:slotKey', requireAuth, async (req: AuthRequest, res) => {
    try {
      const slotParam = req.params.slotKey;
      if (slotParam !== 'primary' && slotParam !== 'backup') {
        res.status(400).json({ error: 'Invalid save slot key.' });
        return;
      }
      await deleteUserCloudSave(req.user!.uid, slotParam);
      res.json({ deleted: true, slotKey: slotParam });
    } catch (err) {
      console.error('DELETE /api/saves/:slotKey failed:', err);
      res.status(500).json({ error: 'Unable to delete cloud save.' });
    }
  });

  app.delete('/api/account', requireAuth, async (req: AuthRequest, res) => {
    try {
      await deleteUserAccountData(req.user!.uid);
      res.json({ deleted: true });
    } catch (err) {
      console.error('DELETE /api/account failed:', err);
      res.status(500).json({ error: 'Unable to delete cloud account data.' });
    }
  });

  // Frontend serving (Vite dev middleware in dev, dist static bundle in production)
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ECHOES Archive Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ECHOES server:', err);
  process.exit(1);
});
