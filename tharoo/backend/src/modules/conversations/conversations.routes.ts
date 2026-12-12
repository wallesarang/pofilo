import { Router } from 'express';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../../database/db.js';
import { requireAuth } from '../../middleware/auth.js';
import { uploadMemory } from '../../middleware/upload.js';
import { uploadMediaFile } from '../../services/storage.service.js';
import { emitToConversation, emitToUser, isUserOnline } from '../../realtime/socket.js';
import { notifyUser } from '../../services/notification.service.js';
import { badRequest, forbidden, notFound } from '../../utils/errors.js';

export const conversationsRouter = Router();

const startConversationSchema = z.object({
  listing_id: z.string().min(1),
  initial_message: z.string().trim().max(2000).optional(),
});

const sendMessageSchema = z.object({
  body: z.string().trim().max(4000).default(''),
  client_msg_id: z.string().max(100).optional(),
});

const reportSchema = z.object({
  reason: z.string().trim().min(3).max(200),
  details: z.string().trim().max(2000).optional(),
});

conversationsRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const db = getDb();
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const filter = typeof req.query.filter === 'string' ? req.query.filter : 'all';

    const where: string[] = ['cp.user_id = ?'];
    const params: unknown[] = [req.user!.id];

    if (filter === 'unread') {
      where.push('cp.unread_count > 0 AND cp.is_archived = 0');
    } else if (filter === 'archived') {
      where.push('cp.is_archived = 1');
    } else {
      where.push('cp.is_archived = 0');
    }

    if (q) {
      where.push('(other_u.full_name LIKE ? OR l.title LIKE ? OR c.last_message_preview LIKE ?)');
      const like = `%${q}%`;
      params.push(like, like, like);
    }

    const rows = await db.query<Record<string, any>>(
      `SELECT c.id, c.listing_id, c.wanted_listing_id, c.buyer_id, c.seller_id,
              c.last_message_at, c.last_message_preview, c.created_at,
              cp.unread_count, cp.is_archived, cp.is_blocked,
              other_u.id AS other_user_id, other_u.full_name AS other_user_name,
              other_u.profile_image_url AS other_user_avatar,
              l.title AS listing_title, l.price_paise AS listing_price_paise,
              l.pricing_type AS listing_pricing_type, l.status AS listing_status,
              (SELECT url FROM listing_images li WHERE li.listing_id = l.id ORDER BY li.sort_order ASC LIMIT 1) AS listing_image
       FROM conversation_participants cp
       JOIN conversations c ON c.id = cp.conversation_id
       JOIN users other_u ON other_u.id = CASE WHEN c.buyer_id = ? THEN c.seller_id ELSE c.buyer_id END
       LEFT JOIN listings l ON l.id = c.listing_id
       WHERE ${where.join(' AND ')}
       ORDER BY COALESCE(c.last_message_at, c.created_at) DESC`,
      [req.user!.id, ...params]
    );

    const enriched = rows.map((r) => ({
      ...r,
      other_user_online: isUserOnline(r.other_user_id),
    }));

    res.json({ success: true, data: enriched });
  } catch (err) {
    next(err);
  }
});

