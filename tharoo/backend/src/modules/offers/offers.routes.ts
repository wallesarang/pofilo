import { Router } from 'express';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../../database/db.js';
import { requireAuth } from '../../middleware/auth.js';
import { emitToConversation, emitToUser } from '../../realtime/socket.js';
import { notifyUser } from '../../services/notification.service.js';
import { generateOrderNumber } from '../../utils/crypto.js';
import { badRequest, conflict, forbidden, notFound } from '../../utils/errors.js';

export const offersRouter = Router();

const createOfferSchema = z.object({
  listing_id: z.string().min(1),
  offered_price_rupees: z.coerce.number().positive('Offer price must be greater than ₹0'),
  quantity: z.coerce.number().positive().default(1),
  message: z.string().trim().max(1000).optional(),
});

const counterOfferSchema = z.object({
  offered_price_rupees: z.coerce.number().positive('Counteroffer price must be greater than ₹0'),
  quantity: z.coerce.number().positive().optional(),
  message: z.string().trim().max(1000).optional(),
});

function formatInr(paise: number): string {
  return `₹${(paise / 100).toLocaleString('en-IN')}`;
}

offersRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const db = getDb();
    const role = req.query.role;
    let where = '(o.buyer_id = ? OR o.seller_id = ?)';
    const params: unknown[] = [req.user!.id, req.user!.id];
    if (role === 'sent') {
      where = 'o.buyer_id = ?';
      params.length = 1;
    } else if (role === 'received') {
      where = 'o.seller_id = ?';
      params.length = 1;
    }

    const offers = await db.query(
      `SELECT o.*, l.title AS listing_title, l.price_paise AS listing_price_paise,
              b.full_name AS buyer_name, s.full_name AS seller_name,
              (SELECT url FROM listing_images li WHERE li.listing_id = l.id ORDER BY li.sort_order ASC LIMIT 1) AS listing_image
       FROM offers o
       JOIN listings l ON l.id = o.listing_id
       JOIN users b ON b.id = o.buyer_id
       JOIN users s ON s.id = o.seller_id
       WHERE ${where}
       ORDER BY o.updated_at DESC`,
      params
    );
    res.json({ success: true, data: offers });
  } catch (err) {
    next(err);
  }
});

offersRouter.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const db = getDb();
    const offer = await db.get<Record<string, any>>(
      `SELECT o.*, l.title AS listing_title, b.full_name AS buyer_name, s.full_name AS seller_name
       FROM offers o
       JOIN listings l ON l.id = o.listing_id
       JOIN users b ON b.id = o.buyer_id
       JOIN users s ON s.id = o.seller_id
       WHERE o.id = ?`,
      [req.params.id]
    );
    if (!offer) throw notFound('Offer not found');
    if (offer.buyer_id !== req.user!.id && offer.seller_id !== req.user!.id && !req.user!.is_admin) {
      throw forbidden();
    }
    const history = await db.query(
      `SELECT h.*, u.full_name AS actor_name
       FROM offer_history h JOIN users u ON u.id = h.actor_id
       WHERE h.offer_id = ? ORDER BY h.created_at ASC`,
      [req.params.id]
    );
    res.json({ success: true, data: { ...offer, history } });
  } catch (err) {
    next(err);
  }
});

