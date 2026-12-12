/**
 * Developer-Only System Audit Logger (VPS)
 * Tracks user logins, logouts, page visits, and key POS actions.
 * Strictly capped at 100 MB (auto-trims oldest 20% when limit is reached).
 */

const fs = require('fs');
const path = require('path');

const LOG_FILE = path.join(__dirname, 'system_audit.log');
const MAX_LOG_BYTES = 100 * 1024 * 1024; // 100 MB hard limit
const TRIM_TARGET_BYTES = 80 * 1024 * 1024; // Trim back to 80 MB when full

function getIstTimestamp() {
    try {
        return new Date().toLocaleString('en-IN', {
            timeZone: 'Asia/Kolkata',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: true,
        });
    } catch (_) {
        return new Date().toISOString();
    }
}

function enforceSizeCap(incomingBytes = 512) {
    try {
        if (!fs.existsSync(LOG_FILE)) return;
        const stats = fs.statSync(LOG_FILE);
        if (stats.size + incomingBytes <= MAX_LOG_BYTES) return;

        // Read the newest TRIM_TARGET_BYTES from the end of the file
        const keepBytes = Math.min(TRIM_TARGET_BYTES, stats.size);
        const startOffset = Math.max(0, stats.size - keepBytes);
        const fd = fs.openSync(LOG_FILE, 'r');
        const buffer = Buffer.alloc(keepBytes);
        fs.readSync(fd, buffer, 0, keepBytes, startOffset);
        fs.closeSync(fd);

        // Align to next newline so we don't leave a partial JSON line at the top
        const firstNewline = buffer.indexOf(0x0a); // '\n'
        const cleanSlice = firstNewline >= 0 ? buffer.subarray(firstNewline + 1) : buffer;
        fs.writeFileSync(LOG_FILE, cleanSlice);
    } catch (err) {
        console.error('[DEV-AUDIT] Size cap rotation error:', err.message);
    }
}

function writeAuditLog(payload = {}, clientIp = '') {
    try {
        const now = new Date();
        const entry = {
            ts: now.getTime(),
            iso: now.toISOString(),
            ist: getIstTimestamp(),
            userId: String(payload.userId || 'unknown'),
            userName: String(payload.userName || 'unknown'),
            userRole: String(payload.userRole || 'unknown'),
            platform: String(payload.platform || 'unknown'),
            action: String(payload.action || 'page_visit'),
            page: String(payload.page || ''),
            details: String(payload.details || ''),
            ip: String(clientIp || ''),
        };

        const line = JSON.stringify(entry) + '\n';
        const lineBytes = Buffer.byteLength(line, 'utf8');

        enforceSizeCap(lineBytes);
        fs.appendFileSync(LOG_FILE, line, 'utf8');
        return entry;
    } catch (err) {
        console.error('[DEV-AUDIT] Write error:', err.message);
        return null;
    }
}

function readRecentAuditLogs({ limit = 200, user = '', action = '', platform = '' } = {}) {
    try {
        if (!fs.existsSync(LOG_FILE)) {
            return {
                fileSizeBytes: 0,
                fileSizeMB: 0,
                maxCapMB: 100,
                count: 0,
                logs: [],
            };
        }

        const stats = fs.statSync(LOG_FILE);
        // Read up to last 2 MB for fast querying of recent entries
        const readWindow = Math.min(stats.size, 2 * 1024 * 1024);
        const startOffset = Math.max(0, stats.size - readWindow);
        const fd = fs.openSync(LOG_FILE, 'r');
        const buffer = Buffer.alloc(readWindow);
        fs.readSync(fd, buffer, 0, readWindow, startOffset);
        fs.closeSync(fd);

        const rawText = buffer.toString('utf8');
        const lines = rawText.split('\n').filter((l) => l.trim().startsWith('{'));

        const parsed = [];
        for (let i = lines.length - 1; i >= 0; i--) {
            try {
                const obj = JSON.parse(lines[i]);
                if (user && obj.userName.toLowerCase() !== user.toLowerCase()) continue;
                if (action && obj.action.toLowerCase() !== action.toLowerCase()) continue;
                if (platform && obj.platform.toLowerCase() !== platform.toLowerCase()) continue;
                parsed.push(obj);
                if (parsed.length >= limit) break;
            } catch (_) {}
        }

        return {
            fileSizeBytes: stats.size,
            fileSizeMB: Number((stats.size / (1024 * 1024)).toFixed(3)),
            maxCapMB: 100,
            count: parsed.length,
            logs: parsed,
        };
    } catch (err) {
        console.error('[DEV-AUDIT] Read error:', err.message);
        return {
            fileSizeBytes: 0,
            fileSizeMB: 0,
            maxCapMB: 100,
            count: 0,
            logs: [],
            error: err.message,
        };
    }
}

module.exports = {
    LOG_FILE,
    MAX_LOG_BYTES,
    writeAuditLog,
    readRecentAuditLogs,
};
