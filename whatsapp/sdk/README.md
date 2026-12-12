# Whape – Node.js SDK

Official lightweight client library for the **Whape WhatsApp Developer Gateway**. Zero external dependencies. Uses native `fetch` and built-in `EventEmitter`.

Includes **Strict Anti-Ban Protection Queue**, **Broadcast Engine with Human Jitter**, and **WhatsApp Channels / Newsletters** support.

---

## Installation

```bash
npm install whape
```

---

## Quick Start

```javascript
import Whape from 'whape';

const whape = new Whape('wh_live_••••••••••••');

// Send direct message
const res = await whape.send({
  to: '+919876543210',
  text: 'Your OTP is 847291. Valid for 10 minutes.'
});

console.log(res);
// { success: true, status: 'delivered', recipient: '+919876543210', messageId: '3EB0...' }
```

---

## 🛡️ Anti-Ban Protector & Strict Queue System

WhatsApp algorithms actively ban phone numbers that send instant bursts of automated messages without typing emulation. 

Whape solves this with a **Strict Anti-Ban Queue** that automatically:
1. Emulates human presence (`composing` typing indicator).
2. Calculates typing duration based on character length.
3. Injects randomized cooldown delays (jitter) between consecutive messages.
4. Processes messages sequentially (concurrency = 1 per socket).

### Configuring Anti-Ban Options

```javascript
const whape = new Whape(process.env.WHAPE_API_KEY, {
  antiBan: {
    enabled: true,         // Default: true
    minDelayMs: 1500,      // Minimum delay between messages (default: 1500)
    maxDelayMs: 3800,      // Maximum randomized delay (default: 3800)
    simulateTyping: true   // Emit typing presence before sending (default: true)
  }
});
```

### Using the Built-In Strict Queue

```javascript
// Option 1: Send via queue flag
await whape.send({
  to: '+919876543210',
  text: 'High-priority alert!'
}, { queue: true });

// Option 2: Direct queue add
await whape.queue.add({
  to: '+919876543211',
  text: 'Enqueued with anti-ban delay'
});

// Monitor Queue
whape.queue.on('progress', (data) => {
  console.log(`Dispatched to ${data.recipient}. Queue remaining: ${data.remaining}`);
});

whape.queue.on('drain', () => {
  console.log('All queued messages have been safely delivered.');
});

// Control Queue
whape.queue.pause();
whape.queue.resume();
whape.queue.clear();
console.log(whape.queue.getStats());
// { pending: 0, isProcessing: false, isPaused: false, completed: 15, failed: 0 }
```

---

## 📢 WhatsApp Channels / Newsletters (`@newsletter`)

Broadcast news and updates directly to your WhatsApp Channel or Newsletter.

```javascript
// Send to WhatsApp Channel
const channelRes = await whape.sendChannel({
  channelId: '120363177995644671@newsletter',
  text: '🚀 Product Launch: Version 2.0 is now live!'
});

// Or using channel namespace:
await whape.channel.send({
  channelId: '120363177995644671@newsletter',
  text: 'Flash sale starts in 10 minutes.'
});
```

---

## 📡 Anti-Ban Broadcast Engine

Broadcast to multiple recipients safely with live progress tracking and anti-ban jitter:

```javascript
const broadcastResult = await whape.broadcast({
  recipients: [
    '+919876543210',
    '+919876543211',
    '+919876543212',
    '120363177995644671@newsletter' // supports channels too!
  ],
  message: 'Important reminder: Webinar starts at 6 PM IST today.',
  onProgress: (progress) => {
    console.log(`[${progress.percent}%] Sent ${progress.sent}/${progress.total} to ${progress.currentRecipient}`);
  }
});

console.log(broadcastResult);
// { success: true, total: 4, sent: 4, failed: 0, durationMs: 8200, antiBanPaced: true }
```

---

## API Reference

### `whape.send(payload, options)`
- `payload.to` / `payload.phone`: Recipient number with country code.
- `payload.text` / `payload.message`: Message content.
- `options.queue`: Set to `true` to route via strict anti-ban queue.
- `options.simulateTyping`: Toggle typing presence emulation.

### `whape.sendChannel(payload, options)`
- `payload.channelId`: WhatsApp Channel JID ending in `@newsletter`.
- `payload.text`: Message content.

### `whape.broadcast(payload, options)`
- `payload.recipients`: Array of recipient numbers / channels.
- `payload.message`: Text content.
- `payload.onProgress`: Callback with live delivery status.

### `whape.getQueueStatus()`
Fetches server-side Anti-Ban queue telemetry and active processing state.

### `whape.getQuota()`
Returns your active daily quota, sent messages today, and plan tier.

### `whape.getStatus()`
Checks connection status of the WhatsApp gateway engine.

---

## Error Handling

```javascript
import Whape, { WhapeAuthError, WhapeQuotaExceededError, WhapeError } from 'whape';

try {
  await whape.send({ to: '+919876543210', text: 'Hello' });
} catch (err) {
  if (err instanceof WhapeQuotaExceededError) {
    console.error('Daily quota reached (Free: 5/day, Pro: 200/day).');
  } else if (err instanceof WhapeAuthError) {
    console.error('Invalid or expired API key.');
  } else {
    console.error('API Error:', err.message);
  }
}
```

---

## License
MIT
