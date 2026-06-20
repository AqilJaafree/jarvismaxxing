import { describe, it, expect, beforeEach } from "vitest";
import { AuditLog } from "@/lib/audit";

describe("AuditLog", () => {
  let log: AuditLog;
  beforeEach(() => { log = new AuditLog(); });

  it("appends an entry and returns it in order", () => {
    log.append({ mandateId: "m1", item: "water", amountUsd: 0.5, txSig: "sig1" });
    log.append({ mandateId: "m1", item: "water", amountUsd: 0.5, txSig: "sig2" });
    const entries = log.all();
    expect(entries).toHaveLength(2);
    expect(entries[0].txSig).toBe("sig1");
    expect(entries[0].at).toBeDefined();
  });
});
