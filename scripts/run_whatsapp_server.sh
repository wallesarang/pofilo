#!/usr/bin/env bash
set -e
cd "$(dirname "$0")/../whatsapp/server"
if [ ! -d "node_modules" ]; then
  echo "[First Run] Installing dependencies for WhatsApp Server (Node)..."
  npm install
fi
echo "Starting WhatsApp Server (Node)..."
npm run dev