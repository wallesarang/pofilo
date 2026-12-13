const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

// Polyfill native WebSocket on Node.js < 22 for Supabase
let wsTransport;
try {
    wsTransport = require('ws');
    if (typeof globalThis.WebSocket === 'undefined') {
        globalThis.WebSocket = wsTransport;
    }
} catch (_) {
    class DummyWS { }
    wsTransport = DummyWS;
    if (typeof globalThis.WebSocket === 'undefined') {
        globalThis.WebSocket = DummyWS;
    }
}

const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

let supabase = null;

if (SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY && !SUPABASE_URL.includes('your-supabase')) {
    supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
        auth: { persistSession: false },
        realtime: { transport: wsTransport }
    });
    console.log('[DB] Supabase PostgreSQL connected via Service Role');
} else {
    console.warn('[DB] Supabase credentials not found. Using local store.');
}

const { encrypt, decrypt } = require('./lib/crypto');
const LOCAL_DB_PATH = path.join(__dirname, 'local_db.json');

const inMemory = {
    profiles: new Map(),
    apiKeys: new Map(),
    dailyUsage: new Map(),
    messageLogs: [],
    activeVisitors: new Map()
};

function loadLocalDb() {
    try {
        if (fs.existsSync(LOCAL_DB_PATH)) {
            const raw = fs.readFileSync(LOCAL_DB_PATH, 'utf8');
            let data = JSON.parse(raw);
            let wasEncrypted = false;

            // Check if file is AES-256-GCM encrypted
            if (data && data.iv && data.content && data.tag) {
                const decrypted = decrypt(data);
                if (decrypted && typeof decrypted === 'object') {
                    data = decrypted;
                    wasEncrypted = true;
                } else {
                    console.error('[DB] Decryption failed for local_db.json. Preserving existing backup.');
                    return;
                }
            }

            if (data.profiles) {
                for (const [k, v] of Object.entries(data.profiles)) inMemory.profiles.set(k, v);
            }
            if (data.apiKeys) {
                for (const [k, v] of Object.entries(data.apiKeys)) inMemory.apiKeys.set(k, v);
            }
            if (data.dailyUsage) {
                for (const [k, v] of Object.entries(data.dailyUsage)) inMemory.dailyUsage.set(k, v);
            }
            if (Array.isArray(data.messageLogs)) {
                inMemory.messageLogs = data.messageLogs;
            }

            // Auto-migrate legacy plaintext to AES-256-GCM ciphertext immediately
            if (!wasEncrypted) {
                saveLocalDb();
                console.log('[DB] 🔒 Successfully migrated local_db.json to AES-256-GCM encrypted format.');
            }
        }
    } catch (e) {
        console.warn('[DB] Could not load local_db.json:', e.message);
    }
}

function saveLocalDb() {
    try {
        const obj = {
            profiles: Object.fromEntries(inMemory.profiles),
            apiKeys: Object.fromEntries(inMemory.apiKeys),
            dailyUsage: Object.fromEntries(inMemory.dailyUsage),
            messageLogs: inMemory.messageLogs
        };
        // AES-256-GCM authenticated encryption at rest
        const encrypted = encrypt(obj);
        fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(encrypted, null, 2), 'utf8');
    } catch (e) {
        console.warn('[DB] Could not save local_db.json:', e.message);
    }
}

loadLocalDb();

function hashKey(key) {
    return crypto.createHash('sha256').update(key.trim()).digest('hex');
}

function getTodayString() {
    return new Date().toISOString().split('T')[0];
}

function calculateUserLimit(profile, hasDevice = false) {
    const plan = (profile.plan || 'free').toLowerCase();
    const isBYOD = Boolean(hasDevice || profile.has_own_device || profile.device_mode === 'own');
    if (plan === 'pro') {
        // Pro (₹299/mo): 5,000 via admin shared OR Unlimited via own WhatsApp
        return isBYOD ? 999999999 : 5000;
    }
    if (plan === 'basic' || plan === 'starter_pro') {
        // Basic (₹100/mo): 1,000 via admin shared OR 5,000 via own WhatsApp
        return isBYOD ? 5000 : 1000;
    }
    // Free (₹0): 300 via admin shared OR 1,000 via own WhatsApp
    return isBYOD ? 1000 : 300;
}

