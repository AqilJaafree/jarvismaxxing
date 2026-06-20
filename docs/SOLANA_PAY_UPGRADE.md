# Solana Pay Integration — Next Session Guide

**Status:** Planned upgrade  
**Date created:** 2026-06-20  
**Current state:** Using direct `SystemProgram.transfer` transactions  
**Target state:** Solana Pay payment request flow

---

## Why Solana Pay?

Currently, jarvismaxxing uses direct Solana transactions signed server-side:
```
Voice auth → Intent parse → Merchant resolve → Create tx → Sign (server) → Submit
```

Solana Pay provides a standard protocol for commerce:
```
Voice auth → Intent parse → Merchant resolve → Generate payment request → Wallet approval → Submit
```

**Advantages of switching:**
- ✅ Standard payment protocol (interoperable across wallets)
- ✅ Proper merchant/client separation (payment request lives on merchant backend)
- ✅ Rich metadata support (labels, references, memo)
- ✅ Works with any Solana Pay-compatible wallet
- ✅ More "production-ready" for commerce use case

**Trade-offs:**
- Adds one round-trip (payment request generation)
- Slightly more complex architecture
- Originally designed for QR code flows (less relevant for voice)

---

## Architecture Changes

### Current flow (direct transactions):
```
┌─────────────┐      ┌──────────────┐      ┌─────────────┐
│  Frontend   │      │  Orchestrator│      │   Solana    │
│  (Browser)  │      │   (Server)   │      │   Devnet    │
└─────────────┘      └──────────────┘      └─────────────┘
       │                    │                       │
       │ transcript         │                       │
       ├──────────────────>│                       │
       │                    │ parse intent          │
       │                    │ resolve merchant      │
       │                    │ check mandate         │
       │                    │ create tx             │
       │                    │ sign (server payer)   │
       │                    │ submit ────────────────>
       │                    │                       │
       │                    │<────────────── tx sig ─
       │<────── result ─────│
       │
```

### New flow (Solana Pay):
```
┌──────────────┐    ┌──────────────┐    ┌──────────────┐    ┌─────────────┐
│  Frontend    │    │ Orchestrator │    │   Merchant   │    │   Solana    │
│  (Browser)   │    │   (Server)   │    │   Backend    │    │   Devnet    │
└──────────────┘    └──────────────┘    └──────────────┘    └─────────────┘
       │                   │                    │                   │
       │ transcript        │                    │                   │
       ├─────────────────>│                    │                   │
       │                  │ parse intent       │                   │
       │                  │ resolve merchant   │                   │
       │                  │ check mandate      │                   │
       │                  │ generate request ──────────────────>   │
       │                  │                    │                   │
       │                  │<── payment request ─                   │
       │<─ payment request │                    │                   │
       │                  │                    │                   │
       │ (wallet approves)─────────────────────────────────────────>
       │                  │                    │                   │
       │                  │<────────── tx sig ──────────────────────
       │<──── result ─────│                    │
       │
```

---

## Implementation Steps

### 1. Add Solana Pay package
```bash
pnpm add @solana/pay
```

### 2. Create payment request generator
File: `apps/web/src/lib/payment-request.ts`

```typescript
import { createQR, encodeURL } from "@solana/pay";
import { Keypair, PublicKey } from "@solana/web3.js";

export interface PaymentRequestParams {
  merchantPublicKey: PublicKey;
  itemName: string;
  itemDescription: string;
  amount: number; // in SOL or token units
  reference?: PublicKey;
  label?: string;
  message?: string;
}

export async function generatePaymentRequest(params: PaymentRequestParams): Promise<string> {
  const url = encodeURL({
    recipient: params.merchantPublicKey,
    amount: params.amount,
    splToken: undefined, // or token mint for SPL tokens
    reference: params.reference,
    label: params.label,
    message: params.message,
    memo: `${params.itemName}: ${params.itemDescription}`,
  });
  return url.toString();
}

export function generatePaymentQR(url: string): QRCode {
  return createQR(url);
}
```

### 3. Update orchestrator to generate payment requests
File: `apps/web/src/lib/orchestrator.ts`

