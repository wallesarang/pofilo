import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import { Router } from 'express';

export const STORAGE_ROOT = path.resolve(process.cwd(), 'storage');
const MAX_IMAGE_BYTES = 110 * 1024; // ~100 KB limit

interface UserInfoJson {
  userId: string;
  name?: string;
  mobile?: string;
  email?: string;
  district?: string;
  total_revenue_paise: number;
  completed_deals_count: number;
  updated_at: string;
}

function sanitizeSegment(seg: string): string {
  return String(seg || '').replace(/[^a-zA-Z0-9_-]/g, '');
}

async function ensureUserFolder(userId: string) {
  const safeUid = sanitizeSegment(userId);
  if (!safeUid) throw new Error('Invalid userId');
  const userDir = path.join(STORAGE_ROOT, safeUid);
  const uploadedDir = path.join(userDir, 'uploaded');
  await fs.mkdir(uploadedDir, { recursive: true });
  return { safeUid, userDir, uploadedDir };
}

async function readUserInfo(userDir: string, userId: string): Promise<UserInfoJson> {
  const file = path.join(userDir, 'userinfo.json');
  try {
    if (fsSync.existsSync(file)) {
      return JSON.parse(await fs.readFile(file, 'utf8')) as UserInfoJson;
    }
  } catch {
    // ignore
  }
  return {
    userId,
    total_revenue_paise: 0,
    completed_deals_count: 0,
    updated_at: new Date().toISOString(),
  };
}

function isSafeImageBuffer(buf: Buffer): 'webp' | 'jpg' | 'png' | null {
  if (buf.length < 12) return null;
  const head = buf.subarray(0, Math.min(buf.length, 4096)).toString('utf8').toLowerCase();
  if (head.includes('<script') || head.includes('<?php') || head.includes('<svg')) return null;

  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
    return 'webp';
  }
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png';
  return null;
}

