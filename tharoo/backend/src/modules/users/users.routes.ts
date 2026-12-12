import { Router } from 'express';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../../database/db.js';
import { requireAuth } from '../../middleware/auth.js';
import { uploadMemory } from '../../middleware/upload.js';
import { uploadMediaFile } from '../../services/storage.service.js';
import { badRequest, notFound } from '../../utils/errors.js';

export const usersRouter = Router();

const updateProfileSchema = z.object({
  full_name: z.string().trim().min(2).max(120).optional(),
  full_address: z.string().trim().min(5).max(500).optional(),
  pin_code: z.string().trim().regex(/^[0-9]{6}$/).optional(),
  district: z.string().trim().min(2).max(80).optional(),
  state: z.string().trim().min(2).max(80).optional(),
  upi_id: z.string().trim().max(120).optional().nullable(),
  bank_details: z.string().trim().max(300).optional().nullable(),
});

const prefsSchema = z.object({
  whatsapp_offers: z.boolean().optional(),
  whatsapp_orders: z.boolean().optional(),
  whatsapp_payments: z.boolean().optional(),
  whatsapp_messages: z.boolean().optional(),
  whatsapp_listings: z.boolean().optional(),
});

usersRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    const db = getDb();
    const user = await db.get<Record<string, unknown>>(
      `SELECT id, full_name, mobile_number, email, profile_image_url, email_verified, mobile_verified,
              upi_id, bank_details, created_at, updated_at
       FROM users WHERE id = ?`,
      [req.user!.id]
    );
    const address = await db.get(
      'SELECT full_address, pin_code, district, state FROM user_addresses WHERE user_id = ? AND is_primary = 1',
      [req.user!.id]
    );
    const stats = await db.get<{ active_listings: number; completed_orders: number; avg_rating: number | null; review_count: number }>(
      `SELECT
        (SELECT COUNT(*) FROM listings WHERE owner_id = ? AND status = 'active') AS active_listings,
        (SELECT COUNT(*) FROM orders WHERE (buyer_id = ? OR seller_id = ?) AND status IN ('payment_confirmed', 'completed')) AS completed_orders,
        (SELECT AVG(rating) FROM reviews WHERE reviewee_id = ?) AS avg_rating,
        (SELECT COUNT(*) FROM reviews WHERE reviewee_id = ?) AS review_count`,
      [req.user!.id, req.user!.id, req.user!.id, req.user!.id, req.user!.id]
    );

    res.json({ success: true, data: { user: { ...user, is_admin: req.user!.is_admin, address }, stats } });
  } catch (err) {
    next(err);
  }
});

usersRouter.patch('/me', requireAuth, async (req, res, next) => {
  try {
    const data = updateProfileSchema.parse(req.body);
    const db = getDb();
    const now = new Date().toISOString();

    await db.transaction(async (tx) => {
      if (data.full_name !== undefined || data.upi_id !== undefined || data.bank_details !== undefined) {
        const current = await tx.get<{ full_name: string; upi_id: string | null; bank_details: string | null }>(
          'SELECT full_name, upi_id, bank_details FROM users WHERE id = ?',
          [req.user!.id]
        );
        await tx.run(
          'UPDATE users SET full_name = ?, upi_id = ?, bank_details = ?, updated_at = ? WHERE id = ?',
          [
            data.full_name ?? current?.full_name,
            data.upi_id !== undefined ? data.upi_id : current?.upi_id,
            data.bank_details !== undefined ? data.bank_details : current?.bank_details,
            now,
            req.user!.id,
          ]
        );
      }

      if (data.full_address || data.pin_code || data.district || data.state) {
        const existingAddr = await tx.get<{
          id: string;
          full_address: string;
          pin_code: string;
          district: string;
          state: string;
        }>('SELECT * FROM user_addresses WHERE user_id = ? AND is_primary = 1', [req.user!.id]);

        if (existingAddr) {
          await tx.run(
            `UPDATE user_addresses SET full_address = ?, pin_code = ?, district = ?, state = ?, updated_at = ? WHERE id = ?`,
            [
              data.full_address ?? existingAddr.full_address,
              data.pin_code ?? existingAddr.pin_code,
              data.district ?? existingAddr.district,
              data.state ?? existingAddr.state,
              now,
              existingAddr.id,
            ]
          );
        } else {
          await tx.run(
            `INSERT INTO user_addresses (id, user_id, full_address, pin_code, district, state, is_primary, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`,
            [
              uuidv4(),
              req.user!.id,
              data.full_address || '',
              data.pin_code || '',
              data.district || '',
              data.state || 'Kerala',
              now,
              now,
            ]
          );
        }
      }
    });

    res.json({ success: true, data: { updated: true } });
  } catch (err) {
    next(err);
  }
});

usersRouter.post('/me/avatar', requireAuth, uploadMemory.single('avatar'), async (req, res, next) => {
  try {
    if (!req.file) throw badRequest('Profile image file is required');
    const uploaded = await uploadMediaFile(req.file, 'profiles', false);
    const db = getDb();
    await db.run('UPDATE users SET profile_image_url = ?, updated_at = ? WHERE id = ?', [
      uploaded.url,
      new Date().toISOString(),
      req.user!.id,
    ]);
    res.json({ success: true, data: { profile_image_url: uploaded.url } });
  } catch (err) {
    next(err);
  }
});

