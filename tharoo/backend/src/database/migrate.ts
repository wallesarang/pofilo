import { v4 as uuidv4 } from 'uuid';
import type { DbClient } from './db.js';
import { MIGRATION_001_NAME, MIGRATION_001_SQL } from './migrations/001_initial_schema.js';
import { runMigration002 } from './migrations/002_listing_coordinates.js';
import { runMigration003 } from './migrations/003_auth_codes.js';
import { runMigration004 } from './migrations/004_agriculture_focus.js';
import { runMigration005 } from './migrations/005_listing_alt_contact.js';
import { runMigration006 } from './migrations/006_more_kerala_agri.js';

const DEFAULT_CATEGORIES = [
  { name: 'Agricultural Materials', slug: 'agricultural-materials', icon: 'Sprout', description: 'Farm produce byproducts, manure, husks, seeds, and tools' },
  { name: 'Coconut Products', slug: 'coconut-products', icon: 'TreePalm', description: 'Dry coconut shells, branches, coir, husk, and copra materials' },
  { name: 'Wood and Timber', slug: 'wood-and-timber', icon: 'Trees', description: 'Reclaimed timber, planks, firewood, sawdust, and pallets' },
  { name: 'Construction Materials', slug: 'construction-materials', icon: 'HardHat', description: 'Bricks, tiles, cement bags, sand, rods, and surplus supplies' },
  { name: 'Metal and Scrap', slug: 'metal-and-scrap', icon: 'Wrench', description: 'Iron, steel, aluminium, copper, wires, and reusable metal scrap' },
  { name: 'Furniture', slug: 'furniture', icon: 'Armchair', description: 'Tables, chairs, shelves, cabinets, and home or office fixtures' },
  { name: 'Electronics', slug: 'electronics', icon: 'Cpu', description: 'Appliances, motors, cables, batteries, and working electronics' },
  { name: 'Packaging Materials', slug: 'packaging-materials', icon: 'Package', description: 'Cartons, crates, drums, gunny sacks, and plastic containers' },
  { name: 'Industrial Surplus', slug: 'industrial-surplus', icon: 'Factory', description: 'Factory machinery parts, bulk surplus stock, and workshop items' },
  { name: 'Household Items', slug: 'household-items', icon: 'Home', description: 'Everyday domestic goods, kitchenware, and useful household items' },
  { name: 'Free Items', slug: 'free-items', icon: 'Gift', description: 'Items offered completely free for pickup and reuse' },
  { name: 'Other Materials', slug: 'other-materials', icon: 'Layers', description: 'Miscellaneous reusable materials and everyday resources' },
];

export async function runMigrations(db: DbClient): Promise<void> {
  await db.exec(MIGRATION_001_SQL);

  const now = new Date().toISOString();
  const applied = await db.get<{ name: string }>('SELECT name FROM schema_migrations WHERE name = ?', [
    MIGRATION_001_NAME,
  ]);

  if (!applied) {
    await db.run('INSERT INTO schema_migrations (name, applied_at) VALUES (?, ?)', [MIGRATION_001_NAME, now]);
  }

  await runMigration002(db);
  await runMigration003(db);
  await runMigration004(db);
  await runMigration005(db);
  await runMigration006(db);

  // Ensure default platform_settings row exists (no hardcoded payment credentials)
  const settings = await db.get<{ id: string }>('SELECT id FROM platform_settings WHERE id = ?', ['default']);
  if (!settings) {
    await db.run(
      `INSERT INTO platform_settings (
        id, marketplace_name, commission_percent, require_listing_approval,
        max_listings_per_user, whatsapp_enabled, maintenance_mode, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ['default', 'SAADHO', 2.5, 0, 50, 0, 0, now]
    );
  }

  // Ensure the 12 core categories exist (no fake listings or fake users)
  for (let i = 0; i < DEFAULT_CATEGORIES.length; i++) {
    const cat = DEFAULT_CATEGORIES[i];
    const existing = await db.get<{ id: string }>('SELECT id FROM categories WHERE slug = ?', [cat.slug]);
    if (!existing) {
      await db.run(
        `INSERT INTO categories (id, name, slug, description, icon, sort_order, is_active, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`,
        [uuidv4(), cat.name, cat.slug, cat.description, cat.icon, i + 1, now, now]
      );
    }
  }
}
