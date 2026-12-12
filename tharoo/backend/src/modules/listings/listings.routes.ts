import { Router } from 'express';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../../database/db.js';
import { optionalAuth, requireAuth } from '../../middleware/auth.js';
import { uploadMemory } from '../../middleware/upload.js';
import { uploadMediaFile, cleanupListingImagesOnComplete, syncUserVpsState } from '../../services/storage.service.js';
import { badRequest, forbidden, notFound } from '../../utils/errors.js';

export const listingsRouter = Router();

const createListingSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(160),
  description: z.string().trim().min(10, 'Description must be at least 10 characters').max(4000),
  category_id: z.string().min(1, 'Category is required'),
  subcategory: z.string().trim().max(100).optional().nullable(),
  condition: z.enum(['new', 'like_new', 'good', 'fair', 'used', 'scrap_reusable']),
  quantity: z.coerce.number().positive('Quantity must be greater than 0'),
  measurement_unit: z.enum([
    'piece',
    'kilogram',
    'gram',
    'ton',
    'bag',
    'bundle',
    'load',
    'litre',
    'metre',
    'square_feet',
    'other',
  ]),
  pricing_type: z.enum(['free', 'fixed', 'negotiable']),
  price_rupees: z.coerce.number().min(0).default(0),
  is_negotiable: z.boolean().default(false),
  location_text: z.string().trim().min(2).max(200),
  district: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80).default('Kerala'),
  pin_code: z.string().trim().regex(/^[0-9]{6}$/, 'PIN code must be 6 digits'),
  pickup_available: z.boolean().default(true),
  delivery_available: z.boolean().default(false),
  alternate_contact: z.string().trim().max(20).optional().nullable(),
  latitude: z.coerce.number().min(-90).max(90).optional().nullable(),
  longitude: z.coerce.number().min(-180).max(180).optional().nullable(),
  status: z.enum(['draft', 'active']).optional(),
});

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

async function geocodeAddress(query: string): Promise<{ lat: number; lng: number } | null> {
  if (process.env.NODE_ENV === 'test' || process.env.VITEST) return null;
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'THAROO-Marketplace/1.0 (https://tharoo.shop)' },
      signal: AbortSignal.timeout(3500),
    });
    const arr = (await res.json()) as Array<{ lat?: string; lon?: string }>;
    if (arr?.[0]?.lat && arr?.[0]?.lon) {
      return { lat: Number(arr[0].lat), lng: Number(arr[0].lon) };
    }
  } catch {
    // ignore geocode failure
  }
  return null;
}

const updateListingSchema = createListingSchema.partial().extend({
  status: z.enum(['draft', 'active', 'reserved', 'sold', 'expired', 'removed']).optional(),
});

