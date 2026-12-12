@echo off
title Tharoo Frontend (Vite)
cd /d "%~dp0..\tharoo\frontend"
if not exist "node_modules" (
  echo [First Run] Installing dependencies for Tharoo Frontend (Vite)...
  call npm install
)
echo Starting Tharoo Frontend (Vite)...
call npm run dev
pause