usersRouter.get('/me/dashboard', requireAuth, async (req, res, next) => {
  try {
    const db = getDb();
    const uid = req.user!.id;
    const summary = await db.get(
      `SELECT
        (SELECT COUNT(*) FROM listings WHERE owner_id = ? AND status = 'active') AS active_listings,
        (SELECT COUNT(*) FROM listings WHERE owner_id = ? AND status = 'pending_approval') AS pending_listings,
        (SELECT COUNT(*) FROM offers WHERE (buyer_id = ? OR seller_id = ?) AND status = 'pending') AS pending_offers,
        (SELECT COALESCE(SUM(unread_count), 0) FROM conversation_participants WHERE user_id = ?) AS unread_messages,
        (SELECT COUNT(*) FROM orders WHERE (buyer_id = ? OR seller_id = ?) AND status IN ('awaiting_payment', 'payment_submitted', 'payment_confirmed')) AS active_orders,
        (SELECT COUNT(*) FROM orders WHERE (buyer_id = ? OR seller_id = ?) AND status = 'completed') AS completed_transactions,
        (SELECT COUNT(*) FROM favourites WHERE user_id = ?) AS saved_items,
        (SELECT COUNT(*) FROM notifications WHERE user_id = ? AND is_read = 0) AS unread_notifications`,
      [uid, uid, uid, uid, uid, uid, uid, uid, uid, uid, uid]
    );
    res.json({ success: true, data: summary });
  } catch (err) {
    next(err);
  }
});

usersRouter.get('/me/notification-preferences', requireAuth, async (req, res, next) => {
  try {
    const db = getDb();
    let prefs = await db.get('SELECT * FROM notification_preferences WHERE user_id = ?', [req.user!.id]);
    if (!prefs) {
      const now = new Date().toISOString();
      await db.run('INSERT INTO notification_preferences (id, user_id, updated_at) VALUES (?, ?, ?)', [
        uuidv4(),
        req.user!.id,
        now,
      ]);
      prefs = await db.get('SELECT * FROM notification_preferences WHERE user_id = ?', [req.user!.id]);
    }
    res.json({ success: true, data: prefs });
  } catch (err) {
    next(err);
  }
});

usersRouter.patch('/me/notification-preferences', requireAuth, async (req, res, next) => {
  try {
    const data = prefsSchema.parse(req.body);
    const db = getDb();
    const now = new Date().toISOString();
    const current = (await db.get<Record<string, number>>('SELECT * FROM notification_preferences WHERE user_id = ?', [
      req.user!.id,
    ])) || {
      whatsapp_offers: 1,
      whatsapp_orders: 1,
      whatsapp_payments: 1,
      whatsapp_messages: 0,
      whatsapp_listings: 1,
    };

    await db.run(
      `UPDATE notification_preferences
       SET whatsapp_offers = ?, whatsapp_orders = ?, whatsapp_payments = ?, whatsapp_messages = ?, whatsapp_listings = ?, updated_at = ?
       WHERE user_id = ?`,
      [
        data.whatsapp_offers !== undefined ? (data.whatsapp_offers ? 1 : 0) : current.whatsapp_offers,
        data.whatsapp_orders !== undefined ? (data.whatsapp_orders ? 1 : 0) : current.whatsapp_orders,
        data.whatsapp_payments !== undefined ? (data.whatsapp_payments ? 1 : 0) : current.whatsapp_payments,
        data.whatsapp_messages !== undefined ? (data.whatsapp_messages ? 1 : 0) : current.whatsapp_messages,
        data.whatsapp_listings !== undefined ? (data.whatsapp_listings ? 1 : 0) : current.whatsapp_listings,
        now,
        req.user!.id,
      ]
    );
    const updated = await db.get('SELECT * FROM notification_preferences WHERE user_id = ?', [req.user!.id]);
    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

usersRouter.get('/:id/public', async (req, res, next) => {
  try {
    const db = getDb();
    // Never expose private mobile_number, email, or street address on public profile
    const user = await db.get<{
      id: string;
      full_name: string;
      profile_image_url: string | null;
      email_verified: number;
      mobile_verified: number;
      created_at: string;
    }>(
      `SELECT id, full_name, profile_image_url, email_verified, mobile_verified, created_at
       FROM users WHERE id = ? AND is_suspended = 0`,
      [req.params.id]
    );
    if (!user) throw notFound('User not found');

    const loc = await db.get<{ district: string; state: string }>(
      'SELECT district, state FROM user_addresses WHERE user_id = ? AND is_primary = 1',
      [user.id]
    );
    const stats = await db.get(
      `SELECT
        (SELECT COUNT(*) FROM listings WHERE owner_id = ? AND status = 'active') AS active_listings,
        (SELECT COUNT(*) FROM orders WHERE (buyer_id = ? OR seller_id = ?) AND status IN ('payment_confirmed', 'completed')) AS completed_transactions,
        (SELECT AVG(rating) FROM reviews WHERE reviewee_id = ?) AS avg_rating,
        (SELECT COUNT(*) FROM reviews WHERE reviewee_id = ?) AS review_count`,
      [user.id, user.id, user.id, user.id, user.id]
    );
    const reviews = await db.query(
      `SELECT r.id, r.rating, r.comment, r.created_at, u.full_name AS reviewer_name
       FROM reviews r JOIN users u ON u.id = r.reviewer_id
       WHERE r.reviewee_id = ? ORDER BY r.created_at DESC LIMIT 20`,
      [user.id]
    );

    res.json({
      success: true,
      data: {
        user: { ...user, district: loc?.district ?? null, state: loc?.state ?? null },
        stats,
        reviews,
      },
    });
  } catch (err) {
    next(err);
  }
});
