import type { Request, Response, NextFunction } from 'express';
import { env } from '../config/env.js';
import { getDb } from '../database/db.js';
import { hashToken } from '../utils/crypto.js';
import { unauthorized, forbidden } from '../utils/errors.js';

export const SESSION_COOKIE_NAME = 'saadho_session';

export interface AuthUser {
  id: string;
  full_name: string;
  email: string;
  mobile_number: string;
  profile_image_url: string | null;
  email_verified: number;
  mobile_verified: number;
  is_suspended: number;
  is_admin: boolean;
  admin_role: string | null;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
      sessionId?: string;
    }
  }
}

export async function resolveUserFromToken(rawToken: string | undefined): Promise<{ user: AuthUser; sessionId: string } | null> {
  if (!rawToken) return null;
  const tokenHash = hashToken(rawToken);
  const db = getDb();
  const now = new Date().toISOString();

  const session = await db.get<{ id: string; user_id: string; expires_at: string; revoked_at: string | null }>(
    'SELECT id, user_id, expires_at, revoked_at FROM user_sessions WHERE token_hash = ?',
    [tokenHash]
  );

  if (!session || session.revoked_at || session.expires_at <= now) {
    return null;
  }

  const user = await db.get<{
    id: string;
    full_name: string;
    email: string;
    mobile_number: string;
    profile_image_url: string | null;
    email_verified: number;
    mobile_verified: number;
    is_suspended: number;
  }>(
    `SELECT id, full_name, email, mobile_number, profile_image_url, email_verified, mobile_verified, is_suspended
     FROM users WHERE id = ?`,
    [session.user_id]
  );

  if (!user || user.is_suspended) {
    return null;
  }

  const admin = await db.get<{ role: string; is_active: number }>(
    'SELECT role, is_active FROM admin_users WHERE user_id = ? AND is_active = 1',
    [user.id]
  );

  return {
    sessionId: session.id,
    user: {
      ...user,
      is_admin: Boolean(admin),
      admin_role: admin?.role ?? null,
    },
  };
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const token = req.cookies?.[SESSION_COOKIE_NAME];
    const resolved = await resolveUserFromToken(token);
    if (resolved) {
      req.user = resolved.user;
      req.sessionId = resolved.sessionId;
    }
    next();
  } catch (err) {
    next(err);
  }
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const token = req.cookies?.[SESSION_COOKIE_NAME];
    const resolved = await resolveUserFromToken(token);
    if (!resolved) {
      return next(unauthorized('Please log in to continue'));
    }
    req.user = resolved.user;
    req.sessionId = resolved.sessionId;
    next();
  } catch (err) {
    next(err);
  }
}

export async function requireAdmin(req: Request, _res: Response, next: NextFunction) {
  try {
    const adminKey = req.header('x-tharoo-admin-key');
    if (adminKey && env.realtime.internalSecret && adminKey === env.realtime.internalSecret) {
      const db = getDb();
      const firstAdmin = await db.get<{
        id: string;
        full_name: string;
        email: string;
        mobile_number: string;
        profile_image_url: string | null;
        email_verified: number;
        mobile_verified: number;
        is_suspended: number;
        role: string;
      }>(
        `SELECT u.id, u.full_name, u.email, u.mobile_number, u.profile_image_url,
                u.email_verified, u.mobile_verified, u.is_suspended, au.role
         FROM admin_users au
         JOIN users u ON u.id = au.user_id
         WHERE au.is_active = 1
         LIMIT 1`
      );

      req.user = firstAdmin
        ? {
            ...firstAdmin,
            is_admin: true,
            admin_role: firstAdmin.role,
          }
        : {
            id: 'portfolio-admin',
            full_name: 'Portfolio Admin',
            email: 'admin@tharoo.shop',
            mobile_number: '',
            profile_image_url: null,
            email_verified: 1,
            mobile_verified: 1,
            is_suspended: 0,
            is_admin: true,
            admin_role: 'super_admin',
          };
      return next();
    }

    const token = req.cookies?.[SESSION_COOKIE_NAME];
    const resolved = await resolveUserFromToken(token);
    if (!resolved) {
      return next(unauthorized('Administrator authentication required'));
    }
    if (!resolved.user.is_admin) {
      return next(forbidden('Administrator privileges required'));
    }
    req.user = resolved.user;
    req.sessionId = resolved.sessionId;
    next();
  } catch (err) {
    next(err);
  }
}
