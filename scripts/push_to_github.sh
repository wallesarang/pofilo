#!/usr/bin/env bash
set -e
cd "$(dirname "$0")/.."
echo "============================================"
echo "  Safe GitHub Push (Secrets Auto-Ignored)"
echo "============================================"
if [ ! -d ".git" ]; then
  git init
  git branch -M main
fi
git status -s
echo ""
read -rp "GitHub Repo URL (leave blank if already set): " REPO_URL
if [ -n "$REPO_URL" ]; then
  git remote remove origin 2>/dev/null || true
  git remote add origin "$REPO_URL"
fi
read -rp "Commit message (default: backup update): " MSG
MSG="${MSG:-backup update}"
git add -A
git commit -m "$MSG"
git push -u origin main