```typescript
import { generatePaymentRequest } from "./payment-request";
import { PublicKey } from "@solana/web3.js";

export async function runPurchase(d: OrchestratorDeps): Promise<PurchaseResult> {
  const action = await d.parse(d.transcript);
  const merchant = await d.resolve(action.item);
  if (!merchant) return { ok: false, reason: "no-merchant" };

  const check = checkMandate(d.mandate, {
    item: action.item,
    amountUsd: merchant.priceUsd,
  });
  if (!check.ok) return { ok: false, reason: check.reason };

  // Generate payment request (instead of creating transaction server-side)
  const lamports = Math.round((merchant.priceUsd / USD_PER_SOL) * 1e9);
  const paymentUrl = await generatePaymentRequest({
    merchantPublicKey: new PublicKey(merchant.devnetWallet),
    itemName: action.item,
    itemDescription: `${action.qty}x ${merchant.name}`,
    amount: lamports,
    reference: new PublicKey(d.mandate.mandateId),
    label: "jarvismaxxing",
    message: `Authorized by voice: ${d.mandate.voiceScore.toFixed(2)}`,
  });

  // Return payment request to frontend
  // Frontend will handle wallet approval
  return {
    ok: true,
    paymentUrl,
    merchant: merchant.name,
    amountUsd: merchant.priceUsd,
  };
}
```

### 4. Update purchase route to return payment request
File: `apps/web/app/api/purchase/route.ts`

```typescript
export async function POST(req: NextRequest) {
  const mandate = getMandate();
  if (!mandate)
    return NextResponse.json({ ok: false, reason: "no-mandate" }, { status: 401 });

  const { transcript } = await req.json();
  const connection = devnetConnection();

  const res = await runPurchase({
    mandate,
    transcript,
    log: sharedLog,
    parse: (t) => parseIntent(t),
    resolve: (item) => resolveMerchant(item),
    // Remove: pay function (no longer needed)
  });

  // Return payment request URL to frontend
  return NextResponse.json(
    { ...res, audit: sharedLog.all() },
    { status: res.ok ? 200 : 403 }
  );
}
```

### 5. Update frontend to handle payment requests
File: `apps/web/app/page.tsx`

```typescript
async function purchase(transcript: string, m: any) {
  setStatus(`Preparing payment: "${transcript}"…`);
  const r = await fetch("/api/purchase", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ transcript }),
  });
  const j = await r.json();
  if (!j.ok) return setStatus(`❌ ${j.reason}`);

  // Payment request URL returned from server
  const paymentUrl = j.paymentUrl;

  setStatus(`Waiting for wallet approval...`);
  
  // Option A: Open in new tab
  window.open(paymentUrl, "_blank");

  // Option B: Inline wallet modal
  // const modal = new PaymentModal(paymentUrl);
  // modal.show();

  setMandate({ ...m, spentUsd: (m.spentUsd ?? 0) + j.amountUsd });
  setAudit(j.audit ?? []);
  setStatus(`✅ Payment request sent — approve in wallet`);
}
```

---

## Key Differences

| Aspect | Current | Solana Pay |
|--------|---------|------------|
| **TX signing** | Server (payer keypair) | Client (wallet) |
| **Approval** | Automatic | Wallet popup |
| **Standard** | Direct transfer | SPL Standard |
| **Metadata** | Transaction memo | Payment request fields |
| **Interop** | Server-only | Any Solana Pay wallet |

---

## Testing Checklist

- [ ] Payment request URL generates correctly
- [ ] URL encodes all metadata (label, message, reference)
- [ ] Phantom/Solflare opens payment modal from URL
- [ ] User approves transaction in wallet
- [ ] Transaction submits successfully to devnet
- [ ] Audit log records transaction signature
- [ ] Mandate balance updated correctly
- [ ] Voice re-auth not required within session

---

## Migration Path

**Session 1 (done):** Direct transactions working end-to-end  
**Session 2 (next):** Solana Pay payment requests  
**Session 3 (future):** On-chain mandate verification (smart contract)

---

## References

- [Solana Pay spec](https://github.com/solana-labs/solana-pay)
- [Payment request encoding](https://github.com/solana-labs/solana-pay/tree/master/core)
- [Wallet integration examples](https://github.com/solana-labs/solana-pay/tree/master/examples)

---

**Next session:** Start with Step 1 (add @solana/pay) and work through Steps 2-5.
