# Skill: signal-engine

Encodes the gold trading theory behind Nautilus signals. All indicator formulas and signal decision logic live here.

**Trigger:** any task modifying `src/engine/` files.

---

## Signal Decision Table (Strict AND)

All four conditions must be true simultaneously. No partial signals.

| Direction | RSI-14 | EMA Cross | Sweep | MSS |
|---|---|---|---|---|
| `LONG_SETUP` | < 30 | EMA-20 > EMA-50 | true | bullish |
| `SHORT_SETUP` | > 70 | EMA-20 < EMA-50 | true | bearish |
| `NEUTRAL` | anything else | — | — | — |

**FVG** is computed every cycle and included in `IndicatorSet.fvgDetected` for Telegram reporting. It does not affect signal direction.

---

## RSI-14

**Formula:** Wilder's smoothed RSI using a 14-period lookback.

```typescript
function computeRSI(prices: number[], period = 14): number {
  if (prices.length < period + 1) return 50; // neutral fallback

  let gains = 0;
  let losses = 0;

  for (let i = 1; i <= period; i++) {
    const delta = prices[i] - prices[i - 1];
    if (delta > 0) gains += delta;
    else losses -= delta;
  }

  let avgGain = gains / period;
  let avgLoss = losses / period;

  // Wilder's smoothing for remaining prices
  for (let i = period + 1; i < prices.length; i++) {
    const delta = prices[i] - prices[i - 1];
    const gain = delta > 0 ? delta : 0;
    const loss = delta < 0 ? -delta : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
  }

  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}
```

**Rules:**
- Always use Wilder's smoothing — not simple average RSI.
- Return `50` (neutral) if fewer than 15 ticks in buffer. Never throw.
- Period is always 14. It is not configurable in v1.

---

## EMA (Exponential Moving Average)

**Periods:** EMA-20 and EMA-50. Both computed from the `price` field of `PriceTick[]`.

```typescript
function computeEMA(prices: number[], period: number): number {
  if (prices.length < period) return prices[prices.length - 1]; // fallback: last price

  const k = 2 / (period + 1);
  let ema = prices.slice(0, period).reduce((a, b) => a + b, 0) / period; // SMA seed

  for (let i = period; i < prices.length; i++) {
    ema = prices[i] * k + ema * (1 - k);
  }

  return ema;
}
```

**Cross detection:** EMA-20 > EMA-50 is bullish context. EMA-20 < EMA-50 is bearish context. No crossover event tracking needed — the current state is checked on each cycle.

**Rules:**
- Seed with SMA for the first `period` candles, then apply EMA multiplier.
- EMA-50 requires at least 50 ticks. If buffer < 50, return `NEUTRAL` from the engine without computing other indicators.

---

## Liquidity Sweep Detection

A liquidity sweep is a candle that wicks below a prior swing low (bearish sweep before LONG) or above a prior swing high (bullish sweep before SHORT) and then closes back inside the range.

**Lookback:** 10 candles.

```typescript
function detectSweep(ticks: PriceTick[]): boolean {
  if (ticks.length < 11) return false;

  const recent = ticks.slice(-11);
  const lookback = recent.slice(0, 10);
  const last = recent[10];

  const swingLow = Math.min(...lookback.map(t => t.price));
  const swingHigh = Math.max(...lookback.map(t => t.price));

  // Bearish sweep then recovery (precedes LONG)
  const brokeBelow = last.price < swingLow;
  // Bullish sweep then rejection (precedes SHORT)
  const brokeAbove = last.price > swingHigh;

  return brokeBelow || brokeAbove;
}
```

**Note:** this is a simplified sweep using close prices from the price buffer. In a full OHLCV implementation, use wick lows/highs. For Nautilus v1 with 5-minute poll intervals, close price sweep is sufficient.

---

## Market Structure Shift (MSS)

MSS is confirmed when price breaks a prior swing high (bullish MSS) or swing low (bearish MSS) after a sweep.

