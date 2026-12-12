/**
 * Administrator Authentication Middleware
 * Strictly guards WhatsApp Session Linking & QR Code endpoints
 * Only the owner who knows the ADMIN_SECRET can link/unlink the WhatsApp bot.
 */

const { safeCompare } = require('../lib/crypto');

function adminAuth(req, res, next) {
    const adminSecret = process.env.ADMIN_SECRET;
    if (!adminSecret) {
        return res.status(500).json({
            success: false,
            error: 'Server misconfiguration: ADMIN_SECRET is not set in environment.'
        });
    }
    const providedKey = req.headers['x-admin-key'] ||
        req.headers['authorization']?.replace(/^Bearer\s+/i, '') ||
        req.query.admin_key;

    if (!providedKey || !safeCompare(providedKey, adminSecret)) {
        return res.status(403).json({
            success: false,
            error: 'Forbidden: Only the gateway owner can connect or manage the WhatsApp bot instance.'
        });
    }

    next();
}

module.exports = { adminAuth };
