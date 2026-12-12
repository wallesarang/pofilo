import http from 'node:http';
import crypto from 'node:crypto';
import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { Server as SocketIOServer, type Socket } from 'socket.io';
import { v4 as uuidv4 } from 'uuid';
import { createRealtimeDb } from './db.js';
import { whatsappManager } from './whatsapp.js';
import { resendManager } from './resend.js';
import { createWhatsAppPanelRouter } from './whatsapp-panel.js';
import { createVpsStorageRouter, STORAGE_ROOT } from './storage.js';

dotenv.config();

const PORT = Number(process.env.PORT || 4001);
const CORS_ORIGINS = (process.env.CORS_ORIGINS || 'http://localhost:5173')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const INTERNAL_SECRET = process.env.REALTIME_INTERNAL_SECRET || 'dev-realtime-secret';
const DATABASE_URL = process.env.DATABASE_URL || 'sqlite:./data/saadho.db';

const db = await createRealtimeDb(DATABASE_URL);
const onlineUserSockets = new Map<string, Set<string>>();

interface SocketUser {
  id: string;
  fullName: string;
}

function verifySocketToken(token: string | undefined): SocketUser | null {
  if (!token || !token.includes('.')) return null;
  const [data, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', INTERNAL_SECRET).update(data).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as {
      userId: string;
      fullName: string;
      exp: number;
    };
    if (!parsed.userId || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return { id: parsed.userId, fullName: parsed.fullName };
  } catch {
    return null;
  }
}

const app = express();
app.set('trust proxy', 1);
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));

// Serve uploaded user images from /var/www/tharoo-realtime/storage/<userId>/uploaded/<file>
app.use('/uploads', express.static(STORAGE_ROOT, { maxAge: '7d' }));

// Internal VPS user-folder storage & auto-cleanup bridge
const PUBLIC_REALTIME_URL = process.env.PUBLIC_REALTIME_URL || 'https://realtime.5araang.in';
app.use('/internal/storage', createVpsStorageRouter(INTERNAL_SECRET, PUBLIC_REALTIME_URL));

// Password-protected WhatsApp QR Connect panel at /whatsapp (same-origin panel, mounted before cross-origin CORS)
app.use('/whatsapp', createWhatsAppPanelRouter());

app.use(
  cors({
    origin: (origin, cb) => {
      if (
        !origin ||
        CORS_ORIGINS.includes(origin) ||
        origin.endsWith('.tharoo.shop') ||
        origin.endsWith('://tharoo.shop') ||
        origin.endsWith('.5araang.in') ||
        origin.endsWith('://5araang.in') ||
        origin.endsWith('.vercel.app') ||
        origin.startsWith('http://localhost:') ||
        origin.startsWith('http://151.242.187.140')
      ) {
        return cb(null, true);
      }
      return cb(null, false);
    },
    credentials: true,
  })
);

const httpServer = http.createServer(app);
const io = new SocketIOServer(httpServer, {
  cors: {
    origin: CORS_ORIGINS,
    credentials: true,
  },
  transports: ['websocket', 'polling'],
});

// Health check
app.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'saadho-vps-realtime',
    dialect: db.dialect,
    onlineUsers: onlineUserSockets.size,
    whatsapp: whatsappManager.getStatus().status,
    resend: resendManager.getStatus().configured ? 'configured' : 'unconfigured',
    timestamp: new Date().toISOString(),
  });
});

// Internal Resend email endpoint called by Backend API
app.post('/internal/email/send', async (req, res) => {
  const secret = req.headers['x-internal-secret'];
  const bearer = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (secret !== INTERNAL_SECRET && bearer !== INTERNAL_SECRET) {
    return res.status(401).json({ ok: false, error: 'Unauthorized' });
  }
  const { to, subject, html } = req.body || {};
  if (!to || !subject || !html) {
    return res.status(400).json({ ok: false, error: 'to, subject, and html are required' });
  }
  const result = await resendManager.sendEmail({ to: String(to), subject: String(subject), html: String(html) });
  return res.status(result.ok ? 200 : 503).json(result);
});

