import { Mandate, checkMandate } from "./mandate";
import { AuditLog } from "./audit";
import type { PurchaseAction } from "./intent";
import type { Merchant } from "./merchants";
import { payEndpoint, type PayResult } from "./pay-gateway";

export interface OrchestratorDeps {
  mandate: Mandate;
  transcript: string;
  log: AuditLog;
  parse: (t: string) => Promise<PurchaseAction>;
  resolve: (item: string) => Promise<Merchant | null>;
  pay?: (path: string) => Promise<PayResult>;
}

export interface PurchaseResult {
  ok: boolean;
  reason?: string;
  txSig?: string;
  merchant?: string;
  amountUsd?: number;
  arbitrageSaved?: number;
}

export async function runPurchase(d: OrchestratorDeps): Promise<PurchaseResult> {
  const action = await d.parse(d.transcript);
  const merchant = await d.resolve(action.item);
  if (!merchant) return { ok: false, reason: "no-merchant" };

  const check = checkMandate(d.mandate, {
    item: action.item,
    amountUsd: merchant.priceUsd,
  });
  if (!check.ok) return { ok: false, reason: check.reason };

  // The device's own wallet pays the local x402 gateway via the `pay` CLI —
  // no browser wallet connection is involved.
  const pay = d.pay ?? payEndpoint;
  const result = await pay(`v1/${merchant.item}`);
  if (!result.ok) return { ok: false, reason: "payment-failed" };

  d.mandate.spentUsd += merchant.priceUsd;
  d.log.append({
    mandateId: d.mandate.mandateId,
    item: action.item,
    amountUsd: merchant.priceUsd,
    txSig: result.receipt.reference,
  });

  const nextCheapest = merchant.alternatives?.[0];
  const arbitrageSaved = nextCheapest
    ? Math.round((nextCheapest.priceUsd - merchant.priceUsd) * 100) / 100
    : 0;

  return {
    ok: true,
    txSig: result.receipt.reference,
    merchant: merchant.name,
    amountUsd: merchant.priceUsd,
    ...(arbitrageSaved > 0 && { arbitrageSaved }),
  };
}
