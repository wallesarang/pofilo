#!/usr/bin/env bash
set -e
cd "$(dirname "$0")/../tharoo/backend"
if [ ! -d "node_modules" ]; then
  echo "[First Run] Installing dependencies for Tharoo Backend (Node/TS)..."
  npm install
fi
echo "Starting Tharoo Backend (Node/TS)..."
npm run dev