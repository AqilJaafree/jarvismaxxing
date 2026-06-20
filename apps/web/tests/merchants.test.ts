import { describe, it, expect } from "vitest";
import { resolveMerchant } from "@/lib/merchants";

describe("resolveMerchant", () => {
  it("resolves a known item from the mock catalog", async () => {
    const m = await resolveMerchant("water", { registryLookup: async () => null });
    expect(m?.name).toBe("AquaVend");
    expect(m?.priceUsd).toBe(0.5);
  });

  it("prefers the registry result when available", async () => {
    const m = await resolveMerchant("water", {
      registryLookup: async () => ({ name: "RegistryAqua", category: "water", item: "water", priceUsd: 0.4, devnetWallet: "X" }),
    });
    expect(m?.name).toBe("RegistryAqua");
  });

  it("returns null for unknown items", async () => {
    const m = await resolveMerchant("rocket", { registryLookup: async () => null });
    expect(m).toBeNull();
  });
});
