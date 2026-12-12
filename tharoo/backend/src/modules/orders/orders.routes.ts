import { Router } from 'express';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../../database/db.js';
import { requireAuth } from '../../middleware/auth.js';
import { uploadMemory } from '../../middleware/upload.js';
import { uploadMediaFile, cleanupListingImagesOnComplete } from '../../services/storage.service.js';
import { generateOrderNumber } from '../../utils/crypto.js';
import { emitToUser } from '../../realtime/socket.js';
import { notifyUser } from '../../services/notification.service.js';
import { sendWhatsAppNotification } from '../../services/whatsapp.service.js';
import { badRequest, conflict, forbidden, notFound } from '../../utils/errors.js';

export const ordersRouter = Router();

const createDirectOrderSchema = z.object({
  listing_id: z.string().min(1),
  quantity: z.coerce.number().positive().default(1),
});

const paymentSubmissionSchema = z.object({
  upi_reference: z.string().trim().min(6, 'Enter a valid UPI transaction reference (UTR)').max(100),
  amount_rupees: z.coerce.number().positive('Payment amount must be greater than 0'),
  payment_date: z.string().trim().min(4, 'Payment date is required'),
  notes: z.string().trim().max(500).optional(),
});

const reviewSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().max(1000).optional(),
});

function formatInr(paise: number): string {
  return `₹${(paise / 100).toLocaleString('en-IN')}`;
}

ordersRouter.post('/', requireAuth, async (req, res, next) => {
  try {
    const data = createDirectOrderSchema.parse(req.body);
    const db = getDb();
    const listing = await db.get<Record<string, any>>('SELECT * FROM listings WHERE id = ?', [data.listing_id]);
    if (!listing || listing.status !== 'active') {
      throw badRequest('Listing is not currently available');
    }
    if (listing.owner_id === req.user!.id) {
      throw badRequest('You cannot order your own listing');
    }

    const isFree = listing.pricing_type === 'free' || Number(listing.price_paise) === 0;
    const settings = await db.get<{ commission_percent: number }>(
      'SELECT commission_percent FROM platform_settings WHERE id = ?',
      ['default']
    );
    const agreedPaise = isFree ? 0 : Number(listing.price_paise);
    const platformFeePaise = isFree ? 5000 : Math.round((agreedPaise * Number(settings?.commission_percent ?? 2.5)) / 100);
    const totalPayablePaise = agreedPaise + platformFeePaise;
    const orderStatus = totalPayablePaise > 0 ? 'awaiting_payment' : 'payment_confirmed';

    const orderId = uuidv4();
    const orderNumber = generateOrderNumber();
    const nowIso = new Date().toISOString();

    await db.transaction(async (tx) => {
      await tx.run(
        `INSERT INTO orders (
          id, order_number, listing_id, buyer_id, seller_id, item_title,
          agreed_price_paise, quantity, measurement_unit, platform_fee_paise,
          total_payable_paise, is_free_order, status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          orderId,
          orderNumber,
          listing.id,
          req.user!.id,
          listing.owner_id,
          listing.title,
          agreedPaise,
          data.quantity,
          listing.measurement_unit,
          platformFeePaise,
          totalPayablePaise,
          isFree ? 1 : 0,
          orderStatus,
          nowIso,
          nowIso,
        ]
      );

      await tx.run(
        `INSERT INTO order_items (id, order_id, listing_id, title, quantity, measurement_unit, unit_price_paise, total_price_paise, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          uuidv4(),
          orderId,
          listing.id,
          listing.title,
          data.quantity,
          listing.measurement_unit,
          agreedPaise,
          agreedPaise,
          nowIso,
        ]
      );

      await tx.run("UPDATE listings SET status = 'reserved', updated_at = ? WHERE id = ?", [nowIso, listing.id]);
    });

    const order = await db.get('SELECT * FROM orders WHERE id = ?', [orderId]);
    emitToUser(listing.owner_id, 'order:created', order);
    await notifyUser({
      userId: listing.owner_id,
      type: 'order_created',
      title: isFree ? `Free item requested: ${listing.title}` : `New order ${orderNumber}`,
      body: `${req.user!.full_name} placed an order for ${listing.title}`,
      linkUrl: '/my-sales',
      whatsappVars: {
        orderNumber,
        item: listing.title,
        price: isFree ? 'Free' : formatInr(totalPayablePaise),
      },
    });

    res.status(201).json({ success: true, data: order });
  } catch (err) {
    next(err);
  }
});

