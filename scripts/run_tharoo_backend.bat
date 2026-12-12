@echo off
title Tharoo Backend (Node/TS)
cd /d "%~dp0..\tharoo\backend"
if not exist "node_modules" (
  echo [First Run] Installing dependencies for Tharoo Backend (Node/TS)...
  call npm install
)
echo Starting Tharoo Backend (Node/TS)...
call npm run dev
pause