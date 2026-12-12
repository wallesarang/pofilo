import type { Request, Response } from 'express';
import { createApp } from '../src/app.js';
import { getDb } from '../src/database/db.js';
import { runMigrations } from '../src/database/migrate.js';

const app = createApp();
let readyPromise: Promise<void> | null = null;

function ensureReady() {
  if (!readyPromise) {
    readyPromise = runMigrations(getDb()).catch((err) => {
      readyPromise = null;
      throw err;
    });
  }
  return readyPromise;
}

export default async function handler(req: Request, res: Response) {
  await ensureReady();
  return app(req, res);
}
