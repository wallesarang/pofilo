#!/usr/bin/env bash
set -e
cd "$(dirname "$0")/../dynamic-qr-code-dev"
if [ ! -d "node_modules" ]; then
  echo "[First Run] Installing dependencies for Dynamic QR Code Dev (Vite)..."
  npm install
fi
echo "Starting Dynamic QR Code Dev (Vite)..."
npm run dev