offersRouter.post('/', requireAuth, async (req, res, next) => {
  try {
    const data = createOfferSchema.parse(req.body);
    const db = getDb();

    const listing = await db.get<Record<string, any>>('SELECT * FROM listings WHERE id = ?', [data.listing_id]);
    if (!listing || listing.status !== 'active') {
      throw badRequest('This listing is not available for offers');
    }
    if (listing.owner_id === req.user!.id) {
      throw badRequest('You cannot make an offer on your own listing');
    }
    if (listing.pricing_type === 'free') {
      throw badRequest('This item is free. Use Request Free Item instead of making a price offer.');
    }

    const offeredPricePaise = Math.round(data.offered_price_rupees * 100);
    const now = new Date();
    const nowIso = now.toISOString();
    const expiresIso = new Date(now.getTime() + 72 * 60 * 60 * 1000).toISOString();

    let convId = '';
    const offerId = uuidv4();

    await db.transaction(async (tx) => {
      const existingConv = await tx.get<{ id: string }>(
        'SELECT id FROM conversations WHERE listing_id = ? AND buyer_id = ? AND seller_id = ?',
        [listing.id, req.user!.id, listing.owner_id]
      );
      if (existingConv) {
        convId = existingConv.id;
      } else {
        convId = uuidv4();
        await tx.run(
          'INSERT INTO conversations (id, listing_id, buyer_id, seller_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
          [convId, listing.id, req.user!.id, listing.owner_id, nowIso, nowIso]
        );
        await tx.run(
          'INSERT INTO conversation_participants (id, conversation_id, user_id, created_at) VALUES (?, ?, ?, ?)',
          [uuidv4(), convId, req.user!.id, nowIso]
        );
        await tx.run(
          'INSERT INTO conversation_participants (id, conversation_id, user_id, created_at) VALUES (?, ?, ?, ?)',
          [uuidv4(), convId, listing.owner_id, nowIso]
        );
      }

      await tx.run(
        `INSERT INTO offers (
          id, listing_id, conversation_id, buyer_id, seller_id, proposer_id,
          offered_price_paise, quantity, measurement_unit, message, status, expires_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?)`,
        [
          offerId,
          listing.id,
          convId,
          req.user!.id,
          listing.owner_id,
          req.user!.id,
          offeredPricePaise,
          data.quantity,
          listing.measurement_unit,
          data.message || null,
          expiresIso,
          nowIso,
          nowIso,
        ]
      );

      await tx.run(
        `INSERT INTO offer_history (id, offer_id, actor_id, action, price_paise, quantity, note, created_at)
         VALUES (?, ?, ?, 'created', ?, ?, ?, ?)`,
        [uuidv4(), offerId, req.user!.id, offeredPricePaise, data.quantity, data.message || null, nowIso]
      );

      const cardBody = `Offered ${formatInr(offeredPricePaise)} for ${data.quantity} ${listing.measurement_unit}`;
      await tx.run(
        `INSERT INTO messages (id, conversation_id, sender_id, message_type, body, metadata_json, status, created_at)
         VALUES (?, ?, ?, 'offer', ?, ?, 'sent', ?)`,
        [
          uuidv4(),
          convId,
          req.user!.id,
          cardBody,
          JSON.stringify({ offer_id: offerId, price_paise: offeredPricePaise, quantity: data.quantity, status: 'pending' }),
          nowIso,
        ]
      );

      await tx.run(
        'UPDATE conversations SET last_message_at = ?, last_message_preview = ?, updated_at = ? WHERE id = ?',
        [nowIso, cardBody, nowIso, convId]
      );
      await tx.run(
        'UPDATE conversation_participants SET unread_count = unread_count + 1 WHERE conversation_id = ? AND user_id = ?',
        [convId, listing.owner_id]
      );
    });

    const created = await db.get('SELECT * FROM offers WHERE id = ?', [offerId]);
    emitToConversation(convId, 'offer:new', created);
    emitToUser(listing.owner_id, 'offer:new', created);

    await notifyUser({
      userId: listing.owner_id,
      type: 'offer_new',
      title: `New offer on ${listing.title}`,
      body: `${req.user!.full_name} offered ${formatInr(offeredPricePaise)}`,
      linkUrl: `/messages/${convId}`,
      whatsappVars: { item: listing.title, price: formatInr(offeredPricePaise) },
    });

    res.status(201).json({ success: true, data: created });
  } catch (err) {
    next(err);
  }
});

