const express = require('express');
const router = express.Router();
const db = require('../db');
const whatsAppService = require('../whatsapp');
const { verifyToken } = require('../jwt');

// Wire DB sync hook
whatsAppService.setDbHook(async (userId, deviceData) => {
    try {
        await db.setUserDevice(userId, deviceData);
    } catch (e) {
        console.warn('[USER DB HOOK]:', e.message);
    }
});

/**
 * Helper to extract and verify user from JWT Authorization header
 */
function resolveUserId(req) {
    if (req.userId) return req.userId;

    let token = null;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
        token = authHeader.slice(7).trim();
    } else if (req.headers['x-auth-token']) {
        token = req.headers['x-auth-token'].trim();
    }

    if (token) {
        try {
            const decoded = verifyToken(token);
            req.user = decoded;
            req.userId = decoded.id;
            return decoded.id;
        } catch (e) {
            return null;
        }
    }

    return null;
}

// Strict User Authentication Guard for all user account endpoints
router.use((req, res, next) => {
    const userId = resolveUserId(req);
    if (!userId) {
        return res.status(401).json({
            success: false,
            error: 'Unauthorized: Valid JWT session token is required to access workspace data. Please sign in.'
        });
    }
    req.userId = userId;
    next();
});

/**
 * GET /api/user/profile
 * Ensure profile exists and is persisted to Supabase SQL and local_db.json
 */
router.get('/profile', async (req, res) => {
    try {
        const userId = resolveUserId(req);
        const profile = await db.resolveUser(userId);
        res.json({ success: true, profile });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * GET /api/user/stats
 */
router.get('/stats', async (req, res) => {
    try {
        const userId = resolveUserId(req);
        const stats = await db.getUserStats(userId);
        res.json({ success: true, ...stats });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * GET /api/user/keys
 */
router.get('/keys', async (req, res) => {
    try {
        const userId = resolveUserId(req);
        const keys = await db.getUserKeys(userId);
        res.json({ success: true, keys });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * POST /api/user/keys
 * Supports Allowed Domains / Origin restrictions for maximum security
 */
router.post('/keys', async (req, res) => {
    try {
        const userId = resolveUserId(req);
        const { name, allowed_domains } = req.body;
        const result = await db.createApiKey(userId, name || 'Production Key', allowed_domains || '*');
        res.json({
            success: true,
            apiKey: result.rawKey,
            keyRecord: result.keyRecord,
            warning: 'Make sure to copy your API key now. You will not be able to see it again!'
        });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * PUT /api/user/keys/:id
 * Update API key label and allowed origins / domains
 */
router.put('/keys/:id', async (req, res) => {
    try {
        const userId = resolveUserId(req);
        const { id } = req.params;
        const { name, allowed_domains, allowed_origins } = req.body;
        const originVal = allowed_domains !== undefined ? allowed_domains : allowed_origins;
        const updated = await db.updateApiKey(userId, id, {
            name,
            allowed_origins: originVal
        });
        res.json({ success: true, key: updated, message: 'API key updated successfully' });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * DELETE /api/user/keys/:id
 */
router.delete('/keys/:id', async (req, res) => {
    try {
        const userId = resolveUserId(req);
        const { id } = req.params;
        await db.revokeApiKey(userId, id);
        res.json({ success: true, message: 'API key revoked successfully' });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * GET /api/user/device/status
 * Check if user is on shared gateway or has their own WhatsApp linked (80 free/day)
 */
router.get('/device/status', async (req, res) => {
    try {
        const userId = resolveUserId(req);
        const status = await whatsAppService.getStatus(userId);
        const profile = await db.getUserStats(userId);
        res.json({
            success: true,
            ...status,
            userProfile: profile?.profile || {}
        });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * POST /api/user/device/pair-code
 * Request an 8-character pairing code to connect user's OWN WhatsApp
 */
router.post('/device/pair-code', async (req, res) => {
    try {
        const userId = resolveUserId(req);
        const { phone } = req.body;
        if (!phone) {
            return res.status(400).json({ success: false, error: 'Phone number is required.' });
        }
        const result = await whatsAppService.requestUserPairingCode(userId, phone);
        if (result.success) {
            await db.setUserDevice(userId, { hasOwnDevice: true, phone: result.phone, mode: 'own' });
        }
        res.json(result);
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * GET /api/user/device/qr
 * Fetch live WhatsApp QR code generated and stored on VPS
 */
router.get('/device/qr', async (req, res) => {
    try {
        const userId = resolveUserId(req);
        const result = await whatsAppService.getUserQr(userId);
        res.json(result);
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * POST /api/user/device/refresh-qr & /api/user/device/reset
 * Hard delete old session on disk and regenerate fresh QR code on VPS
 */
router.post(['/device/refresh-qr', '/device/reset'], async (req, res) => {
    try {
        const userId = resolveUserId(req);
        await db.setUserDevice(userId, { hasOwnDevice: false, phone: null, mode: 'shared' }).catch(() => { });
        const result = await whatsAppService.refreshUserQr(userId);
        res.json({
            success: true,
            reset: true,
            message: 'Old WhatsApp session wiped. Fresh session generated.',
            ...result
        });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * POST /api/user/device/disconnect
 * Disconnect user's own WhatsApp and revert to shared (5 msgs/day)
 */
router.post('/device/disconnect', async (req, res) => {
    try {
        const userId = resolveUserId(req);
        await whatsAppService.disconnectUser(userId);
        await db.setUserDevice(userId, { hasOwnDevice: false, phone: null, mode: 'shared' });
        const stats = await db.getUserStats(userId);
        res.json({
            success: true,
            message: 'Your personal WhatsApp has been disconnected. Switched back to Shared Gateway.',
            stats
        });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * POST /api/user/device/mode
 * Toggle between 'shared' and 'own'
 */
router.post('/device/mode', async (req, res) => {
    try {
        const userId = resolveUserId(req);
        const { mode } = req.body; // 'own' or 'shared'
        const hasOwn = mode === 'own';
        await db.setUserDevice(userId, { hasOwnDevice: hasOwn, mode });
        const stats = await db.getUserStats(userId);
        res.json({ success: true, mode, stats });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * GET /api/user/logs
 */
router.get('/logs', async (req, res) => {
    try {
        const userId = resolveUserId(req);
        const limit = parseInt(req.query.limit || '25', 10);
        const logs = await db.getUserLogs(userId, limit);
        res.json({ success: true, logs });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * POST /api/user/upgrade
 * Blocked for self-service: Paid upgrades must be verified via Razorpay (/api/payments/razorpay/verify-subscription).
 */
router.post('/upgrade', async (req, res) => {
    try {
        if (req.user?.role !== 'admin') {
            return res.status(403).json({
                success: false,
                error: 'Direct plan upgrades are disabled. Please complete Razorpay checkout to upgrade.'
            });
        }
        const userId = resolveUserId(req);
        const { plan = 'basic' } = req.body;
        const updated = await db.upgradeUserPlan(userId, plan);
        res.json({
            success: true,
            message: `Plan upgraded to ${plan}.`,
            profile: updated
        });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * POST /api/user/cancel-plan
 * Revert from Pro tier (200/day) back to Free tier (5 msgs/day or 80 if device linked)
 */
router.post('/cancel-plan', async (req, res) => {
    try {
        const userId = resolveUserId(req);
        const updated = await db.cancelUserPlan(userId);
        res.json({
            success: true,
            message: 'Pro plan cancelled. Reverted to Free plan.',
            profile: updated
        });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

module.exports = router;
