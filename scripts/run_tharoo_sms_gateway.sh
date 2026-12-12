#!/usr/bin/env bash
set -e
cd "$(dirname "$0")/../tharoo/sms-gateway"
if [ ! -d "node_modules" ]; then
  echo "[First Run] Installing dependencies for Tharoo SMS Gateway (Node)..."
  npm install
fi
echo "Starting Tharoo SMS Gateway (Node)..."
npm run dev