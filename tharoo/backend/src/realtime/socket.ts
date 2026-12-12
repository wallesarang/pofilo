import crypto from 'node:crypto';
import type { Server as HttpServer } from 'node:http';
import { Server as SocketIOServer } from 'socket.io';
import { env } from '../config/env.js';

let ioInstance: SocketIOServer | null = null;
const localOnlineUsers = new Set<string>();

export function signSocketToken(payload: { userId: string; fullName: string }): string {
  const exp = Math.floor(Date.now() / 1000) + 60 * 60 * 12; // 12 hours
  const data = Buffer.from(JSON.stringify({ ...payload, exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', env.realtime.internalSecret).update(data).digest('base64url');
  return `${data}.${sig}`;
}

export function isUserOnline(userId: string): boolean {
  return localOnlineUsers.has(userId);
}

async function postToRealtimeServer(target: { room: string; event: string; payload: unknown }) {
  if (!env.realtime.url) return;
  try {
    await fetch(`${env.realtime.url}/internal/emit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-internal-secret': env.realtime.internalSecret,
      },
      body: JSON.stringify(target),
      signal: AbortSignal.timeout(4000),
    });
  } catch (err) {
    console.warn('[SAADHO_REALTIME_BRIDGE] Failed to push event to VPS realtime server:', err instanceof Error ? err.message : err);
  }
}

export function emitToUser(userId: string, event: string, payload: unknown): void {
  const room = `user:${userId}`;
  if (ioInstance) {
    ioInstance.to(room).emit(event, payload);
  }
  if (env.realtime.url) {
    void postToRealtimeServer({ room, event, payload });
  }
}

export function emitToConversation(conversationId: string, event: string, payload: unknown): void {
  const room = `conv:${conversationId}`;
  if (ioInstance) {
    ioInstance.to(room).emit(event, payload);
  }
  if (env.realtime.url) {
    void postToRealtimeServer({ room, event, payload });
  }
}

/**
 * Optional local fallback Socket.IO attachment.
 * In production, Vercel runs ONLY the stateless REST API (api/index.ts),
 * while the dedicated `vps-realtime/` server handles all Socket.IO connections.
 */
export function initSocketServer(httpServer: HttpServer): SocketIOServer {
  const io = new SocketIOServer(httpServer, {
    cors: { origin: env.corsOrigins, credentials: true },
    transports: ['websocket', 'polling'],
  });
  ioInstance = io;
  return io;
}
