#!/usr/bin/env bash
set -e
cd "$(dirname "$0")/../dynamic-qr-code"
if [ ! -d "node_modules" ]; then
  echo "[First Run] Installing dependencies for Dynamic QR Code (Vite)..."
  npm install
fi
echo "Starting Dynamic QR Code (Vite)..."
npm run dev