ordersRouter.post('/:id/mark-paid-notice', requireAuth, async (req, res, next) => {
  try {
    const db = getDb();
    const order = await db.get<Record<string, any>>('SELECT * FROM orders WHERE id = ?', [req.params.id]);
    if (!order) throw notFound('Order not found');
    if (order.buyer_id !== req.user!.id) throw forbidden('Only the buyer can mark payment');

    const amountText = formatInr(Number(order.total_payable_paise || 0));

    await Promise.all([
      notifyUser({
        userId: order.buyer_id,
        type: 'payment_submitted',
        title: `Payment marked for ${order.order_number}`,
        body: `Payment marked for ${order.order_number} (${amountText}). Checking automatically — please check status after 3 minutes. If still not confirmed, contact Tharoo Support (+91 7034624263).`,
        linkUrl: `/my-purchases?order=${order.id}`,
        whatsappVars: { orderNumber: order.order_number, amount: amountText },
      }),
      notifyUser({
        userId: order.seller_id,
        type: 'payment_submitted',
        title: `Buyer marked payment for ${order.order_number}`,
        body: `Buyer marked UPI payment (${amountText}) for ${order.order_number}. Checking automatically — confirmation usually completes within 3 minutes.`,
        linkUrl: `/my-sales?order=${order.id}`,
        whatsappVars: { orderNumber: order.order_number, amount: amountText },
      }),
    ]);

    res.json({ success: true, data: { notified: true } });
  } catch (err) {
    next(err);
  }
});

ordersRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const db = getDb();
    const role = req.query.role;
    const status = typeof req.query.status === 'string' && req.query.status !== 'all' ? req.query.status : null;

    const where: string[] = [];
    const params: unknown[] = [];

    if (role === 'buyer') {
      where.push('o.buyer_id = ?');
      params.push(req.user!.id);
    } else if (role === 'seller') {
      where.push('o.seller_id = ?');
      params.push(req.user!.id);
    } else {
      where.push('(o.buyer_id = ? OR o.seller_id = ?)');
      params.push(req.user!.id, req.user!.id);
    }

    if (status) {
      where.push('o.status = ?');
      params.push(status);
    }

    const orders = await db.query(
      `SELECT o.*, b.full_name AS buyer_name, s.full_name AS seller_name,
              sp.status AS payout_status, sp.payout_amount_paise, sp.transaction_reference AS payout_reference,
              (SELECT url FROM listing_images li WHERE li.listing_id = o.listing_id ORDER BY li.sort_order ASC LIMIT 1) AS listing_image
       FROM orders o
       JOIN users b ON b.id = o.buyer_id
       JOIN users s ON s.id = o.seller_id
       LEFT JOIN seller_payouts sp ON sp.order_id = o.id
       WHERE ${where.join(' AND ')}
       ORDER BY o.created_at DESC`,
      params
    );

    res.json({ success: true, data: orders });
  } catch (err) {
    next(err);
  }
});

