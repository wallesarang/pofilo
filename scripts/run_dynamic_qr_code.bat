@echo off
title Dynamic QR Code (Vite)
cd /d "%~dp0..\dynamic-qr-code"
if not exist "node_modules" (
  echo [First Run] Installing dependencies for Dynamic QR Code (Vite)...
  call npm install
)
echo Starting Dynamic QR Code (Vite)...
call npm run dev
pause