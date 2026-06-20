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

  it("performs geolocation price arbitrage across multiple sellers", async () => {
    const m = await resolveMerchant("coffee", { registryLookup: async () => null });
    expect(m?.name).toBe("BeanHub");
    expect(m?.priceUsd).toBe(1.0);
    expect(m?.alternatives?.length).toBeGreaterThanOrEqual(2);
    // alternatives must be sorted cheapest-first and exclude the winner
    const prices = m!.alternatives!.map((a) => a.priceUsd);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
    expect(m!.alternatives!.some((a) => a.name === "BeanHub")).toBe(false);
  });

  it("resolves a second multi-seller category (parking)", async () => {
    const m = await resolveMerchant("parking", { registryLookup: async () => null });
    expect(m?.name).toBe("ParkEasy");
    expect(m?.priceUsd).toBe(0.8);
  });

  it("attaches distance to alternatives when userLocation is provided", async () => {
    const kl = { lat: 3.139, lng: 101.6869 };
    const m = await resolveMerchant("coffee", { registryLookup: async () => null, userLocation: kl });
    expect(m?.name).toBe("BeanHub");
    expect(m?.alternatives?.[0].distanceKm).toBeTypeOf("number");
  });
});
