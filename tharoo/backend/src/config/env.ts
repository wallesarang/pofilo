import dotenv from 'dotenv';
import path from 'node:path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const isTest = process.env.NODE_ENV === 'test' || Boolean(process.env.VITEST);

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  isTest,
  port: Number(process.env.PORT || 4000),
  appUrl: process.env.APP_URL || 'http://localhost:5173',
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:5173,http://localhost:3000,http://127.0.0.1:3000')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  databaseUrl: process.env.DATABASE_URL || 'sqlite:./data/saadho.db',
  sessionSecret: process.env.SESSION_SECRET || 'dev-only-change-in-production-secret',
  cookieDomain: process.env.COOKIE_DOMAIN || undefined,
  cookieSecure: process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production',
  cookieSameSite: (process.env.COOKIE_SAMESITE || (process.env.NODE_ENV === 'production' ? 'none' : 'lax')) as
    | 'lax'
    | 'strict'
    | 'none',
  sessionTtlDays: Number(process.env.SESSION_TTL_DAYS || 30),
  realtime: {
    url: isTest ? '' : (process.env.REALTIME_SERVER_URL || 'https://realtime.5araang.in').replace(/\/$/, ''),
    internalSecret: process.env.REALTIME_INTERNAL_SECRET || process.env.SESSION_SECRET || 'dev-realtime-secret',
  },
  r2: {
    accountId: process.env.R2_ACCOUNT_ID || '',
    accessKeyId: process.env.R2_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY || '',
    bucketName: process.env.R2_BUCKET_NAME || '',
    publicUrl: process.env.R2_PUBLIC_URL || '',
    isConfigured: Boolean(
      process.env.R2_ACCOUNT_ID &&
        process.env.R2_ACCESS_KEY_ID &&
        process.env.R2_SECRET_ACCESS_KEY &&
        process.env.R2_BUCKET_NAME
    ),
  },
  whatsapp: {
    apiUrl: isTest ? '' : process.env.WHATSAPP_API_URL || 'https://realtime.5araang.in/internal/whatsapp/send',
    apiKey: process.env.WHATSAPP_API_KEY || 'dev-realtime-secret',
    senderId: process.env.WHATSAPP_SENDER_ID || 'tharoo',
    enabled: !isTest && process.env.WHATSAPP_ENABLED !== 'false',
    isConfigured:
      !isTest &&
      Boolean(
        (process.env.WHATSAPP_API_URL || 'https://realtime.5araang.in/internal/whatsapp/send') &&
          (process.env.WHATSAPP_API_KEY || 'dev-realtime-secret')
      ),
  },
  resend: {
    apiKey: process.env.RESEND_API_KEY || '',
    fromEmail: process.env.RESEND_FROM_EMAIL || 'SAADHO <onboarding@resend.dev>',
    isConfigured: Boolean(process.env.RESEND_API_KEY),
  },
};
