import http from 'node:http';
import { env } from './config/env.js';
import { getDb } from './database/db.js';
import { runMigrations } from './database/migrate.js';
import { createApp } from './app.js';
import { initSocketServer } from './realtime/socket.js';

async function bootstrap() {
  const db = getDb();
  await runMigrations(db);

  const app = createApp();
  const httpServer = http.createServer(app);
  initSocketServer(httpServer);

  httpServer.listen(env.port, () => {
    console.log(`[SAADHO API] Listening on http://localhost:${env.port} (${env.nodeEnv}, db: ${db.dialect})`);
  });

  const shutdown = async () => {
    httpServer.close();
    await db.close();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  console.error('[SAADHO API] Failed to start:', err);
  process.exit(1);
});
