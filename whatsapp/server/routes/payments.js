const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const db = require('../db');
let Razorpay;
try {
    Razorpay = require('razorpay');
} catch (e) {
    Razorpay = null;
}

let razorpayInstance = null;
function getRazorpay() {
    const key_id = process.env.RAZORPAY_KEY_ID;
    const key_secret = process.env.RAZORPAY_KEY_SECRET;
    if (Razorpay && key_id && key_secret) {
        if (!razorpayInstance || razorpayInstance.key_id !== key_id) {
            razorpayInstance = new Razorpay({ key_id, key_secret });
        }
    }
    return razorpayInstance;
}

// In-Memory store for pending UPI payment intents: orderId -> Order
const pendingOrders = new Map();

// Clean up expired orders (> 20 minutes)
setInterval(() => {
    const now = Date.now();
    for (const [id, ord] of pendingOrders.entries()) {
        if (now - ord.createdAt > 20 * 60 * 1000 && ord.status === 'pending') {
            ord.status = 'expired';
        }
    }
}, 60000);

const { verifyToken } = require('../jwt');

function resolveUserId(req) {
    let token = null;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
        token = authHeader.slice(7).trim();
    } else if (req.headers['x-auth-token']) {
        token = req.headers['x-auth-token'].trim();
    }
    if (!token) return null;
    try {
        const decoded = verifyToken(token);
        req.user = decoded;
        return decoded.id;
    } catch {
        return null;
    }
}

/**
 * GET /api/payments/config
 * Returns active merchant UPI configuration
 */
router.get('/config', (req, res) => {
    const upiId = process.env.MERCHANT_UPI_ID || '7034624263@ptsbi';
    const merchantName = process.env.MERCHANT_NAME || 'Whape';
    const basicPrice = parseFloat(process.env.BASIC_TIER_PRICE_INR || '100');
    const proPrice = parseFloat(process.env.PRO_TIER_PRICE_INR || '299');
    res.json({
        success: true,
        upiId,
        merchantName,
        planAmount: basicPrice,
        basicPrice,
        proPrice
    });
});

/**
 * POST /api/payments/create-intent
 * Creates a dynamic UPI payment intent for Starter Pro
 */
