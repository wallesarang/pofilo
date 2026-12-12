import type { DbClient } from '../db.js';

export const MIGRATION_005_NAME = '005_listing_alt_contact';

export async function runMigration005(db: DbClient): Promise<void> {
  const applied = await db.get<{ name: string }>('SELECT name FROM schema_migrations WHERE name = ?', [
    MIGRATION_005_NAME,
  ]);
  if (applied) return;

  try {
    await db.exec('ALTER TABLE listings ADD COLUMN alternate_contact TEXT;');
  } catch {
    // column may already exist
  }

  await db.run('INSERT INTO schema_migrations (name, applied_at) VALUES (?, ?)', [
    MIGRATION_005_NAME,
    new Date().toISOString(),
  ]);
}
