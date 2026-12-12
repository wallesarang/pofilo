/**
 * Whape - Official Node.js SDK for Whape WhatsApp Developer API (ESM)
 * 
 * Features:
 * - Strict Sequential Queue System (Anti-Ban Protector)
 * - Broadcast Engine with human pacing & jitter
 * - WhatsApp Channels / Newsletters support (@newsletter)
 * - Zero external dependencies (uses native fetch & EventEmitter)
 */

import { EventEmitter } from 'events';

export class WhapeError extends Error {
  constructor(message, status = 500, details = null) {
    super(message);
    this.name = 'WhapeError';
    this.status = status;
    this.details = details;
  }
}

export class WhapeQuotaExceededError extends WhapeError {
  constructor(message, details = null) {
    super(message, 429, details);
    this.name = 'WhapeQuotaExceededError';
  }
}

export class WhapeAuthError extends WhapeError {
  constructor(message, details = null) {
    super(message, 401, details);
    this.name = 'WhapeAuthError';
  }
}

/**
 * Strict Client-Side Anti-Ban Queue Engine
 */
export class WhapeQueue extends EventEmitter {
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

  pause() {
    this.isPaused = true;
    this.emit('pause');
  }

  resume() {
    if (this.isPaused) {
      this.isPaused = false;
      this.emit('resume');
      this._process();
    }
  }

  clear(reason = 'Queue cleared by user') {
    const dropped = this.items.length;
    while (this.items.length > 0) {
      const item = this.items.shift();
      item.reject(new WhapeError(reason));
    }
    this.emit('clear', { dropped });
    return { dropped };
  }

  size() {
    return this.items.length;
  }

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

      if (this.items.length > 0 && this.enabled) {
        const cooldown = this._getRandomDelay(this.minDelayMs, this.maxDelayMs);
        await this._sleep(cooldown);
      }
    } catch (err) {
      if (task.attempts < this.maxRetries && !(err instanceof WhapeAuthError || err instanceof WhapeQuotaExceededError)) {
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

export class Whape {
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

    this.queue = new WhapeQueue(this, this.antiBan);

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

    if (options.serverSide) {
      return this._request('/api/v1/broadcast', 'POST', {
        recipients,
        message: content,
        options
      });
    }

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

  async getQueueStatus() {
    return this._request('/api/v1/queue/status', 'GET');
  }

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

  async getStatus() {
    return this._request('/api/v1/status', 'GET');
  }
}

export default Whape;
