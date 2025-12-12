#!/usr/bin/env bash
# ===============================================================================
# Cockpit Backend - Cloudflare Tunnel Startup Script
# ===============================================================================

set -euo pipefail

CLOUDFLARED=~/.local/bin/cloudflared
BACKEND_PORT=3001
LOG_FILE=/home/dnalang/cockpit-platform/backend/logs/tunnel.log

# Ensure log directory exists
mkdir -p $(dirname $LOG_FILE)

# Start the tunnel
echo "[$(date)] Starting Cloudflare tunnel for port $BACKEND_PORT" >> $LOG_FILE
$CLOUDFLARED tunnel --url http://localhost:$BACKEND_PORT 2>&1 | tee -a $LOG_FILE &

# Store the PID
echo $! > /home/dnalang/cockpit-platform/backend/tunnel.pid
echo "Tunnel started with PID $!"
