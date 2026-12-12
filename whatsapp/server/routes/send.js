const express = require('express');
const router = express.Router();
const whatsAppService = require('../whatsapp');
const db = require('../db');
const { apiKeyAuth } = require('../middleware/auth');
const { safeCompare } = require('../lib/crypto');

/**
 * GET /api/v1/status
 * Public Gateway Health Check
 */
router.get('/status', async (req, res) => {
    const status = await whatsAppService.getStatus();
    const queueStats = whatsAppService.getQueueStats();
    res.json({
        service: 'WhatsApp Developer Gateway',
        status: status.ready ? 'ONLINE' : (status.hasQr ? 'AWAITING_PAIRING' : 'INITIALIZING'),
        connectedNumber: status.phone ? status.phone.replace(/(\d{4})\d+(\d{2})/, '$1****$2') : null,
        antiBanQueue: {
            active: true,
            pending: queueStats.pending,
            processing: queueStats.isProcessing,
            totalDispatched: queueStats.totalSent
        },
        timestamp: new Date().toISOString()
    });
});

/**
 * GET /api/v1/queue/status
 * Realtime Anti-Ban Queue Status
 */
router.get('/queue/status', async (req, res) => {
    const stats = whatsAppService.getQueueStats();
    res.json({
        success: true,
        queue: stats,
        antiBan: {
            protection: 'ACTIVE',
            typingSimulation: true,
            concurrency: 1,
            jitterMs: '1500ms - 3800ms'
        },
        timestamp: new Date().toISOString()
    });
});

/**
 * POST /api/v1/worker-dispatch
 * Dedicated low-latency WhatsApp worker dispatch for Vercel/Next.js backend
 * Relieves VPS from doing auth/quota/database checking
 * 
 * Headers:
 *   x-worker-secret: sarang_wh_admin_2026
 * 
 * Body:
 *   { "userId": "...", "phone": "+91...", "message": "...", "channelId": "...", "options": {...} }
 */
