const db = require('../db');
const { safeCompare } = require('../lib/crypto');

/**
 * Public Developer API Authentication & Security Middleware
 * - Enforces valid 'X-API-Key' or 'Authorization: Bearer <key>'
 * - Timing-safe key validation
 * - Allowed Domains / Origin enforcement
 * - Header inspection & sanitization
 */
async function apiKeyAuth(req, res, next) {
    const rawKey = req.headers['x-api-key'] ||
        req.headers['authorization']?.replace(/^Bearer\s+/i, '') ||
        req.query.api_key;

    if (!rawKey) {
        return res.status(401).json({
            success: false,
            error: 'Missing API key. Pass your API key in the X-API-Key header or as a Bearer token.'
        });
    }

    try {
        const validated = await db.validateApiKey(rawKey);
        if (!validated) {
            return res.status(401).json({
                success: false,
                error: 'Invalid or revoked API key. Generate a fresh key from your dashboard.'
            });
        }

        if (validated.user?.role === 'banned' || validated.user?.banned) {
            return res.status(403).json({
                success: false,
                error: 'Account suspended/banned by administrator.'
            });
        }

        // 1. Origin & Domain Restriction Check
        const allowedOrigins = validated.keyRecord?.allowed_origins || '*';
        if (allowedOrigins && allowedOrigins !== '*') {
            const reqOrigin = req.headers['origin'] || req.headers['referer'] || '';
            const allowedList = allowedOrigins.split(',').map(s => s.trim().toLowerCase());
            
            if (reqOrigin) {
                const originHost = reqOrigin.replace(/^https?:\/\//i, '').split('/')[0].toLowerCase();
                const isMatch = allowedList.some(item => {
                    const cleanItem = item.replace(/^https?:\/\//i, '').split('/')[0].toLowerCase();
                    return originHost === cleanItem || originHost.endsWith('.' + cleanItem);
                });

                if (!isMatch) {
                    return res.status(403).json({
                        success: false,
                        error: `Origin restriction violation: Origin '${reqOrigin}' is not allowed for this API key. Allowed domains: ${allowedOrigins}`
                    });
                }
            }
        }

        // 2. Strict Content-Type enforcement for POST requests
        if (req.method === 'POST') {
            const contentType = req.headers['content-type'];
            if (!contentType || !contentType.toLowerCase().includes('application/json')) {
                return res.status(415).json({
                    success: false,
                    error: 'Unsupported Media Type: Request must specify Content-Type: application/json'
                });
            }
        }

        req.apiKeyId = validated.keyId;
        req.user = validated.user;
        req.keyRecord = validated.keyRecord;
        next();
    } catch (err) {
        console.error('[AUTH ERROR]:', err.message);
        return res.status(500).json({
            success: false,
            error: 'Authentication verification failed'
        });
    }
}

module.exports = { apiKeyAuth };
