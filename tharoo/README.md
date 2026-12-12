# THAROO — Local Marketplace (`tharoo.shop`)

## Architecture (Vercel + VPS Cloudflare Tunnel)

| Service | Folder | Hosting | Production URL |
| :--- | :--- | :--- | :--- |
| Frontend Web App | `frontend/` | Vercel | `https://tharoo.shop` |
| Backend REST API | `backend/` | Vercel Serverless | `https://api.tharoo.shop` |
| Realtime Chat & WhatsApp QR | `vps-realtime/` | VPS (`151.242.187.140:4001` via Cloudflare Tunnel) | `https://realtime.5araang.in` |
| WhatsApp QR Connect Panel | `vps-realtime/` | VPS (Cloudflare Tunnel) | `https://realtime.5araang.in/whatsapp` |

## Cloudflare Zero Trust Tunnel Setup (`realtime.5araang.in`)
Your VPS is already running `cloudflared` (`saadho-realtime` listening on `http://localhost:4001`).
In **Cloudflare Zero Trust → Networks → Tunnels → Public Hostname**, add:
- **Subdomain**: `realtime`
- **Domain**: `5araang.in`
- **Service Type**: `HTTP`
- **URL**: `localhost:4001`

No Nginx configuration is required.
