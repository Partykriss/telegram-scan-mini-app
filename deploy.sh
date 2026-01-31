#!/bin/bash

# Default values
HOST=""
USER="root"
PROJECT_DIR="telegram-scan-app"

# Parse arguments
while [[ "$#" -gt 0 ]]; do
    case $1 in
        --host) HOST="$2"; shift ;;
        --user) USER="$2"; shift ;;
        *) echo "Unknown parameter: $1"; exit 1 ;;
    esac
    shift
done

if [ -z "$HOST" ]; then
    echo "Error: --host is required."
    exit 1
fi

echo "--- Starting deployment to $USER@$HOST ---"

# 1. Sync files using .gitignore as a filter
# We exclude .env from local to avoid overwriting,
# and we will handle .env.server separately
rsync -avz --exclude-from='.gitignore' ./ $USER@$HOST:~/$PROJECT_DIR/

# 2. Copy .env.server as .env on the server
# This ensures the server has the correct production config before build
scp .env.server $USER@$HOST:~/$PROJECT_DIR/.env

# 3. Build and Restart on server
ssh $USER@$HOST "cd ~/$PROJECT_DIR && \
                 docker compose up -d --build --force-recreate && \
                 docker image prune -f"

echo "--- Deployment finished successfully ---"