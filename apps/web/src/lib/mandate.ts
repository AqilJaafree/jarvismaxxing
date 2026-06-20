import { randomBytes } from "crypto";

export interface Mandate {
  mandateId: string;
  budgetUsd: number;
  spentUsd: number;
  categories: string[];
  issuedAt: string;
  expiresAt: string;
  voiceScore: number;
}

export interface MintArgs {
  budgetUsd: number;
  categories: string[];
  ttlMs: number;
  voiceScore: number;
}

export function mintMandate(a: MintArgs): Mandate {
  const now = Date.now();
  return {
    mandateId: "m_" + randomBytes(6).toString("hex"),
    budgetUsd: a.budgetUsd,
    spentUsd: 0,
    categories: a.categories,
    issuedAt: new Date(now).toISOString(),
    expiresAt: new Date(now + a.ttlMs).toISOString(),
    voiceScore: a.voiceScore,
  };
}

export interface CheckResult { ok: boolean; reason?: "expired" | "category" | "budget"; }

export function checkMandate(m: Mandate, req: { item: string; amountUsd: number }): CheckResult {
  if (Date.now() > Date.parse(m.expiresAt)) return { ok: false, reason: "expired" };
  if (!m.categories.includes(req.item)) return { ok: false, reason: "category" };
  if (m.spentUsd + req.amountUsd > m.budgetUsd) return { ok: false, reason: "budget" };
  return { ok: true };
}