listingsRouter.get('/', optionalAuth, async (req, res, next) => {
  try {
    const db = getDb();
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(48, Math.max(1, Number(req.query.limit || 20)));
    const offset = (page - 1) * limit;

    const where: string[] = ["l.status = 'active'"];
    const params: unknown[] = [];

    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (q) {
      where.push('(l.title LIKE ? OR l.description LIKE ? OR l.location_text LIKE ? OR l.district LIKE ? OR l.pin_code LIKE ?)');
      const like = `%${q}%`;
      params.push(like, like, like, like, like);
    }

    if (typeof req.query.category === 'string' && req.query.category.trim()) {
      where.push('(c.slug = ? OR l.category_id = ?)');
      params.push(req.query.category.trim(), req.query.category.trim());
    }

    if (typeof req.query.pricing_type === 'string' && ['free', 'fixed', 'negotiable'].includes(req.query.pricing_type)) {
      where.push('l.pricing_type = ?');
      params.push(req.query.pricing_type);
    } else if (req.query.free === 'true') {
      where.push("l.pricing_type = 'free'");
    } else if (req.query.paid === 'true') {
      where.push("l.pricing_type != 'free'");
    }

    if (req.query.negotiable === 'true') {
      where.push("(l.is_negotiable = 1 OR l.pricing_type = 'negotiable')");
    }

    if (typeof req.query.condition === 'string' && req.query.condition.trim()) {
      where.push('l.condition = ?');
      params.push(req.query.condition.trim());
    }

    if (typeof req.query.district === 'string' && req.query.district.trim()) {
      where.push('l.district LIKE ?');
      params.push(`%${req.query.district.trim()}%`);
    }

    if (typeof req.query.pin_code === 'string' && req.query.pin_code.trim()) {
      where.push('l.pin_code = ?');
      params.push(req.query.pin_code.trim());
    }

    if (req.query.min_price !== undefined && req.query.min_price !== '') {
      where.push('l.price_paise >= ?');
      params.push(Math.round(Number(req.query.min_price) * 100));
    }

    if (req.query.max_price !== undefined && req.query.max_price !== '') {
      where.push('l.price_paise <= ?');
      params.push(Math.round(Number(req.query.max_price) * 100));
    }

    if (req.query.min_qty !== undefined && req.query.min_qty !== '') {
      where.push('l.quantity >= ?');
      params.push(Number(req.query.min_qty));
    }

    let orderBy = 'l.created_at DESC';
    switch (req.query.sort) {
      case 'oldest':
        orderBy = 'l.created_at ASC';
        break;
      case 'price_asc':
        orderBy = 'l.price_paise ASC, l.created_at DESC';
        break;
      case 'price_desc':
        orderBy = 'l.price_paise DESC, l.created_at DESC';
        break;
      default:
        orderBy = 'l.created_at DESC';
    }

    const whereSql = where.join(' AND ');
    const countRow = await db.get<{ total: number }>(
      `SELECT COUNT(*) AS total FROM listings l JOIN categories c ON c.id = l.category_id WHERE ${whereSql}`,
      params
    );

    const rows = await db.query<Record<string, unknown>>(
      `SELECT l.*, c.name AS category_name, c.slug AS category_slug,
              u.full_name AS seller_name, u.profile_image_url AS seller_avatar,
              (SELECT url FROM listing_images li WHERE li.listing_id = l.id ORDER BY li.sort_order ASC LIMIT 1) AS primary_image
       FROM listings l
       JOIN categories c ON c.id = l.category_id
       JOIN users u ON u.id = l.owner_id
       WHERE ${whereSql}
       ORDER BY ${orderBy}
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    const userLat = req.query.lat !== undefined && req.query.lat !== '' ? Number(req.query.lat) : null;
    const userLng = req.query.lng !== undefined && req.query.lng !== '' ? Number(req.query.lng) : null;
    const radiusKm = req.query.radius_km !== undefined && req.query.radius_km !== '' ? Number(req.query.radius_km) : null;

    let enriched = rows.map((r) => {
      let distance_km: number | null = null;
      if (
        userLat !== null &&
        userLng !== null &&
        typeof r.latitude === 'number' &&
        typeof r.longitude === 'number'
      ) {
        distance_km = Math.round(haversineKm(userLat, userLng, r.latitude, r.longitude) * 10) / 10;
      }
      return { ...r, distance_km };
    });

    if (radiusKm !== null && !Number.isNaN(radiusKm) && userLat !== null && userLng !== null) {
      enriched = enriched.filter((r) => r.distance_km === null || r.distance_km <= radiusKm);
    }

    if (req.query.sort === 'nearest' && userLat !== null && userLng !== null) {
      enriched.sort((a, b) => {
        if (a.distance_km === null && b.distance_km === null) return 0;
        if (a.distance_km === null) return 1;
        if (b.distance_km === null) return -1;
        return a.distance_km - b.distance_km;
      });
    }

    res.json({
      success: true,
      data: {
        items: enriched,
        pagination: {
          page,
          limit,
          total: Number(countRow?.total ?? 0),
          totalPages: Math.ceil(Number(countRow?.total ?? 0) / limit),
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

listingsRouter.get('/me/listings', requireAuth, async (req, res, next) => {
  try {
    const db = getDb();
    const status = typeof req.query.status === 'string' && req.query.status !== 'all' ? req.query.status : null;
    const params: unknown[] = [req.user!.id];
    let sql = `SELECT l.*, c.name AS category_name, c.slug AS category_slug,
                      (SELECT url FROM listing_images li WHERE li.listing_id = l.id ORDER BY li.sort_order ASC LIMIT 1) AS primary_image
               FROM listings l JOIN categories c ON c.id = l.category_id
               WHERE l.owner_id = ?`;
    if (status) {
      sql += ' AND l.status = ?';
      params.push(status);
    }
    sql += ' ORDER BY l.created_at DESC';
    const items = await db.query(sql, params);
    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
});

listingsRouter.get('/me/favourites', requireAuth, async (req, res, next) => {
  try {
    const db = getDb();
    const items = await db.query(
      `SELECT l.*, c.name AS category_name, c.slug AS category_slug, u.full_name AS seller_name,
              (SELECT url FROM listing_images li WHERE li.listing_id = l.id ORDER BY li.sort_order ASC LIMIT 1) AS primary_image,
              f.created_at AS favourited_at
       FROM favourites f
       JOIN listings l ON l.id = f.listing_id
       JOIN categories c ON c.id = l.category_id
       JOIN users u ON u.id = l.owner_id
       WHERE f.user_id = ?
       ORDER BY f.created_at DESC`,
      [req.user!.id]
    );
    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
});

listingsRouter.post('/', requireAuth, async (req, res, next) => {
  try {
    const data = createListingSchema.parse(req.body);
    const db = getDb();

    const category = await db.get<{ id: string }>('SELECT id FROM categories WHERE id = ? AND is_active = 1', [
      data.category_id,
    ]);
    if (!category) throw badRequest('Invalid category');

    const settings = await db.get<{ require_listing_approval: number; max_listings_per_user: number }>(
      'SELECT require_listing_approval, max_listings_per_user FROM platform_settings WHERE id = ?',
      ['default']
    );

    const activeCount = await db.get<{ cnt: number }>(
      "SELECT COUNT(*) AS cnt FROM listings WHERE owner_id = ? AND status IN ('active', 'pending_approval', 'reserved')",
      [req.user!.id]
    );
    if (settings && Number(activeCount?.cnt ?? 0) >= settings.max_listings_per_user) {
      throw badRequest(`You have reached the maximum of ${settings.max_listings_per_user} active listings`);
    }

    const pricePaise = data.pricing_type === 'free' ? 0 : Math.round(data.price_rupees * 100);
    if (data.pricing_type !== 'free' && pricePaise <= 0) {
      throw badRequest('Paid listings must have a price greater than ₹0');
    }

    let status = data.status === 'draft' ? 'draft' : 'active';
    if (status === 'active' && settings?.require_listing_approval) {
      status = 'pending_approval';
    }

    let lat = data.latitude ?? null;
    let lng = data.longitude ?? null;
    if (lat === null || lng === null) {
      const geo = await geocodeAddress(`${data.location_text}, ${data.district}, ${data.pin_code}, ${data.state}, India`);
      if (geo) {
        lat = geo.lat;
        lng = geo.lng;
      }
    }

    const id = uuidv4();
    const now = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString();

    await db.run(
      `INSERT INTO listings (
        id, owner_id, category_id, subcategory, title, description, condition, quantity,
        measurement_unit, pricing_type, price_paise, is_negotiable, location_text, district,
        state, pin_code, pickup_available, delivery_available, alternate_contact, latitude, longitude, status, expires_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        req.user!.id,
        data.category_id,
        data.subcategory || null,
        data.title,
        data.description,
        data.condition,
        data.quantity,
        data.measurement_unit,
        data.pricing_type,
        pricePaise,
        data.pricing_type === 'negotiable' || data.is_negotiable ? 1 : 0,
        data.location_text,
        data.district,
        data.state,
        data.pin_code,
        data.pickup_available ? 1 : 0,
        data.delivery_available ? 1 : 0,
        data.alternate_contact || null,
        lat,
        lng,
        status,
        expiresAt,
        now,
        now,
      ]
    );

    const created = await db.get('SELECT * FROM listings WHERE id = ?', [id]);
    res.status(201).json({ success: true, data: created });
  } catch (err) {
    next(err);
  }
});