ordersRouter.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const db = getDb();
    const order = await db.get<Record<string, any>>(
      `SELECT o.*, b.full_name AS buyer_name, b.email AS buyer_email, s.full_name AS seller_name
       FROM orders o
       JOIN users b ON b.id = o.buyer_id
       JOIN users s ON s.id = o.seller_id
       WHERE o.id = ?`,
      [req.params.id]
    );
    if (!order) throw notFound('Order not found');
    if (order.buyer_id !== req.user!.id && order.seller_id !== req.user!.id && !req.user!.is_admin) {
      throw forbidden();
    }

    const items = await db.query('SELECT * FROM order_items WHERE order_id = ?', [order.id]);
    const paymentSubmissions = await db.query(
      'SELECT * FROM payment_submissions WHERE order_id = ? ORDER BY created_at DESC',
      [order.id]
    );
    const payout = await db.get('SELECT * FROM seller_payouts WHERE order_id = ?', [order.id]);
    const paymentConfig = await db.get<{
      upi_id: string | null;
      upi_display_name: string | null;
      payment_instructions: string | null;
      payment_qr_url: string | null;
    }>('SELECT upi_id, upi_display_name, payment_instructions, payment_qr_url FROM platform_settings WHERE id = ?', [
      'default',
    ]);

    res.json({
      success: true,
      data: {
        ...order,
        items,
        payment_submissions: paymentSubmissions,
        payout: payout || null,
        payment_config: {
          configured: Boolean(paymentConfig?.upi_id),
          upi_id: paymentConfig?.upi_id || null,
          upi_display_name: paymentConfig?.upi_display_name || null,
          payment_instructions: paymentConfig?.payment_instructions || null,
          payment_qr_url: paymentConfig?.payment_qr_url || null,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

ordersRouter.post('/:id/payment-submissions', requireAuth, uploadMemory.single('screenshot'), async (req, res, next) => {
  try {
    const data = paymentSubmissionSchema.parse(req.body);
    const db = getDb();
    const order = await db.get<Record<string, any>>('SELECT * FROM orders WHERE id = ?', [req.params.id]);
    if (!order) throw notFound('Order not found');
    if (order.buyer_id !== req.user!.id) throw forbidden('Only the buyer can submit payment proof');
    if (Number(order.total_payable_paise) <= 0) throw badRequest('This order does not require payment');
    if (order.status !== 'awaiting_payment' && order.status !== 'payment_rejected') {
      throw conflict(`Cannot submit payment when order status is: ${order.status}`);
    }

    let screenshotUrl: string | null = null;
    let screenshotKey: string | null = null;
    if (req.file) {
      const uploaded = await uploadMediaFile(req.file, 'payments', false);
      screenshotUrl = uploaded.url;
      screenshotKey = uploaded.storageKey;
    }

    const amountPaise = Math.round(data.amount_rupees * 100);
    const subId = uuidv4();
    const nowIso = new Date().toISOString();

    // Never auto-confirm payment; mark order as payment_submitted pending admin verification
    await db.transaction(async (tx) => {
      await tx.run(
        `INSERT INTO payment_submissions (
          id, order_id, buyer_id, upi_reference, amount_paise, payment_date,
          screenshot_url, screenshot_storage_key, notes, status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
        [
          subId,
          order.id,
          req.user!.id,
          data.upi_reference,
          amountPaise,
          data.payment_date,
          screenshotUrl,
          screenshotKey,
          data.notes || null,
          nowIso,
          nowIso,
        ]
      );
      await tx.run("UPDATE orders SET status = 'payment_submitted', updated_at = ? WHERE id = ?", [nowIso, order.id]);
    });

    await notifyUser({
      userId: order.seller_id,
      type: 'payment_submitted',
      title: `Payment proof submitted for ${order.order_number}`,
      body: 'Buyer submitted payment proof. Verification in progress.',
      linkUrl: '/my-sales',
      whatsappVars: { orderNumber: order.order_number },
    });

    // Also notify Tharoo Admin directly on WhatsApp (7034624263) with report & screenshot link
    const settings = await db.get<{ contact_phone: string | null }>(
      'SELECT contact_phone FROM platform_settings WHERE id = ?',
      ['default']
    );
    const adminPhone = (settings?.contact_phone || '7034624263').replace(/[^\d+]/g, '');
    await sendWhatsAppNotification(adminPhone, 'payment_submitted', {
      orderNumber: `${order.order_number} (${formatInr(amountPaise)}) — Buyer: ${req.user!.full_name}${
        data.notes ? ` | Note: ${data.notes}` : ''
      }${screenshotUrl ? ` | Screenshot: ${screenshotUrl}` : ''}`,
    }).catch(() => {});

    const created = await db.get('SELECT * FROM payment_submissions WHERE id = ?', [subId]);
    res.status(201).json({ success: true, data: created });
  } catch (err) {
    next(err);
  }
});

ordersRouter.get('/:id/payment-status', requireAuth, async (req, res, next) => {
  try {
    const db = getDb();
    const order = await db.get<Record<string, any>>('SELECT id, buyer_id, seller_id, status, total_payable_paise FROM orders WHERE id = ?', [
      req.params.id,
    ]);
    if (!order) throw notFound('Order not found');
    if (order.buyer_id !== req.user!.id && order.seller_id !== req.user!.id && !req.user!.is_admin) {
      throw forbidden();
    }
    const latestSubmission = await db.get(
      'SELECT * FROM payment_submissions WHERE order_id = ? ORDER BY created_at DESC LIMIT 1',
      [order.id]
    );
    res.json({ success: true, data: { order_status: order.status, latest_submission: latestSubmission || null } });
  } catch (err) {
    next(err);
  }
});

ordersRouter.post('/:id/cancel', requireAuth, async (req, res, next) => {
  try {
    const db = getDb();
    const order = await db.get<Record<string, any>>('SELECT * FROM orders WHERE id = ?', [req.params.id]);
    if (!order) throw notFound('Order not found');
    if (order.buyer_id !== req.user!.id && order.seller_id !== req.user!.id && !req.user!.is_admin) {
      throw forbidden();
    }
    if (['completed', 'cancelled', 'payment_confirmed'].includes(order.status) && !req.user!.is_admin) {
      throw badRequest('This order can no longer be cancelled directly');
    }

    const nowIso = new Date().toISOString();
    await db.transaction(async (tx) => {
      await tx.run("UPDATE orders SET status = 'cancelled', cancellation_reason = ?, updated_at = ? WHERE id = ?", [
        req.body?.reason || 'Cancelled by user',
        nowIso,
        order.id,
      ]);
      if (order.listing_id) {
        await tx.run("UPDATE listings SET status = 'active', updated_at = ? WHERE id = ? AND status = 'reserved'", [
          nowIso,
          order.listing_id,
        ]);
      }
    });

    res.json({ success: true, data: { id: order.id, status: 'cancelled' } });
  } catch (err) {
    next(err);
  }
});

ordersRouter.post('/:id/complete', requireAuth, async (req, res, next) => {
  try {
    const db = getDb();
    const order = await db.get<Record<string, any>>('SELECT * FROM orders WHERE id = ?', [req.params.id]);
    if (!order) throw notFound('Order not found');
    if (order.buyer_id !== req.user!.id && !req.user!.is_admin) {
      throw forbidden('Only the buyer can confirm item receipt and complete the order');
    }
    if (order.status !== 'payment_confirmed') {
      throw badRequest('Order must have confirmed payment before completion');
    }

    const nowIso = new Date().toISOString();
    await db.transaction(async (tx) => {
      await tx.run("UPDATE orders SET status = 'completed', updated_at = ? WHERE id = ?", [nowIso, order.id]);
      if (order.listing_id) {
        await tx.run("UPDATE listings SET status = 'sold', updated_at = ? WHERE id = ?", [nowIso, order.listing_id]);
      }
    });

    if (order.listing_id) {
      await cleanupListingImagesOnComplete(order.seller_id, order.listing_id, Number(order.agreed_price_paise || 0));
    }

    emitToUser(order.seller_id, 'order:completed', { orderId: order.id });
    res.json({ success: true, data: { id: order.id, status: 'completed' } });
  } catch (err) {
    next(err);
  }
});

ordersRouter.post('/:id/review', requireAuth, async (req, res, next) => {
  try {
    const data = reviewSchema.parse(req.body);
    const db = getDb();
    const order = await db.get<Record<string, any>>('SELECT * FROM orders WHERE id = ?', [req.params.id]);
    if (!order) throw notFound('Order not found');
    if (order.buyer_id !== req.user!.id && order.seller_id !== req.user!.id) throw forbidden();
    if (!['payment_confirmed', 'completed'].includes(order.status)) {
      throw badRequest('You can only review confirmed or completed orders');
    }

    const revieweeId = order.buyer_id === req.user!.id ? order.seller_id : order.buyer_id;
    const existing = await db.get('SELECT id FROM reviews WHERE order_id = ? AND reviewer_id = ?', [
      order.id,
      req.user!.id,
    ]);
    if (existing) throw conflict('You have already reviewed this order');

    const id = uuidv4();
    await db.run(
      'INSERT INTO reviews (id, order_id, reviewer_id, reviewee_id, rating, comment, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [id, order.id, req.user!.id, revieweeId, data.rating, data.comment || null, new Date().toISOString()]
    );
    res.status(201).json({ success: true, data: { id, rating: data.rating } });
  } catch (err) {
    next(err);
  }
});