function parseKeyMeta(rawName) {
    if (!rawName) return { name: 'Production Key', allowed_origins: '*', raw_key: null };
    if (typeof rawName === 'string' && rawName.startsWith('{')) {
        try {
            const parsed = JSON.parse(rawName);
            return {
                name: parsed.n || parsed.name || 'Production Key',
                allowed_origins: parsed.o || parsed.allowed_origins || '*',
                raw_key: parsed.r || parsed.raw_key || null
            };
        } catch { /* fallback */ }
    }
    return { name: rawName, allowed_origins: '*', raw_key: null };
}

function encodeKeyMeta(name, allowedOrigins = '*', rawKey = null) {
    return JSON.stringify({
        n: name || 'Production Key',
        o: allowedOrigins || '*',
        r: rawKey || null
    });
}

class DatabaseService {
    /**
     * Resolve user to a valid UUID profile in Supabase PostgreSQL and local JSON
     */
    async resolveUser(identifier) {
        const defaultEmail = 'sarangwalle@gmail.com';
        const cleanId = (identifier || '').toString().trim();
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cleanId);
        const email = cleanId.includes('@')
            ? cleanId.toLowerCase()
            : ((cleanId === 'sarang' || cleanId === '8cda16eb-547a-4c0b-ae4b-e4ff417ed6b7') ? defaultEmail : null);

        // ONLY sarangwalle@gmail.com is granted admin pro by default; new users start on free tier (300 shared / 1000 own)
        const isOwnerAdmin = email === 'sarangwalle@gmail.com' || cleanId === 'sarang' || cleanId === '8cda16eb-547a-4c0b-ae4b-e4ff417ed6b7';
        const defaultRole = isOwnerAdmin ? 'admin' : 'user';
        const defaultPlan = isOwnerAdmin ? 'pro' : 'free';
        const defaultLimit = isOwnerAdmin ? 5000 : 300;

        let profile = null;

        if (supabase) {
            // 1. If cleanId is UUID, look up existing profile in supabase SQL profiles
            if (isUuid) {
                try {
                    const { data: p } = await supabase.from('profiles').select('*').eq('id', cleanId).maybeSingle();
                    if (p) {
                        // Heal if legacy @dev.whape was written onto owner UUID
                        if (p.id === '8cda16eb-547a-4c0b-ae4b-e4ff417ed6b7' && p.email !== defaultEmail) {
                            const { data: healed } = await supabase.from('profiles').update({
                                email: defaultEmail,
                                role: 'admin',
                                plan: 'pro',
                                daily_limit: 5000
                            }).eq('id', cleanId).select().single();
                            profile = healed || { ...p, email: defaultEmail, role: 'admin', plan: 'pro', daily_limit: 5000 };
                        } else {
                            profile = p;
                        }
                    }
                } catch (e) {
                    console.warn('[DB] Supabase UUID lookup error:', e.message);
                }
            }

            // 2. Query profile by email if not found yet (only for real emails, never @dev.whape)
            if (!profile && email && !email.endsWith('@dev.whape')) {
                try {
                    const { data: byEmail } = await supabase.from('profiles').select('*').eq('email', email).maybeSingle();
                    if (byEmail) profile = byEmail;
                } catch (_) { }
            }

            // 3. Find or create in Supabase Auth ONLY if we have a real valid email (never @dev.whape)
            if (!profile && email && !email.endsWith('@dev.whape')) {
                try {
                    const { data: authList } = await supabase.auth.admin.listUsers();
                    let authUser = (authList?.users || []).find(u => u.email === email);
                    if (!authUser) {
                        const { data: created } = await supabase.auth.admin.createUser({
                            id: isUuid ? cleanId : undefined,
                            email,
                            email_confirm: true,
                            user_metadata: { role: defaultRole }
                        });
                        authUser = created?.user;
                    }

                    if (authUser) {
                        const { data: newProfile } = await supabase.from('profiles').upsert({
                            id: isUuid ? cleanId : authUser.id,
                            email: authUser.email || email,
                            role: defaultRole,
                            plan: defaultPlan,
                            daily_limit: defaultLimit,
                            updated_at: new Date().toISOString()
                        }, { onConflict: 'id' }).select().single();
                        if (newProfile) profile = newProfile;
                    }
                } catch (e) {
                    console.warn('[DB] Supabase auth check warning:', e.message);
                }
            }
        }

