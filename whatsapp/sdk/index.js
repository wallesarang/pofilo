/**
 * Whape - Official Node.js SDK for Whape WhatsApp Developer API
 * 
 * Features:
 * - Strict Sequential Queue System (Anti-Ban Protector)
 * - Broadcast Engine with human pacing & jitter
 * - WhatsApp Channels / Newsletters support (@newsletter)
 * - Zero external dependencies (uses native fetch & EventEmitter)
 */

const { EventEmitter } = require('events');

class WhapeError extends Error {
  constructor(message, status = 500, details = null) {
    super(message);
    this.name = 'WhapeError';
    this.status = status;
    this.details = details;
  }
}

class WhapeQuotaExceededError extends WhapeError {
  constructor(message, details = null) {
    super(message, 429, details);
    this.name = 'WhapeQuotaExceededError';
  }
}

class WhapeAuthError extends WhapeError {
  constructor(message, details = null) {
    super(message, 401, details);
    this.name = 'WhapeAuthError';
  }
}

/**
 * Strict Client-Side Anti-Ban Queue Engine
 * Ensures outbound requests mimic human typing, pacing, and jitter.
 */
class WhapeQueue extends EventEmitter {
  /**
   * @param {Whape} client
   * @param {object} [options]
   * @param {boolean} [options.enabled=true]
   * @param {number} [options.minDelayMs=1500]
   * @param {number} [options.maxDelayMs=3800]
   * @param {boolean} [options.simulateTyping=true]
   * @param {number} [options.maxRetries=2]
   */
  constructor(client, options = {}) {
    super();
    this.client = client;
    this.enabled = options.enabled !== false;
    this.minDelayMs = options.minDelayMs || 1500;
    this.maxDelayMs = options.maxDelayMs || 3800;
    this.simulateTyping = options.simulateTyping !== false;
    this.maxRetries = options.maxRetries || 2;

    this.items = [];
    this.isProcessing = false;
    this.isPaused = false;
    this.stats = {
      completed: 0,
      failed: 0,
      totalDispatched: 0
    };
  }

