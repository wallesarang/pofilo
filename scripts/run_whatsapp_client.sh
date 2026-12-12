#!/usr/bin/env bash
set -e
cd "$(dirname "$0")/../whatsapp/client"
if [ ! -d "node_modules" ]; then
  echo "[First Run] Installing dependencies for WhatsApp Client (Vite)..."
  npm install
fi
echo "Starting WhatsApp Client (Vite)..."
npm run dev