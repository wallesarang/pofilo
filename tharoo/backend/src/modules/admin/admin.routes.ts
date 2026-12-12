import { Router } from 'express';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../../database/db.js';
import { requireAdmin } from '../../middleware/auth.js';
import { uploadMemory } from '../../middleware/upload.js';
import { uploadMediaFile } from '../../services/storage.service.js';
import { notifyUser } from '../../services/notification.service.js';
import { sendWhatsAppNotification } from '../../services/whatsapp.service.js';
import { emitToUser } from '../../realtime/socket.js';
import { badRequest, notFound } from '../../utils/errors.js';
import { env } from '../../config/env.js';

export const adminRouter = Router();
adminRouter.use(requireAdmin);

async function writeAuditLog(
  adminUserId: string,
  action: string,
  entityType: string,
  entityId: string | null,
  details: unknown,
  ip: string | undefined
) {
  if (!adminUserId || adminUserId === 'portfolio-admin') return;
  try {
    const db = getDb();
    await db.run(
      `INSERT INTO audit_logs (id, admin_user_id, action, entity_type, entity_id, details_json, ip_address, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [uuidv4(), adminUserId, action, entityType, entityId, JSON.stringify(details ?? {}), ip || null, new Date().toISOString()]
    );
  } catch (err) {
    console.warn('[AUDIT_LOG_SKIPPED]:', (err as Error)?.message);
  }
}

adminRouter.get('/overview', async (_req, res, next) => {
  try {
    const db = getDb();
    const stats = await db.get(
      `SELECT
        (SELECT COUNT(*) FROM users) AS registered_users,
        (SELECT COUNT(*) FROM listings WHERE status = 'active') AS active_listings,
        (SELECT COUNT(*) FROM listings WHERE status = 'pending_approval') AS pending_approvals,
        (SELECT COUNT(*) FROM orders WHERE status IN ('awaiting_payment', 'payment_submitted', 'payment_confirmed')) AS active_orders,
        (SELECT COUNT(*) FROM payment_submissions WHERE status = 'pending') AS pending_payment_verifications,
        (SELECT COUNT(*) FROM seller_payouts WHERE status IN ('pending', 'processing')) AS pending_seller_payouts,
        (SELECT COUNT(*) FROM orders WHERE status = 'completed') AS completed_transactions,
        (SELECT COALESCE(SUM(platform_fee_paise), 0) FROM orders WHERE status IN ('payment_confirmed', 'completed')) AS platform_revenue_paise,
        (SELECT COUNT(*) FROM reports WHERE status = 'open') AS open_reports`
    );
    res.json({ success: true, data: stats });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/users', async (req, res, next) => {
  try {
    const db = getDb();
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const params: unknown[] = [];
    let where = '1=1';
    if (q) {
      where = '(u.full_name LIKE ? OR u.email LIKE ? OR u.mobile_number LIKE ?)';
      params.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }
    const users = await db.query(
      `SELECT u.id, u.full_name, u.mobile_number, u.email, u.email_verified, u.mobile_verified,
              u.is_suspended, u.suspended_reason, u.created_at,
              a.district, a.state, a.pin_code,
              (SELECT COUNT(*) FROM listings l WHERE l.owner_id = u.id) AS listing_count,
              (SELECT role FROM admin_users au WHERE au.user_id = u.id AND au.is_active = 1) AS admin_role
       FROM users u
       LEFT JOIN user_addresses a ON a.user_id = u.id AND a.is_primary = 1
       WHERE ${where}
       ORDER BY u.created_at DESC LIMIT 100`,
      params
    );
    res.json({ success: true, data: users });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/users/:id/suspend', async (req, res, next) => {
  try {
    const schema = z.object({ suspended: z.boolean(), reason: z.string().trim().max(300).optional() });
    const data = schema.parse(req.body);
    const db = getDb();
    const now = new Date().toISOString();
    await db.run('UPDATE users SET is_suspended = ?, suspended_reason = ?, updated_at = ? WHERE id = ?', [
      data.suspended ? 1 : 0,
      data.suspended ? data.reason || 'Suspended by administrator' : null,
      now,
      req.params.id,
    ]);
    if (data.suspended) {
      await db.run('UPDATE user_sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL', [now, req.params.id]);
    }
    await writeAuditLog(req.user!.id, data.suspended ? 'user.suspend' : 'user.reactivate', 'user', req.params.id, data, req.ip);
    res.json({ success: true, data: { suspended: data.suspended } });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/listings', async (req, res, next) => {
  try {
    const db = getDb();
    const status = typeof req.query.status === 'string' && req.query.status !== 'all' ? req.query.status : null;
    const params: unknown[] = [];
    let sql = `SELECT l.*, c.name AS category_name, u.full_name AS owner_name, u.mobile_number AS owner_mobile,
                      (SELECT url FROM listing_images li WHERE li.listing_id = l.id ORDER BY li.sort_order ASC LIMIT 1) AS primary_image
               FROM listings l
               JOIN categories c ON c.id = l.category_id
               JOIN users u ON u.id = l.owner_id`;
    if (status) {
      sql += ' WHERE l.status = ?';
      params.push(status);
    }
    sql += ' ORDER BY l.created_at DESC LIMIT 100';
    const items = await db.query(sql, params);
    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/listings/:id/approve', async (req, res, next) => {
  try {
    const db = getDb();
    const listing = await db.get<{ id: string; owner_id: string; title: string }>(
      'SELECT id, owner_id, title FROM listings WHERE id = ?',
      [req.params.id]
    );
    if (!listing) throw notFound('Listing not found');
    await db.run("UPDATE listings SET status = 'active', rejection_reason = NULL, updated_at = ? WHERE id = ?", [
      new Date().toISOString(),
      listing.id,
    ]);
    await writeAuditLog(req.user!.id, 'listing.approve', 'listing', listing.id, {}, req.ip);
    await notifyUser({
      userId: listing.owner_id,
      type: 'listing_approved',
      title: 'Listing approved',
      body: `Your listing "${listing.title}" is now live.`,
      linkUrl: `/listing/${listing.id}`,
      whatsappVars: { item: listing.title },
    });
    res.json({ success: true, data: { status: 'active' } });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/listings/:id/reject', async (req, res, next) => {
  try {
    const reason = String(req.body?.reason || 'Does not meet marketplace guidelines').slice(0, 300);
    const db = getDb();
    const listing = await db.get<{ id: string; owner_id: string; title: string }>(
      'SELECT id, owner_id, title FROM listings WHERE id = ?',
      [req.params.id]
    );
    if (!listing) throw notFound('Listing not found');
    await db.run("UPDATE listings SET status = 'rejected', rejection_reason = ?, updated_at = ? WHERE id = ?", [
      reason,
      new Date().toISOString(),
      listing.id,
    ]);
    await writeAuditLog(req.user!.id, 'listing.reject', 'listing', listing.id, { reason }, req.ip);
    await notifyUser({
      userId: listing.owner_id,
      type: 'listing_rejected',
      title: 'Listing requires changes',
      body: `Your listing "${listing.title}" was rejected: ${reason}`,
      linkUrl: '/my-listings',
      whatsappVars: { item: listing.title },
    });
    res.json({ success: true, data: { status: 'rejected' } });
  } catch (err) {
    next(err);
  }
});

adminRouter.delete('/listings/:id', async (req, res, next) => {
  try {
    const db = getDb();
    await db.run("UPDATE listings SET status = 'removed', updated_at = ? WHERE id = ?", [
      new Date().toISOString(),
      req.params.id,
    ]);
    await writeAuditLog(req.user!.id, 'listing.remove', 'listing', req.params.id, {}, req.ip);
    res.json({ success: true, data: { status: 'removed' } });
  } catch (err) {
    next(err);
  }
});

export async function postPaymentConfirmedChatMessage(order: Record<string, any>) {
  try {
    const db = getDb();
    const conv = await db.get<{ id: string }>(
      `SELECT id FROM conversations
       WHERE listing_id = ?
         AND ((buyer_id = ? AND seller_id = ?) OR (buyer_id = ? AND seller_id = ?))
       ORDER BY updated_at DESC LIMIT 1`,
      [order.listing_id, order.buyer_id, order.seller_id, order.seller_id, order.buyer_id]
    );
    if (!conv) return;

    const msgId = uuidv4();
    const nowIso = new Date().toISOString();
    const body = `Payment received & confirmed for Order ${order.order_number} ✓ Seller payout will be credited to bank/UPI account within 3 hours (max 24 hours).`;
    await db.run(
      `INSERT INTO messages (id, conversation_id, sender_id, body, message_type, status, created_at)
       VALUES (?, ?, ?, ?, 'order', 'sent', ?)`,
      [msgId, conv.id, order.buyer_id, body, nowIso]
    );
    await db.run('UPDATE conversations SET last_message_at = ?, updated_at = ? WHERE id = ?', [nowIso, nowIso, conv.id]);

    const message = {
      id: msgId,
      conversation_id: conv.id,
      sender_id: order.buyer_id,
      body,
      message_type: 'order',
      status: 'sent',
      created_at: nowIso,
      attachments: [],
    };
    emitToUser(order.buyer_id, 'message:new', { conversationId: conv.id, message });
    emitToUser(order.seller_id, 'message:new', { conversationId: conv.id, message });
  } catch (err) {
    console.warn('[CHAT_PAYMENT_MSG_SKIPPED]:', (err as Error)?.message);
  }
}

const adminOrderOtps = new Map<string, { code: string; expiresAt: number }>();

adminRouter.get('/orders', async (_req, res, next) => {
  try {
    const db = getDb();
    const orders = await db.query(
      `SELECT o.*, b.full_name AS buyer_name, b.mobile_number AS buyer_mobile,
              s.full_name AS seller_name, s.mobile_number AS seller_mobile,
              sp.status AS payout_status
       FROM orders o
       JOIN users b ON b.id = o.buyer_id
       JOIN users s ON s.id = o.seller_id
       LEFT JOIN seller_payouts sp ON sp.order_id = o.id
       ORDER BY o.created_at DESC LIMIT 100`
    );
    res.json({ success: true, data: orders });
  } catch (err) {
    next(err);
  }
});

// 2-Step Verification (OTP) for Admin "Mark Paid" on an Order
adminRouter.post('/orders/:id/mark-paid/request-otp', async (req, res, next) => {
  try {
    const db = getDb();
    const order = await db.get<Record<string, any>>('SELECT * FROM orders WHERE id = ?', [req.params.id]);
    if (!order) throw notFound('Order not found');

    const code = String(Math.floor(100000 + Math.random() * 900000));
    adminOrderOtps.set(order.id, { code, expiresAt: Date.now() + 5 * 60 * 1000 });

    console.info(`[THAROO ADMIN OTP] Order ${order.order_number} Mark-Paid OTP: ${code}`);

    const settings = await db.get<{ contact_phone: string | null }>(
      'SELECT contact_phone FROM platform_settings WHERE id = ?',
      ['default']
    );
    const adminPhone = (settings?.contact_phone || '7034624263').replace(/[^\d+]/g, '');

    await sendWhatsAppNotification(adminPhone, 'access_key', {
      key: `${code} (Admin Mark-Paid for ${order.order_number})`,
    }).catch((err) => {
      console.warn('[THAROO ADMIN OTP WHATSAPP ERROR]:', err?.message || err);
    });

    res.json({
      success: true,
      data: {
        sent: true,
        sent_to: adminPhone,
        expires_in_seconds: 300,
        message: `Admin OTP sent to WhatsApp (${adminPhone}) for ${order.order_number} (valid 5 min).`,
      },
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/orders/:id/mark-paid/verify-otp', async (req, res, next) => {
  try {
    const schema = z.object({ otp: z.string().trim().length(6, 'Enter the 6-digit OTP') });
    const { otp } = schema.parse(req.body);
    const db = getDb();
    const order = await db.get<Record<string, any>>('SELECT * FROM orders WHERE id = ?', [req.params.id]);
    if (!order) throw notFound('Order not found');

    const entry = adminOrderOtps.get(order.id);
    if (!entry || entry.expiresAt < Date.now()) {
      adminOrderOtps.delete(order.id);
      throw badRequest('OTP expired or not requested. Please request a new OTP.');
    }
    if (entry.code !== otp) {
      throw badRequest('Invalid OTP. Please check and try again.');
    }
    adminOrderOtps.delete(order.id);

    const nowIso = new Date().toISOString();
    await db.transaction(async (tx) => {
      await tx.run("UPDATE orders SET status = 'payment_confirmed', updated_at = ? WHERE id = ?", [nowIso, order.id]);
      const existingPayout = await tx.get('SELECT id FROM seller_payouts WHERE order_id = ?', [order.id]);
      if (!existingPayout && Number(order.agreed_price_paise) > 0) {
        const seller = await tx.get<{ upi_id: string | null; bank_details: string | null }>(
          'SELECT upi_id, bank_details FROM users WHERE id = ?',
          [order.seller_id]
        );
        await tx.run(
          `INSERT INTO seller_payouts (id, order_id, seller_id, payout_amount_paise, destination_upi_or_bank, status, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, 'pending', ?, ?)`,
          [
            uuidv4(),
            order.id,
            order.seller_id,
            order.agreed_price_paise,
            seller?.upi_id || seller?.bank_details || null,
            nowIso,
            nowIso,
          ]
        );
      }
    });

    await writeAuditLog(req.user!.id, 'order.mark_paid_otp', 'order', order.id, { order_number: order.order_number }, req.ip);
    await postPaymentConfirmedChatMessage(order);
    emitToUser(order.buyer_id, 'order:updated', { orderId: order.id, status: 'payment_confirmed' });
    emitToUser(order.seller_id, 'order:updated', { orderId: order.id, status: 'payment_confirmed' });

    await notifyUser({
      userId: order.buyer_id,
      type: 'payment_verified',
      title: `Payment done for ${order.order_number}`,
      body: 'Your payment has been confirmed. Your order is now active.',
      linkUrl: `/my-orders?order=${order.id}`,
      whatsappVars: { orderNumber: order.order_number },
    });
    await notifyUser({
      userId: order.seller_id,
      type: 'payment_verified',
      title: `Buyer payment confirmed for ${order.order_number}`,
      body: 'Buyer payment confirmed! Your payout will arrive within 3 hours (max 24 hours).',
      linkUrl: `/my-sales?order=${order.id}`,
      whatsappVars: { orderNumber: order.order_number },
    });

    res.json({ success: true, data: { status: 'payment_confirmed' } });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/payments', async (req, res, next) => {
  try {
    const db = getDb();
    const status = typeof req.query.status === 'string' && req.query.status !== 'all' ? req.query.status : null;
    const params: unknown[] = [];
    let sql = `SELECT ps.*, o.order_number, o.item_title, o.total_payable_paise, o.agreed_price_paise,
                      o.platform_fee_paise, o.status AS order_status,
                      b.full_name AS buyer_name, b.mobile_number AS buyer_mobile, b.email AS buyer_email,
                      s.full_name AS seller_name, s.mobile_number AS seller_mobile, s.upi_id AS seller_upi_id
               FROM payment_submissions ps
               JOIN orders o ON o.id = ps.order_id
               JOIN users b ON b.id = o.buyer_id
               JOIN users s ON s.id = o.seller_id`;
    if (status) {
      sql += ' WHERE ps.status = ?';
      params.push(status);
    }
    sql += ' ORDER BY ps.created_at DESC LIMIT 100';
    const items = await db.query(sql, params);
    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/payments/:submissionId/verify', async (req, res, next) => {
  try {
    const schema = z.object({
      decision: z.enum(['confirmed', 'rejected', 'needs_info']),
      notes: z.string().trim().max(500).optional(),
    });
    const data = schema.parse(req.body);
    const db = getDb();

    const submission = await db.get<Record<string, any>>('SELECT * FROM payment_submissions WHERE id = ?', [
      req.params.submissionId,
    ]);
    if (!submission) throw notFound('Payment submission not found');

    const order = await db.get<Record<string, any>>('SELECT * FROM orders WHERE id = ?', [submission.order_id]);
    if (!order) throw notFound('Order not found');

    const nowIso = new Date().toISOString();

    await db.transaction(async (tx) => {
      await tx.run('UPDATE payment_submissions SET status = ?, updated_at = ? WHERE id = ?', [
        data.decision,
        nowIso,
        submission.id,
      ]);

      await tx.run(
        `INSERT INTO payment_verifications (id, payment_submission_id, order_id, admin_user_id, decision, notes, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [uuidv4(), submission.id, order.id, req.user!.id, data.decision, data.notes || null, nowIso]
      );

      if (data.decision === 'confirmed') {
        await tx.run("UPDATE orders SET status = 'payment_confirmed', updated_at = ? WHERE id = ?", [nowIso, order.id]);

        const seller = await tx.get<{ upi_id: string | null; bank_details: string | null }>(
          'SELECT upi_id, bank_details FROM users WHERE id = ?',
          [order.seller_id]
        );
        const existingPayout = await tx.get('SELECT id FROM seller_payouts WHERE order_id = ?', [order.id]);
        if (!existingPayout) {
          await tx.run(
            `INSERT INTO seller_payouts (id, order_id, seller_id, payout_amount_paise, destination_upi_or_bank, status, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, 'pending', ?, ?)`,
            [
              uuidv4(),
              order.id,
              order.seller_id,
              order.agreed_price_paise,
              seller?.upi_id || seller?.bank_details || null,
              nowIso,
              nowIso,
            ]
          );
        }

        await tx.run(
          `INSERT INTO transactions (id, order_id, user_id, type, amount_paise, reference, status, created_at)
           VALUES (?, ?, ?, 'buyer_payment', ?, ?, 'confirmed', ?)`,
          [uuidv4(), order.id, order.buyer_id, submission.amount_paise, submission.upi_reference, nowIso]
        );
      } else if (data.decision === 'rejected') {
        await tx.run("UPDATE orders SET status = 'payment_rejected', updated_at = ? WHERE id = ?", [nowIso, order.id]);
      }
    });

    await writeAuditLog(
      req.user!.id,
      `payment.${data.decision}`,
      'payment_submission',
      submission.id,
      { order_id: order.id, order_number: order.order_number, notes: data.notes },
      req.ip
    );

    if (data.decision === 'confirmed') {
      await postPaymentConfirmedChatMessage(order);
      emitToUser(order.buyer_id, 'order:updated', { orderId: order.id, status: 'payment_confirmed' });
      emitToUser(order.seller_id, 'order:updated', { orderId: order.id, status: 'payment_confirmed' });

      await notifyUser({
        userId: order.buyer_id,
        type: 'payment_verified',
        title: `Payment done for ${order.order_number}`,
        body: 'Your payment has been confirmed. Your order is now active.',
        linkUrl: '/my-orders',
        whatsappVars: { orderNumber: order.order_number },
      });
      await notifyUser({
        userId: order.seller_id,
        type: 'payment_verified',
        title: `Buyer payment confirmed for ${order.order_number}`,
        body: 'Buyer payment confirmed! Your payout will arrive within 3 hours (max 24 hours).',
        linkUrl: '/my-sales',
        whatsappVars: { orderNumber: order.order_number },
      });
    } else {
      await notifyUser({
        userId: order.buyer_id,
        type: 'payment_verified',
        title: `Payment update for ${order.order_number}`,
        body:
          data.decision === 'rejected'
            ? `Your payment proof was rejected: ${data.notes || 'Please re-submit valid details.'}`
            : `Additional information requested: ${data.notes || 'Please check your order.'}`,
        linkUrl: '/my-orders',
      });
    }

    res.json({ success: true, data: { decision: data.decision } });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/payouts', async (_req, res, next) => {
  try {
    const db = getDb();
    const payouts = await db.query(
      `SELECT sp.*, o.order_number, o.item_title, s.full_name AS seller_name,
              s.mobile_number AS seller_mobile, s.upi_id AS seller_upi_id, s.bank_details AS seller_bank_details
       FROM seller_payouts sp
       JOIN orders o ON o.id = sp.order_id
       JOIN users s ON s.id = sp.seller_id
       ORDER BY sp.created_at DESC LIMIT 100`
    );
    res.json({ success: true, data: payouts });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/payouts/:id', async (req, res, next) => {
  try {
    const schema = z.object({
      status: z.enum(['pending', 'processing', 'paid', 'failed', 'cancelled']),
      destination_upi_or_bank: z.string().trim().max(300).optional(),
      transaction_reference: z.string().trim().max(150).optional(),
      payout_date: z.string().trim().optional(),
      notes: z.string().trim().max(500).optional(),
    });
    const data = schema.parse(req.body);
    const db = getDb();

    const payout = await db.get<Record<string, any>>('SELECT * FROM seller_payouts WHERE id = ?', [req.params.id]);
    if (!payout) throw notFound('Payout record not found');
    if (data.status === 'paid' && !data.transaction_reference && !payout.transaction_reference) {
      throw badRequest('Transaction reference is required to mark a payout as paid');
    }

    const nowIso = new Date().toISOString();
    await db.transaction(async (tx) => {
      await tx.run(
        `UPDATE seller_payouts SET status = ?, destination_upi_or_bank = ?, transaction_reference = ?,
         payout_date = ?, notes = ?, updated_by_admin_id = ?, updated_at = ? WHERE id = ?`,
        [
          data.status,
          data.destination_upi_or_bank ?? payout.destination_upi_or_bank,
          data.transaction_reference ?? payout.transaction_reference,
          data.payout_date ?? (data.status === 'paid' ? nowIso : payout.payout_date),
          data.notes ?? payout.notes,
          req.user!.id,
          nowIso,
          payout.id,
        ]
      );

      if (data.status === 'paid') {
        await tx.run(
          `INSERT INTO transactions (id, order_id, user_id, type, amount_paise, reference, status, created_at)
           VALUES (?, ?, ?, 'seller_payout', ?, ?, 'paid', ?)`,
          [uuidv4(), payout.order_id, payout.seller_id, payout.payout_amount_paise, data.transaction_reference || payout.transaction_reference, nowIso]
        );
      }
    });

    await writeAuditLog(req.user!.id, 'payout.update', 'seller_payout', payout.id, data, req.ip);

    const order = await db.get<{ order_number: string }>('SELECT order_number FROM orders WHERE id = ?', [payout.order_id]);
    await notifyUser({
      userId: payout.seller_id,
      type: 'payout_updated',
      title: `Payout ${data.status} for ${order?.order_number || 'order'}`,
      body: `Your seller payout status is now ${data.status}.`,
      linkUrl: '/my-sales',
      whatsappVars: { orderNumber: order?.order_number || '', status: data.status },
    });

    const updated = await db.get('SELECT * FROM seller_payouts WHERE id = ?', [payout.id]);
    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/reports', async (_req, res, next) => {
  try {
    const db = getDb();
    const reports = await db.query(
      `SELECT r.*, u.full_name AS reporter_name, u.email AS reporter_email
       FROM reports r JOIN users u ON u.id = r.reporter_id
       ORDER BY r.created_at DESC LIMIT 100`
    );
    res.json({ success: true, data: reports });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/reports/:id', async (req, res, next) => {
  try {
    const schema = z.object({
      status: z.enum(['open', 'reviewing', 'resolved', 'dismissed']),
      resolution_notes: z.string().trim().max(500).optional(),
    });
    const data = schema.parse(req.body);
    const db = getDb();
    await db.run(
      'UPDATE reports SET status = ?, resolution_notes = ?, resolved_by_admin_id = ?, updated_at = ? WHERE id = ?',
      [data.status, data.resolution_notes || null, req.user!.id, new Date().toISOString(), req.params.id]
    );
    await writeAuditLog(req.user!.id, 'report.update', 'report', req.params.id, data, req.ip);
    res.json({ success: true, data: { status: data.status } });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/categories', async (_req, res, next) => {
  try {
    const db = getDb();
    const categories = await db.query('SELECT * FROM categories ORDER BY sort_order ASC, name ASC');
    res.json({ success: true, data: categories });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/categories', async (req, res, next) => {
  try {
    const schema = z.object({
      name: z.string().trim().min(2).max(100),
      slug: z.string().trim().min(2).max(100),
      description: z.string().trim().max(300).optional(),
      icon: z.string().trim().max(50).optional(),
      sort_order: z.coerce.number().int().default(0),
    });
    const data = schema.parse(req.body);
    const db = getDb();
    const id = uuidv4();
    const now = new Date().toISOString();
    await db.run(
      `INSERT INTO categories (id, name, slug, description, icon, sort_order, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`,
      [id, data.name, data.slug, data.description || null, data.icon || 'Layers', data.sort_order, now, now]
    );
    await writeAuditLog(req.user!.id, 'category.create', 'category', id, data, req.ip);
    const created = await db.get('SELECT * FROM categories WHERE id = ?', [id]);
    res.status(201).json({ success: true, data: created });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/categories/:id', async (req, res, next) => {
  try {
    const schema = z.object({
      name: z.string().trim().min(2).max(100).optional(),
      description: z.string().trim().max(300).optional(),
      is_active: z.boolean().optional(),
      sort_order: z.coerce.number().int().optional(),
    });
    const data = schema.parse(req.body);
    const db = getDb();
    const current = await db.get<Record<string, any>>('SELECT * FROM categories WHERE id = ?', [req.params.id]);
    if (!current) throw notFound('Category not found');

    await db.run(
      'UPDATE categories SET name = ?, description = ?, is_active = ?, sort_order = ?, updated_at = ? WHERE id = ?',
      [
        data.name ?? current.name,
        data.description ?? current.description,
        data.is_active !== undefined ? (data.is_active ? 1 : 0) : current.is_active,
        data.sort_order ?? current.sort_order,
        new Date().toISOString(),
        req.params.id,
      ]
    );
    await writeAuditLog(req.user!.id, 'category.update', 'category', req.params.id, data, req.ip);
    const updated = await db.get('SELECT * FROM categories WHERE id = ?', [req.params.id]);
    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/settings', async (_req, res, next) => {
  try {
    const db = getDb();
    const settings = await db.get('SELECT * FROM platform_settings WHERE id = ?', ['default']);
    res.json({
      success: true,
      data: {
        ...settings,
        whatsapp_env_configured: env.whatsapp.isConfigured,
        r2_env_configured: env.r2.isConfigured,
      },
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/settings', async (req, res, next) => {
  try {
    const schema = z.object({
      marketplace_name: z.string().trim().min(2).max(80).optional(),
      contact_email: z.string().trim().email().optional().or(z.literal('')).nullable(),
      contact_phone: z.string().trim().max(30).optional().nullable(),
      upi_id: z.string().trim().max(120).optional().nullable(),
      upi_display_name: z.string().trim().max(120).optional().nullable(),
      payment_instructions: z.string().trim().max(1000).optional().nullable(),
      commission_percent: z.coerce.number().min(0).max(50).optional(),
      require_listing_approval: z.boolean().optional(),
      max_listings_per_user: z.coerce.number().int().min(1).max(1000).optional(),
      whatsapp_enabled: z.boolean().optional(),
      maintenance_mode: z.boolean().optional(),
    });
    const data = schema.parse(req.body);
    const db = getDb();
    const current = await db.get<Record<string, any>>('SELECT * FROM platform_settings WHERE id = ?', ['default']);
    const now = new Date().toISOString();

    await db.run(
      `UPDATE platform_settings SET
        marketplace_name = ?, contact_email = ?, contact_phone = ?, upi_id = ?, upi_display_name = ?,
        payment_instructions = ?, commission_percent = ?, require_listing_approval = ?,
        max_listings_per_user = ?, whatsapp_enabled = ?, maintenance_mode = ?, updated_at = ?
       WHERE id = 'default'`,
      [
        data.marketplace_name ?? current?.marketplace_name ?? 'SAADHO',
        data.contact_email !== undefined ? data.contact_email || null : current?.contact_email,
        data.contact_phone !== undefined ? data.contact_phone || null : current?.contact_phone,
        data.upi_id !== undefined ? data.upi_id || null : current?.upi_id,
        data.upi_display_name !== undefined ? data.upi_display_name || null : current?.upi_display_name,
        data.payment_instructions !== undefined ? data.payment_instructions || null : current?.payment_instructions,
        data.commission_percent ?? current?.commission_percent ?? 2.5,
        data.require_listing_approval !== undefined
          ? data.require_listing_approval
            ? 1
            : 0
          : current?.require_listing_approval ?? 0,
        data.max_listings_per_user ?? current?.max_listings_per_user ?? 50,
        data.whatsapp_enabled !== undefined ? (data.whatsapp_enabled ? 1 : 0) : current?.whatsapp_enabled ?? 0,
        data.maintenance_mode !== undefined ? (data.maintenance_mode ? 1 : 0) : current?.maintenance_mode ?? 0,
        now,
      ]
    );
    await writeAuditLog(req.user!.id, 'settings.update', 'platform_settings', 'default', data, req.ip);
    const updated = await db.get('SELECT * FROM platform_settings WHERE id = ?', ['default']);
    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/settings/qr', uploadMemory.single('qr'), async (req, res, next) => {
  try {
    if (!req.file) throw badRequest('QR image file is required');
    const uploaded = await uploadMediaFile(req.file, 'platform', false);
    const db = getDb();
    await db.run("UPDATE platform_settings SET payment_qr_url = ?, updated_at = ? WHERE id = 'default'", [
      uploaded.url,
      new Date().toISOString(),
    ]);
    await writeAuditLog(req.user!.id, 'settings.qr_upload', 'platform_settings', 'default', { url: uploaded.url }, req.ip);
    res.json({ success: true, data: { payment_qr_url: uploaded.url } });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/audit-logs', async (_req, res, next) => {
  try {
    const db = getDb();
    const logs = await db.query(
      `SELECT a.*, u.full_name AS admin_name, u.email AS admin_email
       FROM audit_logs a JOIN users u ON u.id = a.admin_user_id
       ORDER BY a.created_at DESC LIMIT 150`
    );
    res.json({ success: true, data: logs });
  } catch (err) {
    next(err);
  }
});
