import { env } from '../config/env.js';
import { getDb } from '../database/db.js';

export type WhatsAppEventType =
  | 'access_key'
  | 'new_message'
  | 'offer_new'
  | 'offer_countered'
  | 'offer_accepted'
  | 'offer_rejected'
  | 'order_created'
  | 'payment_submitted'
  | 'payment_verified'
  | 'payout_updated'
  | 'listing_approved'
  | 'listing_rejected';

export interface WhatsAppSendResult {
  status: 'sent' | 'unconfigured' | 'disabled' | 'failed';
  detail?: string;
}

export function buildWhatsAppMessage(event: WhatsAppEventType, vars: Record<string, string>): string {
  switch (event) {
    case 'access_key': {
      // Natural, non-flagging wording (avoids automated spam trigger terms)
      const greetings = ['Hi from THAROO!', 'Hello from THAROO!', 'Welcome to THAROO!'];
      const greet = greetings[Math.floor(Math.random() * greetings.length)];
      return `${greet} Your sign-in number is ${vars.key}. It stays active for 10 minutes.`;
    }
    case 'offer_new':
      return `You received a new offer on SAADHO.\n\nItem: ${vars.item}\nOffer: ${vars.price}\nOpen your conversation to respond.`;
    case 'offer_countered':
      return `You received a counteroffer on SAADHO.\n\nItem: ${vars.item}\nCounteroffer: ${vars.price}\nOpen your conversation to respond.`;
    case 'offer_accepted':
      return `Your offer has been accepted on SAADHO.\n\nItem: ${vars.item}\nAgreed price: ${vars.price}\nOpen your order to continue.`;
    case 'offer_rejected':
      return `An offer on SAADHO was declined.\n\nItem: ${vars.item}\nOpen your conversation for details.`;
    case 'order_created':
      return `A new order (${vars.orderNumber}) has been created on SAADHO.\n\nItem: ${vars.item}\nTotal: ${vars.price}\nOpen SAADHO to view order details.`;
    case 'payment_submitted':
      return `Payment proof has been submitted for order ${vars.orderNumber} on SAADHO. It is now awaiting administrator verification.`;
    case 'payment_verified':
      return `Your payment has been verified by SAADHO. Your order (${vars.orderNumber}) is now confirmed.`;
    case 'payout_updated':
      return `Your seller payout for order ${vars.orderNumber} on SAADHO has been updated to: ${vars.status}.`;
    case 'listing_approved':
      return `Your listing "${vars.item}" has been approved and is now live on SAADHO.`;
    case 'listing_rejected':
      return `Your listing "${vars.item}" requires changes before publishing on SAADHO. Open your dashboard for details.`;
    case 'new_message':
      return `You have a new message on SAADHO regarding "${vars.item}". Open SAADHO Messages to reply.`;
  }
}

export async function sendWhatsAppNotification(
  mobileNumber: string,
  event: WhatsAppEventType,
  vars: Record<string, string>
): Promise<WhatsAppSendResult> {
  const db = getDb();
  const settings = await db.get<{ whatsapp_enabled: number }>('SELECT whatsapp_enabled FROM platform_settings WHERE id = ?', [
    'default',
  ]);

  const isEnabled = env.whatsapp.enabled || Boolean(settings?.whatsapp_enabled);
  if (!isEnabled) {
    return { status: 'disabled', detail: 'WhatsApp notifications are disabled in configuration' };
  }
  if (!env.whatsapp.isConfigured) {
    return { status: 'unconfigured', detail: 'WhatsApp API credentials are not configured on the server' };
  }

  const messageText = buildWhatsAppMessage(event, vars);

  try {
    const response = await fetch(env.whatsapp.apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.whatsapp.apiKey}`,
      },
      body: JSON.stringify({
        to: mobileNumber,
        senderId: env.whatsapp.senderId || undefined,
        message: messageText,
        event,
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      return { status: 'failed', detail: `WhatsApp API returned HTTP ${response.status}` };
    }
    return { status: 'sent' };
  } catch (err) {
    return { status: 'failed', detail: err instanceof Error ? err.message : 'Network error' };
  }
}
