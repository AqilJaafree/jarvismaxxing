import { randomBytes } from "crypto";

export interface Mandate {
  readonly mandateId: string;
  readonly budgetUsd: number;
  spentUsd: number;  // Only this field is mutable
  readonly categories: string[];
  readonly issuedAt: string;
  readonly expiresAt: string;
  readonly voiceScore: number;
}

export interface MintArgs {
  budgetUsd: number;
  categories: string[];
  ttlMs: number;
  voiceScore: number;
}

export function mintMandate(a: MintArgs): Mandate {
  // Validate budgetUsd
  if (!Number.isFinite(a.budgetUsd) || a.budgetUsd <= 0) {
    throw new Error("budgetUsd must be a positive finite number");
  }

  // Validate categories
  if (!Array.isArray(a.categories) || a.categories.length === 0) {
    throw new Error("categories must be a non-empty array");
  }
  if (!a.categories.every(c => typeof c === "string" && c.length > 0)) {
    throw new Error("categories must contain only non-empty strings");
  }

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
  // Validate amountUsd
  if (!Number.isFinite(req.amountUsd) || req.amountUsd < 0) {
    throw new Error("amountUsd must be a non-negative finite number");
  }

  if (Date.now() > Date.parse(m.expiresAt)) return { ok: false, reason: "expired" };
  if (!m.categories.includes(req.item)) return { ok: false, reason: "category" };
  if (m.spentUsd + req.amountUsd > m.budgetUsd) return { ok: false, reason: "budget" };
  return { ok: true };
}
