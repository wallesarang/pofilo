import type { DbClient } from '../db.js';

export const MIGRATION_002_NAME = '002_listing_coordinates';

export async function runMigration002(db: DbClient): Promise<void> {
  const applied = await db.get<{ name: string }>('SELECT name FROM schema_migrations WHERE name = ?', [
    MIGRATION_002_NAME,
  ]);
  if (applied) return;

  try {
    await db.exec('ALTER TABLE listings ADD COLUMN latitude REAL;');
  } catch {
    // column may already exist
  }
  try {
    await db.exec('ALTER TABLE listings ADD COLUMN longitude REAL;');
  } catch {
    // column may already exist
  }

  await db.run('INSERT INTO schema_migrations (name, applied_at) VALUES (?, ?)', [
    MIGRATION_002_NAME,
    new Date().toISOString(),
  ]);
}
