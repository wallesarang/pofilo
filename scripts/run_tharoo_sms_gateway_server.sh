#!/usr/bin/env bash
set -e
cd "$(dirname "$0")/../tharoo/sms-gateway/server"
if [ ! -d "node_modules" ]; then
  echo "[First Run] Installing dependencies for Tharoo SMS Gateway Server..."
  npm install
fi
echo "Starting Tharoo SMS Gateway Server..."
npm run dev