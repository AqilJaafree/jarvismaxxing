#!/usr/bin/env bash
# Ensures the local x402 payment gateway (pay.sh sandbox) is running before
# `next dev` starts, since /api/purchase shells out to it. Runs once as a
# predev hook: starts the server detached in the background and returns
# immediately, it does not block `next dev`.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../../.." && pwd)"
PROVIDER_SPEC="$REPO_ROOT/services/payments/provider.yml"
GATEWAY_URL="http://127.0.0.1:1402"
PID_FILE="/tmp/jarvismaxxing-pay-gateway.pid"
LOG_FILE="/tmp/jarvismaxxing-pay-gateway.log"

if curl -s -o /dev/null -m 1 "$GATEWAY_URL"; then
  echo "[pay-gateway] already running at $GATEWAY_URL"
  exit 0
fi

if ! command -v pay >/dev/null 2>&1; then
  echo "[pay-gateway] warning: 'pay' CLI not found on PATH — purchases will fail until installed (npm install -g @solana/pay)" >&2
  exit 0
fi

echo "[pay-gateway] starting sandbox gateway from $PROVIDER_SPEC..."
# setsid detaches into its own session so pnpm/npm doesn't reap it when this
# predev script's process tree exits (plain nohup/& isn't enough under pnpm).
setsid nohup pay --sandbox server start "$PROVIDER_SPEC" < /dev/null > "$LOG_FILE" 2>&1 &
disown
echo $! > "$PID_FILE"

for _ in $(seq 1 20); do
  if curl -s -o /dev/null -m 1 "$GATEWAY_URL"; then
    echo "[pay-gateway] up (pid $(cat "$PID_FILE"))"
    exit 0
  fi
  sleep 0.5
done

echo "[pay-gateway] warning: did not come up in time, check $LOG_FILE" >&2
