# One-Click NPM Publisher for Whape Node.js/TypeScript SDK
param (
    [string]$NpmToken = ""
)

$ErrorActionPreference = "Stop"
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Definition
Set-Location $ScriptDir

Write-Host "==========================================" -ForegroundColor Cyan
Write-Host " 🚀 Publishing Whape SDK to NPM Registry  " -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan

# 1. Setup Auth Token if passed or present in environment
if ($NpmToken) {
    npm config set //registry.npmjs.org/:_authToken $NpmToken
} elseif ($env:NPM_TOKEN) {
    npm config set //registry.npmjs.org/:_authToken $env:NPM_TOKEN
}

# 2. Check if logged in
Write-Host "[1/3] Checking npm authentication status..." -ForegroundColor Yellow
$whoami = npm whoami 2>$null
if (-not $whoami) {
    Write-Host "⚠️ You are not currently logged into npm." -ForegroundColor Yellow
    Write-Host "Please login once by running: npm login" -ForegroundColor White
    Write-Host "Or provide an npm access token: .\publish-npm.ps1 -NpmToken npm_xxx" -ForegroundColor White
    Write-Host ""
    $loginChoice = Read-Host "Would you like to run 'npm login' now? (Y/N)"
    if ($loginChoice -eq "Y" -or $loginChoice -eq "y") {
        npm login
    } else {
        Write-Host "Publish aborted. Login to npm first." -ForegroundColor Red
        exit 1
    }
}

$user = npm whoami
Write-Host " Logged in as: $user" -ForegroundColor Green

# 3. Test verification
Write-Host "[2/3] Running tests..." -ForegroundColor Yellow
node test.js
if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Tests failed!" -ForegroundColor Red
    exit 1
}

# 4. Publish to NPM
Write-Host "[3/3] Publishing package 'whape-sdk' to npm..." -ForegroundColor Green
npm publish --access public
if ($LASTEXITCODE -eq 0) {
    Write-Host "==========================================" -ForegroundColor Green
    Write-Host " ✅ Successfully published to NPM!        " -ForegroundColor Green
    Write-Host " 🌐 View: https://www.npmjs.com/package/whape-sdk" -ForegroundColor Cyan
    Write-Host " 📦 Install: npm install whape-sdk        " -ForegroundColor Yellow
    Write-Host "==========================================" -ForegroundColor Green
} else {
    Write-Host "❌ NPM publish failed. Check the error log above." -ForegroundColor Red
    exit 1
}