router.post('/create-intent', async (req, res) => {
    try {
        const userId = resolveUserId(req);
        if (!userId) {
            return res.status(401).json({ success: false, error: 'Unauthorized: User authentication required.' });
        }
        const amount = parseFloat(process.env.PRO_TIER_PRICE_INR || '100');
        const upiId = process.env.MERCHANT_UPI_ID || '7034624263@ptsbi';
        const merchantName = process.env.MERCHANT_NAME || 'Whape';

        const orderId = `WH_${Date.now().toString(36).toUpperCase()}_${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

        // Standard NPCI UPI URI Scheme:
        // pa = Payee UPI ID
        // pn = Payee / Bank Name (Whape)
        // am = Amount (e.g. 1.00)
        // cu = Currency (INR)
        // tn = Transaction Note (Whape_<orderId>) - key matched in incoming notifications
        // tr = Transaction Reference ID
        const upiString = `upi://pay?pa=${upiId}&pn=${encodeURIComponent(merchantName)}&am=${amount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(`Whape_${orderId}`)}&tr=${orderId}`;

        const order = {
            orderId,
            userId,
            amount,
            upiId,
            upiString,
            status: 'pending', // 'pending', 'paid', 'expired'
            createdAt: Date.now()
        };

        pendingOrders.set(orderId, order);
        console.log(`[UPI PAYMENT INTENT] Created orderId=${orderId} for user=${userId} (₹${amount})`);

        res.json({
            success: true,
            orderId,
            amount,
            upiId,
            upiString,
            merchantName
        });
    } catch (err) {
        console.error('[PAYMENTS ERROR]:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * GET /api/payments/status/:orderId
 * Check payment status for polling by the web client
 * Synchronized live with Supabase PostgreSQL so cloud payment notifications (from sms.5araang.in) resolve immediately
 */
router.get('/status/:orderId', async (req, res) => {
    const { orderId } = req.params;
    const order = pendingOrders.get(orderId);
    const userId = order ? order.userId : resolveUserId(req);

    // Check live profile in Supabase cloud PostgreSQL
    try {
        const profile = await db.resolveUser(userId);
        if (profile && (profile.plan === 'pro' || profile.daily_limit >= 200)) {
            if (order) {
                order.status = 'paid';
                order.paidAt = order.paidAt || new Date().toISOString();
            }
            return res.json({
                success: true,
                orderId: orderId,
                status: 'paid',
                amount: order ? order.amount : 100,
                paidAt: order?.paidAt || new Date().toISOString(),
                reference: order?.reference || 'CLOUD_SYNC'
            });
        }
    } catch (e) {
        /* silent db check error */
    }

    if (!order) {
        return res.status(404).json({ success: false, error: 'Order not found or expired' });
    }

    res.json({
        success: true,
        orderId: order.orderId,
        status: order.status,
        amount: order.amount,
        paidAt: order.paidAt || null,
        reference: order.reference || null
    });
});

/**
 * POST /api/payments/verify-notification
 * Deprecated & Disabled: Payments are strictly handled via Razorpay official checkout.
 */
router.post('/verify-notification', (req, res) => {
    // Android SMS/Notification listener disabled
    res.json({ success: false, message: 'Notification listener disabled. Use Razorpay.' });
});

/**
 * POST /api/payments/submit-utr
 * Disabled for security: Manual unverified UTR strings cannot auto-activate paid plans.
 */
router.post('/submit-utr', (req, res) => {
    return res.status(403).json({
        success: false,
        error: 'Manual UTR auto-activation is disabled. Please complete payment via Razorpay checkout.'
    });
});

/**
 * ========================================================
 * RAZORPAY AUTOPAY & RECURRING SUBSCRIPTIONS
 * UPI AutoPay (GPay, PhonePe, Paytm), Cards e-Mandate
 * ========================================================
 */

const cachedPlans = new Map();
async function getOrCreatePlan(rzp, amountInInr, planTier = 'basic') {
    const amountInPaise = Math.round(amountInInr * 100);
    const cacheKey = `${planTier}_${amountInPaise}`;
    if (cachedPlans.has(cacheKey)) {
        return cachedPlans.get(cacheKey);
    }
    const planLabel = planTier === 'pro' ? 'Pro Monthly AutoPay' : 'Basic Monthly AutoPay';
    const planDesc = planTier === 'pro'
        ? '5,000/day Shared or Unlimited Own WhatsApp'
        : '1,000/day Shared or 5,000/day Own WhatsApp';
    const plan = await rzp.plans.create({
        period: 'monthly',
        interval: 1,
        item: {
            name: planLabel,
            amount: amountInPaise,
            currency: 'INR',
            description: planDesc
        }
    });
    cachedPlans.set(cacheKey, plan.id);
    return plan.id;
}

/**
 * GET /api/payments/razorpay/config
 * Returns active Razorpay Key ID and active plan amounts
 */
router.get('/razorpay/config', (req, res) => {
    const basicPrice = parseFloat(process.env.BASIC_TIER_PRICE_INR || '100');
    const proPrice = parseFloat(process.env.PRO_TIER_PRICE_INR || '299');
    res.json({
        success: true,
        keyId: process.env.RAZORPAY_KEY_ID || '',
        planAmount: basicPrice,
        basicPrice,
        proPrice,
        currency: 'INR',
        name: process.env.MERCHANT_NAME || 'Whape',
        isAutoPay: true
    });
});

/**
 * POST /api/payments/razorpay/create-subscription
 * Creates an active recurring AutoPay subscription for Basic (₹100) or Pro (₹299)
 */
router.post('/razorpay/create-subscription', async (req, res) => {
    try {
        const userId = resolveUserId(req);
        if (!userId) {
            return res.status(401).json({ success: false, error: 'Unauthorized: User authentication required.' });
        }
        const planTier = req.body.plan === 'pro' ? 'pro' : 'basic';
        const defaultAmt = planTier === 'pro'
            ? parseFloat(process.env.PRO_TIER_PRICE_INR || '299')
            : parseFloat(process.env.BASIC_TIER_PRICE_INR || '100');
        const amountInInr = parseFloat(req.body.amount || defaultAmt);
        const rzp = getRazorpay();
        if (!rzp) {
            return res.status(400).json({
                success: false,
                error: 'Razorpay keys not configured in server .env'
            });
        }

        const planId = await getOrCreatePlan(rzp, amountInInr, planTier);
        const sub = await rzp.subscriptions.create({
            plan_id: planId,
            total_count: 12,
            customer_notify: 1,
            notes: {
                userId,
                plan: planTier
            }
        });

        console.log(`[RAZORPAY AUTOPAY SUB CREATED] subId=${sub.id} plan=${planTier} amount=₹${amountInInr} user=${userId}`);

        res.json({
            success: true,
            subscriptionId: sub.id,
            keyId: process.env.RAZORPAY_KEY_ID,
            plan: planTier,
            planAmount: amountInInr,
            currency: 'INR',
            name: process.env.MERCHANT_NAME || 'Whape',
            isAutoPay: true
        });
    } catch (err) {
        console.error('[RAZORPAY CREATE SUB ERROR]:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * POST /api/payments/razorpay/verify-subscription
 * Verifies Razorpay AutoPay mandate & signature
 */
router.post('/razorpay/verify-subscription', async (req, res) => {
    try {
        const { razorpay_payment_id, razorpay_subscription_id, razorpay_signature } = req.body;
        const userId = resolveUserId(req);
        if (!userId) {
            return res.status(401).json({ success: false, error: 'Unauthorized: User authentication required.' });
        }

        if (!razorpay_payment_id || !razorpay_subscription_id || !razorpay_signature) {
            return res.status(400).json({ success: false, error: 'Missing AutoPay subscription credentials' });
        }

        const keySecret = process.env.RAZORPAY_KEY_SECRET;
        if (!keySecret) {
            return res.status(500).json({ success: false, error: 'Razorpay secret key not configured on server' });
        }

        // Subscriptions signature formula: razorpay_payment_id + '|' + razorpay_subscription_id
        const hmac = crypto.createHmac('sha256', keySecret);
        hmac.update(`${razorpay_payment_id}|${razorpay_subscription_id}`);
        const generatedSignature = hmac.digest('hex');

        if (generatedSignature !== razorpay_signature) {
            console.error('[AUTOPAY SIGNATURE MISMATCH]', { generated: generatedSignature, received: razorpay_signature });
            return res.status(400).json({ success: false, error: 'Invalid subscription signature' });
        }

        const planTier = req.body.plan === 'pro' ? 'pro' : 'basic';
        const paidAmount = planTier === 'pro'
            ? parseFloat(process.env.PRO_TIER_PRICE_INR || '299')
            : parseFloat(process.env.BASIC_TIER_PRICE_INR || '100');

        console.log(`[AUTOPAY VERIFIED SUCCESS] paymentId=${razorpay_payment_id} subId=${razorpay_subscription_id} plan=${planTier} user=${userId}`);

        // Upgrade in Database
        const updated = await db.upgradeUserPlan(userId, planTier);

        // Log payment into Supabase payments table
        try {
            if (db.supabase) {
                const prof = await db.getUserProfile(userId);
                await db.supabase.from('payments').insert({
                    user_id: prof?.id || null,
                    order_id: razorpay_subscription_id,
                    amount: paidAmount,
                    utr: razorpay_payment_id,
                    status: 'captured',
                    paid_at: new Date().toISOString()
                });
            }
        } catch (dbPayErr) {
            console.warn('[PAYMENT DB LOG WARNING]:', dbPayErr.message);
        }

        res.json({
            success: true,
            plan: planTier,
            message: `AutoPay Mandate activated! ${planTier === 'pro' ? 'Pro' : 'Basic'} plan active.`,
            subscriptionId: razorpay_subscription_id,
            profile: updated
        });
    } catch (err) {
        console.error('[AUTOPAY VERIFY ERROR]:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * POST /api/payments/razorpay/cancel-subscription
 * Cancels recurring AutoPay mandate
 */
router.post('/razorpay/cancel-subscription', async (req, res) => {
    try {
        const { subscriptionId } = req.body;
        const userId = resolveUserId(req);
        if (!userId) {
            return res.status(401).json({ success: false, error: 'Unauthorized: User authentication required.' });
        }
        const rzp = getRazorpay();

        if (rzp && subscriptionId) {
            try {
                await rzp.subscriptions.cancel(subscriptionId, false);
                console.log(`[AUTOPAY CANCELLED] subId=${subscriptionId}`);
            } catch (e) {
                console.warn('[AUTOPAY CANCEL WARNING]:', e.message);
            }
        }

        await db.setUserPlan(userId, 'free');
        res.json({ success: true, message: 'AutoPay cancelled. Switched to Free tier.' });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * POST /api/payments/razorpay/create-order
 * Creates a server-side order with Razorpay
 */
router.post('/razorpay/create-order', async (req, res) => {
    try {
        const userId = resolveUserId(req);
        if (!userId) {
            return res.status(401).json({ success: false, error: 'Unauthorized: User authentication required.' });
        }
        const amountInInr = parseFloat(req.body.amount || process.env.PRO_TIER_PRICE_INR || '100');
        const amountInPaise = Math.round(amountInInr * 100);

        const rzp = getRazorpay();
        if (!rzp) {
            return res.status(400).json({
                success: false,
                error: 'Razorpay keys not configured. Please set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in server .env'
            });
        }

        const options = {
            amount: amountInPaise,
            currency: 'INR',
            receipt: `rcpt_${Date.now().toString(36)}`,
            notes: {
                userId,
                plan: 'pro'
            }
        };

        const order = await rzp.orders.create(options);
        console.log(`[RAZORPAY ORDER CREATED] id=${order.id} for user=${userId} amount=₹${amountInInr}`);

        res.json({
            success: true,
            orderId: order.id,
            amount: order.amount,
            currency: order.currency,
            keyId: process.env.RAZORPAY_KEY_ID,
            name: process.env.MERCHANT_NAME || 'Whape',
            user: {
                email: userId.includes('@') ? userId : undefined
            }
        });
    } catch (err) {
        console.error('[RAZORPAY CREATE ORDER ERROR]:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * POST /api/payments/razorpay/verify
 * Cryptographically verifies Razorpay payment signature & auto-activates Pro
 */
router.post('/razorpay/verify', async (req, res) => {
    try {
        const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
        const userId = resolveUserId(req);
        if (!userId) {
            return res.status(401).json({ success: false, error: 'Unauthorized: User authentication required.' });
        }

        if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
            return res.status(400).json({ success: false, error: 'Missing payment signature or details' });
        }

        const keySecret = process.env.RAZORPAY_KEY_SECRET;
        if (!keySecret) {
            return res.status(500).json({ success: false, error: 'Razorpay secret key not configured on server' });
        }

        // HMAC SHA256 verification: order_id + "|" + payment_id
        const hmac = crypto.createHmac('sha256', keySecret);
        hmac.update(`${razorpay_order_id}|${razorpay_payment_id}`);
        const generatedSignature = hmac.digest('hex');

        if (generatedSignature !== razorpay_signature) {
            console.error('[RAZORPAY SIGNATURE MISMATCH]', { generated: generatedSignature, received: razorpay_signature });
            return res.status(400).json({ success: false, error: 'Invalid payment signature' });
        }

        console.log(`[RAZORPAY PAYMENT VERIFIED] paymentId=${razorpay_payment_id} user=${userId}`);

        // Upgrade in database
        const updated = await db.upgradeUserPlan(userId, 'pro');

        res.json({
            success: true,
            message: 'Payment verified! Starter Pro activated.',
            paymentId: razorpay_payment_id,
            profile: updated
        });
    } catch (err) {
        console.error('[RAZORPAY VERIFY ERROR]:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * POST /api/payments/razorpay/webhook
 * Razorpay webhook handler for server-to-server auto-capture confirmation
 */
router.post('/razorpay/webhook', async (req, res) => {
    try {
        const secret = process.env.RAZORPAY_WEBHOOK_SECRET || process.env.RAZORPAY_KEY_SECRET;
        const signature = req.headers['x-razorpay-signature'];

        if (secret && signature) {
            const hmac = crypto.createHmac('sha256', secret);
            hmac.update(JSON.stringify(req.body));
            const digest = hmac.digest('hex');
            if (digest !== signature) {
                return res.status(400).send('Invalid webhook signature');
            }
        }

        const event = req.body.event;
        if (event === 'payment.captured' || event === 'order.paid') {
            const payment = req.body.payload.payment.entity;
            const userId = payment.notes?.userId || payment.email;
            if (userId) {
                await db.upgradeUserPlan(userId, 'pro');
                console.log(`[RAZORPAY WEBHOOK CAPTURED] User ${userId} upgraded to Starter Pro`);
            }
        }
        res.json({ status: 'ok' });
    } catch (e) {
        res.status(500).send(e.message);
    }
});

module.exports = router;
