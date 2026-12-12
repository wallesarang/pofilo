#!/usr/bin/env bash
set -e
cd "$(dirname "$0")/../tharoo/frontend"
if [ ! -d "node_modules" ]; then
  echo "[First Run] Installing dependencies for Tharoo Frontend (Vite)..."
  npm install
fi
echo "Starting Tharoo Frontend (Vite)..."
npm run dev