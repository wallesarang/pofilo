#!/usr/bin/env bash
set -e
cd "$(dirname "$0")/../Nextjs-cinematic-portfolio-main"
if [ ! -d "node_modules" ]; then
  echo "[First Run] Installing dependencies for Next.js Cinematic Portfolio..."
  npm install
fi
echo "Starting Next.js Cinematic Portfolio..."
npm run dev