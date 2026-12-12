#!/usr/bin/env bash
set -e
cd "$(dirname "$0")/../."
if [ ! -d "node_modules" ]; then
  echo "[First Run] Installing dependencies for Portfolio (Next.js Root)..."
  npm install
fi
echo "Starting Portfolio (Next.js Root)..."
npm run dev