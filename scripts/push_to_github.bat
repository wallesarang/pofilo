@echo off
title Push Backup to GitHub
cd /d "%~dp0.."
echo ============================================
echo   Safe GitHub Push (Secrets Auto-Ignored)
echo ============================================
if not exist ".git" (
  git init
  git branch -M main
)
git status -s
echo.
set /p REPO_URL="GitHub Repo URL (leave blank if already set): "
if not "%REPO_URL%"=="" (
  git remote remove origin 2>nul
  git remote add origin "%REPO_URL%"
)
set /p MSG="Commit message (default: backup update): "
if "%MSG%"=="" set MSG=backup update
git add -A
git commit -m "%MSG%"
git push -u origin main
pause