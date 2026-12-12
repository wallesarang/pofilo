@echo off
title Tharoo SMS Gateway Server
cd /d "%~dp0..\tharoo\sms-gateway\server"
if not exist "node_modules" (
  echo [First Run] Installing dependencies for Tharoo SMS Gateway Server...
  call npm install
)
echo Starting Tharoo SMS Gateway Server...
call npm run dev
pause