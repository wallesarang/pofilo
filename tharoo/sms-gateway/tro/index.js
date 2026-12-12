/**
 * Tharoo (/tro) UPI Payment SMS Bridge
 * Receives forwarded UPI SMS from the Android SMS Forwarder app on the admin's phone,
 * parses amount / order number / UTR, and forwards it to Tharoo Backend (/tro/payment-webhook).
 */

const express = require('express');
const router = express.Router();

function parseUpiSms(text = '') {
  const raw = String(text || '');
  const amountMatch = raw.match(/(?:rs\.?|inr|₹)\s*([0-9]+(?:\.[0-9]{1,2})?)/i);
  const orderMatch = raw.match(/(?:TH|SDH)[A-Z0-9-]{4,}/i);
  const utrMatch = raw.match(/(?:utr|ref(?:\s*no\.?)?|upi\s*ref)[:\s#-]*([a-z0-9]{8,22})/i);

  return {
    amount_rupees: amountMatch ? Number(amountMatch[1]) : 0,
    order_number: orderMatch ? orderMatch[0].toUpperCase() : '',
    upi_reference: utrMatch ? utrMatch[1] : '',
  };
}

// Health check: GET https://sms.5araang.in/tro/health
router.get('/health', (_req, res) => {
  res.json({
    status: 'UP',
    service: 'tharoo-upi-sms-bridge',
    port: process.env.PORT || 3000,
    target: (process.env.THAROO_API_URL || 'http://localhost:4000').replace(/\/$/, '') + '/tro/payment-webhook',
    timestamp: new Date().toISOString(),
  });
});

// Payment notification receiver: POST https://sms.5araang.in/tro/payment-notification
router.post('/payment-notification', async (req, res) => {
  try {
    const body = req.body || {};
    const rawText = String(body.text || body.message || body.body || '');
    const parsed = parseUpiSms(rawText);

    const payload = {
      text: rawText,
      sender: body.sender || body.from || '',
      received_at: body.received_at || new Date().toISOString(),
      amount_rupees: Number(body.amount_rupees ?? body.amount) || parsed.amount_rupees,
      order_number: String(body.order_number || parsed.order_number || '').trim(),
      upi_reference: String(body.upi_reference || parsed.upi_reference || '').trim(),
    };

    const tharooApiBase = (process.env.THAROO_API_URL || 'http://localhost:4000').replace(/\/$/, '');
    const forwardRes = await fetch(`${tharooApiBase}/tro/payment-webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-gateway-key': req.headers['x-gateway-key'] || process.env.GATEWAY_API_KEY || '',
      },
      body: JSON.stringify(payload),
    });

    const data = await forwardRes.json().catch(() => ({ ok: forwardRes.ok }));
    res.status(forwardRes.status).json(data);
  } catch (err) {
    console.error('[TRO-PAYMENT-BRIDGE ERROR]:', err.message);
    res.status(502).json({
      success: false,
      error: 'Failed to forward payment notification to Tharoo backend',
    });
  }
});

module.exports = router;