// Internal WhatsApp send endpoint called by Vercel Backend API
app.post('/internal/whatsapp/send', async (req, res) => {
  const secret = req.headers['x-internal-secret'];
  const bearer = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (secret !== INTERNAL_SECRET && bearer !== INTERNAL_SECRET) {
    return res.status(401).json({ ok: false, error: 'Unauthorized' });
  }
  const { to, message, event } = req.body || {};
  if (!to || !message) {
    return res.status(400).json({ ok: false, error: 'to and message are required' });
  }
  const result = await whatsappManager.sendMessage(String(to), String(message), event === 'access_key');
  return res.status(result.ok ? 200 : 503).json(result);
});

// Internal HTTP bridge called by Vercel Backend API to push real-time events (offers, orders, notifications, image messages)
app.post('/internal/emit', (req, res) => {
  const secret = req.headers['x-internal-secret'];
  if (secret !== INTERNAL_SECRET) {
    return res.status(401).json({ ok: false, error: 'Unauthorized' });
  }
  const { room, event, payload } = req.body || {};
  if (!room || !event) {
    return res.status(400).json({ ok: false, error: 'room and event are required' });
  }
  io.to(String(room)).emit(String(event), payload);
  return res.json({ ok: true });
});

app.get('/internal/online', (req, res) => {
  const secret = req.headers['x-internal-secret'];
  if (secret !== INTERNAL_SECRET) {
    return res.status(401).json({ ok: false, error: 'Unauthorized' });
  }
  const ids = String(req.query.userIds || '')
    .split(',')
    .filter(Boolean);
  const online: Record<string, boolean> = {};
  for (const id of ids) {
    const s = onlineUserSockets.get(id);
    online[id] = Boolean(s && s.size > 0);
  }
  res.json({ ok: true, online });
});

// Authenticate every Socket.IO connection with HMAC-signed token from Vercel Backend
io.use((socket, next) => {
  const token = socket.handshake.auth?.token as string | undefined;
  const user = verifySocketToken(token);
  if (!user) {
    return next(new Error('UNAUTHORIZED'));
  }
  (socket.data as { user: SocketUser }).user = user;
  next();
});

