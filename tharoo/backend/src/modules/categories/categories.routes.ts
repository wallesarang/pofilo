import { Router } from 'express';
import { getDb } from '../../database/db.js';

export const categoriesRouter = Router();

categoriesRouter.get('/', async (_req, res, next) => {
  try {
    const db = getDb();
    const categories = await db.query(
      `SELECT c.id, c.name, c.slug, c.description, c.icon, c.sort_order,
              (SELECT COUNT(*) FROM listings l WHERE l.category_id = c.id AND l.status = 'active') AS active_listing_count
       FROM categories c
       WHERE c.is_active = 1
       ORDER BY c.sort_order ASC, c.name ASC`
    );
    res.set('Cache-Control', 'public, max-age=60');
    res.json({ success: true, data: categories });
  } catch (err) {
    next(err);
  }
});
