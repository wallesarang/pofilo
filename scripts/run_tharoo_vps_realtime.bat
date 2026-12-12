@echo off
title Tharoo VPS Realtime (Node/TS)
cd /d "%~dp0..\tharoo\vps-realtime"
if not exist "node_modules" (
  echo [First Run] Installing dependencies for Tharoo VPS Realtime (Node/TS)...
  call npm install
)
echo Starting Tharoo VPS Realtime (Node/TS)...
call npm run dev
pause