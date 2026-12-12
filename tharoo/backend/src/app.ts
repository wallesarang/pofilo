import path from 'node:path';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import { getDb } from './database/db.js';
import { errorHandler } from './middleware/errorHandler.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { usersRouter } from './modules/users/users.routes.js';
import { categoriesRouter } from './modules/categories/categories.routes.js';
import { listingsRouter } from './modules/listings/listings.routes.js';
import { conversationsRouter } from './modules/conversations/conversations.routes.js';
import { offersRouter } from './modules/offers/offers.routes.js';
import { ordersRouter } from './modules/orders/orders.routes.js';
import { wantedRouter } from './modules/wanted/wanted.routes.js';
import { notificationsRouter } from './modules/notifications/notifications.routes.js';
import { adminRouter, postPaymentConfirmedChatMessage } from './modules/admin/admin.routes.js';
import { locationRouter } from './modules/location/location.routes.js';
import { notifyUser } from './services/notification.service.js';
import { emitToUser } from './realtime/socket.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        if (
          !origin ||
          env.corsOrigins.includes(origin) ||
          (!env.isProd && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin))
        ) {
          return callback(null, true);
        }
        return callback(new Error(`Not allowed by CORS: ${origin}`));
      },
      credentials: true,
    })
  );

  app.use(cookieParser());
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  app.use(
    '/api/',
    rateLimit({
      windowMs: 60 * 1000,
      max: 240,
      standardHeaders: true,
      legacyHeaders: false,
    })
  );

  // Serve local uploads safely in development (when R2 is not configured)
  app.use('/uploads', express.static(path.resolve(process.cwd(), 'uploads')));

  // Health check endpoint
  app.get('/api/v1/health', async (_req, res) => {
    try {
      const db = getDb();
      await db.get('SELECT 1 AS ok');
      res.json({
        success: true,
        data: {
          status: 'ok',
          service: 'saadho-api',
          database: db.dialect,
          storage: env.r2.isConfigured ? 'cloudflare-r2' : 'local-disk',
          whatsapp: env.whatsapp.isConfigured ? 'configured' : 'unconfigured',
          email: env.resend.isConfigured ? 'resend-configured' : 'unconfigured',
          timestamp: new Date().toISOString(),
        },
      });
    } catch {
      res.status(503).json({ success: false, error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable' } });
    }
  });

  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/users', usersRouter);
  app.use('/api/v1/categories', categoriesRouter);
  app.use('/api/v1/listings', listingsRouter);
  app.use('/api/v1/conversations', conversationsRouter);
  app.use('/api/v1/offers', offersRouter);
  app.use('/api/v1/orders', ordersRouter);
  app.use('/api/v1/wanted', wantedRouter);
  app.use('/api/v1/notifications', notificationsRouter);
  app.use('/api/v1/admin', adminRouter);
  app.use('/api/v1/location', locationRouter);

  // Live UPI Payment Notification Webhook from SMS Gateway (/tro/payment-webhook)
  app.post('/tro/payment-webhook', async (req, res, next) => {
    try {
      const db = getDb();
      const body = req.body || {};
      const rawText = String(body.text || body.message || body.body || '');
      const amountRupees =
        Number(body.amount_rupees ?? body.amount) ||
        (() => {
          const m = rawText.match(/(?:rs\.?|inr|₹)\s*([0-9]+(?:\.[0-9]{1,2})?)/i);
          return m ? Number(m[1]) : 0;
        })();
      const amountPaise = Math.round(amountRupees * 100);
      const orderNumber =
        String(body.order_number || '').trim() ||
        (rawText.match(/TH[A-Z0-9-]{4,}/i)?.[0] || '');

      if (!amountPaise && !orderNumber) {
        return res.status(400).json({ success: false, error: 'Missing payment amount or order number' });
      }

      const cutoffIso = new Date(Date.now() - 60 * 60 * 1000).toISOString();
      const order = orderNumber
        ? await db.get<Record<string, any>>(
            `SELECT * FROM orders
             WHERE order_number = ?
               AND status IN ('awaiting_payment', 'payment_submitted')
               AND created_at >= ?
             LIMIT 1`,
            [orderNumber, cutoffIso]
          )
        : await db.get<Record<string, any>>(
            `SELECT * FROM orders
             WHERE total_payable_paise = ?
               AND status IN ('awaiting_payment', 'payment_submitted')
               AND created_at >= ?
             ORDER BY created_at DESC
             LIMIT 1`,
            [amountPaise, cutoffIso]
          );

      if (!order) {
        return res.json({ success: true, matched: false, message: 'No active order within 60-minute window' });
      }

      const nowIso = new Date().toISOString();
      await db.run(
        `UPDATE orders SET status = 'payment_confirmed', updated_at = ? WHERE id = ?`,
        [nowIso, order.id]
      );

      await postPaymentConfirmedChatMessage(order);
      emitToUser(order.buyer_id, 'order:updated', { orderId: order.id, status: 'payment_confirmed' });
      emitToUser(order.seller_id, 'order:updated', { orderId: order.id, status: 'payment_confirmed' });

      await notifyUser({
        userId: order.buyer_id,
        type: 'payment_verified',
        title: `Payment done for ${order.order_number}`,
        body: 'Your UPI payment has been confirmed automatically.',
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

      res.json({
        success: true,
        matched: true,
        order_id: order.id,
        order_number: order.order_number,
        status: 'payment_confirmed',
      });
    } catch (err) {
      next(err);
    }
  });

  app.use((_req, res) => {
    res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Endpoint not found' } });
  });

  app.use(errorHandler);
  return app;
}
