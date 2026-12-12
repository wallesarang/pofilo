@echo off
title Next.js Cinematic Portfolio
cd /d "%~dp0..\Nextjs-cinematic-portfolio-main"
if not exist "node_modules" (
  echo [First Run] Installing dependencies for Next.js Cinematic Portfolio...
  call npm install
)
echo Starting Next.js Cinematic Portfolio...
call npm run dev
pause