```typescript
function detectMSS(ticks: PriceTick[]): { detected: boolean; direction: 'bullish' | 'bearish' | null } {
  if (ticks.length < 20) return { detected: false, direction: null };

  const prices = ticks.map(t => t.price);
  const recent = prices.slice(-20);

  // Find swing high and low in first 15 candles
  const structure = recent.slice(0, 15);
  const swingHigh = Math.max(...structure);
  const swingLow = Math.min(...structure);

  // Last 5 candles are the confirmation window
  const confirmation = recent.slice(15);
  const lastPrice = confirmation[confirmation.length - 1];

  if (lastPrice > swingHigh) return { detected: true, direction: 'bullish' };
  if (lastPrice < swingLow) return { detected: true, direction: 'bearish' };
  return { detected: false, direction: null };
}
```

**For LONG_SETUP:** MSS must be `bullish`.  
**For SHORT_SETUP:** MSS must be `bearish`.

---

## Fair Value Gap (FVG)

A 3-candle pattern. Bullish FVG: candle 3 low > candle 1 high (gap between them). Bearish FVG: candle 3 high < candle 1 low.

```typescript
function detectFVG(ticks: PriceTick[]): boolean {
  if (ticks.length < 3) return false;

  const [c1, , c3] = ticks.slice(-3);

  const bullishFVG = c3.price > c1.price * 1.001; // 0.1% gap minimum
  const bearishFVG = c3.price < c1.price * 0.999;

  return bullishFVG || bearishFVG;
}
```

**Note:** Nautilus v1 uses close prices only (no OHLCV). The 0.1% minimum gap prevents noise from triggering FVG on flat markets.

---

## Full Signal Aggregation

```typescript
import { PriceTick, IndicatorSet, SignalResult } from '../../types';

export function computeSignal(buffer: PriceTick[]): SignalResult {
  const prices = buffer.map(t => t.price);
  const timestamp = Date.now();
  const price = prices[prices.length - 1];

  // Require minimum buffer for EMA-50
  if (buffer.length < 50) {
    return { direction: 'NEUTRAL', indicators: emptyIndicators(), price, timestamp };
  }

  const rsi14 = computeRSI(prices);
  const ema20 = computeEMA(prices, 20);
  const ema50 = computeEMA(prices, 50);
  const sweepDetected = detectSweep(buffer);
  const mss = detectMSS(buffer);
  const fvgDetected = detectFVG(buffer);

  const indicators: IndicatorSet = {
    rsi14,
    ema20,
    ema50,
    sweepDetected,
    mssDetected: mss.detected,
    fvgDetected,
  };

  const isLong =
    rsi14 < 30 &&
    ema20 > ema50 &&
    sweepDetected &&
    mss.detected &&
    mss.direction === 'bullish';

  const isShort =
    rsi14 > 70 &&
    ema20 < ema50 &&
    sweepDetected &&
    mss.detected &&
    mss.direction === 'bearish';

  const direction = isLong ? 'LONG_SETUP' : isShort ? 'SHORT_SETUP' : 'NEUTRAL';

  return { direction, indicators, price, timestamp };
}

function emptyIndicators(): IndicatorSet {
  return { rsi14: 50, ema20: 0, ema50: 0, sweepDetected: false, mssDetected: false, fvgDetected: false };
}
```

---

## Thresholds Reference

| Parameter | Value | Source |
|---|---|---|
| RSI period | 14 | Fixed — Wilder's standard |
| RSI oversold | < 30 | Fixed |
| RSI overbought | > 70 | Fixed |
| EMA short | 20 | Fixed |
| EMA long | 50 | Fixed |
| Sweep lookback | 10 candles | Fixed |
| MSS structure window | 15 candles | Fixed |
| MSS confirmation window | 5 candles | Fixed |
| FVG minimum gap | 0.1% | Fixed |
| Minimum buffer | 50 ticks | Derived from EMA-50 requirement |

**Do not hardcode these values in engine files.** Define them as named constants at the top of each file so they are easy to locate and tune in v2.

---

## Anti-Patterns

- **Do not** add a confidence score — direction implies certainty under strict AND.
- **Do not** add partial signal logic (e.g. "3 of 4 conditions") — that is a v2 feature if needed.
- **Do not** compute indicators inside the filter or publisher modules — all indicator logic belongs in `src/engine/`.
- **Do not** use `console.log` for debugging indicator values — use pino logger with `logger.debug({ rsi14, ema20, ema50 }, 'indicators')`.
