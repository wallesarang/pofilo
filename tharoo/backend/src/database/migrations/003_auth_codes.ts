import type { DbClient } from '../db.js';

export const MIGRATION_003_NAME = '003_auth_codes';

export async function runMigration003(db: DbClient): Promise<void> {
  const applied = await db.get<{ name: string }>('SELECT name FROM schema_migrations WHERE name = ?', [
    MIGRATION_003_NAME,
  ]);
  if (applied) return;

  await db.exec(`
    CREATE TABLE IF NOT EXISTS auth_verification_codes (
      id TEXT PRIMARY KEY,
      mobile_number TEXT NOT NULL,
      code_hash TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_auth_codes_mobile ON auth_verification_codes(mobile_number, created_at);
  `);

  await db.run('INSERT INTO schema_migrations (name, applied_at) VALUES (?, ?)', [
    MIGRATION_003_NAME,
    new Date().toISOString(),
  ]);
}
