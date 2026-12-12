@echo off
title WhatsApp Server (Node)
cd /d "%~dp0..\whatsapp\server"
if not exist "node_modules" (
  echo [First Run] Installing dependencies for WhatsApp Server (Node)...
  call npm install
)
echo Starting WhatsApp Server (Node)...
call npm run dev
pause