import { v4 as uuidv4 } from 'uuid';
import type { DbClient } from '../db.js';

export const MIGRATION_006_NAME = '006_more_kerala_agri';

const MORE_AGRI_CATEGORIES = [
  {
    name: 'Fresh Coconuts (തേങ്ങ)',
    slug: 'fresh-coconuts',
    icon: 'TreePalm',
    description: 'Mature farm-fresh coconuts (husked & unhusked)',
    sort_order: 1,
  },
  {
    name: 'Tender Coconut (കരിക്ക്)',
    slug: 'tender-coconut',
    icon: 'TreePalm',
    description: 'Fresh green & yellow tender coconuts for drinking',
    sort_order: 2,
  },
  {
    name: 'Areca Nut / Betel Nut (അടക്ക)',
    slug: 'areca-nut',
    icon: 'Sprout',
    description: 'Raw and sun-dried Kerala areca nuts',
    sort_order: 7,
  },
  {
    name: 'Banana & Leaves (വാഴ / വാഴയില)',
    slug: 'banana-plantain',
    icon: 'Sprout',
    description: 'Nendran, robusta, plantain bunches & fresh banana leaves',
    sort_order: 8,
  },
  {
    name: 'Pepper & Spices (കുരുമുളക്)',
    slug: 'spices-pepper',
    icon: 'Sprout',
    description: 'Black pepper, cardamom, nutmeg, ginger & turmeric',
    sort_order: 9,
  },
];

export async function runMigration006(db: DbClient): Promise<void> {
  const applied = await db.get<{ name: string }>('SELECT name FROM schema_migrations WHERE name = ?', [
    MIGRATION_006_NAME,
  ]);
  if (applied) return;

  const now = new Date().toISOString();
  for (const cat of MORE_AGRI_CATEGORIES) {
    const existing = await db.get<{ id: string }>('SELECT id FROM categories WHERE slug = ?', [cat.slug]);
    if (existing) {
      await db.run(
        'UPDATE categories SET name = ?, description = ?, icon = ?, sort_order = ?, is_active = 1, updated_at = ? WHERE id = ?',
        [cat.name, cat.description, cat.icon, cat.sort_order, now, existing.id]
      );
    } else {
      await db.run(
        `INSERT INTO categories (id, name, slug, description, icon, sort_order, is_active, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`,
        [uuidv4(), cat.name, cat.slug, cat.description, cat.icon, cat.sort_order, now, now]
      );
    }
  }

  await db.run('INSERT INTO schema_migrations (name, applied_at) VALUES (?, ?)', [MIGRATION_006_NAME, now]);
}
