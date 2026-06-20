# Skill: railway-deploy

Covers Railway CLI usage, deployment config, environment variable management, volume setup, and log inspection for the Nautilus project.

**Trigger:** any task involving deployment, `railway.json`, `Dockerfile`, Railway env vars, or Railway logs.

---

## Railway CLI — Essential Commands

```bash
# Login (one-time, opens browser)
railway login

# Link local directory to Railway project (one-time per machine)
railway link

# Check current linked project
railway status

# Deploy current code (triggers build + deploy)
railway up

# Redeploy without code changes (e.g. after env var change)
railway redeploy

# Open Railway dashboard for this project in browser
railway open
```

---

## Environment Variables

**Never hardcode secrets.** All env vars are set via Railway dashboard or CLI — not in code.

```bash
# Set a single env var
railway variables set KEY=value

# Set multiple at once
railway variables set KEY1=value1 KEY2=value2

# List all env vars for current environment
railway variables

# Delete an env var
railway variables delete KEY
```

**Required env vars for Nautilus:**

| Variable | Description | Default |
|---|---|---|
| `METEORA_POOL_ADDRESS` | XAUt/USDC pool address on Meteora DLMM | required |
| `TELEGRAM_BOT_TOKEN` | Production Telegram bot token | required |
| `TELEGRAM_CHAT_ID` | Target channel/chat ID | required |
| `POLL_INTERVAL_SECONDS` | Cron cycle interval | `300` |
| `BUFFER_SIZE` | Rolling price buffer cap | `100` |
| `COOLDOWN_MS` | Signal cooldown duration in ms | `14400000` |

**For integration tests only (not set in Railway production):**

| Variable | Description |
|---|---|
| `TELEGRAM_DEV_BOT_TOKEN` | Dev bot token for test sends |
| `TELEGRAM_DEV_CHAT_ID` | Dev channel ID |

---

## `railway.json` — Full Config

```json
{
  "$schema": "https://railway.app/railway.schema.json",
  "build": {
    "builder": "DOCKERFILE",
    "dockerfilePath": "Dockerfile"
  },
  "deploy": {
    "startCommand": "node dist/index.js",
    "healthcheckPath": "/health",
    "healthcheckTimeout": 10,
    "restartPolicyType": "ON_FAILURE",
    "restartPolicyMaxRetries": 3,
    "volumeMounts": [
      { "mountPath": "/data", "name": "nautilus-state" }
    ]
  }
}
```

**Volume name `nautilus-state`** must match the volume name created in Railway dashboard under the service settings.

---

## Dockerfile

```dockerfile
FROM node:20-alpine AS builder
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN corepack enable && pnpm install --frozen-lockfile
COPY . .
RUN pnpm build

FROM node:20-alpine
WORKDIR /app
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/config ./config

RUN mkdir -p /data

EXPOSE 3000
CMD ["node", "dist/index.js"]
```

**Rules:**
- Always use multi-stage build to keep the image small.
- `RUN mkdir -p /data` ensures the volume mount point exists even if Railway volume is not attached.
- Do not copy `.env` — env vars come from Railway at runtime.

---

## Health Check Endpoint

Railway requires a health check to confirm the service is running. Add a minimal HTTP server to `src/index.ts`:

```typescript
import http from 'http';

const healthServer = http.createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200);
    res.end('ok');
  } else {
    res.writeHead(404);
    res.end();
  }
});

healthServer.listen(process.env.PORT ?? 3000);
```

**Rule:** health check must respond within 10 seconds (`healthcheckTimeout: 10` in `railway.json`). The health server is separate from the cron loop — it must remain responsive even while a signal cycle is running.

---

## Log Inspection

Nautilus uses pino structured JSON logs. Railway streams them to the dashboard.

```bash
# Stream live logs in terminal
railway logs

# Stream with filter (grep for errors only)
railway logs | grep '"level":50'  # pino level 50 = error

# Get last N lines
railway logs --tail 100
```

**Pino log levels used in Nautilus:**

| Level | Number | Usage |
|---|---|---|
| `debug` | 20 | Indicator values each cycle (disabled in prod) |
| `info` | 30 | Cycle start, signal fired, Telegram sent |
| `warn` | 40 | Meteora retry, cooldown skipped signal |
| `error` | 50 | Fetch failure, Telegram send failure |

**In Railway dashboard:** logs appear as raw JSON. To read them, copy a line and paste into `jq` locally, or use `railway logs | pino-pretty` (requires `pino-pretty` installed globally).

---

## Deploy Workflow (Manual)

The `/nautilus:deploy` slash command automates this, but here is the manual sequence:

```bash
# 1. Ensure all tests pass
pnpm test && pnpm test:integration

# 2. Build
pnpm build

# 3. Smoke test the build locally
node dist/index.js --dry-run

# 4. Deploy (requires human confirmation per permission model)
railway up

# 5. Watch logs to confirm first cron cycle completes
railway logs
```

**Do not run `railway up` directly from a Claude Code agent session.** The permission model requires human confirmation for all deploys. The agent must stop at step 3 and ask the user to run step 4.

---

## Dry-Run Mode

Add `--dry-run` flag support to `src/index.ts` to verify the built binary starts without errors:

```typescript
if (process.argv.includes('--dry-run')) {
  logger.info('dry-run: startup OK');
  process.exit(0);
}
```

This is the final quality gate before deploy (see `railway.json` PostToolUse hook in PRD §7).

---

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Health check fails | `PORT` env var mismatch | Ensure health server listens on `process.env.PORT` |
| Volume data lost on redeploy | Volume not attached | Attach volume in Railway service settings, verify mount path |
| `cooldown.json` not found on first run | Expected — first run | `filter/cooldown.ts` handles missing file as no-cooldown state |
| Build fails: `pnpm not found` | Missing corepack | Add `RUN corepack enable` before `pnpm install` in Dockerfile |
| Logs show `{}` not human readable | pino outputs JSON | Use `railway logs \| pino-pretty` locally for readable output |
