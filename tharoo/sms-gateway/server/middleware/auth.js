/**
 * Authentication Middleware for NewOldFinds SMS Gateway Server
 * Validates 'X-Gateway-Key' against process.env.GATEWAY_API_KEY
 */

function authMiddleware(req, res, next) {
    // Allow admin login/logout & visual QR console (QR console enforces admin cookie or X-Gateway-Key)
    if (
        req.path === '/admin/login' ||
        req.path === '/admin/logout' ||
        req.path === '/whatsapp/qr' || 
        req.path === '/whatsapp/status' || 
        req.path === '/whatsapp/pairing-code' || 
        req.path === '/whatsapp/logout' ||
        req.path === '/payments/verify-notification'
    ) {
        return next();
    }

    const configuredKey = process.env.GATEWAY_API_KEY;
    if (!configuredKey) {
        console.warn('[AUTH WARNING] GATEWAY_API_KEY is not configured in environment!');
        return next();
    }

    const providedKey = req.headers['x-gateway-key'] || req.headers['authorization']?.replace(/^Bearer\s+/i, '') || req.query.key;

    if (!providedKey || providedKey !== configuredKey) {
        return res.status(401).json({
            success: false,
            error: 'Unauthorized: Invalid or missing X-Gateway-Key header'
        });
    }

    next();
}

/**
 * Validates WebSocket connection request headers
 */
function verifyWebSocketAuth(req) {
    const configuredKey = process.env.GATEWAY_API_KEY;
    if (!configuredKey) return true;

    const providedKey = req.headers['x-gateway-key'] || req.headers['sec-websocket-protocol'];
    return providedKey === configuredKey;
}

module.exports = {
    authMiddleware,
    verifyWebSocketAuth
};