  _getRandomDelay(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  _sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Enqueue a message to be safely dispatched with Anti-Ban protection
   * @param {object} payload - { to, text, isChannel, options }
   * @returns {Promise<object>} Resolves with dispatch result
   */
  add(payload) {
    return new Promise((resolve, reject) => {
      const task = {
        id: `q_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        payload,
        attempts: 0,
        enqueuedAt: Date.now(),
        resolve,
        reject
      };

      this.items.push(task);
      this.emit('enqueue', { taskId: task.id, queueSize: this.items.length });
      this._process();
    });
  }

  /**
   * Pause queue processing
   */
  pause() {
    this.isPaused = true;
    this.emit('pause');
  }

  /**
   * Resume queue processing
   */
  resume() {
    if (this.isPaused) {
      this.isPaused = false;
      this.emit('resume');
      this._process();
    }
  }

  /**
   * Clear all pending items in the queue
   */
  clear(reason = 'Queue cleared by user') {
    const dropped = this.items.length;
    while (this.items.length > 0) {
      const item = this.items.shift();
      item.reject(new WhapeError(reason));
    }
    this.emit('clear', { dropped });
    return { dropped };
  }

  /**
   * Number of pending items
   */
  size() {
    return this.items.length;
  }

  /**
   * Get queue health and counters
   */
  getStats() {
    return {
      pending: this.items.length,
      isProcessing: this.isProcessing,
      isPaused: this.isPaused,
      ...this.stats
    };
  }

  async _process() {
    if (this.isProcessing || this.isPaused || this.items.length === 0) {
      return;
    }

    this.isProcessing = true;
    const task = this.items.shift();

    try {
      task.attempts++;
      const { payload } = task;

      // Dispatch through core client
      const endpoint = payload.isChannel ? '/api/v1/channel/send' : '/api/v1/send';
      const result = await this.client._request(endpoint, 'POST', {
        phone: payload.to || payload.phone || payload.channelId,
        channelId: payload.channelId,
        message: payload.text || payload.message,
        options: {
          simulateTyping: payload.simulateTyping !== undefined ? payload.simulateTyping : this.simulateTyping,
          minDelayMs: this.minDelayMs,
          maxDelayMs: this.maxDelayMs,
          ...(payload.options || {})
        }
      });

      this.stats.completed++;
      this.stats.totalDispatched++;
      this.emit('progress', {
        taskId: task.id,
        recipient: payload.to || payload.channelId,
        success: true,
        remaining: this.items.length
      });

      task.resolve(result);

      // Anti-Ban Cooldown Jitter: Wait human delay before next task
      if (this.items.length > 0 && this.enabled) {
        const cooldown = this._getRandomDelay(this.minDelayMs, this.maxDelayMs);
        await this._sleep(cooldown);
      }
    } catch (err) {
      if (task.attempts < this.maxRetries && !(err instanceof WhapeAuthError || err instanceof WhapeQuotaExceededError)) {
        // Re-queue with exponential backoff
        await this._sleep(1500 * task.attempts);
        this.items.unshift(task);
      } else {
        this.stats.failed++;
        this.emit('error', { taskId: task.id, error: err.message });
        task.reject(err);
      }
    } finally {
      this.isProcessing = false;
      if (this.items.length === 0) {
        this.emit('drain');
      } else {
        this._process();
      }
    }
  }
}

class Whape {
  /**
   * @param {string} apiKey - Your secret API key (starts with wh_live_)
   * @param {object} [options]
   * @param {string} [options.baseUrl] - Custom API gateway URL (defaults to https://wapi.5araang.in)
   * @param {number} [options.timeout=15000] - Request timeout in milliseconds
   * @param {object} [options.antiBan] - Anti-ban protection configurations
   * @param {boolean} [options.antiBan.enabled=true] - Enable human pacing & jitter
   * @param {number} [options.antiBan.minDelayMs=1500] - Minimum delay between sends
   * @param {number} [options.antiBan.maxDelayMs=3800] - Maximum randomized cooldown
   * @param {boolean} [options.antiBan.simulateTyping=true] - Simulate human typing indicator
   */
  constructor(apiKey, options = {}) {
    if (!apiKey || typeof apiKey !== 'string') {
      throw new WhapeAuthError('A valid Whape API key is required. Pass new Whape("wh_live_...")');
    }

    this.apiKey = apiKey.trim();
    this.baseUrl = (options.baseUrl || process.env.WHAPE_BASE_URL || 'https://wapi.5araang.in').replace(/\/+$/, '');
    this.timeout = options.timeout || 15000;

    this.antiBan = {
      enabled: options.antiBan?.enabled !== false,
      minDelayMs: options.antiBan?.minDelayMs || 1500,
      maxDelayMs: options.antiBan?.maxDelayMs || 3800,
      simulateTyping: options.antiBan?.simulateTyping !== false
    };

    // Built-in Strict Anti-Ban Queue Engine
    this.queue = new WhapeQueue(this, this.antiBan);

    // Channel namespace helper
    this.channel = {
      send: (payload, opts) => this.sendChannel(payload, opts)
    };
  }

  async _request(endpoint, method = 'GET', body = null) {
    const url = `${this.baseUrl}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeout);

    try {
      const headers = {
        'X-API-Key': this.apiKey,
        'Accept': 'application/json'
      };

      if (body) {
        headers['Content-Type'] = 'application/json';
      }

      const res = await fetch(url, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal
      });

      clearTimeout(timer);

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          throw new WhapeAuthError(data.error || 'Invalid or revoked Whape API key', data);
        }
        if (res.status === 429) {
          throw new WhapeQuotaExceededError(data.error || 'Daily message quota exceeded', data);
        }
        throw new WhapeError(data.error || `HTTP ${res.status}: Failed request`, res.status, data);
      }

      return data;
    } catch (err) {
      clearTimeout(timer);
      if (err.name === 'AbortError') {
        throw new WhapeError(`Request timed out after ${this.timeout}ms`, 408);
      }
      if (err instanceof WhapeError) {
        throw err;
      }
      throw new WhapeError(err.message || 'Network error reaching Whape gateway', 500);
    }
  }

  /**
   * Send a WhatsApp message to any phone number
   * @param {object} payload
   * @param {string} payload.to - Recipient phone number with country code (e.g. "+919876543210")
   * @param {string} payload.text - Text message or OTP body
   * @param {object} [options]
   * @param {boolean} [options.queue=false] - Enqueue through strict anti-ban queue instead of immediate send
   * @param {boolean} [options.simulateTyping] - Emulate human typing indicator
   */
  async send(payload, options = {}) {
    if (!payload || typeof payload !== 'object') {
      throw new WhapeError('Payload must be an object with "to" and "text" fields.');
    }

    const { to, text, phone, message } = payload;
    const recipient = (to || phone || '').toString().trim();
    const content = (text || message || '').toString().trim();

    if (!recipient) {
      throw new WhapeError('Recipient phone number is required ("to" or "phone").');
    }
    if (!content) {
      throw new WhapeError('Message body text is required ("text" or "message").');
    }

    // Route to anti-ban queue if requested
    if (options.queue) {
      return this.queue.add({ to: recipient, text: content, options });
    }

    return this._request('/api/v1/send', 'POST', {
      phone: recipient,
      message: content,
      options: {
        simulateTyping: options.simulateTyping !== undefined ? options.simulateTyping : this.antiBan.simulateTyping,
        minDelayMs: options.minDelayMs || this.antiBan.minDelayMs,
        maxDelayMs: options.maxDelayMs || this.antiBan.maxDelayMs
      }
    });
  }

