#!/usr/bin/env bash
set -e
cd "$(dirname "$0")/../tharoo/vps-realtime"
if [ ! -d "node_modules" ]; then
  echo "[First Run] Installing dependencies for Tharoo VPS Realtime (Node/TS)..."
  npm install
fi
echo "Starting Tharoo VPS Realtime (Node/TS)..."
npm run dev