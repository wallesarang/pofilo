# One-Click PyPI Publisher for Whape Python SDK
param (
    [string]$Version = ""
)

$ErrorActionPreference = "Stop"
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Definition
Set-Location $ScriptDir

Write-Host "==========================================" -ForegroundColor Cyan
Write-Host " 🚀 Publishing Whape Python SDK to PyPI   " -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan

# 1. Clean previous dist
if (Test-Path "dist") {
    Write-Host "[1/4] Cleaning previous dist/ folder..." -ForegroundColor Gray
    Remove-Item -Recurse -Force "dist", "build", "*.egg-info" -ErrorAction SilentlyContinue
}

# 2. Build Wheel and Source Tarball
Write-Host "[2/4] Building distribution packages..." -ForegroundColor Yellow
python -m build
if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Build failed!" -ForegroundColor Red
    exit 1
}

# 3. Verify with Twine
Write-Host "[3/4] Checking package integrity..." -ForegroundColor Yellow
python -m twine check dist/*
if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Package verification failed!" -ForegroundColor Red
    exit 1
}

# 4. Upload to PyPI
Write-Host "[4/4] Uploading to PyPI..." -ForegroundColor Green
python -m twine upload --non-interactive dist/*
if ($LASTEXITCODE -eq 0) {
    Write-Host "==========================================" -ForegroundColor Green
    Write-Host " ✅ Successfully published to PyPI!       " -ForegroundColor Green
    Write-Host " 🌐 View: https://pypi.org/project/whape/ " -ForegroundColor Cyan
    Write-Host " 📦 Install: pip install --upgrade whape  " -ForegroundColor Yellow
    Write-Host "==========================================" -ForegroundColor Green
} else {
    Write-Host "❌ Upload failed. Ensure credentials are set in ~/.pypirc or pass TWINE_PASSWORD." -ForegroundColor Red
    exit 1
}
