# Unified One-Click SDK Publisher for Whape (PyPI + NPM)
param (
    [ValidateSet("all", "pypi", "npm")]
    [string]$Target = "all"
)

$ErrorActionPreference = "Stop"
$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Definition
Set-Location $RootDir

Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "   ⚡ WHAPE SDK UNIFIED PUBLISHER ⚡      " -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan

if ($Target -eq "pypi" -or $Target -eq "all") {
    Write-Host "`n>>> [1/2] Publishing Python SDK to PyPI..." -ForegroundColor Magenta
    & "$RootDir\whatsapp\python-sdk\publish-pypi.ps1"
}

if ($Target -eq "npm" -or $Target -eq "all") {
    Write-Host "`n>>> [2/2] Publishing Node.js SDK to NPM..." -ForegroundColor Magenta
    & "$RootDir\whatsapp\sdk\publish-npm.ps1"
}

Write-Host "`n==========================================" -ForegroundColor Green
Write-Host " 🎉 All selected SDK dispatches completed!" -ForegroundColor Green
Write-Host "==========================================" -ForegroundColor Green
