import { v4 as uuidv4 } from 'uuid';
import type { DbClient } from '../db.js';

export const MIGRATION_004_NAME = '004_agriculture_focus';

const AGRI_CATEGORIES = [
  {
    name: 'Dry Coconut Shells (Chiratta)',
    slug: 'coconut-shells',
    icon: 'TreePalm',
    description: 'Raw fuel-grade coconut shells (₹15–₹25/kg) & sorted handicraft shell halves (₹60–₹150/kg)',
    sort_order: 1,
  },
  {
    name: 'Dry Coconut / Copra (Kottathenga)',
    slug: 'dry-coconut-copra',
    icon: 'TreePalm',
    description: 'Whole dry coconuts with kernel intact and milling/edible copra (₹52–₹60/kg)',
    sort_order: 2,
  },
  {
    name: 'Coconut Husk, Coir & Branches',
    slug: 'coconut-products',
    icon: 'TreePalm',
    description: 'Dried coconut husks, coir fibre, coir pith, and dry coconut branches (madal)',
    sort_order: 3,
  },
  {
    name: 'Coconut Shell Craft & Bowls',
    slug: 'coconut-shell-craft',
    icon: 'Sprout',
    description: 'Pre-sanded, polished coconut shell bowls and candle shells (₹19–₹27/piece)',
    sort_order: 4,
  },
  {
    name: 'Agricultural Materials & Manure',
    slug: 'agricultural-materials',
    icon: 'Sprout',
    description: 'Organic manure, compost, areca nut leaves, seeds, and Kerala farm byproducts',
    sort_order: 5,
  },
  {
    name: 'Timber, Firewood & Farm Wood',
    slug: 'wood-and-timber',
    icon: 'Trees',
    description: 'Seasoned firewood, coconut timber, rubber wood, jackfruit planks, and sawdust',
    sort_order: 6,
  },
];

export async function runMigration004(db: DbClient): Promise<void> {
  const applied = await db.get<{ name: string }>('SELECT name FROM schema_migrations WHERE name = ?', [
    MIGRATION_004_NAME,
  ]);
  if (applied) return;

  const now = new Date().toISOString();

  // Deactivate non-agricultural categories for now
  await db.run('UPDATE categories SET is_active = 0, updated_at = ?', [now]);

  for (const cat of AGRI_CATEGORIES) {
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

  await db.run('INSERT INTO schema_migrations (name, applied_at) VALUES (?, ?)', [MIGRATION_004_NAME, now]);
}
