/**
 * Anti-Ban Intelligent Queue Engine
 * 
 * Protects WhatsApp accounts from automated spam/bot detection by:
 * 1. Strict FIFO sequential processing (Concurrency = 1 per socket)
 * 2. Human typing emulation (sendPresenceUpdate 'composing' with dynamic typing speed)
 * 3. Dynamic human pacing & jitter (randomized cooldown delays between sends)
 * 4. Dedicated handling for WhatsApp Channels (@newsletter) vs Direct Chats (@s.whatsapp.net)
 */

class AntiBanQueue {
    /**
     * @param {object} [config]
     * @param {number} [config.minDelayMs=1500] - Minimum delay between sends
     * @param {number} [config.maxDelayMs=3800] - Maximum randomized cooldown
     * @param {boolean} [config.simulateTyping=true] - Simulate human typing indicator
     */
    constructor(config = {}) {
        this.minDelayMs = config.minDelayMs || 1500;
        this.maxDelayMs = config.maxDelayMs || 3800;
        this.simulateTyping = config.simulateTyping !== false;

        this.queue = [];
        this.isProcessing = false;
        this.stats = {
            totalQueued: 0,
            totalSent: 0,
            totalFailed: 0,
            lastDispatchedAt: null
        };
    }

    /**
     * Generate randomized human jitter delay
     */
    _getRandomDelay(min, max) {
        return Math.floor(Math.random() * (max - min + 1)) + min;
    }

    /**
     * Sleep helper
     */
    _sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * Enqueue a message task
     * @param {object} task
     * @param {Function} task.getSock - Callback returning current Baileys socket instance
     * @param {string} task.jid - WhatsApp JID (e.g. 919876543210@s.whatsapp.net or 120363...@newsletter)
     * @param {string} task.message - Text content
     * @param {boolean} task.isChannel - Whether target is a WhatsApp Channel / Newsletter
     * @param {object} [task.options] - Custom pacing / antiBan overrides
     * @returns {Promise<object>} Resolves with dispatch result
     */
    enqueue({ getSock, jid, message, isChannel = false, options = {} }) {
        return new Promise((resolve, reject) => {
            const taskId = `task_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

            this.stats.totalQueued++;
            this.queue.push({
                id: taskId,
                getSock,
                jid,
                message,
                isChannel,
                options,
                enqueuedAt: Date.now(),
                resolve,
                reject
            });

            this._processNext();
        });
    }

    /**
     * Process items strictly one-by-one with anti-ban protections
     */
    async _processNext() {
        if (this.isProcessing || this.queue.length === 0) {
            return;
        }

        this.isProcessing = true;
        const task = this.queue.shift();

        try {
            const sock = task.getSock ? task.getSock() : null;
            if (!sock) {
                throw new Error('WhatsApp socket instance is not active or disconnected.');
            }

            const minDelay = task.options.minDelayMs || this.minDelayMs;
            const maxDelay = task.options.maxDelayMs || this.maxDelayMs;
            const shouldSimulateTyping = task.options.simulateTyping !== undefined 
                ? task.options.simulateTyping 
                : this.simulateTyping;

            // 1. Anti-Ban Human Presence: Typing Indicator (Direct chats only; newsletters do not support presence)
            if (!task.isChannel && shouldSimulateTyping) {
                try {
                    await sock.sendPresenceUpdate('composing', task.jid);
                    // Dynamic typing calculation: ~35ms per character with lower/upper bounds
                    const typingDuration = Math.min(2600, Math.max(900, (task.message.length * 35) + this._getRandomDelay(200, 600)));
                    await this._sleep(typingDuration);
                } catch (presenceErr) {
                    // Non-fatal if presence update fails
                }
            }

            // 2. Transmit WhatsApp Message
            const dispatchResult = await sock.sendMessage(task.jid, { text: task.message });

            // 3. Clear presence indicator
            if (!task.isChannel && shouldSimulateTyping) {
                try {
                    await sock.sendPresenceUpdate('paused', task.jid);
                } catch (_) {}
            }

            this.stats.totalSent++;
            this.stats.lastDispatchedAt = new Date().toISOString();

            task.resolve({
                success: true,
                messageId: dispatchResult?.key?.id || `wh_${Date.now()}`,
                jid: task.jid,
                isChannel: task.isChannel,
                queueRemaining: this.queue.length,
                timestamp: this.stats.lastDispatchedAt
            });

            // 4. Anti-Ban Post-Send Cooldown Jitter (pacing between consecutive messages)
            if (this.queue.length > 0) {
                const cooldown = this._getRandomDelay(minDelay, maxDelay);
                await this._sleep(cooldown);
            }
        } catch (err) {
            this.stats.totalFailed++;
            task.reject(err);
        } finally {
            this.isProcessing = false;
            // Trigger next item in queue
            this._processNext();
        }
    }

    /**
     * Get live queue metrics
     */
    getStats() {
        return {
            pending: this.queue.length,
            isProcessing: this.isProcessing,
            ...this.stats
        };
    }

    /**
     * Clear queue
     */
    clear(reason = 'Queue cleared by admin') {
        const droppedCount = this.queue.length;
        while (this.queue.length > 0) {
            const task = this.queue.shift();
            task.reject(new Error(reason));
        }
        return { cleared: droppedCount };
    }
}

module.exports = AntiBanQueue;