router.post('/worker-dispatch', async (req, res) => {
    const workerSecret = req.headers['x-worker-secret'] || req.headers['x-admin-key'];
    const expectedSecret = process.env.WORKER_SECRET || process.env.ADMIN_SECRET;

    if (!expectedSecret || !workerSecret || !safeCompare(workerSecret, expectedSecret)) {
        return res.status(401).json({ success: false, error: 'Unauthorized worker dispatch' });
    }

    const { userId, phone, to, channelId, channel, message, text, options } = req.body;
    const target = channelId || channel || phone || to;
    const bodyContent = message || text;

    if (!target || !bodyContent) {
        return res.status(400).json({ success: false, error: 'Missing target (phone/channelId) or message' });
    }

    const isChannel = Boolean(channelId || channel || String(target).endsWith('@newsletter'));

    try {
        const sendResult = await whatsAppService.sendMessage(
            userId || 'admin', 
            target, 
            String(bodyContent).trim(),
            { ...(options || {}), isChannel }
        );
        res.json({
            success: true,
            messageId: sendResult.messageId || sendResult.key?.id,
            recipient: sendResult.recipient,
            isChannel: sendResult.isChannel,
            queueRemaining: sendResult.queueRemaining,
            timestamp: new Date().toISOString()
        });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * POST /api/v1/send
 * Primary REST Endpoint for developers to send WhatsApp messages
 * 
 * Headers:
 *   X-API-Key: wh_live_...
 *   Content-Type: application/json
 * 
 * Body:
 *   {
 *     "phone": "+919876543210" or "channelId": "120363...@newsletter",
 *     "message": "Hello from my backend!",
 *     "options": { "simulateTyping": true, "minDelayMs": 1500, "maxDelayMs": 3500 }
 *   }
 */
router.post('/send', apiKeyAuth, async (req, res) => {
    const { phone, to, channelId, channel, message, text, options } = req.body;
    const userId = req.user.id;

    const target = channelId || channel || phone || to;
    const content = message || text;

    // Validate inputs
    if (!target || typeof target !== 'string' || target.trim().length < 5) {
        return res.status(400).json({
            success: false,
            error: 'Invalid or missing target. Provide a valid phone number ("phone" or "to") or channel ID ("channelId").'
        });
    }

    if (!content || typeof content !== 'string' || content.trim().length === 0) {
        return res.status(400).json({
            success: false,
            error: 'Invalid or missing "message" field. Message body cannot be empty.'
        });
    }

    const isChannel = Boolean(channelId || channel || target.trim().endsWith('@newsletter'));
    const cleanTarget = target.trim();
    const cleanMessage = content.trim();

    // 1. Pre-check Daily Quota WITHOUT deducting yet (never charge quota if WhatsApp dispatch fails)
    let preStats;
    try {
        preStats = await db.getUserStats(userId);
    } catch (quotaErr) {
        console.error('[QUOTA CHECK ERROR]:', quotaErr.message);
        return res.status(500).json({
            success: false,
            error: 'Failed to verify daily rate limit quota'
        });
    }

    if (!preStats.isUnlimited && preStats.remainingToday <= 0) {
        const limitErr = `Daily limit of ${preStats.limit.toLocaleString()} messages reached. Connect your own WhatsApp or upgrade your plan for higher limits.`;
        await db.logMessage({
            userId,
            recipient: cleanTarget,
            messagePreview: cleanMessage,
            status: 'rejected',
            error: limitErr
        });

        return res.status(429).json({
            success: false,
            error: limitErr,
            quota: {
                plan: preStats.profile?.plan || 'free',
                dailyLimit: preStats.limit,
                usedToday: preStats.usedToday,
                remainingToday: 0
            }
        });
    }

    // 2. Dispatch via WhatsApp Anti-Ban Queue (strictly own device if linked)
    try {
        const sendResult = await whatsAppService.sendMessage(userId, cleanTarget, cleanMessage, {
            ...(options || {}),
            isChannel,
            forceOwnDevice: Boolean(preStats.hasOwnDevice)
        });

        // 3. Deduct quota ONLY after successful delivery
        const quotaCheck = await db.checkAndIncrementQuota(userId);

        // Record successful dispatch
        await db.logMessage({
            userId,
            recipient: sendResult.recipient,
            messagePreview: cleanMessage,
            status: 'delivered',
            messageId: sendResult.messageId
        });

        return res.status(200).json({
            success: true,
            status: 'delivered',
            recipient: sendResult.recipient,
            isChannel: sendResult.isChannel,
            messageId: sendResult.messageId,
            queueRemaining: sendResult.queueRemaining,
            timestamp: sendResult.timestamp,
            simulated: sendResult.simulated || false,
            quota: {
                plan: quotaCheck.plan,
                dailyLimit: quotaCheck.limit,
                usedToday: quotaCheck.used,
                remainingToday: quotaCheck.remaining
            }
        });
    } catch (dispatchErr) {
        console.error('[WHATSAPP DISPATCH ERROR]:', dispatchErr.message);

        // Record failed dispatch (quota NOT deducted)
        await db.logMessage({
            userId,
            recipient: cleanTarget,
            messagePreview: cleanMessage,
            status: 'failed',
            error: dispatchErr.message
        });

        return res.status(503).json({
            success: false,
            errorCode: dispatchErr.errorCode || 231,
            code: dispatchErr.code || 'WHATSAPP_DISCONNECTED',
            error: dispatchErr.message || 'WhatsApp service is disconnected.',
            contactUrl: dispatchErr.contactUrl || 'https://whape.5araang.in/workspace',
            supportUrl: 'https://5araang.in',
            quotaCharged: false,
            quota: {
                plan: preStats.profile?.plan || 'free',
                dailyLimit: preStats.limit,
                usedToday: preStats.usedToday,
                remainingToday: preStats.remainingToday
            }
        });
    }
});

/**
 * POST /api/v1/channel/send
 * Dedicated endpoint to transmit messages to a WhatsApp Channel / Newsletter
 */
router.post('/channel/send', apiKeyAuth, async (req, res) => {
    const { channelId, channel, message, text, options } = req.body;
    const targetChannel = channelId || channel;
    const content = message || text;

    if (!targetChannel || typeof targetChannel !== 'string') {
        return res.status(400).json({
            success: false,
            error: 'Missing or invalid "channelId". Provide a valid newsletter JID (e.g. 120363...@newsletter)'
        });
    }

    req.body.channelId = targetChannel;
    req.body.message = content;
    // Route into main sender
    return router.handle(req, res);
});

/**
 * POST /api/v1/broadcast
 * Broadcast a message to a list of recipients with anti-ban pacing & queueing
 */
router.post('/broadcast', apiKeyAuth, async (req, res) => {
    const { recipients, phoneList, message, text, options } = req.body;
    const userId = req.user.id;
    const list = recipients || phoneList;
    const content = message || text;

    if (!Array.isArray(list) || list.length === 0) {
        return res.status(400).json({
            success: false,
            error: 'Recipients must be a non-empty array of phone numbers or channel IDs.'
        });
    }

    if (!content || typeof content !== 'string' || content.trim().length === 0) {
        return res.status(400).json({
            success: false,
            error: 'Message body text is required.'
        });
    }

    const batchSize = list.length;

    // Check quota for entire batch
    const currentStats = await db.getUserStats(userId);
    const remainingQuota = Math.max(0, currentStats.limit - currentStats.sentToday);

    if (remainingQuota < batchSize) {
        return res.status(429).json({
            success: false,
            error: `Insufficient daily quota for batch broadcast. You requested ${batchSize} messages, but have ${remainingQuota} remaining today.`,
            quota: {
                plan: currentStats.plan,
                dailyLimit: currentStats.limit,
                remainingToday: remainingQuota
            }
        });
    }

    const isOwn = Boolean(currentStats.hasOwnDevice);
    const minBroadcastDelay = isOwn ? 2000 : 4000;
    const maxBroadcastDelay = isOwn ? 2500 : 5000;

    const batchResults = [];
    for (let i = 0; i < list.length; i++) {
        const recipient = list[i];
        try {
            // Strict server-side anti-ban delay between each broadcast recipient
            if (i > 0) {
                const jitterMs = Math.floor(Math.random() * (maxBroadcastDelay - minBroadcastDelay + 1)) + minBroadcastDelay;
                await new Promise(resolve => setTimeout(resolve, jitterMs));
            }

            // Deduct quota per recipient
            const q = await db.checkAndIncrementQuota(userId);
            if (!q.allowed) {
                batchResults.push({ recipient, success: false, error: 'Quota exceeded mid-batch' });
                break;
            }

            const sendRes = await whatsAppService.sendMessage(userId, recipient, content.trim(), {
                ...(options || {}),
                simulateTyping: true,
                minDelayMs: minBroadcastDelay,
                maxDelayMs: maxBroadcastDelay,
                forceOwnDevice: Boolean(currentStats.hasOwnDevice)
            });
            await db.logMessage({
                userId,
                recipient: sendRes.recipient,
                messagePreview: content.trim(),
                status: 'delivered',
                messageId: sendRes.messageId
            });

            batchResults.push({
                recipient: sendRes.recipient,
                success: true,
                messageId: sendRes.messageId,
                timestamp: sendRes.timestamp
            });
        } catch (err) {
            batchResults.push({ recipient, success: false, error: err.message });
        }
    }

    res.json({
        success: true,
        batchSize,
        sent: batchResults.filter(r => r.success).length,
        failed: batchResults.filter(r => !r.success).length,
        antiBanPacing: 'ENFORCED',
        results: batchResults,
        timestamp: new Date().toISOString()
    });
});

module.exports = router;
