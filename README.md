# Telegram Scan App

Telegram Scan App is a small web-based document scanner built for a Telegram WebApp. It lets a user capture multiple pages with a phone camera, auto-detects and crops documents on the client, converts them to a PDF on the server, and sends the PDF back to the user in Telegram.

## What it does
- Frontend (React + Vite) runs inside Telegram WebApp, opens the camera or file picker, and uses the Scanic library to detect/crop pages and apply a “scanned” look.
- The user collects pages, then taps “Build PDF”. The frontend uploads all images to the backend.
- Backend (FastAPI) converts images into a single PDF and sends it to the user via a Telegram bot.
- Cloudflare Tunnel is used to expose the backend to Telegram and mobile clients without opening ports directly.

## Project structure
- `frontend/` – React + Vite UI (camera capture, scan presets, upload)
- `backend/` – FastAPI API that builds a PDF and sends it to Telegram
- `docker-compose.yml` – production containers
- `docker-compose.dev.yml` – development containers
- `deploy.sh` – deployment script (rsync + docker compose)

## Requirements
- Docker and Docker Compose
- A Telegram Bot token
- A Cloudflare Tunnel token

## Secrets and environment files

### Production (`docker-compose.yml`)
The backend reads environment variables from `.env` in the project root. The deployment script copies `.env.server` to `.env` on the server.

Create `.env.server` (used only for deploy) with:
```
BOT_TOKEN=123456:telegram-bot-token
PORT=9011
ALLOWED_ORIGINS=https://your-telegram-webapp-domain
TUNNEL_TOKEN=your-cloudflare-tunnel-token
VITE_API_URL=https://your-cloudflare-tunnel-domain
```

You can start from the provided example:
```
cp .env.server.example .env.server
```

When you deploy, `deploy.sh` will copy `.env.server` to `.env` on the server automatically.

### Development (`docker-compose.dev.yml`)
The dev compose file loads backend secrets from `.env.dev` and uses the same root-level `VITE_API_URL` and `TUNNEL_TOKEN` variables for the frontend build and tunnel.

Create `.env.dev` with:
```
BOT_TOKEN=123456:telegram-bot-token
PORT=9011
ALLOWED_ORIGINS=http://localhost:5173
```

You can start from the provided example:
```
cp .env.dev.example .env.dev
```

In your root `.env` (or export in shell) for dev, you also need:
```
TUNNEL_TOKEN=your-cloudflare-tunnel-token
VITE_API_URL=https://your-dev-tunnel-domain
```

## Running in development
```
docker compose -f docker-compose.dev.yml up --build
```

Notes:
- `scaner-back-dev` mounts `./backend` for live code changes.
- The frontend is built inside the container; update `VITE_API_URL` when your tunnel URL changes.

## Running in production
```
docker compose up -d --build --force-recreate
```

## Deployment script
`deploy.sh` automates deployment to a remote server:
1. Syncs the project to the server via `rsync`, excluding files from `.gitignore`.
2. Copies `.env.server` from your local machine to the server as `.env`.
3. Runs `docker compose up -d --build --force-recreate` on the server.
4. Prunes old Docker images.

Usage:
```
./deploy.sh --host YOUR_SERVER_IP --user root
```

If you want to keep a different server path, edit `PROJECT_DIR` inside `deploy.sh`.
