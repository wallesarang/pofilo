#!/usr/bin/env bash
set -e
cd "$(dirname "$0")/../whatsapp/server-go"
echo "[First Run] Syncing Go modules for WhatsApp Server Go..."
go mod tidy
echo "Starting WhatsApp Server Go..."
go run .