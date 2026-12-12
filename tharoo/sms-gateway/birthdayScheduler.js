/**
 * Automatic 12:00 AM IST WhatsApp Birthday Wish Scheduler
 * Queries Cloudflare D1 customers table at midnight IST (Asia/Kolkata)
 * and sends a Happy Birthday WhatsApp message via Baileys (whatsapp.js).
 * Deduplicates per customer per date in ./birthday_sent_log.json.
 */

const fs = require('fs');
const path = require('path');
const whatsAppService = require('./whatsapp');

const SENT_LOG_PATH = path.join(__dirname, 'birthday_sent_log.json');

// Cloudflare D1 credentials (strictly from .env)
const CF_ACCOUNT_ID = process.env.CF_ACCOUNT_ID || '';
const CF_DB_ID = process.env.CF_DB_ID || '';
const CF_API_TOKEN = process.env.CF_API_TOKEN || '';

const MONTHS = {
    jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
    jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};

function getIstParts(now = new Date()) {
    // Convert UTC to IST (+05:30)
    const istMs = now.getTime() + (5.5 * 60 * 60 * 1000);
    const ist = new Date(istMs);
    const year = ist.getUTCFullYear();
    const month = ist.getUTCMonth() + 1;
    const day = ist.getUTCDate();
    const hour = ist.getUTCHours();
    const minute = ist.getUTCMinutes();
    const dateKey = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return { year, month, day, hour, minute, dateKey };
}

function parseBirthdayParts(raw) {
    if (!raw) return null;
    const s = String(raw).trim();
    if (!s) return null;

    // DD/MM/YYYY, DD-MM-YYYY, DD/MM, DD-MM
    const numMatch = s.match(/^(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?$/);
    if (numMatch) {
        const day = parseInt(numMatch[1], 10);
        const month = parseInt(numMatch[2], 10);
        let year = numMatch[3] ? parseInt(numMatch[3], 10) : null;
        if (year !== null && year < 100) year += year >= 30 ? 1900 : 2000;
        if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
            return { day, month, year };
        }
        return null;
    }

    // "15 Oct 2005" or "15 Oct" or "Oct 15"
    const m1 = s.match(/^(\d{1,2})\s+([a-zA-Z]{3,})(?:\s+(\d{4}))?/);
    if (m1) {
        const day = parseInt(m1[1], 10);
        const month = MONTHS[m1[2].slice(0, 3).toLowerCase()];
        const year = m1[3] ? parseInt(m1[3], 10) : null;
        if (month && day >= 1 && day <= 31) return { day, month, year };
    }
    const m2 = s.match(/^([a-zA-Z]{3,})\s+(\d{1,2})(?:,?\s+(\d{4}))?/);
    if (m2) {
        const month = MONTHS[m2[1].slice(0, 3).toLowerCase()];
        const day = parseInt(m2[2], 10);
        const year = m2[3] ? parseInt(m2[3], 10) : null;
        if (month && day >= 1 && day <= 31) return { day, month, year };
    }
    return null;
}

function ordinalAge(age) {
    const mod100 = age % 100;
    if (mod100 >= 11 && mod100 <= 13) return `${age}th`;
    switch (age % 10) {
        case 1: return `${age}st`;
        case 2: return `${age}nd`;
        case 3: return `${age}rd`;
        default: return `${age}th`;
    }
}

function loadSentLog() {
    try {
        if (fs.existsSync(SENT_LOG_PATH)) {
            return JSON.parse(fs.readFileSync(SENT_LOG_PATH, 'utf8')) || {};
        }
    } catch (_) {}
    return {};
}

function saveSentLog(log) {
    try {
        fs.writeFileSync(SENT_LOG_PATH, JSON.stringify(log, null, 2), 'utf8');
    } catch (err) {
        console.warn('[BIRTHDAY] Failed to save sent log:', err.message);
    }
}

async function queryD1(sql) {
    const url = `https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT_ID}/d1/database/${CF_DB_ID}/query`;
    const res = await fetch(url, {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${CF_API_TOKEN}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ sql }),
    });
    if (!res.ok) {
        throw new Error(`D1 HTTP ${res.status}`);
    }
    const data = await res.json();
    if (!data.success || !data.result || !data.result[0]) {
        return [];
    }
    return data.result[0].results || [];
}

class BirthdayScheduler {
    constructor() {
        this._timer = null;
        this._running = false;
    }

