# Skill: meteora-api

Teaches how to interact with the Meteora DLMM REST API for the Nautilus project.

**Trigger:** any task involving Meteora API calls, pool data parsing, or price fetching.

---

## API Reference

**Base URL:** `https://dlmm-api.meteora.ag`  
**Pool address:** `process.env.METEORA_POOL_ADDRESS` (never hardcode)  
**Auth:** none required for read endpoints

### Fetch current pool price

```
GET /v1/pool/{POOL_ADDRESS}
```

**Response fields used by Nautilus:**

| Field | Type | Notes |
|---|---|---|
| `current_price` | string | Active bin mid-price. Always parse to float — never use as string. |
| `trade_volume_24h` | string | 24h volume in USD. Parse to float. |
| `active_bin_id` | number | Current active bin. Used for bin range calculations. |
| `bin_step` | number | Basis points between bins. Used with `active_bin_id` for range math. |

**Never use** `price` (different field, different meaning). Always use `current_price`.

### Example — typed fetch

```typescript
import { PriceTick } from '../../types';

async function fetchPriceTick(): Promise<PriceTick> {
  const url = `https://dlmm-api.meteora.ag/v1/pool/${process.env.METEORA_POOL_ADDRESS}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });

  if (!res.ok) {
    throw new Error(`Meteora API ${res.status}: ${await res.text()}`);
  }

  const pool = await res.json();

  return {
    price: parseFloat(pool.current_price),
    volume24h: parseFloat(pool.trade_volume_24h),
    timestamp: Date.now(),
  };
}
```

---

## Retry Logic

Meteora's API is public and occasionally rate-limits or returns 5xx. The fetcher module uses exponential backoff.

```typescript
async function fetchWithRetry(url: string, attempts = 3): Promise<Response> {
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
      if (res.ok || res.status < 500) return res;
    } catch (err) {
      if (i === attempts - 1) throw err;
    }
    await new Promise(r => setTimeout(r, 1000 * 2 ** i));
  }
  throw new Error('Meteora API unreachable after retries');
}
```

**Rule:** retry on 5xx and network errors. Do not retry on 4xx (bad pool address = permanent error).

---

## Price Buffer

The fetcher maintains a rolling buffer of `PriceTick[]` capped at `process.env.BUFFER_SIZE` (default: `100`).

```typescript
const buffer: PriceTick[] = [];
const MAX = parseInt(process.env.BUFFER_SIZE ?? '100', 10);

function addTick(tick: PriceTick) {
  buffer.push(tick);
  if (buffer.length > MAX) buffer.shift();
}
```

The engine reads the full buffer on each cron cycle. Never reset the buffer between cycles — it is stateful by design.

---

## Rate Limit Behaviour

- No documented rate limit from Meteora for public pool reads.
- Nautilus polls every `POLL_INTERVAL_SECONDS` (default 300 = 5 min). This is well within safe limits.
- If you receive HTTP 429, add a 60-second delay before retry and log a warning via pino.

---

## Error Handling Rules

- Log all fetch errors via `src/logger.ts` (pino). Never use `console.log`.
- On fetch failure, do not push a tick to the buffer. Silently skip the cycle.
- If the buffer has fewer than 14 ticks, the engine cannot compute RSI-14 — it returns NEUTRAL automatically.

---

## Bin Range Calculation (`/nautilus:check-bins`)

To calculate optimal bin range given current price and bias:

```typescript
function binRange(activeBinId: number, binStep: number, bias: 'LONG' | 'SHORT') {
  // 69-bin constraint from product spec
  const BINS = 69;
  const offset = Math.floor(BINS / 2); // 34 bins each side
  const lower = bias === 'LONG'
    ? activeBinId - 10        // tighter on downside for longs
    : activeBinId - offset;
  const upper = lower + BINS - 1;
  return { lower, upper };
}
```

---

## Dev-Time Curl Reference

Use these in Claude Code's Bash tool during development — do not curl from inside application code.

```bash
# Fetch pool data (replace with real address)
curl -s "https://dlmm-api.meteora.ag/v1/pool/${METEORA_POOL_ADDRESS}" | jq '{price: .current_price, volume: .trade_volume_24h, bin: .active_bin_id}'

# Check API is reachable
curl -o /dev/null -s -w "%{http_code}" "https://dlmm-api.meteora.ag/v1/pool/${METEORA_POOL_ADDRESS}"
```
