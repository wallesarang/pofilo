/**
 * OTP Store & Generator for NewOldFinds SMS Gateway
 * Supports Redis with automatic fallback to high-performance in-memory Map with TTL
 */

const crypto = require('crypto');
const Redis = require('ioredis');

const OTP_TTL_SECONDS = parseInt(process.env.OTP_TTL_SECONDS || '300', 10);
let redisClient = null;
let isRedisConnected = false;

// Attempt Redis connection if REDIS_URL is provided
if (process.env.REDIS_URL) {
    try {
        redisClient = new Redis(process.env.REDIS_URL, {
            maxRetriesPerRequest: 1,
            enableOfflineQueue: false,
            retryStrategy: (times) => {
                if (times > 3) return null; // stop retrying and use in-memory
                return Math.min(times * 1000, 3000);
            }
        });

        redisClient.on('connect', () => {
            isRedisConnected = true;
            console.log('[OTP] Connected to Redis successfully');
        });

        redisClient.on('error', (err) => {
            isRedisConnected = false;
            console.warn('[OTP WARNING] Redis not reachable; falling back to in-memory store:', err.message);
        });
    } catch (e) {
        isRedisConnected = false;
        console.warn('[OTP WARNING] Redis initialization skipped:', e.message);
    }
}

// In-Memory Storage Fallback: Map<phone, { code, expiresAt, timer }>
const memoryOtpStore = new Map();

/**
 * Generate a cryptographically secure 6-digit OTP
 */
function generateSecureSixDigitCode() {
    return crypto.randomInt(100000, 1000000).toString();
}

/**
 * Stores 6-digit OTP with TTL
 */
async function generateOtp(phone) {
    const code = generateSecureSixDigitCode();
    const cleanPhone = phone.replace(/[^0-9]/g, '');
    const key = `otp:${cleanPhone}`;

    if (isRedisConnected && redisClient) {
        try {
            await redisClient.set(key, code, 'EX', OTP_TTL_SECONDS);
            console.log(`[OTP] Stored in Redis for ${cleanPhone} (TTL ${OTP_TTL_SECONDS}s)`);
            return code;
        } catch (e) {
            console.warn('[OTP] Redis set failed, saving to in-memory store:', e.message);
        }
    }

    // In-memory fallback
    const existing = memoryOtpStore.get(cleanPhone);
    if (existing && existing.timer) {
        clearTimeout(existing.timer);
    }

    const expiresAt = Date.now() + OTP_TTL_SECONDS * 1000;
    const timer = setTimeout(() => {
        memoryOtpStore.delete(cleanPhone);
    }, OTP_TTL_SECONDS * 1000);

    memoryOtpStore.set(cleanPhone, { code, expiresAt, timer });
    console.log(`[OTP] Stored in-memory for ${cleanPhone} (TTL ${OTP_TTL_SECONDS}s)`);

    return code;
}

/**
 * Verifies and invalidates OTP (one-time use)
 */
async function verifyOtp(phone, inputOtp) {
    const cleanPhone = phone.replace(/[^0-9]/g, '');
    const cleanCode = String(inputOtp).trim();
    const key = `otp:${cleanPhone}`;

    if (isRedisConnected && redisClient) {
        try {
            const storedCode = await redisClient.get(key);
            if (!storedCode) {
                return { valid: false, message: 'OTP expired or does not exist' };
            }

            if (storedCode === cleanCode) {
                // Delete immediately on success (one-time use)
                await redisClient.del(key);
                return { valid: true, message: 'OTP verified successfully' };
            } else {
                return { valid: false, message: 'Incorrect OTP' };
            }
        } catch (e) {
            console.warn('[OTP] Redis get failed, checking in-memory store:', e.message);
        }
    }

    // Check in-memory store
    const record = memoryOtpStore.get(cleanPhone);
    if (!record) {
        return { valid: false, message: 'OTP expired or does not exist' };
    }

    if (Date.now() > record.expiresAt) {
        if (record.timer) clearTimeout(record.timer);
        memoryOtpStore.delete(cleanPhone);
        return { valid: false, message: 'OTP expired' };
    }

    if (record.code === cleanCode) {
        if (record.timer) clearTimeout(record.timer);
        memoryOtpStore.delete(cleanPhone);
        return { valid: true, message: 'OTP verified successfully' };
    } else {
        return { valid: false, message: 'Incorrect OTP' };
    }
}

module.exports = {
    generateOtp,
    verifyOtp
};
