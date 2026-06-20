import { describe, it, expect } from "vitest";
import { runPurchase } from "@/lib/orchestrator";
import { mintMandate } from "@/lib/mandate";
import { AuditLog } from "@/lib/audit";

describe("runPurchase", () => {
  it("executes a payment within the mandate and logs it", async () => {
    const mandate = mintMandate({
      budgetUsd: 5,
      categories: ["water"],
      ttlMs: 600_000,
      voiceScore: 0.9,
    });
    const log = new AuditLog();
    const res = await runPurchase({
      mandate,
      transcript: "buy some water",
      log,
      parse: async () => ({ item: "water", qty: 1, maxPriceUsd: 1 }),
      resolve: async () => ({
        name: "AquaVend",
        category: "water",
        item: "water",
        priceUsd: 0.5,
        devnetWallet: "AM9tkemP6YR5ReLR88E3s8wVUpQ17zpXNWpuMbDtwtGb",
      }),
      pay: async (path) => ({
        ok: true,
        receipt: {
          challengeId: "chal-1",
          method: "solana",
          reference: "fake-tx-sig-for-" + path,
          status: "success",
          timestamp: new Date().toISOString(),
        },
      }),
    });
    expect(res.ok).toBe(true);
    expect(res.txSig).toBe("fake-tx-sig-for-v1/water");
    expect(mandate.spentUsd).toBe(0.5);
    expect(log.all()).toHaveLength(1);
    expect(log.all()[0].txSig).toBe("fake-tx-sig-for-v1/water");
  });

  it("refuses when the mandate rejects the item", async () => {
    const mandate = mintMandate({
      budgetUsd: 5,
      categories: ["water"],
      ttlMs: 600_000,
      voiceScore: 0.9,
    });
    const log = new AuditLog();
    const res = await runPurchase({
      mandate,
      transcript: "buy beer",
      log,
      parse: async () => ({ item: "beer", qty: 1, maxPriceUsd: 1 }),
      resolve: async () => ({
        name: "X",
        category: "beer",
        item: "beer",
        priceUsd: 0.5,
        devnetWallet: "AM9tkemP6YR5ReLR88E3s8wVUpQ17zpXNWpuMbDtwtGb",
      }),
    });
    expect(res.ok).toBe(false);
    expect(res.reason).toBe("category");
    expect(log.all()).toHaveLength(0);
  });

  it("fails the purchase when the payment gateway rejects payment", async () => {
    const mandate = mintMandate({
      budgetUsd: 5,
      categories: ["water"],
      ttlMs: 600_000,
      voiceScore: 0.9,
    });
    const log = new AuditLog();
    const res = await runPurchase({
      mandate,
      transcript: "buy some water",
      log,
      parse: async () => ({ item: "water", qty: 1, maxPriceUsd: 1 }),
      resolve: async () => ({
        name: "AquaVend",
        category: "water",
        item: "water",
        priceUsd: 0.5,
        devnetWallet: "AM9tkemP6YR5ReLR88E3s8wVUpQ17zpXNWpuMbDtwtGb",
      }),
      pay: async () => ({ ok: false, message: "insufficient funds" }),
    });
    expect(res.ok).toBe(false);
    expect(res.reason).toBe("payment-failed");
    expect(mandate.spentUsd).toBe(0);
    expect(log.all()).toHaveLength(0);
  });
});