listingsRouter.get('/:id', optionalAuth, async (req, res, next) => {
  try {
    const db = getDb();
    const listing = await db.get<Record<string, unknown>>(
      `SELECT l.*, c.name AS category_name, c.slug AS category_slug,
              u.id AS seller_id, u.full_name AS seller_name, u.profile_image_url AS seller_avatar,
              u.created_at AS seller_member_since, u.email_verified AS seller_email_verified,
              u.mobile_verified AS seller_mobile_verified
       FROM listings l
       JOIN categories c ON c.id = l.category_id
       JOIN users u ON u.id = l.owner_id
       WHERE l.id = ?`,
      [req.params.id]
    );

    if (!listing) throw notFound('Listing not found');
    const isOwnerOrAdmin = req.user && (req.user.id === listing.owner_id || req.user.is_admin);
    if (listing.status === 'removed' || (listing.status !== 'active' && listing.status !== 'reserved' && listing.status !== 'sold' && !isOwnerOrAdmin)) {
      throw notFound('Listing not found');
    }

    if (!isOwnerOrAdmin) {
      await db.run('UPDATE listings SET view_count = view_count + 1 WHERE id = ?', [req.params.id]);
    }

    const images = await db.query(
      'SELECT id, url, sort_order FROM listing_images WHERE listing_id = ? ORDER BY sort_order ASC',
      [req.params.id]
    );

    let isFavourited = false;
    if (req.user) {
      const fav = await db.get('SELECT id FROM favourites WHERE user_id = ? AND listing_id = ?', [
        req.user.id,
        req.params.id,
      ]);
      isFavourited = Boolean(fav);
    }

    res.json({
      success: true,
      data: {
        ...listing,
        images,
        is_favourited: isFavourited,
      },
    });
  } catch (err) {
    next(err);
  }
});