export function createVpsStorageRouter(internalSecret: string, publicBaseUrl: string): Router {
  const router = Router();

  router.use((req, res, next) => {
    const secret = req.headers['x-internal-secret'];
    const bearer = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (secret !== internalSecret && bearer !== internalSecret) {
      return res.status(401).json({ ok: false, error: 'Unauthorized' });
    }
    next();
  });

  // 1. Upload listing image (max 100 KB, stored in /storage/<userId>/uploaded/<file>)
  router.post('/upload', async (req, res) => {
    try {
      const { userId, listingId, filename, base64Data, userInfo, currentState } = req.body || {};
      if (!userId || !base64Data) {
        return res.status(400).json({ ok: false, error: 'userId and base64Data are required' });
      }

      const buf = Buffer.from(String(base64Data), 'base64');
      if (buf.byteLength > MAX_IMAGE_BYTES) {
        return res.status(400).json({ ok: false, error: 'Image exceeds size limit' });
      }

      const detectedExt = isSafeImageBuffer(buf);
      if (!detectedExt) {
        return res.status(400).json({ ok: false, error: 'Invalid or unsafe image file' });
      }

      const { safeUid, userDir, uploadedDir } = await ensureUserFolder(String(userId));
      const safeListing = sanitizeSegment(String(listingId || 'item'));

      // Enforce max 3 images per listing in /uploaded
      const existingFiles = await fs.readdir(uploadedDir);
      const listingFiles = existingFiles.filter((f) => f.startsWith(`${safeListing}_`));
      if (listingFiles.length >= 3) {
        return res.status(400).json({ ok: false, error: 'Maximum 3 images allowed per listing' });
      }

      const outName = `${safeListing}_${Date.now()}_${listingFiles.length + 1}.${detectedExt}`;
      const fullPath = path.join(uploadedDir, outName);
      await fs.writeFile(fullPath, buf);

      // Update userinfo.json if provided
      const info = await readUserInfo(userDir, safeUid);
      if (userInfo && typeof userInfo === 'object') {
        Object.assign(info, {
          name: userInfo.name || info.name,
          mobile: userInfo.mobile || info.mobile,
          email: userInfo.email || info.email,
          district: userInfo.district || info.district,
          updated_at: new Date().toISOString(),
        });
      }
      await fs.writeFile(path.join(userDir, 'userinfo.json'), JSON.stringify(info, null, 2), 'utf8');

      // Update current-state.json if provided
      if (currentState) {
        await fs.writeFile(
          path.join(userDir, 'current-state.json'),
          JSON.stringify({ ...currentState, updated_at: new Date().toISOString() }, null, 2),
          'utf8'
        );
      }

      const storageKey = `${safeUid}/uploaded/${outName}`;
      const base = publicBaseUrl.replace(/\/$/, '');
      return res.json({
        ok: true,
        url: `${base}/uploads/${storageKey}`,
        storageKey,
        sizeBytes: buf.byteLength,
      });
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err?.message || 'Storage upload failed' });
    }
  });

  // 2. Sync userinfo.json & current-state.json
  router.post('/sync-state', async (req, res) => {
    try {
      const { userId, userInfo, currentState } = req.body || {};
      if (!userId) return res.status(400).json({ ok: false, error: 'userId required' });
      const { safeUid, userDir } = await ensureUserFolder(String(userId));

      const info = await readUserInfo(userDir, safeUid);
      if (userInfo && typeof userInfo === 'object') {
        Object.assign(info, {
          name: userInfo.name ?? info.name,
          mobile: userInfo.mobile ?? info.mobile,
          email: userInfo.email ?? info.email,
          district: userInfo.district ?? info.district,
          updated_at: new Date().toISOString(),
        });
      }
      await fs.writeFile(path.join(userDir, 'userinfo.json'), JSON.stringify(info, null, 2), 'utf8');

      if (currentState !== undefined) {
        await fs.writeFile(
          path.join(userDir, 'current-state.json'),
          JSON.stringify({ ...currentState, updated_at: new Date().toISOString() }, null, 2),
          'utf8'
        );
      }

      return res.json({ ok: true });
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err?.message || 'Sync failed' });
    }
  });

  // 3. Auto-delete listing images on completion/sold & keep ONLY revenue in userinfo.json
  router.post('/complete-cleanup', async (req, res) => {
    try {
      const { userId, listingId, storageKeys, addedRevenuePaise, currentState } = req.body || {};
      if (!userId) return res.status(400).json({ ok: false, error: 'userId required' });
      const { safeUid, userDir, uploadedDir } = await ensureUserFolder(String(userId));

      let deletedCount = 0;

      // Delete by explicit storageKeys
      if (Array.isArray(storageKeys)) {
        for (const key of storageKeys) {
          const baseName = path.basename(String(key));
          const target = path.join(uploadedDir, baseName);
          if (fsSync.existsSync(target)) {
            await fs.unlink(target).catch(() => {});
            deletedCount++;
          }
        }
      }

      // Also delete any remaining files matching <listingId>_*
      if (listingId) {
        const safeListing = sanitizeSegment(String(listingId));
        const files = await fs.readdir(uploadedDir).catch(() => []);
        for (const f of files) {
          if (f.startsWith(`${safeListing}_`)) {
            await fs.unlink(path.join(uploadedDir, f)).catch(() => {});
            deletedCount++;
          }
        }
      }

      // Record ONLY revenue in userinfo.json
      const info = await readUserInfo(userDir, safeUid);
      const rev = Number(addedRevenuePaise || 0);
      if (rev > 0) {
        info.total_revenue_paise = Number(info.total_revenue_paise || 0) + rev;
        info.completed_deals_count = Number(info.completed_deals_count || 0) + 1;
      }
      info.updated_at = new Date().toISOString();
      await fs.writeFile(path.join(userDir, 'userinfo.json'), JSON.stringify(info, null, 2), 'utf8');

      // Update current-state.json
      if (currentState !== undefined) {
        await fs.writeFile(
          path.join(userDir, 'current-state.json'),
          JSON.stringify({ ...currentState, updated_at: new Date().toISOString() }, null, 2),
          'utf8'
        );
      }

      return res.json({
        ok: true,
        deletedImages: deletedCount,
        total_revenue_paise: info.total_revenue_paise,
      });
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err?.message || 'Cleanup failed' });
    }
  });

  return router;
}