    start() {
        if (this._timer) return;
        console.log('🎂 [BIRTHDAY] 12:00 AM IST Auto-Wish Scheduler started');

        // Check every 60 seconds (fires right at 00:00 IST and retries if WhatsApp connects slightly later)
        this._timer = setInterval(() => {
            this.checkAndSendWishes().catch((err) => {
                console.warn('[BIRTHDAY] Check error:', err.message);
            });
        }, 60 * 1000);

        // Also run once 20s after boot in case the server restarted after midnight
        setTimeout(() => {
            this.checkAndSendWishes().catch(() => {});
        }, 20 * 1000);
    }

    stop() {
        if (this._timer) {
            clearInterval(this._timer);
            this._timer = null;
        }
    }

    async checkAndSendWishes() {
        if (this._running) return;
        if (!whatsAppService.ready) return;

        this._running = true;
        try {
            const { year: currentYear, day, month, dateKey } = getIstParts();
            const sentLog = loadSentLog();
            const sentToday = new Set(Array.isArray(sentLog[dateKey]) ? sentLog[dateKey] : []);

            const customers = await queryD1(
                "SELECT id, name, phone, birthday FROM customers WHERE birthday IS NOT NULL AND TRIM(birthday) != ''"
            );

            const todaysBirthdays = customers
                .map((c) => ({ customer: c, parsed: parseBirthdayParts(c.birthday) }))
                .filter(({ customer: c, parsed }) => {
                    if (!parsed) return false;
                    if (parsed.day !== day || parsed.month !== month) return false;
                    const cleanPhone = String(c.phone || '').replace(/\D/g, '');
                    if (cleanPhone.length < 10) return false;
                    return !sentToday.has(cleanPhone);
                });

            if (todaysBirthdays.length === 0) return;

            let storeName = 'NEWOLDFINDS';
            let storePhone = '';
            let perk = 'Grab your free T-Shirt!';
            try {
                const settingsRows = await queryD1('SELECT store_name, phone, birthday_reward_perk FROM store_settings LIMIT 1');
                if (settingsRows.length > 0) {
                    if (settingsRows[0].store_name) storeName = settingsRows[0].store_name;
                    if (settingsRows[0].phone) storePhone = String(settingsRows[0].phone).trim();
                    if (settingsRows[0].birthday_reward_perk) perk = settingsRows[0].birthday_reward_perk;
                }
            } catch (_) {}

            for (const { customer: c, parsed } of todaysBirthdays) {
                const cleanPhone = String(c.phone || '').replace(/\D/g, '');
                const name = (c.name || 'Valued Customer').trim();
                const age = parsed.year && currentYear > parsed.year && (currentYear - parsed.year) <= 120
                    ? currentYear - parsed.year
                    : null;

                const headerLine = age
                    ? `🎉 *HAPPY ${ordinalAge(age).toUpperCase()} BIRTHDAY, ${name.toUpperCase()}!* 🎂`
                    : `🎉 *HAPPY BIRTHDAY, ${name.toUpperCase()}!* 🎂`;

                const ageLine = age
                    ? `Congrats on turning *${age}*! Wishing you an amazing year ahead from *${storeName}*. ✨`
                    : `Wishing you an amazing year ahead from *${storeName}*. ✨`;

                const contactLine = storePhone
                    ? `📞 Official Number: ${storePhone}`
                    : `📞 Official Number: +91 89219 19076`;

                const wishMsg =
                    `${headerLine}\n\n` +
                    `${ageLine}\n\n` +
                    `🎁 *Birthday Gift:* ${perk}\n` +
                    `Visit *${storeName}* today to claim your gift!\n\n` +
                    `⚠️ _Automated message — please do not reply to this number._\n` +
                    `${contactLine}\n\n` +
                    `_Powered by THEPOS_`;

                try {
                    await whatsAppService.sendMessage(cleanPhone, wishMsg);
                    sentToday.add(cleanPhone);
                    sentLog[dateKey] = Array.from(sentToday);
                    saveSentLog(sentLog);
                    console.log(`🎂 [BIRTHDAY] Sent 12:00 AM wish to ${name} (${cleanPhone})`);
                    // Gentle delay between sends
                    await new Promise((r) => setTimeout(r, 2000));
                } catch (sendErr) {
                    console.warn(`[BIRTHDAY] Failed sending to ${cleanPhone}:`, sendErr.message);
                }
            }
        } finally {
            this._running = false;
        }
    }
}

module.exports = new BirthdayScheduler();
