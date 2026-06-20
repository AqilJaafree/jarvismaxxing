import { Mandate, checkMandate } from "./mandate";
import { AuditLog } from "./audit";
import type { PurchaseAction } from "./intent";
import type { Merchant } from "./merchants";

export interface OrchestratorDeps {
  mandate: Mandate;
  transcript: string;
  log: AuditLog;
  parse: (t: string) => Promise<PurchaseAction>;
  resolve: (item: string) => Promise<Merchant | null>;
  pay: (recipient: string, lamports: number) => Promise<string>;
}

export interface PurchaseResult {
  ok: boolean;
  reason?: string;
  txSig?: string;
  merchant?: string;
  amountUsd?: number;
}

const USD_PER_SOL = 150;

export async function runPurchase(d: OrchestratorDeps): Promise<PurchaseResult> {
  const action = await d.parse(d.transcript);
  const merchant = await d.resolve(action.item);
  if (!merchant) return { ok: false, reason: "no-merchant" };

  const check = checkMandate(d.mandate, {
    item: action.item,
    amountUsd: merchant.priceUsd,
  });
  if (!check.ok) return { ok: false, reason: check.reason };

  const lamports = Math.round((merchant.priceUsd / USD_PER_SOL) * 1e9);
  const txSig = await d.pay(merchant.devnetWallet, lamports);

  d.mandate.spentUsd += merchant.priceUsd;
  d.log.append({
    mandateId: d.mandate.mandateId,
    item: action.item,
    amountUsd: merchant.priceUsd,
    txSig,
  });

  return { ok: true, txSig, merchant: merchant.name, amountUsd: merchant.priceUsd };
}