  /**
   * Transmit a message to a WhatsApp Channel / Newsletter
   * @param {object} payload
   * @param {string} payload.channelId - Channel JID (e.g. "120363177995644671@newsletter" or newsletter ID)
   * @param {string} payload.text - Message content
   * @param {object} [options]
   * @param {boolean} [options.queue=false] - Enqueue through anti-ban queue
   */
  async sendChannel(payload, options = {}) {
    if (!payload || typeof payload !== 'object') {
      throw new WhapeError('Payload must be an object with "channelId" and "text" fields.');
    }

    const channelRaw = (payload.channelId || payload.channel || payload.to || '').toString().trim();
    const content = (payload.text || payload.message || '').toString().trim();

    if (!channelRaw) {
      throw new WhapeError('Channel ID or JID is required ("channelId").');
    }
    if (!content) {
      throw new WhapeError('Message body text is required ("text" or "message").');
    }

    const channelId = channelRaw.endsWith('@newsletter') ? channelRaw : `${channelRaw}@newsletter`;

    if (options.queue) {
      return this.queue.add({ channelId, text: content, isChannel: true, options });
    }

    return this._request('/api/v1/channel/send', 'POST', {
      channelId,
      message: content,
      options
    });
  }

  /**
   * Broadcast a message to a list of recipients with anti-ban pacing & live progress tracking
   * @param {object} payload
   * @param {string[]} payload.recipients - Array of phone numbers or channel JIDs
   * @param {string} payload.message - Message body text
   * @param {Function} [payload.onProgress] - Callback (progress: { sent, total, percent, currentRecipient, success }) => void
   * @param {object} [options]
   * @param {boolean} [options.serverSide=false] - If true, delegates batch execution entirely to backend
   * @returns {Promise<object>} Summary with total, sent, failed, and itemized results
   */
  async broadcast(payload, options = {}) {
    if (!payload || typeof payload !== 'object') {
      throw new WhapeError('Broadcast payload must be an object.');
    }

    const recipients = payload.recipients || payload.phoneList || [];
    const content = (payload.message || payload.text || '').toString().trim();
    const onProgress = typeof payload.onProgress === 'function' ? payload.onProgress : null;

    if (!Array.isArray(recipients) || recipients.length === 0) {
      throw new WhapeError('Recipients must be a non-empty array of phone numbers or channels.');
    }
    if (!content) {
      throw new WhapeError('Message body text is required.');
    }

    // Server-side batch execution
    if (options.serverSide) {
      return this._request('/api/v1/broadcast', 'POST', {
        recipients,
        message: content,
        options
      });
    }

    // Client-side Anti-Ban paced execution with live progress callbacks
    const startTime = Date.now();
    const total = recipients.length;
    const results = [];
    let sentCount = 0;
    let failedCount = 0;

    const minDelay = options.minDelayMs || this.antiBan.minDelayMs;
    const maxDelay = options.maxDelayMs || this.antiBan.maxDelayMs;

    for (let i = 0; i < total; i++) {
      const recipient = recipients[i];
      try {
        const isChan = String(recipient).endsWith('@newsletter');
        const res = isChan
          ? await this.sendChannel({ channelId: recipient, text: content }, { queue: false })
          : await this.send({ to: recipient, text: content }, { queue: false });

        sentCount++;
        results.push({ recipient, success: true, messageId: res.messageId, timestamp: res.timestamp });

        if (onProgress) {
          onProgress({
            sent: sentCount,
            failed: failedCount,
            total,
            percent: Math.round(((i + 1) / total) * 100),
            currentRecipient: recipient,
            success: true
          });
        }
      } catch (err) {
        failedCount++;
        results.push({ recipient, success: false, error: err.message });

        if (onProgress) {
          onProgress({
            sent: sentCount,
            failed: failedCount,
            total,
            percent: Math.round(((i + 1) / total) * 100),
            currentRecipient: recipient,
            success: false,
            error: err.message
          });
        }
      }

      // Safe anti-ban cooldown between broadcast items (skip after last item)
      if (i < total - 1 && this.antiBan.enabled) {
        const jitter = Math.floor(Math.random() * (maxDelay - minDelay + 1)) + minDelay;
        await new Promise(r => setTimeout(r, jitter));
      }
    }

    return {
      success: failedCount === 0,
      total,
      sent: sentCount,
      failed: failedCount,
      durationMs: Date.now() - startTime,
      antiBanPaced: true,
      results
    };
  }

  /**
   * Get server-side anti-ban queue status
   */
  async getQueueStatus() {
    return this._request('/api/v1/queue/status', 'GET');
  }

  /**
   * Check your account's daily usage and limit
   */
  async getQuota() {
    const res = await this._request('/api/user/stats', 'GET');
    return {
      limit: res.limit || res.today?.limit || 200,
      usedToday: res.usedToday || res.today?.sent || 0,
      remainingToday: res.remainingToday || Math.max(0, (res.limit || 200) - (res.usedToday || 0)),
      totalSent: res.totalSent || 0,
      plan: res.profile?.plan || 'pro'
    };
  }

  /**
   * Check gateway status
   */
  async getStatus() {
    return this._request('/api/v1/status', 'GET');
  }
}

module.exports = Whape;
module.exports.Whape = Whape;
module.exports.WhapeQueue = WhapeQueue;
module.exports.WhapeError = WhapeError;
module.exports.WhapeQuotaExceededError = WhapeQuotaExceededError;
module.exports.WhapeAuthError = WhapeAuthError;
module.exports.default = Whape;
