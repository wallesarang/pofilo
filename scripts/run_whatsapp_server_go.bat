@echo off
title WhatsApp Server Go
cd /d "%~dp0..\whatsapp\server-go"
echo [First Run] Syncing Go modules for WhatsApp Server Go...
go mod tidy
echo Starting WhatsApp Server Go...
go run .
pause