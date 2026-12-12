@echo off
title Tharoo SMS Gateway (Node)
cd /d "%~dp0..\tharoo\sms-gateway"
if not exist "node_modules" (
  echo [First Run] Installing dependencies for Tharoo SMS Gateway (Node)...
  call npm install
)
echo Starting Tharoo SMS Gateway (Node)...
call npm run dev
pause