conversationsRouter.post('/', requireAuth, async (req, res, next) => {
  try {
    const data = startConversationSchema.parse(req.body);
    const db = getDb();

    const listing = await db.get<{ id: string; owner_id: string; title: string }>(
      'SELECT id, owner_id, title FROM listings WHERE id = ?',
      [data.listing_id]
    );
    if (!listing) throw notFound('Listing not found');
    if (listing.owner_id === req.user!.id) {
      throw badRequest('You cannot start a conversation on your own listing');
    }

    // Reuse existing conversation for (listing_id, buyer_id, seller_id)
    let conversation = await db.get<{ id: string }>(
      'SELECT id FROM conversations WHERE listing_id = ? AND buyer_id = ? AND seller_id = ?',
      [listing.id, req.user!.id, listing.owner_id]
    );

    const now = new Date().toISOString();
    if (!conversation) {
      const convId = uuidv4();
      await db.transaction(async (tx) => {
        await tx.run(
          `INSERT INTO conversations (id, listing_id, buyer_id, seller_id, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [convId, listing.id, req.user!.id, listing.owner_id, now, now]
        );
        await tx.run(
          `INSERT INTO conversation_participants (id, conversation_id, user_id, created_at)
           VALUES (?, ?, ?, ?)`,
          [uuidv4(), convId, req.user!.id, now]
        );
        await tx.run(
          `INSERT INTO conversation_participants (id, conversation_id, user_id, created_at)
           VALUES (?, ?, ?, ?)`,
          [uuidv4(), convId, listing.owner_id, now]
        );
      });
      conversation = { id: convId };
    }

    if (data.initial_message) {
      const msgId = uuidv4();
      await db.run(
        `INSERT INTO messages (id, conversation_id, sender_id, message_type, body, status, created_at)
         VALUES (?, ?, ?, 'text', ?, 'sent', ?)`,
        [msgId, conversation.id, req.user!.id, data.initial_message, now]
      );
      await db.run(
        'UPDATE conversations SET last_message_at = ?, last_message_preview = ?, updated_at = ? WHERE id = ?',
        [now, data.initial_message.slice(0, 120), now, conversation.id]
      );
      await db.run(
        'UPDATE conversation_participants SET unread_count = unread_count + 1 WHERE conversation_id = ? AND user_id = ?',
        [conversation.id, listing.owner_id]
      );

      await notifyUser({
        userId: listing.owner_id,
        type: 'new_message',
        title: `New message about ${listing.title}`,
        body: data.initial_message.slice(0, 120),
        linkUrl: `/messages/${conversation.id}`,
        whatsappVars: { item: listing.title },
        batchKey: `${listing.owner_id}:${conversation.id}`,
      });
    }

    res.status(201).json({ success: true, data: { id: conversation.id } });
  } catch (err) {
    next(err);
  }
});

conversationsRouter.get('/:id/messages', requireAuth, async (req, res, next) => {
  try {
    const db = getDb();
    const participant = await db.get(
      'SELECT * FROM conversation_participants WHERE conversation_id = ? AND user_id = ?',
      [req.params.id, req.user!.id]
    );
    if (!participant) throw forbidden('You do not have access to this conversation');

    const limit = Math.min(100, Math.max(10, Number(req.query.limit || 40)));
    const before = typeof req.query.before === 'string' ? req.query.before : null;

    const params: unknown[] = [req.params.id];
    let sql = `SELECT m.*, u.full_name AS sender_name, u.profile_image_url AS sender_avatar
               FROM messages m JOIN users u ON u.id = m.sender_id
               WHERE m.conversation_id = ?`;
    if (before) {
      sql += ' AND m.created_at < ?';
      params.push(before);
    }
    sql += ' ORDER BY m.created_at DESC LIMIT ?';
    params.push(limit);

    const rows = await db.query<Record<string, any>>(sql, params);
    const messages = rows.reverse();

    for (const msg of messages) {
      msg.attachments = await db.query('SELECT id, url, mime_type, size_bytes FROM message_attachments WHERE message_id = ?', [
        msg.id,
      ]);
    }

    const conversation = await db.get<Record<string, any>>(
      `SELECT c.*, l.title AS listing_title, l.price_paise AS listing_price_paise, l.pricing_type AS listing_pricing_type,
              l.quantity AS listing_quantity, l.measurement_unit AS listing_unit, l.status AS listing_status,
              l.district AS listing_district,
              (SELECT url FROM listing_images li WHERE li.listing_id = l.id ORDER BY li.sort_order ASC LIMIT 1) AS listing_image,
              other_u.id AS other_user_id, other_u.full_name AS other_user_name, other_u.profile_image_url AS other_user_avatar
       FROM conversations c
       LEFT JOIN listings l ON l.id = c.listing_id
       JOIN users other_u ON other_u.id = CASE WHEN c.buyer_id = ? THEN c.seller_id ELSE c.buyer_id END
       WHERE c.id = ?`,
      [req.user!.id, req.params.id]
    );

    // Mark unread as read
    const now = new Date().toISOString();
    await db.run(
      `UPDATE messages SET status = 'read', read_at = COALESCE(read_at, ?), delivered_at = COALESCE(delivered_at, ?)
       WHERE conversation_id = ? AND sender_id != ? AND status != 'read'`,
      [now, now, req.params.id, req.user!.id]
    );
    await db.run(
      'UPDATE conversation_participants SET unread_count = 0, last_read_at = ? WHERE conversation_id = ? AND user_id = ?',
      [now, req.params.id, req.user!.id]
    );

    const offers = await db.query(
      'SELECT * FROM offers WHERE conversation_id = ? ORDER BY created_at DESC LIMIT 20',
      [req.params.id]
    );

    res.json({
      success: true,
      data: {
        conversation: conversation
          ? { ...conversation, other_user_online: isUserOnline(conversation.other_user_id) }
          : null,
        messages,
        offers,
        hasMore: rows.length === limit,
      },
    });
  } catch (err) {
    next(err);
  }
});

conversationsRouter.post('/:id/messages', requireAuth, uploadMemory.single('image'), async (req, res, next) => {
  try {
    const data = sendMessageSchema.parse(req.body);
    const db = getDb();

    const participant = await db.get(
      'SELECT * FROM conversation_participants WHERE conversation_id = ? AND user_id = ?',
      [req.params.id, req.user!.id]
    );
    if (!participant) throw forbidden('You do not have access to this conversation');

    const other = await db.get<{ user_id: string; is_blocked: number }>(
      'SELECT user_id, is_blocked FROM conversation_participants WHERE conversation_id = ? AND user_id != ?',
      [req.params.id, req.user!.id]
    );
    if (other?.is_blocked) throw forbidden('You cannot message this user');

    if (!data.body && !req.file) {
      throw badRequest('Message text or image is required');
    }

    const now = new Date().toISOString();
    const msgId = uuidv4();
    const attachments: Array<{ id: string; url: string; mime_type: string; size_bytes: number }> = [];

    if (req.file) {
      const uploaded = await uploadMediaFile(req.file, 'chat', false);
      const attId = uuidv4();
      await db.run(
        `INSERT INTO messages (id, conversation_id, sender_id, client_msg_id, message_type, body, status, created_at)
         VALUES (?, ?, ?, ?, 'image', ?, 'sent', ?)`,
        [msgId, req.params.id, req.user!.id, data.client_msg_id || null, data.body || 'Sent an image', now]
      );
      await db.run(
        `INSERT INTO message_attachments (id, message_id, url, storage_key, mime_type, size_bytes, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [attId, msgId, uploaded.url, uploaded.storageKey, req.file.mimetype, req.file.size, now]
      );
      attachments.push({ id: attId, url: uploaded.url, mime_type: req.file.mimetype, size_bytes: req.file.size });
    } else {
      await db.run(
        `INSERT INTO messages (id, conversation_id, sender_id, client_msg_id, message_type, body, status, created_at)
         VALUES (?, ?, ?, ?, 'text', ?, 'sent', ?)`,
        [msgId, req.params.id, req.user!.id, data.client_msg_id || null, data.body, now]
      );
    }

    const preview = data.body ? data.body.slice(0, 120) : 'Image attachment';
    await db.run(
      'UPDATE conversations SET last_message_at = ?, last_message_preview = ?, updated_at = ? WHERE id = ?',
      [now, preview, now, req.params.id]
    );

    if (other) {
      await db.run(
        'UPDATE conversation_participants SET unread_count = unread_count + 1 WHERE conversation_id = ? AND user_id = ?',
        [req.params.id, other.user_id]
      );
    }

    const message = {
      id: msgId,
      conversation_id: req.params.id,
      sender_id: req.user!.id,
      sender_name: req.user!.full_name,
      message_type: req.file ? 'image' : 'text',
      body: data.body || 'Sent an image',
      status: 'sent',
      created_at: now,
      attachments,
    };

    emitToConversation(String(req.params.id), 'message:new', message);
    if (other) {
      emitToUser(other.user_id, 'message:new', message);
      const conv = await db.get<{ title: string | null }>(
        'SELECT l.title FROM conversations c LEFT JOIN listings l ON l.id = c.listing_id WHERE c.id = ?',
        [req.params.id]
      );
      await notifyUser({
        userId: other.user_id,
        type: 'new_message',
        title: `New message from ${req.user!.full_name}`,
        body: preview,
        linkUrl: `/messages/${req.params.id}`,
        whatsappVars: { item: conv?.title || 'SAADHO listing' },
        batchKey: `${other.user_id}:${req.params.id}`,
      });
    }

    res.status(201).json({ success: true, data: message });
  } catch (err) {
    next(err);
  }
});

conversationsRouter.patch('/:id/archive', requireAuth, async (req, res, next) => {
  try {
    const db = getDb();
    const archived = req.body.archived ? 1 : 0;
    await db.run(
      'UPDATE conversation_participants SET is_archived = ? WHERE conversation_id = ? AND user_id = ?',
      [archived, req.params.id, req.user!.id]
    );
    res.json({ success: true, data: { archived: Boolean(archived) } });
  } catch (err) {
    next(err);
  }
});

conversationsRouter.post('/:id/block', requireAuth, async (req, res, next) => {
  try {
    const db = getDb();
    const blocked = req.body.blocked !== false ? 1 : 0;
    await db.run(
      'UPDATE conversation_participants SET is_blocked = ? WHERE conversation_id = ? AND user_id = ?',
      [blocked, req.params.id, req.user!.id]
    );
    res.json({ success: true, data: { blocked: Boolean(blocked) } });
  } catch (err) {
    next(err);
  }
});

conversationsRouter.post('/:id/report', requireAuth, async (req, res, next) => {
  try {
    const data = reportSchema.parse(req.body);
    const db = getDb();
    const participant = await db.get(
      'SELECT id FROM conversation_participants WHERE conversation_id = ? AND user_id = ?',
      [req.params.id, req.user!.id]
    );
    if (!participant) throw forbidden();

    const now = new Date().toISOString();
    const id = uuidv4();
    await db.run(
      `INSERT INTO reports (id, reporter_id, target_type, target_id, reason, details, status, created_at, updated_at)
       VALUES (?, ?, 'conversation', ?, ?, ?, 'open', ?, ?)`,
      [id, req.user!.id, req.params.id, data.reason, data.details || null, now, now]
    );
    res.status(201).json({ success: true, data: { id, status: 'open' } });
  } catch (err) {
    next(err);
  }
});
