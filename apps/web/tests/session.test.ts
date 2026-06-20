import { describe, it, expect, beforeEach } from "vitest";
import { setMandate, getMandate, clearMandate } from "@/lib/session";
import { mintMandate } from "@/lib/mandate";

describe("session", () => {
  beforeEach(() => clearMandate());

  it("stores and retrieves the active mandate", () => {
    const m = mintMandate({
      budgetUsd: 5,
      categories: ["water"],
      ttlMs: 1000,
      voiceScore: 0.9,
    });
    setMandate(m);
    expect(getMandate()?.mandateId).toBe(m.mandateId);
  });

  it("returns null when no mandate set", () => {
    expect(getMandate()).toBeNull();
  });
});
