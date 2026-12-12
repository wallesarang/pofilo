@echo off
title Portfolio (Next.js Root)
cd /d "%~dp0..\."
if not exist "node_modules" (
  echo [First Run] Installing dependencies for Portfolio (Next.js Root)...
  call npm install
)
echo Starting Portfolio (Next.js Root)...
call npm run dev
pause