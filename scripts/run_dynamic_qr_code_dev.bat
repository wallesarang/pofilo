@echo off
title Dynamic QR Code Dev (Vite)
cd /d "%~dp0..\dynamic-qr-code-dev"
if not exist "node_modules" (
  echo [First Run] Installing dependencies for Dynamic QR Code Dev (Vite)...
  call npm install
)
echo Starting Dynamic QR Code Dev (Vite)...
call npm run dev
pause