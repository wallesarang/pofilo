import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../database/db.js';
import { sendWhatsAppNotification, type WhatsAppEventType } from './whatsapp.service.js';
import { sendEmail } from './email.service.js';
import { emitToUser } from '../realtime/socket.js';
import { env } from '../config/env.js';

const chatBatchTimestamps = new Map<string, number>();
const CHAT_BATCH_WINDOW_MS = 10 * 60 * 1000;

interface CreateNotificationInput {
  userId: string;
  type: WhatsAppEventType;
  title: string;
  body: string;
  linkUrl?: string;
  whatsappVars?: Record<string, string>;
  batchKey?: string;
}

export async function notifyUser(input: CreateNotificationInput) {
  const db = getDb();
  const now = new Date().toISOString();
  const id = uuidv4();

  const user = await db.get<{ mobile_number: string; email: string }>(
    'SELECT mobile_number, email FROM users WHERE id = ?',
    [input.userId]
  );
  const prefs = await db.get<{
    whatsapp_offers: number;
    whatsapp_orders: number;
    whatsapp_payments: number;
    whatsapp_messages: number;
    whatsapp_listings: number;
  }>('SELECT * FROM notification_preferences WHERE user_id = ?', [input.userId]);

  let shouldSendWhatsApp = false;
  if (user?.mobile_number) {
    const p = prefs || {
      whatsapp_offers: 1,
      whatsapp_orders: 1,
      whatsapp_payments: 1,
      whatsapp_messages: 0,
      whatsapp_listings: 1,
    };

    if (['offer_new', 'offer_countered', 'offer_accepted', 'offer_rejected'].includes(input.type)) {
      shouldSendWhatsApp = Boolean(p.whatsapp_offers);
    } else if (['order_created'].includes(input.type)) {
      shouldSendWhatsApp = Boolean(p.whatsapp_orders);
    } else if (['payment_submitted', 'payment_verified', 'payout_updated'].includes(input.type)) {
      shouldSendWhatsApp = Boolean(p.whatsapp_payments);
    } else if (['listing_approved', 'listing_rejected'].includes(input.type)) {
      shouldSendWhatsApp = Boolean(p.whatsapp_listings);
    } else if (input.type === 'new_message') {
      if (p.whatsapp_messages) {
        const key = input.batchKey || `${input.userId}:chat`;
        const last = chatBatchTimestamps.get(key) || 0;
        if (Date.now() - last > CHAT_BATCH_WINDOW_MS) {
          chatBatchTimestamps.set(key, Date.now());
          shouldSendWhatsApp = true;
        }
      }
    }
  }

  let whatsappStatus = 'skipped';
  if (shouldSendWhatsApp && user?.mobile_number && input.whatsappVars) {
    const res = await sendWhatsAppNotification(user.mobile_number, input.type, input.whatsappVars);
    whatsappStatus = res.status;
  }

  // Send transactional email only for non-bidding/offer events (bidding/offers use WhatsApp only)
  const isOfferOrBid = ['offer_new', 'offer_countered', 'offer_accepted', 'offer_rejected'].includes(input.type);
  if (shouldSendWhatsApp && !isOfferOrBid && user?.email) {
    const actionLink = input.linkUrl ? `${env.appUrl}${input.linkUrl}` : env.appUrl;
    void sendEmail({
      to: user.email,
      subject: `${input.title} — THAROO`,
      html: `
        <div style="font-family:system-ui,-apple-system,sans-serif;max-width:520px;margin:0 auto;color:#1C2420;">
          <h2 style="color:#1B4332;margin-bottom:8px;">${input.title}</h2>
          <p style="color:#3C4942;line-height:1.5;">${input.body}</p>
          <p style="margin-top:18px;">
            <a href="${actionLink}" style="display:inline-block;background:#1B4332;color:#fff;padding:10px 18px;border-radius:10px;text-decoration:none;font-weight:600;font-size:14px;">Open on THAROO</a>
          </p>
        </div>
      `,
    });
  }

  await db.run(
    `INSERT INTO notifications (id, user_id, type, title, body, link_url, is_read, whatsapp_status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)`,
    [id, input.userId, input.type, input.title, input.body, input.linkUrl || null, whatsappStatus, now]
  );

  const notification = {
    id,
    user_id: input.userId,
    type: input.type,
    title: input.title,
    body: input.body,
    link_url: input.linkUrl || null,
    is_read: 0,
    whatsapp_status: whatsappStatus,
    created_at: now,
  };

  emitToUser(input.userId, 'notification:new', notification);
  return notification;
}
