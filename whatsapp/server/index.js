/**
 * WhatsApp Developer Gateway Server
 * Production REST API with Cloudflare Security, Supabase Quotas, and Baileys Core
 */

// Polyfill native WebSocket on Node.js < 22 for Supabase
if (typeof globalThis.WebSocket === 'undefined') {
    try {
        globalThis.WebSocket = require('ws');
    } catch (_) {
        class DummyWS {}
        globalThis.WebSocket = DummyWS;
    }
}

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const http = require('http');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const sendRoutes = require('./routes/send');
const adminRoutes = require('./routes/admin');
const userRoutes = require('./routes/user');
const authRoutes = require('./routes/auth');
const paymentRoutes = require('./routes/payments');

const app = express();
const server = http.createServer(app);

let currentPort = parseInt(process.env.PORT || '3100', 10);

// Trust proxy headers from Cloudflare (CF-Connecting-IP, X-Forwarded-For)
app.set('trust proxy', 1);

// Security Headers (Cloudflare + Helmet)
app.use(helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false
}));

// CORS Configuration
const allowedOrigins = [
    'http://localhost:5173',
    'http://localhost:5175',
    'http://localhost:3000',
    'https://5araang.in',
    'https://www.5araang.in',
    'https://admin.5araang.in',
    'https://wa.5araang.in',
    'https://wapi.5araang.in',
    'https://api.5araang.in',
    'https://whape.5araang.in',
    'https://www.whape.5araang.in',
    'https://sms.5araang.in',
    'https://qrwalla.in',
    'https://www.qrwalla.in'
];

app.use(cors({
    origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (allowedOrigins.indexOf(origin) !== -1 || process.env.NODE_ENV !== 'production') {
            return callback(null, true);
        }
        return callback(null, false);
    },
    credentials: true
}));

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Global DDoS / IP Rate Limiter (Cloudflare Shielding)
const globalLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 120, // max 120 requests per minute per IP
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => {
        return req.headers['cf-connecting-ip'] || req.ip;
    },
    message: {
        success: false,
        error: 'Too many requests from this IP. Please try again after 60 seconds.'
    }
});
app.use('/api/', globalLimiter);

// Health Check
app.get('/health', (req, res) => {
    res.json({
        status: 'UP',
        service: 'WhatsApp Developer Gateway',
        environment: process.env.NODE_ENV || 'development',
        port: currentPort,
        timestamp: new Date().toISOString()
    });
});

// Root Gateway Info (Headless REST API)
app.get('/', (req, res) => {
    res.json({
        service: 'Whape WhatsApp Developer Gateway',
        status: 'ONLINE',
        mode: 'HEADLESS_API',
        version: '1.1.0',
        documentation: 'https://whape.5araang.in/docs',
        endpoints: {
            status: 'GET /api/v1/status',
            send: 'POST /api/v1/send',
            broadcast: 'POST /api/v1/broadcast',
            channel: 'POST /api/v1/channel/send',
            queue: 'GET /api/v1/queue/status',
            health: 'GET /health'
        },
        timestamp: new Date().toISOString()
    });
});

// Mounted Routes
app.use('/api/v1', sendRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/user', userRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/payments', paymentRoutes);

// 404 Handler (Strict JSON API)
app.use((req, res) => {
    res.status(404).json({
        success: false,
        error: `Endpoint not found: ${req.method} ${req.path}`
    });
});

// Error Handler
app.use((err, req, res, next) => {
    console.error('[UNCAUGHT SERVER ERROR]:', err);
    res.status(500).json({
        success: false,
        error: 'Internal Server Error',
        details: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
});

// Safe Dynamic Listen with Port Hunting
function startListening(port) {
    server.listen(port, () => {
        currentPort = port;
        console.log(`====================================================`);
        console.log(`🚀 WhatsApp Gateway Server running on port ${port}`);
        console.log(`🛡️  Cloudflare Shielding & Security: Active`);
        console.log(`📱 REST API: POST http://localhost:${port}/api/v1/send`);
        console.log(`🔑 Admin Pairing: http://localhost:${port}/api/admin/whatsapp/status`);
        console.log(`====================================================`);
    });
}

server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
        console.log(`[SERVER] Port ${currentPort} in use, attempting ${currentPort + 1}...`);
        currentPort++;
        setTimeout(() => startListening(currentPort), 250);
    } else {
        console.error('[SERVER ERROR]:', err);
    }
});

startListening(currentPort);

// Graceful Shutdown
function handleShutdown(signal) {
    console.log(`\nReceived ${signal}. Shutting down WhatsApp Gateway...`);
    server.close(() => {
        console.log('Server closed gracefully.');
        process.exit(0);
    });
}

process.on('SIGINT', () => handleShutdown('SIGINT'));
process.on('SIGTERM', () => handleShutdown('SIGTERM'));
