# Whape – Developer WhatsApp API Gateway

A clean, direct WhatsApp messaging REST gateway, management console, and official Node.js SDK.

- **Brand**: Whape
- **Stack**: Node.js + Express + `@whiskeysockets/baileys` (Direct WebSocket message engine) + React 19 (Vite) + Tailwind CSS + Resend (Email OTP) + Supabase.
- **SDK**: Zero-dependency official npm package (`whape` in `whatsapp/sdk`) with TypeScript definitions and dual ESM/CJS exports.
- **Design**: Monochrome Inter typography, `#FFFFFF` canvas, authentic WhatsApp UI preview simulator, and `#1A1916` ink styling.
- **Quota Tiers**:
  - **Free Tier**: 5 messages per day (resets daily at 00:00 UTC).
  - **Starter Tier**: 200 messages per day for ₹100/month.
- **Admin Linking**: Owner-only WhatsApp bot session pairing via QR code or 8-digit code, secured by `ADMIN_SECRET`.

---

## Directory Structure

```
whatsapp/
├── sdk/                          # Official npm package ("whape")
│   ├── package.json              # Dual ESM + CommonJS ready for npm publish
│   ├── index.js                  # CommonJS entry point
│   ├── index.mjs                 # ES Module entry point
│   ├── index.d.ts                # TypeScript declarations
│   ├── test.js                   # SDK verification script
│   └── README.md                 # SDK documentation
├── server/
│   ├── index.js                  # Express REST API
│   ├── whatsapp.js               # Baileys direct WebSocket socket engine
│   ├── db.js                     # Supabase client + atomic quota decrement + in-memory dev mode
│   ├── supabase-schema.sql       # PostgreSQL schema with RLS & atomic functions
│   ├── middleware/
│   │   ├── auth.js               # X-API-Key validator
│   │   └── adminAuth.js          # Owner-only session protection
│   └── routes/
│       ├── auth.js               # Resend 6-digit passwordless Email OTP
│       ├── send.js               # POST /api/v1/send & GET /api/v1/status
│       ├── admin.js              # GET /api/admin/whatsapp/status, QR, Pairing Code
│       └── user.js               # Stats, API key generator, logs, plan upgrades
└── client/
    ├── src/
    │   ├── App.jsx               # Main React Application (URL /workspace sync)
    │   ├── components/
    │   │   ├── Navbar.jsx        # Clean website navigation (hidden in workspace)
    │   │   ├── GenerateKeyModal.jsx # Quick 1-click API key creator
    │   │   ├── HeroSection.jsx   # Live code + Authentic WhatsApp UI chat preview
    │   │   ├── StatsAndQuota.jsx # Daily Quota meter (Free 5 vs Starter 200)
    │   │   ├── QuickSendPlayground.jsx # Interactive handset simulator + cURL generator
    │   │   ├── ApiKeysManager.jsx# Generate / Revoke API keys
    │   │   ├── MessageLogs.jsx   # Realtime audit log with delivery status
    │   │   ├── PricingSection.jsx# Free (5/day) vs Starter ₹100 (200/day)
    │   │   ├── ApiDocs.jsx       # Interactive REST API documentation
    │   │   ├── AdminConnectModal.jsx # Owner-only QR / 8-digit Pairing Portal
    │   │   ├── AuthModal.jsx     # Resend 6-digit passwordless Email OTP
    │   │   └── SkeletonLoader.jsx# Shimmer skeleton loader components
    │   └── index.css             # Tailwind base + Inter font configuration
    └── vite.config.js            # Vite config with /api proxy to server
```

---

## Quick Start

### 1. Start the Backend Server

```bash
cd whatsapp/server
npm install
node index.js
```

### 2. Start the Frontend Client

```bash
cd whatsapp/client
npm install
npm run dev
```

### 3. Using the npm SDK

Install from npm or link locally:
```bash
npm install whape
```

```javascript
import Whape from 'whape';

const whape = new Whape('wh_live_••••••••••••');

await whape.send({
  to: '+919876543210',
  text: 'Your OTP is 847291'
});
```
