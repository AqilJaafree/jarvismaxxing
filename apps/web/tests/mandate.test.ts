import { describe, it, expect } from "vitest";
import { mintMandate, checkMandate } from "@/lib/mandate";

describe("mandate", () => {
  it("mints a mandate with budget, categories and expiry", () => {
    const m = mintMandate({ budgetUsd: 5, categories: ["water"], ttlMs: 600_000, voiceScore: 0.9 });
    expect(m.mandateId).toMatch(/^m_/);
    expect(m.spentUsd).toBe(0);
    expect(m.categories).toContain("water");
  });

  it("authorizes a spend within budget and category", () => {
    const m = mintMandate({ budgetUsd: 5, categories: ["water"], ttlMs: 600_000, voiceScore: 0.9 });
    expect(checkMandate(m, { item: "water", amountUsd: 0.5 }).ok).toBe(true);
  });

  it("rejects out-of-category items", () => {
    const m = mintMandate({ budgetUsd: 5, categories: ["water"], ttlMs: 600_000, voiceScore: 0.9 });
    const r = checkMandate(m, { item: "beer", amountUsd: 0.5 });
    expect(r.ok).toBe(false);
    expect(r.reason).toBe("category");
  });

  it("rejects spends over remaining budget", () => {
    const m = mintMandate({ budgetUsd: 1, categories: ["water"], ttlMs: 600_000, voiceScore: 0.9 });
    m.spentUsd = 0.8;
    const r = checkMandate(m, { item: "water", amountUsd: 0.5 });
    expect(r.ok).toBe(false);
    expect(r.reason).toBe("budget");
  });

  it("rejects expired mandates", () => {
    const m = mintMandate({ budgetUsd: 5, categories: ["water"], ttlMs: -1, voiceScore: 0.9 });
    const r = checkMandate(m, { item: "water", amountUsd: 0.5 });
    expect(r.ok).toBe(false);
    expect(r.reason).toBe("expired");
  });
});
