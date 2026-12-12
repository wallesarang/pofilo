const Whape = require('./index.js');
const { WhapeQueue, WhapeError, WhapeQuotaExceededError, WhapeAuthError } = Whape;

console.log('--- Running Whape SDK & Anti-Ban Queue Tests ---');

// 1. Instantiation Test
const client = new Whape('wh_live_test_key_123', {
  baseUrl: 'http://localhost:3100',
  antiBan: {
    enabled: true,
    minDelayMs: 1000,
    maxDelayMs: 2000,
    simulateTyping: true
  }
});

console.log('✓ Whape instantiated with Base URL:', client.baseUrl);
console.log('✓ API Key:', client.apiKey);
console.log('✓ Anti-Ban config:', client.antiBan);

// 2. Methods Existence Test
const requiredMethods = ['send', 'sendChannel', 'broadcast', 'getQueueStatus', 'getQuota', 'getStatus'];
for (const method of requiredMethods) {
  if (typeof client[method] !== 'function') {
    throw new Error(`Missing required method: ${method}`);
  }
}
console.log('✓ All core methods exist:', requiredMethods.join(', '));

// 3. Queue Instance & Methods Test
if (!client.queue || !(client.queue instanceof WhapeQueue)) {
  throw new Error('client.queue is not an instance of WhapeQueue');
}
const queueMethods = ['add', 'pause', 'resume', 'clear', 'size', 'getStats', 'on'];
for (const qMethod of queueMethods) {
  if (typeof client.queue[qMethod] !== 'function') {
    throw new Error(`Missing queue method: ${qMethod}`);
  }
}
console.log('✓ Strict Anti-Ban Queue methods exist:', queueMethods.join(', '));

// 4. Channel Namespace Helper Test
if (!client.channel || typeof client.channel.send !== 'function') {
  throw new Error('Missing client.channel.send helper');
}
console.log('✓ Channel namespace helper exists (client.channel.send)');

// 5. Queue Operations & Lifecycle Test
const initialStats = client.queue.getStats();
if (initialStats.pending !== 0 || initialStats.isPaused !== false) {
  throw new Error('Queue initial stats mismatch');
}

client.queue.pause();
if (!client.queue.isPaused) throw new Error('Queue pause failed');
client.queue.resume();
if (client.queue.isPaused) throw new Error('Queue resume failed');

const clearRes = client.queue.clear();
if (clearRes.dropped !== 0) throw new Error('Queue clear failed');
console.log('✓ Queue lifecycle pause/resume/clear verified');

// 6. Validation Tests (Sync checks)
try {
  new Whape('');
  throw new Error('Should have thrown WhapeAuthError for empty API key');
} catch (err) {
  if (!(err instanceof WhapeAuthError)) throw err;
  console.log('✓ Auth validation properly threw WhapeAuthError');
}

// 7. Error Hierarchy Test
const err = new WhapeQuotaExceededError('Quota exceeded');
if (!(err instanceof WhapeError) || err.status !== 429) {
  throw new Error('WhapeQuotaExceededError hierarchy failure');
}
console.log('✓ Error hierarchy (WhapeQuotaExceededError -> WhapeError) verified');

console.log('\n--- ALL SDK & QUEUE TESTS PASSED SUCCESSFULLY! ---');
