#!/usr/bin/env bash
DIR="$(cd "$(dirname "$0")" && pwd)"
chmod +x "$DIR/scripts/"*.sh 2>/dev/null || true

while true; do
  clear
  echo "========================================================"
  echo "       PORTFOLIO WORKSPACE - ONE-CLICK LAUNCHER"
  echo "========================================================"
  echo "  1.  Portfolio (Next.js Root)"
  echo "  2.  Dynamic QR Code (Vite)"
  echo "  3.  Dynamic QR Code Dev (Vite)"
  echo "  4.  Next.js Cinematic Portfolio"
  echo "  5.  Tharoo Backend (Node/TS)"
  echo "  6.  Tharoo Frontend (Vite)"
  echo "  7.  Tharoo SMS Gateway (Node)"
  echo "  8.  Tharoo SMS Gateway Server"
  echo "  9.  Tharoo VPS Realtime (Node/TS)"
  echo "  10. WhatsApp Client (Vite)"
  echo "  11. WhatsApp Server (Node)"
  echo "  12. WhatsApp Server Go"
  echo "  ------------------------------------------------------"
  echo "  g.  Push Clean Backup to GitHub"
  echo "  0.  Exit"
  echo "========================================================"
  read -rp "Select an option: " choice

  case "$choice" in
    1)  "$DIR/scripts/run_portfolio.sh" ;;
    2)  "$DIR/scripts/run_dynamic_qr_code.sh" ;;
    3)  "$DIR/scripts/run_dynamic_qr_code_dev.sh" ;;
    4)  "$DIR/scripts/run_nextjs_cinematic_portfolio.sh" ;;
    5)  "$DIR/scripts/run_tharoo_backend.sh" ;;
    6)  "$DIR/scripts/run_tharoo_frontend.sh" ;;
    7)  "$DIR/scripts/run_tharoo_sms_gateway.sh" ;;
    8)  "$DIR/scripts/run_tharoo_sms_gateway_server.sh" ;;
    9)  "$DIR/scripts/run_tharoo_vps_realtime.sh" ;;
    10) "$DIR/scripts/run_whatsapp_client.sh" ;;
    11) "$DIR/scripts/run_whatsapp_server.sh" ;;
    12) "$DIR/scripts/run_whatsapp_server_go.sh" ;;
    g|G) "$DIR/scripts/push_to_github.sh" ;;
    0) exit 0 ;;
  esac
done