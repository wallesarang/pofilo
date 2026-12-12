#!/usr/bin/env node
/**
 * QRWALLA — Dev-to-Production Sync & Environment Promotion Script
 *
 * Usage:
 *   node push-prod.mjs            # Syncs dynamic-qr-code-dev -> dynamic-qr-code (Production Locked)
 *   node push-prod.mjs --unlock   # Syncs dynamic-qr-code-dev -> dynamic-qr-code (Unlocks Dynamic QR & Sign In)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Resolve workspace root whether invoked from root, dynamic-qr-code, or dynamic-qr-code-dev
const baseName = path.basename(__dirname);
const WORKSPACE_ROOT =
  baseName === 'dynamic-qr-code' || baseName === 'dynamic-qr-code-dev'
    ? path.dirname(__dirname)
    : __dirname;

const PROD_DIR = path.join(WORKSPACE_ROOT, 'dynamic-qr-code');
const DEV_DIR = path.join(WORKSPACE_ROOT, 'dynamic-qr-code-dev');

const args = process.argv.slice(2);
const unlockDynamicInProd = args.includes('--unlock');

const SYNC_ITEMS = [
  'src',
  'public',
  'scripts',
  'supabase',
  'index.html',
  'README.md',
  'package.json',
  'vite.config.js',
  'vite-dev-middleware.mjs',
  'wrangler.jsonc',
  'vercel.json',
  'postcss.config.js',
  'redirect-server.mjs',
  'supabase_schema.sql',
  'push-prod.mjs',
  '.gitignore',
  '.oxlintrc.json',
];

function parseEnvFile(filePath) {
  const env = {};
  if (!fs.existsSync(filePath)) return env;
  const content = fs.readFileSync(filePath, 'utf8');
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const idx = trimmed.indexOf('=');
    if (idx === -1) continue;
    const key = trimmed.slice(0, idx).trim();
    const val = trimmed.slice(idx + 1).trim();
    env[key] = val;
  }
  return env;
}

function buildEnvContent({ supabaseUrl, supabaseKey, redisUrl, mode, lockDynamic }) {
  const isProd = mode === 'production';
  return [
    `# ============================================================================`,
    `# QRWALLA (${isProd ? 'PRODUCTION' : 'DEVELOPMENT'}) ENVIRONMENT CONFIGURATION`,
    `# Generated automatically by push-prod.mjs`,
    `# ============================================================================`,
    `VITE_APP_ENV=${isProd ? 'production' : 'development'}`,
    ``,
    `# Lock Dynamic QR & Sign In with "Coming Soon" modal in Production (true | false)`,
    `VITE_LOCK_DYNAMIC_AUTH=${lockDynamic ? 'true' : 'false'}`,
    ``,
    `# Supabase Credentials`,
    `VITE_SUPABASE_URL=${supabaseUrl || 'https://nxkdzpjoniidfjigiidf.supabase.co'}`,
    `VITE_SUPABASE_ANON_KEY=${supabaseKey || 'sb_publishable_i343ywFkshiGPvmVpgmFqA_om7i2f77'}`,
    ``,
    `# Redis URL`,
    `REDIS_URL=${redisUrl || 'redis://127.0.0.1:6379'}`,
    ``,
    `# Base URL for shortened QR codes`,
    `VITE_SHORT_BASE_URL=${isProd ? 'https://qrwalla.in' : ''}`,
    ``,
  ].join('\n');
}

function copyRecursive(src, dest) {
  if (!fs.existsSync(src)) return 0;
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    let count = 0;
    for (const entry of fs.readdirSync(src)) {
      if (entry === 'node_modules' || entry === 'dist' || entry === '.git') continue;
      count += copyRecursive(path.join(src, entry), path.join(dest, entry));
    }
    return count;
  } else {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
    return 1;
  }
}

// 1. Read existing credentials from Prod or Dev .env
const existingProdEnv = parseEnvFile(path.join(PROD_DIR, '.env'));
const existingDevEnv = parseEnvFile(path.join(DEV_DIR, '.env'));

const supabaseUrl = existingDevEnv.VITE_SUPABASE_URL || existingProdEnv.VITE_SUPABASE_URL;
const supabaseKey = existingDevEnv.VITE_SUPABASE_ANON_KEY || existingProdEnv.VITE_SUPABASE_ANON_KEY;
const redisUrl = existingDevEnv.REDIS_URL || existingProdEnv.REDIS_URL;

// 2. If DEV_DIR does not exist yet, initialize it from PROD_DIR first
if (!fs.existsSync(DEV_DIR) || !fs.existsSync(path.join(DEV_DIR, 'src'))) {
  console.log('⚡ Initializing development folder: dynamic-qr-code-dev/ ...');
  fs.mkdirSync(DEV_DIR, { recursive: true });
  let initFiles = 0;
  for (const item of SYNC_ITEMS) {
    initFiles += copyRecursive(path.join(PROD_DIR, item), path.join(DEV_DIR, item));
  }
  // Create a junction for node_modules on Windows so dev runs immediately without re-downloading
  const prodNodeModules = path.join(PROD_DIR, 'node_modules');
  const devNodeModules = path.join(DEV_DIR, 'node_modules');
  if (fs.existsSync(prodNodeModules) && !fs.existsSync(devNodeModules)) {
    try {
      fs.symlinkSync(prodNodeModules, devNodeModules, 'junction');
      console.log('🔗 Linked node_modules into dynamic-qr-code-dev/');
    } catch {}
  }
  console.log(`✅ Initialized dynamic-qr-code-dev/ (${initFiles} files).`);
}

// 3. Copy files from DEV_DIR -> PROD_DIR
let syncedFiles = 0;
for (const item of SYNC_ITEMS) {
  syncedFiles += copyRecursive(path.join(DEV_DIR, item), path.join(PROD_DIR, item));
}

// 4. Write Development .env (Unlocked for development)
fs.writeFileSync(
  path.join(DEV_DIR, '.env'),
  buildEnvContent({
    supabaseUrl,
    supabaseKey,
    redisUrl,
    mode: 'development',
    lockDynamic: false,
  }),
  'utf8'
);

// 5. Write Production .env (Locked by default unless --unlock is passed)
fs.writeFileSync(
  path.join(PROD_DIR, '.env'),
  buildEnvContent({
    supabaseUrl,
    supabaseKey,
    redisUrl,
    mode: 'production',
    lockDynamic: !unlockDynamicInProd,
  }),
  'utf8'
);

console.log('================================================================');
console.log('🚀 QRWALLA DEV -> PRODUCTION PROMOTION COMPLETE');
console.log('================================================================');
console.log(`📂 Source (Dev)      : ${DEV_DIR}`);
console.log(`📦 Target (Prod)     : ${PROD_DIR}`);
console.log(`📄 Files Synced      : ${syncedFiles}`);
console.log(`🔓 Dev Lock Status   : UNLOCKED (VITE_LOCK_DYNAMIC_AUTH=false)`);
console.log(
  `🔒 Prod Lock Status  : ${
    unlockDynamicInProd
      ? 'UNLOCKED (VITE_LOCK_DYNAMIC_AUTH=false)'
      : 'LOCKED - "Coming Soon" active (VITE_LOCK_DYNAMIC_AUTH=true)'
  }`
);
console.log('================================================================');