listingsRouter.patch('/:id', requireAuth, async (req, res, next) => {
  try {
    const data = updateListingSchema.parse(req.body);
    const db = getDb();
    const existing = await db.get<Record<string, any>>('SELECT * FROM listings WHERE id = ?', [req.params.id]);
    if (!existing) throw notFound('Listing not found');
    if (existing.owner_id !== req.user!.id && !req.user!.is_admin) {
      throw forbidden('You can only edit your own listings');
    }

    const pricingType = data.pricing_type ?? existing.pricing_type;
    const pricePaise =
      pricingType === 'free'
        ? 0
        : data.price_rupees !== undefined
          ? Math.round(data.price_rupees * 100)
          : existing.price_paise;

    const now = new Date().toISOString();
    await db.run(
      `UPDATE listings SET
        title = ?, description = ?, category_id = ?, subcategory = ?, condition = ?,
        quantity = ?, measurement_unit = ?, pricing_type = ?, price_paise = ?, is_negotiable = ?,
        location_text = ?, district = ?, state = ?, pin_code = ?, pickup_available = ?,
        delivery_available = ?, status = ?, updated_at = ?
       WHERE id = ?`,
      [
        data.title ?? existing.title,
        data.description ?? existing.description,
        data.category_id ?? existing.category_id,
        data.subcategory !== undefined ? data.subcategory : existing.subcategory,
        data.condition ?? existing.condition,
        data.quantity ?? existing.quantity,
        data.measurement_unit ?? existing.measurement_unit,
        pricingType,
        pricePaise,
        data.is_negotiable !== undefined ? (data.is_negotiable ? 1 : 0) : existing.is_negotiable,
        data.location_text ?? existing.location_text,
        data.district ?? existing.district,
        data.state ?? existing.state,
        data.pin_code ?? existing.pin_code,
        data.pickup_available !== undefined ? (data.pickup_available ? 1 : 0) : existing.pickup_available,
        data.delivery_available !== undefined ? (data.delivery_available ? 1 : 0) : existing.delivery_available,
        data.status ?? existing.status,
        now,
        req.params.id,
      ]
    );

    const updated = await db.get<Record<string, any>>('SELECT * FROM listings WHERE id = ?', [req.params.id]);
    if (data.status === 'sold' && updated) {
      await cleanupListingImagesOnComplete(existing.owner_id, String(req.params.id), Number(updated.price_paise || 0));
    } else {
      void syncUserVpsState(existing.owner_id);
    }
    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

listingsRouter.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    const db = getDb();
    const existing = await db.get<{ owner_id: string }>('SELECT owner_id FROM listings WHERE id = ?', [req.params.id]);
    if (!existing) throw notFound('Listing not found');
    if (existing.owner_id !== req.user!.id && !req.user!.is_admin) {
      throw forbidden('You can only delete your own listings');
    }
    await db.run("UPDATE listings SET status = 'removed', updated_at = ? WHERE id = ?", [
      new Date().toISOString(),
      req.params.id,
    ]);
    res.json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});

listingsRouter.post('/:id/images', requireAuth, uploadMemory.array('images', 3), async (req, res, next) => {
  try {
    const db = getDb();
    const listing = await db.get<{ owner_id: string }>('SELECT owner_id FROM listings WHERE id = ?', [req.params.id]);
    if (!listing) throw notFound('Listing not found');
    if (listing.owner_id !== req.user!.id && !req.user!.is_admin) {
      throw forbidden('You can only upload images to your own listings');
    }

    const files = (req.files as Express.Multer.File[]) || [];
    if (files.length === 0) throw badRequest('At least one image file is required');

    const existingCount = await db.get<{ cnt: number }>(
      'SELECT COUNT(*) AS cnt FROM listing_images WHERE listing_id = ?',
      [req.params.id]
    );
    if (Number(existingCount?.cnt ?? 0) + files.length > 3) {
      throw badRequest('Maximum 3 images allowed per listing');
    }

    const currentMax = await db.get<{ max_order: number | null }>(
      'SELECT MAX(sort_order) AS max_order FROM listing_images WHERE listing_id = ?',
      [req.params.id]
    );
    let sortOrder = Number(currentMax?.max_order ?? -1) + 1;
    const now = new Date().toISOString();
    const inserted = [];

    for (const file of files) {
      const uploaded = await uploadMediaFile(file, 'listings', false, {
        userId: listing.owner_id,
        listingId: String(req.params.id),
      });
      const imgId = uuidv4();
      await db.run(
        'INSERT INTO listing_images (id, listing_id, url, storage_key, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        [imgId, req.params.id, uploaded.url, uploaded.storageKey, sortOrder++, now]
      );
      inserted.push({ id: imgId, url: uploaded.url, sort_order: sortOrder - 1 });
    }

    res.status(201).json({ success: true, data: inserted });
  } catch (err) {
    next(err);
  }
});

listingsRouter.delete('/:id/images/:imageId', requireAuth, async (req, res, next) => {
  try {
    const db = getDb();
    const listing = await db.get<{ owner_id: string }>('SELECT owner_id FROM listings WHERE id = ?', [req.params.id]);
    if (!listing) throw notFound('Listing not found');
    if (listing.owner_id !== req.user!.id && !req.user!.is_admin) throw forbidden();

    await db.run('DELETE FROM listing_images WHERE id = ? AND listing_id = ?', [req.params.imageId, req.params.id]);
    res.json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});

listingsRouter.post('/:id/favourite', requireAuth, async (req, res, next) => {
  try {
    const db = getDb();
    const listing = await db.get<{ id: string }>('SELECT id FROM listings WHERE id = ?', [req.params.id]);
    if (!listing) throw notFound('Listing not found');

    const existing = await db.get<{ id: string }>('SELECT id FROM favourites WHERE user_id = ? AND listing_id = ?', [
      req.user!.id,
      req.params.id,
    ]);

    if (existing) {
      await db.run('DELETE FROM favourites WHERE id = ?', [existing.id]);
      await db.run('UPDATE listings SET favourite_count = MAX(0, favourite_count - 1) WHERE id = ?', [req.params.id]);
      return res.json({ success: true, data: { favourited: false } });
    }

    await db.run('INSERT INTO favourites (id, user_id, listing_id, created_at) VALUES (?, ?, ?, ?)', [
      uuidv4(),
      req.user!.id,
      req.params.id,
      new Date().toISOString(),
    ]);
    await db.run('UPDATE listings SET favourite_count = favourite_count + 1 WHERE id = ?', [req.params.id]);
    res.json({ success: true, data: { favourited: true } });
  } catch (err) {
    next(err);
  }
});
