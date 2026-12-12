const crypto = require('crypto');

// Master encryption key derived from environment or secure 256-bit seed
const ENCRYPTION_SECRET = process.env.SESSION_SECRET || process.env.ADMIN_SECRET || 'whape_master_enc_sec_2026_aes256';
const KEY = crypto.createHash('sha256').update(ENCRYPTION_SECRET).digest();

/**
 * AES-256-GCM Authenticated Encryption
 * Protects session credentials, requests, and keys from tampering and plaintext exposure.
 */
function encrypt(text) {
    if (!text) return null;
    const str = typeof text === 'object' ? JSON.stringify(text) : String(text);
    const iv = crypto.randomBytes(12); // 96-bit IV recommended for GCM
    const cipher = crypto.createCipheriv('aes-256-gcm', KEY, iv);
    
    let encrypted = cipher.update(str, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    const authTag = cipher.getAuthTag().toString('hex');

    return {
        iv: iv.toString('hex'),
        content: encrypted,
        tag: authTag,
        algo: 'aes-256-gcm'
    };
}

/**
 * AES-256-GCM Authenticated Decryption
 */
function decrypt(cipherObj) {
    if (!cipherObj || !cipherObj.content || !cipherObj.iv || !cipherObj.tag) return null;
    try {
        const decipher = crypto.createDecipheriv('aes-256-gcm', KEY, Buffer.from(cipherObj.iv, 'hex'));
        decipher.setAuthTag(Buffer.from(cipherObj.tag, 'hex'));
        
        let decrypted = decipher.update(cipherObj.content, 'hex', 'utf8');
        decrypted += decipher.final('utf8');
        
        try {
            return JSON.parse(decrypted);
        } catch {
            return decrypted;
        }
    } catch (e) {
        console.error('[CRYPTO] Decryption verification failed:', e.message);
        return null;
    }
}

/**
 * SHA-256 Key Hashing
 */
function hashApiKey(rawKey) {
    return crypto.createHash('sha256').update(String(rawKey).trim()).digest('hex');
}

/**
 * Timing-safe key comparison to prevent side-channel timing attacks
 */
function safeCompare(a, b) {
    if (!a || !b) return false;
    const bufA = Buffer.from(String(a));
    const bufB = Buffer.from(String(b));
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
}

module.exports = {
    encrypt,
    decrypt,
    hashApiKey,
    safeCompare
};
