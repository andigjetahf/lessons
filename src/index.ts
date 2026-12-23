import express from 'express';
import cors from 'cors';
import { config } from './config';
import { prisma } from './lib/prisma';
import { ensureStarterLessonsSeeded } from './lib/seed';
import lessonsRoutes from './routes/lessons.routes';
import internalRoutes from './routes/internal.routes';

const app = express();
app.set('trust proxy', 1);

app.use(
  cors({
    origin: config.corsOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// Limit i madh JSON vetëm për ngarkim PDF (base64 deri ~10 MB) dhe restore backup-i (96mb).
const defaultJson = express.json({ limit: '1mb' });
const largeJson = express.json({ limit: '96mb' });
app.use((req, res, next) => {
  const isLarge =
    req.path.startsWith('/api/lessons/admin') || req.path === '/api/internal/lessons/restore';
  (isLarge ? largeJson : defaultJson)(req, res, next);
});

app.get('/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'lessons-service',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/lessons', lessonsRoutes);
app.use('/api/internal/lessons', internalRoutes);

app.use((_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[LessonsService] Unhandled error:', err);
  const rawStatus = Number(err?.status ?? err?.statusCode);
  const status = Number.isInteger(rawStatus) && rawStatus >= 400 && rawStatus < 600 ? rawStatus : 500;
  res.status(status).json({ error: err instanceof Error ? err.message : 'Internal server error' });
});

async function main(): Promise<void> {
  await ensureStarterLessonsSeeded().catch((err) => {
    console.warn('[LessonsService] Starter seed warning:', err?.message || err);
  });

  const server = app.listen(config.port, () => {
    console.log(`[LessonsService] CT 106 running on port ${config.port}`);
  });

  const shutdown = (signal: string) => {
    console.log(`[LessonsService] Received ${signal}. Shutting down...`);
    server.close(async () => {
      await prisma.$disconnect().catch(() => null);
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch((err) => {
  console.error('[LessonsService] Fatal startup error:', err);
  process.exit(1);
});
