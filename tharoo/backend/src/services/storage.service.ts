import fs from 'node:fs/promises';
import path from 'node:path';
import { env } from '../config/env.js';
import { getDb } from '../database/db.js';
import { badRequest } from '../utils/errors.js';

const ALLOWED_IMAGE_MIMES = new Set(['image/webp', 'image/jpeg', 'image/png']);
const MAX_IMAGE_BYTES = 105 * 1024; // Strict 100 KB limit (with 5 KB buffer)

function hasValidImageMagicBytes(buf: Buffer): 'webp' | 'jpg' | 'png' | null {
  if (buf.length < 12) return null;
  // WebP: "RIFF" .... "WEBP"
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
    return 'webp';
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'jpg';
  }
  // PNG: 89 50 4E 47
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return 'png';
  }
  return null;
}

function containsScriptPayload(buf: Buffer): boolean {
  const head = buf.subarray(0, Math.min(buf.length, 4096)).toString('utf8').toLowerCase();
  return head.includes('<script') || head.includes('<?php') || head.includes('<svg');
}

async function buildUserSnapshot(userId: string) {
  const db = getDb();
  const user = await db.get<{
    id: string;
    full_name: string;
    mobile_number: string;
    email: string;
  }>('SELECT id, full_name, mobile_number, email FROM users WHERE id = ?', [userId]);

  const addr = await db.get<{ district: string }>(
    'SELECT district FROM user_addresses WHERE user_id = ? AND is_primary = 1',
    [userId]
  );

  const activeListings = await db.query(
    `SELECT id, title, price_paise, quantity, measurement_unit, status, created_at
     FROM listings WHERE owner_id = ? AND status IN ('active', 'reserved', 'pending_approval')`,
    [userId]
  );

  const activeOrders = await db.query(
    `SELECT id, order_number, item_title, agreed_price_paise, status, created_at
     FROM orders WHERE (buyer_id = ? OR seller_id = ?) AND status NOT IN ('completed', 'cancelled')`,
    [userId, userId]
  );

  return {
    userInfo: {
      userId,
      name: user?.full_name || '',
      mobile: user?.mobile_number || '',
      email: user?.email || '',
      district: addr?.district || 'Kerala',
    },
    currentState: {
      active_listings: activeListings,
      active_orders: activeOrders,
    },
  };
}

export async function uploadMediaFile(
  file: Express.Multer.File,
  folder: 'listings' | 'chat' | 'payments' | 'profiles' | 'platform',
  _allowVideo = false,
  context?: { userId?: string; listingId?: string }
): Promise<{ url: string; storageKey: string }> {
  if (!ALLOWED_IMAGE_MIMES.has(file.mimetype)) {
    throw badRequest('Unsupported image format. Please use a valid photo.');
  }

  const detectedType = hasValidImageMagicBytes(file.buffer);
  if (!detectedType || containsScriptPayload(file.buffer)) {
    throw badRequest('Invalid or unsafe image file.');
  }

  if (file.size > MAX_IMAGE_BYTES) {
    throw badRequest('Image file is too large.');
  }

  const userId = (context?.userId || folder).replace(/[^a-zA-Z0-9_-]/g, '');
  const listingId = (context?.listingId || 'item').replace(/[^a-zA-Z0-9_-]/g, '');
  const ext = `.${detectedType}`;
  const filename = `${listingId}_${Date.now()}${ext}`;

  // 1. Upload directly to VPS /storage/<userId>/uploaded/ when VPS realtime bridge is active
  if (env.realtime.url && !env.isTest) {
    const snap = context?.userId ? await buildUserSnapshot(context.userId) : undefined;
    const res = await fetch(`${env.realtime.url}/internal/storage/upload`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-internal-secret': env.realtime.internalSecret,
      },
      body: JSON.stringify({
        userId,
        listingId,
        filename,
        base64Data: file.buffer.toString('base64'),
        userInfo: snap?.userInfo,
        currentState: snap?.currentState,
      }),
      signal: AbortSignal.timeout(10000),
    });

    const data = (await res.json().catch(() => null)) as {
      ok?: boolean;
      url?: string;
      storageKey?: string;
      error?: string;
    } | null;

    if (!res.ok || !data?.ok || !data.url || !data.storageKey) {
      throw badRequest(data?.error || 'Failed to upload image to VPS storage');
    }

    return { url: data.url, storageKey: data.storageKey };
  }

  // 2. Local fallback structured identically: uploads/<userId>/uploaded/<filename>
  const userRoot = path.resolve(process.cwd(), 'uploads', userId);
  const uploadedDir = path.join(userRoot, 'uploaded');
  await fs.mkdir(uploadedDir, { recursive: true });

  const storageKey = `${userId}/uploaded/${filename}`;
  await fs.writeFile(path.join(uploadedDir, filename), file.buffer);

  if (context?.userId) {
    const snap = await buildUserSnapshot(context.userId);
    await fs.writeFile(path.join(userRoot, 'userinfo.json'), JSON.stringify(snap.userInfo, null, 2), 'utf8');
    await fs.writeFile(path.join(userRoot, 'current-state.json'), JSON.stringify(snap.currentState, null, 2), 'utf8');
  }

  return {
    url: `/uploads/${storageKey}`,
    storageKey,
  };
}

export async function syncUserVpsState(userId: string): Promise<void> {
  if (!userId || env.isTest) return;
  try {
    const snap = await buildUserSnapshot(userId);
    if (env.realtime.url) {
      await fetch(`${env.realtime.url}/internal/storage/sync-state`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-internal-secret': env.realtime.internalSecret,
        },
        body: JSON.stringify({ userId, ...snap }),
        signal: AbortSignal.timeout(5000),
      });
    }
  } catch {
    // ignore background sync errors
  }
}

export async function cleanupListingImagesOnComplete(
  userId: string,
  listingId: string,
  addedRevenuePaise = 0
): Promise<void> {
  const db = getDb();
  const images = await db.query<{ id: string; storage_key: string | null }>(
    'SELECT id, storage_key FROM listing_images WHERE listing_id = ?',
    [listingId]
  );
  const storageKeys = images.map((i) => i.storage_key).filter(Boolean) as string[];

  // Remove image records from DB since listing is completed/sold
  await db.run('DELETE FROM listing_images WHERE listing_id = ?', [listingId]);

  if (env.realtime.url && !env.isTest) {
    try {
      const snap = await buildUserSnapshot(userId);
      await fetch(`${env.realtime.url}/internal/storage/complete-cleanup`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-internal-secret': env.realtime.internalSecret,
        },
        body: JSON.stringify({
          userId,
          listingId,
          storageKeys,
          addedRevenuePaise,
          currentState: snap.currentState,
        }),
        signal: AbortSignal.timeout(6000),
      });
    } catch {
      // ignore
    }
  } else {
    // Local disk cleanup
    for (const key of storageKeys) {
      const fullPath = path.resolve(process.cwd(), 'uploads', key);
      await fs.unlink(fullPath).catch(() => {});
    }
  }
}