offersRouter.post('/:id/counter', requireAuth, async (req, res, next) => {
  try {
    const data = counterOfferSchema.parse(req.body);
    const db = getDb();
    const offer = await db.get<Record<string, any>>('SELECT * FROM offers WHERE id = ?', [req.params.id]);
    if (!offer) throw notFound('Offer not found');
    if (offer.buyer_id !== req.user!.id && offer.seller_id !== req.user!.id) throw forbidden();
    if (offer.status !== 'pending' && offer.status !== 'countered') {
      throw badRequest(`Cannot counter an offer in status: ${offer.status}`);
    }
    if (offer.proposer_id === req.user!.id) {
      throw badRequest('Wait for the other party to respond before countering');
    }
    if (offer.expires_at <= new Date().toISOString()) {
      await db.run("UPDATE offers SET status = 'expired', updated_at = ? WHERE id = ?", [
        new Date().toISOString(),
        offer.id,
      ]);
      throw badRequest('This offer has expired');
    }

    const newPricePaise = Math.round(data.offered_price_rupees * 100);
    const newQty = data.quantity ?? offer.quantity;
    const nowIso = new Date().toISOString();
    const newExpiry = new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString();
    const recipientId = offer.buyer_id === req.user!.id ? offer.seller_id : offer.buyer_id;

    await db.transaction(async (tx) => {
      await tx.run(
        `UPDATE offers SET proposer_id = ?, offered_price_paise = ?, quantity = ?, message = ?,
         status = 'countered', expires_at = ?, updated_at = ? WHERE id = ?`,
        [req.user!.id, newPricePaise, newQty, data.message || null, newExpiry, nowIso, offer.id]
      );
      await tx.run(
        `INSERT INTO offer_history (id, offer_id, actor_id, action, price_paise, quantity, note, created_at)
         VALUES (?, ?, ?, 'countered', ?, ?, ?, ?)`,
        [uuidv4(), offer.id, req.user!.id, newPricePaise, newQty, data.message || null, nowIso]
      );
      const cardBody = `Counteroffer: ${formatInr(newPricePaise)} for ${newQty} ${offer.measurement_unit}`;
      await tx.run(
        `INSERT INTO messages (id, conversation_id, sender_id, message_type, body, metadata_json, status, created_at)
         VALUES (?, ?, ?, 'offer', ?, ?, 'sent', ?)`,
        [
          uuidv4(),
          offer.conversation_id,
          req.user!.id,
          cardBody,
          JSON.stringify({ offer_id: offer.id, price_paise: newPricePaise, quantity: newQty, status: 'countered' }),
          nowIso,
        ]
      );
      await tx.run(
        'UPDATE conversations SET last_message_at = ?, last_message_preview = ?, updated_at = ? WHERE id = ?',
        [nowIso, cardBody, nowIso, offer.conversation_id]
      );
      await tx.run(
        'UPDATE conversation_participants SET unread_count = unread_count + 1 WHERE conversation_id = ? AND user_id = ?',
        [offer.conversation_id, recipientId]
      );
    });

    const updated = await db.get('SELECT * FROM offers WHERE id = ?', [offer.id]);
    const listing = await db.get<{ title: string }>('SELECT title FROM listings WHERE id = ?', [offer.listing_id]);
    emitToConversation(offer.conversation_id, 'offer:countered', updated);
    emitToUser(recipientId, 'offer:countered', updated);

    await notifyUser({
      userId: recipientId,
      type: 'offer_countered',
      title: `Counteroffer on ${listing?.title || 'listing'}`,
      body: `${req.user!.full_name} counteroffered ${formatInr(newPricePaise)}`,
      linkUrl: `/messages/${offer.conversation_id}`,
      whatsappVars: { item: listing?.title || 'listing', price: formatInr(newPricePaise) },
    });

    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

offersRouter.post('/:id/accept', requireAuth, async (req, res, next) => {
  try {
    const db = getDb();
    const offer = await db.get<Record<string, any>>('SELECT * FROM offers WHERE id = ?', [req.params.id]);
    if (!offer) throw notFound('Offer not found');
    if (offer.buyer_id !== req.user!.id && offer.seller_id !== req.user!.id) throw forbidden();
    if (offer.proposer_id === req.user!.id) {
      throw badRequest('You cannot accept your own offer');
    }
    if (offer.status !== 'pending' && offer.status !== 'countered') {
      throw badRequest(`Cannot accept an offer with status: ${offer.status}`);
    }
    const nowIso = new Date().toISOString();
    if (offer.expires_at <= nowIso) {
      await db.run("UPDATE offers SET status = 'expired', updated_at = ? WHERE id = ?", [nowIso, offer.id]);
      throw badRequest('This offer has expired');
    }

    const listing = await db.get<Record<string, any>>('SELECT * FROM listings WHERE id = ?', [offer.listing_id]);
    if (!listing || (listing.status !== 'active' && listing.status !== 'reserved')) {
      throw conflict('Listing is no longer available');
    }

    const settings = await db.get<{ commission_percent: number }>(
      'SELECT commission_percent FROM platform_settings WHERE id = ?',
      ['default']
    );
    const commissionPercent = Number(settings?.commission_percent ?? 2.5);
    const agreedPaise = Number(offer.offered_price_paise);
    const platformFeePaise = Math.round((agreedPaise * commissionPercent) / 100);
    const totalPayablePaise = agreedPaise + platformFeePaise;

    const orderId = uuidv4();
    const orderNumber = generateOrderNumber();

    await db.transaction(async (tx) => {
      // Atomic guard against duplicate order for the same offer
      const existingOrder = await tx.get('SELECT id FROM orders WHERE offer_id = ?', [offer.id]);
      if (existingOrder) throw conflict('An order already exists for this offer');

      await tx.run("UPDATE offers SET status = 'accepted', updated_at = ? WHERE id = ?", [nowIso, offer.id]);
      await tx.run(
        `INSERT INTO offer_history (id, offer_id, actor_id, action, price_paise, quantity, note, created_at)
         VALUES (?, ?, ?, 'accepted', ?, ?, 'Offer accepted', ?)`,
        [uuidv4(), offer.id, req.user!.id, agreedPaise, offer.quantity, nowIso]
      );

      await tx.run(
        `INSERT INTO orders (
          id, order_number, listing_id, offer_id, conversation_id, buyer_id, seller_id,
          item_title, agreed_price_paise, quantity, measurement_unit, platform_fee_paise,
          total_payable_paise, is_free_order, status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'awaiting_payment', ?, ?)`,
        [
          orderId,
          orderNumber,
          listing.id,
          offer.id,
          offer.conversation_id,
          offer.buyer_id,
          offer.seller_id,
          listing.title,
          agreedPaise,
          offer.quantity,
          offer.measurement_unit,
          platformFeePaise,
          totalPayablePaise,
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
          offer.quantity,
          offer.measurement_unit,
          Math.round(agreedPaise / Math.max(1, Number(offer.quantity))),
          agreedPaise,
          nowIso,
        ]
      );

      await tx.run("UPDATE listings SET status = 'reserved', updated_at = ? WHERE id = ?", [nowIso, listing.id]);

      const cardBody = `Offer accepted at ${formatInr(agreedPaise)}. Order ${orderNumber} created.`;
      await tx.run(
        `INSERT INTO messages (id, conversation_id, sender_id, message_type, body, metadata_json, status, created_at)
         VALUES (?, ?, ?, 'order', ?, ?, 'sent', ?)`,
        [
          uuidv4(),
          offer.conversation_id,
          req.user!.id,
          cardBody,
          JSON.stringify({ offer_id: offer.id, order_id: orderId, order_number: orderNumber, total_paise: totalPayablePaise }),
          nowIso,
        ]
      );
      await tx.run(
        'UPDATE conversations SET last_message_at = ?, last_message_preview = ?, updated_at = ? WHERE id = ?',
        [nowIso, cardBody, nowIso, offer.conversation_id]
      );
    });

    const updatedOffer = await db.get('SELECT * FROM offers WHERE id = ?', [offer.id]);
    const order = await db.get('SELECT * FROM orders WHERE id = ?', [orderId]);

    emitToConversation(offer.conversation_id, 'offer:accepted', { offer: updatedOffer, order });
    emitToUser(offer.buyer_id, 'order:created', order);
    emitToUser(offer.seller_id, 'order:created', order);

    await notifyUser({
      userId: offer.proposer_id,
      type: 'offer_accepted',
      title: `Offer accepted for ${listing.title}`,
      body: `Agreed price: ${formatInr(agreedPaise)}. Order ${orderNumber} is ready.`,
      linkUrl: `/my-orders`,
      whatsappVars: { item: listing.title, price: formatInr(agreedPaise), orderNumber },
    });

    res.json({ success: true, data: { offer: updatedOffer, order } });
  } catch (err) {
    next(err);
  }
});

offersRouter.post('/:id/reject', requireAuth, async (req, res, next) => {
  try {
    const db = getDb();
    const offer = await db.get<Record<string, any>>('SELECT * FROM offers WHERE id = ?', [req.params.id]);
    if (!offer) throw notFound('Offer not found');
    if (offer.buyer_id !== req.user!.id && offer.seller_id !== req.user!.id) throw forbidden();
    if (offer.proposer_id === req.user!.id) throw badRequest('Use withdraw to cancel your own offer');
    if (offer.status !== 'pending' && offer.status !== 'countered') {
      throw badRequest(`Cannot reject offer in status: ${offer.status}`);
    }

    const nowIso = new Date().toISOString();
    await db.transaction(async (tx) => {
      await tx.run("UPDATE offers SET status = 'rejected', updated_at = ? WHERE id = ?", [nowIso, offer.id]);
      await tx.run(
        `INSERT INTO offer_history (id, offer_id, actor_id, action, price_paise, quantity, note, created_at)
         VALUES (?, ?, ?, 'rejected', ?, ?, ?, ?)`,
        [uuidv4(), offer.id, req.user!.id, offer.offered_price_paise, offer.quantity, req.body?.note || 'Offer rejected', nowIso]
      );
      await tx.run(
        `INSERT INTO messages (id, conversation_id, sender_id, message_type, body, metadata_json, status, created_at)
         VALUES (?, ?, ?, 'offer', 'Offer declined', ?, 'sent', ?)`,
        [uuidv4(), offer.conversation_id, req.user!.id, JSON.stringify({ offer_id: offer.id, status: 'rejected' }), nowIso]
      );
    });

    const listing = await db.get<{ title: string }>('SELECT title FROM listings WHERE id = ?', [offer.listing_id]);
    emitToConversation(offer.conversation_id, 'offer:rejected', { offerId: offer.id });
    await notifyUser({
      userId: offer.proposer_id,
      type: 'offer_rejected',
      title: `Offer declined for ${listing?.title || 'listing'}`,
      body: `${req.user!.full_name} declined the offer of ${formatInr(offer.offered_price_paise)}.`,
      linkUrl: `/messages/${offer.conversation_id}`,
      whatsappVars: { item: listing?.title || 'listing' },
    });

    res.json({ success: true, data: { id: offer.id, status: 'rejected' } });
  } catch (err) {
    next(err);
  }
});

offersRouter.post('/:id/withdraw', requireAuth, async (req, res, next) => {
  try {
    const db = getDb();
    const offer = await db.get<Record<string, any>>('SELECT * FROM offers WHERE id = ?', [req.params.id]);
    if (!offer) throw notFound('Offer not found');
    if (offer.proposer_id !== req.user!.id) throw forbidden('Only the proposer can withdraw an offer');
    if (offer.status !== 'pending' && offer.status !== 'countered') {
      throw badRequest(`Cannot withdraw offer in status: ${offer.status}`);
    }

    const nowIso = new Date().toISOString();
    await db.transaction(async (tx) => {
      await tx.run("UPDATE offers SET status = 'withdrawn', updated_at = ? WHERE id = ?", [nowIso, offer.id]);
      await tx.run(
        `INSERT INTO offer_history (id, offer_id, actor_id, action, price_paise, quantity, note, created_at)
         VALUES (?, ?, ?, 'withdrawn', ?, ?, 'Offer withdrawn', ?)`,
        [uuidv4(), offer.id, req.user!.id, offer.offered_price_paise, offer.quantity, nowIso]
      );
    });
    res.json({ success: true, data: { id: offer.id, status: 'withdrawn' } });
  } catch (err) {
    next(err);
  }
});