io.on('connection', (socket: Socket) => {
  const user = (socket.data as { user: SocketUser }).user;
  socket.join(`user:${user.id}`);

  if (!onlineUserSockets.has(user.id)) {
    onlineUserSockets.set(user.id, new Set());
  }
  onlineUserSockets.get(user.id)!.add(socket.id);
  io.emit('user:presence', { userId: user.id, online: true });

  socket.on('conversation:join', async (conversationId: string, ack?: (r: unknown) => void) => {
    try {
      const member = await db.get(
        'SELECT id FROM conversation_participants WHERE conversation_id = ? AND user_id = ?',
        [conversationId, user.id]
      );
      if (!member) {
        ack?.({ ok: false, error: 'Forbidden' });
        return;
      }
      socket.join(`conv:${conversationId}`);
      ack?.({ ok: true });
    } catch {
      ack?.({ ok: false, error: 'Database error' });
    }
  });

  socket.on('conversation:leave', (conversationId: string) => {
    socket.leave(`conv:${conversationId}`);
  });

  socket.on(
    'message:send',
    async (
      payload: { conversationId: string; body: string; clientMsgId?: string },
      ack?: (r: unknown) => void
    ) => {
      try {
        const { conversationId, body, clientMsgId } = payload || {};
        const trimmed = typeof body === 'string' ? body.trim() : '';
        if (!conversationId || !trimmed || trimmed.length > 4000) {
          ack?.({ ok: false, error: 'Invalid message' });
          return;
        }

        const participant = await db.get<{ id: string }>(
          'SELECT id FROM conversation_participants WHERE conversation_id = ? AND user_id = ?',
          [conversationId, user.id]
        );
        if (!participant) {
          ack?.({ ok: false, error: 'Forbidden' });
          return;
        }

        const other = await db.get<{ user_id: string; is_blocked: number }>(
          'SELECT user_id, is_blocked FROM conversation_participants WHERE conversation_id = ? AND user_id != ?',
          [conversationId, user.id]
        );
        if (other?.is_blocked) {
          ack?.({ ok: false, error: 'You cannot message this user' });
          return;
        }

        if (clientMsgId) {
          const existing = await db.get('SELECT * FROM messages WHERE conversation_id = ? AND client_msg_id = ?', [
            conversationId,
            clientMsgId,
          ]);
          if (existing) {
            ack?.({ ok: true, message: existing });
            return;
          }
        }

        const now = new Date().toISOString();
        const msgId = uuidv4();

        await db.run(
          `INSERT INTO messages (id, conversation_id, sender_id, client_msg_id, message_type, body, status, created_at)
           VALUES (?, ?, ?, ?, 'text', ?, 'sent', ?)`,
          [msgId, conversationId, user.id, clientMsgId || null, trimmed, now]
        );

        await db.run(
          'UPDATE conversations SET last_message_at = ?, last_message_preview = ?, updated_at = ? WHERE id = ?',
          [now, trimmed.slice(0, 120), now, conversationId]
        );

        if (other) {
          await db.run(
            'UPDATE conversation_participants SET unread_count = unread_count + 1 WHERE conversation_id = ? AND user_id = ?',
            [conversationId, other.user_id]
          );
        }

        const message = {
          id: msgId,
          conversation_id: conversationId,
          sender_id: user.id,
          sender_name: user.fullName,
          client_msg_id: clientMsgId || null,
          message_type: 'text',
          body: trimmed,
          metadata_json: null,
          status: 'sent',
          delivered_at: null,
          read_at: null,
          created_at: now,
          attachments: [],
        };

        io.to(`conv:${conversationId}`).emit('message:new', message);
        if (other) {
          io.to(`user:${other.user_id}`).emit('message:new', message);
        }
        ack?.({ ok: true, message });
      } catch (err) {
        console.error('[VPS_REALTIME] message:send failed:', err);
        ack?.({ ok: false, error: 'Failed to send message' });
      }
    }
  );

  socket.on('message:delivered', async ({ messageId, conversationId }: { messageId: string; conversationId: string }) => {
    try {
      const member = await db.get(
        'SELECT id FROM conversation_participants WHERE conversation_id = ? AND user_id = ?',
        [conversationId, user.id]
      );
      if (!member) return;
      const now = new Date().toISOString();
      await db.run(
        `UPDATE messages SET status = CASE WHEN status = 'read' THEN 'read' ELSE 'delivered' END, delivered_at = COALESCE(delivered_at, ?)
         WHERE id = ? AND conversation_id = ? AND sender_id != ?`,
        [now, messageId, conversationId, user.id]
      );
      io.to(`conv:${conversationId}`).emit('message:delivered', { messageId, conversationId, deliveredAt: now });
    } catch {
      // ignore
    }
  });

  socket.on('message:read', async ({ conversationId }: { conversationId: string }) => {
    try {
      const member = await db.get(
        'SELECT id FROM conversation_participants WHERE conversation_id = ? AND user_id = ?',
        [conversationId, user.id]
      );
      if (!member) return;
      const now = new Date().toISOString();
      await db.run(
        `UPDATE messages SET status = 'read', read_at = COALESCE(read_at, ?), delivered_at = COALESCE(delivered_at, ?)
         WHERE conversation_id = ? AND sender_id != ? AND status != 'read'`,
        [now, now, conversationId, user.id]
      );
      await db.run(
        'UPDATE conversation_participants SET unread_count = 0, last_read_at = ? WHERE conversation_id = ? AND user_id = ?',
        [now, conversationId, user.id]
      );
      io.to(`conv:${conversationId}`).emit('message:read', { conversationId, readerId: user.id, readAt: now });
    } catch {
      // ignore
    }
  });

  socket.on('typing:start', ({ conversationId }: { conversationId: string }) => {
    socket.to(`conv:${conversationId}`).emit('typing:start', { conversationId, userId: user.id, name: user.fullName });
  });

  socket.on('typing:stop', ({ conversationId }: { conversationId: string }) => {
    socket.to(`conv:${conversationId}`).emit('typing:stop', { conversationId, userId: user.id });
  });

  socket.on('disconnect', () => {
    const set = onlineUserSockets.get(user.id);
    if (set) {
      set.delete(socket.id);
      if (set.size === 0) {
        onlineUserSockets.delete(user.id);
        io.emit('user:presence', { userId: user.id, online: false });
      }
    }
  });
});

httpServer.listen(PORT, () => {
  console.log(`[SAADHO VPS Realtime] Socket.IO listening on port ${PORT} (db: ${db.dialect})`);
});

const shutdown = async () => {
  httpServer.close();
  await db.close();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