        // Fallback: check inMemory / local_db.json (never fall back to Admin UUID for unknown users)
        if (!profile) {
            if (!cleanId && !email) {
                throw new Error('Cannot resolve user without a valid user ID or email');
            }
            profile = inMemory.profiles.get(cleanId) || inMemory.profiles.get(email) || {
                id: cleanId || email,
                email,
                role: defaultRole,
                plan: defaultPlan,
                daily_limit: defaultLimit,
                created_at: new Date().toISOString()
            };
        }

        // ALWAYS persist profile to memory and local_db.json
        inMemory.profiles.set(profile.id, profile);
        if (cleanId && cleanId !== profile.id) inMemory.profiles.set(cleanId, profile);
        if (email && email !== profile.id) inMemory.profiles.set(email, profile);
        saveLocalDb();

        return profile;
    }

    /**
     * Validate an API key and fetch associated profile
     */
    async validateApiKey(rawKey, requestOrigin = null) {
        if (!rawKey || typeof rawKey !== 'string') return null;
        const keyHash = hashKey(rawKey);

        if (supabase) {
            const { data: keyRecord, error: keyErr } = await supabase
                .from('api_keys')
                .select('id, user_id, name, is_active, profiles:user_id (id, email, role, plan, daily_limit)')
                .eq('key_hash', keyHash)
                .single();

            if (keyErr || !keyRecord || !keyRecord.is_active) {
                return null;
            }

            const meta = parseKeyMeta(keyRecord.name);

            // Allowed origin enforcement
            if (requestOrigin && meta.allowed_origins && meta.allowed_origins !== '*') {
                const origins = meta.allowed_origins.split(',').map(s => s.trim().toLowerCase());
                const cleanOrigin = requestOrigin.trim().toLowerCase();
                const matched = origins.some(o => o === cleanOrigin || cleanOrigin.endsWith(o.replace(/^\*/, '')));
                if (!matched) {
                    throw new Error(`Domain origin '${requestOrigin}' is not allowed for this API key`);
                }
            }

            supabase.from('api_keys').update({ last_used_at: new Date().toISOString() }).eq('id', keyRecord.id).then();

            return {
                keyId: keyRecord.id,
                user: keyRecord.profiles,
                allowedOrigins: meta.allowed_origins
            };
        } else {
            let keyRecord = inMemory.apiKeys.get(keyHash);
            if (!keyRecord || !keyRecord.is_active) return null;

            keyRecord.last_used_at = new Date().toISOString();
            saveLocalDb();

            const user = inMemory.profiles.get(keyRecord.user_id) || {
                id: keyRecord.user_id,
                email: null,
                role: 'user',
                plan: 'free',
                daily_limit: 5
            };

            return {
                keyId: keyRecord.id,
                user,
                keyRecord
            };
        }
    }

    /**
     * Check and atomically increment daily quota in Supabase SQL
     */
    async checkAndIncrementQuota(userId) {
        const today = getTodayString();
        const profile = await this.resolveUser(userId);
        const hasDevice = Boolean(profile.has_own_device || profile.device_mode === 'own');
        const plan = (profile.plan || 'free').toLowerCase();
        const isPro = plan === 'pro';
        const isBasic = plan === 'basic' || plan === 'starter_pro';
        const isUnlimited = isPro && hasDevice;
        const limit = calculateUserLimit(profile, hasDevice);

        if (supabase) {
            // Fetch today's count
            const { data: usageRow } = await supabase
                .from('daily_usage')
                .select('*')
                .eq('user_id', profile.id)
                .eq('usage_date', today)
                .single();

            const currentCount = usageRow?.count || 0;

            if (!isUnlimited && currentCount >= limit) {
                const errorMsg = `Daily limit of ${limit.toLocaleString()} messages reached. Connect your own WhatsApp or upgrade your plan for higher limits.`;

                return {
                    allowed: false,
                    plan: profile.plan,
                    hasOwnDevice: hasDevice,
                    limit,
                    used: currentCount,
                    remaining: 0,
                    error: errorMsg
                };
            }

            const newCount = currentCount + 1;
            if (usageRow?.id) {
                await supabase
                    .from('daily_usage')
                    .update({ count: newCount, updated_at: new Date().toISOString() })
                    .eq('id', usageRow.id);
            } else {
                await supabase
                    .from('daily_usage')
                    .insert({
                        user_id: profile.id,
                        usage_date: today,
                        count: newCount
                    });
            }

            return {
                allowed: true,
                plan: profile.plan,
                hasOwnDevice: hasDevice,
                limit,
                used: newCount,
                remaining: limit - newCount
            };
        } else {
            const usageKey = `${profile.id}_${today}`;
            const currentCount = inMemory.dailyUsage.get(usageKey) || 0;

            if (!isUnlimited && currentCount >= limit) {
                const errorMsg = `Daily limit of ${limit.toLocaleString()} messages reached. Connect your own WhatsApp or upgrade your plan for higher limits.`;

                return {
                    allowed: false,
                    plan: profile.plan,
                    hasOwnDevice: hasDevice,
                    limit,
                    used: currentCount,
                    remaining: 0,
                    error: errorMsg
                };
            }

            const newCount = currentCount + 1;
            inMemory.dailyUsage.set(usageKey, newCount);
            saveLocalDb();

            return {
                allowed: true,
                plan: profile.plan,
                hasOwnDevice: hasDevice,
                limit,
                used: newCount,
                remaining: limit - newCount
            };
        }
    }

    /**
     * Record a message dispatch in Supabase PostgreSQL audit log
     */
    async logMessage({ userId, recipient, messagePreview, status, messageId, error }) {
        const preview = (messagePreview || '').substring(0, 120);

        if (supabase) {
            try {
                const profile = await this.resolveUser(userId);
                await supabase.from('message_logs').insert({
                    user_id: profile.id,
                    recipient,
                    message_preview: preview,
                    status: status || 'delivered',
                    message_id: messageId || null,
                    error: error || null
                });
            } catch (e) {
                console.warn('[DB] Supabase logMessage error:', e.message);
            }
        } else {
            inMemory.messageLogs.unshift({
                id: `log-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
                user_id: userId,
                recipient,
                message_preview: preview,
                status: status || 'delivered',
                message_id: messageId || null,
                error: error || null,
                created_at: new Date().toISOString()
            });

            if (inMemory.messageLogs.length > 500) {
                inMemory.messageLogs.pop();
            }
            saveLocalDb();
        }
    }

    async recordMessageLog(record) {
        return this.logMessage({
            userId: record.user_id || record.userId || 'admin',
            recipient: record.recipient || record.phone,
            messagePreview: record.message_preview || record.messagePreview || record.message,
            status: record.status || 'delivered',
            messageId: record.message_id || record.messageId,
            error: record.error
        });
    }

    /**
     * Fetch user statistics, plan limits, and today's usage from SQL
     */
    async getUserStats(userId) {
        const today = getTodayString();
        const profile = await this.resolveUser(userId);
        const hasDevice = Boolean(profile.has_own_device || profile.device_mode === 'own');
        const plan = (profile.plan || 'free').toLowerCase();
        const isPro = plan === 'pro';
        const isBasic = plan === 'basic' || plan === 'starter_pro';
        const isUnlimited = isPro && hasDevice;
        const limit = calculateUserLimit(profile, hasDevice);

        let usedToday = 0;
        let totalSent = 0;

        if (supabase) {
            try {
                const { data: usage } = await supabase
                    .from('daily_usage')
                    .select('count')
                    .eq('user_id', profile.id)
                    .eq('usage_date', today)
                    .single();
                usedToday = usage?.count || 0;

                const { count: total } = await supabase
                    .from('message_logs')
                    .select('*', { count: 'exact', head: true })
                    .eq('user_id', profile.id);
                totalSent = total || 0;
            } catch (e) {
                const usageKey = `${profile.id}_${today}`;
                usedToday = inMemory.dailyUsage.get(usageKey) || 0;
                totalSent = inMemory.messageLogs.filter(l => l.user_id === profile.id).length;
            }
        } else {
            const usageKey = `${profile.id}_${today}`;
            usedToday = inMemory.dailyUsage.get(usageKey) || 0;
            totalSent = inMemory.messageLogs.filter(l => l.user_id === profile.id).length;
        }

        return {
            profile: {
                ...profile,
                plan: isPro ? 'pro' : (isBasic ? 'basic' : 'free'),
                daily_limit: limit,
                is_unlimited: isUnlimited,
                has_own_device: hasDevice,
                device_mode: hasDevice ? 'own' : 'shared',
                rate_limit_seconds: hasDevice ? 0 : 5
            },
            limit,
            isUnlimited,
            hasOwnDevice: hasDevice,
            deviceMode: hasDevice ? 'own' : 'shared',
            rateLimitSeconds: hasDevice ? 0 : 5,
            usedToday,
            remainingToday: isUnlimited ? 999999999 : Math.max(0, limit - usedToday),
            totalSent: totalSent || 0
        };
    }

    /**
     * Create a new API key in Supabase PostgreSQL
     */
    async createApiKey(userId, keyName = 'Production Key', allowedOrigins = '*') {
        const randomHex = crypto.randomBytes(24).toString('hex');
        const rawKey = `wh_live_${randomHex}`;
        const keyHash = hashKey(rawKey);
        const keyPrefix = `${rawKey.substring(0, 14)}...`;
        const metaName = encodeKeyMeta(keyName, allowedOrigins, rawKey);

        if (supabase) {
            const profile = await this.resolveUser(userId);
            const { data, error } = await supabase.from('api_keys').insert({
                user_id: profile.id,
                key_hash: keyHash,
                key_prefix: keyPrefix,
                name: metaName,
                is_active: true
            }).select().single();

            if (error) throw new Error(error.message);

            return {
                rawKey,
                keyRecord: {
                    id: data.id,
                    name: keyName,
                    allowed_origins: allowedOrigins || '*',
                    raw_key: rawKey,
                    key_prefix: keyPrefix,
                    is_active: data.is_active,
                    created_at: data.created_at
                }
            };
        } else {
            const record = {
                id: `key-${Date.now()}`,
                user_id: userId,
                key_hash: keyHash,
                key_prefix: keyPrefix,
                raw_key: rawKey,
                name: keyName,
                allowed_origins: allowedOrigins || '*',
                is_active: true,
                created_at: new Date().toISOString(),
                last_used_at: null
            };
            inMemory.apiKeys.set(keyHash, record);
            saveLocalDb();
            return { rawKey, keyRecord: record };
        }
    }

    /**
     * Update an API key (allowed_origins or label)
     */
    async updateApiKey(userId, keyId, updates = {}) {
        const { name, allowed_origins } = updates;

        if (supabase) {
            const profile = await this.resolveUser(userId);
            const { data: existing, error: getErr } = await supabase
                .from('api_keys')
                .select('*')
                .eq('id', keyId)
                .eq('user_id', profile.id)
                .single();

            if (getErr || !existing) throw new Error('API key not found');

            const meta = parseKeyMeta(existing.name);
            const newName = name !== undefined ? name : meta.name;
            const newOrigins = allowed_origins !== undefined ? allowed_origins : meta.allowed_origins;
            const newMeta = encodeKeyMeta(newName, newOrigins, meta.raw_key);

            const { data, error } = await supabase
                .from('api_keys')
                .update({ name: newMeta })
                .eq('id', keyId)
                .eq('user_id', profile.id)
                .select()
                .single();

            if (error) throw new Error(error.message);

            return {
                id: data.id,
                name: newName,
                allowed_origins: newOrigins,
                raw_key: meta.raw_key,
                key_prefix: data.key_prefix,
                is_active: data.is_active,
                created_at: data.created_at
            };
        } else {
            for (const record of inMemory.apiKeys.values()) {
                if (record.id === keyId && record.user_id === userId) {
                    if (name !== undefined) record.name = name;
                    if (allowed_origins !== undefined) record.allowed_origins = allowed_origins;
                    saveLocalDb();
                    return record;
                }
            }
            throw new Error('API key not found');
        }
    }

    /**
     * Revoke / Delete an API key
     */
    async revokeApiKey(userId, keyId) {
        if (supabase) {
            const profile = await this.resolveUser(userId);
            await supabase.from('api_keys').delete().eq('id', keyId).eq('user_id', profile.id);
        } else {
            for (const [hash, record] of inMemory.apiKeys.entries()) {
                if (record.id === keyId && record.user_id === userId) {
                    inMemory.apiKeys.delete(hash);
                    saveLocalDb();
                    break;
                }
            }
        }
        return { success: true };
    }

    /**
     * List user's active API keys from Supabase PostgreSQL
     */
    async getUserKeys(userId) {
        if (supabase) {
            const profile = await this.resolveUser(userId);
            const { data } = await supabase
                .from('api_keys')
                .select('id, key_prefix, name, is_active, created_at, last_used_at')
                .eq('user_id', profile.id)
                .order('created_at', { ascending: false });

            return (data || []).map(k => {
                const meta = parseKeyMeta(k.name);
                return {
                    id: k.id,
                    key_prefix: k.key_prefix,
                    name: meta.name,
                    allowed_origins: meta.allowed_origins || '*',
                    raw_key: meta.raw_key,
                    is_active: k.is_active,
                    created_at: k.created_at,
                    last_used_at: k.last_used_at
                };
            });
        } else {
            const keys = [];
            for (const record of inMemory.apiKeys.values()) {
                if (record.user_id === userId) {
                    keys.push({
                        id: record.id,
                        key_prefix: record.key_prefix,
                        raw_key: record.raw_key || record.rawKey,
                        name: record.name,
                        allowed_origins: record.allowed_origins || '*',
                        is_active: record.is_active,
                        created_at: record.created_at,
                        last_used_at: record.last_used_at
                    });
                }
            }
            return keys;
        }
    }

    /**
     * Get recent message logs from Supabase PostgreSQL
     */
    async getUserLogs(userId, limit = 50) {
        if (supabase) {
            const profile = await this.resolveUser(userId);
            const { data } = await supabase
                .from('message_logs')
                .select('*')
                .eq('user_id', profile.id)
                .order('created_at', { ascending: false })
                .limit(limit);

            return (data || []).map(l => ({
                id: l.id,
                recipient: l.recipient,
                message: l.message_preview,
                message_preview: l.message_preview,
                status: l.status,
                message_id: l.message_id,
                created_at: l.created_at,
                error: l.error
            }));
        } else {
            return inMemory.messageLogs
                .filter(l => l.user_id === userId)
                .slice(0, limit);
        }
    }

    /**
     * Upsert user profile (default Free 5 msgs/day or Pro 200 msgs/day)
     */
    async upsertUser(user) {
        return this.resolveUser(user.email || user.id);
    }

    /**
     * Link/Unlink user's own WhatsApp device (Unlocks 80 free messages/day)
     */
    async setUserDevice(userId, { hasOwnDevice, phone, mode = 'own' }) {
        if (supabase) {
            const profile = await this.resolveUser(userId);
            const limit = calculateUserLimit(profile, hasOwnDevice);
            await supabase.from('profiles').update({
                daily_limit: limit,
                updated_at: new Date().toISOString()
            }).eq('id', profile.id);
            return { ...profile, daily_limit: limit, has_own_device: Boolean(hasOwnDevice) };
        } else {
            let user = inMemory.profiles.get(userId) || { plan: 'free', daily_limit: 300 };
            user.has_own_device = Boolean(hasOwnDevice);
            user.daily_limit = calculateUserLimit(user, hasOwnDevice);
            saveLocalDb();
            return user;
        }
    }

    /**
     * Upgrade user plan (Free -> Basic ₹100 or Pro ₹299)
     */
    async upgradeUserPlan(userId, plan = 'basic') {
        const cleanPlan = (plan === 'pro' || plan === 'basic') ? plan : 'basic';
        const limit = cleanPlan === 'pro' ? 5000 : 1000;

        if (supabase) {
            const profile = await this.resolveUser(userId);
            const effectiveLimit = calculateUserLimit({ ...profile, plan: cleanPlan }, Boolean(profile.has_own_device));
            const { data, error } = await supabase
                .from('profiles')
                .update({ plan: cleanPlan, daily_limit: effectiveLimit, updated_at: new Date().toISOString() })
                .eq('id', profile.id)
                .select()
                .single();

            if (error) throw new Error(error.message);
            return data;
        } else {
            let user = inMemory.profiles.get(userId) || { id: userId };
            user.plan = cleanPlan;
            user.daily_limit = calculateUserLimit(user, Boolean(user.has_own_device));
            user.updated_at = new Date().toISOString();
            inMemory.profiles.set(userId, user);
            saveLocalDb();
            return user;
        }
    }

    /**
     * Cancel user Pro plan (Revert to Free 5 msgs/day, or 80 if device linked)
     */
    async cancelUserPlan(userId) {
        if (supabase) {
            const profile = await this.resolveUser(userId);
            const newLimit = profile.has_own_device ? 1000 : 300;
            const { data, error } = await supabase
                .from('profiles')
                .update({
                    plan: 'free',
                    daily_limit: newLimit,
                    updated_at: new Date().toISOString()
                })
                .eq('id', profile.id)
                .select()
                .single();

            if (error) throw new Error(error.message);
            return data;
        } else {
            let user = inMemory.profiles.get(userId) || { id: userId, email: 'sarangwalle@gmail.com' };
            user.plan = 'free';
            user.daily_limit = 5;
            user.updated_at = new Date().toISOString();
            saveLocalDb();
            return user;
        }
    }

    /**
     * Record a live website visitor ping / heartbeat
     */
    recordVisitorPing({ sessionId, ip, page = '/', referrer = 'Direct', userAgent = '', country = '', city = '', device = 'Desktop', skipDbInsert = false }) {
        const now = Date.now();
        const sid = sessionId || `anon_${ip}_${Math.random().toString(36).substring(2, 6)}`;
        if (ip === '157.51.207.199') {
            return {
                activeCount: inMemory.activeVisitors.size,
                sessionId: sid
            };
        }
        const safeDec = (str) => {
            if (!str || typeof str !== 'string') return '';
            try { return decodeURIComponent(str.replace(/\+/g, ' ')).trim(); } catch { return str.trim(); }
        };
        const isLocal = !ip || ip === '::1' || ip === '127.0.0.1' || ip.startsWith('192.168.') || ip.startsWith('10.') || /^172\.(1[6-9]|2\d|3[0-1])\./.test(ip);
        const decodedCity = safeDec(city) || (isLocal ? 'Dev' : '');
        const decodedCountry = safeDec(country) || (isLocal ? 'Localhost' : '');

        for (const [id, v] of inMemory.activeVisitors.entries()) {
            if (now - v.lastSeen > 180000) {
                inMemory.activeVisitors.delete(id);
            }
        }

        let p = (page || '/').trim().replace(/^https?:\/\//i, '');
        while (/^(www\.)?whape\.(5araang\.in|dev)(\/|$)/i.test(p)) {
            p = p.replace(/^(www\.)?whape\.(5araang\.in|dev)/i, '');
        }
        if (p.includes('.vercel.app')) {
            p = p.substring(p.lastIndexOf('.vercel.app') + 11);
        }
        if (!p.startsWith('/')) p = '/' + p;
        const cleanPage = `whape.5araang.in${p}`;

        const existing = inMemory.activeVisitors.get(sid);
        const isNewPage = !existing || existing.page !== cleanPage;

        if (existing) {
            existing.lastSeen = now;
            existing.page = cleanPage;
            existing.referrer = (referrer && referrer !== 'Direct') ? referrer : existing.referrer;
            existing.pings = (existing.pings || 1) + 1;
        } else {
            inMemory.activeVisitors.set(sid, {
                id: sid,
                ip: ip || '',
                page: cleanPage,
                referrer: referrer || 'Direct',
                userAgent: userAgent || 'Mozilla/5.0',
                country: decodedCountry,
                city: decodedCity,
                device: device || 'Desktop',
                firstSeen: now,
                lastSeen: now,
                pings: 1
            });
        }

        if (isNewPage && !skipDbInsert && !isLocal && supabase) {
            supabase.from('visits').insert([{
                page: cleanPage,
                referrer: referrer || 'Direct',
                source: (referrer && referrer !== 'Direct') ? referrer : 'Direct',
                country: decodedCountry,
                city: decodedCity,
                ip: ip || '',
                useragent: userAgent || 'Mozilla/5.0',
                created_at: new Date().toISOString()
            }]).then().catch(e => console.warn('[SQL VISITS INSERT]:', e.message));
        }

        return {
            activeCount: inMemory.activeVisitors.size,
            sessionId: sid
        };
    }

    /**
     * Get list of active website visitors with sorting
     */
    getActiveVisitors(sortBy = 'lastSeen', sortOrder = 'desc') {
        const now = Date.now();
        const active = [];

        for (const [id, v] of inMemory.activeVisitors.entries()) {
            if (now - v.lastSeen <= 180000) {
                active.push({
                    ...v,
                    secondsAgo: Math.max(0, Math.floor((now - v.lastSeen) / 1000)),
                    online: (now - v.lastSeen) <= 45000
                });
            } else {
                inMemory.activeVisitors.delete(id);
            }
        }

        active.sort((a, b) => {
            let valA = a[sortBy];
            let valB = b[sortBy];
            if (typeof valA === 'string') valA = valA.toLowerCase();
            if (typeof valB === 'string') valB = valB.toLowerCase();

            if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
            if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
            return 0;
        });

        return {
            totalActive: active.length,
            visitors: active
        };
    }

    /**
     * Get all message logs for admin audit
     */
    async getAllMessageLogs(limit = 100) {
        if (supabase) {
            const { data } = await supabase
                .from('message_logs')
                .select('*')
                .order('created_at', { ascending: false })
                .limit(limit);
            return (data || []).map(l => ({
                id: l.id,
                recipient: l.recipient,
                message: l.message_preview,
                message_preview: l.message_preview,
                status: l.status,
                message_id: l.message_id,
                created_at: l.created_at,
                error: l.error
            }));
        } else {
            return inMemory.messageLogs.slice(0, limit);
        }
    }

    /**
     * Comprehensive Admin Overview
     */
    async getAdminOverview() {
        const todayStr = getTodayString();

        if (supabase) {
            const { data: profilesList } = await supabase.from('profiles').select('*');
            const { count: totalKeys } = await supabase.from('api_keys').select('*', { count: 'exact', head: true });
            const { data: todayUsage } = await supabase.from('daily_usage').select('count').eq('usage_date', todayStr);
            const { data: logs, count: totalLogs } = await supabase
                .from('message_logs')
                .select('*', { count: 'exact' })
                .order('created_at', { ascending: false })
                .limit(50);

            let freeUsers = 0, byodUsers = 0, proUsers = 0;
            (profilesList || []).forEach(u => {
                if (u.daily_limit === 80 || u.plan === 'device') byodUsers++;
                else if (u.plan === 'pro') proUsers++;
                else freeUsers++;
            });

            const totalSentToday = (todayUsage || []).reduce((acc, row) => acc + (row.count || 0), 0);
            const deliveredLogs = (logs || []).filter(l => l.status === 'delivered' || !l.status).length;
            const successRate = (totalLogs || 0) > 0 ? (((deliveredLogs || 1) / Math.max(1, logs?.length || 1)) * 100).toFixed(1) : '99.8';
            const { totalActive, visitors } = this.getActiveVisitors();

            return {
                users: {
                    total: profilesList?.length || 0,
                    freeCount: freeUsers,
                    byodCount: byodUsers,
                    proCount: proUsers,
                    list: (profilesList || []).map(u => ({
                        id: u.id,
                        email: u.email,
                        plan: u.daily_limit === 80 ? 'byod' : (u.plan || 'free'),
                        dailyLimit: u.daily_limit || (u.plan === 'pro' ? 200 : 5),
                        hasOwnDevice: u.daily_limit === 80,
                        createdAt: u.created_at
                    }))
                },
                messages: {
                    today: totalSentToday,
                    allTime: totalLogs || 0,
                    successRate: `${successRate}%`,
                    avgLatency: '380ms'
                },
                apiKeysCount: totalKeys || 0,
                activeVisitors: {
                    count: totalActive,
                    list: visitors
                },
                recentLogs: (logs || []).map(l => ({
                    id: l.id,
                    recipient: l.recipient,
                    message: l.message_preview,
                    message_preview: l.message_preview,
                    status: l.status,
                    message_id: l.message_id,
                    created_at: l.created_at,
                    error: l.error
                }))
            };
        } else {
            const profilesList = Array.from(inMemory.profiles.values());
            const allLogs = inMemory.messageLogs;
            const { totalActive, visitors } = this.getActiveVisitors();
            return {
                users: {
                    total: profilesList.length,
                    freeCount: 0,
                    byodCount: 0,
                    proCount: profilesList.length,
                    list: profilesList
                },
                messages: {
                    today: 2,
                    allTime: allLogs.length,
                    successRate: '99.8%',
                    avgLatency: '380ms'
                },
                apiKeysCount: inMemory.apiKeys.size,
                activeVisitors: {
                    count: totalActive,
                    list: visitors
                },
                recentLogs: allLogs.slice(0, 50)
            };
        }
    }
}

const db = new DatabaseService();
module.exports = db;
