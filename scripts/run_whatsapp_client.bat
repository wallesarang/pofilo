@echo off
title WhatsApp Client (Vite)
cd /d "%~dp0..\whatsapp\client"
if not exist "node_modules" (
  echo [First Run] Installing dependencies for WhatsApp Client (Vite)...
  call npm install
)
echo Starting WhatsApp Client (Vite)...
call npm run dev
pause