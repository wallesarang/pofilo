@echo off
title Portfolio Workspace Backup Launcher
:menu
cls
echo ========================================================
echo        PORTFOLIO WORKSPACE - ONE-CLICK LAUNCHER
echo ========================================================
echo   1.  Portfolio (Next.js Root)
echo   2.  Dynamic QR Code (Vite)
echo   3.  Dynamic QR Code Dev (Vite)
echo   4.  Next.js Cinematic Portfolio
echo   5.  Tharoo Backend (Node/TS)
echo   6.  Tharoo Frontend (Vite)
echo   7.  Tharoo SMS Gateway (Node)
echo   8.  Tharoo SMS Gateway Server
echo   9.  Tharoo VPS Realtime (Node/TS)
echo   10. WhatsApp Client (Vite)
echo   11. WhatsApp Server (Node)
echo   12. WhatsApp Server Go
echo   ------------------------------------------------------
echo   G.  Push Clean Backup to GitHub
echo   0.  Exit
echo ========================================================
set /p choice="Select an option: "

if "%choice%"=="1"  start "" "%~dp0scripts\run_portfolio.bat"
if "%choice%"=="2"  start "" "%~dp0scripts\run_dynamic_qr_code.bat"
if "%choice%"=="3"  start "" "%~dp0scripts\run_dynamic_qr_code_dev.bat"
if "%choice%"=="4"  start "" "%~dp0scripts\run_nextjs_cinematic_portfolio.bat"
if "%choice%"=="5"  start "" "%~dp0scripts\run_tharoo_backend.bat"
if "%choice%"=="6"  start "" "%~dp0scripts\run_tharoo_frontend.bat"
if "%choice%"=="7"  start "" "%~dp0scripts\run_tharoo_sms_gateway.bat"
if "%choice%"=="8"  start "" "%~dp0scripts\run_tharoo_sms_gateway_server.bat"
if "%choice%"=="9"  start "" "%~dp0scripts\run_tharoo_vps_realtime.bat"
if "%choice%"=="10" start "" "%~dp0scripts\run_whatsapp_client.bat"
if "%choice%"=="11" start "" "%~dp0scripts\run_whatsapp_server.bat"
if "%choice%"=="12" start "" "%~dp0scripts\run_whatsapp_server_go.bat"
if /I "%choice%"=="G" call "%~dp0scripts\push_to_github.bat"
if "%choice%"=="0" exit /b 0
goto menu