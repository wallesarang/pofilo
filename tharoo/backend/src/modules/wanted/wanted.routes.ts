import { Router } from 'express';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../../database/db.js';
import { optionalAuth, requireAuth } from '../../middleware/auth.js';
import { notifyUser } from '../../services/notification.service.js';
import { badRequest, forbidden, notFound } from '../../utils/errors.js';

export const wantedRouter = Router();

const createWantedSchema = z.object({
  material_title: z.string().trim().min(3).max(160),
  category_id: z.string().min(1),
  required_quantity: z.coerce.number().positive(),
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
  target_price_rupees: z.coerce.number().min(0).optional().nullable(),
  location_text: z.string().trim().min(2).max(200),
  district: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80).default('Kerala'),
  pin_code: z.string().trim().regex(/^[0-9]{6}$/, 'PIN code must be 6 digits'),
  delivery_requirement: z.enum(['pickup', 'delivery', 'either']).default('either'),
  details: z.string().trim().max(2000).optional().nullable(),
  expires_at: z.string().optional().nullable(),
});

const respondSchema = z.object({
  offered_price_rupees: z.coerce.number().min(0),
  available_quantity: z.coerce.number().positive(),
  measurement_unit: z.string().min(1),
  message: z.string().trim().min(3).max(2000),
});

