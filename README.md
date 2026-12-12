# Portfolio Workspace Backup (HDD & GitHub Ready)

Clean source-only backup of all projects in the workspace with all build artifacts, caches, and dependencies (`node_modules`, `.next`, `dist`, `build`, `.git`, archives, binaries, etc.) excluded.

## Quick Start

- **Windows**: Double-click `START_WINDOWS.bat`
- **macOS / Linux**: Run `chmod +x start_mac.sh && ./start_mac.sh`

Every app launcher automatically installs dependencies (`npm install` / `go mod tidy`) on first run before starting.

## Folder Structure

- `.` — Root Next.js Portfolio (`src/`, `public/`, `components/`, `supabase/`)
- `dynamic-qr-code/` & `dynamic-qr-code-dev/` — Vite QR Code apps
- `Nextjs-cinematic-portfolio-main/` — Next.js Cinematic Portfolio
- `tharoo/` — `backend`, `frontend`, `sms-gateway`, `sms-gateway/server`, `vps-realtime`
- `whatsapp/` — `client`, `server`, `server-go`, plus `sdk`, `flutter-sdk`, `go-sdk`, `python-sdk`, `rust-sdk`
- `ALL_ENVS/` — Consolidated copy of all `.env*` files prefixed with their project path (for quick reference on HDD)
- `scripts/` — Individual `.bat` (Windows) and `.sh` (macOS) launchers + `push_to_github.bat` / `push_to_github.sh`

## Secrets & GitHub Safety

- All `.env` files are kept **in-place** inside each project so everything runs immediately from an external HDD.
- `.gitignore` automatically ignores `.env`, `*.env`, `.env.*` (except `.env.example`), `ALL_ENVS/`, `apikey.txt`, and all build/dependency folders so secrets are never pushed to GitHub.
- Use option **G** in the master launcher (or `scripts/push_to_github.bat` / `scripts/push_to_github.sh`) to push safely.