wantedRouter.get('/', optionalAuth, async (req, res, next) => {
  try {
    const db = getDb();
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(40, Math.max(1, Number(req.query.limit || 20)));
    const offset = (page - 1) * limit;

    const where: string[] = ["w.status = 'open'"];
    const params: unknown[] = [];

    if (req.query.mine === 'true' && req.user) {
      where.length = 0;
      where.push('w.buyer_id = ?');
      params.push(req.user.id);
    }

    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (q) {
      where.push('(w.material_title LIKE ? OR w.details LIKE ? OR w.district LIKE ?)');
      params.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }

    if (typeof req.query.category === 'string' && req.query.category.trim()) {
      where.push('(c.slug = ? OR w.category_id = ?)');
      params.push(req.query.category.trim(), req.query.category.trim());
    }

    const whereSql = where.join(' AND ');
    const countRow = await db.get<{ total: number }>(
      `SELECT COUNT(*) AS total FROM wanted_listings w JOIN categories c ON c.id = w.category_id WHERE ${whereSql}`,
      params
    );
    const items = await db.query(
      `SELECT w.*, c.name AS category_name, c.slug AS category_slug, u.full_name AS buyer_name,
              (SELECT COUNT(*) FROM wanted_responses wr WHERE wr.wanted_listing_id = w.id) AS response_count
       FROM wanted_listings w
       JOIN categories c ON c.id = w.category_id
       JOIN users u ON u.id = w.buyer_id
       WHERE ${whereSql}
       ORDER BY w.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    res.json({
      success: true,
      data: {
        items,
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

wantedRouter.post('/', requireAuth, async (req, res, next) => {
  try {
    const data = createWantedSchema.parse(req.body);
    const db = getDb();
    const id = uuidv4();
    const nowIso = new Date().toISOString();
    const targetPaise =
      data.target_price_rupees !== undefined && data.target_price_rupees !== null
        ? Math.round(data.target_price_rupees * 100)
        : null;

    await db.run(
      `INSERT INTO wanted_listings (
        id, buyer_id, category_id, material_title, required_quantity, measurement_unit,
        target_price_paise, location_text, district, state, pin_code, delivery_requirement,
        details, status, expires_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?, ?)`,
      [
        id,
        req.user!.id,
        data.category_id,
        data.material_title,
        data.required_quantity,
        data.measurement_unit,
        targetPaise,
        data.location_text,
        data.district,
        data.state,
        data.pin_code,
        data.delivery_requirement,
        data.details || null,
        data.expires_at || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        nowIso,
        nowIso,
      ]
    );
    const created = await db.get('SELECT * FROM wanted_listings WHERE id = ?', [id]);
    res.status(201).json({ success: true, data: created });
  } catch (err) {
    next(err);
  }
});

wantedRouter.get('/:id', optionalAuth, async (req, res, next) => {
  try {
    const db = getDb();
    const wanted = await db.get<Record<string, any>>(
      `SELECT w.*, c.name AS category_name, u.full_name AS buyer_name
       FROM wanted_listings w
       JOIN categories c ON c.id = w.category_id
       JOIN users u ON u.id = w.buyer_id
       WHERE w.id = ?`,
      [req.params.id]
    );
    if (!wanted) throw notFound('Wanted listing not found');

    let responses: unknown[] = [];
    if (req.user && (req.user.id === wanted.buyer_id || req.user.is_admin)) {
      responses = await db.query(
        `SELECT wr.*, u.full_name AS supplier_name
         FROM wanted_responses wr JOIN users u ON u.id = wr.supplier_id
         WHERE wr.wanted_listing_id = ? ORDER BY wr.created_at DESC`,
        [wanted.id]
      );
    } else if (req.user) {
      responses = await db.query(
        `SELECT wr.*, u.full_name AS supplier_name
         FROM wanted_responses wr JOIN users u ON u.id = wr.supplier_id
         WHERE wr.wanted_listing_id = ? AND wr.supplier_id = ?`,
        [wanted.id, req.user.id]
      );
    }

    res.json({ success: true, data: { ...wanted, responses } });
  } catch (err) {
    next(err);
  }
});

wantedRouter.post('/:id/respond', requireAuth, async (req, res, next) => {
  try {
    const data = respondSchema.parse(req.body);
    const db = getDb();
    const wanted = await db.get<Record<string, any>>('SELECT * FROM wanted_listings WHERE id = ?', [req.params.id]);
    if (!wanted || wanted.status !== 'open') throw badRequest('This wanted request is no longer open');
    if (wanted.buyer_id === req.user!.id) throw badRequest('You cannot respond to your own wanted request');

    const offeredPaise = Math.round(data.offered_price_rupees * 100);
    const nowIso = new Date().toISOString();
    const responseId = uuidv4();
    const convId = uuidv4();

    await db.transaction(async (tx) => {
      await tx.run(
        `INSERT INTO conversations (id, wanted_listing_id, buyer_id, seller_id, last_message_at, last_message_preview, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [convId, wanted.id, wanted.buyer_id, req.user!.id, nowIso, data.message.slice(0, 120), nowIso, nowIso]
      );
      await tx.run(
        'INSERT INTO conversation_participants (id, conversation_id, user_id, unread_count, created_at) VALUES (?, ?, ?, 1, ?)',
        [uuidv4(), convId, wanted.buyer_id, nowIso]
      );
      await tx.run(
        'INSERT INTO conversation_participants (id, conversation_id, user_id, unread_count, created_at) VALUES (?, ?, ?, 0, ?)',
        [uuidv4(), convId, req.user!.id, nowIso]
      );

      await tx.run(
        `INSERT INTO wanted_responses (
          id, wanted_listing_id, supplier_id, conversation_id, offered_price_paise,
          available_quantity, measurement_unit, message, status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
        [
          responseId,
          wanted.id,
          req.user!.id,
          convId,
          offeredPaise,
          data.available_quantity,
          data.measurement_unit,
          data.message,
          nowIso,
          nowIso,
        ]
      );

      await tx.run(
        `INSERT INTO messages (id, conversation_id, sender_id, message_type, body, status, created_at)
         VALUES (?, ?, ?, 'text', ?, 'sent', ?)`,
        [
          uuidv4(),
          convId,
          req.user!.id,
          `Supplier response for "${wanted.material_title}": ₹${(offeredPaise / 100).toLocaleString('en-IN')} for ${data.available_quantity} ${data.measurement_unit}. ${data.message}`,
          nowIso,
        ]
      );
    });

    await notifyUser({
      userId: wanted.buyer_id,
      type: 'offer_new',
      title: `New supplier response for ${wanted.material_title}`,
      body: `${req.user!.full_name} offered ${data.available_quantity} ${data.measurement_unit}`,
      linkUrl: `/messages/${convId}`,
      whatsappVars: {
        item: wanted.material_title,
        price: `₹${(offeredPaise / 100).toLocaleString('en-IN')}`,
      },
    });

    res.status(201).json({ success: true, data: { id: responseId, conversation_id: convId } });
  } catch (err) {
    next(err);
  }
});

wantedRouter.patch('/:id/close', requireAuth, async (req, res, next) => {
  try {
    const db = getDb();
    const wanted = await db.get<{ buyer_id: string }>('SELECT buyer_id FROM wanted_listings WHERE id = ?', [req.params.id]);
    if (!wanted) throw notFound();
    if (wanted.buyer_id !== req.user!.id && !req.user!.is_admin) throw forbidden();
    await db.run("UPDATE wanted_listings SET status = 'closed', updated_at = ? WHERE id = ?", [
      new Date().toISOString(),
      req.params.id,
    ]);
    res.json({ success: true, data: { status: 'closed' } });
  } catch (err) {
    next(err);
  }
});
